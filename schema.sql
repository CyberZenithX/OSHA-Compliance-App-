-- Mercury — OSHA Heat Compliance App
-- Demo-grade schema. Plain SQL, no migration tooling: edit this file and
-- re-run `npm run db:push` (it is written to be idempotent).
--
-- Multi-tenant shape (organizations -> users -> worksites -> readings/events)
-- so the UI reads like a real SaaS, but there is no row-level security —
-- isolation is enforced in the query layer by always filtering on org_id.

create extension if not exists "pgcrypto";

create table if not exists organizations (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  plan            text not null default 'trial',      -- trial | starter | pro | enterprise
  plan_seats      integer not null default 3,
  plan_renews_at  timestamptz,
  logo_url        text,
  created_at      timestamptz not null default now()
);

create table if not exists users (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references organizations(id) on delete cascade,
  email          text not null unique,
  password_hash  text not null,
  name           text not null,
  role           text not null default 'owner',       -- owner | supervisor | viewer
  created_at     timestamptz not null default now()
);

create index if not exists users_org_id_idx on users(org_id);

create table if not exists worksites (
  id                         uuid primary key default gen_random_uuid(),
  org_id                     uuid not null references organizations(id) on delete cascade,
  name                       text not null,
  latitude                   double precision not null,
  longitude                  double precision not null,
  workplace                  text not null default 'outdoor',       -- outdoor | indoor
  industry                   text not null default 'construction',  -- construction | agriculture
  heat_restrictive_clothing  boolean,
  high_radiant_heat_area     boolean,
  created_at                 timestamptz not null default now()
);

create index if not exists worksites_org_id_idx on worksites(org_id);

create table if not exists readings (
  id                       uuid primary key default gen_random_uuid(),
  worksite_id              uuid not null references worksites(id) on delete cascade,
  temperature_f            double precision,
  relative_humidity        double precision,
  heat_index_f             double precision,
  wet_bulb_f               double precision,
  apparent_temperature_f   double precision,
  source                   text not null default 'fortyguard',      -- fortyguard | demo
  observed_at              timestamptz not null,
  fetched_at               timestamptz not null default now()
);

create index if not exists readings_worksite_observed_idx on readings(worksite_id, observed_at desc);

create table if not exists compliance_events (
  id             uuid primary key default gen_random_uuid(),
  worksite_id    uuid not null references worksites(id) on delete cascade,
  type           text not null,
  title          text not null,
  details        text not null default '',
  temperature_f  double precision,
  humidity       double precision,
  regulation     text,
  created_at     timestamptz not null default now()
);

create index if not exists compliance_events_worksite_created_idx on compliance_events(worksite_id, created_at desc);

create table if not exists notification_channels (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references organizations(id) on delete cascade,
  kind        text not null,                          -- email | sms | webhook
  target      text not null,
  enabled     boolean not null default true,
  created_at  timestamptz not null default now()
);

create index if not exists notification_channels_org_id_idx on notification_channels(org_id);

create table if not exists invoices (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references organizations(id) on delete cascade,
  number        text not null,
  amount_cents  integer not null,
  status        text not null default 'paid',          -- paid | open | void
  period_start  date not null,
  period_end    date not null,
  created_at    timestamptz not null default now()
);

create index if not exists invoices_org_id_idx on invoices(org_id);
