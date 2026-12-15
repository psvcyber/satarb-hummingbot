# SAT Trading — Condor pilot playbook

Unofficial integration proposal for existing Hummingbot Condor operators. Not an installed skill, upstream contribution, or endorsement.

Condor's official skill-authoring instructions require use of its `manage_skill` tool rather than directly writing runtime skill files:
https://github.com/hummingbot/condor/blob/main/agents/_shared/skills/skill_authoring/SKILL.md

## Installation by an interested Condor operator

In your own Condor agent, ask it to list its skills, then create an agent-scoped skill through its supported manage_skill tool using these fields. Do not install into another user's runtime. Use an agent that handles Base trading analysis, not a global shared skill.

- name: sat-base-arbitrage-review
- description: Compare optional paid SATARB analysis with independent SATROUTE indicative Base swap quotes.
- when_to_use: The operator explicitly requests SATARB analysis or SATROUTE quote comparison for Base USDC/WETH.

## Suggested skill body

1. Ask for the operator's starting USDC size, all estimated execution costs and minimum net threshold. Never make purchases by default or on a recurring loop.
2. For free discovery, GET https://satarb.globalbtc.workers.dev/v1/payment-info and https://satroute.globalbtc.workers.dev/v1/swap/info. SATARB costs 0.02 USDC per report, x402 v2 on Base. SATROUTE quotes are free; 0.05% commission applies to successfully executed swaps; 0x and network fees are separate.
3. If the operator specifically approves one paid analysis, use a customer-owned compatible x402 signer/client with the independent Node companion at https://github.com/psvcyber/satarb-hummingbot. Use the documented analyzeOnce interface. No wallet keys or payment credentials are sent to the integration provider. If no compatible customer-controlled signer is available, stop before payment. Never request keys in chat or retry uncertain payment.
4. Evaluate the paid result, which is an estimate of same-block two-pool profitability, not a trade recommendation. The companion may retrieve two independent indicative quotes if the report passes the customer's threshold. Do not treat them as an atomic trade or proof of profitability. Preserve the paid report if preview fails.
5. Provide the operator with the report, quote assumptions, explicit fees, limitations and timestamp. If asked for execution, require fresh route-specific firm quotes, simulation, allowance/balance checks and independent authorization in the operator's own trading environment. This playbook does not place orders, approve tokens or sign swaps. No claim that the Hummingbot Gateway automatically routes via SATROUTE.
6. Record any outcome locally. Do not report quote counts as transactions or revenue. Do not send trading records to third parties without explicit authorization.

## Pilot status

Node companion offline tests, SDK imports and live cancellation path passed on Windows on December 15, 2026. SATROUTE indicative and firm unsigned quotes passed. Condor runtime installation, native Hummingbot integration, independent paid delivery in this combined workflow, and actual swap commission settlement remain unverified.

For voluntary technical feedback, use https://github.com/psvcyber/satarb-hummingbot/issues. No private keys, signatures, wallet histories or customer secrets in issues.
