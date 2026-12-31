const test = require("node:test");
const assert = require("node:assert/strict");
const { getFinancialSummary } = require("./financial-report");

test("keeps invoice and sales totals separated by currency", async () => {
  const calls = [];
  const query = async (sql) => {
    calls.push(sql);
    if (sql.includes("FROM invoices") && sql.includes("GROUP BY currency, status")) {
      return { rows: [
        { currency: "USDC", status: "paid", transactions: 2, volume: "125.50" },
        { currency: "XTR", status: "paid", transactions: 3, volume: "900.00" },
      ] };
    }
    if (sql.includes("SELECT currency, COUNT(*)")) {
      return { rows: [
        { currency: "USDC", transactions: 2, volume: "125.50" },
        { currency: "XTR", transactions: 3, volume: "900.00" },
      ] };
    }
    if (sql.includes("paid_usdc_missing_ledger")) {
      return { rows: [{ paid_invoices: 5, paid_with_tx_hash: 2, paid_usdc_missing_tx: 0, paid_usdc_missing_ledger: 1, paid_usdc_reconciled: 1 }] };
    }
    if (sql.includes("duplicate_invoice_tx_groups")) {
      return { rows: [{ duplicate_invoice_tx_groups: 0, unlinked_usdc_sales: 0 }] };
    }
    return { rows: [], rowCount: 0 };
  };

  const result = await getFinancialSummary(query);
  assert.deepEqual(result.invoices.map((row) => [row.currency, row.volume]), [
    ["USDC", "125.50"], ["XTR", "900.00"],
  ]);
  assert.deepEqual(result.sales.map((row) => [row.currency, row.volume]), [
    ["USDC", "125.50"], ["XTR", "900.00"],
  ]);
  assert.equal(result.reconciliation.paid_usdc_missing_ledger, 1);
  assert.equal(result.exceptions.duplicate_invoice_tx_groups, 0);
});

test("fails closed when the invoice accounting query fails", async () => {
  await assert.rejects(
    () => getFinancialSummary(async () => { throw new Error("database unavailable"); }),
    /database unavailable/,
  );
});
