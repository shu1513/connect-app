/**
 * The box of a host who is not taking calls after missed calls, for the phone app
 * (plans/99-host-misses-calls.md, part 2): the very box the website draws on her home page and
 * her Hosting page (src/components/calls-pause-box.tsx), from the same two functions. Null for a
 * host who is taking calls, and for a paused account: that one has its own notice, and cannot
 * start hosting again from under it. `membersNamed`: false while memberships are switched off for
 * the apps; the box then says nothing about members, as every other screen of the apps.
 */
import { callsPauseOf } from "@/lib/missed-calls/missed-calls";
import { pauseBox } from "@/lib/missed-calls/words";
import { SUPPORT_EMAIL } from "@/lib/terms";
import type { AppCallsPause } from "./types";

export async function callsPauseFor(person: { id: string; paused: boolean }, membersNamed: boolean): Promise<AppCallsPause | null> {
  if (person.paused) return null;
  const pause = await callsPauseOf(person.id);
  return pause ? pauseBox({ lift: pause.lift, missed: pause.missed, supportEmail: SUPPORT_EMAIL, membersNamed, away: pause.away }) : null;
}
