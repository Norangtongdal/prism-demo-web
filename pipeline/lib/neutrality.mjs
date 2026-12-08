// 추가 · 중립성 점검 (규칙 + AI)
// PRISM은 판단을 독자에게 맡기는 서비스라, 브리핑이 한쪽으로 기울지 않았는지 따로 확인해요.
//  1) 규칙: 평가·감정어, 단정 표현, 출처 번호 없는 문장, 입장 분량 차이를 셉니다.
//  2) AI 검토자: 사실과 주장이 섞인 문장, 한쪽 입장을 결론처럼 쓴 문장, 유도 질문을 찾아요.
import { askJSON, MODELS } from "./claude.mjs";
import { NEUTRAL_RULES } from "./write.mjs";

export const LOADED_WORDS = ["충격", "경악", "논란의", "꼼수", "무능", "졸속", "특혜", "혈세", "대란", "폭탄", "비난 쇄도", "뭇매", "발칵", "날벼락", "참사", "망신", "도 넘은", "황당", "어이없", "결국", "고작", "무려", "심지어"];
export const ABSOLUTE_WORDS = ["당연히", "명백히", "반드시", "틀림없이", "누가 봐도", "말할 것도 없이"];

export function ruleCheck(briefing, sentences) {
  const warnings = [];
  for (const s of sentences) {
    for (const w of LOADED_WORDS) if (s.text.includes(w)) warnings.push({ where: s.where, kind: "평가·감정어", word: w, text: s.text });
    for (const w of ABSOLUTE_WORDS) if (s.text.includes(w)) warnings.push({ where: s.where, kind: "단정 표현", word: w, text: s.text });
  }
  (briefing.summary || []).forEach((x, i) => { if (!x.cites?.length) warnings.push({ where: `summary[${i}]`, kind: "출처 없음", text: x.title }); });
  const chips = briefing.impact?.chips || [];
  if (new Set(chips.map((c) => c.label)).size < chips.length) warnings.push({ where: "impact", kind: "이해관계자 중복", text: chips.map((c) => c.label).join(", ") });
  // 입장 분량: 브리핑에 등장한 입장 주체별 위치 수
  const balance = (briefing.stance_balance || []).map((s) => ({ actor: s.actor, count: (s.where || []).length }));
  // 한 입장이 브리핑 전체에서 절반 넘게 다뤄지면 경고
  const total = balance.reduce((n, b) => n + b.count, 0);
  if (balance.length < 2) warnings.push({ where: "stance_balance", kind: "입장이 하나뿐", text: JSON.stringify(balance) });
  else {
    const top = balance.reduce((m, b) => (b.count > m.count ? b : m));
    if (total && top.count / total > 0.5) warnings.push({ where: "stance_balance", kind: "입장 분량 차이", text: balance.map((b) => `${b.actor} ${b.count}`).join(" / ") });
  }
  // 깨진 글자
  for (const s of sentences) if (s.text.includes("\uFFFD")) warnings.push({ where: s.where, kind: "깨진 글자", text: s.text });
  return { warnings, balance };
}

const SYSTEM = `너는 PRISM 브리핑의 중립성 검토자야. 글을 고치지 말고 문제만 찾아.
${NEUTRAL_RULES}

검토 항목
- 사실처럼 쓴 주장(주체가 빠진 의견)
- 한쪽 입장을 결론처럼 쓴 문장
- 특정 답을 유도하는 질문
- 리뷰 페이퍼에 없는 내용(근거 없는 보탬)
- 평가·감정이 담긴 단어

출력: JSON 하나만. {"score": 1~5 (5가 가장 중립), "issues": [{"where": "summary[1].body", "kind": "", "text": "문제 문장", "why": "", "suggest": "고친 예"}], "summary": "한 줄 평"}`;

export async function aiCheck(briefing, review) {
  const { json, model, usage } = await askJSON({
    model: MODELS.check, system: SYSTEM, maxTokens: 6000,
    user: `리뷰 페이퍼:\n${JSON.stringify(review)}\n\n검토할 브리핑:\n${JSON.stringify(briefing)}`,
  });
  return { ...json, model, usage };
}
