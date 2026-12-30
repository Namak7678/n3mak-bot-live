const test = require("node:test");
const assert = require("node:assert/strict");
const { activeChannels } = require("./channel-routing");

test("prefers active channels stored in Neon", () => {
  const result = activeChannels(
    [{ chat_id: "-1001", title: "N3mak Radar24", active: true }],
    [{ chat_id: "-1002", title: "old local", active: true }],
  );
  assert.deepEqual(result, [{ chat_id: "-1001", title: "N3mak Radar24" }]);
});

test("falls back to the local channel cache when Neon has no rows", () => {
  const result = activeChannels([], [{ chat_id: "@n3makradar24", title: "N3mak Radar24", active: true }]);
  assert.deepEqual(result, [{ chat_id: "@n3makradar24", title: "N3mak Radar24" }]);
});

test("uses a configured single channel when both stores are empty", () => {
  const result = activeChannels([], [], "@n3makradar24");
  assert.deepEqual(result, [{ chat_id: "@n3makradar24", title: "N3mak Radar24" }]);
});

test("filters inactive, invalid and duplicate channel records", () => {
  const result = activeChannels([
    { chat_id: "@n3makradar24", title: "Radar", active: true },
    { chat_id: "@n3makradar24", title: "Duplicate", active: true },
    { chat_id: "-1003", title: "Disabled", active: false },
    { title: "Missing ID", active: true },
  ], []);
  assert.deepEqual(result, [{ chat_id: "@n3makradar24", title: "Radar" }]);
});
