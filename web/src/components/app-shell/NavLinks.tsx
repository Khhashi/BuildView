"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActive, navItems } from "./nav-items";

const linkClass =
  "block rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors hover:bg-brand-100 dark:hover:bg-brand-900/50";
const activeClass =
  "bg-brand-100 text-brand-900 dark:bg-brand-900/60 dark:text-brand-100";

/** Links with the current page marked. Needs the URL, so it runs in the browser. */
export function NavLinks() {
  const pathname = usePathname();
  return <LinkList pathname={pathname} />;
}

/** Shown while the URL is not known yet, for example during prerendering. */
export function NavLinksFallback() {
  return <LinkList pathname={null} />;
}

function LinkList({ pathname }: { pathname: string | null }) {
  return (
    <ul className="flex gap-1 md:flex-col">
      {navItems.map((item) => {
        const active = pathname !== null && isActive(item.href, pathname);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`${linkClass} ${active ? activeClass : ""}`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
