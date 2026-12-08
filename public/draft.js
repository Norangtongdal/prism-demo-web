// 내 생각 정리: 경로 계산 + 초안 양식 고르기 + AI 실패 시 예비 문장틀
// 화면과 서버가 함께 씁니다. A = 기사 하나 (content.js articles[i])

const endPunct = (s) => (/[.!?。！？…"”']$/.test(s) ? s : s + ".");
const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

// answers = { s1Key, s1Clue, s1Text, s2Index, s2Clue, s2Text, s3Keywords: [], s3Unknown, s3Clue, s3Text }
export function resolveThought(A, a) {
  const T = A.thought;
  const s1Text = clean(a.s1Text);
  const s1Key = a.s1Key && T.paths[a.s1Key] ? a.s1Key : null;
  const s1ClueObj = s1Key === "E" && Number.isInteger(a.s1Clue) && T.stage1.clues ? T.stage1.clues[a.s1Clue] || null : null;
  const path = s1ClueObj ? s1ClueObj.path : s1Key || (s1Text ? "E" : null);
  if (!path) return null;
  const P = T.paths[path];
  const s2Text = clean(a.s2Text);
  const s2Index = Number.isInteger(a.s2Index) && P.options[a.s2Index] ? a.s2Index : null;
  const s2Effective = s2Index ?? (s2Text ? P.options.length - 1 : null);
  const s2Opt = s2Effective != null ? P.options[s2Effective] : null;
  const clue = s2Index != null && s2Opt && s2Opt.clues && Number.isInteger(a.s2Clue) ? s2Opt.clues[a.s2Clue] || null : null;
  const s3 = clue || s2Opt;
  const s3Unknown = !!a.s3Unknown && !!s3;
  const s3Keywords = s3Unknown ? [] : (Array.isArray(a.s3Keywords) ? a.s3Keywords : []).filter((k) => s3 && s3.keywords.includes(k));
  const s3ClueLabel = s3Unknown && Number.isInteger(a.s3Clue) ? T.stage3Clues[a.s3Clue] || null : null;
  return {
    path,
    pathName: T.stage1.options.find((o) => o.key === path).path,
    s1Key,
    s1Label: s1Key ? T.stage1.options.find((o) => o.key === s1Key).label : null,
    s1ClueLabel: s1ClueObj ? s1ClueObj.label : null,
    s1ClueDesc: s1ClueObj ? s1ClueObj.desc || null : null,
    s1Clue: s1ClueObj ? a.s1Clue : null,
    s1Text,
    P,
    s2Index,
    s2Effective,
    s2IsUnknown: s2Effective === P.options.length - 1,
    s2Label: s2Index != null ? P.options[s2Index].label : null,
    s2Clue: clue ? a.s2Clue : null,
    clueLabel: clue ? clue.label : null,
    clueDesc: clue ? clue.desc || null : null,
    s2Text,
    s3Question: s3 ? s3.q3 : null,
    s3Options: s3 ? s3.keywords : [],
    s3Keywords,
    s3Unknown,
    s3Clue: s3ClueLabel ? a.s3Clue : null,
    s3ClueLabel,
    s3Text: clean(a.s3Text),
  };
}

// ── 초안 양식 (워드 파일 「AI 정리 초안 양식」) ─────────────────────
export const FORMS = {
  1: { name: "관심 → 생각 → 중요한 점", rule: "습니다체, 2~3문장. 1문장: 「저는 (1단계 쟁점)이 가장 신경 쓰였습니다.」 2문장: 2단계 답을 바탕으로 한 생각. 3문장: 3단계 키워드 중 중요하게 본 점(「특히 …」)." },
  2: { name: "결론 먼저", rule: "해요체, 2문장. 「저는」으로 시작하지 않음. 첫 문장이 곧 주장이고 3단계 키워드를 첫 문장에 넣음. 둘째 문장에 2단계 답을 이유나 조건으로 덧붙임." },
  3: { name: "궁금한 점으로 끝내기", rule: "습니다체, 2문장. 첫 문장은 「…는 아직 판단하기 어렵습니다」 흐름. 마지막 문장을 「…는지 궁금합니다」로 끝냄. 궁금한 내용은 사용자가 고른 단서·키워드에서만 가져옴." },
  4: { name: "무엇보다 → 그러려면", rule: "해요체, 2문장. 첫 문장에서 2단계 답을 「무엇보다」로 강조. 둘째 문장을 「그러려면」으로 시작해 3단계 키워드 2개 이상을 이음." },
  5: { name: "한 문장 요약", rule: "습니다체, 딱 1문장, 80자 안쪽. 짧고 분명하게 핵심 주장만." },
};

// 어떤 양식을 쓸 수 있는지: 2·3단계를 다 고름 → ①②④⑤ / 중간에 모르겠어요·단서 → ①③ / 키워드 1개 이하 → ④ 빼기
export function allowedForms(A, a) {
  const r = resolveThought(A, a);
  if (!r) return [1];
  const unsure = r.path === "E" || !!r.s1ClueLabel || r.s2IsUnknown || r.s2Effective == null || !!r.clueLabel || r.s3Unknown;
  let forms = unsure ? [1, 3] : [1, 2, 4, 5];
  if (!unsure && !r.s3Keywords.length && !r.s3Text) forms = [1, 5];
  if (r.s3Keywords.length <= 1) forms = forms.filter((f) => f !== 4);
  return forms.length ? forms : [1];
}
// 「다시 만들기」: 방금과 다른 양식
export function pickForm(A, a, avoid) {
  const forms = allowedForms(A, a);
  const pool = forms.length > 1 ? forms.filter((f) => f !== avoid) : forms;
  return pool[Math.floor(Math.random() * pool.length)];
}

// ── 조사 붙이기 ──────────────────────────────────────────────
function lastHangul(w) {
  const s = String(w).replace(/[\s'"“”‘’」』)\].,!?]+$/g, "");
  const c = s.charCodeAt(s.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28; // 받침 번호 (0 = 없음)
  if (/[0-9]$/.test(s)) return [1, 1, 0, 1, 0, 0, 1, 1, 1, 0][+s.slice(-1)] ? 1 : 0;
  return 0;
}
const josa = (w, a, b) => w + (lastHangul(w) ? a : b); // 이/가, 을/를, 은/는
const rago = (w) => w + (lastHangul(w) ? "이라고" : "라고");
const q = (s) => `‘${s}’`;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// 예비 문장틀 (AI가 느리거나 실패했을 때). 양식마다 시작 문장을 여러 개 두고 돌아가며 씀.
export function templateDraft(A, a, form = 1) {
  const r = resolveThought(A, a);
  if (!r) return "";
  const s1 = r.s1Label && r.s1Key !== "E" ? r.s1Label : r.s1ClueLabel || (r.s1Text ? r.s1Text : "이번 이슈");
  const s2 = r.s2Label && !r.s2IsUnknown ? r.s2Label : r.clueLabel || null;
  const kws = r.s3Keywords;
  const kw = kws.length ? kws.map(q).join(", ") : null;
  const want = r.s3ClueLabel || r.clueLabel || r.s1ClueLabel || (kws[0] ?? null);
  const out = [];
  if (form === 1) {
    out.push(pick([`저는 ${josa(q(s1), "이", "가")} 가장 신경 쓰였습니다.`, `이번 이슈에서는 ${josa(q(s1), "이", "가")} 가장 마음에 걸렸습니다.`]));
    if (s2) out.push(pick([`그래서 ${q(s2)}에 대해 생각해 봤습니다.`, `${josa(q(s2), "을", "를")} 중요하게 봐야 한다고 생각합니다.`]));
    if (kws.length > 1) out.push(`특히 ${kw} 같은 점이 중요하다고 봅니다.`);
    else if (kws.length) out.push(`특히 ${josa(q(kws[0]), "이", "가")} 중요하다고 봅니다.`);
    else if (r.s3Unknown) out.push("어떤 점을 중요하게 봐야 할지는 아직 모르겠습니다.");
  } else if (form === 2) {
    const head = kws[0] || s2 || s1;
    out.push(pick([`${josa(q(head), "이", "가")} 가장 중요하다고 생각해요.`, `${q(head)}부터 살펴봐야 한다고 생각해요.`]));
    if (s2 && head !== s2) out.push(`${josa(q(s2), "을", "를")} 생각하면 이 점부터 갖춰야 할 것 같아요.`);
    if (kws.length > 1) out.push(`${kws.slice(1).map(q).join(", ")}도 함께 봤으면 해요.`);
  } else if (form === 3) {
    out.push(pick([`${q(s2 || s1)}에 대해서는 아직 판단하기 어렵습니다.`, `저는 ${q(s1)}에 대한 생각을 아직 정하지 못했습니다.`]));
    if (want) out.push(`${josa(q(want), "을", "를")} 더 알면 판단에 도움이 될지 궁금합니다.`);
    else out.push("판단하려면 무엇을 더 알아야 하는지 궁금합니다.");
  } else if (form === 4) {
    out.push(pick([`${q(s1)}에서는 무엇보다 ${josa(q(s2 || s1), "이", "가")} 중요하다고 봐요.`, `무엇보다 ${josa(q(s2 || s1), "이", "가")} 중요하다고 생각해요.`]));
    if (kw) out.push(`그러려면 ${kw} 같은 점을 함께 살펴봐야 할 것 같아요.`);
  } else {
    const head = kws[0] || s2 || s1;
    out.push(head !== (s2 || s1) && Math.random() < 0.5
      ? `${q(s2 || s1)}에서는 ${josa(q(head), "이", "가")} 가장 중요하다고 생각합니다.`
      : `${josa(q(head), "이", "가")} 가장 중요하다고 생각합니다.`);
  }
  if (r.s1Text && r.s1Key) out.push(endPunct(r.s1Text));
  if (r.s2Text) out.push(endPunct(r.s2Text));
  if (r.s3Text) out.push(endPunct(r.s3Text));
  return out.join(" ");
}

// AI에 보낼 '질문 → 답' 목록
export function answerLines(A, a) {
  const r = resolveThought(A, a);
  if (!r) return [];
  const T = A.thought;
  const lines = [];
  lines.push({ q: T.stage1.question, a: [r.s1Label, r.s1ClueLabel && `더 알고 싶은 정보: ${r.s1ClueLabel}`, r.s1Text && `직접 입력: "${r.s1Text}"`].filter(Boolean).join(" / ") });
  lines.push({ q: r.P.question, a: [r.s2Label, r.s2Text && `직접 입력: "${r.s2Text}"`].filter(Boolean).join(" / ") || "(답하지 않음)" });
  if (r.clueLabel) lines.push({ q: `${T.clueTitle} (더 알고 싶은 정보)`, a: r.clueLabel });
  if (r.s3Question) lines.push({ q: r.s3Question, a: [r.s3Keywords.join(", "), r.s3Unknown && "아직 모르겠어요", r.s3ClueLabel && `더 알고 싶은 정보: ${r.s3ClueLabel}`, r.s3Text && `직접 입력: "${r.s3Text}"`].filter(Boolean).join(" / ") || "(답하지 않음)" });
  return lines;
}

export function s2Display(r) {
  if (!r) return "";
  if (r.s2Label) return r.clueLabel ? `${r.s2Label} · ${r.clueLabel}` : r.s2Label;
  return r.s2Text ? `“${r.s2Text}”` : "";
}
export function s1Display(r, s1Text) {
  if (!r) return s1Text ? `“${s1Text}”` : "";
  if (r.s1ClueLabel) return `${r.s1Label} · ${r.s1ClueLabel}`;
  return r.s1Label || (r.s1Text ? `“${r.s1Text}”` : "");
}
export function s3Display(r) {
  if (!r) return "";
  const parts = [];
  if (r.s3Unknown) parts.push(r.s3ClueLabel ? `아직 모르겠어요 · ${r.s3ClueLabel}` : "아직 모르겠어요");
  else if (r.s3Keywords.length) parts.push(r.s3Keywords.join(", "));
  if (r.s3Text) parts.push(`“${r.s3Text}”`);
  return parts.join(" · ");
}
