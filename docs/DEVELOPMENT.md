# LifeOS — development

## Run it locally

Requirements: Node 22+, pnpm 10, Docker Desktop (local Supabase runs in Docker; the app itself doesn't).

```bash
pnpm install
npx supabase start            # Postgres, Auth and API on ports 55320–55329; applies migrations
npx supabase status -o env    # copy API_URL, ANON_KEY and SERVICE_ROLE_KEY into .env.local
cp .env.example .env.local    # then fill in the three values
pnpm dev                      # http://localhost:3000
```

The ports are 553xx rather than Supabase's default 543xx because Windows/Hyper-V reserves 54317–54416 on this machine (`netsh interface ipv4 show excludedportrange protocol=tcp`).

Email confirmation is off locally, so sign-up signs you straight in. To reset the database: `npx supabase db reset`.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm typecheck` | `tsc --noEmit`, strict |
| `pnpm lint` | ESLint (Next + TypeScript rules) |
| `pnpm test` | Vitest: engine unit tests, a 4-year lifecycle simulation, and DB integration tests |
| `pnpm test:db` | Only the DB integration tests (needs `supabase start`; skipped automatically otherwise) |
| `pnpm e2e` | Playwright journey (needs `supabase start`, `.env.local`, and `npx playwright install chromium` once) |
| `pnpm build` | Production build |

## Architecture

```
src/game-engine/   Pure, deterministic TypeScript. No React, no IO. All rules live here.
src/content/       Content as code: world, NPCs, courses, careers, events, achievements.
src/features/      View models: engine state → serialisable screen data.
src/server/        Server-only: repository (Supabase), game service, rate limiting, schemas.
src/app/           Next.js routes. Server components read; one server action (`act`) writes.
src/components/    UI. Client components send intent only.
supabase/          Migrations (schema, RLS, commit RPC).
tests/             integration (real Postgres) and e2e (Playwright).
```

**The action loop.** The browser sends `act(saveId, intent, idempotencyKey)`. The server verifies the user, rate-limits, returns the stored result if that key was already applied, loads the save through the user's RLS-scoped client, runs `performAction` on a copy of the state, diffs changed rows, and calls `commit_game_state` — one transaction that checks the save's version and ownership, upserts rows, and logs the action. A version conflict (another tab) re-simulates once on fresh state.

**Determinism.** Randomness comes from a seeded RNG whose counter is stored in the save, so a retried request can't re-roll an outcome.

**Time.** Day 0 is Monday 1 September 2031. Weekly, monthly, term and yearly ticks run when time advances, so there is no cron.

**Careers.** Each track has its own mechanic: software sprints, consulting engagements (judged on the weakest of rigor, deliverables and client trust), shifts and research. To add a career, add a `TrackDef` + `PositionDef`s in `src/content/careers.ts`, and a mechanic branch in `careers.ts` if it plays differently.

## AI narrative

`src/game-engine/narrative.ts` defines `NarrativeProvider`. The default template provider uses each NPC's dialogue bank and needs no key. An AI provider may only *phrase* outcomes the engine has already decided — it receives the result, never decides it — and must fall back to templates on error or timeout. Register it with `setNarrativeProvider` on the server only.

## Character identity

Players can optionally choose a nationality, one or more cultural backgrounds, and a real-world hometown. These are stored as one `identity` jsonb column on `player_characters`; `null` means the player shared nothing, and every save created before the feature reads that way.

- **Data.** Countries are ISO 3166-1 codes from `i18n-iso-countries`, minus uninhabited territories, with CLDR display names (`Intl.DisplayNames`) and a few overrides in `src/content/identity.ts`. Cities are a curated list of about 530 capitals and large cities in `src/content/cities.ts`. That module loads only when the hometown search opens, and any other place can be entered as a custom hometown. No paid or remote API is used.
- **Validation.** The shape lives in `identitySchema` (`src/content/identity.ts`), shared by onboarding and the server. The server then checks real country codes and that "dataset" cities exist (`src/server/identity.ts`). "Prefer not to say" stands alone, and free text is kept only when the player chose to self-describe.
- **No gameplay effect.** No rule reads identity. A test runs the same seed with different identities and asserts the lives are identical. Nothing is inferred from identity, names or hometowns.
- **Where it shows.** The My Life profile shows only what the player shared, and it can be edited there (an `identity` engine action that passes no time). The opening of My Story gets one sentence ("You grew up in Mumbai, India, and now you've moved to Larkhaven…"). Narrative providers receive the nationality and hometown as optional `NarrativeContext`, and never cultural background.
- **Flags.** Windows doesn't draw flag emoji, so `src/components/flag-polyfill.tsx` uses `country-flag-emoji-polyfill` to load a self-hosted, flag-only font (`public/fonts/TwemojiCountryFlags.woff2`) when the platform needs it. The flag graphics are from [Twemoji](https://github.com/jdecked/twemoji), © Twitter, Inc. and other contributors, licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Analytics and errors

`src/lib/analytics` is a provider-agnostic `track()` that sends no data anywhere by default (set `ANALYTICS_LOG=1` to log events). `src/lib/logging/logger.ts` emits structured JSON and exposes `captureException`, the seam for Sentry: install `@sentry/nextjs` and forward from there.

## Monetization

LifeOS is free to start, with a one-time unlock. There are no subscriptions, no energy timers, no paying to skip waits and no loot boxes.

- **Free:** the whole first year, meaning two terms, the first exams and the summer, with up to 2 lives. Three backgrounds are free.
- **Full game (`full_game`):** every later year, up to 6 lives and three more backgrounds. The catalogue lives in `src/content/products.ts`. Future one-time expansions get their own product keys.
- **Enforcement is server-side.** `public.entitlements` is readable by its owner through RLS, and only the service role can write it. `getAccess()` reads it, and the game service passes `{ fullGame }` into the engine. The engine refuses time-moving actions past day 364 and caps skips there (`src/game-engine/access.ts`). Life creation re-checks save slots and premium backgrounds.
- **The ask** appears at the end-of-year recap: on Today, which turns into a year-one recap when time stops, and under My Life's recaps. Guests save their progress first on `/unlock`, so a purchase always belongs to an account.
- **Payments aren't connected.** In development the unlock button grants `full_game` directly (`source = 'dev_grant'`). In production it shows "Purchases open soon" and grants nothing. To connect Stripe, create a one-time Checkout Session in `unlockFullGame`. Then add a webhook route that verifies the signature and calls `grantEntitlement(userId, "full_game", "purchase", session.id)`; the unique `external_ref` makes webhook replays harmless.
- **Price** is undecided: set `FULL_GAME_PRICE_LABEL` (e.g. `$9.99`) to show one on the button.
- **Analytics** for the funnel: `free_year_completed`, `unlock_viewed`, `unlock_requested`, `full_game_unlocked`.
