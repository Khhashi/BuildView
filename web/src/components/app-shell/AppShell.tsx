import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { UserMenu } from "@/components/auth/UserMenu";
import { signInProviders } from "@/lib/auth";
import { NavLinks, NavLinksFallback } from "./NavLinks";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-md focus:bg-brand-900 focus:px-3 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>

      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-blueprint-line bg-blueprint px-3 text-white sm:gap-6 sm:px-5 print:hidden">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 font-display text-lg font-semibold tracking-tight"
        >
          <Image src="/buildview-logo.svg" alt="" width={28} height={28} />
          <span className="max-sm:sr-only">BuildView</span>
        </Link>
        <nav aria-label="Main" className="min-w-0 overflow-x-auto">
          <Suspense fallback={<NavLinksFallback />}>
            <NavLinks />
          </Suspense>
        </nav>
        <div className="ml-auto shrink-0">
          <UserMenu enabled={signInProviders().length > 0} />
        </div>
      </header>

      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
    </div>
  );
}
