"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_MENU, menuLineIsOpen } from "@/lib/admin/menu";

/**
 * The menu on every admin page (plans/178-admin-for-a-support-team.md, part 2): a row on top on a phone, a column
 * on the left on a wide screen. The line of the page that is open is marked. Which pages it has is in
 * src/lib/admin/menu.ts.
 */
export function AdminMenu() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="mb-4 flex flex-wrap gap-x-4 text-sm lg:mb-0 lg:w-40 lg:shrink-0 lg:flex-col" data-admin-menu>
      {ADMIN_MENU.map((line) => {
        const open = menuLineIsOpen(line, path);
        return (
          <Link key={line.href} href={line.href} aria-current={open ? "page" : undefined} className={`inline-flex min-h-11 items-center lg:min-h-9 ${open ? "font-semibold" : "underline underline-offset-2"}`}>
            {line.label}
          </Link>
        );
      })}
    </nav>
  );
}
