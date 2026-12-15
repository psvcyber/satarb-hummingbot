---
name: satarb
description: Compare same-block Base Uniswap V2 and Aerodrome volatile pool round-trip estimates via x402.
homepage: https://satarb.globalbtc.workers.dev/
metadata:
  version: "1.0"
---
# SATARB
Price: 0.02 USDC (20000 atomic units) per report. POST https://satarb.globalbtc.workers.dev/v1/report
Discovery: https://satarb.globalbtc.workers.dev/.well-known/x402.json
OpenAPI: https://satarb.globalbtc.workers.dev/openapi.json
Payment info: https://satarb.globalbtc.workers.dev/v1/payment-info
Input JSON Schema: {"type":"object","additionalProperties":false,"required":["token","usdcAmount","executionCostUsdc"],"properties":{"token":{"type":"string","pattern":"^0x[0-9a-fA-F]{40}$"},"usdcAmount":{"type":"string","pattern":"^[0-9]{1,40}$"},"executionCostUsdc":{"type":"string","pattern":"^[0-9]{1,40}$"}}}
Example: {"token":"0x4200000000000000000000000000000000000006","usdcAmount":"100000000","executionCostUsdc":"100000"}
Token must be nonzero and not USDC. Amount must be positive; cost nonnegative. USDC amounts use six decimals.
Output JSON Schema (documented envelope): {"type":"object","required":["report","receipt"],"properties":{"report":{"type":"object","properties":{"service":{"const":"SATARB"},"chainId":{"const":8453},"block":{"type":"string"},"unit":{"type":"string"},"startUsdc":{"type":"string"},"assumedExecutionCostUsdc":{"type":"string"},"reportFeeUsdc":{"const":"20000"},"routes":{"type":"array","items":{"type":"object","properties":{"buy":{"type":"string"},"sell":{"type":"string"},"buyPool":{"type":"string"},"sellPool":{"type":"string"},"tokenOut":{"type":"string"},"usdcReturned":{"type":"string"},"grossSpread":{"type":"string"},"estimatedNetAfterSuppliedCostsAndReportFee":{"type":"string"}}}},"profitableUnderAssumptions":{"type":"boolean"},"limitations":{"type":"string"}}},"receipt":{"type":"object"}}}
CLI discovery: `npx agentcash@latest discover https://satarb.globalbtc.workers.dev`
CLI check: `npx agentcash@latest check https://satarb.globalbtc.workers.dev/v1/report`
MCP equivalents: agentcash.discover_api_endpoints and agentcash.check_endpoint_schema.
No Lightning checkout. No latency SLA. Both supported pools must exist; estimates are not execution simulation, exclude unmodeled costs and do not guarantee profit.
## Payment safety
Discover and check the endpoint before any paid call. Verify x402Version 2, exact scheme, eip155:8453, native USDC 0x833589fcd6edb6e08f4c7c32d4f71b54bda02913 and recipient 0xe103509c233c7304d4f67cf92fa1c37754a7368c. Obtain explicit customer authorization for one purchase. Preserve the identical body, original PAYMENT-SIGNATURE, Idempotency-Key (where supported) and any transaction hash. On timeout, 402 after signing, 429, 5xx or ambiguous delivery, stop automatic retries; reconcile the original transaction and recover only using the original proof and X402-Transaction if known. Never create a fresh payment to recover an uncertain purchase. If the client cannot preserve proof, stop and seek operator assistance. Never share keys or signatures publicly. Discovery is free; AgentCash paid compatibility has not yet been independently tested.
