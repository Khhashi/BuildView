"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActive, navItems } from "./nav-items";

// The current page gets an amber bar, like a revision mark on a drawing.
const linkClass =
  "block border-l-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors hover:bg-blueprint-line/60 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal max-md:border-b-2 max-md:border-l-0";
const activeClass = "border-signal bg-blueprint-line/40 text-white";
const idleClass = "border-transparent";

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
