/**
 * Settings for the web app. Names and uses are in /.env.example.
 * Next.js only copies `NEXT_PUBLIC_*` values into browser code, and only when
 * they are written out in full, so each one is read by its whole name.
 */

const LOCAL_API_URL = "http://localhost:8000";

/** Address of the BuildView API, without a trailing slash. */
export function apiUrl(): string {
  const value = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (value) return value.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "The setting NEXT_PUBLIC_API_URL is not set. Add it to web/.env.local or to the " +
        "environment settings on Render. See .env.example.",
    );
  }
  return LOCAL_API_URL;
}
