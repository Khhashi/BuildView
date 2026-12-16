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

      <header className="flex h-14 shrink-0 items-center border-b border-brand-100 px-4 dark:border-brand-900 print:hidden">
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold text-brand-900 dark:text-brand-100"
        >
          <Image src="/buildview-logo.svg" alt="" width={28} height={28} />
          BuildView
        </Link>
        <div className="ml-auto">
          <UserMenu enabled={signInProviders().length > 0} />
        </div>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        <nav
          aria-label="Main"
          className="shrink-0 overflow-x-auto border-b border-brand-100 p-2 md:w-56 md:border-r md:border-b-0 dark:border-brand-900 print:hidden"
        >
          <Suspense fallback={<NavLinksFallback />}>
            <NavLinks />
          </Suspense>
        </nav>

        <main id="main" className="flex flex-1 flex-col">
          {children}
        </main>
      </div>
    </div>
  );
}
