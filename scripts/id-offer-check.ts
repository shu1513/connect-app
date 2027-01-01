/**
 * Testing tool: a host's ID choice after two blocks or reports (plans/203-after-a-bad-call.md, part B), and what
 * deleting an account does to it (the Privacy Policy, section 2.2; docs/for-the-lawyer.md, section 156). It checks that
 *
 *   - one blocked person offers nothing; a second one among the people of her last five calls offers the choice,
 *     about that second person, once;
 *   - a person who has confirmed their ID does not count, and neither does one who has deleted their account, from
 *     the moment of the deletion and not only from the wipe 29 days later;
 *   - switching the choice on takes the person's number away and keeps the moment;
 *   - when that person's account is wiped, their number goes from the host's row and the moment stays;
 *   - when the host's own account is wiped, both go, and her settings row stays.
 *
 * Every block is a real block (`block`), every deletion a real closing and a real round of the wipe, run as if it
 * were 30 days later. Stripe is pretended (nobody here has anything at Stripe). It makes its own people, written
 * straight to the database, opens no page and needs no running app, and removes what it made.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/id-offer-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, like, or, sql } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 400)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  // It closes and wipes accounts for real, so it keeps to a database made for checking.
  if (!database.endsWith("_check")) throw new Error(`This script only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const { block } = await import("../src/lib/safety/blocks");
  const { idChoiceShownFor } = await import("../src/lib/safety/id-offer");
  const { setVerifiedOnly } = await import("../src/lib/booking/bookings");
  const closing = await import("../src/lib/profiles/closing");
  const Wiping = await import("../src/lib/profiles/wiping");

  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  try {
    const person = async (name: string) => {
      const id = `io-${RUN}-${name.toLowerCase()}`;
      await db.insert(schema.user).values({ id, name: `${name} Idoffer ${RUN}`, email: `idoffer-${RUN}-${name.toLowerCase()}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
      made.push(id);
      return { id };
    };
    // A host with a real price: no call is ever free (the founder).
    const host = async (name: string) => {
      const one = await person(name);
      await db.insert(schema.hostProfiles).values({ userId: one.id, handle: `io${RUN}${name.toLowerCase()}`, handleKey: `io${RUN}${name.toLowerCase()}`, displayName: `${name} Display`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
      return one;
    };
    /** A call of 30 minutes that took place `daysAgo` days ago. */
    const callOf = async (hostId: string, customerId: string, daysAgo: number) => {
      const startsAt = new Date(Math.floor((now.getTime() - daysAgo * DAY) / 1000) * 1000);
      const [row] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), roomName: `idoffer-${randomUUID()}`, pricePer15Cents: 2000 }).returning();
      callIds.push(row.id);
    };
    const offerOf = async (hostId: string) => {
      const [row] = await db.select({ about: schema.hostSettings.idOfferAbout, at: schema.hostSettings.idOfferAt, on: schema.hostSettings.verifiedOnly }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId));
      return row ?? null;
    };
    const pretendStripe = { idCheckRemoved: async () => "removed" as const, customerRemoved: async () => true };
    /** The person deletes their account: the real closing, with the owner's mark. */
    const deleteAccount = (who: { id: string }) => closing.closeAccount({ userId: who.id, by: who.id, byOwner: true });
    /** The round that removes their details, run as if it were 30 days later. */
    const wipe = (who: { id: string }) => Wiping.wipe(who.id, new Date(Date.now() + 30 * DAY), pretendStripe);

    // ----------------------------------------------------------------------
    console.log("1. Two of the people of her last five calls");
    const maya = await host("Maya");
    const [ann, bo, cy] = [await person("Ann"), await person("Bo"), await person("Cy")];
    await callOf(maya.id, ann.id, 5);
    await callOf(maya.id, bo.id, 4);
    await callOf(maya.id, cy.id, 3);
    // Cy has confirmed his ID: the switch would not have kept him away, so he does not count.
    await db.insert(schema.identityChecks).values({ userId: cy.id, stripeSessionId: `vs_idoffer_${RUN}_cy`, status: "verified", adult: true, checkedAt: now });
    await block({ blockerId: maya.id, blockedId: ann.id, now: new Date() });
    check("one blocked person: nothing is offered", !(await offerOf(maya.id))?.at && !(await idChoiceShownFor(maya.id, ann.id)), await offerOf(maya.id));
    await block({ blockerId: maya.id, blockedId: cy.id, now: new Date() });
    check("a second one who has confirmed his ID does not count: still nothing", !(await offerOf(maya.id))?.at, await offerOf(maya.id));
    await block({ blockerId: maya.id, blockedId: bo.id, now: new Date() });
    const offered = await offerOf(maya.id);
    check("a second one without a confirmed ID: the choice is offered, about that person, and nothing is switched on", offered?.about === bo.id && offered.at instanceof Date && offered.on === false, offered);
    check("it is shown on the pages about that person only", (await idChoiceShownFor(maya.id, bo.id)) && !(await idChoiceShownFor(maya.id, ann.id)) && !(await idChoiceShownFor(maya.id, cy.id)));

    // ----------------------------------------------------------------------
    console.log("\n2. The other person's account is deleted");
    await deleteAccount(bo);
    const roundBo = await wipe(bo);
    const afterBo = await offerOf(maya.id);
    check("the wipe of that person takes their number off her row; the moment it was offered stays", roundBo !== "not_due" && afterBo !== null && afterBo.about === null && afterBo.at?.getTime() === offered?.at?.getTime(), [roundBo, afterBo]);
    check("so it is shown nowhere any more", !(await idChoiceShownFor(maya.id, bo.id)));
    const dee = await person("Dee");
    await callOf(maya.id, dee.id, 1);
    await block({ blockerId: maya.id, blockedId: dee.id, now: new Date() });
    check("and it is not offered a second time, about someone else", (await offerOf(maya.id))?.about === null && (await offerOf(maya.id))?.at?.getTime() === offered?.at?.getTime(), await offerOf(maya.id));

    // ----------------------------------------------------------------------
    console.log("\n3. A person who has deleted their account does not count, before the wipe too");
    const nora = await host("Nora");
    const [eli, fay, gus] = [await person("Eli"), await person("Fay"), await person("Gus")];
    await callOf(nora.id, eli.id, 3);
    await callOf(nora.id, fay.id, 2);
    await callOf(nora.id, gus.id, 1);
    await block({ blockerId: nora.id, blockedId: eli.id, now: new Date() });
    await deleteAccount(fay);
    const [fayRow] = await db.select({ deleted: schema.user.deletedByOwnerAt, wiped: schema.user.wipedAt }).from(schema.user).where(eq(schema.user.id, fay.id));
    await block({ blockerId: nora.id, blockedId: fay.id, now: new Date() });
    check("she blocks someone whose account is deleted and not yet wiped: nothing is offered, and no number of a leaving person is written", fayRow.deleted !== null && fayRow.wiped === null && !(await offerOf(nora.id))?.at && !(await offerOf(nora.id))?.about, [fayRow, await offerOf(nora.id)]);
    await block({ blockerId: nora.id, blockedId: gus.id, now: new Date() });
    check("the next person who still has an account makes it two: offered about that one", (await offerOf(nora.id))?.about === gus.id, await offerOf(nora.id));

    // ----------------------------------------------------------------------
    console.log("\n4. She switches the choice on");
    await setVerifiedOnly(nora.id, true);
    const switched = await offerOf(nora.id);
    check("the person's number is taken away, the moment stays, and it is shown nowhere", switched?.on === true && switched.about === null && switched.at instanceof Date && !(await idChoiceShownFor(nora.id, gus.id)), switched);

    // ----------------------------------------------------------------------
    console.log("\n5. The host's own account is deleted");
    const olga = await host("Olga");
    const [hal, ivy] = [await person("Hal"), await person("Ivy")];
    await callOf(olga.id, hal.id, 2);
    await callOf(olga.id, ivy.id, 1);
    await block({ blockerId: olga.id, blockedId: hal.id, now: new Date() });
    await block({ blockerId: olga.id, blockedId: ivy.id, now: new Date() });
    const before = await offerOf(olga.id);
    await deleteAccount(olga);
    const roundOlga = await wipe(olga);
    const afterOlga = await offerOf(olga.id);
    check("before: the choice was offered to her, about the second person", before?.about === ivy.id && before.at instanceof Date, before);
    check("the wipe of her account takes both away: when it was offered and about whom; her settings row stays", roundOlga !== "not_due" && afterOlga !== null && afterOlga.about === null && afterOlga.at === null, [roundOlga, afterOlga]);
    // The same again for a host whose settings row also holds the switch, so the two clears are seen side by side.
    await deleteAccount(nora);
    const roundNora = await wipe(nora);
    const afterNora = await offerOf(nora.id);
    check("and for a host who had switched it on: the switch is off and the moment is gone", roundNora !== "not_due" && afterNora !== null && afterNora.on === false && afterNora.about === null && afterNora.at === null, [roundNora, afterNora]);
  } finally {
    const ids = made.length ? made : ["-"];
    const quietly = (work: PromiseLike<unknown>) => Promise.resolve(work).then(() => undefined, (error: Error) => console.log(`  (clean-up: ${error.message.slice(0, 160)})`));
    await quietly(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
    await quietly(db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)));
    if (callIds.length) await quietly(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quietly(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
    await quietly(db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.to, `idoffer-${RUN}-%`), ...ids.map((id) => eq(schema.emailOutbox.dedupeKey, `${Wiping.LAST_EMAIL_KEY}${id}`)))));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, ids)));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
