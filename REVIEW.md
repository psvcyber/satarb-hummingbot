# Owner and upstream review

## Proposed license (inactive)

Subject to written rights-holder approval, distribute the two SATARB client modules, tests and accompanying client documentation under [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0), matching Hummingbot. Confirm ownership and third-party notices, add the full license text and approved copyright attribution, and apply SPDX-License-Identifier Apache-2.0 to approved files before distribution. This proposal grants no license.

Exclude hosted services, backend source, proprietary algorithms, infrastructure, commercial data and report redistribution rights from the proposed distribution. Service access, prices and report-use rights require separate merchant terms. Obtain legal review before publication.

## Audit and release checklist

Reviewed all three files in the sole original commit 939eb51 on main and checked reachable history for credentials and backend material. No apparent credentials or proprietary backend implementation found. Public contract addresses and the API endpoint are client configuration. This review excludes deleted unreachable objects, external systems and wallet implementations.

Original issues included unpinned recipients, non-exact prices, independent retry IDs, unrestricted signature submission and presence-only settlement detection. The replacement reserves orders before signing and checks finalized events. Local filesystem integrity and a trustworthy customer wallet/RPC remain assumptions. Stop requests do not revoke already issued authorizations. Reports are plaintext and must be treated as sensitive. No audit certification is implied.

Before upstream review

1. Obtain license approval, independently verified recipient and service terms. Confirm customer ownership, revocation, spending policy and merchant idempotency semantics. No merchant-funded testing.
2. Validate against sanitized merchant fixtures and a customer-compatible wallet simulator. Confirm EIP-712 interoperability, token domain, challenge extensions, response schema, failure recovery, receipt events and route freshness. Test restart and cancellation in Hummingbot. No live purchases during this review.
3. Follow [upstream contribution guidelines](https://github.com/hummingbot/hummingbot/blob/development/CONTRIBUTING.md). Rebase a fork branch on development, port modules under scripts and tests under test/scripts, preserve package initializers, run upstream style and test checks, and include config documentation and evidence. Submit as a reporting script with commercial dependency disclosed, allow maintainer edits and request QA. No exchange connector or official endorsement is claimed.

## Commercial measurement

Count distinct finalized customer transactions with a valid delivered report per rolling UTC hour. Deduplicate across clients by chain and transaction hash, confirm customer provenance and delivery independently, and exclude tests, self-funding, challenges, pending orders and failures. Local verified timestamps measure verification time only. They cannot establish delivery, customer provenance or fleet-wide demand. No production volume is claimed.
