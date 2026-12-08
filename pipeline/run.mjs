#!/usr/bin/env node
// PRISM 뉴스 가공 파이프라인 (리뷰 페이퍼 방식 4단계 + 중립성 점검)
//
//   node pipeline/run.mjs <입력 폴더> --out <결과 폴더> [--category "과학 · 기술"] [--dry]
//
// 입력 폴더: 출처 하나당 파일 하나 (.md / .txt). 맨 위 --- 사이에 출처 정보를 적어요.
//   ---
//   id: 1
//   type: 보도자료
//   publisher: 개인정보보호위원회
//   title: 개인정보위, 유출 긴급대응 및 점검지원 체계 가동
//   date: 2026.11.27
//   url: https://...
//   license: 공공저작물 (출처 표시)
//   ---
//   본문 ...
//
// 크롤러는 없어요. 출처는 팀이 직접 고르고, 이용 조건(공공누리·제휴·허락)을 확인한 것만 넣어요.
// --dry: AI 없이 STEP 1(원문 정리)과 STEP 4(유사도 필터)만 돌려요. 이때는 결과 폴더의 3-briefing.json을 검사해요.

import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { cleanSource, parseSourceFile } from "./lib/clean.mjs";
import { checkSimilarity, LIMITS } from "./lib/similarity.mjs";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const inputDir = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--out" && args[args.indexOf(a) - 1] !== "--category");
const outDir = resolve(opt("--out", "pipeline-out"));
const category = opt("--category", "");
const dry = args.includes("--dry");
if (!inputDir) { console.error("사용법: node pipeline/run.mjs <입력 폴더> --out <결과 폴더>"); process.exit(1); }

const save = (name, data) => writeFileSync(join(outDir, name), typeof data === "string" ? data : JSON.stringify(data, null, 2) + "\n");
const log = (...m) => console.log("·", ...m);
mkdirSync(join(outDir, "1-clean"), { recursive: true });

// ── STEP 1 · 원문 정리 ─────────────────────────────────────
const files = readdirSync(inputDir).filter((f) => /\.(md|txt)$/.test(f)).sort();
const sources = files.map((f, i) => {
  const { meta, body } = parseSourceFile(readFileSync(join(inputDir, f), "utf8"));
  const { cleaned, removed } = cleanSource(body);
  const id = Number(meta.id) || i + 1;
  save(`1-clean/${String(id).padStart(2, "0")}.md`, `<!-- ${meta.publisher} 「${meta.title}」 · 지운 표기 ${removed.length}개 -->\n${cleaned}\n`);
  return { id, meta, cleaned, removed, file: f };
});
const removedAll = sources.flatMap((s) => s.removed.map((r) => ({ source: s.id, ...r })));
save("1-clean/removed.json", removedAll);
log(`STEP 1 원문 정리: 출처 ${sources.length}개, 지운 표기 ${removedAll.length}개`);

const sim = (briefing) => checkSimilarity(briefingSentences(briefing), sources.map((s) => ({ id: s.id, text: s.cleaned })));
let briefingSentences;

if (dry) {
  ({ briefingSentences } = await import("./lib/write.mjs"));
  const p = join(outDir, "3-briefing.json");
  if (!existsSync(p)) { log("STEP 4는 3-briefing.json이 있어야 돌릴 수 있어요."); process.exit(0); }
  const r = sim(JSON.parse(readFileSync(p, "utf8")));
  save("4-similarity.json", r);
  log(`STEP 4 유사도 필터: ${r.pass ? "통과" : "탈락"} (5어절 중복 최대 ${(r.worst.overlap * 100).toFixed(1)}%, 30자 이상 같은 부분 ${r.flagged.length}곳)`);
  process.exit(r.pass ? 0 : 2);
}

const { buildReview, reviewToMarkdown } = await import("./lib/review.mjs");
const w = await import("./lib/write.mjs");
briefingSentences = w.briefingSentences;
const { ruleCheck, aiCheck } = await import("./lib/neutrality.mjs");

// ── STEP 2 · 리뷰 페이퍼 ───────────────────────────────────
const rv = await buildReview(sources);
save("2-review.json", rv.review);
save("2-review.md", reviewToMarkdown(rv.review, sources));
log(`STEP 2 리뷰 페이퍼: ${rv.model}, 출처 번호 문제 ${rv.citationProblems.length}곳`);

