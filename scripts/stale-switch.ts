/**
 * For the check scripts that set the founder's memberships switch for their own hosts and put it back at the end.
 *
 * A switch at "named" whose hosts have all gone is nobody's choice. It is what stays behind when a check run stops
 * half-way, or when two run at once: the list of one run's own hosts, who are deleted later. Every script after that
 * remembers the position it finds and faithfully puts it back, so memberships stay off for everybody and no check
 * notices (the shared test database stood like this from 28 November to 1 December 2026).
 *
 * A script cannot know what was chosen before, so it changes nothing here: it still puts back what it found, and its
 * check fails with these words until somebody repairs the switch.
 *
 * Gives "" when the position is fine, and otherwise what is wrong and how to repair it. "Named" with nobody on the
 * list is fine: that is a position the founder can choose (on for nobody).
 */
import { inArray } from "drizzle-orm";
import type { Switches } from "../src/lib/safety/switches";

export async function staleMembershipsSwitch(position: Pick<Switches, "memberships" | "membershipsHosts">): Promise<string> {
  if (position.memberships !== "named" || position.membershipsHosts.length === 0) return "";
  const { db, schema } = await import("../src/db");
  const [stillThere] = await db.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.id, position.membershipsHosts)).limit(1);
  if (stillThere) return "";
  return (
    `The memberships switch is "named" with ${position.membershipsHosts.length} host(s), and none of them exists any more, so memberships are off for everybody. ` +
    `A check run that stopped half-way, or two that ran at once, left it like this, and this script put it back as it found it. ` +
    `To repair it, when no check script is running: update site_switches set memberships = 'everyone', memberships_hosts = '' where id = 1 ` +
    `("on for everyone" is where the switch starts), or name the hosts that were meant on /admin/settings.`
  );
}
