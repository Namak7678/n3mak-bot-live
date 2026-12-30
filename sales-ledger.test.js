const test = require("node:test");
const assert = require("node:assert/strict");
const { recordSale, getSalesSummary } = require("./sales-ledger");

test("records a paid Telegram Stars transaction in the durable ledger", async () => {
  const calls = [];
  const query = async (sql, params) => {
    calls.push({ sql, params });
    if (sql.includes("INSERT INTO n3mak_sales")) return { rowCount: 1 };
    return { rowCount: 0, rows: [] };
  };
  const saved = await recordSale(query, {
    paymentRef: "telegram-charge-001",
    chatId: 12345,
    product: "pack",
    amount: 450,
    currency: "XTR",
  });
  assert.equal(saved, true);
  assert.match(calls[0].sql, /CREATE TABLE IF NOT EXISTS n3mak_sales/);
  assert.match(calls[1].sql, /ON CONFLICT \(payment_ref\) DO NOTHING/);
  assert.deepEqual(calls[1].params, ["telegram-charge-001", "12345", "pack", 450, "XTR"]);
});

test("does not count the same payment twice", async () => {
  const query = async (sql) => sql.includes("INSERT INTO n3mak_sales")
    ? { rowCount: 0 }
    : { rowCount: 0, rows: [] };
  assert.equal(await recordSale(query, {
    paymentRef: "telegram-charge-001",
    chatId: 12345,
    product: "pack",
    amount: 450,
    currency: "XTR",
  }), false);
});

test("rejects a sale without a payment reference before touching the database", async () => {
  let calls = 0;
  const query = async () => { calls += 1; return { rowCount: 0, rows: [] }; };
  assert.equal(await recordSale(query, {
    paymentRef: "",
    chatId: 12345,
    product: "pack",
    amount: 450,
    currency: "XTR",
  }), false);
  assert.equal(calls, 0);
});

test("returns sales totals grouped by currency", async () => {
  const query = async (sql) => sql.includes("SELECT currency")
    ? { rows: [{ currency: "XTR", transactions: 2, volume: "900.00" }] }
    : { rowCount: 0, rows: [] };
  assert.deepEqual(await getSalesSummary(query), [
    { currency: "XTR", transactions: 2, volume: "900.00" },
  ]);
});
