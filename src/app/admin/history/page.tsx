import type { Metadata } from "next";
import { count, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { db, schema } from "@/db";
import { readPage } from "@/lib/admin/search-rules";
import { requireAdmin } from "@/lib/session";
import { AdminFrame } from "../admin-frame";

export const metadata: Metadata = { title: "History" };

/** How many lines one page of the history holds. */
const HISTORY_PER_PAGE = 50;

/**
 * Every admin step that was written down, newest first, 50 a page (plans/178-admin-for-a-support-team.md, part 2:
 * the list moved here from "Reports and safety", where it stopped at 50). Each line names the person it was done to,
 * with a link to their page. The two choices (which staff member, which person) come with part 3.
 */
export default async function AdminHistoryPage(props: PageProps<"/admin/history">) {
  await requireAdmin();
  const staff = alias(schema.user, "staff");
  const target = alias(schema.user, "target");
  const [{ total }] = await db.select({ total: count() }).from(schema.adminActions);
  const pages = Math.max(1, Math.ceil(total / HISTORY_PER_PAGE));
  // A number past the last page is the last page.
  const page = Math.min(readPage((await props.searchParams).page), pages);
  const lines = await db
      .select({ action: schema.adminActions, staffName: staff.name, targetName: target.name })
      .from(schema.adminActions)
      .innerJoin(staff, eq(staff.id, schema.adminActions.adminId))
      .leftJoin(target, eq(target.id, schema.adminActions.targetUserId))
      .orderBy(desc(schema.adminActions.createdAt), desc(schema.adminActions.id))
      .limit(HISTORY_PER_PAGE)
      .offset((page - 1) * HISTORY_PER_PAGE);
  const link = "underline underline-offset-2";

  return (
    <AdminFrame>
      <h1 className="text-2xl font-semibold">History ({total})</h1>
      <ul className="mt-4 space-y-1 text-sm" data-admin-history>
        {lines.map(({ action, staffName, targetName }) => (
          <li key={action.id} data-history-line={action.id}>
            <LocalTime iso={action.createdAt.toISOString()} />: {staffName}: {action.action}
            {action.detail ? ` (${action.detail})` : ""}
            {action.targetUserId && targetName !== null && (
              <>
                {" · "}
                <Link href={`/admin/people/${action.targetUserId}`} className={link}>
                  {targetName}
                </Link>
              </>
            )}
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <p className="mt-3 flex gap-4 text-sm" data-history-pages>
          {page > 1 && (
            <Link href={page === 2 ? "/admin/history" : `/admin/history?page=${page - 1}`} className={`inline-flex min-h-11 items-center ${link}`}>
              Newer
            </Link>
          )}
          {page < pages && (
            <Link href={`/admin/history?page=${page + 1}`} className={`inline-flex min-h-11 items-center ${link}`}>
              Older
            </Link>
          )}
        </p>
      )}
    </AdminFrame>
  );
}
