import { test } from "node:test";
import assert from "node:assert/strict";
import content from "../../public/content.js";
import { thoughtRuleCheck, toAppThought, fixList, passed } from "../lib/thought.mjs";

const team = content.articles.map((a) => a.thought);
const clone = (x) => JSON.parse(JSON.stringify(x));

test("팀이 손으로 만든 질문 묶음 3개는 규칙 점검을 모두 통과한다 (기준 맞추기)", () => {
  for (const t of team) assert.equal(thoughtRuleCheck(t, { requireCites: false }).warnings.length, 0);
});

test("유도 질문을 잡는다", () => {
  const t = clone(team[1]);
  t.paths.A.question = "기업이 책임을 져야 하지 않을까요?";
  const w = thoughtRuleCheck(t, { requireCites: false }).warnings;
  assert.ok(w.some((x) => x.kind === "유도 표현" && x.where === "A.question"));
});

test("'모르겠어요' 선택지가 빠지면 잡는다", () => {
  const t = clone(team[1]);
  t.paths.B.options = t.paths.B.options.filter((o) => !/모르겠어요/.test(o.label));
  const w = thoughtRuleCheck(t, { requireCites: false }).warnings;
  assert.ok(w.some((x) => x.kind === "모르겠어요 없음" && x.where === "B"));
});

test("한 선택지만 길면 '정답처럼 보임'으로 잡는다", () => {
  const t = clone(team[1]);
  t.paths.C.options[0].label = "기본 보안 점검과 함께 외주 업체 계약까지 모두 다시 보기";
  const w = thoughtRuleCheck(t, { requireCites: false }).warnings;
  assert.ok(w.some((x) => x.kind === "선택지 길이 차이" && x.where === "C.options"));
});

test("평가·감정어와 출처 없는 단서를 잡는다", () => {
  const t = clone(team[1]);
  t.stage1.clues[0].desc = "허술한 보안 때문에 충격적인 유출이 이어졌어요.";
  const w = thoughtRuleCheck(t, { requireCites: true, sourceIds: new Set([1, 2]) }).warnings;
  assert.ok(w.some((x) => x.kind === "평가·감정어" && x.word === "충격"));
  assert.ok(w.some((x) => x.kind === "출처 없음"));
});

test("없는 출처 번호를 잡는다", () => {
  const t = clone(team[1]);
  t.stage1.clues.forEach((c) => (c.cites = [1]));
  t.stage1.clues[2].cites = [99];
  const w = thoughtRuleCheck(t, { requireCites: true, sourceIds: new Set([1]) }).warnings;
  assert.ok(w.some((x) => x.kind === "없는 출처 번호" && x.where === "stage1.clue[2]"));
});

test("AI 결과를 앱 형식으로 바꾸면 '아직 잘 모르겠어요'와 화면 문구가 붙는다", () => {
  const app = toAppThought({ stage1: { question: "q", options: [{ key: "A", label: "가" }], clues: [] }, paths: {}, stage3Clues: [] });
  assert.equal(app.stage1.options.at(-1).key, "E");
  assert.equal(app.stage1.options[0].path, "가");
  assert.ok(app.clueTitle && app.stage2Sub);
});

test("가상 학생이 고를 게 없으면 통과하지 못하고, 고쳐 쓰기 요청에 들어간다", () => {
  const chk = {
    rules: { warnings: [] }, balance: { score: 5, issues: [] },
    persona: { personas: [{ id: "S2", view: "기업 책임이 과하다" }], cells: [{ persona: "S2", path: "A", fit: "없음", why: "모두 기업 책임 전제" }], missing: [], none: 1, forced: 0 },
  };
  assert.equal(passed(chk), false);
  assert.ok(fixList(chk).some((f) => f.where === "A.options" && f.reason.includes("고를 선택지가 없음")));
});
