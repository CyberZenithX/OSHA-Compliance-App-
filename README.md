# Mercury — OSHA Heat Compliance App

A web app that helps worksite supervisors monitor heat conditions across their
sites and know exactly what Cal/OSHA requires them to do about it. Accounts,
multiple worksites, a Postgres-backed activity record, and a marketing site sit
on top of a deterministic Cal/OSHA rules engine.

> Live worksite conditions → deterministic Cal/OSHA rule → immediate
> supervisor action → timestamped evidence.
> This is **not** "AI tells you if it's hot."

## Architecture

```
Browser
  ↓
Next.js API routes (server-side; holds API keys)
  ↓
lib/fortyguard.ts  → FortyGuard Temperature API (async submit/poll)
  ↓
Normalized EnvironmentalConditions
  ↓
lib/cal-osha-rules.ts  → deterministic Cal/OSHA §3395 / §3396 rules engine
  ↓
ComplianceResult (status, actions, regulation, severity)
  ↓
lib/gemini.ts  → rephrases the ComplianceResult into one concise sentence
  ↓
UI (monitor dashboard)
```

**Gemini never decides whether a legal threshold has been crossed.** The
rules engine (`lib/cal-osha-rules.ts`) is the only place that reads a
temperature and produces a compliance status. Gemini receives that
already-determined result and turns it into a short, readable sentence — and
if Gemini is unavailable, slow, or returns something malformed, the app
falls back to a deterministic template (`lib/fallback-alerts.ts`) and keeps
working with no loss of functionality.

Neither `FORTYGUARD_API_KEY` nor `GEMINI_API_KEY` is ever sent to the
browser — both calls happen inside Next.js API routes
(`app/api/environmental`, `app/api/alert`).

## FortyGuard integration

FortyGuard's Enterprise API is a submit-then-poll system (`POST` an
analysis endpoint → get an `activity_id` → `GET /v1/status/{activity_id}`
until `Completed`). Two of its endpoints are combined to build one current
reading, because FortyGuard splits "raw temperature" from "derived comfort
indices" across them:

- **`POST /v1/heatmap`** — submitted with a metre-derived ~1 km square around the
  worksite pin. Its `stats_data.Temperature_stats.Mean` is the raw
  dry-bulb air temperature in °C. **This is the only value used for the
  outdoor legal threshold** — heat index is never substituted for it.
- **`POST /v1/env_params`** — FortyGuard's environmental-parameters endpoint
  requires a reference temperature as *input* rather than returning one; the
  heatmap result is passed in, and the response supplies
  `relative_humidity_percent`, `heat_index_celsius`, and
  `wet_bulb_temperature_celsius`. These are supplemental for outdoor display
  and are the metric §3396 uses indoors.

All of this — endpoint paths, auth header (`api-key`), and the
submit/poll/normalize logic — lives in `lib/fortyguard.ts` only.
Components and API routes only ever see the normalized
`EnvironmentalConditions` type or a typed `EnvironmentalError`.

## Compliance rules

`lib/cal-osha-rules.ts` encodes 8 CCR §3395 (outdoor) and §3396 (indoor).
Thresholds and citations are centralized in `THRESHOLDS` / `REGULATION`
constants so a future AB 2243 rulemaking outcome only needs to change one
file.

- **Outdoor, >80°F** — shade required while employees are present, §3395(d).
- **Outdoor, ≤80°F** — shade must still be available on request; this is
  never presented as "nothing required."
- **Outdoor, ≥95°F** — high-heat procedures, §3395(e).
- **Agriculture only, ≥95°F** — adds the scheduled minimum 10-minute net
  cool-down rest every 2 hours, §3395(e)(6). **Construction never receives
  this** — it's a core, tested distinction in the rules engine.
- **Indoor, ≥82°F** — water, cool-down area, monitoring, §3396.
- **Indoor, ≥87°F (temp or heat index), or ≥82°F in a work area with
  heat-restrictive clothing or high radiant heat** — adds engineering and
  administrative high-heat controls. If the supervisor hasn't answered the
  clothing/radiant-heat questions and the reading is in the ambiguous
  82–86°F band, the app says so explicitly rather than guessing.

## Demo Mode

Because a hackathon demo shouldn't depend on live third-party API
availability, the monitor page includes a clearly labeled **Demo Mode**
panel with 7 fixed scenarios (normal, shade, construction high heat,
agriculture high heat, two indoor tiers, and data-unavailable). Selecting
one runs the exact same rules engine and Gemini pipeline as live data, but
every reading is tagged `DEMO DATA` in the UI and is never presented as a
live reading.

