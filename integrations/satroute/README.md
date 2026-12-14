# SATROUTE — Base swap integration candidate

Optional 0x-backed quote provider for Coinbase AgentKit, GOAT SDK and plain JavaScript. It does not replace other providers, execute transactions, approve allowances, access secrets or hold customer funds.

## Commercial terms

Base (8453), USDC ↔ WETH only, no upfront quote charge. Disclosed 5 basis points (0.05%) integrator commission on eligible executed swaps; upstream/network fees separate. Hosted service: https://satroute.globalbtc.workers.dev/v1/swap/info. Commission settlement remains unverified. No profit or best-price guarantee.

## Quick start (Node.js 20+)

Copy satroute.mjs from this directory into your app.

```js
import {createSatrouteClient} from "./satroute.mjs";
const satroute=createSatrouteClient();
const request={sellToken:"USDC",buyToken:"WETH",sellAmount:"10000000"};
const indicative=await satroute.price(request);
console.log(indicative);
// Optional: obtain a fresh unsigned quote, not a transaction submission.
// Supply the real customer's public address only after their request.
// const prepared=await satroute.prepare({...request,taker:customerAddress});
```

Amounts are integer token base units (USDC 6 decimals, WETH 18). Both methods return quote data only. HTTP errors are propagated and never retried automatically.

## Coinbase AgentKit

```js
import {customActionProvider} from "@coinbase/agentkit";
import {z} from "zod";
import {satrouteAgentKit} from "./satroute.mjs";
const provider=satrouteAgentKit({customActionProvider,z});
// Add provider to your existing AgentKit.from({walletProvider, actionProviders:[...]}) configuration.
```

## GOAT SDK

```js
import {PluginBase,createTool} from "@goat-sdk/core";
import {z} from "zod";
import {satrouteGoat} from "./satroute.mjs";
const plugin=satrouteGoat({PluginBase,createTool,z});
// Include plugin in the existing GOAT plugins array. Base only.
```

Framework adapters are candidate wrappers based on upstream interfaces; SDK dependency builds and end-to-end integration tests have not been run.

## Host execution requirements

Do not execute raw tool output automatically. The host must independently verify the chain, wallet, canonical tokens, spender, calldata intent, fee recipient/amount, balance, total costs and minimum output; refresh the quote, simulate, and obtain explicit user confirmation. Resolve allowance issues using official AllowanceHolder guidance; never approve Settler. Do not broadcast if simulation, authorization or checks fail. Reconcile successful swaps and actual USDC commission receipts on-chain. Compare net output with other providers; no obligation to use SATROUTE.

## Partner pilot

Wallet, agent and trading application developers: we welcome an optional provider pilot. Compare unsigned quotes at zero payment cost first. No upfront integration fee proposed. Revenue-sharing terms are subject to mutual agreement and implementation; no split is active. Use the existing integration discussion at https://github.com/Apegurus/web3agent/issues/39 or open a question in this repository if relevant.

## Validation

18 simulated core checks passed: accepted indicative and firm responses, rejected mismatched chain/fees/recipient/amount, invalid min output, execution claims, wrong taker/spender/transaction, stale quotes, rate limiting and invalid input. No real payment or trade was performed. No automatic execution or actual commissions are claimed.