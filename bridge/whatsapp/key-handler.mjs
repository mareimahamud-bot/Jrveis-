import { readFileSync, writeFileSync, renameSync, chmodSync } from "node:fs";
// /key <provider> <key> — private chat + owner allowlist only. Saves to .env (0600), masked confirm, never logs the key.
const PROVIDERS = { gemini: "GEMINI_API_KEY", openai: "OPENAI_API_KEY", anthropic: "ANTHROPIC_API_KEY", claude: "ANTHROPIC_API_KEY" };
export function handleKeyCommand({ text, from, isGroup, envPath, allowlist }) {
  if (isGroup) return { ok: false, reply: "Private chat only." };
  if (!allowlist.includes(from)) return { ok: false, reply: "Not authorized." };
  const m = /^\/key\s+(\w+)\s+(\S+)$/.exec(text.trim());
  if (!m || !PROVIDERS[m[1].toLowerCase()]) return { ok: false, reply: "Usage: /key <gemini|openai|anthropic> <key>" };
  const name = PROVIDERS[m[1].toLowerCase()], value = m[2];
  let env = ""; try { env = readFileSync(envPath, "utf8"); } catch {}
  env = env.split("\n").filter(l => !l.startsWith(name + "=")).join("\n").replace(/\n*$/, "\n") + `${name}=${value}\n`;
  const tmp = envPath + ".tmp"; writeFileSync(tmp, env, { mode: 0o600 }); renameSync(tmp, envPath); chmodSync(envPath, 0o600);
  return { ok: true, reply: `Saved ${m[1].toLowerCase()} key ${value.slice(0,3)}***${value.slice(-2)}. Delete your message now, then restart: docker compose up -d api worker` };
}
