# SATARB for Hummingbot — integration candidate
Unofficial, read-only V2 script for Base token arbitrage reports. No order placement, wallet keys, self-funded payments, recurring charges or automatic retries. This is a development candidate, not an official Hummingbot integration or a tested live payment client.

## Direct API pilot — customer-funded

SATARB advertises same-block, two-pool arbitrage estimates on Base for **0.02 USDC per report**, using x402 v2 exact. Existing compatible x402 clients can call the API directly; the Hummingbot review adapter is not required.

- Paid route: POST https://satarb.globalbtc.workers.dev/v1/report
- Public payment metadata: https://satarb.globalbtc.workers.dev/v1/payment-info
- Example request: `{"token":"0x4200000000000000000000000000000000000006","usdcAmount":"100000000","executionCostUsdc":"100000"}`

An unsigned HTTP 402 challenge was observed on December 13, 2026. Live settlement and successful delivery are not yet verified. Independent prospective customers may opt into a single paid pilot using their own compatible wallet and explicit approval. Do not retry payment after an uncertain outcome. Reports are estimates, not trade instructions or guaranteed profit. Please use repository issues for integration feedback, with no keys, signatures or private customer data.

Copy `scripts/satarb_report.py` into the scripts folder of an existing Hummingbot installation. Use the V2 script configuration workflow to configure token address, start USDC and assumed execution cost (excluding report fee). Set `request_challenge: true` only for an intentional unsigned challenge check. The script runs once per launch. The default makes no request. Existing Hummingbot installation is required; see https://hummingbot.org/strategies/scripts/.

Commercial endpoint: POST https://satarb.globalbtc.workers.dev/v1/report. Existing documented price: 0.02 USDC on Base (x402 v2). The request fields token, usdcAmount and executionCostUsdc use Base token address and six-decimal atomic USDC strings. Payment options must be verified with current terms and a customer-authorized x402 wallet/client; this script does not sign or transfer funds. The `send_report` function accepts a previously authorized payment signature for the identical request, but is not wired to an automated signer. Preserve the original request and idempotency key for an authorized retry; do not pay again after uncertain settlement. Do not use unsigned challenges as evidence of demand. Reports are assumptions-based and not guarantees of executable or profitable trades. Do not use this as an execution gate without checking quote freshness, matching routes, costs and order size. 

Run offline checks: `python -m unittest -v test_satarb`. Tests use synthetic data; no network access. Live Hummingbot runtime, service response schema and actual settlement remain unverified. Before commercial distribution complete those checks with customer-funded, explicitly approved payments only. No upstream submission has been made.
