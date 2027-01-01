const test = require("node:test");
const assert = require("node:assert/strict");
const { validateStarsPreCheckout } = require("./stars-checkout");

const plans = {
  pack: { stars: 450 },
  basic: { stars: 300 },
};

test("accepts only a known Stars plan with the exact XTR amount", () => {
  assert.deepEqual(validateStarsPreCheckout({
    invoice_payload: "plan_pack",
    currency: "XTR",
    total_amount: 450,
  }, plans), { ok: true });
});

test("rejects unknown payloads, wrong currency, and mismatched amounts", () => {
  assert.equal(validateStarsPreCheckout({ invoice_payload: "plan_missing", currency: "XTR", total_amount: 450 }, plans).ok, false);
  assert.equal(validateStarsPreCheckout({ invoice_payload: "plan_pack", currency: "USD", total_amount: 450 }, plans).ok, false);
  assert.equal(validateStarsPreCheckout({ invoice_payload: "plan_pack", currency: "XTR", total_amount: 449 }, plans).ok, false);
});

test("rejects malformed or missing pre-checkout data", () => {
  assert.equal(validateStarsPreCheckout(null, plans).ok, false);
  assert.equal(validateStarsPreCheckout({ invoice_payload: "pack", currency: "XTR", total_amount: 450 }, plans).ok, false);
});
