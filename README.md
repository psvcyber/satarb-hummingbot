# SAT Trading — SATARB + SATROUTE integration for trading agents

Independent customer-side integration candidate for Base USDC/WETH analysis and swap quotation. **No changes to production Workers, no custody, no automatic orders.** Unofficial Hummingbot companion, not an upstream Hummingbot connector.

| Service | Commercial terms |
| --- | --- |
| SATARB | 0.02 USDC per report, x402 v2 on Base |
| SATROUTE SWAP | Free quotes; 0.05% integrator commission upon successful execution, plus separate 0x/network fees |

## Quick start for agent developers

Requires Node.js 20+ and npm. Windows PowerShell users can use `npm.cmd` instead of `npm`.

```sh
git clone https://github.com/psvcyber/satarb-hummingbot.git
cd satarb-hummingbot
npm init -y
npm install @x402/core@2.34.0 @x402/evm@2.34.0
node integrations/trading/sat-trading-bridge.mjs --self-test
node integrations/trading/authorized-workflow.mjs --self-test
node integrations/trading/authorized-workflow.mjs --check-sdk
node integrations/trading/test-x402-offline.mjs
```

All tests above are offline; no real signature or payment is sent. Tested by the repository owner on Windows with Node 26.15.0 and SDK 2.34.0 on December 15, 2026. A separate live challenge test verified that declining authorization prevents payment. Live trade execution, buyer attribution, and actual swap commission collection have not been established by these tests. The production SATARB ledger (December 15, 2026) independently records one 0.02 USDC settlement and one delivered report; the payer's customer-versus-verification identity is not established.

### Customer-authorized purchase and quote comparison

Import `analyzeOnce` in a customer-owned Node application, supply your own compatible x402 EVM signer and an approval callback. The default example below is cancellation-only:

```js
import { analyzeOnce } from './integrations/trading/authorized-workflow.mjs';

const result = await analyzeOnce({
  input: {
    token: '0x4200000000000000000000000000000000000006',
    usdcAmount: '100000000',
    executionCostUsdc: '100000'
  },
  minimumNetUsdc: '100000',
  signer: {
    address: '0x0000000000000000000000000000000000000001',
    signTypedData: async () => { throw Error('Signing prohibited in demo'); }
  },
  approve: async () => false
});
console.log(result.status);
```

Amounts are six-decimal atomic USDC integers. The example models 100 USDC, 0.10 USDC in supplied execution costs, and a 0.10 USDC minimum net threshold. For a real customer pilot, substitute a customer-controlled compatible signer and explicit purchase authorization. Never share private keys, and do not use the demo signer for a real purchase.

The workflow requests a paid report once, preserves the report if the optional quote preview fails, and compares both SATROUTE swap directions only for eligible reports. The two quotes are indicative and not an atomic round trip. Report estimates and 0x routes can differ. No orders are created. If payment is uncertain, do not pay again; resolve the original purchase before continuing. Automated settlement reconciliation is not implemented.

### Hummingbot pilot

The existing V2 script below is an unsigned, opt-in request adapter. For payments and two-leg quote comparison, use the independent Node companion from the customer's own agent environment; it is not yet embedded in the Python Hummingbot strategy runtime. No modification to Hummingbot Gateway is required for this companion pilot.

