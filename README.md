# Mercury — OSHA Heat Compliance App

A lean, hackathon-ready web app that helps a single worksite supervisor monitor
heat conditions and know exactly what Cal/OSHA requires them to do about it.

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
cp .env.example .env.local   # fill in your keys
npm run dev
```

> **Not a developer?** [SETUP.md](./SETUP.md) walks through the same thing
> step by step — installing Node, getting each API key, and a test checklist
> to confirm everything works.

Required environment variables (see `.env.example`):

| Variable | Where used | Notes |
| --- | --- | --- |
| `FORTYGUARD_API_KEY` | server only | required for live conditions |
| `GEMINI_API_KEY` | server only | optional — app works via fallback templates without it |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | client | required for the map picker; the worksite form falls back to manual lat/lng entry without it |

## Project structure

```
app/
  page.tsx                 # redirects to /monitor or /worksite
  worksite/page.tsx         # create/edit worksite (map, workplace, industry)
  monitor/page.tsx          # main dashboard
  activity/page.tsx         # compliance event timeline
  api/environmental/route.ts
  api/alert/route.ts
components/
  MapPicker, ConditionCard, ComplianceAlert, ActionChecklist,
  ActivityTimeline, RefreshButton, Nav, RuleExplanationPanel,
  DemoModeSelector, Disclaimer
hooks/
  useWorksite, useComplianceEvents, useConditions
lib/
  fortyguard.ts, cal-osha-rules.ts, gemini.ts, fallback-alerts.ts,
  demo-scenarios.ts, status-style.ts, storage.ts, types.ts
```

## What this MVP deliberately doesn't do

No employee accounts, no billing, no multi-tenant orgs, no analytics
dashboards or charts, no external notifications. One supervisor, one
worksite, local storage. Compliance and worksite state live in the
browser's localStorage — there is no backend database.

## Regulatory sources

- [8 CCR §3395 — Outdoor Heat Illness Prevention](https://www.dir.ca.gov/title8/3395.html)
- [8 CCR §3396 — Indoor Heat Illness Prevention](https://www.dir.ca.gov/title8/3396.html)

Compliance guidance is based on the currently effective regulations above.
Cal/OSHA is in an active AB 2243 rulemaking process; regulations may
change. This prototype is not a substitute for an employer's Heat Illness
Prevention Plan or professional compliance advice.
