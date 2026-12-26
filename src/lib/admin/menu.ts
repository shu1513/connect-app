/**
 * The admin menu (plans/178-admin-for-a-support-team.md, part 2): the pages in its order, and which line is
 * marked for the page that is open. No database, no React: the menu itself is drawn in src/app/admin/admin-menu.tsx.
 */

/** `also`: pages that have no line of their own and are reached from this one, so this line is marked on them too. */
export type MenuLine = { href: string; label: string; also?: string[] };

export const ADMIN_MENU: MenuLine[] = [
  { href: "/admin", label: "To do" },
  { href: "/admin/people", label: "People", also: ["/admin/requests"] },
  { href: "/admin/payments", label: "Payments", also: ["/admin/refund", "/admin/waiting-earnings", "/admin/connection"] },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/posts", label: "Posts" },
  { href: "/admin/memberships", label: "Memberships" },
  { href: "/admin/projects", label: "Projects" },
  { href: "/admin/outbox", label: "Emails" },
  { href: "/admin/history", label: "History" },
  { href: "/admin/debts", label: "Money owed" },
  { href: "/admin/settings", label: "Settings" },
];

/** Whether the page at `path` belongs to this line of the menu. */
export function menuLineIsOpen(line: MenuLine, path: string): boolean {
  const under = (start: string) => path === start || path.startsWith(`${start}/`);
  // ("To do" is the first page itself: every admin page's address begins with it.)
  return line.href === "/admin" ? path === "/admin" : under(line.href) || (line.also ?? []).some(under);
}
