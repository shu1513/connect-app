import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { ROLE_WORDS } from "@/lib/admin/levels";
import { teamList } from "@/lib/admin/team";
import { readNotice } from "@/lib/notice";
import { requireMaster } from "@/lib/session";
import { AdminFrame } from "../admin-frame";
import { addSupportAction, removeSupportAction } from "./actions";

export const metadata: Metadata = { title: "Team" };

/**
 * Who is an admin (plans/178-admin-for-a-support-team.md, part 3): one line each, with their level, whether the
 * second login step is set up and the last thing they did. A master adds a support person by the email address of
 * their account, and removes one. Only for a master.
 */
export default async function AdminTeamPage(props: PageProps<"/admin/team">) {
  const master = await requireMaster();
  const notice = readNotice("/admin/team", await props.searchParams);
  const team = await teamList();
  const button = "rounded border border-neutral-500 px-3 py-1.5 font-medium";

  return (
    <AdminFrame>
      <h1 className="text-2xl font-semibold">Team ({team.length})</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}
      <ul className="mt-4 space-y-3 text-sm" data-team>
        {team.map((one) => (
          <li key={one.id} className="rounded border border-neutral-400 p-3" data-team-line={one.id} data-role={one.role}>
            <p>
              <Link href={`/admin/people/${one.id}`} className="font-medium underline underline-offset-2">
                {one.name}
              </Link>
              {`, ${one.email} · ${ROLE_WORDS[one.role]} · `}
              <span data-second-step={one.secured ? "yes" : "no"}>{one.secured ? "Second step set up" : "Second step not set up"}</span>
            </p>
            <p className="mt-1 opacity-80" data-last>
              {one.last ? (
                <>
                  Last: {one.last.action}, <LocalTime iso={one.last.at.toISOString()} />
                </>
              ) : (
                "Nothing done yet"
              )}
            </p>
            {one.role === "support" && one.id !== master.id && (
              <form action={removeSupportAction} className="mt-2">
                <input type="hidden" name="userId" value={one.id} />
                <button type="submit" className={button}>
                  Remove
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>

      <form action={addSupportAction} className="mt-8 flex flex-wrap items-end gap-3 text-sm" data-team-add>
        <label className="block">
          Email address of their account
          <input type="email" name="email" required maxLength={320} autoComplete="off" className="mt-1 block w-72 rounded border border-neutral-400 bg-transparent px-2 py-1" />
        </label>
        <button type="submit" className={button}>
          Add a support person
        </button>
      </form>
    </AdminFrame>
  );
}
