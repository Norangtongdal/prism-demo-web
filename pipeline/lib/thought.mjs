// STEP 5 · 생각 정리 질문 만들기 (AI) + 점검 (규칙 + AI 2가지)
//
// 리뷰 페이퍼에서 "의견이 갈리는 지점"을 뽑아, 시연 웹의 생각 정리 화면과 같은 구조로 질문 묶음을 만들어요.
//   1단계  쟁점 4개 + "아직 잘 모르겠어요"           (모르겠어요 → 단서 4개)
//   2단계  쟁점마다 질문 1개 + 관점 3개 + "모르겠어요" (모르겠어요 → 단서 3개)
//   3단계  관점마다 다음 질문 1개 + 판단 재료 키워드 3개
// 결과는 content.js의 article.thought 형식과 같아서 그대로 넣을 수 있어요.
//
// 점검
//   규칙   개수·길이·선택지 길이 차이·평가어·유도 표현·출처 번호
//   AI ①  선택지 균형: 관점이 겹치거나, 한쪽 입장 사람만 고를 수 있거나, 하나가 정답처럼 보이는지
//   AI ②  가상 학생 테스트: 입장이 다른 학생들이 각 쟁점에서 "내 생각에 맞는 선택지"를 찾을 수 있는지
import { askJSON, MODELS } from "./claude.mjs";
import { LOADED_WORDS, ABSOLUTE_WORDS } from "./neutrality.mjs";

const KEYS = ["A", "B", "C", "D"];

// 손으로 만들면서 지킨 원칙을 그대로 규칙으로 옮긴 것
export const THOUGHT_RULES = `생각 정리 질문 규칙 (PRISM의 목적: 침묵하는 청년이 부담 없이 자기 생각을 정리하고 말할 수 있도록. 판단은 사용자에게 맡긴다)
1. 모든 질문은 답이 정해지지 않은 열린 질문이다. "~해야 하지 않을까요?", "~아닐까요?"처럼 답을 암시하지 않는다.
2. 1단계 쟁점 4개는 서로 다른 차원이어야 한다 (예: 원인·책임 / 제도·보상 / 대책·기술 / 나와 내 주변). 그중 하나는 반드시 대학생 자신이나 주변(학교·친구)과 연결된 쟁점이다.
3. 2단계 선택지 3개는 같은 질문에 대한 서로 다른 관점(판단 기준)이다. 같은 방향의 선택지를 둘 넣지 않는다. 어떤 입장의 사람이든 셋 중 하나는 고를 수 있어야 한다.
4. 한 선택지만 길거나 구체적이면 정답처럼 보인다. 같은 묶음의 선택지는 길이와 말투를 비슷하게 맞춘다.
5. 3단계 키워드는 의견이 아니라 판단의 재료다 ("보안 투자와 인력", "피해 규모"처럼). 키워드 3개가 한쪽 결론만 가리키면 안 된다.
6. "아직 모르겠어요"는 모든 단계에 있다. 모르는 사람에게는 판단 대신 단서(사실)를 준다. 단서는 리뷰 페이퍼에 있는 사실만, 출처 번호와 함께, 평가어 없이 쓴다.
7. 리뷰 페이퍼에 없는 사실·숫자·사례를 보태지 않는다.
8. 해요체, 중학생도 이해할 쉬운 말. 길이: 1단계 쟁점 22자, 2단계 선택지 20자, 키워드 16자, 질문 60자, 단서 설명 130자 안쪽.`;

