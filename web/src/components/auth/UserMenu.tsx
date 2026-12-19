"use client";

import Link from "next/link";
import { authClient } from "@/lib/auth-client";

/** Who is signed in, with a sign-out button. Hidden when sign-in is not set up. */
export function UserMenu({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;
  return <SignedInState />;
}

function SignedInState() {
  const { data, isPending } = authClient.useSession();

  if (isPending) {
    return <span className="text-sm text-brand-300">…</span>;
  }

  if (!data) {
    return (
      <Link
        href="/sign-in"
        className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-blueprint hover:bg-brand-100"
      >
        Sign in
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="hidden text-brand-100 sm:inline">
        {data.user.name || data.user.email}
      </span>
      <button
        type="button"
        onClick={() => authClient.signOut()}
        className="rounded-md border border-brand-300/60 px-3 py-1.5 text-white hover:bg-blueprint-line"
      >
        Sign out
      </button>
    </div>
  );
}
