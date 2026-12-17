# Regulatory Notes (Nigeria – context as of late 2026)

**This is not legal advice.** Always consult qualified Nigerian counsel before launch or any token activity.

## Why start with closed-loop points?

- Loyalty / rewards points that can only be earned and redeemed inside a single merchant ecosystem are typically treated differently from virtual assets that can be freely transferred, traded or used as payment instruments outside that ecosystem.
- CBN’s Non-Security Virtual Assets Regulations (issued Nov 2025 / effective context 2026) and SEC’s digital-asset framework focus on issuance, exchange, custody and VASP activities for transferable digital assets.
- By keeping TOPASU Points internal and non-transferable between users (except via platform-controlled redemption), the MVP reduces immediate VASP / token-issuer obligations.

## Payments

- Collecting or facilitating payments for fuel requires either:
  - Partnership with a licensed Payment Service Provider (PSSP / MMO / etc.), or
  - Obtaining the appropriate CBN licence yourself.
- The backend uses a **Payment Adapter** interface so a licensed partner can be plugged in without rewriting the rewards or fuel engines.

## Future Token Phase

Only after:
1. Working rewards economy and merchant traction,
2. Proper legal classification opinion (CBN / SEC as applicable),
3. Capital, AML/CFT, custody and governance readiness,

…should a transferable TOPASU Token (TPSU) be considered. Architecture already isolates this behind a Token Service layer.

## Recommended next compliance steps

- Engage counsel familiar with CBN PSP licensing and the Virtual Asset coordination framework.
- Map exact activities (rewards only vs payments vs any future token).
- If payments are in scope, begin discussions with licensed PSPs or prepare licence application materials.
- Keep clear audit trails (already designed into the ledger and audit_logs tables).