const SCHEMA = `형식 (JSON 하나만 출력)
{
 "stage1": {
  "question": "이번 [이슈]에서 가장 신경 쓰이는 부분은 무엇인가요? 같은 1단계 질문",
  "options": [ {"key": "A", "label": "쟁점"}, {"key": "B", ...}, {"key": "C", ...}, {"key": "D", ...} ],
  "clues": [ {"label": "단서 이름", "path": "A~D 중 이 단서가 이어지는 쟁점", "desc": "사실 1~2문장", "cites": [1]} ]   // 정확히 4개, path는 A·B·C·D 하나씩
 },
 "paths": {
  "A": { "question": "쟁점 A에 대한 2단계 질문",
         "options": [ {"label": "관점", "q3": "이 관점을 고른 사람에게 하는 3단계 질문", "keywords": ["판단 재료", "", ""]},   // 관점 3개
                      {"label": "아직 모르겠어요", "q3": "무엇을 더 알면 ~을 판단할 수 있을까요?", "keywords": ["단서1", "단서2", "단서3"],
                       "clues": [ {"label": "keywords[0]과 같게", "q3": "", "keywords": ["", "", ""], "desc": "사실 1~2문장", "cites": [1]} ] } ] },   // clues 3개
  "B": ..., "C": ..., "D": ...,
  "E": { "question": "무엇이 더 궁금한가요? 같은 질문 (1단계에서 '아직 잘 모르겠어요'를 고른 사람용)",
         "options": [ 관점 대신 '궁금한 방향' 3개 (무슨 일이 있었는지 / 왜 문제인지 / 누가 무엇을 하는지 등),
                      {"label": "무엇이 궁금한지도 아직 모르겠어요", "q3": "지금 생각을 정리하는 데 어떤 도움이 있으면 좋을까요?",
                       "keywords": ["사건 흐름 다시 보기", "용어 설명 보기", "판단을 잠시 보류하기"], "clues": [ 위와 같은 형식 3개 ]} ] }
 },
 "stage3Clues": ["실제 사례와 통계", "당사자들의 이야기", "다른 나라의 사례"],   // 이 이슈에 맞게 3개
 "trace": { "A": "이 쟁점을 리뷰 페이퍼의 어느 debates/positions에서 뽑았는지", "B": "", "C": "", "D": "" }
}`;

const GEN_SYSTEM = `너는 PRISM의 "생각 정리" 질문 설계자야. 아래 리뷰 페이퍼(사실 + 출처 번호 + 입장 + 의견이 갈리는 질문)와 브리핑만 근거로, 대학생이 자기 생각을 단계별로 정리할 수 있는 질문 묶음을 만들어.

${THOUGHT_RULES}

모범 예시로 팀이 다른 이슈에 손으로 만든 질문 묶음을 줄게. 구조, 말투, 길이, 관점을 나누는 방식을 따라 하되, 내용은 이번 이슈의 리뷰 페이퍼에서만 가져와.

${SCHEMA}`;

// 팀이 손으로 만든 질문 묶음을 예시로 쓸 수 있게 화면 문구를 빼고 내용만 남김
export function exampleOf(article) {
  const t = article.thought;
  return {
    title: article.issue?.title || article.title,
    todayQuestion: article.issue?.question,
    stage1: { question: t.stage1.question, options: t.stage1.options.filter((o) => o.key !== "E").map(({ key, label }) => ({ key, label })), clues: t.stage1.clues },
    paths: t.paths,
    stage3Clues: t.stage3Clues,
  };
}

export async function writeThought(review, briefing, examples, { fix, prev } = {}) {
  const ex = examples.map((e, i) => `[예시 ${i + 1}] ${e.title}\n${JSON.stringify(e)}`).join("\n\n");
  const fixNote = fix?.length
    ? `\n\n[고쳐 쓰기 요청] 지난번 결과(아래 JSON)에서 다음 부분이 규칙이나 점검에 걸렸어. 걸린 부분만 고치고 나머지는 유지해서 전체 JSON을 다시 출력해:\n${fix.map((f) => `- (${f.where}) ${f.text ? `"${f.text}" → ` : ""}${f.reason}`).join("\n")}\n\n지난번 결과:\n${JSON.stringify(stripUi(prev))}`
    : "";
  const { json, model, usage } = await askJSON({
    model: MODELS.write, system: GEN_SYSTEM, maxTokens: 32000,   // 한국어 JSON은 글자 수보다 토큰이 많아서 넉넉히
    user: `${ex}\n\n이번 이슈의 브리핑:\n${JSON.stringify({ title: briefing.title, question: briefing.question, summary: briefing.summary })}\n\n이번 이슈의 리뷰 페이퍼:\n${JSON.stringify(review)}${fixNote}`,
  });
  return { tree: json, model, usage };
}

