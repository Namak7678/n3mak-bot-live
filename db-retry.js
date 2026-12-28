const BASE_RETRY_MS = 60 * 1000;
const MAX_RETRY_MS = 15 * 60 * 1000;

function getDatabaseUrl(env = process.env) {
  const preferred = typeof env.N3MAK_DATABASE_URL === "string" ? env.N3MAK_DATABASE_URL.trim() : "";
  const fallback = typeof env.DATABASE_URL === "string" ? env.DATABASE_URL.trim() : "";
  return preferred || fallback || "";
}

function nextRetryDelay(attempt) {
  const n = Number.isFinite(attempt) ? Math.max(1, Math.floor(attempt)) : 1;
  return Math.min(BASE_RETRY_MS * (2 ** (n - 1)), MAX_RETRY_MS);
}

module.exports = { getDatabaseUrl, nextRetryDelay, BASE_RETRY_MS, MAX_RETRY_MS };
