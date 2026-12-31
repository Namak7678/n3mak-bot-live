const test = require("node:test");
const assert = require("node:assert/strict");
const {
  TRANSFER_TOPIC,
  amountToUnits,
  findMatchingTransfer,
  getLatestBlockNumber,
  getTransferLogs,
} = require("./payment-verifier");

const hashA = "0x" + "a".repeat(64);
const hashB = "0x" + "b".repeat(64);

test("converts decimal USDC amounts to exact 18-decimal token units", () => {
  assert.equal(amountToUnits("12.34"), 12340000000000000000n);
  assert.equal(amountToUnits("0.01"), 10000000000000000n);
});

test("rejects malformed or over-precise payment amounts", () => {
  assert.throws(() => amountToUnits("-1"));
  assert.throws(() => amountToUnits("1.1234567890123456789"));
});

test("matches only exact, confirmed, unused transfer events", () => {
  const logs = [
    { transactionHash: hashA, blockNumber: "0x64", data: "0x" + (12340000000000000000n).toString(16) },
    { transactionHash: hashB, blockNumber: "0x5f", data: "0x" + (12340000000000000000n).toString(16) },
  ];
  assert.equal(findMatchingTransfer(logs, "12.34", "0x70", 15, [hashA]).txHash, hashB);
  assert.equal(findMatchingTransfer(logs, "12.34", "0x66", 15), null);
  assert.equal(findMatchingTransfer(logs, "12.35", "0x70", 15), null);
});

test("reads the current BSC block number", async () => {
  const result = await getLatestBlockNumber("https://rpc.example", async (_url, options) => {
    const payload = JSON.parse(options.body);
    assert.equal(payload.method, "eth_blockNumber");
    return { ok: true, json: async () => ({ result: "0x2a" }) };
  });
  assert.equal(result, "42");
});

test("queries recipient Transfer logs in bounded block chunks", async () => {
  const calls = [];
  const logs = await getTransferLogs({
    rpcUrl: "https://rpc.example",
    tokenAddress: "0x" + "1".repeat(40),
    recipientAddress: "0x" + "2".repeat(40),
    fromBlock: "1",
    toBlock: "6000",
    maxBlockRange: 5000,
    fetchImpl: async (_url, options) => {
      const payload = JSON.parse(options.body);
      calls.push(payload.params[0]);
      return { ok: true, json: async () => ({ result: [] }) };
    },
  });
  assert.deepEqual(logs, []);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].topics[0], TRANSFER_TOPIC);
  assert.equal(calls[0].topics[2], "0x" + "0".repeat(24) + "2".repeat(40));
});

test("does not match one transfer to multiple pending invoices with the same amount", () => {
  const { getUnambiguousTransferLogs } = require("./payment-verifier");
  const current = { item: { amount: "12.34" }, createdBlock: "90" };
  const other = { item: { amount: "12.34" }, createdBlock: "95" };
  const log = { transactionHash: hashA, blockNumber: "0x64", data: "0x" + (12340000000000000000n).toString(16) };
  assert.deepEqual(getUnambiguousTransferLogs([current, other], current, [log]), []);
  assert.deepEqual(getUnambiguousTransferLogs([current, other], other, [log]), []);
});

test("keeps a transfer unambiguous when another same-value invoice was created later", () => {
  const { getUnambiguousTransferLogs } = require("./payment-verifier");
  const current = { item: { amount: "12.34" }, createdBlock: "90" };
  const later = { item: { amount: "12.34" }, createdBlock: "110" };
  const log = { transactionHash: hashA, blockNumber: "0x64", data: "0x" + (12340000000000000000n).toString(16) };
  assert.deepEqual(getUnambiguousTransferLogs([current, later], current, [log]), [log]);
  assert.deepEqual(getUnambiguousTransferLogs([current, later], later, [log]), []);
});

test("verifies a submitted transaction hash against receipt token, recipient, amount and confirmations", async () => {
  const { verifyTransferReceipt } = require("./payment-verifier");
  const token = "0x" + "1".repeat(40);
  const recipient = "0x" + "2".repeat(40);
  const recipientTopic = "0x" + "0".repeat(24) + "2".repeat(40);
  const tx = "0x" + "c".repeat(64);
  const amount = "0x" + (12340000000000000000n).toString(16);
  let calls = 0;
  const verified = await verifyTransferReceipt({
    rpcUrl: "https://rpc.example", tokenAddress: token, recipientAddress: recipient,
    txHash: tx, expectedAmount: "12.34", minConfirmations: 15,
    fetchImpl: async (_url, options) => {
      const request = JSON.parse(options.body);
      calls += 1;
      const result = request.method === "eth_getTransactionReceipt"
        ? { transactionHash: tx, status: "0x1", blockNumber: "0x64",
            logs: [{ address: token, topics: [TRANSFER_TOPIC, "0x" + "0".repeat(64), recipientTopic], data: amount }] }
        : "0x78";
      return { ok: true, json: async () => ({ result }) };
    },
  });
  assert.equal(calls, 2);
  assert.deepEqual(verified, { txHash: tx, blockNumber: "100", confirmations: 21 });
});

test("rejects a submitted transaction when receipt transfer details do not match", async () => {
  const { verifyTransferReceipt } = require("./payment-verifier");
  const token = "0x" + "1".repeat(40);
  const recipient = "0x" + "2".repeat(40);
  const tx = "0x" + "d".repeat(64);
  const otherRecipient = "0x" + "3".repeat(64);
  const result = await verifyTransferReceipt({
    rpcUrl: "https://rpc.example", tokenAddress: token, recipientAddress: recipient,
    txHash: tx, expectedAmount: "12.34", minConfirmations: 15,
    fetchImpl: async (_url, options) => {
      const request = JSON.parse(options.body);
      return { ok: true, json: async () => ({ result: request.method === "eth_getTransactionReceipt"
        ? { transactionHash: tx, status: "0x1", blockNumber: "0x64",
            logs: [{ address: token, topics: [TRANSFER_TOPIC, "0x" + "0".repeat(64), otherRecipient], data: "0x" + (12340000000000000000n).toString(16) }] }
        : "0x78" }) };
    },
  });
  assert.equal(result, null);
});
