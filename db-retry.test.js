const test = require("node:test");
const assert = require("node:assert/strict");
const { getDatabaseUrl, nextRetryDelay, BASE_RETRY_MS, MAX_RETRY_MS } = require("./db-retry");

test("starts database retries at one minute", () => {
  assert.equal(nextRetryDelay(1), BASE_RETRY_MS);
});

test("uses exponential backoff for repeated failures", () => {
  assert.equal(nextRetryDelay(2), 2 * BASE_RETRY_MS);
  assert.equal(nextRetryDelay(3), 4 * BASE_RETRY_MS);
  assert.equal(nextRetryDelay(4), 8 * BASE_RETRY_MS);
});

test("caps retry delay at fifteen minutes", () => {
  assert.equal(nextRetryDelay(5), MAX_RETRY_MS);
  assert.equal(nextRetryDelay(100), MAX_RETRY_MS);
});

test("normalizes invalid or non-positive retry attempts", () => {
  assert.equal(nextRetryDelay(0), BASE_RETRY_MS);
  assert.equal(nextRetryDelay(-2), BASE_RETRY_MS);
  assert.equal(nextRetryDelay(Number.NaN), BASE_RETRY_MS);
});

test("prefers the dedicated N3mak database URL and keeps DATABASE_URL as fallback", () => {
  assert.equal(
    getDatabaseUrl({ N3MAK_DATABASE_URL: "postgres://new", DATABASE_URL: "postgres://old" }),
    "postgres://new",
  );
  assert.equal(getDatabaseUrl({ DATABASE_URL: "postgres://old" }), "postgres://old");
  assert.equal(getDatabaseUrl({ N3MAK_DATABASE_URL: "  ", DATABASE_URL: "postgres://old" }), "postgres://old");
  assert.equal(getDatabaseUrl({}), "");
});
