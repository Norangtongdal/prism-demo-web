// STEP 4 · 유사도 필터 (규칙 기반, AI 없음)
// 새로 쓴 글이 원문을 옮겨 적은 것처럼 보이면 발행하지 않아요.
//  - 원문과 띄어쓰기를 무시하고 30자 이상 똑같이 이어지는 부분이 있으면 → 탈락
//  - 5어절 연속 묶음(5-gram) 중 원문에도 있는 비율이 65%를 넘으면 → 탈락
// 숫자·고유명사처럼 짧게 겹치는 것은 괜찮고, 문장을 통째로 옮긴 것만 잡아요.

export const LIMITS = { sameChars: 30, ngram: 5, overlap: 0.65 };

const squash = (s) => String(s).replace(/[\s"'“”‘’「」『』()[\]{}<>.,·…!?~:;\-–—]/g, "");
const words = (s) => String(s).replace(/[“”"'‘’「」『』()[\]]/g, " ").split(/\s+/).map((w) => w.replace(/[.,!?…:;]+$/g, "")).filter(Boolean);

// 두 글에서 가장 길게 똑같이 이어지는 부분 (띄어쓰기·문장부호 무시)
export function longestCommon(a, b) {
  const A = squash(a), B = squash(b);
  if (!A || !B) return { length: 0, text: "" };
  let best = 0, end = 0;
  let prev = new Uint16Array(B.length + 1);
  for (let i = 1; i <= A.length; i++) {
    const cur = new Uint16Array(B.length + 1);
    for (let j = 1; j <= B.length; j++) {
      if (A[i - 1] === B[j - 1]) {
        cur[j] = prev[j - 1] + 1;
        if (cur[j] > best) { best = cur[j]; end = i; }
      }
    }
    prev = cur;
  }
  return { length: best, text: A.slice(end - best, end) };
}

export function ngrams(text, n = LIMITS.ngram) {
  const w = words(text);
  const out = [];
  for (let i = 0; i + n <= w.length; i++) out.push(w.slice(i, i + n).join(" "));
  return out;
}

// 출력 글(output)의 5어절 묶음 중 원문(source)에도 있는 비율
export function ngramOverlap(output, source, n = LIMITS.ngram) {
  const out = ngrams(output, n);
  if (!out.length) return 0;
  const src = new Set(ngrams(source, n));
  return out.filter((g) => src.has(g)).length / out.length;
}

// sentences: [{ where, text }], sources: [{ id, text }]
export function checkSimilarity(sentences, sources, limits = LIMITS) {
  const whole = sentences.map((s) => s.text).join(" ");
  const flagged = [];
  for (const s of sentences) {
    for (const src of sources) {
      const lc = longestCommon(s.text, src.text);
      if (lc.length >= limits.sameChars) flagged.push({ where: s.where, text: s.text, source: src.id, reason: `원문과 ${lc.length}자가 똑같이 이어져요`, same: lc.text });
    }
  }
  const docOverlap = sources.map((src) => ({ source: src.id, overlap: +ngramOverlap(whole, src.text, limits.ngram).toFixed(3) }));
  const worst = docOverlap.reduce((m, x) => (x.overlap > m.overlap ? x : m), { source: null, overlap: 0 });
  const pass = !flagged.length && worst.overlap <= limits.overlap;
  return { pass, limits, flagged, docOverlap, worst };
}
