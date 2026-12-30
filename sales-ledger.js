const CREATE_SALES_TABLE = `CREATE TABLE IF NOT EXISTS n3mak_sales (
  payment_ref TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL,
  product TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  currency TEXT NOT NULL,
  created TIMESTAMPTZ DEFAULT NOW()
)`;

async function ensureSalesTable(query) {
  await query(CREATE_SALES_TABLE);
}

async function recordSale(query, sale) {
  if (!sale || !sale.paymentRef) return false;
  try {
    await ensureSalesTable(query);
    const result = await query(
      `INSERT INTO n3mak_sales (payment_ref, chat_id, product, amount, currency)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT (payment_ref) DO NOTHING`,
      [String(sale.paymentRef), String(sale.chatId), String(sale.product), sale.amount, String(sale.currency)],
    );
    return result.rowCount === 1;
  } catch (error) {
    return false;
  }
}

async function getSalesSummary(query) {
  try {
    await ensureSalesTable(query);
    const result = await query(`
      SELECT currency, COUNT(*)::int AS transactions,
        COALESCE(SUM(amount),0)::numeric(18,2) AS volume
      FROM n3mak_sales GROUP BY currency ORDER BY currency
    `);
    return result.rows || [];
  } catch (error) {
    return [];
  }
}

module.exports = { recordSale, getSalesSummary };
