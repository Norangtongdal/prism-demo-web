import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSource, parseSourceFile } from "../lib/clean.mjs";

const article = `(서울=연합뉴스) 홍길동 기자 = 올해 개인정보 유출 신고가 크게 늘었다.
▲ 서울 종로구 정부서울청사 (사진=연합뉴스)
정부는 12월부터 긴급 점검에 나선다.
홍길동 기자 gildong@example.com
관련기사 ▶ 은행 유출 사고 이어져
<저작권자 © 예시뉴스, 무단 전재 및 재배포 금지, AI 학습 및 활용 금지>`;

test("기자 서명·사진 설명·저작권 고지·관련기사를 지운다", () => {
  const { cleaned, removed } = cleanSource(article);
  assert.equal(cleaned, "올해 개인정보 유출 신고가 크게 늘었다.\n정부는 12월부터 긴급 점검에 나선다.");
  const rules = removed.map((r) => r.rule);
  for (const r of ["통신사 머리말", "사진 설명", "기자 서명", "관련 기사·광고", "저작권 고지"]) assert.ok(rules.includes(r), r);
});

test("본문 문장은 건드리지 않는다", () => {
  const t = "개인정보위는 보호 투자가 충분하면 과징금을 감경한다고 밝혔다.";
  assert.equal(cleanSource(t).cleaned, t);
});

test("출처 정보(front matter)를 읽는다", () => {
  const { meta, body } = parseSourceFile("---\nid: 3\npublisher: 예시뉴스\nurl: https://a.b/c?d=1\n---\n본문");
  assert.equal(meta.id, "3"); assert.equal(meta.url, "https://a.b/c?d=1"); assert.equal(body, "본문");
});