// ── STEP 3 · 새 기사 작성 → STEP 4 · 유사도 필터 → 중립성 점검 (고칠 게 있으면 한 번 다시 씀) ──
const rounds = [];
const MAX_ROUNDS = 3;
let briefing, simResult, rules, ai, best = null;
const score = (r) => (r.simResult.pass ? 1000 : 0) + (r.ai.score || 0) * 10 - r.rules.warnings.length - (r.ai.issues || []).length;
for (let round = 1; round <= MAX_ROUNDS; round++) {
  const fix = round === 1 ? null : [
    ...simResult.flagged.map((f) => ({ where: f.where, text: f.text, reason: f.reason })),
    ...rules.warnings.filter((x) => x.kind !== "입장이 하나뿐").map((x) => ({ where: x.where, text: x.text, reason: x.kind + (x.word ? ` '${x.word}'` : "") })),
    ...(ai.issues || []).map((x) => ({ where: x.where, text: x.text, reason: `${x.kind}: ${x.why}` })),
  ];
  const wr = await w.writeBriefing(rv.review, { fix });
  briefing = wr.briefing;
  if (category) briefing.category = category;
  simResult = sim(briefing);
  const sentences = briefingSentences(briefing);
  rules = ruleCheck(briefing, sentences);
  ai = await aiCheck(briefing, rv.review);
  save(`round${round}-briefing.json`, { briefing, similarity: simResult, rules, ai });
  rounds.push({ round, writeModel: wr.model, similarityPass: simResult.pass, worstOverlap: simResult.worst, flagged: simResult.flagged.length, ruleWarnings: rules.warnings.length, aiScore: ai.score, aiIssues: (ai.issues || []).length });
  log(`STEP 3 새 기사 작성 (${round}차): ${wr.model}`);
  log(`STEP 4 유사도 필터 (${round}차): ${simResult.pass ? "통과" : "탈락"} · 5어절 중복 최대 ${(simResult.worst.overlap * 100).toFixed(1)}% · 30자 이상 같은 부분 ${simResult.flagged.length}곳`);
  log(`중립성 점검 (${round}차): 규칙 경고 ${rules.warnings.length}개 · AI 점수 ${ai.score}/5 · AI 지적 ${(ai.issues || []).length}개`);
  const cur = { round, briefing, simResult, rules, ai };
  if (!best || score(cur) > score(best)) best = cur;
  // 유사도 통과 + 규칙 경고 없음 + AI 중립 점수 4 이상이면 멈춤
  if (simResult.pass && rules.warnings.length === 0 && ai.score >= 4) break;
}
({ briefing, simResult, rules, ai } = best);
log(`최종: ${best.round}차 결과를 씀`);
const published = simResult.pass;
save("3-briefing.json", briefing);
save("4-similarity.json", simResult);
save("5-neutrality.json", { rules, ai });
save("rounds.json", rounds);

// 사람이 읽는 결과
const b = briefing;
const cite = (c) => (c || []).map((n) => `[${n}]`).join("");
save("briefing.md", [
  `# ${b.title}`, "", `> ${b.preview}`, "", `**오늘의 질문** ${String(b.question).replace(/\n/g, " ")}`, "", "## 30초 상황 정리",
  ...(b.summary || []).flatMap((s) => [`**${s.title}** ${cite(s.cites)}`, s.body, ""]),
  "## 누구에게 어떤 영향이 있을까요?", "| 누구 | 달라질 수 있는 점 | 걱정될 수 있는 점 | 아직 모르는 점 |", "| --- | --- | --- | --- |",
  ...(b.impact?.chips || []).map((c) => `| ${c.label} | ${c.change} | ${c.worry} | ${c.unknown} |`), "",
  `**${b.note?.title}** ${b.note?.body} ${cite(b.note?.cites)}`, "",
  "## 출처", ...sources.map((s) => `${s.id}. ${s.meta.publisher}, 「${s.meta.title}」, ${s.meta.date}`),
].join("\n") + "\n");
save("report.md", [
  `# 파이프라인 실행 결과`, "", `- 결과: **${published ? "발행 가능" : "발행 안 함 (유사도 필터 탈락)"}**`,
  `- 출처 ${sources.length}개 · 원문 정리에서 지운 표기 ${removedAll.length}개`,
  `- 리뷰 페이퍼: ${rv.model} · 출처 번호 문제 ${rv.citationProblems.length}곳`,
  `- 유사도 기준: 30자 이상 같은 부분 0곳, 5어절 중복 ${LIMITS.overlap * 100}% 이하`,
  `- 최종으로 쓴 결과: ${best.round}차 (유사도 통과 → 중립 점수 높은 순으로 고름)`, "",
  "| 차수 | 유사도 | 5어절 중복 최대 | 30자 이상 같음 | 규칙 경고 | AI 중립 점수 | AI 지적 |", "| --- | --- | --- | --- | --- | --- | --- |",
  ...rounds.map((r) => `| ${r.round} | ${r.similarityPass ? "통과" : "탈락"} | ${(r.worstOverlap.overlap * 100).toFixed(1)}% (출처 ${r.worstOverlap.source}) | ${r.flagged} | ${r.ruleWarnings} | ${r.aiScore}/5 | ${r.aiIssues} |`), "",
  "## 마지막 차수 중립성 지적", ...(rules.warnings.length ? rules.warnings.map((x) => `- [규칙] ${x.kind}${x.word ? ` '${x.word}'` : ""} — ${x.where}: ${x.text}`) : ["- [규칙] 없음"]),
  ...((ai.issues || []).length ? ai.issues.map((x) => `- [AI] ${x.kind} — ${x.where}: ${x.text} (${x.why})`) : ["- [AI] 없음"]),
  ai.summary ? `\nAI 한 줄 평: ${ai.summary}` : "",
].join("\n") + "\n");
log(published ? "발행 가능 → briefing.md, 3-briefing.json" : "발행 안 함 (유사도 필터 탈락)");
