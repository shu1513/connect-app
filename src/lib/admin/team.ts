import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { recordAdminAction } from "@/lib/safety/audit";
import { roleOf, type AdminRole } from "./levels";

/**
 * The team (plans/178-admin-for-a-support-team.md, part 3): who is an admin, and the two steps a master has on the
 * page "Team": adding a support person and removing one. A master is never made or removed here: that stays a step
 * by hand in the database, so the one step that hands over everything is not one press.
 */

export class TeamError extends Error {}

export const TEAM_ADDED = "support person added";
export const TEAM_REMOVED = "support person removed";

export type TeamLine = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  /** Whether their second login step is set up: without it they reach no admin page. */
  secured: boolean;
  last: { action: string; at: Date } | null;
};

/** Every admin, masters first, then by name, each with the last thing they did. */
export async function teamList(): Promise<TeamLine[]> {
  const rows = await db
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, role: schema.admins.role, securedAt: schema.admins.securedAt, twoFactor: schema.user.twoFactorEnabled })
    .from(schema.admins)
    .innerJoin(schema.user, eq(schema.user.id, schema.admins.userId));
  // (A handful of people: one small question each.)
  const lines = await Promise.all(
    rows.map(async (row): Promise<TeamLine> => {
      const [last] = await db
        .select({ action: schema.adminActions.action, at: schema.adminActions.createdAt })
        .from(schema.adminActions)
        .where(eq(schema.adminActions.adminId, row.id))
        .orderBy(desc(schema.adminActions.createdAt), desc(schema.adminActions.id))
        .limit(1);
      return { id: row.id, name: row.name, email: row.email, role: roleOf(row.role), secured: row.twoFactor && row.securedAt !== null, last: last ?? null };
    }),
  );
  return lines.sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "master" ? -1 : 1));
}

/**
 * Makes the account with this email address a support person. The account must exist, be confirmed and open. The
 * person then sets up the second login step themselves, as every admin does, before any admin page opens for them.
 */
export async function addSupport(input: { masterId: string; email: string }): Promise<{ name: string }> {
  const email = input.email.trim().toLowerCase();
  if (!email || email.length > 320) throw new TeamError("Type the email address of the person's account. Nobody was added.");
  return db.transaction(async (tx) => {
    const [person] = await tx
      .select({ id: schema.user.id, name: schema.user.name, emailVerified: schema.user.emailVerified, closedAt: schema.user.closedAt })
      .from(schema.user)
      .where(sql`lower(${schema.user.email}) = ${email}`);
    if (!person) throw new TeamError("No account has that email address. The person signs up first. Nobody was added.");
    if (person.closedAt) throw new TeamError("That account is closed. Nobody was added.");
    if (!person.emailVerified) throw new TeamError("That account has not confirmed its email address yet. Nobody was added.");
    const added = await tx.insert(schema.admins).values({ userId: person.id, role: "support" }).onConflictDoNothing().returning({ userId: schema.admins.userId });
    if (added.length === 0) throw new TeamError(`${person.name} is on the team already. Nothing was changed.`);
    await recordAdminAction({ adminId: input.masterId, action: TEAM_ADDED, targetUserId: person.id }, tx);
    return { name: person.name };
  });
}

/**
 * Takes a support person's access away and ends their logins at once: they are logged out everywhere, and their
 * next login is an ordinary one. Never oneself, and never a master.
 */
export async function removeSupport(input: { masterId: string; userId: string }): Promise<{ name: string }> {
  if (input.userId === input.masterId) throw new TeamError("You cannot remove yourself. Nothing was changed.");
  return db.transaction(async (tx) => {
    const [line] = await tx
      .select({ role: schema.admins.role, name: schema.user.name })
      .from(schema.admins)
      .innerJoin(schema.user, eq(schema.user.id, schema.admins.userId))
      .where(eq(schema.admins.userId, input.userId))
      .for("update", { of: schema.admins });
    if (!line) throw new TeamError("That person is not on the team any more. Nothing was changed.");
    if (roleOf(line.role) === "master") throw new TeamError("A master is not removed here. Nothing was changed.");
    await tx.delete(schema.admins).where(eq(schema.admins.userId, input.userId));
    await tx.delete(schema.session).where(eq(schema.session.userId, input.userId));
    await recordAdminAction({ adminId: input.masterId, action: TEAM_REMOVED, targetUserId: input.userId }, tx);
    return { name: line.name };
  });
}