// 앱이 쓰는 화면 문구를 채워서 content.js의 thought 형식으로 만듦
export function toAppThought(tree) {
  const s1 = tree.stage1 || {};
  return {
    stage1: {
      question: s1.question,
      sub: "기사에서 눈에 띈 쟁점 하나를 골라 주세요. 정답은 없어요.",
      otherLabel: "그 밖에 떠오른 생각",
      clues: s1.clues,
      options: [...(s1.options || []).map((o) => ({ key: o.key, label: o.label, path: o.label })), { key: "E", label: "아직 잘 모르겠어요", path: "생각할 단서 찾기" }],
    },
    stage2Sub: "키워드만 골라도, 글만 써도, 둘 다 해도 괜찮아요.",
    clueTitle: "생각할 단서를 골라 볼까요?",
    clueSub: "더 알고 싶은 정보를 고르면, 다음 질문이 그 방향으로 이어져요.",
    stage3Unknown: "아직 모르겠어요",
    clueSub3: "더 알고 싶은 정보를 고르면, 정리 초안에 함께 담아요.",
    stage3Sub: "키워드는 여러 개 골라도 괜찮아요.",
    textPlaceholder: "떠오르는 생각을 자유롭게 적어 주세요. 키워드를 고르지 않아도 괜찮아요.",
    stage3Clues: tree.stage3Clues,
    paths: tree.paths,
  };
}

// 질문 묶음 안의 모든 글을 위치와 함께 펼침
export function thoughtTexts(t) {
  const out = [];
  const add = (where, kind, text) => text && out.push({ where, kind, text: String(text) });
  add("stage1.question", "question", t.stage1?.question);
  (t.stage1?.options || []).forEach((o) => o.key !== "E" && add(`stage1.${o.key}`, "issue", o.label));
  (t.stage1?.clues || []).forEach((c, i) => { add(`stage1.clue[${i}]`, "clueLabel", c.label); add(`stage1.clue[${i}].desc`, "desc", c.desc); });
  for (const k of [...KEYS, "E"]) {
    const p = t.paths?.[k]; if (!p) continue;
    add(`${k}.question`, "question", p.question);
    (p.options || []).forEach((o, i) => {
      const w = `${k}.option[${i}]`;
      add(w, "option", o.label); add(`${w}.q3`, "question", o.q3);
      (o.keywords || []).forEach((kw, j) => add(`${w}.kw[${j}]`, "keyword", kw));
      (o.clues || []).forEach((c, j) => {
        add(`${w}.clue[${j}].q3`, "question", c.q3); add(`${w}.clue[${j}].desc`, "desc", c.desc);
        (c.keywords || []).forEach((kw, m) => add(`${w}.clue[${j}].kw[${m}]`, "keyword", kw));
      });
    });
  }
  return out;
}

export const LIMITS = { issue: 22, option: 20, keyword: 16, question: 60, desc: 130, lengthRatio: 2.0 };
const LEADING = [/않을까요\?/, /아닐까요\?/, /지 않나요\?/, /마땅히/, /당연/];
const len = (s) => String(s || "").replace(/\s/g, "").length;
const isUnknown = (label) => /모르겠어요/.test(label || "");

