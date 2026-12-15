# SAT Trading for Coinbase AgentKit — native x402 pilot

Unofficial integration guide for existing AgentKit operators. No new Worker, wallet, API key or funded test is needed from SAT Trading's owner. Customer-side setup only.

AgentKit already includes an x402 Action Provider supporting Base mainnet and external x402 v2 services. There is no need to fork AgentKit or introduce a second payment implementation.

Official source: https://github.com/coinbase/agentkit/tree/master/typescript/agentkit/src/action-providers/x402

## 1. Register the existing paid service

In an existing TypeScript AgentKit application, use the operator's existing Base mainnet wallet provider:

```ts
import { AgentKit, x402ActionProvider } from "@coinbase/agentkit";

const kit = await AgentKit.from({
  walletProvider, // existing customer-controlled Base mainnet wallet
  actionProviders: [
    x402ActionProvider({
      registeredServices: ["https://satarb.globalbtc.workers.dev/v1/report"],
      allowDynamicServiceRegistration: false,
      maxPaymentUsdc: 0.02
    })
  ]
});
```

This is a configuration example, not a standalone application. Keep existing customer action providers if needed. The per-request cap is not a recurring or cumulative spending limit. The host must restrict exposure of payment-capable actions and enforce operator approval, exact payment terms and one purchase per approved order. Do not expose the provider's direct automatic-payment action. A model-generated approval flag is not operator authorization.

## 2. Retrieve payment requirements without paying

Call the provider's `make_http_request` action (discover the actual prefixed name from kit.getActions()) with:

```json
{
  "url": "https://satarb.globalbtc.workers.dev/v1/report",
  "method": "POST",
  "headers": {"Content-Type": "application/json"},
  "queryParams": null,
  "body": {
    "token": "0x4200000000000000000000000000000000000006",
    "usdcAmount": "100000000",
    "executionCostUsdc": "100000"
  }
}
```

Expected: HTTP 402 payment terms; no payment. Amounts are six-decimal USDC base units (100 USDC starting amount, 0.10 USDC supplied execution cost).

## 3. Optional customer-funded report

The operator's host must verify live terms: x402 v2 exact, resource URL as above, Base eip155:8453, amount 20000 atomic USDC, token 0x833589fcd6edb6e08f4c7c32d4f71b54bda02913, recipient 0xe103509c233c7304d4f67cf92fa1c37754a7368c. Stop if any differ. After explicit customer approval, the provider supports retry_http_request_with_x402. Preserve the exact request and current selected offer. The host should enforce the terms on the actual signed request, not rely on prompt instructions or the price cap alone. If the installed native provider cannot guarantee this, use the repository's separately tested x402 buyer client with a customer-controlled compatible signer and approval callback instead. Do not use a direct auto-payment action or retry a purchase when settlement is uncertain.

## 4. Free SATROUTE quote comparison

GET https://satroute.globalbtc.workers.dev/v1/swap/info

GET https://satroute.globalbtc.workers.dev/v1/swap/price?sellToken=0x833589fcd6edb6e08f4c7c32d4f71b54bda02913&buyToken=0x4200000000000000000000000000000000000006&sellAmount=100000000

Use a normal read-only HTTP client. No payment or swap is initiated by these calls. SATROUTE provides quotes at no upfront charge and earns a 0.05% commission on executed swaps; separate 0x and network fees apply. The optional independent Node companion compares both indicative directions using a paid SATARB report. Routes may differ; separate quotes are not an atomic arbitrage, execution simulation or guarantee. No order execution is provided by this guide.

## Pilot status

SATARB live unsigned challenge and cancellation, SATROUTE unsigned indicative and firm quotes, and the independent Node x402 SDK offline tests passed on December 15, 2026. This native AgentKit configuration has been checked against upstream source and documentation, but has not been executed in an AgentKit runtime. Customer-funded settlement via AgentKit and actual swap commission collection remain unverified.

Feedback: https://github.com/psvcyber/satarb-hummingbot/issues (no keys, signatures, private customer information or wallet histories).
