import type { ReactNode } from "react";
import { SitePage } from "@/components/site-page";
import { AdminSearch } from "./search-box";

/**
 * The frame of every admin page (plans/178-admin-for-a-support-team.md, part 1): the site's own frame with the
 * search box on top. Only for a page that has already asked who is looking (`requireAdmin`): the box's own action
 * asks again, but the box itself is drawn for whoever gets this far.
 */
export function AdminFrame({ className, children }: { className: string; children: ReactNode }) {
  return (
    <SitePage className={className}>
      <AdminSearch />
      {children}
    </SitePage>
  );
}
