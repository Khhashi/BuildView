"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActive, navItems } from "./nav-items";

// The current page is underlined in amber, like a revision mark on a drawing.
const linkClass =
  "flex h-14 items-center border-b-2 px-2 text-sm font-medium whitespace-nowrap transition-colors hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-signal sm:px-3";
const activeClass = "border-signal text-white";
const idleClass = "border-transparent text-brand-100";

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
    <ul className="flex">
      {navItems.map((item) => {
        const active = pathname !== null && isActive(item.href, pathname);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`${linkClass} ${active ? activeClass : idleClass}`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
