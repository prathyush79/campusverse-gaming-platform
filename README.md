# Campusverse — YOUR CAMPUS. YOUR GAMES. YOUR COMPETITION.

Chess and Hand Cricket for college students (Release 1).

## Stack
Next.js (App Router, TypeScript) · Tailwind CSS · PostgreSQL via Drizzle ORM · chess.js · custom session auth.
The deployment environment provides PostgreSQL + Next.js, so the role Supabase would play is filled by Postgres and
Next route handlers: trusted game logic lives in `src/lib/server`, and clients poll the authoritative match state.

## Modules
- `src/lib/server/auth.ts` – scrypt passwords, hashed session tokens (httpOnly cookie), rate limiting
- `src/lib/server/matches.ts` – shared match infrastructure (rooms, quick-match queue, challenges, rematch) + game actions
- `src/lib/chess/*` – chess helpers and computer engine (alpha-beta, 4 levels, runs in a Web Worker)
- `src/lib/cricket/engine.ts` – pure Hand Cricket rules engine (`wickets` per innings is configurable)
- `src/lib/server/settle.ts` – results, Elo (ranked Quick Match only), XP, achievements
- `src/lib/server/queries.ts` – leaderboards, history, profile, friends
- `src/app/api/*` – route handlers; `src/app/(app)` – tabbed app; `src/app/(game)` – full-screen games

## Rules enforced on the server
Every chess move is replayed and validated with chess.js against the stored move list; turn, ownership, stale-version
(`expectedVersion`) and finished-match checks apply; match rows are locked (`SELECT … FOR UPDATE`) so simultaneous
requests cannot both be accepted. Clocks use server timestamps and timeouts are detected on the server. Hand Cricket picks
are hidden from the opponent until both are locked in. Computer/practice games never change ratings.

## College verification
Users on a college's institution email domain verify through an emailed link; others (or anyone who asks) go through
administrator approval at `/admin`. The first account created becomes the platform admin. Quick Match, rooms, friends and
college leaderboards require a verified account in the same college. No mail provider is bundled: links are logged on the
server and shown in the UI unless `MAIL_MODE=smtp` is set (wire your mailer into `deliverLink`).

## Environment
`DATABASE_URL` (required) · `SEED_COLLEGE_NAME`, `SEED_COLLEGE_DOMAIN` (launch college) · `COOKIE_SECURE=1` (set on HTTPS hosts) · `MAIL_MODE`.
Schema: `npx drizzle-kit push`.
