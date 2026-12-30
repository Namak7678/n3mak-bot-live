"use strict";

function createWebhookSupervisor(ensure, options = {}) {
  if (typeof ensure !== "function") throw new TypeError("ensure must be a function");
  const baseDelayMs = Math.max(1, Number(options.baseDelayMs) || 30000);
  const maxDelayMs = Math.max(baseDelayMs, Number(options.maxDelayMs) || 300000);
  const schedule = options.setTimeoutFn || setTimeout;
  const cancel = options.clearTimeoutFn || clearTimeout;
  const onError = typeof options.onError === "function" ? options.onError : () => {};
  let retryDelayMs = baseDelayMs;
  let retryTimer = null;
  let running = false;
  let stopped = false;

  async function check() {
    if (stopped || running) return false;
    running = true;
    try {
      await ensure();
      retryDelayMs = baseDelayMs;
      if (retryTimer) cancel(retryTimer);
      retryTimer = null;
      return true;
    } catch (error) {
      onError(error);
      if (!stopped && !retryTimer) {
        const delay = retryDelayMs;
        retryDelayMs = Math.min(retryDelayMs * 2, maxDelayMs);
        retryTimer = schedule(() => {
          retryTimer = null;
          void check();
        }, delay);
        if (retryTimer && typeof retryTimer.unref === "function") retryTimer.unref();
      }
      return false;
    } finally {
      running = false;
    }
  }

  function stop() {
    stopped = true;
    if (retryTimer) cancel(retryTimer);
    retryTimer = null;
  }

  return { check, stop };
}

module.exports = { createWebhookSupervisor };
