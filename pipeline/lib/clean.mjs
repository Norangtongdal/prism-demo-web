// STEP 1 · 원문 정리 (규칙 기반, AI 없음)
// 기자명·이메일·저작권 고지·사진 설명·관련기사 링크처럼 "원문 고유 표기"를 지워요.
// 무엇을 지웠는지는 removed 에 남겨서 사람이 확인할 수 있게 해요.

const LINE_RULES = [
  ["저작권 고지", /(copyright|ⓒ|©|저작권자|무단\s*전재|재배포\s*금지|AI\s*학습\s*(및\s*활용\s*)?금지|All rights reserved)/i],
  ["기자 서명", /^[\s[(（]*[가-힣]{2,4}\s*(기자|특파원|객원기자|선임기자)\s*([\w.+-]+@[\w.-]+)?[\s\])）]*$/],
  ["이메일", /^[\s<(]*[\w.+-]+@[\w-]+\.[\w.-]+[\s>)]*$/],
  ["사진 설명", /^\s*(▲|△|\[사진|\(사진|사진\s*=|<사진|\[그래픽|\(그래픽|\[이미지)/],
  ["관련 기사·광고", /^\s*(▶|☞|※\s*관련|관련\s*기사|기사\s*제보|제보는|구독|좋아요|많이 본 뉴스|\[광고\])/],
];
const INLINE_RULES = [
  ["통신사 머리말", /^\s*\([가-힣]{2,4}=[가-힣A-Za-z]+\)\s*[가-힣]{2,4}\s*(기자|특파원)\s*=\s*/],
  ["매체 머리말", /^\s*\[[가-힣A-Za-z\s]+=\s*[가-힣]{2,4}\s*(기자|특파원)\]\s*/],
  ["문장 끝 기자 서명", /\s*\/?\s*[가-힣]{2,4}\s*기자\s*[\w.+-]+@[\w.-]+\s*$/],
  ["이메일", /\s*[\w.+-]+@[\w-]+\.[\w.-]+/g],
];

export function cleanSource(text) {
  const removed = [];
  const out = [];
  for (const raw of String(text).replace(/\r\n/g, "\n").split("\n")) {
    let line = raw;
    const hit = LINE_RULES.find(([, re]) => re.test(line));
    if (hit) { if (line.trim()) removed.push({ rule: hit[0], text: line.trim() }); continue; }
    for (const [name, re] of INLINE_RULES) {
      const m = line.match(re);
      if (m) { removed.push({ rule: name, text: m[0].trim() }); line = line.replace(re, ""); }
    }
    out.push(line.replace(/[ \t]+/g, " ").trimEnd());
  }
  const cleaned = out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { cleaned, removed };
}

// 입력 파일: 맨 위 --- 사이에 출처 정보(front matter), 아래는 본문
export function parseSourceFile(text) {
  const m = String(text).match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: String(text) };
  const meta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: m[2] };
}
