# Hummingbot submission draft · SATARB RC2

**Proposed title** — Add a read-only V2 script for SATARB Base arbitrage estimates

This client evaluates a commercial report integration for same-block, two-pool estimates on Base. Reports are estimates only. The service advertises 0.02 USDC per report via x402 v2. Payments default off. Each opt-in order requires wallet approval. It adds no trading connectors, automated orders or hosted backend code.

## Review scope

* Apply the three scripts/satarb_*.py modules to a fork of hummingbot/hummingbot at development. Preserve upstream package initializers. Include tests under test/scripts/satarb with the JSON fixture. Keep review documentation and dependency pins separate from the upstream environment definition.
* Review the new x402[evm] dependency with maintainers before integrating it into upstream dependency management. Use Python 3.12, the dependencies in requirements-review.txt and Node 20+ for the simulated provider test. From the submission root run `python -B -m unittest discover -s test/scripts/satarb -t . -v`.
* Verify the default configuration performs no requests, never opens a wallet by default and creates no trades. Run the upstream checks on the target branch before submitting. Retain the commercial service disclosure and request maintainer QA.

## Evidence and limitations

The owner observed an unsigned HTTP 402 in PowerShell on 2026-12-13. The fixture preserves the supplied JSON after repairing Markdown link formatting around the URL and description. The offline test reconstructs PAYMENT-REQUIRED from the body and checks the SDK resource, accepted offer, nonce and timeout. The original encoded header was unavailable. Wallet, receipt and delivery tests are simulations.

The owner approved Apache 2.0 for client modules, tests and documentation. Backend implementation, service rights and commercial data remain excluded. No upstream acceptance, live settlement or delivery is claimed.
