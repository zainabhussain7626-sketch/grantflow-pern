# Deployment guide

GrantFlow has three parts to deploy: **PostgreSQL**, the **backend** (Node/Express) and the **frontend** (React). A free setup that works well:

| Part | Service | Notes |
|---|---|---|
| PostgreSQL | Neon (neon.tech) or Render PostgreSQL | Copy the connection string |
| Backend | Render Web Service | Root directory `backend` |
| Frontend | Vercel or Netlify | Root directory `frontend` |

## 1. Database (Neon)
1. Create a project and a database named `grantflow`.
2. Copy the connection string, for example `postgres://user:pass@ep-xyz.neon.tech/grantflow?sslmode=require`.

## 2. Create the tables and demo data (once)
On your own computer, with the Neon string:
```
cd backend
npm install
set DATABASE_URL=postgres://...      (Mac/Linux: export DATABASE_URL=postgres://...)
set DB_SSL=true                      (Mac/Linux: export DB_SSL=true)
npm run setup
```
`npm run setup` drops and recreates all tables, then seeds demo users. Use `npm run migrate` (no `--reset`) to create tables only.

## 3. Backend on Render
1. New > Web Service > connect your GitHub repository.
2. Root directory: `backend`. Build command: `npm install`. Start command: `node server.js`.
3. Environment variables: `DATABASE_URL`, `DB_SSL=true`, `JWT_SECRET` (long random string), `CLIENT_URL` (your frontend URL, set after step 4), `NODE_ENV=production`.
4. Deploy and open `https://YOUR-API.onrender.com/api/health`. It should return `success: true`.

Uploaded files are stored on the server disk (`UPLOAD_DIR`). Render's free tier disk is temporary, so for a real deployment attach a Render Disk or switch to cloud storage (S3 or Cloudinary) in `src/routes/proposals.js`.

## 4. Frontend on Vercel
1. Import the repository. Root directory: `frontend`. Framework: Vite. Build command `npm run build`, output `dist`.
2. Environment variable: `VITE_API_URL=https://YOUR-API.onrender.com` (no trailing slash, no `/api`).
3. Deploy. Copy the frontend URL into the backend's `CLIENT_URL` and redeploy the backend.
`vercel.json` and `public/_redirects` already make page refreshes work.

## 5. Single-server option
Build the frontend (`cd frontend && npm run build`) and run the backend. It serves `frontend/dist` itself, so one Render service is enough (build command: `cd ../frontend && npm install && npm run build && cd ../backend && npm install`).

## 6. Checks after deployment
- `/api/health` returns success.
- Sign in as `admin@grantflow.test` / `Passw0rd!` and change the demo passwords or remove demo users before sharing the link.
- Upload a document and download it.
