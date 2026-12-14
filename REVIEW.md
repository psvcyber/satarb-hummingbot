# Owner and upstream review

## Client license

The owner approved Apache 2.0 on December 14, 2026 for the client modules, tests and client documentation only. See LICENSE. Dependencies retain their own licenses. The backend, algorithms, service and report data remain proprietary.

## Audit and release checklist

Reviewed all three files in the sole original commit 939eb51 on main and checked reachable history for credentials and backend material. No apparent credentials or proprietary backend implementation found. Public contract addresses and the API endpoint are client configuration. This review excludes deleted unreachable objects, external systems and wallet implementations.

Original issues included unpinned recipients, non-exact prices, independent retry IDs, unrestricted signature submission and presence-only settlement detection. The replacement reserves orders before signing and checks finalized events. Local filesystem integrity and a trustworthy customer wallet/RPC remain assumptions. Stop requests do not revoke already issued authorizations. Reports are plaintext and must be treated as sensitive. No audit certification is implied.

## Release evidence

The owner supplied SATARB x402-discovery-r2 from a browser. We removed duplicated Markdown link formatting around the endpoint and USD Coin name. The discovery terms match the pinned merchant, Base chain 8453, USDC contract, exact 20000 atomic units, 120-second timeout and USD Coin domain version 2. Discovery reports settlementVerified=false. Service availability flags provide no proof of payment.

The 31 offline tests include test_owner_discovery_r2, which embeds the supplied terms in a simulated 402 response and checks the official SDK payload and expiry. Hummingbot 20261118 ran a V2 lifecycle with a temporary SQLite recorder. Wallet approvals, signer recovery, receipts and reports were simulated. On December 13, 2026 the owner observed HTTP 402 and PAYMENT-REQUIRED in PowerShell. test_owner_powershell_402 replays the supplied JSON with a reconstructed header. See SUBMISSION.md for provenance. No customer transaction was observed.

## Release and Hummingbot submission

1. Preserve client-only licensing and the service exclusion.
2. Before commercial activation, validate the installed wallet and CLI flow. Independently reconcile an authorized customer settlement on Base with its delivered report and receipt before claiming paid success. Verify unsigned replay before promising automatic recovery. Only a customer-approved order can reach signed submission through the strategy.
3. Follow [upstream contribution guidelines](https://github.com/hummingbot/hummingbot/blob/development/CONTRIBUTING.md). Rebase a fork branch on development, port modules under scripts and tests under test/scripts, preserve package initializers, run upstream style and test checks, and include config documentation and evidence. Submit as a reporting script with commercial dependency disclosed, allow maintainer edits and request QA. No exchange connector or official endorsement is claimed.

## Commercial measurement

Count distinct finalized customer transactions with a valid delivered report per rolling UTC hour. Deduplicate across clients by chain and transaction hash, confirm customer provenance and delivery independently, and exclude tests, self-funding, challenges, pending orders and failures. Local verified timestamps measure verification time only. They cannot establish delivery, customer provenance or fleet-wide demand. No production volume is claimed.
