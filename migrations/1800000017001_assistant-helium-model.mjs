import { migrationSql } from "./support.mjs";

export const down = false;

// Moves the shared default to Gemini Helium. Models chosen for one person stay as they are.
export async function up(pgm) {
  const sql = migrationSql(pgm);
  await sql`UPDATE assistant_policy_defaults
    SET policy=policy || '{"model":"gemini-helium"}'::JSONB, version=version+1
    WHERE policy->>'model' IS DISTINCT FROM 'gemini-helium'`;
}
