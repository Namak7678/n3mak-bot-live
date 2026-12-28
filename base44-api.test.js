const test = require("node:test");
const assert = require("node:assert/strict");
const { entityList } = require("./base44-api");

test("accepts direct Base44 entity arrays", () => {
  const rows = [{ id: "p1" }];
  assert.equal(entityList(rows), rows);
});

test("accepts common Base44 list envelopes", () => {
  const rows = [{ id: "p1" }];
  for (const payload of [
    { data: rows },
    { entities: rows },
    { results: rows },
    { items: rows },
    { records: rows },
    { data: { entities: rows } },
    { data: { items: rows } },
    { data: { records: rows } },
    { result: { entities: rows } },
  ]) {
    assert.equal(entityList(payload), rows);
  }
});

test("rejects malformed or non-list responses", () => {
  assert.equal(entityList(null), null);
  assert.equal(entityList({ error: "unauthorized" }), null);
  assert.equal(entityList({ data: { message: "no records" } }), null);
});
