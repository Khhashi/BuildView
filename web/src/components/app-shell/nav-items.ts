export type NavItem = {
  href: string;
  label: string;
};

export const navItems: NavItem[] = [
  { href: "/", label: "Overview" },
  { href: "/projects", label: "Projects" },
  { href: "/viewer", label: "Open files" },
];

/** A link is active on its own page and on pages below it. */
export function isActive(href: string, pathname: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
