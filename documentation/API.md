# API reference

Base URL: `http://localhost:4000/api`

Protected endpoints use the HTTP-only session cookie issued during sign-in. Admin endpoints also require the `ADMIN` role.
Mutating requests must include the configured frontend `Origin`.

## Public

- `GET /health` — health status
- `GET /wallets` — public receiving addresses for BEP20 and ERC20
- `GET /plans` — the three fixed funding plans stored in MongoDB
- `POST /auth/register` — create an account (`name`, `email`, `password` of 10–72 UTF-8 bytes)
- `POST /auth/login` — authenticate (`email`, `password`)

## Authenticated user

- `POST /auth/logout` — clear session cookie
- `GET /auth/me` — current user
- `POST /payments` — create payment record (`planId`, `network`: `BEP20` or `ERC20`)
- `POST /payments/:id/transaction` — submit an EVM transaction hash
- `GET /dashboard` — own payment history and account activation state

## Administrator

- `GET /admin/overview` — registered users and payment submissions
- `PATCH /admin/payments/:id` — review payment (`status`: `Approved` or `Rejected`)

Only pending payments with a submitted hash can be reviewed. Approval records an active funded-account status atomically in the payment record. The administrator must verify the transfer independently; hashes submitted by users are not verified automatically.
