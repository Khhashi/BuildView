/**
 * FOR TESTS ONLY. Makes a signed-in session for an email address without
 * Microsoft or Google, so the full-flow test can run in CI. It turns on email and
 * password sign-in only inside this script; the app itself never offers it.
 *
 *   node scripts/test-session.mts person@example.com
 *
 * Prints the session cookie as name=value. Reads web/.env.local if it is there.
 */
import { existsSync } from "node:fs";
import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { authConfigFrom } from "../src/lib/auth-config.ts";
import { authOptions } from "../src/lib/auth-options.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const config = authConfigFrom(process.env);
if (!config) throw new Error("Sign-in is not set up (see .env.example).");
const email = process.argv[2];
if (!email) throw new Error("Give an email address.");

const options = authOptions(config);
const auth = betterAuth({ ...options, emailAndPassword: { enabled: true } });
const password = `test-${config.secret.slice(0, 12)}`;

let response = await auth.api.signInEmail({
  body: { email, password },
  asResponse: true,
});
if (!response.ok) {
  response = await auth.api.signUpEmail({
    body: { email, password, name: email.split("@")[0] ?? email },
    asResponse: true,
  });
}
// Google and Microsoft verify addresses; here the test does it, so the API accepts it.
const pool = new Pool({ connectionString: config.databaseUrl });
await pool.query(`update "user" set "emailVerified" = true where email = $1`, [
  email,
]);
await pool.end();

const cookie = response.headers
  .getSetCookie()
  .find((c) => c.startsWith("better-auth.session_token="));
if (!cookie)
  throw new Error(`No session: ${response.status} ${await response.text()}`);
console.log(cookie.split(";")[0]);
await (options.database as Pool).end();
process.exit(0);
