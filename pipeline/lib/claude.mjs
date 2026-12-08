// Anthropic Claude API 호출 (의존성 없음, Node 18+의 fetch 사용)
const API = "https://api.anthropic.com/v1/messages";
export const MODELS = {
  review: process.env.PRISM_REVIEW_MODEL || "claude-sonnet-5-5",
  write: process.env.PRISM_WRITE_MODEL || "claude-sonnet-5-5",
  check: process.env.PRISM_CHECK_MODEL || "claude-sonnet-5-5",
};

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
      const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
      return { json, model, usage: d.usage };
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}
