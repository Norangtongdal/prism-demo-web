// STEP 2 · 리뷰 페이퍼 (AI)
// 여러 출처를 읽고 "문장마다 출처 번호 [n]"를 단 사실 정리 리포트를 만들어요.
// 다음 단계(새 기사 작성)는 원문을 보지 않고 이 리포트만 봐요. 그래서 원문 표현이 새 글로 새어 나가지 않아요.
import { askJSON, MODELS } from "./claude.mjs";

const SYSTEM = `너는 PRISM의 "리뷰 페이퍼" 작성자야. 논문의 리뷰 페이퍼처럼, 여러 출처에서 사실만 뽑아 출처 번호를 붙여 정리해.

규칙
1. 모든 항목에 출처 번호(cites)를 단다. 출처에 없는 내용은 절대 쓰지 않는다. 배경지식으로 보태지 않는다.
2. 원문 문장을 그대로 옮기지 않는다. 사실만 뽑아 80자 안쪽의 새 문장으로 다시 쓴다. 숫자·날짜·고유명사는 정확히 유지한다.
3. 각 항목의 kind를 구분한다.
   - "사실": 확인된 사건·수치·제도 (기관 발표, 집계, 판결, 시행된 법)
   - "주장": 특정 주체의 의견·요구·전망 → 반드시 actor(누가)를 적는다
   - "추정": 아직 확인되지 않은 정황 → 무엇이 확인되지 않았는지 note에 적는다
4. 출처끼리 수치나 사실이 다르면 conflicts에 둘 다 남기고, 어느 쪽이 맞다고 판단하지 않는다.
5. 입장(positions)은 이해관계자별로 모은다. 한쪽 입장만 길게 쓰지 않는다. 출처에 있는 입장은 빠짐없이 넣는다.
6. 평가하는 말(충격, 논란, 꼼수, 무책임, 당연히 등)을 쓰지 않는다.
7. debates에는 사람들이 실제로 의견이 갈릴 만한 질문을 중립적으로 적는다. 각 선택지는 출처에 근거가 있어야 한다.

출력: JSON 하나만.
{
 "topic": "이슈를 중립적으로 부르는 짧은 이름",
 "sections": {
  "what": [ {"text": "", "kind": "사실|주장|추정", "actor": "", "cites": [1], "note": ""} ],
  "why": [ ... ],
  "response": [ ... ],
  "unknown": [ {"text": "", "cites": [1]} ]
 },
 "positions": [ {"actor": "누가", "claims": [ {"text": "", "cites": [1]} ]} ],
 "conflicts": [ {"topic": "", "values": [ {"value": "", "cites": [1]} ]} ],
 "debates": [ {"question": "", "sides": [ {"label": "", "cites": [1]} ]} ]
}`;

export async function buildReview(sources) {
  const list = sources.map((s) => `[${s.id}] ${s.meta.publisher || ""} 「${s.meta.title || ""}」 (${s.meta.date || ""}, ${s.meta.type || ""})\n${s.cleaned}`).join("\n\n");
  const { json, model, usage } = await askJSON({
    model: MODELS.review, system: SYSTEM, maxTokens: 16000,
    user: `출처 ${sources.length}개:\n\n${list}\n\n위 출처로 리뷰 페이퍼를 만들어 줘.`,
  });
  // 출처 번호 검증: 없는 번호를 단 항목은 표시
  const ids = new Set(sources.map((s) => s.id));
  const bad = [];
  const visit = (arr, where) => (arr || []).forEach((it, i) => { const c = it.cites || []; if (!c.length || c.some((x) => !ids.has(x))) bad.push(`${where}[${i}]`); });
  for (const [k, arr] of Object.entries(json.sections || {})) visit(arr, `sections.${k}`);
  (json.positions || []).forEach((p, i) => visit(p.claims, `positions[${i}]`));
  return { review: json, model, usage, citationProblems: bad };
}

export function reviewToMarkdown(review, sources) {
  const c = (arr) => (arr || []).map((n) => `[${n}]`).join("");
  const line = (it) => `- ${it.kind && it.kind !== "사실" ? `(${it.kind}${it.actor ? " · " + it.actor : ""}) ` : ""}${it.text} ${c(it.cites)}${it.note ? ` — ${it.note}` : ""}`;
  const S = review.sections || {};
  const out = [`# 리뷰 페이퍼 · ${review.topic || ""}`, "", "> 문장마다 출처 번호 [n]. 원문 문장을 옮기지 않고 사실만 다시 씀. 다음 단계는 이 리포트만 보고 새 글을 씀.", ""];
  const sec = (t, arr) => { if (arr?.length) out.push(`## ${t}`, ...arr.map(line), ""); };
  sec("무엇이 일어났나", S.what); sec("왜 일어났나", S.why); sec("어떻게 대응하나", S.response);
  if (review.positions?.length) { out.push("## 입장별로 무엇을 말하나"); for (const p of review.positions) if ((p.claims || []).length) out.push(`- **${p.actor}**`, ...p.claims.map((x) => `  - ${x.text} ${c(x.cites)}`)); out.push(""); }
  sec("아직 모르는 것", S.unknown);
  if (review.conflicts?.length) { out.push("## 출처끼리 다른 것"); for (const x of review.conflicts) if ((x.values || []).length) out.push(`- ${x.topic}: ${x.values.map((v) => `${v.value} ${c(v.cites)}`).join(" / ")}`); out.push(""); }
  if (review.debates?.length) { out.push("## 의견이 갈리는 지점"); for (const d of review.debates) if ((d.sides || []).length) out.push(`- ${d.question} → ${d.sides.map((s) => `${s.label} ${c(s.cites)}`).join(" / ")}`); out.push(""); }
  out.push("## 출처", ...sources.map((s) => `${s.id}. ${s.meta.publisher}, 「${s.meta.title}」, ${s.meta.date}. ${s.meta.url || ""}`));
  return out.join("\n");
}
