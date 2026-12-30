async function loadOptionalOrders(fetchOrders) {
  try {
    const response = await fetchOrders();
    if (Array.isArray(response)) return response;
    if (response && Array.isArray(response.data)) return response.data;
  } catch (error) {
    return [];
  }
  return [];
}

async function createLocalPaymentInvoice({
  chatId,
  product,
  baseAmount,
  address,
  rpcUrl,
  getUniqueAmount,
  getLatestBlockNumber,
  store,
  releaseUniqueAmount = () => {},
}) {
  let amount;
  try {
    amount = await getUniqueAmount(baseAmount);
    if (amount === null || amount === undefined) return null;
    const latestBlock = await getLatestBlockNumber(rpcUrl);
    if (!latestBlock) return null;
    const createdBlock = (BigInt(latestBlock) + 1n).toString();
    const invoice = await store.createInvoice(chatId, product, amount, 0, address, createdBlock);
    if (!invoice || !invoice.code) return null;
    return {
      orderId: invoice.code,
      invoiceCode: invoice.code,
      amount: Number(invoice.amount ?? amount),
    };
  } catch (error) {
    return null;
  } finally {
    if (amount !== null && amount !== undefined) releaseUniqueAmount(amount);
  }
}

module.exports = { loadOptionalOrders, createLocalPaymentInvoice };
