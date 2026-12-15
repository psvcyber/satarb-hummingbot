// SATARB buyer-side x402 client (Node.js 20+, ESM).
// Install: npm install @x402/core @x402/evm
// The caller supplies its own compatible ClientEvmSigner, never a private key to SATARB.
// Import purchaseReport and provide an explicit approval callback. No payment on import.
// See https://github.com/x402-foundation/x402/tree/main/typescript/packages/core
import { x402Client } from '@x402/core/client';
import { x402HTTPClient } from '@x402/core/http';
import { ExactEvmScheme } from '@x402/evm/exact/client';

export const endpoint = 'https://satarb.globalbtc.workers.dev/v1/report';
const recipient = '0xe103509c233c7304d4f67cf92fa1c37754a7368c';
const asset = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const address = /^0x[0-9a-f]{40}$/i;
const amount = /^(0|[1-9][0-9]{0,29})$/;
const lower = x => typeof x === 'string' ? x.toLowerCase() : '';
const safeTerms = r => r?.scheme === 'exact' &&
  r.network === 'eip155:8453' && r.amount === '20000' &&
  lower(r.asset) === asset && lower(r.payTo) === recipient &&
  r.extra?.name === 'USD Coin' && r.extra?.version === '2' &&
  Number.isInteger(r.maxTimeoutSeconds) && r.maxTimeoutSeconds > 0 &&
  r.maxTimeoutSeconds <= 120;

function validateInput(input) {
  if (!input || !address.test(input.token || '') ||
      typeof input.usdcAmount !== 'string' || !amount.test(input.usdcAmount) ||
      BigInt(input.usdcAmount) === 0n ||
      typeof input.executionCostUsdc !== 'string' || !amount.test(input.executionCostUsdc)) {
    throw new Error('Expected Base token address and atomic USDC decimal strings');
  }
  return JSON.stringify({token: input.token, usdcAmount: input.usdcAmount,
    executionCostUsdc: input.executionCostUsdc});
}

// Each invocation is a new purchase attempt, not a retry or recurring mandate.
// The buyer must not call again for the same order if the paid outcome is uncertain.
export async function purchaseReport({input, signer, approve, fetcher = fetch}) {
  if (!signer || typeof approve !== 'function') throw new Error('Buyer signer and approval callback required');
  const body = validateInput(input);
  const core = x402Client.fromConfig({
    schemes: [{network:'eip155:8453', client:new ExactEvmScheme(signer)}],
    spendControls: {maxAmountPerPayment:'$0.02'},
    policies: [(version, reqs) => version === 2 ? reqs.filter(safeTerms) : []]
  });
  const client = new x402HTTPClient(core);
  const send = headers => fetcher(endpoint, {method:'POST', redirect:'error',
    signal:AbortSignal.timeout(30000), headers:{'content-type':'application/json',...headers}, body});
  const quote = await send({});
  if (quote.status !== 402) throw new Error('No valid payment challenge; no payment attempted');
  const required = client.getPaymentRequiredResponse(name => quote.headers.get(name), await quote.json());
  if (required.x402Version !== 2 || required.resource?.url !== endpoint ||
      !Array.isArray(required.accepts)) throw new Error('Unexpected payment resource or protocol');
  const terms = required.accepts.filter(safeTerms);
  if (terms.length !== 1) throw new Error('Expected exactly one approved Base USDC offer');
  const approved = await approve(Object.freeze({endpoint, priceUSDC:'0.02',
    network:'eip155:8453', recipient, request:JSON.parse(body)}));
  if (approved !== true) return {status:'cancelled', paymentAttempted:false};
  const payload = await client.createPaymentPayload({...required, accepts:terms});
  if (!safeTerms(payload.accepted) || payload.resource?.url !== endpoint)
    throw new Error('Signed terms mismatch; payment not sent');
  // Exactly one paid HTTP submission. No automatic retry after uncertainty.
  let response;
  try { response = await send(client.encodePaymentSignatureHeader(payload)); }
  catch { return {status:'outcome_unknown', instruction:'Do not pay again. Confirm settlement before recovery.'}; }
  if (!response.ok) return {status:'delivery_unconfirmed', httpStatus:response.status,
    instruction:'Do not pay again. Confirm settlement before recovery.'};
  try {
    const receipt = client.getPaymentSettleResponse(name => response.headers.get(name));
    if (receipt?.success !== true || receipt.network !== 'eip155:8453' ||
        !/^0x[0-9a-f]{64}$/i.test(receipt.transaction || ''))
      return {status:'settlement_unconfirmed', instruction:'Do not pay again. Confirm settlement.'};
    return {status:'settlement_reported', transaction:receipt.transaction, report:await response.json()};
  } catch { return {status:'delivery_unconfirmed', instruction:'Do not pay again. Confirm settlement before recovery.'}; }
}