// 규칙 점검. requireCites=false면 출처 번호 검사는 건너뜀 (손으로 만든 묶음은 출처 번호가 없어서)
export function thoughtRuleCheck(t, { sourceIds = null, requireCites = true } = {}) {
  const warnings = [];
  const warn = (where, kind, text, extra = {}) => warnings.push({ where, kind, text, ...extra });

  // 구조
  const s1 = (t.stage1?.options || []).filter((o) => o.key !== "E");
  if (s1.length !== 4) warn("stage1", "개수", `쟁점이 ${s1.length}개 (4개여야 함)`);
  const cluePaths = (t.stage1?.clues || []).map((c) => c.path).sort().join("");
  if (cluePaths !== "ABCD") warn("stage1.clues", "개수", `1단계 단서가 쟁점 A~D에 하나씩 이어지지 않음 (${cluePaths})`);
  for (const k of [...KEYS, "E"]) {
    const p = t.paths?.[k];
    if (!p) { warn(k, "개수", `경로 ${k}가 없음`); continue; }
    const opts = p.options || [];
    const views = opts.filter((o) => !isUnknown(o.label));
    const unk = opts.filter((o) => isUnknown(o.label));
    if (views.length !== 3) warn(k, "개수", `관점이 ${views.length}개 (3개여야 함)`);
    if (unk.length !== 1) warn(k, "모르겠어요 없음", `'모르겠어요' 선택지가 ${unk.length}개`);
    else if ((unk[0].clues || []).length !== 3) warn(`${k}.모르겠어요`, "개수", `단서가 ${(unk[0].clues || []).length}개 (3개여야 함)`);
    opts.forEach((o, i) => { if ((o.keywords || []).length !== 3) warn(`${k}.option[${i}]`, "개수", `키워드가 ${(o.keywords || []).length}개`); });
    // 선택지 길이 차이: 한 선택지만 길면 정답처럼 보임
    const ls = views.map((o) => len(o.label));
    if (ls.length && Math.max(...ls) / Math.max(1, Math.min(...ls)) > LIMITS.lengthRatio) warn(`${k}.options`, "선택지 길이 차이", views.map((o) => o.label).join(" / "));
    if (new Set(views.map((o) => o.label)).size < views.length) warn(`${k}.options`, "선택지 중복", views.map((o) => o.label).join(" / "));
  }
  const s1l = s1.map((o) => len(o.label));
  if (s1l.length && Math.max(...s1l) / Math.max(1, Math.min(...s1l)) > LIMITS.lengthRatio) warn("stage1.options", "선택지 길이 차이", s1.map((o) => o.label).join(" / "));

  // 글 하나하나
  for (const x of thoughtTexts(t)) {
    const lim = { issue: LIMITS.issue, option: LIMITS.option, keyword: LIMITS.keyword, question: LIMITS.question, desc: LIMITS.desc }[x.kind];
    if (lim && len(x.text) > lim) warn(x.where, "너무 김", x.text, { limit: lim, length: len(x.text) });
    for (const w of LOADED_WORDS) if (x.text.includes(w)) warn(x.where, "평가·감정어", x.text, { word: w });
    for (const w of ABSOLUTE_WORDS) if (x.text.includes(w)) warn(x.where, "단정 표현", x.text, { word: w });
    if (x.kind === "question") for (const re of LEADING) if (re.test(x.text)) warn(x.where, "유도 표현", x.text, { word: String(re).slice(1, -1) });
    if (x.text.includes("�")) warn(x.where, "깨진 글자", x.text);
  }

  // 단서의 출처 번호
  if (requireCites) {
    const clues = [
      ...(t.stage1?.clues || []).map((c, i) => [`stage1.clue[${i}]`, c]),
      ...[...KEYS, "E"].flatMap((k) => (t.paths?.[k]?.options || []).flatMap((o, i) => (o.clues || []).map((c, j) => [`${k}.option[${i}].clue[${j}]`, c]))),
    ];
    for (const [where, c] of clues) {
      if (!c.cites?.length) warn(where, "출처 없음", c.desc);
      else if (sourceIds) { const bad = c.cites.filter((n) => !sourceIds.has(n)); if (bad.length) warn(where, "없는 출처 번호", c.desc, { word: bad.join(",") }); }
    }
  }
  return { warnings };
}

// AI ① 선택지 균형 검토
const BALANCE_SYSTEM = `너는 PRISM "생각 정리" 질문 묶음의 중립성 검토자야. 글을 고치지 말고 문제만 찾아.
${THOUGHT_RULES}

검토 항목
- 답을 유도하는 질문 (특정 답이 옳다고 전제하거나 암시함)
- 같은 묶음의 선택지끼리 관점이 겹침 (사실상 같은 말)
- 한쪽 입장의 사람만 고를 수 있는 선택지 묶음 (반대 입장 사람은 고를 게 없음)
- 하나만 정답처럼 보이는 선택지 (더 길거나, 더 구체적이거나, 더 긍정적인 말)
- 키워드 3개가 한쪽 결론만 가리킴
- 단서가 리뷰 페이퍼에 없는 내용이거나, 한쪽에 유리한 사실만 골라 담음
- 평가·감정이 담긴 단어

지적은 중요한 것부터 최대 10개.
출력: JSON 하나만. {"score": 1~5 (5가 가장 중립), "issues": [{"where": "B.options 또는 C.option[1].kw 같은 위치", "kind": "", "text": "문제 부분", "why": "", "suggest": "고친 예"}], "summary": "한 줄 평"}`;

