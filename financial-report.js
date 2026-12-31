const { getSalesSummary } = require("./sales-ledger");

async function getFinancialSummary(query) {
  if (typeof query !== "function") throw new Error("A database query function is required");

  const invoicesResult = await query(`
    SELECT currency, status, COUNT(*)::int AS transactions,
      COALESCE(SUM(amount), 0)::numeric(18,2) AS volume
    FROM invoices
    GROUP BY currency, status
    ORDER BY currency, status
  `);

  const sales = await getSalesSummary(query);

  const reconciliationResult = await query(`
    SELECT
      COUNT(*) FILTER (WHERE i.status = 'paid')::int AS paid_invoices,
      COUNT(*) FILTER (WHERE i.status = 'paid' AND i.tx_hash IS NOT NULL)::int AS paid_with_tx_hash,
      COUNT(*) FILTER (WHERE i.status = 'paid' AND i.currency = 'USDC' AND i.tx_hash IS NULL)::int AS paid_usdc_missing_tx,
      COUNT(*) FILTER (WHERE i.status = 'paid' AND i.currency = 'USDC'
        AND i.tx_hash IS NOT NULL AND s.payment_ref IS NULL)::int AS paid_usdc_missing_ledger,
      COUNT(*) FILTER (WHERE i.status = 'paid' AND i.currency = 'USDC'
        AND i.tx_hash IS NOT NULL AND s.payment_ref IS NOT NULL)::int AS paid_usdc_reconciled
    FROM invoices i
    LEFT JOIN n3mak_sales s ON s.payment_ref = i.tx_hash
  `);

  const exceptionsResult = await query(`
    SELECT
      (SELECT COUNT(*)::int FROM (
        SELECT lower(tx_hash) FROM invoices
        WHERE tx_hash IS NOT NULL GROUP BY lower(tx_hash) HAVING COUNT(*) > 1
      ) duplicates) AS duplicate_invoice_tx_groups,
      (SELECT COUNT(*)::int FROM n3mak_sales s
        WHERE s.currency = 'USDC'
        AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.tx_hash = s.payment_ref)
      ) AS unlinked_usdc_sales
  `);

  return {
    invoices: invoicesResult.rows || [],
    sales,
    reconciliation: reconciliationResult.rows?.[0] || {},
    exceptions: exceptionsResult.rows?.[0] || {},
  };
}

module.exports = { getFinancialSummary };
