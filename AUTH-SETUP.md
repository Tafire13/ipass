# Authentication setup

IPASS supports two sign-in paths:

1. **Student number + password** — accounts are stored in Supabase (`public.users`) and redirected to `/home` after sign-in. The identifier field also accepts the university email, but the sign-in screen asks for the 11-digit student number.
2. **Google Workspace** — optional, accepts only verified `@msu.ac.th` accounts.

## How Google sign-in works

- The Google provider requests `hd=msu.ac.th` (account picker hint) and `prompt=select_account`.
- The NextAuth `signIn` callback rejects any profile that is not **verified** or does not end in `@msu.ac.th`, and rejects a mismatched `hd` claim. Unauthorized accounts are redirected to `/login?error=AccessDenied`.
- After the domain check, `ipass_google_signin` links the Google subject to `public.users`:
  - looks up by `google_sub`, then by email;
  - creates a `STUDENT` row on first sign-in (email, google_sub, display name, `last_login_at`);
  - links `google_sub` to an existing password account with the same email;
  - rejects `SUSPENDED` accounts.
- The database `user_id` and `role` are written into the JWT, so `/home` shows the same identity for Google and password users.

Requested scope is `openid email profile`; the callback URL is `http://localhost:3000/api/auth/callback/google` in development.

## How student number / password sign-in works

- The sign-in and sign-up screens live at `/login` and `/register` and share `app/auth-page.tsx` + `app/auth.css`.
- `POST /api/register` validates the payload (`@msu.ac.th` email, 11-digit student number, password 8–72 chars, full name) and calls the Supabase RPC `ipass_register`.
- `ipass_register` hashes the password with bcrypt **inside PostgreSQL** (`pgcrypto`) and inserts a `STUDENT` row. The hash never leaves the database.
- NextAuth's `credentials` provider calls `ipass_login`, which looks the account up by **student number or email**, compares the password inside PostgreSQL, and returns the account (id, email, fullname, role) on success. Invalid credentials return `null`.
- The session is a signed JWT cookie handled by NextAuth; `getServerSession` on the server and `requireUser()` in `app/home` protect the authenticated pages.

### Signed-in users cannot return to the auth pages

- `/login` and `/register` are dynamic server components guarded by `redirectSignedInUser()` (`app/auth-guard.ts`): when a session exists they answer `307` to `/home`, so a refresh, bookmark, or typed URL cannot reopen the form.
- The auth form also re-checks `/api/auth/session` on mount and on `pageshow` (`event.persisted`), covering the browser's back/forward cache, which can restore the old login HTML without a request.
- Successful sign-in replaces the history entry instead of pushing a new one: credentials use `router.replace("/home")`, and the Google button asks NextAuth for the authorize URL and navigates with `window.location.replace()`. The back button therefore cannot return to `/login`.
- Logging out (`signOut({ callbackUrl: "/login" })`) removes the cookie first, so the login page opens normally afterwards.

### Database security model

- All 13 tables from `database/schema.sql` have **RLS enabled with no policies**, and direct table grants are revoked from `anon`/`authenticated`. The publishable key therefore cannot read or write tables — including `users.password_hash`.
- The publishable key can only execute `public.ipass_register(...)` and `public.ipass_login(...)`. Both are `SECURITY DEFINER` with `search_path = ''`.
- Table reads/writes for the rest of the application will need explicit policies (or a server-side service-role key) when those features are built.

### Verification performed

- Google authorize URL checked locally: `client_id` present, `hd=msu.ac.th`, `prompt=select_account`, `redirect_uri=http://localhost:3000/api/auth/callback/google`, scope `openid email profile`.
- `ipass_google_signin` tested through the REST API: first call creates the account, second call returns the same `user_id`, non-MSU email → `invalid_email`, missing subject → `missing_google_sub`. A real browser end-to-end sign-in still needs an actual `@msu.ac.th` Google account.
- Register (new student) → `201`; bad student number → `400 invalid_student_no`; duplicate student number → `409 student_no_exists`; duplicate email → `409 email_exists`; non-MSU email → `400 invalid_email`; short password → `400 weak_password`.
- Login with the student number → redirect to `/home`; login with the university email also works; wrong password → `401 CredentialsSignin`.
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

The initial schema and the auth functions live in `database/migrations/20261210_0001_init_schema_and_auth.sql`. Google account linking is added by `20261210_0002_google_signin.sql`, and `20261210_0003_login_identifier.sql` makes `ipass_login` accept a student number or an email. Apply them in order to a new Supabase project (SQL editor or the Supabase MCP `apply_migration` tool) before starting the app.
