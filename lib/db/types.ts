/**
 * Row shapes as returned by the queries in lib/db/*. These mirror schema.sql.
 * Hand-written on purpose — the query surface is small and an ORM/codegen step
 * is not worth its friction here.
 *
 * postgres.js returns snake_case columns as-is; the query modules map them to
 * these camelCase shapes so the rest of the app never sees SQL column names.
 */

import type { Industry, Workplace } from "../types";

export type OrgPlan = "trial" | "starter" | "pro" | "enterprise";
export type UserRole = "owner" | "supervisor" | "viewer";

export type OrganizationRow = {
  id: string;
  name: string;
  plan: OrgPlan;
  planSeats: number;
  planRenewsAt: string | null;
  logoUrl: string | null;
  createdAt: string;
};

export type UserRow = {
  id: string;
  orgId: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
};

export type UserWithSecretRow = UserRow & { passwordHash: string };

export type WorksiteRow = {
  id: string;
  orgId: string;
  name: string;
  latitude: number;
  longitude: number;
  workplace: Workplace;
  industry: Industry;
  heatRestrictiveClothing: boolean | null;
  highRadiantHeatArea: boolean | null;
  createdAt: string;
};

export type ReadingRow = {
  id: string;
  worksiteId: string;
  temperatureF: number | null;
  relativeHumidity: number | null;
  heatIndexF: number | null;
  wetBulbF: number | null;
  apparentTemperatureF: number | null;
  source: "fortyguard" | "demo";
  observedAt: string;
  fetchedAt: string;
};

export type ComplianceEventRow = {
  id: string;
  worksiteId: string;
  type: string;
  title: string;
  details: string;
  temperatureF: number | null;
  humidity: number | null;
  regulation: string | null;
  createdAt: string;
};

export type NotificationChannelRow = {
  id: string;
  orgId: string;
  kind: "email" | "sms" | "webhook";
  target: string;
  enabled: boolean;
  createdAt: string;
};

export type InvoiceRow = {
  id: string;
  orgId: string;
  number: string;
  amountCents: number;
  status: "paid" | "open" | "void";
  periodStart: string;
  periodEnd: string;
  createdAt: string;
};
