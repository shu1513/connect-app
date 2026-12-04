/**
 * Testing tool: the date of a host's last sign of life (plans/79-silent-host-is-sent-her-earnings.md,
 * part 1), against the local database. It makes its own people and login records, touches no
 * others, needs neither Stripe nor the running app, and removes what it made.
 *
 * Usage: npx tsx scripts/last-active-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, like } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const MIN = 60_000;
const DAY = 24 * 3_600_000;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${String(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { noteHostActive, noteHostActiveQuietly, NOTE_AGAIN_AFTER_MS } = await import("../src/lib/profiles/last-active");
  const { createHostProfile } = await import("../src/lib/profiles/profiles");
  const { hostAgreementShown } = await import("../src/legal/accept");
  const { collectEarnings } = await import("../src/lib/payments/collect");
  const { MoneyError } = await import("../src/lib/payments/operations");
  const { deleteOldLogins } = await import("../src/lib/retention");
  const { auth } = await import("../src/lib/auth");

  const ids: string[] = [];
  async function person(kind: string): Promise<string> {
    const id = `la-${RUN}-${kind}`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Last active ${kind}`, email: `lastactive-${RUN}-${kind}@example.test`, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
    ids.push(id);
    return id;
  }
  const dateOf = async (id: string) => (await db.select({ at: schema.user.hostLastActiveAt }).from(schema.user).where(eq(schema.user.id, id)))[0].at;
  const setDate = (id: string, at: Date | null) => db.update(schema.user).set({ hostLastActiveAt: at }).where(eq(schema.user.id, id));
  /** A host profile written straight in: for the checks that are not about becoming a host. */
  const profile = (id: string, handle: string) => db.insert(schema.hostProfiles).values({ userId: id, handle, handleKey: handle, displayName: "Check Host", pricePer15Cents: 2000, status: "approved", usConfirmedAt: new Date() });
  const near = (at: Date | null, want: Date, within = 5_000) => at !== null && Math.abs(at.getTime() - want.getTime()) <= within;

  try {
    console.log("\n1. Only for people who host");
    {
      const maria = await person("customer");
      await noteHostActive(maria, new Date());
      check("a person who only books calls gets no date", (await dateOf(maria)) === null);

      const tom = await person("host");
      await profile(tom, `la${RUN}tom`);
      check("a host whose date was never written has none", (await dateOf(tom)) === null);
      const t0 = new Date(Date.now() - 10 * DAY);
      await noteHostActive(tom, t0);
      check("a sign of life from a host is written down", (await dateOf(tom))?.getTime() === t0.getTime());
    }

    console.log("\n2. The date only moves forward, and not for every click");
    {
      const tom = ids[1];
      const t0 = (await dateOf(tom))!;
      await noteHostActive(tom, new Date(t0.getTime() + 30 * MIN));
      check("a second sign of life within the hour writes nothing", (await dateOf(tom))?.getTime() === t0.getTime());
      await noteHostActive(tom, new Date(t0.getTime() - DAY));
      check("an older moment never moves the date back", (await dateOf(tom))?.getTime() === t0.getTime());
      const later = new Date(t0.getTime() + NOTE_AGAIN_AFTER_MS + MIN);
      await noteHostActive(tom, later);
      check("one more than an hour later moves it", (await dateOf(tom))?.getTime() === later.getTime());
    }

    console.log("\n3. Signing in, and using a sign-in again");
    {
      const tom = ids[1];
      const maria = ids[0];
      const context = await auth.$context;
      const before = new Date(Date.now() - 5 * DAY);
      await setDate(tom, before);
      const session = await context.internalAdapter.createSession(tom);
      check("a new sign-in moves a host's date to now", near(await dateOf(tom), new Date()), await dateOf(tom));
      await setDate(tom, before);
      // The login tool moves a sign-in's end forward when it is used again: the same call it makes then.
      await context.internalAdapter.updateSession(session.token, { expiresAt: new Date(Date.now() + 30 * DAY), updatedAt: new Date() });
      check("a sign-in that is used again moves it too", near(await dateOf(tom), new Date()), await dateOf(tom));
      await context.internalAdapter.createSession(maria);
      check("a customer's sign-in writes no date", (await dateOf(maria)) === null);
    }

    console.log("\n4. Becoming a host");
    {
      const nora = await person("applies");
      await createHostProfile(nora, { handle: `la${RUN}nora`, displayName: "Nora Check", about: "", pricePer15Cents: 2000, country: "US", languages: ["en"], sellerKind: "private", agreements: hostAgreementShown(new Date()) });
      check("the date starts on the day a person becomes a host", near(await dateOf(nora), new Date()), await dateOf(nora));
    }

    console.log("\n5. Pressing \"Collect earnings\"");
    {
      const tom = ids[1];
      const before = new Date(Date.now() - 5 * DAY);
      const refused = async (work: Promise<unknown>) => work.then(() => false, (error: unknown) => error instanceof MoneyError);
      await setDate(tom, before);
      // (No payout account: the press is refused before anything moves. It is a sign of life all the same.)
      const own = await refused(collectEarnings({ collectionId: randomUUID(), hostId: tom, startedBy: tom }));
      check("her own press moves the date, also when there is nothing to collect", own && near(await dateOf(tom), new Date()), await dateOf(tom));
      await setDate(tom, before);
      const helper = await refused(collectEarnings({ collectionId: randomUUID(), hostId: tom, startedBy: null }));
      check("a collection Connect starts for her does not", helper && (await dateOf(tom))?.getTime() === before.getTime(), await dateOf(tom));
    }

    console.log("\n6. The date outlives the sign-in records");
    {
      const tom = ids[1];
      const kept = new Date(Date.now() - 400 * DAY);
      await db.delete(schema.session).where(eq(schema.session.userId, tom));
      await db.insert(schema.session).values({ id: `la-${RUN}-old`, token: `la-${RUN}-old`, userId: tom, expiresAt: new Date(Date.now() - 370 * DAY), createdAt: kept, updatedAt: kept });
      await setDate(tom, kept);
      const gone = await deleteOldLogins(new Date(), { emailKeyLike: `lastactive-${RUN}:%`, userIds: [tom], codeLike: `lastactive-${RUN}:%`, counterKeyLike: `lastactive-${RUN}:%` });
      const left = await db.select({ id: schema.session.id }).from(schema.session).where(eq(schema.session.userId, tom));
      check("a sign-in record that ran out more than a year ago is deleted, and the date stays", gone === 1 && left.length === 0 && (await dateOf(tom))?.getTime() === kept.getTime(), `${gone} ${left.length}`);
    }

    console.log("\n7. A row that someone else holds does not keep her waiting");
    {
      const tom = ids[1];
      const before = new Date(Date.now() - 5 * DAY);
      await setDate(tom, before);
      const began = Date.now();
      await db.transaction(async (tx) => {
        await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, tom)).for("share");
        await noteHostActiveQuietly(tom);
      });
      const took = Date.now() - began;
      check("the quiet write gives up after about two seconds and stops nothing", took >= 1_500 && took < 6_000 && (await dateOf(tom))?.getTime() === before.getTime(), `${took} ms`);
    }
  } finally {
    if (ids.length > 0) {
      await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
      await db.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
      await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
      await db.delete(schema.session).where(inArray(schema.session.userId, ids));
      await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `lastactive-${RUN}-%@example.test`));
      await db.delete(schema.user).where(inArray(schema.user.id, ids));
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
