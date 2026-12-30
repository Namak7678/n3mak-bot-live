"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createWebhookSupervisor } = require("../webhook-supervisor");

function fakeTimers() {
  const pending = [];
  return {
    pending,
    setTimeoutFn(fn, ms) {
      const timer = { fn, ms, unref() {} };
      pending.push(timer);
      return timer;
    },
    clearTimeoutFn(timer) {
      const index = pending.indexOf(timer);
      if (index >= 0) pending.splice(index, 1);
    },
    async fireNext() {
      const timer = pending.shift();
      assert.ok(timer, "expected a scheduled retry");
      timer.fn();
      await new Promise((resolve) => setImmediate(resolve));
    },
  };
}

test("retries with capped exponential backoff and resets after recovery", async () => {
  const timers = fakeTimers();
  let attempts = 0;
  let recovered = false;
  const supervisor = createWebhookSupervisor(async () => {
    attempts += 1;
    if (!recovered) throw new Error("temporary network failure");
  }, { baseDelayMs: 100, maxDelayMs: 250, setTimeoutFn: timers.setTimeoutFn, clearTimeoutFn: timers.clearTimeoutFn });

  assert.equal(await supervisor.check(), false);
  assert.equal(timers.pending[0].ms, 100);
  await timers.fireNext();
  assert.equal(timers.pending[0].ms, 200);
  await timers.fireNext();
  assert.equal(timers.pending[0].ms, 250);

  recovered = true;
  await timers.fireNext();
  assert.equal(attempts, 4);
  assert.equal(timers.pending.length, 0);

  recovered = false;
  assert.equal(await supervisor.check(), false);
  assert.equal(timers.pending[0].ms, 100);
  supervisor.stop();
  assert.equal(timers.pending.length, 0);
});

test("does not run overlapping checks", async () => {
  let release;
  const supervisor = createWebhookSupervisor(() => new Promise((resolve) => { release = resolve; }), {
    setTimeoutFn: () => ({ unref() {} }),
    clearTimeoutFn: () => {},
  });
  const first = supervisor.check();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(await supervisor.check(), false);
  release();
  assert.equal(await first, true);
  supervisor.stop();
});
