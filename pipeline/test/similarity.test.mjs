import { test } from "node:test";
import assert from "node:assert/strict";
import { checkSimilarity, longestCommon, ngramOverlap } from "../lib/similarity.mjs";

const source = "개인정보보호위원회는 올해 1월부터 10월까지 접수된 개인정보 유출 신고가 1,019건으로 지난해 전체 447건의 두 배를 넘었다고 밝혔다.";

test("원문을 그대로 옮긴 문장은 탈락 (30자 이상 같음)", () => {
  const r = checkSimilarity([{ where: "summary[0]", text: "올해 1월부터 10월까지 접수된 개인정보 유출 신고가 1,019건으로 지난해 전체 447건의 두 배를 넘었다." }], [{ id: 1, text: source }]);
  assert.equal(r.pass, false);
  assert.ok(r.flagged[0].reason.includes("자가 똑같이"));
});

test("띄어쓰기만 바꿔도 잡는다", () => {
  assert.ok(longestCommon("올해1월부터10월까지접수된개인정보유출신고가", source).length >= 20);
});

test("숫자·고유명사만 같고 새로 쓴 문장은 통과", () => {
  const r = checkSimilarity([{ where: "summary[0]", text: "1~10월 유출 신고는 1,019건이에요. 작년 한 해(447건)보다 두 배 넘게 많아요." }], [{ id: 1, text: source }]);
  assert.equal(r.pass, true);
});

test("5어절 중복 비율 계산", () => {
  assert.equal(ngramOverlap("가 나 다 라 마", "가 나 다 라 마 바"), 1);
  assert.equal(ngramOverlap("가 나 다 라 마 사", "가 나 다 라 마 바"), 0.5);
});
