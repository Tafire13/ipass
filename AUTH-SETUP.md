# Authentication setup

IPASS supports two sign-in paths:

1. **Email + password** — accounts are stored in Supabase (`public.users`) and redirected to `/home` after sign-in.
2. **Google Workspace** — optional, accepts only verified `@msu.ac.th` accounts.

## How email/password sign-in works

- `POST /api/register` validates the payload and calls the Supabase RPC `ipass_register`.
- `ipass_register` hashes the password with bcrypt **inside PostgreSQL** (`pgcrypto`) and inserts a `STUDENT` row. The hash never leaves the database.
- NextAuth's `credentials` provider calls `ipass_login`, which compares the password inside PostgreSQL and returns the account (id, email, fullname, role) on success. Invalid credentials return `null`.
- The session is a signed JWT cookie handled by NextAuth; `getServerSession` on the server and `requireUser()` in `app/home` protect the authenticated pages.

### Database security model

- All 13 tables from `database/schema.sql` have **RLS enabled with no policies**, and direct table grants are revoked from `anon`/`authenticated`. The publishable key therefore cannot read or write tables — including `users.password_hash`.
- The publishable key can only execute `public.ipass_register(...)` and `public.ipass_login(...)`. Both are `SECURITY DEFINER` with `search_path = ''`.
- Table reads/writes for the rest of the application will need explicit policies (or a server-side service-role key) when those features are built.

### Verification performed

- Register → `201`, duplicate email → `409 email_exists`, non-MSU email → `400 invalid_email`.
- Login with correct credentials → redirect to `/home`; wrong password → `401 CredentialsSignin`.
- `GET /home` without a session → `307 /login`; with a session → `200`.
- Direct `GET /rest/v1/users` with the publishable key → `401 permission denied`, so password hashes are not exposed through the API.

## Google Cloud Console (optional)

Create an OAuth client with application type **Web application**. Add these authorized redirect URIs:

- Local development: `http://localhost:3000/api/auth/callback/google`
- Production: `https://<your-domain>/api/auth/callback/google`

The `hd=msu.ac.th` authorization parameter only guides account selection. Access is enforced again on the server using Google's verified profile claims.

## Local environment

Copy `env.example` to `.env.local` and fill in:

| Variable | Purpose |
| --- | --- |
| `NEXTAUTH_SECRET` | Signs the session JWT. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `NEXTAUTH_URL` | Base URL of the app (e.g. `http://localhost:3000`) |
| `SUPABASE_URL` | Project URL, e.g. `https://<project-ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable/anon key. Keep it server-side; never prefix with `NEXT_PUBLIC_` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Only needed for the Google button |

Keep `.env.local` private and never commit it. Restart the dev server after changing environment values.

## Applying the database migration

The initial schema and the auth functions live in `database/migrations/20261210_0001_init_schema_and_auth.sql`. Apply it to a new Supabase project (SQL editor or the Supabase MCP `apply_migration` tool) before starting the app.
