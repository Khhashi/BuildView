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
      <span className="text-brand-700 text-sm dark:text-brand-300">…</span>
    );
  }

  if (!data) {
    return (
      <Link
        href="/sign-in"
        className="bg-brand-700 hover:bg-brand-800 rounded-md px-3 py-1.5 text-sm font-medium text-white"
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
        className="border-brand-200 dark:border-brand-800 rounded-md border px-3 py-1.5 text-brand-900 hover:bg-brand-50 dark:text-brand-100 dark:hover:bg-brand-900"
      >
        Sign out
      </button>
    </div>
  );
}
