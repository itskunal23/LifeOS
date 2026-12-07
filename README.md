# LifeOS

**A life simulation that begins at eighteen.** You move into a dorm at Ashgrove University in the fictional harbour city of Larkhaven. From there it's up to you: which courses to take, who to become friends with, where to spend your hours and money, and which career to chase. And you live with how it turns out.

Every person, company, university and place in LifeOS is invented.

![Today screen](docs/screenshots/today.png)

---

## Contents

- [The game](#the-game)
- [Screens](#screens)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Security model](#security-model)
- [Deployment](#deployment)
- [Roadmap and limitations](#roadmap-and-limitations)
- [Credits](#credits)

---

## The game

| System | What it does |
| --- | --- |
| **Time** | Each day runs from 7am to midnight. Every action costs hours and energy. Quick actions, activities, major decisions and life decisions are distinct, and the big ones ask you to confirm. You can live day by day, or let a routine (balanced, focused, social, recharge) play out for a week or until the next milestone. |
| **Previews** | Before you act, you see the time, energy and money it costs, what it could improve, what could go wrong, and how certain it is. You never see guaranteed outcomes. |
| **University** | 43 courses across five majors. You choose 3–5 courses each term, and timetable clashes are checked. Attendance, coursework due every other Friday, and your understanding of the material decide your exam grades. The game tracks GPA, probation, the dean's list and graduation requirements. |
| **People** | 13 residents of Larkhaven have their own schedules, personalities, ambitions and life arcs. They change jobs, start companies and burn out whether or not you're there. They remember what you did, and relationships move from acquaintance to friend to close friend (or partner), or turn sour. |
| **Careers** | Each path plays differently. **Software:** sprint commitments and delivery. **Consulting:** client engagements, judged on your weakest area. **Service:** shifts. **Research:** lab findings. Applications go through screening, interview and offer. The game also has internships, return offers, quarterly reviews, raises, promotions and getting let go. |
| **Money** | A real ledger behind every balance: checking, savings, a credit card and student loans. Tuition, rent, phone bills, interest and paydays all post as transactions. |
| **Events** | 29 events triggered by context: orientation, roommate friction, midterms, career fairs, a hackathon, a laptop dying, a friend burning out, job offers and graduation. |
| **Social feed** | A fictional network where the people you know post about their lives. You can react and share your own milestones. |
| **My Story** | A timeline of your life, grouped by age and written from what actually happened. Each year gets a recap of how your net worth, friendships, GPA and skills changed. |
| **Where you're from** | You can choose a nationality from every country, one or more cultural backgrounds (or none), and the real-world city you grew up in, or type your own. All of it is optional and editable from your profile. It shapes your profile and the opening of your story, and never the gameplay. Everyone still moves to the fictional city of Larkhaven. |
| **Goals and achievements** | You pick up to three goals to steer by. Achievements come from living, not grinding. |
| **Free first year, one-time unlock** | The whole first year is free. At the end-of-year recap you can unlock the rest of the life once, which adds later years, careers and graduation, 6 save slots instead of 2, and three more backgrounds. There are no subscriptions, energy timers, pay-to-skip or loot boxes. |

## Screens

### Today
The day's schedule, decisions waiting on you, what you could do right now, who's here, and time controls.

![Today](docs/screenshots/today.png)

A new player's first decision, the evening before term starts:

![First evening](docs/screenshots/today-first-evening.png)

### Explore
Places across Larkhaven, with opening hours, travel time and fares, who's there now, activities and clubs.

![Explore](docs/screenshots/explore.png)

### Career
Current work (sprints, engagements, reviews), courses and the transcript, course registration, declaring a major, opportunities with requirement checks, applications and clubs.

![Career](docs/screenshots/career.png)

### Connect
Everyone you've met. You learn more about people as you get closer, and you can see what they remember about you, their own story so far, and your messages.

![Connect](docs/screenshots/connect.png)

![Feed](docs/screenshots/feed.png)

### My Life
My Story, the year-in-review recaps, money and the ledger, skills, temperament, goals and achievements.

![My Life](docs/screenshots/my-life.png)

### Getting started in the game
Sign up, then create a character in six short steps: your name; where you're from (an optional nationality, cultural background and real-world hometown, plus the circumstances you start out in); choosing between university offers; interests and an intended major; four moments from your childhood; and moving in.

![Landing](docs/screenshots/landing.png)

![Onboarding](docs/screenshots/onboarding.png)

### Mobile and dark mode
On phones the sidebar becomes bottom tabs. Dark mode follows your device setting.

<p>
  <img src="docs/screenshots/mobile-today.png" alt="Today on mobile" width="260" />
  <img src="docs/screenshots/mobile-my-life.png" alt="My Life on mobile" width="260" />
</p>

![Dark mode, Today](docs/screenshots/dark-today.png)

![Dark mode, Career](docs/screenshots/dark-career.png)

> Screenshots come from a real playthrough against a local database (`pnpm screenshots`); nothing is staged.

## How it works

```
Browser                     Server (Next.js)                         Supabase Postgres
───────                     ────────────────                         ─────────────────
click "Study"  ──intent──▶  act(saveId, intent, idempotencyKey)
                            1. verify user, rate-limit
                            2. already applied this key? → return stored result
                            3. load save via the user's RLS client  ◀── SELECT (own rows only)
                            4. performAction(state, intent)   ← pure game engine
                            5. diff changed rows
                            6. commit_game_state(...)  ──────────────▶ one transaction:
                                                                       version check, ownership
                                                                       check, upserts, action log
screen re-renders  ◀──────  result: headline, narrative, changes
```

- **Pure engine.** All game rules live in `src/game-engine`: plain TypeScript with no React, no IO and no network. It can be reused by a future native app.
- **Deterministic.** Randomness comes from a seeded generator whose counter is saved, so retrying a request can't re-roll an outcome.
- **The server decides.** The browser only sends what the player wants to do. Balances, outcomes and IDs from the client are never trusted.
- **No cron.** Weekly, monthly, term and yearly ticks run whenever time advances: NPC life arcs, bills, interest, grading and yearly snapshots.
- **AI-ready, not AI-dependent.** Narrative text comes from a provider interface. The default template provider needs no API key. An AI provider could only rephrase outcomes the engine has already decided.

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS v4 · Motion · Lucide · Zod · Zustand · React Hook Form · Supabase (Auth, Postgres, RLS) · Vitest · Playwright · ESLint

Typography is Newsreader (narrative), Geist (interface) and Geist Mono (numbers), with a warm paper-and-ink palette and a harbour-green accent.

## Getting started

Requirements: Node 22+, pnpm 10, and Docker Desktop. Docker only runs the local Supabase stack; the app itself doesn't run in Docker.

```bash
pnpm install
npx supabase start             # local Postgres + Auth on ports 55320–55329, applies migrations
npx supabase status -o env     # shows API_URL, ANON_KEY, SERVICE_ROLE_KEY
cp .env.example .env.local     # paste those three values in
pnpm dev                       # http://localhost:3000
```

The local ports are 553xx rather than Supabase's defaults because Windows/Hyper-V can reserve the 543xx range. Email confirmation is off locally, so sign-up signs you straight in.

## Testing

| Command | What it does |
| --- | --- |
| `pnpm typecheck` | Strict TypeScript check |
| `pnpm lint` | ESLint |
| `pnpm test` | Engine unit tests, a simulated four-year playthrough (ledger stays consistent, the player graduates), view-model tests, and database integration tests |
| `pnpm test:db` | Only the database tests: RLS isolation, blocked browser writes, atomic commits, idempotent replays, version conflicts, ownership checks, cascade deletes |
| `pnpm e2e` | Playwright journey: sign up → create a character → act → meet someone → advance time → grades → apply for a job → My Story |
| `pnpm screenshots` | Regenerates the screenshots in this README |
| `pnpm build` | Production build |

The database tests run SQL inside the local Supabase container and skip themselves if it isn't running. Playwright needs `npx playwright install chromium` once, plus a `.env.local`.

## Project structure

```
src/
  game-engine/    rules: actions, time, education, careers, finance, NPCs, relationships, events, story
  content/        content as code: world, NPCs, courses, careers, events, achievements
  features/       view models (engine state → screen data)
  server/         game service, repository, schemas, rate limiting (server-only)
  app/            routes: landing, auth, /play, /play/[saveId]/{explore,career,connect,life}, settings
  components/     UI; game components send intent only
  lib/            Supabase clients, env validation, logging, analytics
supabase/         migrations: schema, row-level security, commit_game_state RPC
tests/            integration (real Postgres), e2e and screenshots (Playwright)
docs/             DEVELOPMENT.md, DEPLOYMENT.md, SPEC.md (original product brief)
```

## Security model

- Row-level security is on every table. Browsers can **read only their own rows** and have **no write policies at all**.
- Every write goes through `commit_game_state`, which only the server's service role can call. It rechecks that the save belongs to the user and rejects rows aimed at any other save.
- The service-role key lives only in server-only modules and is never exposed to the browser.
- Actions are validated with Zod and then again by the engine against the stored state. They're rate-limited per user, and sign-in and sign-up are rate-limited per IP.
- Account deletion cascades to every save, and the app sets standard security headers.

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the Supabase project, Vercel environment variables and auth redirect setup. The app hasn't been deployed yet.

## Roadmap and limitations

- Technology and business careers are fully playable. Healthcare, law, creative, public service and other career families are listed in the game as in development.
- An AI narrative provider isn't wired in yet; the interface and template fallback are.
- Payments aren't connected. The free first year, the end-of-year unlock flow and the entitlements table are built; in development the unlock grants itself, and in production it's shown as "opening soon" (see [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#monetization)).
- A native iOS client can reuse the engine and server API.

The original product brief is preserved in [docs/SPEC.md](docs/SPEC.md).

## Credits

Country flag graphics are from [Twemoji](https://github.com/jdecked/twemoji) (© Twitter, Inc. and other contributors), licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/), and served through `country-flag-emoji-polyfill` (MIT).
