function validateStarsPreCheckout(query, plans) {
  if (!query || typeof query !== "object" || !plans || typeof plans !== "object") {
    return { ok: false, reason: "invalid_request" };
  }
  const payload = query.invoice_payload;
  if (typeof payload !== "string" || !/^plan_[a-z0-9_]+$/i.test(payload)) {
    return { ok: false, reason: "invalid_payload" };
  }
  const planKey = payload.slice("plan_".length);
  const plan = plans[planKey];
  if (!plan || !Number.isSafeInteger(plan.stars) || plan.stars <= 0) {
    return { ok: false, reason: "unknown_plan" };
  }
  if (query.currency !== "XTR") return { ok: false, reason: "invalid_currency" };
  if (!Number.isSafeInteger(query.total_amount) || query.total_amount !== plan.stars) {
    return { ok: false, reason: "invalid_amount" };
  }
  return { ok: true };
}

module.exports = { validateStarsPreCheckout };