We welcome voluntary feedback from existing Base traders who already have an x402-compatible wallet. Use [repository issues](https://github.com/psvcyber/satarb-hummingbot/issues) for integration questions and reproducible, redacted results. Never post signatures, private keys, or private customer data. Please do not purchase a report solely to generate artificial traffic.

Public endpoints:
- SATARB: https://satarb.globalbtc.workers.dev/v1/payment-info
- SATROUTE SWAP: https://satroute.globalbtc.workers.dev/swap
- SATROUTE terms: https://satroute.globalbtc.workers.dev/v1/swap/info
- Hummingbot script documentation: https://hummingbot.org/strategies/scripts/

## Direct swap quotation: correct request formats

SATROUTE supports Base (chain ID 8453), initially the USDC/WETH pair in either direction. Use the exact Base contract addresses, not ticker symbols, and positive decimal-integer strings in the sell token's smallest unit (USDC: 6 decimals; WETH: 18 decimals).

| Operation | Method and path | Required parameters |
| --- | --- | --- |
| Indicative price (free) | GET `/v1/swap/price` | `sellToken`, `buyToken`, `sellAmount` as URL query parameters |
| Firm quote (free) | POST `/v1/swap/quote` | JSON containing `sellToken`, `buyToken`, `sellAmount`, `taker` (the actual customer's Base wallet address) |

Example indicative request (100 USDC; no signing, swap, or fee collected):

```sh
curl -sS "https://satroute.globalbtc.workers.dev/v1/swap/price?sellToken=0x833589fcd6edb6e08f4c7c32d4f71b54bda02913&buyToken=0x4200000000000000000000000000000000000006&sellAmount=100000000"
```

A firm quote uses the same parameters as JSON, plus the actual customer-controlled taker address. Use `Content-Type: application/json`. For example, the illustrative request shape below is **not** runnable until the taker is replaced with the customer's own Base address:

```json
{
  "sellToken": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  "buyToken": "0x4200000000000000000000000000000000000006",
  "sellAmount": "1000000",
  "taker": "REPLACE_WITH_YOUR_BASE_WALLET_ADDRESS"
}
```

Never use test placeholders, token symbols, decimal strings (such as "1.0"), or missing fields in a live quote. A firm quote is not a submitted transaction. Inspect the chain, official allowance target, fees, minimum receipt, balance/allowance issues and simulation results; obtain a fresh quote before separately authorized signing. Never share wallet keys. Quotes are free, and the 0.05% SATROUTE commission is collected only if the actual swap executes successfully; separate 0x and network fees apply.

### Handling unsuccessful requests

- **HTTP 400**: check method, JSON shape, addresses and atomic amount formats before correcting an unsigned request. Do not treat this as a failed payment or relax validation.
- **HTTP 402 (SATARB)**: normal x402 payment challenge for a valid unsigned request. Verify the network (`eip155:8453`), quoted amount (20000 atomic USDC), recipient and current payment terms before authorizing payment.
- **HTTP 429 / 5xx**: service or rate-limit issue; avoid repeated diagnostic calls and never automatically submit another paid authorization after uncertain settlement.
- Do not treat market-radar dispersion, a quote, a challenge, or a test response as evidence of executable arbitrage, a completed sale, or genuine customer demand.

## Existing Hummingbot request adapter documentation

Unofficial, read-only V2 script for Base token arbitrage reports. No order placement, wallet keys, self-funded payments, recurring charges or automatic retries. This is a development candidate, not an official Hummingbot integration or a tested live payment client.

## Direct API pilot — customer-funded

SATARB advertises same-block, two-pool arbitrage estimates on Base for **0.02 USDC per report**, using x402 v2 exact. Existing compatible x402 clients can call the API directly; the Hummingbot review adapter is not required.

- Paid route: POST https://satarb.globalbtc.workers.dev/v1/report
- Public payment metadata: https://satarb.globalbtc.workers.dev/v1/payment-info
- Example request: `{"token":"0x4200000000000000000000000000000000000006","usdcAmount":"100000000","executionCostUsdc":"100000"}`

An unsigned HTTP 402 challenge was observed on December 13, 2026. As of December 15, the production SATARB ledger records one confirmed 0.02 USDC settlement and one delivered report. This does not establish a repeat customer, the origin of the purchase, or a successful Hummingbot-side live integration. Independent prospective customers may opt into a single paid pilot using their own compatible wallet and explicit approval. Do not retry payment after an uncertain outcome. Reports are estimates, not trade instructions or guaranteed profit. Please use repository issues for integration feedback, with no keys, signatures or private customer data.

Copy `scripts/satarb_report.py` into the scripts folder of an existing Hummingbot installation. Use the V2 script configuration workflow to configure token address, start USDC and assumed execution cost (excluding report fee). Set `request_challenge: true` only for an intentional unsigned challenge check. The script runs once per launch. The default makes no request. Existing Hummingbot installation is required; see https://hummingbot.org/strategies/scripts/.

Commercial endpoint: POST https://satarb.globalbtc.workers.dev/v1/report. Existing documented price: 0.02 USDC on Base (x402 v2). The request fields token, usdcAmount and executionCostUsdc use Base token address and six-decimal atomic USDC strings. Payment options must be verified with current terms and a customer-authorized x402 wallet/client; this script does not sign or transfer funds. The `send_report` function accepts a previously authorized payment signature for the identical request, but is not wired to an automated signer. Preserve the original request and idempotency key for an authorized retry; do not pay again after uncertain settlement. Do not use unsigned challenges as evidence of demand. Reports are assumptions-based and not guarantees of executable or profitable trades. Do not use this as an execution gate without checking quote freshness, matching routes, costs and order size. 

Run offline checks: `python -m unittest -v test_satarb`. Tests use synthetic data; no network access. The Hummingbot-side live runtime, end-to-end integration and buyer attribution remain unverified. Before commercial distribution complete those checks with customer-funded, explicitly approved payments only. No upstream submission has been made.
