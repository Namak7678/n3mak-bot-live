const test = require("node:test");
const assert = require("node:assert/strict");
const { getExposureIndex, SNAPSHOT_URL } = require("./exposure-index");

const now = Date.parse("2026-11-30T12:00:00.000Z");
const snapshot = {
  updated: "2026-11-30T10:00:00.000Z",
  countries: [
    { country: "US", victims: 30, index: 100, level: "critical" },
    { country: "NL", victims: 5, index: 17, level: "watch" },
    { country: "bad", victims: 999, index: 100, level: "critical" },
  ],
};

test("uses database rows when available", async () => {
  const result = await getExposureIndex([{ country: "DE", victims: 7, index: 100, level: "critical" }], {
    now, fetchImpl: async () => { throw new Error("must not fetch"); },
  });
  assert.equal(result.source, "database");
  assert.equal(result.countries[0].country, "DE");
  assert.equal(result.stale, false);
});

test("falls back to the published snapshot when database rows are empty", async () => {
  let requested;
  const result = await getExposureIndex([], {
    now,
    fetchImpl: async (url) => {
      requested = url;
      return { ok: true, json: async () => snapshot };
    },
  });
  assert.equal(requested, SNAPSHOT_URL);
  assert.equal(result.source, "github-snapshot-fallback");
  assert.equal(result.countries.length, 2);
  assert.equal(result.countries[0].country, "US");
  assert.equal(result.updated, snapshot.updated);
  assert.equal(result.stale, false);
});

test("marks old snapshots stale without discarding usable data", async () => {
  const result = await getExposureIndex([], {
    now,
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ ...snapshot, updated: "2026-11-27T00:00:00.000Z" }),
    }),
  });
  assert.equal(result.stale, true);
  assert.equal(result.countries.length, 2);
});

test("rejects malformed or empty snapshots", async () => {
  const result = await getExposureIndex([], {
    now,
    fetchImpl: async () => ({ ok: true, json: async () => ({ updated: "2026-11-30T10:00:00Z", countries: [] }) }),
  });
  assert.deepEqual(result.countries, []);
  assert.equal(result.source, "unavailable");
});

test("fails closed when the snapshot cannot be fetched", async () => {
  const result = await getExposureIndex([], {
    now,
    fetchImpl: async () => ({ ok: false, status: 503 }),
  });
  assert.deepEqual(result.countries, []);
  assert.equal(result.stale, true);
});
