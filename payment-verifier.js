const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const TOKEN_DECIMALS = 18;

function asBigInt(value) {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isSafeInteger(value)) return BigInt(value);
  if (typeof value === "string" && /^(0x[0-9a-f]+|[0-9]+)$/i.test(value)) return BigInt(value);
  throw new Error("Invalid block or token amount");
}

function amountToUnits(amount, decimals = TOKEN_DECIMALS) {
  const value = String(amount).trim();
  if (!/^\d+(?:\.\d+)?$/.test(value)) throw new Error("Invalid payment amount");
  const [whole, fraction = ""] = value.split(".");
  if (fraction.length > decimals) throw new Error("Payment amount has too many decimal places");
  const scale = 10n ** BigInt(decimals);
  const fractionalUnits = BigInt((fraction + "0".repeat(decimals)).slice(0, decimals) || "0");
  return BigInt(whole) * scale + fractionalUnits;
}

function getUnambiguousTransferLogs(pendingRows, currentRow, logs) {
  let expectedUnits;
  let currentCreated;
  try {
    expectedUnits = amountToUnits(currentRow.item.amount);
    currentCreated = asBigInt(currentRow.createdBlock);
  } catch {
    return [];
  }
  return (Array.isArray(logs) ? logs : []).filter((log) => {
    if (!log || typeof log.data !== "string" || !/^0x[0-9a-f]+$/i.test(log.data)) return false;
    let block;
    let amount;
    try {
      block = asBigInt(log.blockNumber);
      amount = asBigInt(log.data);
    } catch {
      return false;
    }
    if (block < currentCreated || amount !== expectedUnits) return false;
    const candidates = (Array.isArray(pendingRows) ? pendingRows : []).filter((row) => {
      try {
        return asBigInt(row.createdBlock) <= block && amountToUnits(row.item.amount) === amount;
      } catch {
        return false;
      }
    });
    return candidates.length === 1 && candidates[0] === currentRow;
  });
}

function findMatchingTransfer(logs, expectedAmount, latestBlock, minConfirmations = 15, usedTxHashes = []) {
  const expectedUnits = amountToUnits(expectedAmount);
  const latest = asBigInt(latestBlock);
  const used = new Set(usedTxHashes.map((hash) => String(hash).toLowerCase()));
  for (const log of Array.isArray(logs) ? logs : []) {
    if (!log || log.removed === true || typeof log.transactionHash !== "string" || !/^0x[0-9a-f]{64}$/i.test(log.transactionHash)) continue;
    if (typeof log.data !== "string" || !/^0x[0-9a-f]+$/i.test(log.data)) continue;
    const txHash = log.transactionHash.toLowerCase();
    if (used.has(txHash)) continue;
    let block;
    let amount;
    try {
      block = asBigInt(log.blockNumber);
      amount = asBigInt(log.data);
    } catch {
      continue;
    }
    if (block > latest || amount !== expectedUnits) continue;
    const confirmations = latest - block + 1n;
    if (confirmations < BigInt(minConfirmations)) continue;
    return { txHash, blockNumber: block.toString(), confirmations: Number(confirmations) };
  }
  return null;
}

async function rpcCall(rpcUrl, method, params, fetchImpl = globalThis.fetch) {
  const response = await fetchImpl(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`BSC RPC HTTP ${response.status}`);
  const payload = await response.json();
  if (payload && payload.error) throw new Error(payload.error.message || `BSC RPC ${method} failed`);
  if (!payload || !Object.prototype.hasOwnProperty.call(payload, "result")) throw new Error(`BSC RPC ${method} returned no result`);
  return payload.result;
}

async function getLatestBlockNumber(rpcUrl, fetchImpl = globalThis.fetch) {
  const result = await rpcCall(rpcUrl, "eth_blockNumber", [], fetchImpl);
  return asBigInt(result).toString();
}

async function getTransferLogs({
  rpcUrl,
  tokenAddress,
  recipientAddress,
  fromBlock,
  toBlock,
  fetchImpl = globalThis.fetch,
  maxBlockRange = 5000,
}) {
  if (!/^0x[0-9a-f]{40}$/i.test(tokenAddress || "") || !/^0x[0-9a-f]{40}$/i.test(recipientAddress || "")) {
    throw new Error("Invalid BSC token or recipient address");
  }
  const start = asBigInt(fromBlock);
  const end = asBigInt(toBlock);
  if (start > end) return [];
  const recipientTopic = `0x${recipientAddress.slice(2).toLowerCase().padStart(64, "0")}`;
  const step = BigInt(Math.max(1, Math.floor(maxBlockRange)));
  const logs = [];
  for (let from = start; from <= end; from += step) {
    const to = from + step - 1n > end ? end : from + step - 1n;
    const chunk = await rpcCall(rpcUrl, "eth_getLogs", [{
      address: tokenAddress,
      fromBlock: `0x${from.toString(16)}`,
      toBlock: `0x${to.toString(16)}`,
      topics: [TRANSFER_TOPIC, null, recipientTopic],
    }], fetchImpl);
    if (!Array.isArray(chunk)) throw new Error("BSC RPC returned an invalid log list");
    logs.push(...chunk);
  }
  return logs;
}

async function verifyTransferReceipt({
  rpcUrl,
  tokenAddress,
  recipientAddress,
  txHash,
  expectedAmount,
  minConfirmations = 15,
  fetchImpl = globalThis.fetch,
}) {
  if (!/^0x[0-9a-f]{64}$/i.test(txHash || "")) throw new Error("Invalid transaction hash");
  if (!/^0x[0-9a-f]{40}$/i.test(tokenAddress || "") || !/^0x[0-9a-f]{40}$/i.test(recipientAddress || "")) {
    throw new Error("Invalid BSC token or recipient address");
  }
  const receipt = await rpcCall(rpcUrl, "eth_getTransactionReceipt", [txHash], fetchImpl);
  if (!receipt || receipt.status !== "0x1" || !Array.isArray(receipt.logs)) return null;
  if (receipt.transactionHash && receipt.transactionHash.toLowerCase() !== txHash.toLowerCase()) return null;
  const block = asBigInt(receipt.blockNumber);
  const latest = asBigInt(await rpcCall(rpcUrl, "eth_blockNumber", [], fetchImpl));
  if (block > latest) return null;
  const confirmations = latest - block + 1n;
  if (confirmations < BigInt(minConfirmations)) return null;
  const expectedUnits = amountToUnits(expectedAmount);
  const recipientTopic = "0x" + recipientAddress.slice(2).toLowerCase().padStart(64, "0");
  const token = tokenAddress.toLowerCase();
  const validTransfer = receipt.logs.some((log) => {
    if (!log || String(log.address || "").toLowerCase() !== token) return false;
    if (!Array.isArray(log.topics) || String(log.topics[0] || "").toLowerCase() !== TRANSFER_TOPIC) return false;
    if (String(log.topics[2] || "").toLowerCase() !== recipientTopic) return false;
    try { return asBigInt(log.data) === expectedUnits; } catch { return false; }
  });
  if (!validTransfer) return null;
  return { txHash: txHash.toLowerCase(), blockNumber: block.toString(), confirmations: Number(confirmations) };
}

module.exports = {
  TRANSFER_TOPIC,
  TOKEN_DECIMALS,
  amountToUnits,
  findMatchingTransfer,
  getUnambiguousTransferLogs,
  verifyTransferReceipt,
  getLatestBlockNumber,
  getTransferLogs,
};
