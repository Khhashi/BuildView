import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

function notSetUp() {
  return Response.json({ error: "Sign-in is not set up." }, { status: 404 });
}

async function handle(request: Request, method: "GET" | "POST") {
  const auth = getAuth();
  if (!auth) return notSetUp();
  return toNextJsHandler(auth)[method](request);
}

export function GET(request: Request) {
  return handle(request, "GET");
}

export function POST(request: Request) {
  return handle(request, "POST");
}