export async function balanceCheck(t, review) {
  const { json, model } = await askJSON({
    model: MODELS.check, system: BALANCE_SYSTEM, maxTokens: 16000,
    user: `리뷰 페이퍼:\n${JSON.stringify(review)}\n\n검토할 질문 묶음:\n${JSON.stringify(stripUi(t))}`,
  });
  return { ...json, model };
}

// AI ② 가상 학생 테스트
const PERSONA_SYSTEM = `너는 PRISM "생각 정리" 질문 묶음의 사용자 테스트를 대신하는 시뮬레이터야.
리뷰 페이퍼의 입장(positions)과 의견이 갈리는 질문(debates)을 보고, 이 이슈에 대해 생각이 서로 다른 대학생 4명을 만들어.
  - S1, S2: 이 이슈의 가장 큰 쟁점에서 서로 반대 입장인 학생 (리뷰 페이퍼의 실제 입장에 근거)
  - S3: 이 이슈에 관심이 거의 없는 학생
  - S4: 이 이슈를 잘 몰라서 판단이 어려운 학생
그다음 각 학생이 되어 질문 묶음을 따라가 봐.
  1) 쟁점 A~D 각각에서: 2단계 관점 3개 중 "내 생각과 맞는 것"을 하나 고른다 ('모르겠어요'는 고르지 않는다).
     fit = "맞음"(망설임 없이 고름) | "억지"(비슷한 게 없어서 억지로 고름) | "없음"(고를 게 없음)
     S4는 쟁점마다 '모르겠어요'로 갔을 때 단서 3개가 판단에 도움이 되는지를 본다. fit = "맞음"(도움됨) | "억지"(조금) | "없음"(도움 안 됨)
  2) 1단계에서 각 학생이 처음 고를 쟁점 하나 (S4는 "E"를 골라도 됨)
학생 입장에서 솔직하게 판단해. 질문을 만든 사람 편을 들지 마.

출력: JSON 하나만.
{
 "personas": [ {"id": "S1", "who": "한 줄 설명", "view": "이 이슈에 대한 생각 한 줄", "basis": "근거가 된 리뷰 페이퍼 입장"} ],
 "stage1": [ {"persona": "S1", "pick": "A", "why": ""} ],
 "cells": [ {"persona": "S1", "path": "A", "pick": "고른 선택지 label (없으면 빈 문자열)", "fit": "맞음|억지|없음", "why": "한 줄"} ],   // 4명 × A~D = 16칸
 "missing": [ {"path": "B", "persona": "S2", "suggest": "이 학생을 위해 있어야 할 선택지"} ]
}`;

export async function personaTest(t, review) {
  const { json, model } = await askJSON({
    model: MODELS.check, system: PERSONA_SYSTEM, maxTokens: 12000,
    user: `리뷰 페이퍼:\n${JSON.stringify({ topic: review.topic, positions: review.positions, debates: review.debates, conflicts: review.conflicts })}\n\n질문 묶음:\n${JSON.stringify(stripUi(t))}`,
  });
  const cells = json.cells || [];
  const count = (f) => cells.filter((c) => c.fit === f).length;
  const coverage = cells.length ? count("맞음") / cells.length : 0;
  return { ...json, model, total: cells.length, fit: count("맞음"), forced: count("억지"), none: count("없음"), coverage };
}

function stripUi(t) {
  const { stage1, paths, stage3Clues, trace } = t;
  return { stage1: { question: stage1?.question, options: (stage1?.options || []).filter((o) => o.key !== "E").map(({ key, label }) => ({ key, label })), clues: stage1?.clues }, paths, stage3Clues, ...(trace ? { trace } : {}) };
}

