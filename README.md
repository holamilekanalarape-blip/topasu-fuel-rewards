## Working product

The runnable TOPASU Fuel app (customer wallet, station desk, fleet, control center) lives in [`apps/fuel-app`](apps/fuel-app).

```bash
cd apps/fuel-app
npm install
npm run dev
```

It is a TanStack Start app with a Postgres ledger (PGLite locally, Neon when `DATABASE_URL` is set). Points stay closed-loop. The token layer is not launched.

The folders `apps/web`, `apps/mobile`, and `backend` are the earlier scaffold. `apps/fuel-app` is the build to demo.

# TOPASU Fuel Rewards Platform

**Fuel purchases → Rewards → Wallet → Fuel redemption → Merchant ecosystem**

TOPASU is a Nigerian fuel-commerce platform that starts as a **closed-loop loyalty & rewards system** (internal TOPASU Points). Blockchain capability is designed into the architecture from day one, but **no freely tradable cryptocurrency is issued at launch**. This approach keeps the MVP simpler and aligns with current Nigerian regulatory realities (CBN payment systems rules and SEC digital-asset framework).

> **Important**: This is an MVP / prototype for demonstration and further development. Real payment processing, customer fund holding, or token issuance requires appropriate CBN PSP licensing (or partnership with a licensed PSP) and, for any public digital asset, the relevant SEC / CBN pathways.

## Core Value Proposition

1. Customer buys fuel at a participating station (QR scan or app flow).
2. Payment is processed via licensed PSP / bank channels.
3. Customer earns **TOPASU Points** (internal ledger only).
4. Points can later be redeemed for fuel credit / discounts inside the TOPASU ecosystem.
5. Stations and fleets get dashboards, analytics, and settlement views.

**1 TOPASU Point** starts as an internal rewards unit, **not** a speculative cryptoasset.

## Architecture Overview

```
                    TOPASU PLATFORM
                          │
        ┌─────────────────┼─────────────────┐
        │                 │                 │
     CUSTOMER          MERCHANT          ADMIN
        │                 │                 │
        ▼                 ▼                 ▼
   Mobile App       Station App       Admin / Fleet Portal
   (Expo RN)        (Expo / Web)      (Next.js)
        │                 │                 │
        └─────────────────┼─────────────────┘
                          │
                    TOPASU API (Node + TS)
                          │
       ┌──────────────────┼──────────────────┐
       │                  │                  │
   Payments           Rewards Engine      Fuel Engine
   (PSP adapter)      (Ledger)            (Stations/Pumps)
       │                  │                  │
       └──────────────────┼──────────────────┘
                          │
                   PostgreSQL + Redis
                          │
                Optional Blockchain Adapter
                (Phase 2 – regulated path)
```

## MVP Scope (Version 1 – What is included)

- User registration / OTP login (skeleton)
- Station locator (mock data)
- QR-based fuel transaction flow
- Payments service interface (ready for licensed PSP integration)
- Rewards engine with configurable rules
- Double-entry style reward ledger (never just `user.points = X`)
- Wallet views: TOPASU Points + Fuel Credit
- Redemption flow
- Transaction history
- Merchant / Station dashboard skeleton
- Admin command-center skeleton
- Fleet account stubs
- Fraud / risk scoring hooks
- Full database schema
- Clear regulatory & next-steps notes

**Not included in this MVP** (intentionally):
- Live bank/card processing (requires licensed partner)
- Publicly tradable token or on-chain minting
- Full production KYC / AML stack

## Tech Stack

| Layer              | Choice                          |
|--------------------|---------------------------------|
| Mobile             | React Native + Expo             |
| Web (Admin/Merchant/Fleet) | Next.js (App Router)     |
| Backend            | Node.js + TypeScript + Express  |
| ORM / DB           | Prisma + PostgreSQL             |
| Cache / Sessions   | Redis (planned)                 |
| Auth               | JWT + OTP (phone)               |
| Payments           | Adapter interface → licensed PSP |
| Future Token       | Chain-agnostic adapter layer    |

## Project Structure

```
topasu-fuel-rewards/
├── apps/
│   ├── mobile/          # Expo React Native customer + merchant app
│   └── web/             # Next.js admin / merchant / fleet portals
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   ├── services/    # rewards, payments, fuel, fraud
│   │   ├── middleware/
│   │   └── index.ts
│   ├── prisma/
│   │   └── schema.prisma
│   └── package.json
├── docs/
│   ├── ARCHITECTURE.md
│   ├── REGULATORY-NOTES.md
│   ├── API.md
│   └── ROADMAP.md
├── scripts/
└── README.md
```

## Quick Start (Local)

### Prerequisites
- Node.js 20+
- PostgreSQL
- (Optional) Redis
- Expo CLI for mobile

### Backend
```bash
cd backend
npm install
cp .env.example .env          # set DATABASE_URL
npx prisma migrate dev
npx prisma db seed            # optional demo data
npm run dev                   # http://localhost:4000
```

### Web Admin
```bash
cd apps/web
npm install
npm run dev                   # http://localhost:3000
```

### Mobile
```bash
cd apps/mobile
npm install
npx expo start
```

## Key Design Decisions

1. **Internal points only at launch** – Avoids premature VASP / digital-asset obligations.
2. **Proper ledger** – Every reward is an immutable ledger entry; balance = sum of valid entries.
3. **Payment adapter pattern** – Backend never assumes it can hold customer funds; it talks to a licensed PSP.
4. **Blockchain adapter (future)** – App → Backend → Token Service → Chain. Easy to swap chains later.
5. **Fraud hooks from day one** – Risk scoring on location, frequency, amount, device.

## Regulatory Posture (Nigeria – 2026 context)

- Closed-loop loyalty points that can only be used inside the TOPASU merchant network are generally treated differently from freely transferable virtual assets.
- Any activity that involves issuing, transferring, custodying or exchanging digital assets may bring CBN Non-Security Virtual Asset rules and/or SEC digital-asset rules into scope.
- Payment initiation / processing requires appropriate CBN PSP licensing or partnership with a licensed entity.
- This repo intentionally keeps the token layer as a future, regulated module.

See `docs/REGULATORY-NOTES.md` for more detail (not legal advice).

## Submission / Demo Notes

This repository is structured so you can:
- Show the architecture and data model clearly
- Demonstrate the rewards ledger logic
- Walk through customer → station → reward → redemption journeys
- Explain the phased approach (Rewards → Fleet → Energy Trading → regulated Token)

## License

Private / proprietary for TOPASU project use. Update as needed.

---
Built for rapid demonstration and iterative development.