## Getting started

```bash
npm install
cp .env.example .env.local        # fill in your keys + DATABASE_URL
npm run db:push                   # apply schema.sql to the database
npm run db:seed                   # seed the demo org (demo@mercury.app / demo1234)
npm run dev
```

Then open `http://localhost:3000` and either **"Enter demo workspace"** on the
login page or create a new workspace.

> **Not a developer?** [SETUP.md](./SETUP.md) walks through installing Node and
> getting each API key. You additionally need a Postgres database URL — the
> quickest is a free [Neon](https://neon.tech) project.

Required environment variables (see `.env.example`):

| Variable | Where used | Notes |
| --- | --- | --- |
| `DATABASE_URL` | scripts only | direct/unpooled Postgres URL — used by `db:push` and `db:seed` |
| `DATABASE_URL_POOLED` | server only | pooled URL used by the app at runtime (falls back to `DATABASE_URL`) |
| `SESSION_SECRET` | server only | signs the session cookie; any long random string |
| `FORTYGUARD_API_KEY` | server only | required for live conditions |
| `GEMINI_API_KEY` | server only | optional — app works via fallback templates without it |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | client | required for the map picker; the worksite form falls back to manual lat/lng entry without it |
| `AWS_*`, `S3_BUCKET` | server only | optional S3-compatible storage (org logo, report files) |

## Accounts, data & multi-worksite

State lives in Postgres, not the browser. The shape is a lightweight
multi-tenant SaaS:

- **Organizations → users → worksites → readings / compliance events.**
  Isolation is enforced in the query layer (`lib/db/*`) by always filtering on
  `org_id` — there is no row-level security.
- **Auth** is a signed JWT in an httpOnly cookie (`lib/auth`), verified at the
  edge in `proxy.ts` for `/app/**`. Passwords are scrypt-hashed
  (`lib/auth/password.ts`). This is demo-grade — no email verification, reset,
  OAuth, or rate limiting.
- **Conditions** are fetched on demand by `POST /api/worksites/[id]/refresh`,
  which caches a stored reading for `READING_CACHE_MS` (15 min default) so many
  open tabs / worksites don't each hit FortyGuard. There is **no background
  cron** — history accumulates while a monitor tab is open, plus the dashboard's
  "Refresh all" button.

## Project structure

```
app/
  (marketing)/            # public: landing (/), pricing
  (auth)/                 # login, signup  (server components; forms in components/auth)
  app/                    # authed shell + pages
    page.tsx              #   dashboard
    worksites/            #   list, new, [id] (monitor), [id]/settings
    activity, reports, team, settings, billing
  api/
    auth/{signup,login,logout}
    worksites, worksites/[id], worksites/[id]/{refresh,readings,events}
    events, dashboard, org, org/notifications, alert
proxy.ts                  # edge auth gate for /app/**
schema.sql                # database schema (idempotent)
scripts/                  # db-push.ts, seed.ts
lib/
  db/                     # plain-SQL query modules (postgres.js) + row types
  auth.ts, auth/session.ts, auth/password.ts
  fortyguard.ts, cal-osha-rules.ts, compliance-service.ts, gemini.ts,
  fallback-alerts.ts, demo-scenarios.ts, service-area.ts, types.ts
```

## Deploy (Vercel)

1. Import the repo in Vercel.
2. Add every variable from the table above as a project env var
   (`DATABASE_URL_POOLED` = the Neon `-pooler` host).
3. From your machine, run `npm run db:push` and `npm run db:seed` once against
   the same database.
4. Deploy. `proxy.ts`, all API routes, and the `maxDuration = 120` on the
   refresh route are picked up automatically.

## Not built (deliberately)

Hardened auth (RBAC, lockout, CSRF), rate limiting, tenant isolation beyond
`org_id` filtering, background polling / cron, outbound email or SMS delivery,
observability, and exhaustive rules-engine tests. The FortyGuard timezone
question and a second-source temperature cross-check are also still open.

## Regulatory sources

- [8 CCR §3395 — Outdoor Heat Illness Prevention](https://www.dir.ca.gov/title8/3395.html)
- [8 CCR §3396 — Indoor Heat Illness Prevention](https://www.dir.ca.gov/title8/3396.html)

Compliance guidance is based on the currently effective regulations above.
Cal/OSHA is in an active AB 2243 rulemaking process; regulations may
change. This prototype is not a substitute for an employer's Heat Illness
Prevention Plan or professional compliance advice.
