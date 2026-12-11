# Funded Quotex

A responsive funding-plan and payment-review website with a Next.js/React frontend and an Express/MongoDB API.

## Project layout

- `frontend/` — Next.js 14, React, TypeScript, responsive interface
- `backend/` — Express API, MongoDB/Mongoose models, password hashing, session cookies, admin review routes
- `documentation/` — setup and API reference

## Requirements

- Node.js 20.9+
- MongoDB Community Server or a MongoDB Atlas database
- npm

## Run in Visual Studio Code

1. Open this folder in VS Code.
2. Start MongoDB locally, or create a MongoDB Atlas database.
3. Copy `backend/.env.example` to `backend/.env`. Set `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, and a private `ADMIN_EMAIL` / `ADMIN_PASSWORD` (minimum 12 characters).
4. Review the wallet addresses in `backend/src/config/wallets.ts` and replace them with addresses you control before accepting payments.
5. In a VS Code terminal:

   ```powershell
   cd backend
   npm install
   npm run dev
   ```

6. Open a second terminal:

   ```powershell
   cd frontend
   Copy-Item .env.example .env.local
   npm install
   npm run dev
   ```

7. Open `http://localhost:3000`. Sign in to the admin panel using the credentials configured in `backend/.env`.

The admin account is created on the first successful backend startup and is never reset on later startups. Keep the environment file private.

## Important

The supplied BEP20 and ERC20 examples currently contain the same address. Confirm that each address is yours and supports the selected chain before deployment. An administrator must independently verify each transaction on the correct blockchain before approving it. Submitting a transaction hash alone never activates an account. Do not configure private keys or seed phrases in this application.

Funded Quotex is an independent project and is not affiliated with or endorsed by Quotex. This sample does not provide trading execution, investment advice, or guaranteed returns. Crypto transfers are irreversible. Review applicable legal, consumer-protection, and financial requirements before deploying or accepting funds. Use HTTPS, a managed database, strong unique secrets, and appropriate operational controls in production.
