// PRISM 시연 웹 서버 (Cloudflare Workers + D1 + Claude API)
// 화면 파일은 public/ 에서 그대로 나가고, /api/* 만 여기서 처리해요.
import C from "../public/content.js";
import { resolveThought, answerLines, templateDraft, allowedForms, FORMS } from "../public/draft.js";

const ARTICLES = Object.fromEntries(C.articles.map((a) => [a.id, a]));
const DRAFT_MODELS = ["claude-haiku-5-5", "claude-haiku-4-5-20251001"];
const MAP_MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5", "claude-haiku-4-5-20251001"];
const MIN_COMMENTS = 15;
const RUN_STALE_SEC = 120;

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const bad = (msg, status = 400, extra = {}) => json({ error: msg, ...extra }, status);
const clean = (s, max = 500) => String(s ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try {
      return await route(req, env, ctx, url);
    } catch (e) {
      console.error(e);
      return bad("잠시 후 다시 시도해 주세요.", 500);
    }
  },
};

async function body(req) { try { return await req.json(); } catch { return {}; } }
async function userOf(env, uid) {
  if (!uid) return null;
  return env.DB.prepare("SELECT id, nickname FROM users WHERE id = ?").bind(uid).first();
}
function articleOf(id) { return ARTICLES[id] || null; }

