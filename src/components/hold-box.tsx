import Link from "next/link";
import { db } from "@/db";
import { viewerLanguage } from "@/lib/language";
import { HOLD_CHECK_PAGE } from "@/lib/safety/face-words";
import { isOnHold } from "@/lib/safety/hold";
import { faceSaidIn } from "@/lib/safety/said";

/**
 * The box of a host who is on hold (plans/179-someone-else-took-my-call-without-staff.md, part 3, decisions 14 and
 * 16): in general words why, and the button to the face check that lifts it. On her Home and Hosting pages, where
 * the box of the pause for missed calls stands too. Nothing for a host who is not on hold.
 */
export async function HoldBox({ hostId }: { hostId: string }) {
  if (!(await isOnHold(db, hostId))) return null;
  const said = faceSaidIn(await viewerLanguage());
  return (
    <section role="alert" className="mt-6 rounded border border-red-600 p-3 text-sm" data-on-hold>
      <p>{said.own.holdNotice}</p>
      <p className="mt-3">
        <Link href={HOLD_CHECK_PAGE} className="inline-flex min-h-11 items-center rounded bg-blue-600 px-4 py-2 font-medium text-white">
          {said.shared.button}
        </Link>
      </p>
    </section>
  );
}
