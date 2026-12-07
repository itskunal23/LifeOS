# Deploying LifeOS (Supabase + Vercel)

Nothing has been deployed yet. These are the steps for you to run with your own accounts.

## 1. Supabase project

1. Create a project at supabase.com.
2. Link and push the schema:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
3. **Auth → URL configuration:** set Site URL to your production URL and add `https://<your-domain>/auth/callback` to the redirect URLs.
4. **Auth → Email:** keep "Confirm email" on in production. Users click the link, land on `/auth/callback`, and are signed in.
5. Copy from **Project Settings → API**: the project URL, the anon (publishable) key, and the service role (secret) key.

## 2. Vercel

1. Import the repository in Vercel (framework: Next.js, install command `pnpm install`).
2. Add environment variables for Production and Preview:
   | Name | Value | Exposure |
   | --- | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | project URL | public |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key | public |
   | `SUPABASE_SERVICE_ROLE_KEY` | service role key | **server only — never prefix with `NEXT_PUBLIC_`** |
3. Deploy, then sign up and create a life to smoke-test.

## Security notes

- Browsers can only `SELECT` their own rows (RLS on every table, no write policies). All writes go through `commit_game_state`, which only `service_role` can execute and which rechecks save ownership.
- The service role key is used only in `src/lib/supabase/admin.ts` (marked `server-only`).
- Rate limits (`src/server/rate-limit.ts`) are shared across serverless instances through the `rate_limits` table and the `rate_limit_hit` function (service role only, keys stored as SHA-256 hashes). If the database can't be reached, each instance falls back to its own in-memory limit and logs `rate_limit_fallback`. For volumetric attacks, also add Vercel Firewall rules on `/play/*` POSTs and the auth pages.
- Turn on Supabase's auth rate limits and CAPTCHA (Auth → Bot protection) before a public launch.

## Known limitations

- Only technology and business careers are playable. Other career families are listed as in development.
- No native app yet. The engine is framework-free TypeScript, so an iOS client can reuse it through the same server API.
