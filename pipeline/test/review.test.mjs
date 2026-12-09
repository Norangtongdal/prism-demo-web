import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewToMarkdown } from "../lib/review.mjs";

const sources = [{ id: 1, meta: { publisher: "예시뉴스", title: "제목", date: "2026-01-01", url: "https://a.b/c" } }];

test("배열이 빠진 리뷰도 크래시 없이 마크다운으로 만든다", () => {
  const md = reviewToMarkdown({ topic: "예시", positions: [{ actor: "정부" }], conflicts: [{ topic: "수치" }], debates: [{ question: "질문" }] }, sources);
  assert.match(md, /^# 리뷰 페이퍼 · 예시/);
  assert.match(md, /## 출처\n1\. 예시뉴스/);
  assert.ok(!md.includes("**정부**"));
  assert.ok(!md.includes("- 수치:"));
  assert.ok(!md.includes("- 질문 →"));
});

test("배열 항목이 없으면 그 항목 줄만 건너뛴다", () => {
  const md = reviewToMarkdown({
    topic: "예시",
    positions: [{ actor: "정부", claims: [] }, { actor: "시민", claims: [{ text: "요구한다", cites: [1] }] }],
    conflicts: [{ topic: "수치", values: [{ value: "10%", cites: [1] }] }],
    debates: [{ question: "질문", sides: [{ label: "찬성", cites: [1] }] }],
  }, sources);
  assert.match(md, /- \*\*시민\*\*\n {2}- 요구한다 \[1\]/);
  assert.ok(!md.includes("**정부**"));
  assert.match(md, /- 수치: 10% \[1\]/);
  assert.match(md, /- 질문 → 찬성 \[1\]/);
});
