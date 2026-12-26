import type { Metadata } from "next";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { db, schema } from "@/db";
import { historyAddress, isAccountId } from "@/lib/admin/history-rules";
import { readPage } from "@/lib/admin/search-rules";
import { readNotice } from "@/lib/notice";
import { requireAdmin } from "@/lib/session";
import { AdminFrame } from "../admin-frame";
import { showHistoryAction } from "./actions";

export const metadata: Metadata = { title: "History" };

/** How many lines one page of the history holds. */
const HISTORY_PER_PAGE = 50;

/**
 * Every admin step that was written down, newest first, 50 a page (plans/178-admin-for-a-support-team.md, part 2:
 * the list moved here from "Reports and safety", where it stopped at 50). Each line names the person it was done to,
 * with a link to their page. Two choices narrow it (part 3): which staff member did it, and which person it was
 * done to. Both stand in the address as an account's number.
 */
export default async function AdminHistoryPage(props: PageProps<"/admin/history">) {
  await requireAdmin();
  const staff = alias(schema.user, "staff");
  const target = alias(schema.user, "target");
  const query = await props.searchParams;
  const notice = readNotice("/admin/history", query);
  const staffId = typeof query.staff === "string" && isAccountId(query.staff) ? query.staff : "";
  const personId = typeof query.person === "string" && isAccountId(query.person) ? query.person : "";
  const where = and(staffId ? eq(schema.adminActions.adminId, staffId) : undefined, personId ? eq(schema.adminActions.targetUserId, personId) : undefined);
  // Everyone who ever did a step, for the first choice: a support person who was removed is still in it.
  const did = await db.selectDistinct({ id: schema.adminActions.adminId }).from(schema.adminActions);
  const [staffChoices, [chosenPerson], [{ total }]] = await Promise.all([
    did.length > 0 ? db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, did.map((one) => one.id))).orderBy(schema.user.name) : [],
    personId ? db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, personId)) : [],
    db.select({ total: count() }).from(schema.adminActions).where(where),
  ]);
  const pages = Math.max(1, Math.ceil(total / HISTORY_PER_PAGE));
  // A number past the last page is the last page.
  const page = Math.min(readPage(query.page), pages);
  const lines = await db
      .select({ action: schema.adminActions, staffName: staff.name, targetName: target.name })
      .from(schema.adminActions)
      .innerJoin(staff, eq(staff.id, schema.adminActions.adminId))
      .leftJoin(target, eq(target.id, schema.adminActions.targetUserId))
      .where(where)
      .orderBy(desc(schema.adminActions.createdAt), desc(schema.adminActions.id))
      .limit(HISTORY_PER_PAGE)
      .offset((page - 1) * HISTORY_PER_PAGE);
  const link = "underline underline-offset-2";

  return (
    <AdminFrame>
      <h1 className="text-2xl font-semibold">History ({total})</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      <form action={showHistoryAction} className="mt-4 flex flex-wrap items-end gap-3 text-sm" data-history-choices>
        <label className="block">
          Staff member
          <select name="staff" defaultValue={staffId} className="mt-1 block rounded border border-neutral-400 bg-transparent px-2 py-1">
            <option value="">Everyone</option>
            {staffChoices.map((one) => (
              <option key={one.id} value={one.id}>
                {one.name}
              </option>
            ))}
          </select>
        </label>
        {personId && chosenPerson ? (
          <p className="flex min-h-11 items-center gap-3" data-history-person={personId}>
            <input type="hidden" name="person" value={personId} />
            <span>Done to {chosenPerson.name}</span>
            <Link href={historyAddress({ staff: staffId })} className={link}>
              Everyone
            </Link>
          </p>
        ) : (
          <label className="block">
            Done to (email address)
            <input type="email" name="email" maxLength={320} autoComplete="off" className="mt-1 block w-64 rounded border border-neutral-400 bg-transparent px-2 py-1" />
          </label>
        )}
        <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5 font-medium">
          Show
        </button>
      </form>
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
            <Link href={historyAddress({ staff: staffId, person: personId, page: page - 1 })} className={`inline-flex min-h-11 items-center ${link}`}>
              Newer
            </Link>
          )}
          {page < pages && (
            <Link href={historyAddress({ staff: staffId, person: personId, page: page + 1 })} className={`inline-flex min-h-11 items-center ${link}`}>
              Older
            </Link>
          )}
        </p>
      )}
    </AdminFrame>
  );
}
