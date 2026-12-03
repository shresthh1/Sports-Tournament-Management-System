# Fieldhouse Tournament Management

A prototype sports tournament management system based on the supplied SRS, SPMP, and functional-requirements document. It has a Next.js dashboard in `frontend/` and an Express REST API with a local SQLite database in `backend/`.

## Requirements

- Node.js 22.5 or newer (the backend uses the built-in `node:sqlite` module)
- npm

## Run locally

1. In `backend/`, install dependencies with `npm install`. Copy `.env.example` to `.env`, choose a private `JWT_SECRET` of at least 32 characters, and change `ADMIN_PASSWORD`.
2. Start the API with `npm run dev`. The first run creates `backend/data/tournament.sqlite` and seeds example tournaments and matches.
3. In `frontend/`, install dependencies with `npm install`. Copy `.env.local.example` to `.env.local`.
4. Start Next.js with `npm run dev` and open `http://localhost:3000`.

The local `backend/.env` is ignored by Git and contains development-only values. Replace them before use outside a local demo. Never commit `.env` files or real provider credentials.

## REST API

All routes are prefixed with `/api`; request and response bodies use JSON unless noted.

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | API health check |
| POST | `/auth/register` | Public | Create a team-manager account |
| POST | `/auth/login` | Public | Sign in and receive a bearer token |
| GET | `/auth/me` | Signed in | Read the current account |
| GET | `/dashboard` | Public | Dashboard counts, tournaments, and fixtures |
| GET, POST | `/tournaments` | Read: public; write: admin/organizer | List and create tournaments |
| PATCH, DELETE | `/tournaments/:id` | Admin/organizer | Update or remove a tournament |
| GET | `/teams` | Public | List teams |
| POST | `/teams` | Admin/organizer/team manager | Register a team to a tournament |
| GET | `/players` | Public | List players (`?teamId=ID` optional) |
| POST | `/players` | Admin/organizer/team manager | Register a player on a team |
| DELETE | `/players/:id` | Admin/organizer/team manager | Remove a player |
| GET | `/matches` | Public | List fixtures (`?tournamentId=ID` optional) |
| POST | `/matches` | Admin/organizer | Schedule a match |
| PATCH | `/matches/:id/score` | Admin/organizer/referee | Update a score (`status`: `Live` or `Completed`) |
| GET | `/reports/standings?tournamentId=ID` | Public | Calculate standings (3 points per win, 1 per draw) |
| GET | `/reports/overview.csv` | Public | Download tournament/team overview |
| GET | `/reports/:tournamentId/standings.csv` | Public | Download tournament standings |

Send protected requests with `Authorization: Bearer <token>`. The bootstrap administrator comes from `ADMIN_EMAIL` and `ADMIN_PASSWORD`; public registration can only create team-manager accounts. Sign in at `/login` to use the tournament, team/player, fixture, score, and standings management workspace at `/manage`.

## Environment variables

Backend configuration belongs in `backend/.env`; the browser-visible API base URL belongs in `frontend/.env.local`. Environment files configure secrets and service connections; they are not where application route names go.

- `PORT`, `FRONTEND_ORIGIN`, `SQLITE_FILE`: API port, allowed web origin, and database file.
- `JWT_SECRET`, `JWT_EXPIRES_IN`: token signing key and session lifetime.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`: initial organizer/admin account.
- Optional future integrations: `UPI_PROVIDER`, `UPI_MERCHANT_ID`, `UPI_API_KEY`; `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`; or `SMS_PROVIDER`, `SMS_API_KEY`. No payment, email, or SMS provider has been selected or connected in this prototype; add credentials only after choosing one.

## Prototype notes

Demo fixtures use fictional teams and sample dates; replace or remove them before real use. SQLite is intended for a local academic prototype. Use a managed database, HTTPS, secure secret storage, backups, rate limiting, and a production payment provider before deployment with real users or payments.
