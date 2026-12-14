# SATARB for Hummingbot

Unofficial V2 report client for Base. The review build blocks wallet approval from the strategy and rejects signed HTTP submissions. It never trades. Each report would cost 0.02 USDC. A report cannot guarantee executable quotes or profit.

## Review locally

Use Python 3.12 and Node.js 20+ (browser-provider test only). From the checkout root in a fresh virtual environment run

```sh
python -m pip install -r requirements-review.txt
python -B -m unittest discover -v
```

Tests run offline after installation. They use Hummingbot's V2 base, SQLite recorder and lifecycle, the official x402 Python SDK and synthetic service, wallet and chain data. No account, key or customer funds are needed.

For an existing compatible Hummingbot source installation, install `x402[evm]==2.31.0` into its isolated Python environment. Set HUMMINGBOT_HOME to its root. Preserve package initializers and check for older files before copying.

```sh
test -d "${HUMMINGBOT_HOME:?}/scripts" &&
  cp -n scripts/satarb_report.py scripts/satarb_payment.py scripts/satarb_wallet.py "$HUMMINGBOT_HOME/scripts/"
```

Use the [V2 script workflow](https://hummingbot.org/strategies/scripts/) with satarb_report. Leave connectors and controllers empty, authorize_payment false and lifetime_limit_atomic zero. No request runs by default. The interactive CLI installation has not been exercised.

## Customer workflow under review

The proposed desktop flow uses a one-time loopback page in the user's default browser and an injected EIP-1193 wallet such as MetaMask. No customer-written bridge or private key import is required. It targets externally owned accounts with eth_signTypedData_v4 on Base. The browser must run on the same desktop as Hummingbot. Headless containers and smart contract wallets are outside this candidate. The SDK builds one exact EIP-3009 authorization. The customer would review each payment. Account recovery checks the signature before submission. Browser behavior has been simulated only.

The owner supplied the Base address `0xE103509C233C7304d4f67Cf92Fa1c37754A7368c`. The client pins this address independently of the challenge. Its checksum passes. The lowercase payTo in the owner-supplied x402-discovery-r2 metadata matches this pin. The advertised timeout is 120 seconds. Discovery reports settlementVerified=false.

The request uses token, usdcAmount and executionCostUsdc in six-decimal atomic units for USDC. The client expects x402 v2, eip155:8453, native Base USDC, 20000 atomic units, USD Coin domain version 2 and a 1–300 second timeout. Unsupported extensions fail closed. Synthetic responses use a nonempty report object and receipt with success, network, transaction, payer and amount. The receipt amount is assumed to be atomic. Confirm these assumptions against production before release.

## Recovery without a second payment

Keep a persistent, private home directory. ~/.satarb/orders.sqlite stores plaintext requests, addresses, order IDs, nonces, transactions and reports. Protect it from disclosure, rollback and deletion. No signature is saved. Each unique order reserves 20000 atomic units against the per-payer lifetime limit even on failure. Different IDs or independent ledgers defeat local duplicate protection.

From the same home, call `scripts.satarb_payment.reconcile(order_id)` to recheck finalized Base USDC events through mainnet.base.org. If the entire response was lost, supply the customer's public transaction hash with `transaction=...`. The receipt must match the recorded nonce, payer, recipient and amount. When the report is missing, `recover=True` permits one unsigned POST of the saved body and original idempotency key. Only matching settlement evidence and a valid report are accepted. Server replay support is unverified. If it returns another challenge or no report, retain the order and contact merchant support. Never generate a replacement payment.

See [review evidence and licensing](REVIEW.md).
