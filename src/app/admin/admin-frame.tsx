import type { ReactNode } from "react";
import { SitePage } from "@/components/site-page";
import { adminRoleNow } from "@/lib/session";
import { AdminMenu } from "./admin-menu";
import { AdminSearch } from "./search-box";

/**
 * The frame of every admin page (plans/178-admin-for-a-support-team.md, parts 1 and 2): the site's own frame with
 * the admin menu beside the page (on top on a phone) and the search box over it. Only for a page that has already
 * asked who is looking (`requireAdmin`): the box's own action asks again, but the menu and the box themselves are
 * drawn for whoever gets this far.
 */
export async function AdminFrame({ children }: { children: ReactNode }) {
  // Which lines the menu has goes by the level (part 3). Only what is drawn: each page asks for its own level.
  const master = (await adminRoleNow()) === "master";
  return (
    <SitePage className="mx-auto w-full max-w-7xl px-4 py-10 lg:flex lg:items-start lg:gap-10">
      <AdminMenu master={master} />
      <div className="min-w-0 max-w-5xl flex-1">
        <AdminSearch />
        {children}
      </div>
    </SitePage>
  );
}
