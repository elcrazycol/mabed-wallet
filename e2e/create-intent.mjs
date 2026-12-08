import {
  connectMabed,
  createIntent,
  intentIdFor,
} from "mabed-sdk";

const rpc = process.env.E2E_RPC ?? "http://127.0.0.1:26657";
const mnemonic =
  process.env.E2E_PAYEE_MNEMONIC ??
  "test test test test test test test test test test test junk";
const orderId = `e2e-${Date.now()}`;

const ctx = await connectMabed({ rpc, mnemonic });
try {
  const { intentId, response } = await createIntent(ctx, {
    amount: "1000",
    orderId,
    memo: "e2e receipt",
    ttlSeconds: 600,
  });
  if (response.code !== 0) {
    throw new Error(response.rawLog || `createIntent failed: ${response.code}`);
  }
  console.log(intentId || intentIdFor(ctx.address, orderId));
} finally {
  ctx.client.disconnect();
}
