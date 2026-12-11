# Setup and operations

## Requirements

- Node.js 20.9+
- MongoDB Community Server or MongoDB Atlas
- npm

## Configure the API

Copy `backend/.env.example` to `backend/.env` and set:

- `MONGODB_URI` — MongoDB connection string
- `JWT_SECRET` — at least 32 random characters
- `ADMIN_EMAIL` — private owner login email
- `ADMIN_PASSWORD` — initial admin password, at least 12 characters
- `FRONTEND_URL` — exact frontend origin permitted by CORS and mutation-origin checks (no trailing slash)

The server creates the three fixed funding plans and the configured administrator if they do not exist. It does not overwrite existing plans or reset the admin password on restart. If the configured email is already a regular user, startup stops rather than silently granting privileges.

Wallet addresses are stored centrally in `backend/src/config/wallets.ts`. Update both values to owner-controlled addresses and confirm the chain and address before receiving transfers. The supplied examples are the same address for both networks.

## Run locally in VS Code

Backend terminal:

```powershell
cd backend
npm install
npm run dev
```

Frontend terminal:

```powershell
cd frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

Visit `http://localhost:3000`. The API listens at `http://localhost:4000`.

## Security and operations

- Passwords use bcrypt hashing; sessions use signed HTTP-only, SameSite cookies.
- The administrator must confirm each transaction on the correct blockchain before approval. A transaction hash is only a user-provided reference and is not proof of payment.
- Approval updates the payment and its embedded funded-account status together. Only approved payments have an active funded account.
- Private keys and seed phrases are not used or stored.
- For deployment, use HTTPS, a restricted database account, secrets management, database backups, rate/abuse monitoring, and a reviewed payment-verification procedure. Set `NODE_ENV=production` and configure the exact frontend origin. Production cookies use `SameSite=None; Secure` for split frontend/API origins; unsafe API methods reject requests from other origins.

This independent project is not affiliated with or endorsed by Quotex. It makes no promise of profit or trading results. Consult qualified counsel about the rules that apply before operating a real financial service.
