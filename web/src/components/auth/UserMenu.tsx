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
    return (
      <span className="text-sm text-brand-900/80 dark:text-brand-300">…</span>
    );
  }

  if (!data) {
    return (
      <Link
        href="/sign-in"
        className="rounded-md bg-brand-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-900/90"
      >
        Sign in
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="hidden text-brand-900 sm:inline dark:text-brand-100">
        {data.user.name || data.user.email}
      </span>
      <button
        type="button"
        onClick={() => authClient.signOut()}
        className="rounded-md border border-brand-300 px-3 py-1.5 text-brand-900 hover:bg-brand-50 dark:border-brand-500/50 dark:text-brand-100 dark:hover:bg-brand-900"
      >
        Sign out
      </button>
    </div>
  );
}