async function route(req, env, ctx, url) {
  const p = url.pathname, m = req.method;

  // ── 닉네임 ──
  if (p === "/api/nickname/check" && m === "GET") {
    const name = clean(url.searchParams.get("name"), 12);
    const err = nickError(name);
    if (err) return json({ available: false, error: err, suggestions: [] });
    const taken = await nickTaken(env, name);
    if (!taken) return json({ available: true });
    return json({ available: false, error: "이미 쓰고 있는 닉네임이에요.", suggestions: await suggest(env, name) });
  }
  if (p === "/api/register" && m === "POST") {
    const b = await body(req);
    const name = clean(b.nickname, 12);
    const err = nickError(name);
    if (err) return bad(err);
    if (await nickTaken(env, name)) return bad("이미 쓰고 있는 닉네임이에요.", 409, { suggestions: await suggest(env, name) });
    const required = C.consent.items.map((i) => i.id);
    if (!required.every((id) => b.consents && b.consents[id])) return bad("필수 항목에 동의해 주세요.");
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO users (id, nickname, consents, consent_version) VALUES (?, ?, ?, ?)").bind(id, name, JSON.stringify(b.consents), C.consentVersion).run();
    return json({ id, nickname: name });
  }
  if (p === "/api/me" && m === "GET") {
    const u = await userOf(env, url.searchParams.get("uid"));
    if (!u) return bad("다시 시작해 주세요.", 404);
    const rows = await env.DB.prepare("SELECT id, article FROM comments WHERE user_id = ? AND deleted_at IS NULL").bind(u.id).all();
    const mine = {};
    for (const r of rows.results) (mine[r.article] ||= []).push(r.id);
    return json({ nickname: u.nickname, comments: mine });
  }

  if (p === "/api/me/activity" && m === "GET") {
    const u = await userOf(env, url.searchParams.get("uid"));
    if (!u) return bad("다시 시작해 주세요.", 404);
    const cs = await env.DB.prepare("SELECT id, article, body, created_at, edited_at FROM comments WHERE user_id = ? AND deleted_at IS NULL ORDER BY id DESC").bind(u.id).all();
    const ts = await env.DB.prepare("SELECT id, article, mode, answers, draft_final, created_at FROM thoughts WHERE user_id = ? AND mode != 'skipped' ORDER BY id DESC").bind(u.id).all();
    return json({
      comments: cs.results.map((r) => ({ ...pub({ ...r, nickname: u.nickname }), article: r.article })),
      thoughts: ts.results.map((r) => ({ id: r.id, article: r.article, mode: r.mode, answers: JSON.parse(r.answers || "null"), draft: r.draft_final, createdAt: r.created_at })),
    });
  }
  if (p === "/api/nickname/change" && m === "POST") {
    const b = await body(req);
    const u = await userOf(env, b.uid);
    if (!u) return bad("다시 시작해 주세요.", 401);
    const name = clean(b.nickname, 12);
    const err = nickError(name);
    if (err) return bad(err);
    if (name.toLowerCase() === u.nickname.toLowerCase()) return json({ nickname: name });
    if (await nickTaken(env, name)) return bad("이미 쓰고 있는 닉네임이에요.", 409, { suggestions: await suggest(env, name) });
    // 이미 남긴 댓글은 이전 이름 그대로, 이후 댓글부터 새 이름
    await env.DB.prepare("UPDATE users SET nickname = ? WHERE id = ?").bind(name, u.id).run();
    return json({ nickname: name });
  }

  // ── 기록 ──
  if (p === "/api/events" && m === "POST") {
    const b = await body(req);
    const u = await userOf(env, b.uid);
    if (!u || !Array.isArray(b.events)) return json({ ok: true });
    const st = env.DB.prepare("INSERT INTO events (user_id, article, step, action, value) VALUES (?, ?, ?, ?, ?)");
    await env.DB.batch(b.events.slice(0, 30).map((e) => st.bind(u.id, clean(e.article, 40), clean(e.step, 30), clean(e.action, 40), clean(e.value, 200))));
    return json({ ok: true });
  }

  // ── 홈 피드: 기사별 댓글 수 ──
  if (p === "/api/feed" && m === "GET") {
    await Promise.all(C.articles.map((a) => ensureSeeds(env, a.id)));
    const rows = await env.DB.prepare("SELECT article, COUNT(*) AS n FROM comments WHERE deleted_at IS NULL AND hidden = 0 GROUP BY article").all();
    const counts = Object.fromEntries(rows.results.map((r) => [r.article, r.n]));
    return json({ counts });
  }

  // ── 댓글 ──
  if (p === "/api/comments" && m === "GET") {
    const art = articleOf(url.searchParams.get("article"));
    if (!art) return bad("기사를 찾을 수 없어요.", 404);
    await ensureSeeds(env, art.id);
    const rows = await env.DB.prepare("SELECT id, nickname, body, created_at, edited_at FROM comments WHERE article = ? AND deleted_at IS NULL AND hidden = 0 ORDER BY created_at DESC, id DESC").bind(art.id).all();
    return json({ count: rows.results.length, comments: rows.results.map(pub) });
  }
  if (p === "/api/comments" && m === "POST") {
    const b = await body(req);
    const art = articleOf(b.article);
    const u = await userOf(env, b.uid);
    if (!art) return bad("기사를 찾을 수 없어요.", 404);
    if (!u) return bad("다시 시작해 주세요.", 401);
    const text = clean(b.body, 500);
    if (text.length < 2) return bad("댓글을 입력해 주세요.");
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM comments WHERE user_id = ? AND created_at > datetime('now', '-1 minute')").bind(u.id).first();
    if (recent.n >= 5) return bad("댓글을 너무 빨리 남기고 있어요. 잠시 후 다시 보내 주세요.", 429);
    const r = await env.DB.prepare("INSERT INTO comments (article, user_id, nickname, body, from_draft, draft_edited) VALUES (?, ?, ?, ?, ?, ?) RETURNING id, nickname, body, created_at, edited_at")
      .bind(art.id, u.id, u.nickname, text, b.fromDraft ? 1 : 0, b.draftEdited ? 1 : 0).first();
    ctx.waitUntil(maybeRebuild(env, art.id));
    return json(pub(r));
  }
  if ((p === "/api/comments/edit" || p === "/api/comments/delete") && m === "POST") {
    const b = await body(req);
    const u = await userOf(env, b.uid);
    if (!u) return bad("다시 시작해 주세요.", 401);
    const c = await env.DB.prepare("SELECT id, article FROM comments WHERE id = ? AND user_id = ? AND deleted_at IS NULL").bind(b.commentId, u.id).first();
    if (!c) return bad("댓글을 찾을 수 없어요.", 404);
    if (p.endsWith("edit")) {
      const text = clean(b.body, 500);
      if (text.length < 2) return bad("댓글을 입력해 주세요.");
      const r = await env.DB.prepare("UPDATE comments SET body = ?, edited_at = datetime('now') WHERE id = ? RETURNING body, edited_at").bind(text, c.id).first();
      ctx.waitUntil(maybeRebuild(env, c.article));
      return json({ body: r.body, editedAt: r.edited_at });
    }
    await env.DB.prepare("UPDATE comments SET deleted_at = datetime('now') WHERE id = ?").bind(c.id).run();
    ctx.waitUntil(maybeRebuild(env, c.article));
    return json({ ok: true });
  }

  // ── 내 생각 정리 ──
  if (p === "/api/thoughts" && m === "POST") {
    const b = await body(req);
    const u = await userOf(env, b.uid);
    const art = articleOf(b.article);
    if (!u || !art) return bad("다시 시작해 주세요.", 401);
    await env.DB.prepare("INSERT INTO thoughts (user_id, article, mode, answers, draft_initial, draft_final, draft_source, draft_form) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(u.id, art.id, clean(b.mode, 20), JSON.stringify(b.answers || null), clean(b.draftInitial, 1000), clean(b.draftFinal, 1000), clean(b.draftSource, 20), Number.isInteger(b.draftForm) ? b.draftForm : null).run();
    return json({ ok: true });
  }
  if (p === "/api/draft" && m === "POST") {
    const b = await body(req);
    const art = articleOf(b.article);
    if (!art) return bad("기사를 찾을 수 없어요.", 404);
    const a = b.answers || {};
    if (!resolveThought(art, a)) return bad("답변이 없어요.");
    const forms = allowedForms(art, a);
    const form = forms.includes(b.form) ? b.form : forms[0];
    if (!env.ANTHROPIC_API_KEY) return json({ draft: templateDraft(art, a, form), source: "template", form });
    try {
      const text = await aiDraft(env, art, a, form);
      return json({ draft: text, source: "ai", form });
    } catch (e) {
      console.error("draft", e.message);
      return json({ draft: templateDraft(art, a, form), source: "template", form });
    }
  }

  // ── 의견 지도 ──
  if (p === "/api/map" && m === "GET") {
    const art = articleOf(url.searchParams.get("article"));
    if (!art) return bad("기사를 찾을 수 없어요.", 404);
    await ensureSeeds(env, art.id);
    return json(await mapView(env, ctx, art.id, url.searchParams.get("uid")));
  }
  if (p === "/api/map/group" && m === "GET") {
    const run = await env.DB.prepare("SELECT result FROM map_runs WHERE id = ? AND status = 'done'").bind(Number(url.searchParams.get("run"))).first();
    if (!run) return bad("의견 지도를 다시 불러와 주세요.", 404);
    const res = JSON.parse(run.result);
    const ids = url.searchParams.get("ids")
      ? url.searchParams.get("ids").split(",").map(Number)
      : (res.groups.find((g) => g.id === url.searchParams.get("group")) || { commentIds: [] }).commentIds;
    if (!ids.length) return json({ comments: [] });
    // D1 binds at most 100 params per query, so pass the ids as one JSON array
    const rows = await env.DB.prepare("SELECT id, nickname, body, created_at, edited_at FROM comments WHERE id IN (SELECT value FROM json_each(?)) AND deleted_at IS NULL AND hidden = 0 ORDER BY created_at DESC").bind(JSON.stringify(ids)).all();
    return json({ comments: rows.results.map(pub) });
  }

  // ── 운영자 ──
  if (p.startsWith("/api/admin/")) {
    const key = req.headers.get("x-admin-key") || url.searchParams.get("key");
    if (!env.ADMIN_KEY || key !== env.ADMIN_KEY) return bad("권한이 없어요.", 403);
    const art = url.searchParams.get("article");
    if (p === "/api/admin/overview") return json(await adminOverview(env));
    if (p === "/api/admin/comments" && art) {
      const rows = await env.DB.prepare("SELECT id, nickname, body, seed, from_draft, draft_edited, hidden, created_at, edited_at, deleted_at FROM comments WHERE article = ? ORDER BY id DESC").bind(art).all();
      return json(rows.results);
    }
    if (p === "/api/admin/hide" && m === "POST") {
      const b = await body(req);
      const c = await env.DB.prepare("UPDATE comments SET hidden = ? WHERE id = ? RETURNING article").bind(b.hidden ? 1 : 0, Number(b.id)).first();
      if (!c) return bad("댓글을 찾을 수 없어요.", 404);
      ctx.waitUntil(maybeRebuild(env, c.article));
      return json({ ok: true });
    }
    if (p === "/api/admin/csv") {
      const t = url.searchParams.get("table") || "comments";
      const q = {
        comments: "SELECT c.id, c.article, c.nickname, c.body, c.seed, c.from_draft, c.draft_edited, c.hidden, c.created_at, c.edited_at, c.deleted_at FROM comments c ORDER BY c.id",
        thoughts: "SELECT t.id, t.article, u.nickname, t.mode, t.answers, t.draft_initial, t.draft_final, t.draft_source, t.draft_form, t.created_at FROM thoughts t LEFT JOIN users u ON u.id = t.user_id ORDER BY t.id",
        users: "SELECT nickname, consent_version, created_at FROM users ORDER BY created_at",
        events: "SELECT e.id, u.nickname, e.article, e.step, e.action, e.value, e.created_at FROM events e LEFT JOIN users u ON u.id = e.user_id ORDER BY e.id",
        participants: "SELECT u.nickname, u.created_at, (SELECT COUNT(*) FROM comments c WHERE c.user_id = u.id AND c.deleted_at IS NULL) AS comments, (SELECT COUNT(*) FROM thoughts t WHERE t.user_id = u.id AND t.mode != 'skipped') AS thoughts, (SELECT GROUP_CONCAT(DISTINCT e.article) FROM events e WHERE e.user_id = u.id AND e.article != '') AS articles, (SELECT MAX(e.created_at) FROM events e WHERE e.user_id = u.id) AS last_seen FROM users u ORDER BY u.created_at",
      }[t];
      if (!q) return bad("table?");
      const rows = (await env.DB.prepare(q).all()).results;
      const cols = rows.length ? Object.keys(rows[0]) : [];
      const esc = (v) => { const x = v == null ? "" : String(v); return /[",\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
      const csv = "\ufeff" + [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\r\n");
      return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="prism-${t}.csv"` } });
    }
    if (p === "/api/admin/status") {
      const out = {};
      for (const a of C.articles) {
        const n = await env.DB.prepare("SELECT COUNT(*) AS n, SUM(seed) AS s FROM comments WHERE article = ? AND deleted_at IS NULL AND hidden = 0").bind(a.id).first();
        const run = await env.DB.prepare("SELECT id, status, model, created_at, finished_at, error FROM map_runs WHERE article = ? ORDER BY id DESC LIMIT 1").bind(a.id).first();
        out[a.id] = { comments: n.n, seeds: n.s, lastRun: run };
      }
      const users = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first();
      return json({ users: users.n, articles: out });
    }
    if (p === "/api/admin/map" && art) {
      const run = await env.DB.prepare("SELECT * FROM map_runs WHERE article = ? AND status = 'done' ORDER BY id DESC LIMIT 1").bind(art).first();
      return json(run ? { ...run, result: JSON.parse(run.result) } : null);
    }
    if (p === "/api/admin/rebuild" && art) {
      await env.DB.prepare("UPDATE map_runs SET status = 'failed', error = 'admin rebuild' WHERE article = ? AND status = 'running'").bind(art).run();
      ctx.waitUntil(maybeRebuild(env, art, { force: true }));
      return json({ ok: true, started: true });
    }
    if (p === "/api/admin/reset") {
      // 시연 전에 깨끗하게: 참여자 댓글·생각 정리를 지우고 예시 댓글만 남김.
      // 의견 지도는 예시 댓글만으로 만든 마지막 결과로 돌아감 (다시 묶지 않아서 결과가 그대로)
      const arts = art ? [art] : C.articles.map((a) => a.id);
      for (const a of arts) {
        const seedIds = (await env.DB.prepare("SELECT id FROM comments WHERE article = ? AND seed = 1").bind(a).all()).results.map((r) => r.id);
        const seedSet = new Set(seedIds);
        await env.DB.batch([
          env.DB.prepare("DELETE FROM comments WHERE article = ? AND seed = 0").bind(a),
          env.DB.prepare("UPDATE comments SET deleted_at = NULL, hidden = 0, edited_at = NULL WHERE article = ? AND seed = 1").bind(a),
          env.DB.prepare("DELETE FROM thoughts WHERE article = ?").bind(a),
          env.DB.prepare("DELETE FROM map_runs WHERE article = ? AND status != 'done'").bind(a),
        ]);
        const runs = (await env.DB.prepare("SELECT id, comment_ids FROM map_runs WHERE article = ?").bind(a).all()).results;
        const drop = runs.filter((r) => { const ids = JSON.parse(r.comment_ids || "[]"); return ids.length !== seedSet.size || ids.some((id) => !seedSet.has(id)); }).map((r) => r.id);
        if (drop.length) await env.DB.prepare(`DELETE FROM map_runs WHERE id IN (${drop.map(() => "?").join(",")})`).bind(...drop).run();
      }
      if (!art && url.searchParams.get("users") === "1") await env.DB.batch([env.DB.prepare("DELETE FROM users"), env.DB.prepare("DELETE FROM events")]);
      return json({ ok: true, reset: arts });
    }
    if (p === "/api/admin/export") {
      const t = url.searchParams.get("table") || "comments";
      if (!["comments", "thoughts", "events", "users", "map_runs"].includes(t)) return bad("table?");
      const rows = await env.DB.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all();
      return json(rows.results);
    }
  }
  return bad("없는 주소예요.", 404);
}

async function adminOverview(env) {
  // 쿼리를 한 번에 묶어 보냄 (D1 왕복 한 번)
  const st = (q, ...b) => env.DB.prepare(q).bind(...b);
  const stmts = [
    st("SELECT COUNT(*) AS n FROM users"),
    st("SELECT COUNT(DISTINCT user_id) AS n FROM events WHERE created_at > datetime('now', '-10 minutes')"),
    st("SELECT article, step, COUNT(DISTINCT user_id) AS n FROM events WHERE action = 'enter' AND article != '' GROUP BY article, step"),
    st("SELECT article, SUM(seed = 1 AND deleted_at IS NULL) AS seeds, SUM(seed = 0 AND deleted_at IS NULL AND hidden = 0) AS users, SUM(hidden = 1 AND deleted_at IS NULL) AS hidden, SUM(seed = 0 AND deleted_at IS NOT NULL) AS deleted, SUM(from_draft = 1 AND deleted_at IS NULL) AS fromDraft, SUM(from_draft = 1 AND draft_edited = 1 AND deleted_at IS NULL) AS draftEdited FROM comments GROUP BY article"),
    st("SELECT article, mode, COUNT(*) AS n FROM thoughts GROUP BY article, mode"),
    st("SELECT article, draft_source AS s, draft_form AS f, COUNT(*) AS n FROM thoughts WHERE mode != 'skipped' GROUP BY article, draft_source, draft_form"),
    st("SELECT article, answers FROM thoughts WHERE mode != 'skipped'"),
    st("SELECT r.article, r.id, r.status, r.model, r.created_at, r.finished_at, r.error FROM map_runs r WHERE r.id IN (SELECT MAX(id) FROM map_runs GROUP BY article)"),
    st("SELECT r.article, r.id, r.model, r.finished_at, r.result FROM map_runs r WHERE r.id IN (SELECT MAX(id) FROM map_runs WHERE status = 'done' GROUP BY article)"),
  ];
  const [u, act, fun, cms, modes, srcs, ans, runs, dones] = (await env.DB.batch(stmts)).map((r) => r.results);
  const by = (rows, id) => rows.filter((r) => r.article === id);
  const articles = C.articles.map((a) => {
    const funnel = { briefing: 0, thought: 0, comment: 0, map: 0 };
    for (const r of by(fun, a.id)) if (r.step in funnel) funnel[r.step] = r.n;
    const s1 = {};
    for (const r of by(ans, a.id)) {
      const x = JSON.parse(r.answers || "null");
      const res = x && resolveThought(a, x);
      if (!res) continue;
      const label = res.s1ClueLabel ? `모르겠어요 → ${res.s1ClueLabel}` : res.s1Label || "직접 입력";
      s1[label] = (s1[label] || 0) + 1;
    }
    const run = by(runs, a.id)[0], done = by(dones, a.id)[0];
    const r = done ? JSON.parse(done.result) : null;
    return {
      id: a.id, title: a.issue.title, category: a.issue.category, funnel,
      comments: by(cms, a.id)[0] || {}, modes: by(modes, a.id), sources: by(srcs, a.id), s1,
      lastRun: run ? { id: run.id, status: run.status, model: run.model, createdAt: run.created_at, finishedAt: run.finished_at, error: run.error } : null,
      map: r ? { runId: done.id, model: done.model, finishedAt: done.finished_at, groups: r.groups.map((g) => ({ id: g.id, name: g.name, count: g.commentIds.length, claim: g.claim })), intersections: (r.intersections || []).map((x) => ({ a: x.a, b: x.b, title: x.title, common: x.common })) } : null,
    };
  });
  return { users: u[0].n, active: act[0].n, articles, now: new Date().toISOString() };
}

const pub = (r) => ({ id: r.id, nickname: r.nickname, body: r.body, createdAt: r.created_at, editedAt: r.edited_at || null });

function nickError(n) {
  if (n.length < 2) return "닉네임은 2자 이상이어야 해요.";
  if (n.length > 12) return "닉네임은 12자까지 쓸 수 있어요.";
  if (/[<>"'`\\]/.test(n)) return "닉네임에 쓸 수 없는 문자가 있어요.";
  return null;
}
async function nickTaken(env, n) {
  const u = await env.DB.prepare("SELECT 1 FROM users WHERE nickname = ? COLLATE NOCASE").bind(n).first();
  if (u) return true;
  const seedNames = C.articles.flatMap((a) => a.seedComments.map((s) => s.nickname.toLowerCase()));
  return seedNames.includes(n.toLowerCase());
}
async function suggest(env, n) {
  const out = [];
  for (let i = 0; i < 8 && out.length < 3; i++) {
    const cand = (n.slice(0, 9) + Math.floor(10 + Math.random() * 990)).slice(0, 12);
    if (!(await nickTaken(env, cand)) && !out.includes(cand)) out.push(cand);
  }
  return out;
}

// ── 예시 댓글 깔기 (기사마다 한 번) ──
const seeded = new Set();
async function ensureSeeds(env, article) {
  if (seeded.has(article)) return;
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM comments WHERE article = ? AND seed = 1").bind(article).first();
  if (n.n === 0) {
    const A = ARTICLES[article];
    const k = A.seedComments.length;
    const st = env.DB.prepare("INSERT INTO comments (article, nickname, body, seed, created_at) VALUES (?, ?, ?, 1, datetime('now', ?))");
    // 순서를 섞어서 몇 시간에 걸쳐 남긴 것처럼
    const order = A.seedComments.map((s, i) => [s, (i * 7) % k]);
    await env.DB.batch(order.map(([s, j]) => st.bind(article, s.nickname, s.body, `-${Math.round(20 + (k - j) * 37)} minutes`)));
  }
  seeded.add(article);
}

// ── 의견 지도 ──
async function visibleComments(env, article) {
  const rows = await env.DB.prepare("SELECT id, user_id, nickname, body, edited_at FROM comments WHERE article = ? AND deleted_at IS NULL AND hidden = 0 ORDER BY id").bind(article).all();
  return rows.results;
}
async function signatureOf(list) {
  const s = list.map((c) => `${c.id}:${c.edited_at || ""}`).join("|");
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].slice(0, 10).map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function mapView(env, ctx, article, uid) {
  const list = await visibleComments(env, article);
  const sig = await signatureOf(list);
  const done = await env.DB.prepare("SELECT id, signature, comment_ids, result, finished_at FROM map_runs WHERE article = ? AND status = 'done' ORDER BY id DESC LIMIT 1").bind(article).first();
  const running = await env.DB.prepare("SELECT id FROM map_runs WHERE article = ? AND status = 'running' AND created_at > datetime('now', ?) LIMIT 1").bind(article, `-${RUN_STALE_SEC} seconds`).first();
  const stale = !done || done.signature !== sig;
  if (stale && !running && list.length >= MIN_COMMENTS) ctx.waitUntil(maybeRebuild(env, article));
  const myIds = uid ? list.filter((c) => c.user_id === uid).map((c) => c.id) : [];
  if (!done) return { ready: false, total: list.length, updating: list.length >= MIN_COMMENTS, tooFew: list.length < MIN_COMMENTS };
  const res = JSON.parse(done.result);
  const alive = new Set(list.map((c) => c.id));
  const groups = res.groups.map((g) => ({ ...g, commentIds: g.commentIds.filter((id) => alive.has(id)) })).filter((g) => g.commentIds.length);
  const total = groups.reduce((s, g) => s + g.commentIds.length, 0) || 1;
  let acc = 0;
  const shaped = groups.map((g, i) => {
    let share = Math.round((g.commentIds.length / total) * 100);
    if (i === groups.length - 1) share = Math.max(0, 100 - acc);
    acc += share;
    return { id: g.id, name: g.name, claim: g.claim, reasons: g.reasons, count: g.commentIds.length, share };
  });
  const inRun = new Set(JSON.parse(done.comment_ids));
  const myLatest = [...myIds].reverse().find((id) => inRun.has(id));
  const myGroup = myLatest != null ? groups.find((g) => g.commentIds.includes(myLatest)) : null;
  const ids = new Set(shaped.map((g) => g.id));
  const inter = (res.intersections || []).filter((x) => ids.has(x.a) && ids.has(x.b));
  return {
    ready: true, runId: done.id, total: list.length, updatedAt: done.finished_at,
    groups: shaped, intersections: inter,
    myGroupId: myGroup ? myGroup.id : null,
    myPending: myIds.some((id) => !inRun.has(id)),
    updating: stale,
  };
}

async function maybeRebuild(env, article, { force = false } = {}) {
  if (!env.ANTHROPIC_API_KEY) return;
  const list = await visibleComments(env, article);
  if (list.length < MIN_COMMENTS) return;
  const sig = await signatureOf(list);
  const done = await env.DB.prepare("SELECT signature, result FROM map_runs WHERE article = ? AND status = 'done' ORDER BY id DESC LIMIT 1").bind(article).first();
  if (!force && done && done.signature === sig) return;
  const running = await env.DB.prepare("SELECT id FROM map_runs WHERE article = ? AND status = 'running' AND created_at > datetime('now', ?) LIMIT 1").bind(article, `-${RUN_STALE_SEC} seconds`).first();
  if (running) return;
  const ins = await env.DB.prepare("INSERT INTO map_runs (article, signature, status, comment_ids) VALUES (?, ?, 'running', ?) RETURNING id").bind(article, sig, JSON.stringify(list.map((c) => c.id))).first();
  try {
    const prev = done && !force ? JSON.parse(done.result) : null;
    const { result, model } = await aiCluster(env, ARTICLES[article], list, prev);
    await env.DB.prepare("UPDATE map_runs SET status = 'done', result = ?, model = ?, finished_at = datetime('now') WHERE id = ?").bind(JSON.stringify(result), model, ins.id).run();
  } catch (e) {
    console.error("cluster", e.message);
    await env.DB.prepare("UPDATE map_runs SET status = 'failed', error = ?, finished_at = datetime('now') WHERE id = ?").bind(String(e.message).slice(0, 500), ins.id).run();
  }
  // 묶는 동안 댓글이 또 바뀌었으면 한 번 더
  const after = await signatureOf(await visibleComments(env, article));
  if (after !== sig) await maybeRebuild(env, article);
}

// ── Claude 호출 ──
// noThinking: 짧은 글(댓글 초안)은 생각 단계를 끔. 켜 두면 생각에 토큰을 다 써서 문장이 중간에 잘릴 수 있음
async function claude(env, models, { system, user, maxTokens, noThinking = false }) {
  let lastErr;
  for (const model of models) {
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }], ...(noThinking ? { thinking: { type: "disabled" } } : {}) }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(`${model} ${r.status} ${d.error?.message || ""}`);
      // 답이 끝까지 안 나오고 잘렸으면 실패로 보고 다음 모델(그다음엔 예비 문장틀)로 넘어감
      if (d.stop_reason === "max_tokens") throw new Error(`${model} max_tokens`);
      const text = (d.content || []).filter((c) => c.type === "text").map((c) => c.text).join("").trim();
      if (!text) throw new Error(`${model} empty`);
      return { text, model };
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

async function aiDraft(env, art, a, form) {
  const F = FORMS[form];
  const lines = answerLines(art, a).map((l, i) => `${i + 1}. 질문: ${l.q}\n   답: ${l.a}`).join("\n");
  const system = [
    "너는 PRISM에서 사용자가 시사 이슈에 대한 자기 생각을 정리하도록 돕는 도우미야.",
    "사용자가 질문에 고르거나 쓴 답만 이어서, 사용자가 댓글로 다듬어 쓸 '정리 초안'을 1인칭으로 써.",
    "규칙:",
    "- 사용자가 고르거나 쓴 내용만 쓴다. 새로운 의견, 사실, 숫자, 예시를 덧붙이지 않는다.",
    "- 찬반 결론이나 옳고 그름 판단을 새로 만들지 않는다. 모르겠다고 했으면 모르겠다고 쓴다.",
    "- 키워드는 자연스러운 문장으로 풀어 쓴다. 따옴표로 감싸지 않는다.",
    "- 사용자가 직접 쓴 글이 있으면 그 뜻을 살려 자연스럽게 녹인다.",
    "- 초안 문장만 출력한다. 제목, 설명, 따옴표, 머리말 없이.",
    "",
    `이번에 쓸 양식: ${F.name}`,
    `양식 규칙: ${F.rule}`,
    `이 양식의 예시 (같은 이슈, 다른 답): ${art.draftExamples[String(form)]}`,
  ].join("\n");
  const user = `이슈: ${art.issue.title}\n오늘의 질문: ${art.issue.question.replace(/\n/g, " ")}\n\n사용자의 답:\n${lines}\n\n위 답만으로 「${F.name}」 양식의 정리 초안을 써 줘.`;
  const { text } = await claude(env, DRAFT_MODELS, { system, user, maxTokens: 1000, noThinking: true });
  return text.replace(/^["“'「]|["”'」]$/g, "").trim();
}

async function aiCluster(env, art, list, prev) {
  const system = [
    "너는 PRISM의 '의견 지도'를 만드는 도우미야. 한 이슈에 달린 댓글들을 '왜 그렇게 생각하는지(이유·입장)'가 비슷한 것끼리 묶어.",
    "규칙:",
    "1. 묶음은 3~5개, 기본은 4개. 묶음마다 댓글이 3개 이상이어야 한다.",
    "   - 묶음은 '어떤 입장·해결 방향을 지지하는지'(댓글의 주된 주장)로 나눈다.",
    "   - 여러 입장에 걸쳐 덧붙는 조건(예: 결과 공개, 미리 안내)은 묶음 기준으로 쓰지 말고, 아래 공통 교차점으로 잡는다.",
    "2. 모든 댓글을 정확히 한 묶음에 넣는다. 빠뜨리거나 두 번 넣지 않는다.",
    "3. 묶음 이름(name)은 2~10자의 중립적인 명사구. 찬반이나 옳고 그름을 판정하지 않는다.",
    "4. claim: 이 묶음의 핵심 주장을 해요체 한 문장으로. reasons: 주요 이유 2~3개, 각각 짧은 해요체 문장. 댓글에 없는 내용은 쓰지 않는다.",
    "5. 공통 교차점(intersections): 서로 다른 두 묶음의 댓글들이 같은 조건이나 가치를 말할 때만 잡는다. 억지로 만들지 않는다. 0~3개.",
    "   - a, b: 두 묶음의 id",
    "   - title: 공통점을 10~25자로 (예: '조사 기준과 결과를 투명하게 공개')",
    "   - common: '두 묶음 모두 …' 로 시작하는 해요체 한 문장",
    "   - diverge: 'A 이름 쪽은 …, B 이름 쪽은 …' 형태로 의견이 갈리는 지점을 해요체 한 문장으로",
    "   - commentIds: 근거가 되는 댓글 id (두 묶음에서 각각 1개 이상)",
    "6. 이전 결과가 주어지면, 댓글 구성이 크게 바뀌지 않은 한 묶음 이름과 구성을 최대한 유지한다.",
    "출력은 JSON 하나만. 다른 글은 쓰지 않는다:",
    '{"groups":[{"id":"g1","name":"","claim":"","reasons":[""],"commentIds":[1]}],"intersections":[{"a":"g1","b":"g2","title":"","common":"","diverge":"","commentIds":[1,2]}]}',
  ].join("\n");
  const prevText = prev ? `\n\n이전 결과 (참고):\n${JSON.stringify({ groups: prev.groups.map((g) => ({ id: g.id, name: g.name, commentIds: g.commentIds })), intersections: (prev.intersections || []).map((x) => ({ a: x.a, b: x.b, title: x.title })) })}` : "";
  const hint = art.mapHint ? `\n팀이 예상한 입장 축 (참고용. 댓글이 다르게 나뉘면 댓글을 따른다): ${art.mapHint.join(" / ")}` : "";
  const user = `이슈: ${art.issue.title}\n오늘의 질문: ${art.issue.question.replace(/\n/g, " ")}${hint}\n\n댓글 ${list.length}개:\n${list.map((c) => `[${c.id}] ${c.body.replace(/\n/g, " ")}`).join("\n")}${prevText}`;
  const { text, model } = await claude(env, MAP_MODELS, { system, user, maxTokens: 16000 });
  const raw = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  return { result: validateMap(raw, list), model };
}

function validateMap(raw, list) {
  const ids = new Set(list.map((c) => c.id));
  const used = new Set();
  let groups = (raw.groups || []).map((g, i) => ({
    id: String(g.id || `g${i + 1}`),
    name: String(g.name || "").slice(0, 20),
    claim: String(g.claim || ""),
    reasons: (g.reasons || []).map(String).slice(0, 3),
    commentIds: (g.commentIds || []).map(Number).filter((id) => ids.has(id) && !used.has(id) && used.add(id)),
  })).filter((g) => g.name && g.commentIds.length);
  if (groups.length < 2) throw new Error("groups<2");
  // 빠진 댓글은 가장 큰 묶음에 (지도 비율이 어긋나지 않게)
  const missing = [...ids].filter((id) => !used.has(id));
  if (missing.length) groups.sort((x, y) => y.commentIds.length - x.commentIds.length)[0].commentIds.push(...missing);
  groups.sort((x, y) => y.commentIds.length - x.commentIds.length);
  const gid = new Set(groups.map((g) => g.id));
  const intersections = (raw.intersections || []).filter((x) => gid.has(String(x.a)) && gid.has(String(x.b)) && x.a !== x.b && x.common).slice(0, 3).map((x) => ({
    a: String(x.a), b: String(x.b), title: String(x.title || ""), common: String(x.common), diverge: String(x.diverge || ""),
    commentIds: (x.commentIds || []).map(Number).filter((id) => ids.has(id)),
  }));
  return { groups, intersections };
}
