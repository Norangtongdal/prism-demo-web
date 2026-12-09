// Anthropic Claude API 호출 (의존성 없음, Node 18+의 fetch 사용)
const API = "https://api.anthropic.com/v1/messages";
export const MODELS = {
  review: process.env.PRISM_REVIEW_MODEL || "claude-sonnet-5-5",
  write: process.env.PRISM_WRITE_MODEL || "claude-sonnet-5-5",
  check: process.env.PRISM_CHECK_MODEL || "claude-sonnet-5-5",
};

// Pull the first complete JSON object out of a reply. Braces inside strings and escaped quotes are ignored.
function extractObject(text) {
  const start = text.indexOf("{");
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
    } else if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return text.slice(start, i + 1);
  }
  return null;
}

export function extractJSON(text) {
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  if (fence) {
    const inner = extractObject(fence[1]);
    if (inner != null) return inner;
  }
  return extractObject(text);
}

export async function askJSON({ model, system, user, maxTokens = 4000 }) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY 환경 변수가 필요해요.");
  let lastErr;
  for (let attempt = 0; attempt < (Number(process.env.PRISM_ATTEMPTS) || 3); attempt++) {
    try {
      const r = await fetch(API, {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(`${model} ${r.status} ${d.error?.message || ""}`);
      const text = (d.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
      if (d.stop_reason === "max_tokens" && process.env.PRISM_DEBUG) (await import("node:fs")).writeFileSync(process.env.PRISM_DEBUG, text);
      if (d.stop_reason === "max_tokens") throw new Error(`${model}: 답이 max_tokens(${maxTokens})에서 잘렸어요`);
      const raw = extractJSON(text);
      if (raw == null) throw new Error(`${model}: 응답에서 JSON을 찾지 못했어요`);
      const json = JSON.parse(raw);
      return { json, model, usage: d.usage };
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}
