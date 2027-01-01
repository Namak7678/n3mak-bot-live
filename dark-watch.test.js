const test = require("node:test");
const assert = require("node:assert/strict");
const { sendDarkWatch } = require("./dark-watch");

test("sends the dark-watch summary through the supplied Telegram sender", async () => {
  const sent = [];
  const signals = [{ title: "example.com", detail: "source: telegram @vxunderground" }];
  const watches = [{ channel: "vxunderground", posts: 4 }];
  await sendDarkWatch(123, signals, watches, async (payload) => sent.push(payload));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].chat_id, 123);
  assert.match(sent[0].text, /example\.com/);
  assert.match(sent[0].text, /vxunderground \(4\)/);
});

test("handles an empty dark-watch feed without throwing", async () => {
  const sent = [];
  await sendDarkWatch(456, [], [], async (payload) => sent.push(payload));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].chat_id, 456);
  assert.match(sent[0].text, /لا إشارات بعد/);
});
