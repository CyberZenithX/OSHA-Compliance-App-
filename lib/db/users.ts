import { sql } from "../db";
import { iso } from "./map";
import type { UserRole, UserRow, UserWithSecretRow } from "./types";

type RawUser = {
  id: string;
  org_id: string;
  email: string;
  password_hash: string;
  name: string;
  role: UserRole;
  created_at: unknown;
};

function mapUser(row: RawUser): UserRow {
  return {
    id: row.id,
    orgId: row.org_id,
    email: row.email,
    name: row.name,
    role: row.role,
    createdAt: iso(row.created_at),
  };
}

export async function getUserById(id: string): Promise<UserRow | null> {
  const rows = await sql<RawUser[]>`select * from users where id = ${id}`;
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function getUserWithSecretByEmail(email: string): Promise<UserWithSecretRow | null> {
  const rows = await sql<RawUser[]>`select * from users where lower(email) = lower(${email})`;
  if (!rows[0]) return null;
  return { ...mapUser(rows[0]), passwordHash: rows[0].password_hash };
}

export async function emailExists(email: string): Promise<boolean> {
  const rows = await sql<{ one: number }[]>`
    select 1 as one from users where lower(email) = lower(${email}) limit 1`;
  return rows.length > 0;
}

export async function createUser(input: {
  orgId: string;
  email: string;
  passwordHash: string;
  name: string;
  role?: UserRole;
}): Promise<UserRow> {
  const rows = await sql<RawUser[]>`
    insert into users (org_id, email, password_hash, name, role)
    values (${input.orgId}, ${input.email}, ${input.passwordHash}, ${input.name}, ${input.role ?? "owner"})
    returning *`;
  return mapUser(rows[0]);
}

export async function listOrgMembers(orgId: string): Promise<UserRow[]> {
  const rows = await sql<RawUser[]>`
    select * from users where org_id = ${orgId} order by created_at asc`;
  return rows.map(mapUser);
}