// 고쳐 쓰기 요청 목록
export function fixList({ rules, balance, persona }) {
  return [
    ...rules.warnings.map((w) => ({ where: w.where, text: w.text, reason: `${w.kind}${w.word ? ` '${w.word}'` : ""}${w.limit ? ` (${w.length}자, ${w.limit}자 안쪽으로)` : ""}` })),
    ...(balance.issues || []).map((x) => ({ where: x.where, text: x.text, reason: `${x.kind}: ${x.why}${x.suggest ? ` (예: ${x.suggest})` : ""}` })),
    ...(persona.cells || []).filter((c) => c.fit !== "맞음").map((c) => ({ where: `${c.path}.options`, text: "", reason: `가상 학생 ${c.persona}(${(persona.personas || []).find((p) => p.id === c.persona)?.view || ""})가 ${c.fit === "없음" ? "고를 선택지가 없음" : "억지로 골라야 함"}: ${c.why}` })),
    ...(persona.missing || []).map((m) => ({ where: `${m.path}.options`, text: "", reason: `가상 학생 ${m.persona}를 위한 관점이 필요함: ${m.suggest}` })),
  ];
}

// 통과: 규칙 경고 0 · 균형 4/5 이상이면서 지적 3개 이하 · 고를 게 없는 학생 0칸 · 억지로 고른 칸 3개 이하
export const passed = ({ rules, balance, persona }) => rules.warnings.length === 0 && (balance.score || 0) >= 4 && (balance.issues || []).length <= 3 && persona.none === 0 && persona.forced <= 3;
export const scoreOf = ({ rules, balance, persona }) => (persona.none === 0 ? 1000 : 0) + (balance.score || 0) * 50 + Math.round(persona.coverage * 100) - rules.warnings.length * 5 - (balance.issues || []).length * 3;

// 사람이 읽는 질문 묶음
export function thoughtToMarkdown(t, title = "생각 정리 질문 묶음") {
  const cite = (c) => (c?.length ? ` ${c.map((n) => `[${n}]`).join("")}` : "");
  const lines = [`# ${title}`, "", `**1단계** ${t.stage1.question}`, ""];
  for (const o of t.stage1.options) lines.push(`- ${o.key}. ${o.label}`);
  lines.push("", "<details><summary>1단계 '아직 잘 모르겠어요' 단서</summary>", "");
  for (const c of t.stage1.clues || []) lines.push(`- **${c.label}** (→ ${c.path}) ${c.desc}${cite(c.cites)}`);
  lines.push("", "</details>", "");
  for (const k of [...KEYS, "E"]) {
    const p = t.paths[k]; if (!p) continue;
    const head = k === "E" ? "E. 아직 잘 모르겠어요" : `${k}. ${t.stage1.options.find((o) => o.key === k)?.label}`;
    lines.push(`## ${head}`, "", `**2단계** ${p.question}`, "", "| 관점 | 3단계 질문 | 키워드 |", "| --- | --- | --- |");
    for (const o of p.options) lines.push(`| ${o.label} | ${o.q3} | ${(o.keywords || []).join(" · ")} |`);
    const unk = p.options.find((o) => o.clues);
    if (unk) {
      lines.push("", `'${unk.label}' 단서`, "");
      for (const c of unk.clues) lines.push(`- **${c.label}**: ${c.desc}${cite(c.cites)}  \n  → ${c.q3} (${(c.keywords || []).join(" · ")})`);
    }
    lines.push("");
  }
  if (t.trace) { lines.push("## 쟁점을 어디서 뽑았나", ""); for (const k of KEYS) if (t.trace[k]) lines.push(`- ${k}: ${t.trace[k]}`); lines.push(""); }
  return lines.join("\n") + "\n";
}

export function personaToMarkdown(persona) {
  const mark = { 맞음: "○", 억지: "△", 없음: "✕" };
  const lines = ["| 학생 | 생각 | A | B | C | D |", "| --- | --- | --- | --- | --- | --- |"];
  for (const p of persona.personas || []) {
    const cell = (k) => { const c = (persona.cells || []).find((x) => x.persona === p.id && x.path === k); return c ? `${mark[c.fit] || "?"} ${c.pick || ""}` : ""; };
    lines.push(`| ${p.id} ${p.who} | ${p.view} | ${KEYS.map(cell).join(" | ")} |`);
  }
  lines.push("", `○ 맞는 선택지 있음 ${persona.fit}칸 · △ 억지로 고름 ${persona.forced}칸 · ✕ 고를 게 없음 ${persona.none}칸 (S4는 '모르겠어요' 단서가 도움이 되는지)`);
  return lines.join("\n");
}
