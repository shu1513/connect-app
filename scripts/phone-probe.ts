/**
 * For check scripts: gives one person a phone, and reads what was written for it
 * (plans/45-phone-apps/12-notifications.md, "Connect has written to you").
 *
 * The phone is a made-up registration inside a made-up sign-in, written straight to the database,
 * so a script that plays a real bank dispute or a real collection can ask "did her phone get a
 * notification, and only one?" without signing anybody in the app's way. Nothing leaves the
 * machine: what waits is handed to a stand-in that takes everything.
 */
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";

export async function phoneProbe(userId: string) {
  const { db, schema } = await import("../src/db");
  const P = await import("../src/lib/notifications/phone-notices");
  const sessionId = `probe-${randomUUID()}`;
  await db.insert(schema.session).values({ id: sessionId, token: `probe-${randomUUID()}`, userId, expiresAt: new Date(Date.now() + 24 * 60 * 60_000) });
  const [phone] = await db.insert(schema.appPhones).values({ userId, sessionId, address: `ExponentPushToken[made-up-probe-${randomUUID()}]`, platform: "ios" }).returning();
  return {
    /** The rows of one kind for this phone, oldest first. */
    rows: (kind: string) => db.select().from(schema.phoneNotices).where(and(eq(schema.phoneNotices.phoneId, phone.id), eq(schema.phoneNotices.kind, kind))).orderBy(schema.phoneNotices.createdAt),
    /** The "Connect has written to you" rows of this phone, oldest first. */
    wrote: () => db.select().from(schema.phoneNotices).where(and(eq(schema.phoneNotices.phoneId, phone.id), eq(schema.phoneNotices.kind, "connect_wrote"))).orderBy(schema.phoneNotices.createdAt),
    /**
     * Sends what waits for this person, at this moment, through a stand-in. Gives back the sentences that were handed over.
     * "This moment" is one millisecond ahead of this script's clock: a row written an instant ago carries the database's
     * clock, which counts finer than this one, and would otherwise now and then count as "not due yet" and be left
     * for the next call.
     */
    async sent(now = new Date(Date.now() + 1)): Promise<string[]> {
      const handed: string[] = [];
      await P.deliverPhoneNotices(
        now,
        {
          send: async (messages) => messages.map((message) => (handed.push(message.body), { kind: "taken" as const, ticketId: `probe-${randomUUID()}` })),
          receipts: async () => new Map(),
        },
        { userIds: [userId] },
      );
      return handed;
    },
    /** What the app is told when this person touches that notification on this phone. */
    opened: (noticeId: string, now = new Date()) => P.noticeFor({ id: userId, sessionId }, phone.id, noticeId, now),
    /** Takes the phone, its rows and its sign-in away again. */
    async remove() {
      await db.delete(schema.phoneNotices).where(eq(schema.phoneNotices.phoneId, phone.id));
      await db.delete(schema.appPhones).where(eq(schema.appPhones.id, phone.id));
      await db.delete(schema.session).where(eq(schema.session.id, sessionId));
    },
  };
}
