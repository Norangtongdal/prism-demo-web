import { test } from "node:test";
import assert from "node:assert/strict";
import { extractJSON } from "../lib/claude.mjs";

test("앞뒤에 설명이 붙은 답에서 첫 JSON 객체만 꺼낸다", () => {
  const text = 'Here: {"a":1}\nNote: wrap with { } if needed';
  assert.equal(extractJSON(text), '{"a":1}');
});

test("문자열 안의 중괄호와 이스케이프된 따옴표는 세지 않는다", () => {
  const text = '{"a":"}{","b":"say \\"hi\\"","c":[{"d":1}]}';
  assert.deepEqual(JSON.parse(extractJSON(text)), { a: "}{", b: 'say "hi"', c: [{ d: 1 }] });
});

test("코드 펜스가 있으면 펜스 안 객체를 먼저 쓴다", () => {
  const text = '설명\n```json\n{"a":1}\n```\n꼬리 {"b":2}';
  assert.equal(extractJSON(text), '{"a":1}');
});

test("완결된 객체가 없으면 null", () => {
  assert.equal(extractJSON("JSON 없이 끝난 답 {"), null);
  assert.equal(extractJSON("텍스트만"), null);
});
