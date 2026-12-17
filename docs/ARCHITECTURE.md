# TOPASU Architecture

## High-level components

1. **Customer Mobile App** (Expo)
   - Home, Wallet (Points + Fuel Credit), Scan QR, Buy Fuel, Stations map, History, Profile

2. **Merchant / Station App** (Expo or Web)
   - Create transaction, confirm payment, issue rewards view, daily sales

3. **Admin / Fleet Portal** (Next.js)
   - Users, Stations, Pumps, Reward rules, Promotions, Settlements, Fraud alerts, Fleet vehicles & limits

4. **Backend API** (Node + TypeScript)
   - Auth, Stations, Fuel transactions, Payments adapter, Rewards engine, Wallet, Redemption, Admin, Fleet

5. **Data layer**
   - PostgreSQL (source of truth + ledger)
   - Redis (sessions, rate limits, caching – planned)

6. **Future Token Service**
   - Separate module that can mint / burn / transfer under regulatory controls
   - App never talks directly to a blockchain

## Transaction flow (happy path)

1. Customer opens app → selects station / scans QR (Station ID + Pump ID).
2. Amount / litres confirmed.
3. Backend creates `FuelTransaction` in `PENDING`.
4. Payment service creates payment intent via licensed PSP adapter.
5. Customer pays (bank transfer / card / wallet where permitted).
6. Webhook / verification marks transaction `PAID`.
7. Rewards engine evaluates rules → writes `REWARD_EARNED` ledger entries.
8. Customer balance updates (computed from ledger).
9. Optional later: customer redeems points → `REWARD_REDEEMED` + Fuel Credit increase.

## Ledger principle

Never store only a mutable balance.

```
Current TOPASU Points = SUM(ledger.amount) WHERE type in reward types AND status = valid
```

Every change is an auditable row.

## Security basics (MVP)

- JWT auth + short-lived tokens
- OTP for phone verification
- Role-based access (CUSTOMER, MERCHANT, ADMIN, FLEET_MANAGER)
- Idempotency keys on payment & reward creation
- Rate limiting hooks
- Audit log table for sensitive actions
- Risk score calculation on every fuel transaction

## Scalability notes

- Stateless API servers
- Ledger is append-only (easy to scale reads with materialized balances later)
- Stations and reward rules are cacheable
