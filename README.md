# GrantFlow

Research Grant, Ethics Review, Budget and Publication Compliance Platform. PERN stack: **P**ostgreSQL, **E**xpress.js, **R**eact.js (Redux Toolkit), **N**ode.js.

```
grantflow/
├── backend/        Express REST API + PostgreSQL
│   ├── server.js
│   ├── sql/schema.sql            database schema
│   ├── scripts/                  migrate, seed, smoke-test, docs and Postman generators
│   ├── postman/                  Postman collection
│   └── src/  config, db, middleware/, routes/, services/, utils/
├── frontend/       React + Redux Toolkit (Vite)
│   └── src/  app/ (store), api/, features/ (slices + tabs), components/, pages/
└── docs/           SRS, ERD, data dictionary, API reference, user guide, deployment guide
```

## What you need
1. **Node.js 22 LTS or newer (22.12+)** (https://nodejs.org). Check with `node -v`.
2. **PostgreSQL 14 or newer** (https://www.postgresql.org/download). Remember the password you set for the `postgres` user.

## Setup (Windows PowerShell; Mac/Linux commands are in brackets)
### 1. Create the database
Open **SQL Shell (psql)** or run in a terminal:
```
psql -U postgres -c "CREATE DATABASE grantflow;"
```
(or create a database named `grantflow` in pgAdmin).

### 2. Backend (terminal 1)
```
cd backend
npm install
copy .env.example .env          (Mac/Linux: cp .env.example .env)
```
Open `backend/.env` and set `DATABASE_URL` with your password, for example `postgres://postgres:YOURPASSWORD@localhost:5432/grantflow`, and set `JWT_SECRET` to a long random text. Then:
```
npm run setup
npm start
```
`npm run setup` creates all tables and loads demo data. You should see `GrantFlow API running on http://localhost:3000`.

### 3. Frontend (terminal 2)
```
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173**.

### 4. Sign in (password for all accounts: `Passw0rd!`)
| Role | Email |
|---|---|
| Admin | admin@grantflow.test |
| Researcher | researcher@grantflow.test (also researcher2@) |
| Supervisor | supervisor@grantflow.test (also supervisor2@) |
| Reviewer | reviewer@grantflow.test (also reviewer2@) |
| Ethics reviewer | ethics@grantflow.test |
| Finance officer | finance@grantflow.test |

## Demonstrate the workflow
Admin publishes a call, researcher drafts and submits `Flood Mapping...` (already complete in the demo data), supervisor approves, admin assigns a reviewer, reviewer scores, admin awards, researcher submits ethics, ethics approves, finance releases an installment, researcher requests an expense, finance approves, researcher files milestones, reports and outputs, then closes the grant.

## Testing
With the backend running:
```
cd backend
node scripts/smoke-test.js
```
This runs 67 checks across authentication, access control, the whole grant workflow, finance rules, reports and the audit log. Import `backend/postman/GrantFlow.postman_collection.json` into Postman (log in as a role first; the token is saved automatically).

## Useful commands
| Command | Purpose |
|---|---|
| `npm run setup` (backend) | Drop and recreate tables, then load demo data |
| `npm run migrate` | Create tables only (if they do not exist) |
| `npm run seed` | Add demo data to an empty database |
| `npm run postman` | Regenerate the Postman collection and `docs/API.md` |
| `npm run build` (frontend) | Production build; the backend then serves it from port 3000 |

## Environment variables (`backend/.env`)
`PORT`, `DATABASE_URL`, `DB_SSL` (true for Neon/Render), `JWT_SECRET`, `JWT_EXPIRES`, `CLIENT_URL`, `UPLOAD_DIR`, optional `SMTP_*` for email. See `.env.example`. Frontend: `VITE_API_URL` only when the API is on another domain.

## Troubleshooting
| Problem | Fix |
|---|---|
| `password authentication failed for user "postgres"` | The password in `backend/.env` (`DATABASE_URL`) is wrong. Use the password you chose when installing PostgreSQL. If it has symbols such as `@ # / :` write them URL-encoded (`@` becomes `%40`). Edit `.env`, not `.env.example` |
| `Cannot connect to PostgreSQL` | Start the PostgreSQL service; check `DATABASE_URL` and the port (default 5432) |
| `database "grantflow" does not exist` | Create it (step 1) |
| `npm run setup` fails on permissions | Use a database owned by the user in `DATABASE_URL` |
| `better-sqlite3`/compile errors | Not used in this version. Use Node 22 LTS and run `npm install` again |
| Login says incorrect | Run `npm run setup` again, then use `Passw0rd!` (capital P, zero, exclamation mark) |
| Port 3000 or 5173 in use | Change `PORT` in `.env`, or stop the other program |

## Documentation
[SRS](docs/SRS.md) · [ERD](docs/ERD.md) · [Data dictionary](docs/DATA_DICTIONARY.md) · [API reference](docs/API.md) · [User guide](docs/USER_GUIDE.md) · [Deployment guide](docs/DEPLOYMENT.md)

## Honest limits
- The similarity check is a placeholder (word overlap) for a plagiarism API.
- Uploaded files live on the server disk; use cloud storage for production hosting.
- Screenshots, the GitHub repository with commits from every member, and deployment must be done by your group (see `docs/DEPLOYMENT.md`).
