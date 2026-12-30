const test = require("node:test");
const assert = require("node:assert/strict");
const {
  loadOptionalOrders,
  createLocalPaymentInvoice,
} = require("./payment-orders");

test("accepts either Base44 list response shape", async () => {
  assert.deepEqual(await loadOptionalOrders(async () => [{ id: "a" }]), [{ id: "a" }]);
  assert.deepEqual(await loadOptionalOrders(async () => ({ data: [{ id: "b" }] })), [{ id: "b" }]);
});

test("treats malformed or unavailable Base44 orders as optional", async () => {
  assert.deepEqual(await loadOptionalOrders(async () => ({ error: "quota" })), []);
  assert.deepEqual(await loadOptionalOrders(async () => ({ message: "quota" })), []);
  assert.deepEqual(await loadOptionalOrders(async () => { throw new Error("offline"); }), []);
});

test("creates a local invoice without depending on Base44 order storage", async () => {
  const calls = [];
  const result = await createLocalPaymentInvoice({
    chatId: 42,
    product: "Customer support setup deposit",
    baseAmount: 750,
    address: "0x" + "1".repeat(40),
    rpcUrl: "https://rpc.example",
    getUniqueAmount: async (amount) => amount + 0.37,
    getLatestBlockNumber: async () => "0x2a",
    store: {
      createInvoice: async (...args) => {
        calls.push(args);
        return { code: "NMK123", amount: args[2] };
      },
    },
  });

  assert.deepEqual(result, { orderId: "NMK123", invoiceCode: "NMK123", amount: 750.37 });
  assert.deepEqual(calls, [[42, "Customer support setup deposit", 750.37, 0, "0x" + "1".repeat(40), "43"]]);
});

test("does not claim an invoice when the durable store is unavailable", async () => {
  const result = await createLocalPaymentInvoice({
    chatId: 42,
    product: "Test",
    baseAmount: 20,
    address: "0x" + "1".repeat(40),
    rpcUrl: "https://rpc.example",
    getUniqueAmount: async (amount) => amount + 0.01,
    getLatestBlockNumber: async () => "42",
    store: { createInvoice: async () => null },
  });
  assert.equal(result, null);
});
