# SATARB for Hummingbot

Unofficial V2 reporting script for Base. This review candidate never places trades. Payment is disabled by default. Each approved request costs exactly **0.02 USDC**. Report assumptions do not guarantee executable quotes or profit.

## Offline development

From the checkout root with Python 3.12 run `python -B -m unittest discover -v`. Tests use synthetic data and isolated temporary ledgers. No wallet, Hummingbot installation or network is required.

## Install for review

Use a separate Hummingbot source installation supporting StrategyV2Base. From this checkout, set HUMMINGBOT_HOME to its root and run

```sh
test -d "${HUMMINGBOT_HOME:?}/scripts" &&
  cp -n scripts/satarb_report.py scripts/satarb_payment.py "$HUMMINGBOT_HOME/scripts/"
```

Check both files match this revision (cp skips existing files). Preserve Hummingbot's own scripts/__init__.py. In the Hummingbot client run `create --script-config satarb_report` and then `start --v2 <saved-config.yml>`. Leave controllers and connectors empty. Keep authorize_payment false and lifetime_limit_atomic zero during review. The default performs no request. See [Hummingbot scripts](https://hummingbot.org/strategies/scripts/).

## Customer integration contract

Production activation is pending [release checks](REVIEW.md). Never supply keys to this script. Only the independent customer may authorize their own funds. Never use operator or merchant wallets, self-payments or synthetic traffic in production.

* Configure token (Base address), amount_usdc and execution_cost_usdc (excluding fee) in decimal USDC. Requests use six-decimal atomic units.
* Pin recipient from independently authenticated merchant records. Never learn it from a challenge. Set customer_address to the customer's distinct account. Each explicitly authorized purchase requires its own opaque order_id (8–80 letters, digits, underscores or hyphens). Never change IDs to retry.
* SATARB_WALLET_IPC must point to a trusted, access-controlled absolute Unix socket serving newline-delimited JSON-RPC 2.0. The customer supplies a wallet with eth_signTypedData_v4 (JSON string typed data, 65-byte EOA signature), eth_chainId, eth_getTransactionReceipt and eth_getBlockByNumber with finalized support backed by a trusted Base node. Enforce customer consent, merchant allowlist and total spend independently at the wallet. An EIP-3009 signature binds the transfer, not report contents.
* authorize_payment enables one challenge and at most one signed POST per launch. lifetime_limit_atomic is the cumulative ceiling per payer across this ledger (20000 for one reservation). Even failed reservations consume capacity. Keep one persistent private home per customer. Multiple hosts, deleted databases and different order IDs defeat local deduplication. Never reset the ledger to recover capacity.
* Protect ~/.satarb/orders.sqlite. It stores plaintext reports, addresses, order IDs, nonces and settlement metadata. The signature is never stored. A report is untrusted until verification. Immediate success sets strategy.report. Finality may take minutes. After finality, from the Hummingbot root with the same wallet and home, call `from scripts.satarb_payment import reconcile` then `report = reconcile(order_id)` in Python. This checks chain state only and returns the saved report on success. If no transaction was recorded, reconcile with the customer's wallet and merchant manually. Never authorize again on uncertainty.

Only x402 v2 exact Base USDC with USD Coin domain version 2 and timeout 1–300 seconds is supported. The client rejects redirects and requires matching resource, price, recipient, payer, successful canonical finalized receipt, authorization nonce and exact outgoing USDC transfer. A nonempty JSON object alone does not establish report quality.
