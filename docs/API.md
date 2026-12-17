# TOPASU API (MVP endpoints)

Base URL: `http://localhost:4000/api/v1`

## Auth
- `POST /auth/register` – phone + basic profile
- `POST /auth/request-otp`
- `POST /auth/verify-otp` → JWT
- `GET /auth/me`

## Stations
- `GET /stations/nearby?lat=&lng=&radius=`
- `GET /stations/:id`
- `GET /stations/:id/pumps`

## Fuel Transactions
- `POST /fuel/quote` – preview amount / points
- `POST /fuel/transactions` – create PENDING transaction (QR or manual)
- `GET /fuel/transactions/:id`
- `POST /fuel/transactions/:id/confirm-payment` (internal / webhook path)

## Payments
- `POST /payments/create` – via adapter
- `POST /payments/webhook` – PSP callback (signature verified)

## Wallet & Rewards
- `GET /wallet` – points balance + fuel credit + recent ledger
- `GET /rewards/history`
- `POST /rewards/redeem` – points → fuel credit

## Merchant
- `POST /merchant/transactions`
- `GET /merchant/dashboard`
- `GET /merchant/stations`

## Fleet (stub)
- `GET /fleet/vehicles`
- `POST /fleet/vehicles`
- `GET /fleet/vehicles/:id/transactions`

## Admin
- `GET /admin/overview`
- `GET /admin/users`
- `POST /admin/reward-rules`
- `GET /admin/fraud-alerts`

All protected routes require `Authorization: Bearer <token>`.
