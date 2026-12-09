// PRISM 시연 웹 — 스플래시 → 온보딩 → 닉네임·동의 → 홈 피드(기사 3개) → 브리핑 → 생각 정리 → 댓글 → 의견 지도
import C from "/content.js?v=6";
import { resolveThought, templateDraft, pickForm, s1Display, s2Display, s3Display } from "/draft.js?v=4";

const A_ = (n) => `/assets/${n}`;
const app = document.getElementById("app");
const ART = Object.fromEntries(C.articles.map((a) => [a.id, a]));

// ── 작은 도구 ────────────────────────────────────────────
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style") el.style.cssText = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat(9)) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}
const img = (n, cls, extra = {}) => h("img", { src: A_(n), alt: "", class: cls, ...extra });
const p = (cls, ...t) => h("p", { class: cls }, ...t);
const svg = (vb, d, cls) => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", vb);
  if (cls) s.setAttribute("class", cls);
  for (const one of [].concat(d)) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", one);
    s.append(path);
  }
  return s;
};
const checkSvg = () => svg("0 0 16 16", "M13.3333 4L6 11.3333L2.66667 8");
const ICON = {
  // 피그마 Icon/message-circle · Icon/waypoints (Lucide, 선 1.5)
  comment: () => svg("0 0 24 24", "M2.992 16.342C3.13904 16.7129 3.17178 17.1193 3.086 17.509L2.021 20.799C1.98668 20.9658 1.99556 21.1387 2.04678 21.3011C2.09799 21.4636 2.18986 21.6103 2.31367 21.7273C2.43747 21.8443 2.58911 21.9277 2.7542 21.9697C2.91929 22.0116 3.09236 22.0107 3.257 21.967L6.67 20.969C7.03772 20.8961 7.41853 20.9279 7.769 21.061C9.90439 22.0582 12.3234 22.2692 14.5992 21.6567C16.8749 21.0442 18.8613 19.6477 20.2077 17.7134C21.5541 15.7791 22.1741 13.4314 21.9583 11.0845C21.7425 8.73769 20.7047 6.54247 19.0281 4.88619C17.3514 3.22992 15.1437 2.21904 12.7944 2.0319C10.4451 1.84475 8.10513 2.49338 6.18744 3.86334C4.26975 5.23329 2.89753 7.23654 2.31289 9.51964C1.72825 11.8027 1.96877 14.219 2.992 16.342Z", "ic-line fig"),
  map: () => svg("-1.25 -1.25 24 24", ["M9.336 4.164L4.164 9.336M17.336 12.164L12.164 17.336M4.75 10.75H16.75", "M12.75 18.75C12.75 19.8546 11.8546 20.75 10.75 20.75C9.64543 20.75 8.75 19.8546 8.75 18.75C8.75 17.6454 9.64543 16.75 10.75 16.75C11.8546 16.75 12.75 17.6454 12.75 18.75Z", "M12.75 2.75C12.75 3.85457 11.8546 4.75 10.75 4.75C9.64543 4.75 8.75 3.85457 8.75 2.75C8.75 1.64543 9.64543 0.75 10.75 0.75C11.8546 0.75 12.75 1.64543 12.75 2.75Z", "M20.75 10.75C20.75 11.8546 19.8546 12.75 18.75 12.75C17.6454 12.75 16.75 11.8546 16.75 10.75C16.75 9.64543 17.6454 8.75 18.75 8.75C19.8546 8.75 20.75 9.64543 20.75 10.75Z", "M4.75 10.75C4.75 11.8546 3.85457 12.75 2.75 12.75C1.64543 12.75 0.75 11.8546 0.75 10.75C0.75 9.64543 1.64543 8.75 2.75 8.75C3.85457 8.75 4.75 9.64543 4.75 10.75Z"], "ic-line fig"),
  back: () => svg("0 0 24 24", ["M19 12H5", "M12 19l-7-7 7-7"], "ic-line"),
  close: () => svg("0 0 24 24", ["M18 6 6 18", "M6 6l12 12"], "ic-line"),
  left: () => svg("0 0 24 24", "M15 18l-6-6 6-6", "ic-line"),
  right: () => svg("0 0 24 24", "M9 18l6-6-6-6", "ic-line"),
  check: () => svg("0 0 24 24", ["M22 11.1V12a10 10 0 1 1-5.9-9.1", "M22 4 12 14l-3-3"], "ic-line"),
  info: () => svg("0 0 24 24", ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z", "M12 16v-4", "M12 8h0"], "ic-line"),
  refresh: () => svg("0 0 24 24", ["M3 12a9 9 0 0 1 15-6.7L21 8", "M21 3v5h-5", "M21 12a9 9 0 0 1-15 6.7L3 16", "M8 16H3v5"], "ic-line"),
  home: () => svg("0 0 24 24", ["M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z"], "ic-line"),
  bookmark: (on) => svg("0 0 24 24", "M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z", "ic-line" + (on ? " filled" : "")),
  gear: () => svg("0 0 24 24", ["M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.5a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.5a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2Z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"], "ic-line"),
  chevron: () => svg("0 0 24 24", "M9 18l6-6-6-6", "ic-line chev"),
  down: () => svg("0 0 24 24", "M6 9l6 6 6-6", "ic-line chev"),
};
async function api(path, data, { timeout = 15000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(path, {
      method: data ? "POST" : "GET",
      headers: data ? { "content-type": "application/json" } : {},
      body: data ? JSON.stringify(data) : undefined,
      signal: ctrl.signal,
    });
    let d = {};
    try { d = await r.json(); } catch {}
    if (!r.ok) {
      // A 401 means the server lost this session (e.g. the demo was reset); start over from the splash screen
      if (r.status === 401) resetSession();
      throw Object.assign(new Error(d.error || "잠시 후 다시 시도해 주세요."), { status: r.status, data: d });
    }
    return d;
  } finally {
    clearTimeout(t);
  }
}
function parseUTC(s) {
  if (!s) return null;
  const d = new Date(String(s).replace(" ", "T") + (String(s).endsWith("Z") ? "" : "Z"));
  return isNaN(d) ? null : d;
}
function ago(s) {
  const d = parseUTC(s);
  if (!d) return "";
  const sec = (Date.now() - d.getTime()) / 1000;
  if (sec < 60) return "방금";
  if (sec < 3600) return `${Math.floor(sec / 60)}분 전`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}시간 전`;
  return `${Math.floor(sec / 86400)}일 전`;
}

// ── 상태 (새로고침해도 하던 곳으로) ───────────────────────────
const KEY = "prism-demo-v1";
const blankArt = () => ({
  brChip: 0,
  th: { stage: 1, s1Key: null, s1Clue: null, s1Text: "", otherOpen: false, s2Index: null, s2Clue: null, s2Text: "", s3Keywords: [], s3Unknown: false, s3Clue: null, s3Text: "", draft: "", draftInitial: "", draftSource: "", draftForm: null, saved: null },
  composer: { text: "", fromDraft: false, draftText: "", banner: false },
  myCommentIds: [],
});
const blank = () => ({ step: null, ob: 0, uid: null, nickname: "", nickDraft: "", consents: {}, tips: {}, cur: null, arts: {}, saved: {}, actTab: "saved", doc: null });
let S = (() => {
  try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch { return blank(); }
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
// The server no longer knows this uid (demo reset), so drop local state and show the splash screen
function resetSession() { S = blank(); UI.sheet = null; UI.nextCard = false; UI.toast = null; UI.sendError = ""; UI.thError = ""; save(); render(); }
const cur = () => ART[S.cur] || C.articles[0];
const st = (id = S.cur) => (S.arts[id] ||= blankArt());
const STEP_NO = { briefing: 1, thought: 2, comment: 3, map: 4 };
const STEP_LABEL = ["", "브리핑 읽기", "내 생각 정리", "댓글 남기기", "의견 지도 보기"];
const UI = { counts: {}, comments: null, commentsFor: null, map: null, mapFor: null, sel: null, cross: false, pickA: null, toast: null, nextCard: false, timers: [], nickErr: "", suggestions: [], sheet: null, sending: false, sendError: "", thSaving: false, thError: "", drafting: false };

function clearTimers() { UI.timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); UI.timers = []; }
function go(step, opts = {}) {
  const prev = S.step;
  if (opts.article && opts.article !== S.cur) {
    S.cur = opts.article;
    UI.comments = null; UI.map = null; UI.sel = null; UI.cross = false; UI.pickA = null;
  }
  S.step = step;
  if (step === "activity" && prev !== "activity") UI.activity = null;
  save();
  if (prev !== step) { logEvent(step, "enter", ""); flushEvents(); }
  UI.sheet = null;
  UI.toast = null;
  UI.nextCard = false;
  shown.clear();
  if (!opts.keepScroll) window.scrollTo(0, 0);
  render();
}

// ── 행동 기록 ───────────────────────────────────────────
let evQ = [];
function logEvent(step, action, value) {
  evQ.push({ article: STEP_NO[step] || step === "thought" ? S.cur : "", step, action, value: String(value ?? "").slice(0, 200) });
  if (evQ.length >= 8) flushEvents();
}
function flushEvents() {
  if (!evQ.length || !S.uid) return;
  const events = evQ; evQ = [];
  fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ uid: S.uid, events }), keepalive: true }).catch(() => {});
}
setInterval(flushEvents, 8000);
document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flushEvents());

// ── 공통 조각 ─────────────────────────────────────────────
// 얇은 단계 바: ← · STEP n/4 · 단계 이름 · 아래 3px 진행선
function stepBar(n) {
  return h("div", { class: "stepbar thin" },
    h("div", { class: "row" },
      h("button", { class: "back-btn", "aria-label": "홈으로", onclick: () => go("home") }, ICON.back()),
      h("div", { class: "step-pill t11b" }, `STEP ${n}/4`), p("t13m", STEP_LABEL[n])),
    h("div", { class: "progress" }, [1, 2, 3, 4].map((i) => h("i", { class: i <= n ? "on" : "" }))));
}
function tabs(active) {
  const cnt = UI.counts[S.cur];
  const items = [["briefing", "브리핑"], ["comment", cnt != null ? `댓글 ${cnt}` : "댓글"], ["map", "의견 지도"]];
  return h("div", { class: "tabs", role: "tablist" }, items.map(([k, label]) =>
    h("button", {
      class: "tab" + (k === active ? " on" : ""), role: "tab", "aria-selected": k === active ? "true" : "false",
      onclick: () => k !== active && go(k),
    }, label)));
}
function issueHeader() {
  const I = cur().issue;
  return h("div", { class: "issue-header" },
    p("t14m c-brand", I.category),
    p("t18b", I.title),
    h("div", { class: "ih-row" },
      h("button", { class: "sources-btn", onclick: openSources }, p("t12 c-sec", `출처 ${I.related.length}`), img("chevron-right-sm.svg")),
      saveBtn(S.cur, "sm")));
}
function relatedCard(r) {
  return h("a", { class: "related-card" + (r.primary ? " primary" : ""), href: r.url, target: "_blank", rel: "noopener noreferrer", onclick: () => logEvent("briefing", "related", r.title) },
    h("div", { class: "type-row" }, p("t12m c-brand", r.type), img("external-link.svg")),
    p("t14m", r.title), p("t12 c-sec", r.source), p("t12 c-ter", r.reason));
}
function openSources() {
  const I = cur().issue;
  UI.sheet = () => sheet({ title: "출처", onClose: closeSheet, body: [h("div", { class: "section" }, I.sourceNote ? p("t12 c-sec source-note", I.sourceNote) : null, I.related.map(relatedCard))] });
  render();
}
function closeSheet() { UI.sheet = null; shown.clear(); render(); }
const shown = new Set();
const enter = (key) => (shown.has(key) ? "" : (shown.add(key), " enter"));
function sheet({ title, icon, onClose, body, tight, key, noDim, cls, skey }) {
  const k = key || title;
  // 아래 버튼 줄(.sheet-actions)은 스크롤 영역 밖 시트 바닥에 고정
  const items = [body].flat(9).filter((x) => x != null && x !== false);
  const isFoot = (x) => x instanceof Element && x.classList.contains("sheet-actions");
  const main = items.filter((x) => !isFoot(x)), foot = items.filter(isFoot);
  return [
    noDim ? null : h("div", { class: "dim" + enter("dim:" + k), onclick: onClose }),
    h("div", { class: "sheet" + (cls ? " " + cls : "") + enter("sheet:" + k), role: "dialog", "aria-label": title, "data-key": skey || k },
      h("div", { class: "sheet-head" }, h("div", { class: "handle" }),
        h("div", { class: "title-row" }, icon ? img(icon) : null, p("t16b", title),
          h("button", { class: "icon-btn", "aria-label": "닫기", onclick: onClose }, img("x.svg")))),
      h("div", { class: "sheet-body" + (tight ? " tight" : "") + (foot.length ? " has-foot" : "") }, main),
      foot.length ? h("div", { class: "sheet-foot" }, foot) : null),
  ];
}
function chip(label, selected, onclick, extra = {}) {
  return h("button", { class: "chip" + (selected ? " sel" : "") + (extra.dashed ? " dashed" : ""), onclick, "aria-pressed": selected ? "true" : "false" },
    selected && !extra.noCheck ? img("check-brand.svg") : extra.dashed ? img("plus-brand.svg") : null, label);
}
function coach(key, text, style, pointer = "down") {
  if (S.tips[key]) return null;
  S.tips[key] = true; save();
  const el = h("div", { class: "coach", style, onclick: () => el.remove() },
    pointer === "up" ? img("tip-pointer-up.svg") : null,
    h("div", { class: "bubble" }, text),
    pointer === "down" ? img("tip-pointer.svg") : null);
  UI.timers.push(setTimeout(() => el.remove(), 5000));
  return el;
}
function textArea({ value, placeholder, max = 500, oninput, brand, rows = 3 }) {
  const count = p("t12 count c-ter", `${(value || "").length} / ${max}`);
  const ta = h("textarea", { maxlength: max, placeholder, rows });
  ta.value = value || "";
  ta.addEventListener("input", () => { count.textContent = `${ta.value.length} / ${max}`; oninput(ta.value); });
  return h("div", { class: "textarea-wrap" + (brand ? " brand" : "") }, ta, count);
}
async function loadFeed() {
  try { const d = await api("/api/feed"); UI.counts = d.counts || {}; } catch {}
}
async function refreshComments() {
  const id = S.cur;
  try {
    const d = await api(`/api/comments?article=${encodeURIComponent(id)}`);
    if (S.cur !== id) return null;
    UI.comments = d.comments; UI.commentsFor = id;
    if (UI.counts[id] !== d.count) {
      UI.counts[id] = d.count;
      document.querySelectorAll(".tab").forEach((t) => { if (t.textContent.startsWith("댓글")) t.textContent = `댓글 ${d.count}`; });
    }
    return d;
  } catch { return null; }
}

// ── 렌더 ─────────────────────────────────────────────────
function render() {
  clearTimers();
  const scr = ({ splash, onboarding, nickname, consent, home, briefing, thought: briefing, comment, map, activity, settings, doc: docPage })[S.step] || splash;
  const nodes = [scr()];
  if (S.step === "thought") nodes.push(thoughtSheet());
  if (UI.sheet) nodes.push(UI.sheet());
  if (UI.nextCard) nodes.push(nextCard());
  if (UI.toast) nodes.push(h("div", { class: "toast" + (["home", "activity", "settings"].includes(S.step) && !UI.sheet ? " above-nav" : ""), role: "status" }, UI.toast));
  // 같은 시트를 다시 그릴 때 스크롤 위치 유지 (칩을 눌러도 위로 튀지 않게)
  const prevBody = app.querySelector(".sheet .sheet-body");
  const prevKey = prevBody?.closest(".sheet")?.dataset.key, prevTop = prevBody?.scrollTop || 0;
  app.replaceChildren(...nodes.flat(9));
  const nb = app.querySelector(".sheet .sheet-body");
  if (nb && prevKey && nb.closest(".sheet").dataset.key === prevKey) nb.scrollTop = prevTop;
}

// 스플래시
function splash() {
  const next = () => go(S.uid ? "home" : "onboarding");
  UI.timers.push(setTimeout(next, 1800));
  return h("section", { class: "screen splash", onclick: next },
    h("div", { class: "wordmark-onbrand", role: "img", "aria-label": "Prism" }),
    p("slogan", "여러 관점으로, 내 생각을 정리해요"));
}
const lockup = () => h("div", { class: "top-logo" }, h("div", { class: "lockup" }, img("logo-symbol.png", "sym"), h("div", { class: "wm" }, img("logo-wordmark.png"))));

// 온보딩 그림: 피그마 OB01~03을 그대로 화면 요소로 그림 (원본 해상도 캐릭터 + 벡터 아이콘)
const OBA = (n) => `/assets/ob/${n}`;
const OB_ART = [
  `<div class="abs" style="left:153px;top:162px;width:210px;height:262.5px"><img src="${OBA("char-confident.webp")}" alt=""></div>
   <div class="abs" style="left:130px;top:243px;width:20px;height:20px"><img src="${OBA("dot10.svg")}" alt=""></div>
   <div class="abs" style="left:102px;top:213px;width:26px;height:26px"><img src="${OBA("dot16.svg")}" alt=""></div>
   <div class="ob-bub" style="left:102px;top:106px;width:68px;height:68px"><img src="${OBA("globe.svg")}" alt="" style="width:30px;height:30px"></div>
   <div class="ob-bub" style="left:58px;top:156px;width:56px;height:56px"><img src="${OBA("leaf.svg")}" alt="" style="width:24px;height:24px"></div>
   <div class="ob-chips" style="top:448px">
     <span class="ob-chip sel"><img src="${OBA("check.svg")}" alt="">환경</span><span class="ob-chip sel"><img src="${OBA("check.svg")}" alt="">정치</span><span class="ob-chip">사회</span><span class="ob-chip">경제</span>
   </div>`,
  `<div class="abs" style="left:5px;top:167px;width:170px;height:212.5px;opacity:.25"><img src="${OBA("char-stand.webp")}" alt=""></div>
   <div class="abs" style="left:223px;top:167px;width:170px;height:212.5px;opacity:.25;transform:scaleX(-1)"><img src="${OBA("char-stand.webp")}" alt=""></div>
   <div class="abs" style="left:92px;top:273px;width:210px;height:210px"><img src="${OBA("char-hug.webp")}" alt=""></div>
   <div class="ob-sb" style="left:45.8px;top:317.98px;transform:rotate(-6deg)"><img class="shape" src="${OBA("bubble-l.svg")}" alt=""><div class="c"><img src="${OBA("users.svg")}" alt=""><i style="width:64px"></i><i style="width:44px"></i></div></div>
   <div class="ob-sb" style="left:151px;top:196px"><img class="shape" src="${OBA("bubble-c.svg")}" alt=""><div class="c"><img src="${OBA("leaf2.svg")}" alt=""><i style="width:64px"></i><i style="width:44px"></i></div></div>
   <div class="ob-sb" style="left:251.7px;top:317.6px;transform:rotate(6deg)"><img class="shape" src="${OBA("bubble-r.svg")}" alt=""><div class="c"><img src="${OBA("chart.svg")}" alt=""><i style="width:64px"></i><i style="width:44px"></i></div></div>`,
  `<div class="abs" style="left:143px;top:264px;width:230px;height:230px"><img src="${OBA("char-thinking.webp")}" alt=""></div>
   <div class="ob-note" style="left:36.2px;top:137.6px;transform:rotate(-6deg)"><div class="hd"><img src="${OBA("notebook.svg")}" alt="">내 생각</div><i style="width:118px"></i><i style="width:96px"></i><i style="width:70px"></i></div>
   <div class="abs" style="left:280px;top:223px;width:30px;height:30px"><img src="${OBA("dot20.svg")}" alt=""></div>
   <div class="abs" style="left:260px;top:249px;width:20px;height:20px"><img src="${OBA("dot10b.svg")}" alt=""></div>
   <div class="ob-bub" style="left:275px;top:160px;width:52px;height:52px;background:#fff"><img src="${OBA("lightbulb.svg")}" alt="" style="width:24px;height:24px"></div>`,
];
function obArt(i) {
  const stage = h("div", { class: "ob-stage", "aria-hidden": "true" });
  stage.innerHTML = OB_ART[i]; // 고정된 그림 조각 (사용자 입력 없음)
  const box = h("div", { class: "ob-art" }, stage);
  const fit = () => {
    const s = Math.min(box.clientWidth / 393, box.clientHeight / 500, 1.25);
    if (s > 0) stage.style.transform = `translate(-50%, -50%) scale(${s})`;
  };
  requestAnimationFrame(fit);
  const ro = new ResizeObserver(fit); ro.observe(box);
  return box;
}

// 온보딩 3장 (피그마 OB01~03)
const OB = [
  { title: "관심 분야 이슈를 한눈에", sub: "정치, 사회, 환경 등 관심 있는 분야의\n핵심만 짧고 중립적으로 정리해 드려요", art: "ob1.png" },
  { title: "하나의 이슈, 여러 개의 관점", sub: "서로 다른 입장을 나란히 놓고\n왜 그렇게 생각하는지 비교해 보세요", art: "ob2.png", tint: true },
  { title: "읽고 난 뒤, 내 생각을 기록해요", sub: "가장 중요하게 본 점을 고르거나 직접 적어 두면\n나만의 생각 기록이 쌓여요", art: "ob3.png" },
];
function onboarding() {
  const i = Math.max(0, Math.min(2, S.ob || 0));
  const o = OB[i];
  const done = () => { S.ob = 0; go("nickname"); };
  const next = () => { if (i < 2) { S.ob = i + 1; save(); render(); } else done(); };
  const prev = () => { if (i > 0) { S.ob = i - 1; save(); render(); } };
  const sec = h("section", { class: "screen onboarding" + (o.tint ? " tint" : "") },
    h("div", { class: "topbar end" }, h("button", { class: "icon-btn", "aria-label": "건너뛰기", onclick: done }, ICON.close())),
    h("div", { class: "ob-copy" }, p("t20b", o.title), p("t15 c-sec pre", o.sub)),
    obArt(i),
    h("div", { class: "ob-bottom" },
      h("div", { class: "dots" }, [0, 1, 2].map((k) => h("i", { class: k === i ? "on" : "" }))),
      h("button", { class: "btn btn-primary", onclick: next }, i < 2 ? "다음" : "시작하기")));
  let x0 = null;
  sec.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  sec.addEventListener("touchend", (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (dx < -50) next(); else if (dx > 50) prev();
  });
  return sec;
}

// 닉네임
function nickname() {
  const input = h("input", { class: "input" + (UI.nickErr ? " err" : ""), maxlength: 12, placeholder: "닉네임 (2~12자)", autocomplete: "off", enterkeyhint: "done" });
  input.value = S.nickDraft || "";
  const btn = h("button", { class: "btn btn-primary", disabled: (S.nickDraft || "").trim().length < 2 }, "다음");
  const err = p("t13 c-danger", UI.nickErr || "");
  err.hidden = !UI.nickErr;
  const sugg = h("div", { class: "chips" }, UI.suggestions.map((s) => h("button", { class: "chip", onclick: () => { S.nickDraft = s; UI.nickErr = ""; UI.suggestions = []; save(); render(); } }, s)));
  input.addEventListener("input", () => {
    S.nickDraft = input.value; save();
    btn.disabled = input.value.trim().length < 2;
    if (UI.nickErr) { UI.nickErr = ""; err.hidden = true; input.classList.remove("err"); sugg.replaceChildren(); UI.suggestions = []; }
  });
  const submit = async () => {
    const n = input.value.trim();
    if (n.length < 2) return;
    btn.disabled = true;
    try {
      const r = await api(`/api/nickname/check?name=${encodeURIComponent(n)}`);
      if (r.available) { S.nickname = n; save(); go("consent"); return; }
      UI.nickErr = r.error; UI.suggestions = r.suggestions || []; render();
    } catch (e) { UI.nickErr = "연결이 불안정해요. 다시 눌러 주세요."; render(); }
  };
  btn.addEventListener("click", submit);
  input.addEventListener("keydown", (e) => e.key === "Enter" && submit());
  return h("section", { class: "screen" },
    lockup(),
    h("div", { class: "nick-body" },
      img("ob/char-wave.webp", "char", { style: "width:160px;height:160px" }),
      p("t24b center", "Prism에서 쓸", h("br"), "닉네임을 정해 주세요"),
      p("t15 c-sec center", "로그인 없이 닉네임만으로 참여해요", h("br"), "댓글과 의견 지도에 이 이름이 보여요"),
      h("div", { class: "field" }, input, err, sugg)),
    h("div", { class: "bottom-actions" }, btn));
}

// 동의
function consent() {
  const items = C.consent.items;
  const all = items.every((it) => S.consents[it.id]);
  const box = (on) => h("span", { class: "check" + (on ? " on" : "") }, checkSvg());
  const toggle = (id) => { S.consents[id] = !S.consents[id]; save(); render(); };
  const btn = h("button", { class: "btn btn-primary", disabled: !all || UI.registering }, UI.registering ? h("span", { class: "spinner white" }) : "동의하고 시작하기");
  btn.addEventListener("click", async () => {
    UI.registering = true; render();
    try {
      const r = await api("/api/register", { nickname: S.nickname, consents: Object.fromEntries(items.map((it) => [it.id, !!S.consents[it.id]])) });
      S.uid = r.id; S.nickname = r.nickname; UI.registering = false; save(); go("home");
    } catch (e) {
      UI.registering = false;
      if (e.status === 409) { UI.nickErr = e.message; UI.suggestions = e.data?.suggestions || []; go("nickname"); }
      else { UI.consentErr = e.message; render(); }
    }
  });
  return h("section", { class: "screen" },
    h("div", { class: "topbar" }, h("button", { class: "icon-btn", "aria-label": "뒤로", onclick: () => go("nickname") }, img("arrow-left.svg"))),
    h("div", { class: "consent-body" },
      p("t24b", "서비스 이용을 위해", h("br"), "약관에 동의해 주세요"),
      p("t15 c-sec", "필수 항목에 동의하면 Prism을 시작할 수 있어요"),
      h("button", { class: "agree-all", onclick: () => { const v = !all; items.forEach((it) => (S.consents[it.id] = v)); save(); render(); } }, box(all), p("t15m", "약관 전체 동의")),
      h("div", { class: "agreements" }, items.map((it) =>
        h("div", { class: "agree-row" },
          h("button", { class: "tap", onclick: () => toggle(it.id) }, box(!!S.consents[it.id]), h("span", { class: "label" }, it.label)),
          it.noDetail ? null : h("button", { class: "detail-btn", "aria-label": "전문 보기", onclick: () => openConsentDetail(it) }, img("chevron-right.svg"))))),
      UI.consentErr ? p("t13 c-danger", UI.consentErr) : null),
    h("div", { class: "bottom-actions" }, btn));
}
function docBody(key) {
  const d = C.docs[key];
  if (!d) return h("div", { class: "consent-doc" }, p("t14 c-sec", "준비 중이에요."));
  return h("div", { class: "consent-doc" },
    d.date ? p("t12 c-ter", d.date) : null,
    d.intro ? p("t14", d.intro) : null,
    d.sections ? d.sections.map(([hd, tx]) => h("div", { class: "doc-sec" }, p("t15m", hd), p("t14 c-sec", tx))) : null,
    d.bullets ? h("ul", {}, d.bullets.map(([k, v]) => h("li", { class: "t14" }, k ? h("b", {}, `${k}: `) : null, v))) : null);
}
function openConsentDetail(it) {
  UI.sheet = () => sheet({ title: C.docs[it.doc]?.title || it.label.replace("[필수] ", ""), onClose: closeSheet, body: [docBody(it.doc)] });
  render();
}

// 하단 메뉴: 홈 · 내 활동 · 설정
function bottomNav(active) {
  // 피그마 NavItem: 선택 = 연한 파랑 알약 + 채움 아이콘 + 라벨, 미선택 = 선 아이콘
  const items = [["home", "홈"], ["activity", "내 활동"], ["settings", "설정"]];
  return h("nav", { class: "bnav-wrap" }, h("div", { class: "bnav" }, items.map(([k, label]) => {
    const on = k === active;
    return h("button", { class: "bnav-item" + (on ? " on" : ""), "aria-label": label, "aria-current": on ? "page" : null, onclick: () => !on && go(k) },
      h("img", { src: `/assets/nav/${k}-${on ? "on" : "off"}.svg`, alt: "", width: 24, height: 24 }),
      on ? h("span", { class: "t14m" }, label) : null);
  })));
}
// 이슈 저장 (이 기기에만)
const isSaved = (id) => !!(S.saved || {})[id];
function toggleSave(id, e) {
  if (e) e.stopPropagation();
  S.saved ||= {};
  const on = !isSaved(id);
  if (on) S.saved[id] = Date.now(); else delete S.saved[id];
  save();
  logEvent(S.step, on ? "save" : "unsave", id);
  UI.toast = on ? "이슈를 저장했어요. 내 활동에서 볼 수 있어요" : "저장을 해제했어요";
  render();
  setTimeout(() => { UI.toast = null; render(); }, 1800);
}
function saveBtn(id, cls = "") {
  const on = isSaved(id);
  return h("button", { class: "save-btn " + cls + (on ? " on" : ""), "aria-label": on ? "저장 해제" : "이슈 저장", "aria-pressed": on ? "true" : "false", onclick: (e) => toggleSave(id, e) }, ICON.bookmark(on));
}

// 홈 피드 (기사 3개)
function home() {
  const list = h("div", { class: "feed" });
  const fill = () => list.replaceChildren(...C.articles.map(feedCard));
  fill();
  loadFeed().then(() => S.step === "home" && fill());
  return h("section", { class: "screen home" },
    lockup(),
    h("div", { class: "greeting" },
      img("ob/char-wave.webp", "char", { style: "width:89px;height:89px" }),
      h("div", { class: "g-txt" }, p("t20b", `${S.nickname} 님 반가워요!`), p("t14 c-sec", "오늘도 새로운 관점을 만나볼까요?"))),
    list,
    bottomNav("home"));
}
function feedCard(a) {
  const I = a.issue;
  const n = UI.counts[a.id];
  const open = (step) => (e) => { e.stopPropagation(); logEvent("home", "open", `${a.id}:${step}`); go(step, { article: a.id }); };
  return h("article", { class: "feed-card", role: "link", tabindex: "0", onclick: open("briefing"), onkeydown: (e) => e.key === "Enter" && open("briefing")(e) },
    h("div", { class: "fc-meta" }, p("t14m c-brand", I.category), p("t12 c-sec", `${a.ago} · 출처 ${I.related.length}`)),
    h("div", { class: "fc-img" }, img(a.image, "", { loading: "lazy" })),
    h("div", { class: "fc-text" }, p("fc-title", I.title), a.preview ? p("fc-preview", a.preview) : null),
    h("div", { class: "fc-actions" },
      h("button", { class: "fc-act", "aria-label": "댓글 보기", onclick: open("comment") }, ICON.comment(), p("fc-n", n != null ? String(n) : "·")),
      h("button", { class: "fc-act", "aria-label": "의견 지도 보기", onclick: open("map") }, ICON.map(), p("fc-n", "의견 지도")),
      saveBtn(a.id, "push")));
}

// 브리핑
function briefing() {
  const a = cur(), I = a.issue, s = st();
  const ch = I.impact.chips[s.brChip] || I.impact.chips[0];
  if (UI.counts[S.cur] == null) refreshComments();
  const chipsEl = h("div", { class: "chips" }, I.impact.chips.map((c, i) =>
    // 하나만 고르는 칩이라 체크 아이콘 없이 색으로만 표시 (아이콘이 붙으면 칩이 넓어져 줄 배치가 바뀜)
    chip(c.label, i === s.brChip, () => { s.brChip = i; save(); logEvent("briefing", "chip", c.label); render(); }, { noCheck: true })));
  const card = h("div", { class: "impact-card" },
    h("div", { style: "display:flex;flex-direction:column;gap:4px" }, p("t15m", I.impact.title), p("t12 c-sec", I.impact.guide)),
    chipsEl,
    h("div", { class: "impact-boxes" },
      h("div", { class: "ibox change" }, p("t12m lb", "달라질 수 있는 점"), p("t14", ch.change)),
      h("div", { class: "ibox worry" }, p("t12m lb", "걱정될 수 있는 점"), p("t14", ch.worry)),
      h("div", { class: "ibox unknown" }, p("t12m lb", "아직 모르는 점"), p("t14", ch.unknown))),
    h("div", { class: "divider" }),
    h("div", { class: "note" }, img("circle-check.svg"), h("div", { style: "display:flex;flex-direction:column;gap:4px;flex:1" }, p("t14m", I.note.title), p("t14 c-sec", I.note.body))));
  if (S.step === "briefing") { const tip = coach("brChip", "다른 사람도 눌러서 비교해 보세요", "left:56px;top:62px"); if (tip) card.append(tip); }
  const ctaLabel = s.th.saved ? "다음: 댓글 남기기" : "다음: 내 생각 정리하기";
  return h("section", { class: "screen" },
    h("div", { class: "sticky-top" }, stepBar(S.step === "thought" ? 2 : 1)),
    issueHeader(),
    tabs("briefing"),
    h("div", { class: "br-body" },
      h("div", { class: "br-photo" }, img(a.image, "", { alt: "" })),
      h("div", { class: "today-q" }, p("t12m c-brand", "오늘의 질문"), p("t16b pre", I.question)),
      h("div", { class: "facts" }, p("t16b", "30초 상황 정리"), I.summary.map((f) => h("div", { class: "fact" }, p("h", f.title), p("t15", f.body)))),
      h("div", { class: "divider" }),
      h("div", { class: "section" }, p("t16b", I.impact.heading), card),
      h("div", { class: "divider" }),
      h("div", { class: "section" }, p("t16b", "관련 기사·영상"), I.related.map(relatedCard))),
    h("div", { class: "bottom-cta" },
      p("t12 c-ter center", "이 이슈, 나는 어떻게 생각하나요?"),
      h("button", { class: "btn btn-primary", onclick: () => (s.th.saved ? go("comment") : go("thought", { keepScroll: true })) }, ctaLabel)));
}

// 내 생각 정리 (바텀시트)
function thoughtSheet() {
  const A = cur(), T = A.thought, th = st().th;
  const close = () => go("briefing", { keepScroll: true });
  const upd = (patch, rerender = true) => { Object.assign(th, patch); save(); if (rerender) render(); };
  const bars = (n, label) => h("div", { class: "sprog" }, h("div", { class: "bars" }, [1, 2, 3].map((i) => h("i", { class: i <= n ? "on" : "" }))), p("t12m c-sec", label));
  const privacy = (t) => h("div", { class: "privacy" }, img("lock.svg"), p("t12 c-ter", t));
  const r = resolveThought(A, th);
  const s1Disp = s1Display(r, th.s1Text);
  const reset3 = { s3Keywords: [], s3Unknown: false, s3Clue: null };
  const s2Disp = s2Display(r);
  let body;

  if (th.stage === 1) {
    const next = h("button", { class: "btn btn-primary", disabled: !th.s1Key && !th.s1Text.trim() }, "다음");
    next.addEventListener("click", () => { logEvent("thought", "s1", `${th.s1Key || "직접입력"}${th.s1Clue != null ? ":단서" + th.s1Clue : ""}`); upd({ stage: 2 }); });
    body = [
      bars(1, "1/3"),
      h("div", { class: "qblock" }, p("t18b", T.stage1.question), p("t12 c-sec", T.stage1.sub)),
      h("div", { class: "chips" },
        T.stage1.options.map((o) => chip(o.label, th.s1Key === o.key, () => {
          const same = th.s1Key === o.key;
          upd({ s1Key: same ? null : o.key, s1Clue: null, s2Index: null, s2Clue: null, ...reset3 });
        })),
        chip(T.stage1.otherLabel, !!th.s1Text.trim(), () => upd({ otherOpen: !th.otherOpen }), { dashed: true })),
      th.s1Key === "E" && T.stage1.clues ? clueBox(T.clueSub, T.stage1.clues.map((c) => c.label), th.s1Clue,
        (i) => upd({ s1Clue: th.s1Clue === i ? null : i, s2Index: null, s2Clue: null, ...reset3 })) : null,
      th.otherOpen || th.s1Text ? textArea({ value: th.s1Text, placeholder: "떠오른 생각을 자유롭게 적어 주세요.", oninput: (v) => { th.s1Text = v; save(); next.disabled = !th.s1Key && !v.trim(); } }) : null,
      privacy("답변은 나만 볼 수 있어요"),
      h("div", { class: "sheet-actions" },
        h("button", { class: "btn btn-ghost side", onclick: skipThought }, "건너뛰기"), next),
    ];
  } else if (th.stage === 2 && r) {
    const next = h("button", { class: "btn btn-primary", disabled: th.s2Index == null && !th.s2Text.trim() }, "다음");
    next.addEventListener("click", () => { logEvent("thought", "s2", `${th.s2Index ?? "직접입력"}${th.s2Clue != null ? ":단서" + th.s2Clue : ""}`); upd({ stage: 3 }); });
    body = [
      bars(2, "2/3"),
      h("div", { class: "context" }, p("t12 c-brand", "내가 고른 쟁점"), p("v", s1Disp), r.s1ClueDesc ? p("desc", r.s1ClueDesc) : null),
      h("div", { class: "qblock" }, p("t18b", r.P.question), p("t12 c-sec", T.stage2Sub)),
      h("div", { class: "kw-block" }, h("div", { class: "label-row" }, p("t12m c-sec", "키워드"), p("t12 c-ter", "선택")),
        h("div", { class: "chips" }, r.P.options.map((o, i) => chip(o.label, th.s2Index === i, () => upd({ s2Index: th.s2Index === i ? null : i, s2Clue: null, ...reset3 })))),
        th.s2Index != null && r.P.options[th.s2Index].clues ? clueBox(T.clueSub, r.P.options[th.s2Index].clues.map((c) => c.label), th.s2Clue,
          (i) => upd({ s2Clue: th.s2Clue === i ? null : i, ...reset3 })) : null),
      h("div", { class: "kw-block" }, h("div", { class: "label-row" }, p("t12m c-sec", "내 생각"), p("t12 c-ter", "자유 입력")),
        textArea({ value: th.s2Text, placeholder: T.textPlaceholder, oninput: (v) => { th.s2Text = v; save(); next.disabled = th.s2Index == null && !v.trim(); } })),
      privacy("답변은 나만 볼 수 있어요"),
      h("div", { class: "sheet-actions" }, h("button", { class: "btn btn-secondary side", onclick: () => upd({ stage: 1 }) }, "이전"), next),
    ];
  } else if (th.stage === 3 && r && r.s3Question) {
    const next = h("button", { class: "btn btn-primary", disabled: !th.s3Keywords.length && !th.s3Unknown && !th.s3Text.trim() }, "정리 보기");
    next.addEventListener("click", () => { logEvent("thought", "s3", th.s3Unknown ? `모르겠어요${th.s3Clue != null ? ":단서" + th.s3Clue : ""}` : th.s3Keywords.join(",")); upd({ stage: "done", draft: "", draftInitial: "", draftSource: "", draftForm: null }); });
    body = [
      bars(3, "3/3"),
      h("div", { class: "context" }, p("t12 c-brand", "앞선 답변"), p("v", `${s1Disp} → ${s2Disp}`), r.clueDesc ? p("desc", r.clueDesc) : null),
      h("div", { class: "qblock" }, p("t18b", r.s3Question), p("t12 c-sec", T.stage3Sub)),
      h("div", { class: "kw-block" }, h("div", { class: "label-row" }, p("t12m c-sec", "키워드"), p("t12 c-ter", "선택")),
        h("div", { class: "chips" }, r.s3Options.map((k) => chip(k, th.s3Keywords.includes(k), () => {
          const set = th.s3Keywords.includes(k) ? th.s3Keywords.filter((x) => x !== k) : [...th.s3Keywords, k];
          upd({ s3Keywords: set, s3Unknown: false, s3Clue: null });
        })), chip(T.stage3Unknown, th.s3Unknown, () => upd({ s3Unknown: !th.s3Unknown, s3Keywords: [], s3Clue: null }))),
        th.s3Unknown ? clueBox(T.clueSub3, T.stage3Clues, th.s3Clue, (i) => upd({ s3Clue: th.s3Clue === i ? null : i })) : null),
      h("div", { class: "kw-block" }, h("div", { class: "label-row" }, p("t12m c-sec", "내 생각"), p("t12 c-ter", "자유 입력")),
        textArea({ value: th.s3Text, placeholder: T.textPlaceholder, oninput: (v) => { th.s3Text = v; save(); next.disabled = !th.s3Keywords.length && !th.s3Unknown && !v.trim(); } })),
      privacy("답변은 나만 볼 수 있어요"),
      h("div", { class: "sheet-actions" }, h("button", { class: "btn btn-secondary side", onclick: () => upd({ stage: 2 }) }, "이전"), next),
    ];
  } else if (th.stage === "done" && r) {
    if (!th.draft && !UI.drafting) { UI.drafting = true; setTimeout(() => makeDraft(), 0); }
    const s3Disp = s3Display(r);
    const b1 = h("button", { class: "btn btn-primary", disabled: UI.drafting || UI.thSaving || !th.draft.trim() }, "이 정리로 댓글 초안 쓰기");
    const b2 = h("button", { class: "btn btn-secondary", disabled: UI.drafting || UI.thSaving || !th.draft.trim() }, "비공개로 저장하고 다음으로");
    b1.addEventListener("click", () => finishThought("comment_draft"));
    b2.addEventListener("click", () => finishThought("private"));
    const again = h("button", { class: "regen", disabled: UI.drafting, onclick: () => { logEvent("thought", "regen", th.draftForm); makeDraft(th.draftForm); } }, ICON.refresh(), "다시 만들기");
    body = [
      bars(3, "완료"),
      h("div", { class: "qblock" }, p("t18b", "내 생각 정리 초안"), p("t12 c-sec", "내가 답한 내용만 이어 붙였어요. 자유롭게 고친 뒤 쓸 곳을 골라 주세요.")),
      h("div", { class: "trail t12" },
        h("div", { class: "row" }, p("k", "1 쟁점"), p("c-sec", s1Disp)),
        h("div", { class: "row" }, p("k", "2 생각 확장"), p("c-sec", s2Disp)),
        h("div", { class: "row" }, p("k", "3 입장 구체화"), p("c-sec", s3Disp))),
      h("div", { class: "kw-block" }, h("div", { class: "label-row" }, p("t12m c-sec", "정리 초안"), again),
        UI.drafting
          ? h("div", { class: "loading-draft" }, h("span", { class: "spinner" }), p("t14", "정리 초안을 만들고 있어요"))
          : textArea({ value: th.draft, brand: true, rows: 5, oninput: (v) => { th.draft = v; save(); b1.disabled = b2.disabled = !v.trim(); } })),
      UI.thError ? p("t13 c-danger", UI.thError) : null,
      privacy("게시 여부는 내가 직접 정해요"),
      h("div", { class: "sheet-actions col" }, b1, b2),
    ];
  } else {
    upd({ stage: 1 }, false);
    return thoughtSheet();
  }
  return sheet({ title: "내 생각 정리", icon: "lightbulb.svg", onClose: close, body, key: "thought", skey: "thought:" + th.stage });
}
function clueBox(sub, labels, selected, onPick) {
  return h("div", { class: "clue-box" }, p("t15m", cur().thought.clueTitle), p("t12 c-sec", sub),
    h("div", { class: "chips" }, labels.map((l, i) => chip(l, selected === i, () => onPick(i)))));
}
const answersOf = (th) => ({ s1Key: th.s1Key, s1Clue: th.s1Clue, s1Text: th.s1Text, s2Index: th.s2Index, s2Clue: th.s2Clue, s2Text: th.s2Text, s3Keywords: th.s3Keywords, s3Unknown: th.s3Unknown, s3Clue: th.s3Clue, s3Text: th.s3Text });
// 양식을 무작위로 고르고(다시 만들기면 방금과 다른 양식) AI에 부탁. 6초 안에 안 오면 예비 문장틀.
async function makeDraft(avoid) {
  const A = cur(), id = A.id, th = st(id).th;
  UI.drafting = true;
  if (S.step === "thought") render();
  const answers = answersOf(th);
  const form = pickForm(A, answers, avoid);
  let text = "", source = "template", usedForm = form;
  try {
    const r = await Promise.race([api("/api/draft", { uid: S.uid, article: id, answers, form }, { timeout: 6000 }), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 6000))]);
    text = r.draft; source = r.source; usedForm = r.form || form;
  } catch {
    text = templateDraft(A, answers, form); source = "template";
  }
  th.draft = text; th.draftInitial = text; th.draftSource = source; th.draftForm = usedForm;
  UI.drafting = false;
  save();
  logEvent("thought", "draft", `${source}:${usedForm}`);
  if (S.step === "thought" && S.cur === id) render();
}
async function finishThought(mode) {
  const th = st().th;
  UI.thSaving = true; UI.thError = ""; render();
  try {
    await api("/api/thoughts", { uid: S.uid, article: S.cur, mode, answers: answersOf(th), draftInitial: th.draftInitial, draftFinal: th.draft, draftSource: th.draftSource, draftForm: th.draftForm });
    th.saved = mode;
    UI.thSaving = false;
    logEvent("thought", "mode", mode);
    if (mode === "comment_draft") {
      st().composer = { text: th.draft, fromDraft: true, draftText: th.draft, banner: true };
      save(); go("comment");
    } else {
      save(); go("map");
    }
  } catch (e) {
    UI.thSaving = false; UI.thError = "저장하지 못했어요. 다시 눌러 주세요."; render();
  }
}
function skipThought() {
  const s = st();
  s.th.saved = "skipped";
  logEvent("thought", "skip", "");
  api("/api/thoughts", { uid: S.uid, article: S.cur, mode: "skipped" }).catch(() => {});
  s.composer = { text: s.composer.text || "", fromDraft: false, draftText: "", banner: false };
  save(); go("comment");
}

// 댓글
function commentCard(c, { menu = false } = {}) {
  const mine = st().myCommentIds.includes(c.id);
  return h("div", { class: "comment" },
    h("div", { class: "head" }, h("div", { class: "avatar" }, img("person.svg")),
      h("div", { class: "meta" }, p("t14m c-strong", c.nickname), mine ? h("span", { class: "mine-badge" }, "내 댓글") : null,
        p("t12 c-ter", ago(c.createdAt) + (c.editedAt ? " · 수정됨" : ""))),
      mine && menu ? h("button", { class: "more-btn", "aria-label": "댓글 더보기", onclick: () => openCommentMenu(c) }, h("span", { class: "dots" }, img("ellipsis.svg"))) : null),
    p("t15 body", c.body));
}
function openCommentMenu(c) {
  UI.sheet = () => sheet({ title: "내 댓글", key: "cmenu", onClose: closeSheet, body: [
    h("div", { class: "menu-list" },
      h("button", { class: "menu-item", onclick: () => openEditComment(c) }, "수정하기"),
      h("button", { class: "menu-item danger", onclick: () => openDeleteComment(c) }, "삭제하기")),
  ] });
  render();
}
function openEditComment(c) {
  let text = c.body;
  shown.clear();
  const saveBtn = h("button", { class: "btn btn-primary" }, "저장하기");
  const err = p("t13 c-danger", "");
  err.hidden = true;
  saveBtn.addEventListener("click", async () => {
    const t = text.trim();
    if (t.length < 2) { err.textContent = "댓글을 입력해 주세요."; err.hidden = false; return; }
    saveBtn.disabled = true; saveBtn.replaceChildren(h("span", { class: "spinner white" }));
    try {
      const r = await api("/api/comments/edit", { uid: S.uid, commentId: c.id, body: t });
      if (UI.comments) UI.comments = UI.comments.map((x) => (x.id === c.id ? { ...x, body: r.body, editedAt: r.editedAt } : x));
      UI.map = null;
      logEvent("comment", "edit", c.id);
      UI.sheet = null; shown.clear(); UI.toast = "댓글을 고쳤어요"; render();
      setTimeout(() => { UI.toast = null; if (S.step === "comment") render(); }, 2000);
    } catch (e) {
      saveBtn.disabled = false; saveBtn.replaceChildren("저장하기");
      err.textContent = e.status === 404 ? e.message : "저장하지 못했어요. 고친 내용은 그대로 있어요. 다시 눌러 주세요."; err.hidden = false;
    }
  });
  UI.sheet = () => sheet({ title: "댓글 수정", key: "cedit", onClose: closeSheet, body: [
    textArea({ value: text, brand: true, rows: 5, oninput: (v) => { text = v; err.hidden = true; } }),
    p("t12 c-ter", "고친 댓글은 의견 지도에도 다시 반영돼요."),
    err, saveBtn,
  ] });
  render();
}
function openDeleteComment(c) {
  shown.clear();
  const del = h("button", { class: "btn btn-danger" }, "삭제하기");
  const err = p("t13 c-danger", "");
  err.hidden = true;
  del.addEventListener("click", async () => {
    del.disabled = true; del.replaceChildren(h("span", { class: "spinner white" }));
    try {
      await api("/api/comments/delete", { uid: S.uid, commentId: c.id });
      const s = st();
      s.myCommentIds = s.myCommentIds.filter((x) => x !== c.id); save();
      if (UI.comments) UI.comments = UI.comments.filter((x) => x.id !== c.id);
      if (UI.counts[S.cur]) UI.counts[S.cur] -= 1;
      UI.map = null;
      logEvent("comment", "delete", c.id);
      UI.sheet = null; shown.clear(); UI.toast = "댓글을 삭제했어요"; render();
      setTimeout(() => { UI.toast = null; if (S.step === "comment") render(); }, 2000);
    } catch (e) {
      del.disabled = false; del.replaceChildren("삭제하기");
      err.textContent = e.status === 404 ? e.message : "삭제하지 못했어요. 다시 눌러 주세요."; err.hidden = false;
    }
  });
  UI.sheet = () => sheet({ title: "댓글을 삭제할까요?", key: "cdel", onClose: closeSheet, body: [
    p("t14 c-sec", "삭제하면 댓글 목록과 의견 지도에서 빠져요. 되돌릴 수 없어요."),
    h("div", { class: "quote t14" }, c.body),
    err,
    h("div", { class: "sheet-actions" }, h("button", { class: "btn btn-secondary side", onclick: closeSheet }, "취소"), del),
  ] });
  render();
}
function comment() {
  const s = st();
  const list = h("div", { class: "comments" });
  const fill = () => {
    const ok = UI.comments && UI.commentsFor === S.cur;
    if (!ok) list.replaceChildren(h("div", { class: "empty t14" }, "댓글을 불러오는 중이에요"));
    else if (!UI.comments.length) list.replaceChildren(h("div", { class: "empty t14" }, "아직 댓글이 없어요. 첫 댓글을 남겨 보세요"));
    else list.replaceChildren(...UI.comments.map((c) => commentCard(c, { menu: true })));
  };
  fill();
  refreshComments().then(fill);
  UI.timers.push(setInterval(() => refreshComments().then(() => document.activeElement?.tagName !== "TEXTAREA" && fill()), 10000));

  const cm = s.composer;
  const ta = h("textarea", { rows: 1, maxlength: 500, placeholder: "내 생각을 댓글로 남겨 보세요", "aria-label": "댓글 입력" });
  ta.value = cm.text || "";
  const wrap = h("div", { class: "field-wrap" + (ta.value ? " filled" : "") }, ta);
  const send = h("button", { class: "round-btn send", "aria-label": "보내기", disabled: !ta.value.trim() || UI.sending }, UI.sending ? h("span", { class: "spinner white" }) : img("send.svg"));
  const grow = () => { ta.style.height = "20px"; ta.style.height = Math.min(ta.scrollHeight, 100) + "px"; };
  ta.addEventListener("input", () => { cm.text = ta.value; save(); grow(); send.disabled = !ta.value.trim() || UI.sending; wrap.classList.toggle("filled", !!ta.value); });
  requestAnimationFrame(grow);
  send.addEventListener("click", async () => {
    const text = ta.value.trim();
    if (!text) return;
    UI.sending = true; UI.sendError = ""; render();
    try {
      const r = await api("/api/comments", { uid: S.uid, article: S.cur, body: text, fromDraft: cm.fromDraft, draftEdited: cm.fromDraft && text !== (cm.draftText || "").trim() });
      s.myCommentIds = [...s.myCommentIds, r.id];
      s.composer = { text: "", fromDraft: false, draftText: "", banner: false };
      UI.sending = false;
      UI.comments = [r, ...(UI.comments || [])];
      UI.counts[S.cur] = (UI.counts[S.cur] || 0) + 1;
      UI.map = null;
      save();
      UI.toast = "댓글을 남겼어요";
      UI.nextCard = true;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(() => { UI.toast = null; if (S.step === "comment") render(); }, 2200);
    } catch (e) {
      UI.sending = false; UI.sendError = e.status === 429 ? e.message : "보내지 못했어요. 입력한 내용은 그대로 있어요. 다시 보내 주세요."; render();
    }
  });
  const commented = s.myCommentIds.length > 0;
  const area = h("div", { class: "composer-area" },
    h("div", { class: "composer-links" }, h("button", { class: "link-btn", onclick: () => go("map") }, commented ? "다음: 의견 지도 보러 가기" : "댓글 없이 의견 지도 보기", img("chevron-right-brand.svg"))),
    UI.sendError ? h("div", { class: "send-error" }, p("t13 c-danger", UI.sendError)) : null,
    cm.fromDraft && cm.banner ? h("div", { class: "draft-banner" }, p("t12m c-brand", "생각 정리로 초안을 만들었어요. 자유롭게 고쳐 주세요"),
      h("button", { "aria-label": "닫기", onclick: () => { cm.banner = false; save(); render(); } }, img("x-brand.svg"))) : null,
    h("div", { class: "composer" }, wrap,
      h("button", { class: "round-btn thought", "aria-label": "내 생각 정리", onclick: () => { if (s.th.saved && s.th.stage === "done") { s.th.saved = null; } go("thought", { keepScroll: true }); } }, img("lightbulb-sm.svg")),
      send));
  if (cm.fromDraft && cm.text) { const tip = coach("composer", "초안을 고친 뒤 보내기를 눌러요", "left:40px;bottom:54px"); if (tip) area.append(tip); }
  return h("section", { class: "screen" },
    h("div", { class: "sticky-top" }, stepBar(3), tabs("comment")),
    issueHeader(),
    h("div", { class: "grow" }, list),
    area);
}
function nextCard() {
  return [
    h("div", { class: "dim" + enter("dim:next"), onclick: () => { UI.nextCard = false; shown.clear(); render(); } }),
    h("div", { class: "next-card" + enter("next"), role: "dialog" },
      h("div", { style: "display:flex;flex-direction:column;gap:8px" }, p("t18b", "의견을 남겼어요!"),
        p("t14 c-sec", "다른 사람들은 어떻게 생각할까요?", h("br"), "내 의견이 의견 지도 어디쯤인지 확인해 보세요.")),
      h("button", { class: "btn btn-primary", onclick: () => { UI.nextCard = false; go("map"); } }, "다음: 의견 지도 보러 가기")),
  ];
}

// 의견 지도 + 공통 교차점
function bubbleSize(share) { return Math.max(76, Math.min(150, 70 + 2.6 * share)); }
function layoutBubbles(groups, W, H) {
  const cx = W / 2, cy = H / 2;
  let scale = 1;
  const base = groups.map((g) => bubbleSize(g.share));
  const area = base.reduce((s, d) => s + d * d, 0) + 84 * 84;
  const maxArea = W * H * 0.45;
  if (area > maxArea) scale = Math.sqrt(maxArea / area);
  for (let attempt = 0; attempt < 8; attempt++) {
    const ds = base.map((d) => Math.max(64, d * scale));
    const slots = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]];
    const nodes = ds.map((d, i) => {
      const [sx, sy] = slots[i % slots.length];
      return { d, x: cx + sx * (W / 2 - d / 2 - 6) * 0.9, y: cy + sy * (H / 2 - d / 2 - 6) * 0.9 };
    });
    const center = { d: 84, x: cx, y: cy, fixed: true };
    const all = [center, ...nodes];
    const clampN = (nd) => {
      nd.x = Math.max(nd.d / 2 + 2, Math.min(W - nd.d / 2 - 2, nd.x));
      nd.y = Math.max(nd.d / 2 + 2, Math.min(H - nd.d / 2 - 2, nd.y));
    };
    for (let it = 0; it < 400; it++) {
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        if (dist < 0.01) { dx = 0.7; dy = 0.7; dist = 1; }
        const min = a.d / 2 + b.d / 2 + 10;
        if (dist < min) {
          const push = min - dist;
          dx /= dist; dy /= dist;
          if (a.fixed) { b.x += dx * push; b.y += dy * push; }
          else { a.x -= dx * push / 2; a.y -= dy * push / 2; b.x += dx * push / 2; b.y += dy * push / 2; }
        }
      }
      nodes.forEach(clampN);
    }
    let worst = 0;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      worst = Math.max(worst, a.d / 2 + b.d / 2 + 4 - Math.hypot(b.x - a.x, b.y - a.y));
    }
    if (worst <= 0) return nodes;
    scale *= 0.92;
  }
  return groups.map((g, i) => ({ d: 64, x: 40 + (i % 4) * 90, y: 40 + Math.floor(i / 4) * 300 }));
}
function map() {
  const summary = p("t14m c-strong", "");
  const canvas = h("div", { class: "bubble-canvas" }, h("div", { class: "map-loading" }, h("span", { class: "spinner" }), p("t14", "의견 지도를 불러오는 중이에요")));
  const toggleInput = h("input", { type: "checkbox", role: "switch", "aria-label": "공통 교차점 보기" });
  toggleInput.checked = UI.cross;
  const toggle = h("label", { class: "cross-toggle" }, p("t14m", "공통 교차점 보기"), h("span", { class: "switch" }, toggleInput, h("i")));
  toggleInput.addEventListener("change", () => {
    UI.cross = toggleInput.checked; UI.sel = null; UI.pickA = null;
    logEvent("map", "cross", UI.cross ? "on" : "off");
    if (UI.cross && UI.map?.ready && UI.map.intersections.length) { openCross(0); return; }
    UI.sheet = null; shown.clear(); render();
  });
  const foot1 = p("t12 c-sec", "");
  const foot2 = p("t11 c-ter", "");
  const wrapEl = h("div", { class: "map-wrap" + (UI.cross ? " crossing" : "") }, summary, toggle, canvas, foot1, foot2);
  let first = true;
  const id = S.cur;
  const load = async () => {
    let m;
    try { m = await api(`/api/map?article=${encodeURIComponent(id)}&uid=${encodeURIComponent(S.uid || "")}`, null, { timeout: 30000 }); } catch { m = null; }
    if (S.step !== "map" || S.cur !== id) return;
    if (m) { UI.map = m; UI.mapFor = id; }
    drawMap(canvas, summary, foot1, foot2, first);
    first = false;
    const mm = UI.map;
    const again = !mm || !mm.ready || mm.myPending || mm.updating;
    UI.timers.push(setTimeout(load, again ? 3000 : 15000));
  };
  if (UI.map && UI.mapFor === id) requestAnimationFrame(() => drawMap(canvas, summary, foot1, foot2, false));
  else UI.map = null;
  load();
  return h("section", { class: "screen" },
    h("div", { class: "sticky-top" }, stepBar(4), tabs("map")),
    issueHeader(),
    h("div", { class: "grow" }, wrapEl),
    h("div", { class: "bottom-cta" }, h("button", { class: "btn btn-primary", onclick: () => go("home") }, "다른 이슈 보러 가기")));
}
const pairKey = (a, b) => [a, b].sort().join("|");
function drawMap(canvas, summary, foot1, foot2, allowTip) {
  const m = UI.map;
  if (!m || !m.ready) {
    summary.textContent = m?.tooFew ? "댓글이 더 모이면 의견 지도가 생겨요" : st().myCommentIds.length ? "내 의견을 지도에 넣는 중이에요" : "의견 지도를 만드는 중이에요";
    canvas.replaceChildren(h("div", { class: "map-loading" }, h("span", { class: "spinner" }), p("t14", "댓글을 이유별로 묶고 있어요")));
    return;
  }
  const myGroup = m.groups.find((g) => g.id === m.myGroupId);
  if (m.myPending) summary.textContent = "내 의견을 지도에 넣는 중이에요";
  else if (myGroup) summary.textContent = `내 의견은 ‘${myGroup.name}’ 묶음에 들어갔어요`;
  else summary.textContent = `이 이슈 댓글 ${m.total}개를 이유별로 묶었어요`;
  foot1.textContent = UI.cross ? "점선으로 이어진 두 묶음은 같은 점을 중요하게 봐요. 버블 두 개를 차례로 눌러 비교해 보세요." : "버블 크기는 댓글 비중이에요. 눌러서 왜 그렇게 생각하는지 살펴보세요.";
  foot2.textContent = `댓글 ${m.total}개 기준 · 전체 여론이 아니에요`;
  const W = canvas.clientWidth || 353, H = 380;
  const nodes = layoutBubbles(m.groups, W, H);
  const pos = Object.fromEntries(m.groups.map((g, i) => [g.id, nodes[i]]));
  const inCross = new Set(m.intersections.flatMap((x) => [x.a, x.b]));
  const activePair = UI.cross && UI.sel && UI.sel.includes("|") ? UI.sel : null;
  const kids = [];
  if (UI.cross) {
    // 교차점 점선
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("class", "cross-lines"); s.setAttribute("width", W); s.setAttribute("height", H);
    m.intersections.forEach((x) => {
      const a = pos[x.a], b = pos[x.b];
      if (!a || !b) return;
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", a.x + (dx / L) * a.d / 2); line.setAttribute("y1", a.y + (dy / L) * a.d / 2);
      line.setAttribute("x2", b.x - (dx / L) * b.d / 2); line.setAttribute("y2", b.y - (dy / L) * b.d / 2);
      line.setAttribute("class", activePair && activePair !== pairKey(x.a, x.b) ? "faint" : "");
      s.append(line);
    });
    kids.push(s);
  }
  kids.push(h("div", { class: "issue-bubble", style: `left:${W / 2 - 42}px;top:${H / 2 - 42}px` }, p("t12m c-sec pre", cur().issue.mapCenterLabel)));
  m.groups.forEach((g, i) => {
    const nd = nodes[i];
    let cls = "mbubble";
    if (UI.cross) {
      const on = activePair ? activePair.split("|").includes(g.id) : UI.pickA ? UI.pickA === g.id : inCross.has(g.id);
      cls += on ? " sel" : " grey";
    } else {
      const sel = UI.sel === g.id;
      cls += (sel ? " sel" : "") + (UI.sel && !sel ? " dim" : "");
    }
    kids.push(h("button", {
      class: cls,
      style: `width:${nd.d}px;height:${nd.d}px;left:${nd.x - nd.d / 2}px;top:${nd.y - nd.d / 2}px`,
      "aria-label": `${g.name} ${g.share}%`,
      onclick: () => (UI.cross ? pickCross(g) : openGroup(g)),
    }, p("n", g.name), p("pct", `${g.share}%`)));
    if (g.id === m.myGroupId && !m.myPending) {
      const rd = nd.d + 10;
      kids.push(img("my-ring.png", "my-ring", { style: `width:${rd}px;height:${rd}px;left:${nd.x - rd / 2}px;top:${nd.y - rd / 2}px` }));
      kids.push(h("div", { class: "my-tag t11b", style: `left:${nd.x}px;top:${nd.y + nd.d / 2}px` }, "내 의견"));
    }
  });
  canvas.replaceChildren(...kids);
  if (allowTip && m.groups.length && !UI.cross) {
    const nd = nodes[Math.min(1, nodes.length - 1)];
    const tip = coach("mapBubble", "버블을 눌러 이유를 살펴보세요", `left:${Math.max(8, Math.min(W - 200, nd.x - 30))}px;top:${Math.min(H - 20, nd.y + nd.d / 2 + 2)}px`, "up");
    if (tip) canvas.append(tip);
  }
}
function groupComments(params, label) {
  const listEl = h("div", { class: "group-comments" });
  const linkBtn = h("button", { class: "link-btn" }, label, img("chevron-right-brand.svg"));
  linkBtn.addEventListener("click", async () => {
    linkBtn.replaceChildren(h("span", { class: "spinner" }));
    try {
      const d = await api(`/api/map/group?run=${UI.map.runId}&${params}`);
      listEl.replaceChildren(...d.comments.map((c) => commentCard(c)));
      linkBtn.remove();
    } catch { linkBtn.replaceChildren("다시 불러오기"); }
  });
  return [linkBtn, listEl];
}
function openGroup(g) {
  UI.sel = g.id;
  logEvent("map", "group", g.name);
  UI.sheet = () => sheet({
    title: g.name, tight: true, key: "group:" + g.id,
    onClose: () => { UI.sel = null; closeSheet(); },
    body: [
      p("t12 c-sec", `댓글 ${g.count}개 · 이 이슈 댓글의 ${g.share}%`),
      h("div", { class: "group-block" }, p("t12m c-brand", "핵심 주장"), p("t14", g.claim)),
      g.reasons && g.reasons.length ? h("div", { class: "group-block" }, p("t12m c-brand", "주요 이유"), g.reasons.map((x) => p("t14", `· ${x}`))) : null,
      groupComments(`group=${encodeURIComponent(g.id)}`, `이 묶음의 댓글 ${g.count}개 보기`),
    ],
  });
  render();
}
// 교차점 모드: 버블 두 개를 차례로 누르면 비교
function pickCross(g) {
  const m = UI.map;
  if (!UI.pickA || UI.pickA === g.id) {
    UI.pickA = UI.pickA === g.id ? null : g.id;
    UI.sel = null; UI.sheet = null; shown.clear();
    if (UI.pickA) { UI.toast = "비교할 버블을 하나 더 눌러 주세요"; setTimeout(() => { UI.toast = null; if (S.step === "map") render(); }, 1800); }
    render();
    return;
  }
  const a = UI.pickA; UI.pickA = null;
  const idx = m.intersections.findIndex((x) => pairKey(x.a, x.b) === pairKey(a, g.id));
  if (idx >= 0) return openCross(idx);
  const ga = m.groups.find((x) => x.id === a);
  UI.sel = pairKey(a, g.id);
  logEvent("map", "cross_none", `${ga?.name}×${g.name}`);
  UI.sheet = () => sheet({
    title: `${ga?.name} × ${g.name}`, tight: true, key: "cross-none:" + UI.sel, noDim: true, cls: "compact",
    onClose: () => { UI.sel = null; closeSheet(); },
    body: [h("div", { class: "cross-none" }, p("t15m", "공통점을 아직 찾지 못했어요"), p("t13 c-sec", "이 두 묶음 사이에서는 겹치는 이유가 보이지 않아요. 다른 묶음을 눌러 보세요."))],
  });
  render();
  scrollToCanvas();
}
function openCross(i) {
  const m = UI.map, list = m.intersections, x = list[i];
  const gA = m.groups.find((g) => g.id === x.a), gB = m.groups.find((g) => g.id === x.b);
  UI.sel = pairKey(x.a, x.b);
  logEvent("map", "cross", `${gA.name}×${gB.name}`);
  const nav = list.length > 1 ? h("div", { class: "pager" },
    h("button", { class: "circle-btn", "aria-label": "이전", disabled: i === 0, onclick: () => openCross(i - 1) }, ICON.left()),
    p("t13 c-sec", `${i + 1}/${list.length}`),
    h("button", { class: "circle-btn", "aria-label": "다음", disabled: i === list.length - 1, onclick: () => openCross(i + 1) }, ICON.right())) : null;
  UI.sheet = () => sheet({
    title: `${gA.name} × ${gB.name}`, tight: true, key: "cross", noDim: true, cls: "compact",
    onClose: () => { UI.sel = null; closeSheet(); },
    body: [
      h("div", { class: "cross-head" }, p("t12 c-sec", "두 묶음을 비교했어요"), nav),
      x.title ? p("t16b", x.title) : null,
      h("div", { class: "cross-block" }, h("div", { class: "lb c-brand" }, ICON.check(), p("t12m", "함께 중요하게 보는 점")), p("t15", x.common)),
      x.diverge ? h("div", { class: "cross-block" }, h("div", { class: "lb c-sec" }, ICON.info(), p("t12m", "의견이 갈리는 지점")), p("t15", x.diverge)) : null,
      x.commentIds?.length ? groupComments(`ids=${x.commentIds.join(",")}`, `근거 댓글 ${x.commentIds.length}개 보기`) : null,
      p("t11 c-ter", "다른 버블을 누르면 비교할 묶음이 바뀌어요"),
    ],
  });
  render();
  scrollToCanvas();
}
function scrollToCanvas() {
  requestAnimationFrame(() => {
    const c = document.querySelector(".bubble-canvas"), top = document.querySelector(".sticky-top");
    if (c) window.scrollTo({ top: c.getBoundingClientRect().top + window.scrollY - (top ? top.offsetHeight : 0) - 8, behavior: "smooth" });
  });
}

// ── 내 활동: 저장한 이슈 · 내 댓글 · 생각 기록 ─────────────────────
function emptyState(title, sub) {
  return h("div", { class: "empty-state" }, img("ob/char-confident.webp", "char", { style: "width:104px;height:104px" }),
    p("t16b", title), p("t13 c-sec center pre", sub),
    h("button", { class: "btn btn-secondary small", onclick: () => go("home") }, "이슈 둘러보기"));
}
function dateLabel(s) {
  const d = parseUTC(s);
  if (!d) return "";
  const sec = (Date.now() - d.getTime()) / 1000;
  if (sec < 86400 * 2) return ago(s);
  const k = new Date(d.getTime() + 9 * 3600 * 1000);
  return `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일`;
}
function activity() {
  const tab = S.actTab || "saved";
  const setTab = (t) => { S.actTab = t; save(); render(); };
  const body = h("div", { class: "act-body" });
  const tabsEl = h("div", { class: "tabs", role: "tablist" }, [["saved", "저장한 이슈"], ["comments", "내 댓글"], ["thoughts", "생각 기록"]].map(([k, l]) =>
    h("button", { class: "tab" + (k === tab ? " on" : ""), role: "tab", "aria-selected": k === tab ? "true" : "false", onclick: () => k !== tab && setTab(k) }, l)));
  if (tab === "saved") {
    const ids = Object.entries(S.saved || {}).sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => ART[id]);
    if (!Object.keys(UI.counts).length) loadFeed().then(() => S.step === "activity" && S.actTab === "saved" && render());
    body.append(...(ids.length ? [h("div", { class: "feed" }, ids.map((id) => feedCard(ART[id])))] : [emptyState("저장한 이슈가 없어요", "관심 있는 이슈를 저장하면\n여기서 다시 볼 수 있어요")]));
  } else {
    const fill = () => {
      const d = UI.activity;
      if (!d) { body.replaceChildren(h("div", { class: "empty t14" }, h("span", { class: "spinner" }))); return; }
      if (tab === "comments") {
        body.replaceChildren(...(d.comments.length ? d.comments.map(myCommentCard) : [emptyState("아직 남긴 댓글이 없어요", "이슈를 읽고 내 생각을 나눠 보세요")]));
      } else {
        body.replaceChildren(...(d.thoughts.length ? d.thoughts.map(thoughtCard) : [emptyState("아직 남긴 생각 기록이 없어요", "이슈 브리핑에서 '내 생각 정리하기'로\n나만 보는 기록을 남길 수 있어요")]));
      }
    };
    fill();
    api(`/api/me/activity?uid=${encodeURIComponent(S.uid || "")}`).then((d) => { UI.activity = d; if (S.step === "activity" && S.actTab === tab) fill(); }).catch(() => {
      if (!UI.activity) body.replaceChildren(h("div", { class: "empty t14" }, "불러오지 못했어요. 잠시 후 다시 열어 주세요."));
    });
  }
  return h("section", { class: "screen has-nav" },
    h("div", { class: "page-title" }, p("t22b", "내 활동")),
    h("div", { class: "sticky-top" }, tabsEl),
    body,
    bottomNav("activity"));
}
function myCommentCard(c) {
  const a = ART[c.article];
  return h("button", { class: "act-item", onclick: () => go("comment", { article: c.article }) },
    h("div", { class: "act-issue" }, p("t12 c-sec", a ? a.issue.title : "삭제된 이슈"), ICON.chevron()),
    p("t15 body", c.body),
    p("t12 c-ter", dateLabel(c.createdAt) + (c.editedAt ? " · 수정됨" : "")));
}
function thoughtCard(t) {
  const a = ART[t.article];
  const pub = t.mode === "comment_draft";
  return h("button", { class: "act-item", onclick: () => openThought(t) },
    h("div", { class: "act-badges" }, h("span", { class: "badge-pill" + (pub ? " brand" : "") }, pub ? "댓글 초안으로 씀" : "🔒 비공개"), p("t12 c-ter", dateLabel(t.createdAt))),
    p("t12 c-sec", a ? a.issue.title : ""),
    p("t15 body clamp3", t.draft || "(정리 초안 없음)"));
}
function openThought(t) {
  const a = ART[t.article];
  const r = a && t.answers ? resolveThought(a, t.answers) : null;
  UI.sheet = () => sheet({ title: "생각 기록", key: "thought-read:" + t.id, onClose: closeSheet, body: [
    a ? h("div", { class: "context" }, p("t12 c-brand", "연결된 이슈"), p("v", a.issue.title)) : null,
    r ? h("div", { class: "trail t12" },
      h("div", { class: "row" }, p("k", "1 쟁점"), p("c-sec", s1Display(r, t.answers.s1Text))),
      h("div", { class: "row" }, p("k", "2 생각 확장"), p("c-sec", s2Display(r) || "-")),
      h("div", { class: "row" }, p("k", "3 입장 구체화"), p("c-sec", s3Display(r) || "-"))) : null,
    h("div", { class: "kw-block" }, p("t12m c-sec", "정리 초안"), h("div", { class: "quote t15" }, t.draft || "(정리 초안 없음)")),
    h("div", { class: "privacy" }, img("lock.svg"), p("t12 c-ter", t.mode === "comment_draft" ? "이 기록으로 댓글 초안을 썼어요" : "나만 볼 수 있는 기록이에요")),
    a ? h("button", { class: "btn btn-primary", onclick: () => go("briefing", { article: t.article }) }, "이슈 다시 보기") : null,
  ] });
  render();
}

// ── 설정 ─────────────────────────────────────────────────
function settings() {
  const row = (label, sub, onclick, right) => h("button", { class: "set-row", onclick }, h("div", { class: "set-txt" }, p("t16m", label), sub ? p("t13 c-ter", sub) : null), right ? p("t13 c-ter", right) : null, ICON.chevron());
  const openDoc = (k) => () => { S.doc = k; go("doc"); };
  return h("section", { class: "screen has-nav settings" },
    h("div", { class: "page-title" }, p("t22b", "설정")),
    h("button", { class: "profile-card", onclick: openNickChange },
      h("div", { class: "avatar lg" }, img("person.svg")),
      h("div", { class: "set-txt" }, p("t18b", S.nickname || "-"), p("t13 c-ter", "닉네임으로 참여 중 · 눌러서 바꾸기")),
      ICON.chevron()),
    h("div", { class: "set-gap" }),
    h("div", { class: "set-group" }, p("t13 c-ter set-head", "고객 지원"),
      row("공지사항", null, openDoc("notice"), "새 글 1개"),
      row("자주 묻는 질문", null, openDoc("faq")),
      row("AI 활용 안내", null, openDoc("ai"))),
    h("div", { class: "set-group" }, p("t13 c-ter set-head", "약관 및 정책"),
      row("서비스 이용약관", null, openDoc("terms")),
      row("개인정보 수집·이용", null, openDoc("privacy")),
      row("댓글 공개·AI 분석", null, openDoc("comments"))),
    h("div", { class: "set-group" }, p("t13 c-ter set-head", "앱 정보"),
      h("div", { class: "set-row static" }, h("div", { class: "set-txt" }, p("t16m", "버전 정보"), p("t13 c-ter", `현재 ${C.version}`)), p("t13 c-ter", "최신 버전"))),
    h("div", { class: "set-gap" }),
    h("div", { class: "set-group" }, h("button", { class: "set-row danger", onclick: openRestart }, h("div", { class: "set-txt" }, p("t16m c-danger", "처음부터 다시 하기"), p("t13 c-ter", "이 기기의 참여 기록을 지우고 처음 화면으로 가요"))))
    , bottomNav("settings"));
}
function openNickChange() {
  let v = S.nickname;
  shown.clear();
  const input = h("input", { class: "input", maxlength: 12, placeholder: "닉네임 (2~12자)", autocomplete: "off" });
  input.value = v;
  const err = p("t13 c-danger", ""); err.hidden = true;
  const btn = h("button", { class: "btn btn-primary" }, "저장하기");
  input.addEventListener("input", () => { v = input.value; err.hidden = true; });
  btn.addEventListener("click", async () => {
    const n = v.trim();
    if (n.length < 2) { err.textContent = "닉네임은 2자 이상이어야 해요."; err.hidden = false; return; }
    btn.disabled = true;
    try {
      const r = await api("/api/nickname/change", { uid: S.uid, nickname: n });
      S.nickname = r.nickname; save();
      UI.sheet = null; shown.clear(); UI.toast = "닉네임을 바꿨어요"; render();
      setTimeout(() => { UI.toast = null; render(); }, 1800);
    } catch (e) { btn.disabled = false; err.textContent = e.message + (e.data?.suggestions?.length ? ` 예: ${e.data.suggestions.join(", ")}` : ""); err.hidden = false; }
  });
  UI.sheet = () => sheet({ title: "닉네임 바꾸기", key: "nick", onClose: closeSheet, body: [
    input, err, p("t12 c-ter", "이미 남긴 댓글은 이전 닉네임 그대로 보이고, 이후 댓글부터 새 닉네임이 보여요."), btn] });
  render();
  setTimeout(() => input.focus(), 50);
}
function openRestart() {
  UI.sheet = () => sheet({ title: "처음부터 다시 할까요?", key: "restart", onClose: closeSheet, body: [
    p("t14 c-sec", "이 기기에 저장된 닉네임, 저장한 이슈, 진행 상황이 지워져요. 이미 남긴 댓글은 그대로 남아요."),
    h("div", { class: "sheet-actions" }, h("button", { class: "btn btn-secondary side", onclick: closeSheet }, "취소"),
      h("button", { class: "btn btn-danger", onclick: () => { try { localStorage.removeItem(KEY); } catch {} S = blank(); UI.activity = null; save(); go("splash"); } }, "다시 하기")),
  ] });
  render();
}
function docPage() {
  const k = S.doc;
  const titles = { notice: "공지사항", faq: "자주 묻는 질문" };
  let body;
  if (k === "notice") {
    const n = C.notice;
    body = h("div", { class: "doc-body" }, h("div", { class: "notice-head" }, h("span", { class: "badge-pill brand" }, "새 글"), p("t18b", n.title)), p("t12 c-ter", n.date), p("t15 pre", n.body));
  } else if (k === "faq") {
    body = h("div", { class: "doc-body faq" }, C.faq.map(([q, a], i) => {
      const open = UI.faqOpen === i;
      return h("div", { class: "faq-item" + (open ? " open" : "") },
        h("button", { class: "faq-q", onclick: () => { UI.faqOpen = open ? null : i; render(); } }, p("t15m", h("span", { class: "c-brand" }, "Q "), q), ICON.down()),
        open ? p("t14 c-sec faq-a", a) : null);
    }));
  } else {
    body = h("div", { class: "doc-body" }, docBody(k));
  }
  return h("section", { class: "screen" },
    h("div", { class: "topbar titled" }, h("button", { class: "icon-btn", "aria-label": "뒤로", onclick: () => go("settings") }, ICON.back()), p("t16b", titles[k] || C.docs[k]?.title || ""), h("span", { class: "icon-btn" })),
    body);
}

// ── 시작 ─────────────────────────────────────────────────
async function boot() {
  if (location.hash === "#reset") {
    try { localStorage.removeItem(KEY); } catch {}
    S = blank();
    history.replaceState(null, "", location.pathname + location.search);
  }
  if (S.uid) {
    try {
      const me = await api(`/api/me?uid=${encodeURIComponent(S.uid)}`);
      S.nickname = me.nickname;
      for (const a of C.articles) st(a.id).myCommentIds = me.comments[a.id] || [];
      save();
    } catch (e) {
      if (e.status === 404) { S = blank(); save(); }
    }
  }
  if (!S.uid && !["splash", "onboarding", "nickname", "consent"].includes(S.step)) S.step = null;
  if (S.uid && ["splash", "onboarding", "nickname", "consent", null].includes(S.step)) S.step = "home";
  if (S.step === "doc" && !S.doc) S.step = "settings";
  if (S.step && STEP_NO[S.step] && !ART[S.cur]) S.step = "home";
  render();
}
boot();
