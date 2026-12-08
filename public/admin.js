// PRISM 시연 웹 운영자 페이지
const root = document.getElementById("root");
const KK = "prism-admin-key";
let key = sessionStorage.getItem(KK) || "";
let data = null, timer = null;

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style") el.style.cssText = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
async function api(path, body) {
  const r = await fetch(path, { method: body ? "POST" : "GET", headers: { "x-admin-key": key, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 403) { logout("비밀번호가 맞지 않아요."); throw new Error("403"); }
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "실패했어요");
  return r;
}
function toast(t) {
  const el = h("div", { class: "toast" }, t);
  document.body.append(el);
  setTimeout(() => el.remove(), 2200);
}
const kst = (s) => {
  if (!s) return "-";
  const d = new Date(String(s).replace(" ", "T") + (String(s).endsWith("Z") ? "" : "Z"));
  return d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

function login(err) {
  clearInterval(timer);
  const input = h("input", { type: "password", placeholder: "운영자 비밀번호", autocomplete: "current-password" });
  const go = () => { key = input.value.trim(); sessionStorage.setItem(KK, key); load(); };
  input.addEventListener("keydown", (e) => e.key === "Enter" && go());
  root.replaceChildren(h("div", { class: "login" },
    h("h2", { style: "margin:0;font-size:20px" }, "Prism 운영자 페이지"),
    h("div", { class: "muted" }, "시연 웹 참여 현황을 보고 댓글·의견 지도를 관리해요."),
    input, err ? h("div", { class: "err" }, err) : null,
    h("button", { class: "btn pri", onclick: go }, "들어가기")));
  setTimeout(() => input.focus(), 50);
}
function logout(msg) { sessionStorage.removeItem(KK); key = ""; login(msg); }

async function load() {
  if (!key) return login();
  try {
    data = await (await api("/api/admin/overview")).json();
    draw();
    clearInterval(timer);
    timer = setInterval(async () => { try { data = await (await api("/api/admin/overview")).json(); draw(); } catch {} }, 15000);
  } catch (e) { if (e.message !== "403") login("불러오지 못했어요: " + e.message); }
}

function bar(label, n, max) {
  return h("div", { class: "bar" }, h("span", {}, label), h("div", { class: "track" }, h("div", { class: "fill", style: `width:${max ? Math.round((n / max) * 100) : 0}%` })), h("span", { class: "n" }, n));
}
const FORM = { 1: "①관심→생각", 2: "②결론 먼저", 3: "③궁금한 점", 4: "④무엇보다", 5: "⑤한 문장" };
const MODE = { comment_draft: "댓글 초안으로", private: "비공개 저장", skipped: "건너뜀" };

function draw() {
  const d = data;
  const sum = (f) => d.articles.reduce((s, a) => s + (f(a) || 0), 0);
  const head = h("header", {},
    h("h1", {}, h("img", { src: "/assets/logo-symbol.png", alt: "" }), "Prism 운영자"),
    h("span", { class: "muted" }, `업데이트 ${new Date(d.now).toLocaleTimeString("ko-KR")} · 15초마다 새로고침`),
    h("div", { class: "sp" }),
    h("button", { class: "btn", onclick: load }, "새로고침"),
    h("button", { class: "btn", onclick: () => window.open("/", "_blank") }, "시연 웹 열기"),
    h("button", { class: "btn dan", onclick: openReset }, "시연 초기화"),
    h("button", { class: "btn", onclick: () => logout() }, "나가기"));
  const kpis = h("div", { class: "kpis" },
    kpi("참여자 (닉네임 등록)", d.users), kpi("최근 10분 활동", d.active),
    kpi("참여자 댓글", sum((a) => a.comments.users)), kpi("생각 정리 완료", sum((a) => a.modes.filter((m) => m.mode !== "skipped").reduce((s, m) => s + m.n, 0))),
    kpi("초안으로 쓴 댓글", sum((a) => a.comments.fromDraft)));
  const exp = h("div", { class: "card" }, h("h2", {}, "데이터 내보내기 (CSV · 엑셀에서 열림)"),
    h("div", { class: "row" }, [["participants", "참여자별 요약"], ["comments", "댓글 전체"], ["thoughts", "생각 정리"], ["events", "행동 기록"], ["users", "참여자 목록"]].map(([t, l]) =>
      h("button", { class: "btn", onclick: () => download(t) }, l))));
  root.replaceChildren(head, h("main", {}, kpis, h("div", { class: "grid" }, d.articles.map(articleCard)), exp));
}
const kpi = (l, v) => h("div", { class: "kpi" }, h("div", { class: "l" }, l), h("div", { class: "v" }, v ?? 0));

function articleCard(a) {
  const f = a.funnel, max = Math.max(1, f.briefing, f.thought, f.comment, f.map);
  const c = a.comments;
  const s1 = Object.entries(a.s1).sort((x, y) => y[1] - x[1]);
  const run = a.lastRun;
  return h("div", { class: "card" },
    h("div", {}, h("div", { class: "cat" }, a.category), h("h2", {}, a.title)),
    h("div", { class: "sec" }, h("div", { class: "h" }, "단계별 들어온 사람"),
      bar("1 브리핑", f.briefing, max), bar("2 생각 정리", f.thought, max), bar("3 댓글", f.comment, max), bar("4 의견 지도", f.map, max)),
    h("div", { class: "sec" }, h("div", { class: "h" }, "댓글"),
      h("div", { class: "chips" },
        h("span", { class: "chip" }, "참여자 ", h("b", {}, c.users || 0)), h("span", { class: "chip" }, "예시 ", h("b", {}, c.seeds || 0)),
        h("span", { class: "chip" }, "초안으로 씀 ", h("b", {}, c.fromDraft || 0)), h("span", { class: "chip" }, "초안 고쳐 씀 ", h("b", {}, c.draftEdited || 0)),
        h("span", { class: "chip" }, "숨김 ", h("b", {}, c.hidden || 0)), h("span", { class: "chip" }, "삭제 ", h("b", {}, c.deleted || 0)))),
    h("div", { class: "sec" }, h("div", { class: "h" }, "생각 정리"),
      h("div", { class: "chips" }, a.modes.length ? a.modes.map((m) => h("span", { class: "chip" }, `${MODE[m.mode] || m.mode} `, h("b", {}, m.n))) : h("span", { class: "muted" }, "아직 없어요")),
      a.sources.length ? h("div", { class: "chips" }, a.sources.map((s) => h("span", { class: "chip" }, `${s.s === "ai" ? "AI" : "문장틀"} ${FORM[s.f] || "-"} `, h("b", {}, s.n)))) : null,
      s1.length ? h("div", { class: "chips" }, s1.map(([k, n]) => h("span", { class: "chip" }, `${k} `, h("b", {}, n)))) : null),
    h("div", { class: "sec" }, h("div", { class: "h" }, "의견 지도 ", run ? h("span", { class: "status " + run.status }, { done: "완료", running: "묶는 중", failed: "실패" }[run.status] || run.status) : null,
        a.map ? h("span", { class: "muted" }, ` · ${kst(a.map.finishedAt)} · ${a.map.model}`) : null),
      a.map ? a.map.groups.map((g) => h("div", { class: "grp" }, h("span", {}, h("b", {}, g.name), " ", h("span", { class: "muted" }, g.claim)), h("span", { class: "muted" }, `${g.count}개`))) : h("span", { class: "muted" }, "아직 없어요"),
      a.map ? a.map.intersections.map((x) => {
        const n = (id) => a.map.groups.find((g) => g.id === id)?.name || id;
        return h("div", { class: "x" }, h("b", {}, `${n(x.a)} × ${n(x.b)}`), " · ", x.title || x.common);
      }) : null,
      run && run.status === "failed" ? h("div", { class: "err" }, run.error) : null),
    h("div", { class: "row" },
      h("button", { class: "btn", onclick: () => openComments(a) }, "댓글 관리"),
      h("button", { class: "btn", onclick: (e) => rebuild(a, e.currentTarget) }, "의견 지도 다시 만들기")));
}

async function rebuild(a, btn) {
  if (!confirm(`'${a.title}' 의견 지도를 처음부터 다시 묶을까요?\n지금 묶음과 이름이 달라질 수 있어요.`)) return;
  btn.disabled = true;
  try { await api(`/api/admin/rebuild?article=${a.id}`); toast("다시 묶는 중이에요. 20초쯤 걸려요"); setTimeout(load, 20000); } catch (e) { toast(e.message); }
  btn.disabled = false;
}

async function openComments(a) {
  const dlg = h("dialog", {});
  const list = h("div", {}, h("div", { class: "cm muted" }, "불러오는 중..."));
  dlg.append(h("div", { class: "dlg-h" }, h("h3", {}, `댓글 관리 · ${a.title}`), h("button", { class: "btn", onclick: () => { dlg.close(); dlg.remove(); load(); } }, "닫기")), list);
  document.body.append(dlg); dlg.showModal();
  const fill = async () => {
    const rows = await (await api(`/api/admin/comments?article=${a.id}`)).json();
    list.replaceChildren(...rows.map((c) => {
      const off = c.hidden || c.deleted_at;
      return h("div", { class: "cm" + (off ? " off" : "") },
        h("div", { class: "b" },
          h("div", {}, c.seed ? h("span", { class: "tag seed" }, "예시") : null, c.from_draft ? h("span", { class: "tag draft" }, c.draft_edited ? "초안 고쳐 씀" : "초안 그대로") : null,
            c.deleted_at ? h("span", { class: "tag" }, "작성자 삭제") : null, c.hidden ? h("span", { class: "tag" }, "숨김") : null,
            h("b", {}, c.nickname), " ", h("span", { class: "muted" }, kst(c.created_at) + (c.edited_at ? " · 수정됨" : ""))),
          h("div", { class: "txt" }, c.body)),
        c.deleted_at ? null : h("button", { class: "btn" + (c.hidden ? "" : " dan"), onclick: async (e) => {
          e.currentTarget.disabled = true;
          try { await api("/api/admin/hide", { id: c.id, hidden: !c.hidden }); toast(c.hidden ? "다시 보이게 했어요" : "숨겼어요. 의견 지도도 다시 묶어요"); await fill(); } catch (err) { toast(err.message); }
        } }, c.hidden ? "다시 보이기" : "숨기기"));
    }));
  };
  fill().catch((e) => list.replaceChildren(h("div", { class: "cm err" }, e.message)));
}

function openReset() {
  const dlg = h("dialog", {});
  const input = h("input", { placeholder: "초기화 라고 입력" });
  const users = h("input", { type: "checkbox" });
  const btn = h("button", { class: "btn dan" }, "초기화하기");
  btn.addEventListener("click", async () => {
    if (input.value.trim() !== "초기화") { toast("'초기화'라고 입력해 주세요"); return; }
    btn.disabled = true;
    try { await api(`/api/admin/reset${users.checked ? "?users=1" : ""}`); toast("초기화했어요"); dlg.close(); dlg.remove(); load(); } catch (e) { toast(e.message); btn.disabled = false; }
  });
  dlg.append(h("div", { class: "dlg-h" }, h("h3", {}, "시연 초기화"), h("button", { class: "btn", onclick: () => { dlg.close(); dlg.remove(); } }, "닫기")),
    h("div", { class: "confirm" },
      h("div", {}, "참여자가 남긴 댓글과 생각 정리 기록을 모두 지우고, 기사마다 예시 댓글 18개와 미리 만든 의견 지도로 돌아가요. 되돌릴 수 없어요."),
      h("label", { class: "row" }, users, "참여자 닉네임과 행동 기록도 지우기 (닉네임을 다시 쓸 수 있게)"),
      input, btn));
  document.body.append(dlg); dlg.showModal();
}

async function download(t) {
  try {
    const r = await api(`/api/admin/csv?table=${t}`);
    const blob = await r.blob();
    const a = h("a", { href: URL.createObjectURL(blob), download: `prism-${t}.csv` });
    document.body.append(a); a.click(); a.remove();
  } catch (e) { toast(e.message); }
}

load();
