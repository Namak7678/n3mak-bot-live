const BASE_RETRY_MS = 60 * 1000;
const MAX_RETRY_MS = 15 * 60 * 1000;

function nextRetryDelay(attempt) {
  const n = Number.isFinite(attempt) ? Math.max(1, Math.floor(attempt)) : 1;
  return Math.min(BASE_RETRY_MS * (2 ** (n - 1)), MAX_RETRY_MS);
}

module.exports = { nextRetryDelay, BASE_RETRY_MS, MAX_RETRY_MS };
