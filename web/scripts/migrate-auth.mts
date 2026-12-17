/**
 * Creates or updates the sign-in tables (user, session, account, verification,
 * jwks) in the database at DATABASE_URL. Run it once after setting up sign-in,
 * and again after upgrading better-auth:
 *
 *   npm run auth:migrate             # apply
 *   npm run auth:migrate -- --dry    # only print the SQL
 *
 * It reads web/.env.local if it is there.
 */
import { existsSync } from "node:fs";
import { getMigrations } from "better-auth/db/migration";
import { authConfigFrom } from "../src/lib/auth-config.ts";
import { authOptions } from "../src/lib/auth-options.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const config = authConfigFrom(process.env);
if (!config) {
  console.error(
    "Sign-in is not set up. Set BETTER_AUTH_SECRET, DATABASE_URL and one provider " +
      "(see .env.example).",
  );
  process.exit(1);
}

const options = authOptions(config);
const { toBeCreated, toBeAdded, runMigrations, compileMigrations } =
  await getMigrations(options);

if (toBeCreated.length === 0 && toBeAdded.length === 0) {
  console.log("Sign-in tables are up to date.");
} else if (process.argv.includes("--dry")) {
  console.log(await compileMigrations());
} else {
  await runMigrations();
  console.log(
    `Created ${toBeCreated.map((t) => t.table).join(", ") || "no tables"}; ` +
      `updated ${toBeAdded.map((t) => t.table).join(", ") || "no tables"}.`,
  );
}

await (options.database as { end(): Promise<void> }).end();
