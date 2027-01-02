# Jamadar Motors

Jamadar Motors is a React and Express application for a spare parts catalog, customer accounts, inventory, purchases, GST sales, estimates, quotations, payments, expenses, and reporting. MongoDB is the persistent store. All prices in the API and database are stored as integer paise.

## Requirements

- Node.js 22 or newer
- MongoDB Atlas, or a local MongoDB replica set (transactions require a replica set)
- PowerShell on Windows

## Local setup

1. Install dependencies and create a private environment file:

   ```powershell
   npm install
   Copy-Item server/.env.example server/.env
   ```

2. Edit `server/.env`. Set `MONGODB_URI` to an Atlas connection string or a local replica-set URI. The example local URI is `mongodb://127.0.0.1:27017/jamadar_motors?replicaSet=rs0`. Set long, unique values for both JWT secrets. Set `COOKIE_SECURE=false` for local HTTP development and `true` behind production HTTPS.

3. Start the API and Vite together:

   ```powershell
   npm run dev
   ```

   The API listens on `http://localhost:4000`, the frontend on `http://localhost:5173`, and the health endpoint is `http://localhost:4000/health`.

4. Initialize the first Admin. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` only in the current PowerShell process, then run:

   ```powershell
   $env:ADMIN_NAME = 'Shop Administrator'
   $env:ADMIN_EMAIL = 'admin@example.com'
   $adminSecure = Read-Host 'Initial admin password' -AsSecureString
   $env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $adminSecure).Password
   npm run admin:init
   Remove-Item Env:ADMIN_PASSWORD, Env:ADMIN_EMAIL, Env:ADMIN_NAME
   ```

   The script creates an ADMIN only when that email is not already registered. It will not promote an existing PUBLIC account. If an Admin with that email already exists, it exits without changing the account.

To replace an existing Admin login while preserving audit history, set `ADMIN_OLD_EMAIL`, `ADMIN_NAME`, and `ADMIN_EMAIL`, enter the new password with `Read-Host -AsSecureString`, then run `npm run admin:replace`. The command updates that Admin account, rejects an email already in use, and revokes all of its existing sessions.

## MongoDB options

For Atlas, create a database user, allow the development machine's IP address in Network Access, and put the generated `mongodb+srv://` URI in `server/.env`. Use a separate least-privilege database user and network rules for production.

For a local Windows replica set, install MongoDB Community Server, start `mongod` with a data directory and replica set name `rs0`, then initialize it once in `mongosh`:

```javascript
rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })
```

Use `mongodb://127.0.0.1:27017/jamadar_motors?replicaSet=rs0` in the environment file. Docker is not required.

## Commands

```powershell
npm run dev       # API and frontend
npm run build     # production frontend bundle
npm test          # backend and frontend tests
npm run test:e2e  # Playwright Chromium browser tests
npm start         # API only; requires server/.env
npm run admin:init
```

The sign-in form lets a user select `PUBLIC` or `ADMIN`; Public customers confirm a six-digit email code after their password check before a session is issued. Codes expire after 10 minutes, allow five attempts, and can be resent after 30 seconds. Admins sign in with their password without email OTP. The API verifies the selected role against the stored account. Customer self-registration always creates a `PUBLIC` account. Create the first `ADMIN` with `npm run admin:init`. The Admin interface is at `/admin/dashboard`; public catalog routes are at `/products`. OpenAPI is available at `/api-docs` and `/api-docs.json`.

## Security and deployment notes

- Public registration always creates a PUBLIC account.
- Admin and customer APIs use HTTP-only access and refresh cookies; tokens are not stored in browser localStorage.
- Write requests require same-origin checks. Admin purchase and sale submissions require idempotency keys.
- Customer reads are scoped to the authenticated account; public serializers omit cost, supplier and exact-stock fields.
- Set `CLIENT_ORIGIN` and `PUBLIC_APP_URL` to the exact HTTPS frontend origin. Set `RESEND_API_KEY` and `EMAIL_FROM` for password reset delivery through the Resend HTTPS API. Production startup requires both Resend values and `COOKIE_SECURE=true`. For a Vercel frontend calling a Render API, use `COOKIE_SAME_SITE=none` with `COOKIE_SECURE=true`.
- The application requires MongoDB transactions for purchases, sales, returns, backup restore and quotation conversion, so a standalone MongoDB process is not supported. Excel import/export is Admin-only; import previews first and records stock changes in the movement ledger.
- Product image uploads are limited to JPEG, PNG and WebP. Files are stored under `server/uploads/products` in local development and served from `/uploads`. Keep that directory on persistent storage and include it in filesystem backups.

## Import the existing localStorage data

Export the old browser records to one JSON file with the top-level keys `items` (or `products`), `customers`, `purchases`, `sales`, `estimates`, `expenses`, `credits`, and `settings`. The tool accepts common field aliases such as `sku`/`code`, `stock`/`currentStock`, `unitPrice`/`sellingPrice`, and `date`/`saleDate`. Transaction line items must identify a product by its old `id`/`_id`/`productId` or SKU. A sample is in [docs/legacy-import.sample.json](docs/legacy-import.sample.json).

Run the read-only preview first, then apply after reviewing its counts and warnings:

```powershell
npm run migrate:legacy -- --file .\legacy-export.json
npm run migrate:legacy -- --file .\legacy-export.json --apply
```

The dry-run preview needs no database or deployment secrets. Applying the import needs a configured `server/.env` and an initialized Admin account. Relative export paths are resolved from the project folder. The importer stores a stable legacy ID on imported records so rerunning does not duplicate them. Products retain their current legacy stock. When the transaction history reconciles with that stock, the importer reconstructs opening stock and purchase/sale ledger movements; if the history cannot explain the reported stock without going negative, it records a dated stock baseline instead. Customer balances become opening credit ledger entries. Customer accounts are never linked automatically; use the Admin customer list to approve a link after the online account registers with the same email.

## Render API and Vercel frontend

Deploy the Express API as a Render web service and the React client as a Vercel project. Configure the Vercel client with `VITE_API_URL=https://<your-render-service>.onrender.com/api/v1`. On Render, set `CLIENT_ORIGIN` and `PUBLIC_APP_URL` to the deployed Vercel HTTPS origin, and set `COOKIE_SECURE=true` plus `COOKIE_SAME_SITE=none` so browser cookies work across the two hosts.

Password reset and Public sign-in email delivery use the Resend HTTPS API. Verify a sender domain in Resend, create an API key, then set `RESEND_API_KEY` and `EMAIL_FROM` on Render. Use a sender such as `Jamadar Motors <support@your-verified-domain.example>`; the address must belong to a domain verified in Resend. Never put the API key in Vercel client variables.

## Container deployment

The Docker image builds the React app and serves it with the API. Point `MONGODB_URI` at Atlas or another transaction-capable replica set, and set the production HTTPS origin, Resend settings, and strong JWT secrets in `server/.env`. The Compose service binds to localhost port 4000 for a TLS reverse proxy and mounts `./data/uploads` so uploaded product images survive container replacement.

```powershell
Copy-Item server/.env.example server/.env
# Edit server/.env with production values, then:
docker compose up -d --build
```

Terminate HTTPS at a reverse proxy and forward requests to `127.0.0.1:4000`. Do not use the example development secrets in a deployed environment.

Admin report exports are available as Excel and CSV from the Reports screen. CSV output protects text values that spreadsheet apps might otherwise treat as formulas.

See [docs/api.md](docs/api.md) for route groups and [PROJECT_STATUS.md](PROJECT_STATUS.md) for verified features and remaining work.
