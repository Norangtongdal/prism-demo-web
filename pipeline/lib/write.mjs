// STEP 3 · 새 기사 작성 (AI)
// 리뷰 페이퍼만 보고(원문은 보지 않음) PRISM 브리핑을 새 문장·새 구성으로 써요.
// 결과는 시연 웹 content.js의 issue 형식과 같아서 그대로 넣을 수 있어요.
import { askJSON, MODELS } from "./claude.mjs";

export const NEUTRAL_RULES = `중립 작성 규칙 (PRISM의 목적: 침묵하는 청년이 부담 없이 자기 생각을 정리하고 말할 수 있도록, 판단은 독자에게 맡긴다)
1. 사실과 주장을 섞지 않는다. 주장은 반드시 "누가 ~라고 요구해요/봐요/주장해요"처럼 주체를 밝힌다.
2. 확인되지 않은 것은 "아직 확인되지 않았어요"처럼 분명히 표시한다.
3. 평가하는 말, 감정을 부추기는 말을 쓰지 않는다. (충격, 경악, 논란, 꼼수, 무능, 졸속, 특혜, 혈세, 대란, 폭탄, 비난 쇄도, 당연히, 명백히 등)
4. 입장이 둘 이상이면 비슷한 분량으로 다룬다. 한쪽 입장만 결론처럼 끝내지 않는다.
5. 오늘의 질문은 답이 정해지지 않은 열린 질문으로 쓴다. 특정 답을 유도하지 않는다.
6. 리뷰 페이퍼에 없는 사실·숫자·예시를 보태지 않는다.
7. 해요체로, 중학생도 이해할 수 있게 쉬운 말로 쓴다.`;

const SYSTEM = `너는 PRISM 브리핑 작성자야. 아래 "리뷰 페이퍼"만 근거로 새 브리핑을 써. 원문은 주어지지 않으니, 리뷰 페이퍼의 문장도 그대로 옮기지 말고 새 문장으로 다시 써.

${NEUTRAL_RULES}

형식 (JSON 하나만 출력)
{
 "title": "홈 피드 제목. 사실을 담고 40자 안쪽. 자극적인 표현 금지",
 "preview": "홈 피드 미리보기 2문장, 기사체(~다), 70자 안쪽",
 "question": "오늘의 질문. 두 줄이면 \\n으로 나눔",
 "summary": [ {"title": "① 한 줄 요약(해요체)", "body": "2~3문장", "cites": [1]} ],   // 정확히 3개
 "impact": { "chips": [ {"label": "이해관계자", "change": "달라질 수 있는 점", "worry": "걱정될 수 있는 점", "unknown": "아직 모르는 점", "cites": [1]} ] },  // 정확히 4개, 서로 다른 이해관계자 (대학생 포함)
 "note": {"title": "확인된 사실과 추정을 구분해요", "body": "확인되지 않은 정황 1~2문장", "cites": [1]},
 "stance_balance": [ {"actor": "입장 주체", "where": ["summary[2]", "impact[1]"]} ]   // 브리핑에 어떤 입장이 어디에 들어갔는지
}`;

export async function writeBriefing(review, { fix } = {}) {
  const fixNote = fix?.length
    ? `\n\n[다시 쓰기 요청] 지난번 결과에서 아래 문장이 원문과 너무 비슷하거나 중립 규칙에 걸렸어. 이 문장들은 구조부터 완전히 새로 써:\n${fix.map((f) => `- (${f.where}) ${f.text} → ${f.reason}`).join("\n")}`
    : "";
  const { json, model, usage } = await askJSON({
    model: MODELS.write, system: SYSTEM, maxTokens: 16000,
    user: `리뷰 페이퍼(JSON):\n${JSON.stringify(review)}${fixNote}`,
  });
  return { briefing: json, model, usage };
}

// 유사도·중립성 검사를 위해 브리핑을 문장 단위로 펼침
export function briefingSentences(b) {
  const out = [];
  const add = (where, text) => String(text || "").split(/(?<=[.?!])\s+/).map((t) => t.trim()).filter(Boolean).forEach((t) => out.push({ where, text: t }));
  add("title", b.title); add("preview", b.preview); add("question", String(b.question || "").replace(/\n/g, " "));
  (b.summary || []).forEach((s, i) => { add(`summary[${i}].title`, s.title); add(`summary[${i}].body`, s.body); });
  (b.impact?.chips || []).forEach((c, i) => ["change", "worry", "unknown"].forEach((k) => add(`impact[${i}].${k}`, c[k])));
  if (b.note) add("note", b.note.body);
  return out;
}
