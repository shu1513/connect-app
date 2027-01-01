/**
 * Testing tool: "one ID, one account" (plans/86-one-id-one-account.md), played out against the
 * local database with made-up people. Stripe is not asked: the script gives the answers Stripe
 * would give (the `IdentityOutside` of src/lib/safety/identity.ts), so it can show two people the
 * same ID, an answer that comes late, and a check that is too old to read.
 *
 * It makes its own people and removes everything it made. Stop the always-on helper first only
 * if you mind it reading the script's checks (it finds none at Stripe and leaves them alone).
 *
 * Usage: npx tsx scripts/one-id-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  // The script's own settings: a test key for the sensitive results (so the age "can be read"), a secret for the
  // mark, and the real behaviour of the mark (the same ID gives the same mark on every account).
  if (!process.env.STRIPE_IDENTITY_KEY?.startsWith("rk_test_")) process.env.STRIPE_IDENTITY_KEY = "rk_test_one_id_check";
  const KEY = (process.env.ID_MARK_KEY = `one-id-check-${RUN}-`.padEnd(40, "k"));
  process.env.ID_MARK_TEST_SHARED = "yes";

  const { db, schema } = await import("../src/db");
  const I = await import("../src/lib/safety/identity");
  const C = await import("../src/lib/safety/id-claims");
  const { idMark, TEST_MARK } = await import("../src/lib/safety/id-mark");
  const { ID_MARK_NOTICE, IDENTITY_TRIES } = await import("../src/lib/safety/identity-rules");
  const { ID_CHECK_EMAILS } = await import("../src/lib/safety/identity-words");
  const { closeAccount } = await import("../src/lib/profiles/closing");

  const now = new Date();
  const made: string[] = [];
  const calls: string[] = [];

  async function person(name: string) {
    const id = `oneid-${RUN}-${name}`;
    const email = `oneid-${RUN}-${name}@example.test`;
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return { id, name: `Check ${name}`, email };
  }
  type Person = Awaited<ReturnType<typeof person>>;

  // What "Stripe" answers for each check, and how often it was asked.
  type Answer = { looked: Omit<import("../src/lib/safety/identity").Looked, "userId">; number: string | null; born: number; refuse: boolean };
  const answers = new Map<string, Answer & { userId: string }>();
  const asked = { look: new Map<string, number>(), sensitive: new Map<string, number>(), number: new Map<string, boolean>() };
  const outside: import("../src/lib/safety/identity").IdentityOutside = {
    async look(sessionId) {
      asked.look.set(sessionId, (asked.look.get(sessionId) ?? 0) + 1);
      const a = answers.get(sessionId)!;
      return { ...a.looked, userId: a.userId };
    },
    async sensitive(sessionId, withNumber) {
      asked.sensitive.set(sessionId, (asked.sensitive.get(sessionId) ?? 0) + 1);
      asked.number.set(sessionId, withNumber);
      const a = answers.get(sessionId)!;
      if (a.refuse) throw new I.SensitiveRefused("refused");
      // As Stripe does: the number is handed out only when it is asked for.
      return { dob: { year: a.born, month: 6, day: 15 }, number: withNumber ? a.number : null };
    },
  };
  /** A check this person started, and what Stripe will say about it. By default: passed, a US passport, an adult, under the notice that names the number. */
  async function started(p: Person, number: string | null, how: { country?: string; kind?: string; region?: string; born?: number; notice?: string; status?: string; failed?: boolean; processedHoursAgo?: number; refuse?: boolean; recorded?: string } = {}) {
    const sessionId = `vs_oneid_${randomUUID()}`;
    const [row] = await db
      .insert(schema.identityChecks)
      .values({ userId: p.id, stripeSessionId: sessionId, status: how.recorded ?? "started", noticeVersion: how.notice ?? ID_MARK_NOTICE })
      .returning();
    answers.set(sessionId, {
      userId: p.id,
      looked: { status: how.status ?? "verified", errorCode: how.failed ? "document_unverified_other" : null, ran: true, processedAt: new Date(Date.now() - (how.processedHoursAgo ?? 0.01) * HOUR), kind: how.kind ?? "passport", country: how.country ?? "US", region: how.region ?? null, firstName: "Legal", lastName: p.name.split(" ")[1] },
      number,
      born: how.born ?? 1990,
      refuse: how.refuse ?? false,
    });
    return { id: row.id, sessionId };
  }
  const look = (p: Person) => I.refreshIdentity(p.id, outside);
  const checkRow = async (id: string) => (await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.id, id)))[0];
  const claimsOf = (p: Person) => db.select().from(schema.idClaims).where(eq(schema.idClaims.userId, p.id));
  const claimOn = async (mark: string) => (await db.select().from(schema.idClaims).where(eq(schema.idClaims.mark, mark)))[0];
  const mailsTo = (p: Person, subject: string = ID_CHECK_EMAILS.holderSubject) => db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, p.email), eq(schema.emailOutbox.subject, subject)));
  const deleteOwn = (p: Person) => closeAccount({ userId: p.id, by: p.id, byOwner: true });
  const markOf = (number: string, country = "US", kind = "passport") => idMark({ number, kind, country }, KEY, { test: true, testAccount: null })!;
  /** A call between the two that ended ten days ago and was really paid for. */
  async function paidCall(hostId: string, customerId: string) {
    const endsAt = new Date(Math.floor((now.getTime() - 10 * DAY) / 1000) * 1000);
    const startsAt = new Date(endsAt.getTime() - 30 * 60_000);
    const [c] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `oneid-${randomUUID()}`, closedAt: endsAt, pricePer15Cents: 2000 }).returning();
    calls.push(c.id);
    await db.insert(schema.payments).values({ callId: c.id, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents: 2000, bookedCents: 4000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged", chargedCents: 4000, chargedAt: endsAt, refundedCents: 0, originalFeeCents: 226, originalHostShareCents: 3774 });
  }
  const report = async (reporterId: string, reportedId: string) =>
    (await db.insert(schema.reports).values({ reporterId, reportedId, context: "profile", contextId: reportedId, reason: "other", text: "check" }).returning())[0];

  const P = (n: number) => `X${RUN.toUpperCase()}${n}`; // a document number of this run's own

  try {
    console.log("\n1. Two accounts, one ID");
    {
      const anna = await person("anna");
      const ben = await person("ben");
      const a1 = await started(anna, P(1));
      const annaState = await look(anna);
      const aRow = await checkRow(a1.id);
      const [annaClaim] = await claimsOf(anna);
      check("Anna passes, and the ID is linked to her account", annaState.passed && annaState.refused === null && annaClaim?.mark === markOf(P(1)) && aRow.idMark === annaClaim.mark);
      check("what is kept is a scrambled mark made with test keys, and never the number", aRow.idMark!.startsWith(TEST_MARK) && !JSON.stringify(aRow).includes(P(1)) && !JSON.stringify(annaClaim).includes(P(1)));

      // Ben shows the same passport, typed a little differently.
      const b1 = await started(ben, ` ${P(1).toLowerCase().slice(0, 4)}-${P(1).toLowerCase().slice(4)} `);
      const benState = await look(ben);
      const bRow = await checkRow(b1.id);
      check("Ben, with the same ID, does not pass: the check is refused as linked to another account", !benState.passed && !benState.checking && benState.refused === "same_id" && bRow.status === I.SAME_ID && (await claimsOf(ben)).length === 0);
      check("the refused check counts as one of his tries", benState.triesLeft === IDENTITY_TRIES - 1);
      const mails = await mailsTo(anna);
      check("Anna gets one email, which names nobody", mails.length === 1 && !mails[0].body.includes(ben.name) && !mails[0].body.includes(ben.email) && !mails[0].body.includes(P(1)), `${mails.length} email(s)`);
      const lookedBefore = asked.look.get(b1.sessionId);
      const again = await look(ben);
      check("looking again changes nothing: still refused, no second email, and Stripe is not asked about that check again", again.refused === "same_id" && (await mailsTo(anna)).length === 1 && asked.look.get(b1.sessionId) === lookedBefore);
      check("staff's list shows Ben's refused check with Anna as the holder", (await C.refusedForStaff()).some((r) => r.checkId === b1.id && r.holder?.id === anna.id && !r.holder.deleted));

      // The same number on another country's passport is another ID.
      const cora = await person("cora");
      await started(cora, P(1), { country: "CA" });
      check("the same number on another country's document is another ID: Cora passes", (await look(cora)).passed && (await claimsOf(cora)).length === 1);

      console.log("\n1b. Two driving licences with one number, from two states");
      {
        const tex = await person("tex");
        const ari = await person("ari");
        const tia = await person("tia");
        const licence = { kind: "driving_license" };
        await started(tex, P(17), { ...licence, region: "TX" });
        await started(ari, P(17), { ...licence, region: "AZ" });
        await started(tia, P(17), { ...licence, region: "tx" });
        check("Tex (Texas) and Ari (Arizona) hold the same licence number: two IDs, both pass", (await look(tex)).passed && (await look(ari)).passed);
        check("Tia shows Tex's own Texas licence on another account: refused", (await look(tia)).refused === "same_id");
      }

      console.log("\n2. The first account is deleted");
      await deleteOwn(anna);
      check("Anna deletes her account, nothing held against it: the ID is let go at once, and the mark on her check is emptied", (await claimsOf(anna)).length === 0 && (await checkRow(a1.id)).idMark === null);
      const sensitiveBefore = asked.sensitive.get(b1.sessionId);
      const byHelper = await I.refreshIdentity(ben.id, outside, false);
      check("the helper's own round does not pass it: a freed ID waits for the person to open their ID page", !byHelper.passed && (await claimOn(markOf(P(1)))) === undefined);
      const later = await look(ben);
      const [benClaim] = await claimsOf(ben);
      check("the next time Ben opens the ID page his refused check passes by itself, with no new photo and nothing asked of Stripe", later.passed && later.refused === null && benClaim?.mark === markOf(P(1)) && (await checkRow(b1.id)).status === "verified" && asked.look.get(b1.sessionId) === lookedBefore && asked.sensitive.get(b1.sessionId) === sensitiveBefore);
      check("staff's list no longer shows it", !(await C.refusedForStaff()).some((r) => r.checkId === b1.id));
    }

    console.log("\n3. Two accounts at the very same moment");
    {
      const eve = await person("eve");
      const finn = await person("finn");
      await started(eve, P(2));
      await started(finn, P(2));
      const [e, f] = await Promise.all([look(eve), look(finn)]);
      const claim = await claimOn(markOf(P(2)));
      check("exactly one of the two passes, and the ID is linked to that one", e.passed !== f.passed && claim?.userId === (e.passed ? eve.id : finn.id) && (e.passed ? f : e).refused === "same_id");
      check("the one who passed is told by one email", (await mailsTo(e.passed ? eve : finn)).length === 1 && (await mailsTo(e.passed ? finn : eve)).length === 0);
    }

    console.log("\n4. One person, two checks with the same ID");
    {
      const dora = await person("dora");
      const d1 = await started(dora, P(3));
      const d2 = await started(dora, P(3));
      const state = await look(dora);
      check("both pass and there is one link: her own ID is never held against her", state.passed && (await checkRow(d1.id)).status === "verified" && (await checkRow(d2.id)).status === "verified" && (await claimsOf(dora)).length === 1 && (await mailsTo(dora)).length === 0);
    }

    console.log("\n5. An account deleted while it was paused");
    {
      const gus = await person("gus");
      const hal = await person("hal");
      await started(gus, P(4));
      await look(gus);
      await db.update(schema.user).set({ pausedAt: now, pausedReason: "Check." }).where(eq(schema.user.id, gus.id));
      await deleteOwn(gus);
      const [kept] = await claimsOf(gus);
      const fiveYears = kept?.keptAt ? new Date(Date.UTC(kept.keptAt.getUTCFullYear() + 5, kept.keptAt.getUTCMonth(), kept.keptAt.getUTCDate())) : null;
      check("Gus was paused when he deleted his account: the link is kept, for 5 years", kept?.keptReason === "paused" && kept.keptUntil !== null && fiveYears !== null && Math.abs(kept.keptUntil.getTime() - fiveYears.getTime()) < DAY);
      const h1 = await started(hal, P(4));
      const halState = await look(hal);
      check("Hal, with the same ID, is refused, with the words for an account that is gone, and nobody is emailed", halState.refused === "same_id_gone" && (await mailsTo(gus)).length === 0);
      await C.letGoKeptClaims(new Date(now.getTime() + 4 * 365 * DAY), [gus.id]);
      check("after 4 years the link is still kept", (await claimsOf(gus)).length === 1);
      await C.letGoKeptClaims(new Date(now.getTime() + (5 * 365 + 3) * DAY), [gus.id]);
      check("after 5 years the daily look lets it go", (await claimsOf(gus)).length === 0);
      check("and Hal's refused check then passes", (await look(hal)).passed && (await checkRow(h1.id)).status === "verified");
    }

    console.log("\n6. An account deleted while a report from a paying customer was open");
    {
      const ivy = await person("ivy");
      const jon = await person("jon");
      const kim = await person("kim");
      await started(ivy, P(5));
      await look(ivy);
      await paidCall(ivy.id, jon.id);
      const jonsReport = await report(jon.id, ivy.id);
      await deleteOwn(ivy);
      const [kept] = await claimsOf(ivy);
      check("Ivy deletes her account while Jon's report is open (he had a paid call with her): the link is kept, with no end date", kept?.keptReason === "report" && kept.keptUntil === null && kept.keptAt !== null);
      await started(kim, P(5));
      check("so the same ID cannot open a new account meanwhile", (await look(kim)).refused === "same_id_gone");
      await C.letGoKeptClaims(new Date(now.getTime() + DAY), [ivy.id]);
      check("the daily look keeps it while the report is open", (await claimsOf(ivy)).length === 1);
      await db.update(schema.reports).set({ status: "closed", closedAt: now }).where(eq(schema.reports.id, jonsReport.id));
      await C.letGoKeptClaims(new Date(now.getTime() + 2 * DAY), [ivy.id]);
      check("staff close the report without a pause: the daily look lets the link go, and Kim passes on her next look", (await claimsOf(ivy)).length === 0 && (await look(kim)).passed);

      const lea = await person("lea");
      const moe = await person("moe");
      await started(lea, P(6));
      await look(lea);
      await report(moe.id, lea.id);
      await deleteOwn(lea);
      check("a report from someone who never had a paid call with her holds nothing: Lea's link goes at once", (await claimsOf(lea)).length === 0);
    }

    console.log("\n6b. An account deleted while a call that is paid for afterwards is not settled, or still owed (plan 85)");
    {
      const host = await person("ned");
      const oto = await person("oto");
      const pim = await person("pim");
      await started(oto, P(16));
      await look(oto);
      // Oto is in a call now with Ned that has no end yet: nothing has been asked of his bank.
      const startsAt = new Date(Math.floor((now.getTime() - 20 * 60_000) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 60 * 60_000);
      const [c] = await db.insert(schema.calls).values({ hostId: host.id, customerId: oto.id, startsAt, endsAt, roomName: `oneid-${randomUUID()}`, pricePer15Cents: 2000, billing: "together", payAfter: true }).returning();
      calls.push(c.id);
      await deleteOwn(oto);
      const [kept] = await claimsOf(oto);
      check("Oto deletes his account in the middle of a call now: the link is kept, with no end date", kept?.keptReason === "owes" && kept.keptUntil === null && kept.keptAt !== null);
      await started(pim, P(16));
      check("so the same ID cannot open a new account meanwhile", (await look(pim)).refused === "same_id_gone");
      // The call is over, the bank said no: he owes for it.
      await db.update(schema.calls).set({ closedAt: now, cancelledAt: null }).where(eq(schema.calls.id, c.id));
      const [owed] = await db
        .insert(schema.payments)
        .values({ callId: c.id, coversFrom: startsAt, coversUntil: now, pricePer15Cents: 2000, bookedCents: 2667, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, payAfter: true, unpaidAt: now, status: "awaiting_payment" })
        .returning();
      await C.letGoKeptClaims(new Date(now.getTime() + DAY), [oto.id]);
      check("the call is closed and he owes for it: the daily look keeps the link", (await claimsOf(oto)).length === 1 && (await look(pim)).refused === "same_id_gone");
      await db.update(schema.payments).set({ status: "held", unpaidAt: null }).where(eq(schema.payments.id, owed.id));
      await C.letGoKeptClaims(new Date(now.getTime() + 2 * DAY), [oto.id]);
      check("the money is held: the daily look lets the link go, and Pim passes on her next look", (await claimsOf(oto)).length === 0 && (await look(pim)).passed);
    }

    console.log("\n7. Stripe's answer arrives after the account was deleted");
    {
      const max = await person("max");
      const m1 = await started(max, P(7));
      await deleteOwn(max);
      const wrote = await I.saveAdultResult(max.id, m1.id, { status: "verified", adult: true, verifiedName: "Legal max", checkedAt: new Date() }, markOf(P(7)));
      check("nothing is written and nothing is linked: the ID stays free", wrote === "nothing" && (await claimOn(markOf(P(7)))) === undefined && (await checkRow(m1.id)).status === "started");
      const state = await look(max);
      check("and a deleted account's checks are not asked about at Stripe", !state.passed && (asked.look.get(m1.sessionId) ?? 0) === 0);
    }

    console.log("\n8. Staff's button for a wrong match, and plan 62's button");
    {
      const nia = await person("nia");
      const oz = await person("oz");
      const boss = await person("boss");
      const o1 = await started(oz, P(8));
      await look(oz);
      const n1 = await started(nia, P(8));
      await look(nia);
      const stale = await C.moveIdClaim({ refusedCheckId: n1.id, adminId: boss.id, holderId: boss.id });
      check("a page that showed another holder than the one who has the ID now changes nothing", stale.includes("Nothing was changed") && (await I.identityState(oz.id)).passed && !(await I.identityState(nia.id)).passed);
      const said = await C.moveIdClaim({ refusedCheckId: n1.id, adminId: boss.id, holderId: oz.id });
      const ozState = await I.identityState(oz.id);
      const niaState = await I.identityState(nia.id);
      const [action] = await db.select().from(schema.adminActions).where(and(eq(schema.adminActions.adminId, boss.id), eq(schema.adminActions.targetUserId, nia.id)));
      check("staff move the ID to Nia: her refused check passes, the link is hers", niaState.passed && (await claimOn(markOf(P(8))))?.userId === nia.id, said);
      check("Oz's passed check is set aside: he has not passed, and gets his tries back", !ozState.passed && ozState.triesLeft === IDENTITY_TRIES && (await checkRow(o1.id)).status === I.SET_ASIDE);
      check("it is written in the admins' record", action?.action === "id moved to its owner" && action.targetId === n1.id);
      const twice = await C.moveIdClaim({ refusedCheckId: n1.id, adminId: boss.id, holderId: oz.id });
      check("a second press changes nothing", twice.includes("Nothing was changed") && (await I.identityState(nia.id)).passed);
      check("a made-up check number changes nothing", (await C.moveIdClaim({ refusedCheckId: "not-a-check", adminId: boss.id, holderId: null })).includes("Nothing was changed"));

      const pia = await person("pia");
      const quin = await person("quin");
      const p1 = await started(pia, P(9));
      await look(pia);
      const aside = await I.setIdentityAside({ userId: pia.id, adminId: boss.id, checkId: p1.id });
      check("plan 62's button (\"the ID check was done by someone else\") lets the link go with the check", aside === 1 && (await claimsOf(pia)).length === 0);
      await started(quin, P(9));
      check("so the person the ID belongs to can pass with it", (await look(quin)).passed);
    }

    console.log("\n9. The number cannot be read");
    {
      const rae = await person("rae");
      const r1 = await started(rae, P(10), { refuse: true, processedHoursAgo: 49 });
      const state = await look(rae);
      check("a check older than Stripe's 48 hours: \"could not be read\", and it did not use up a try", state.refused === "unreadable" && !state.passed && !state.checking && state.triesLeft === IDENTITY_TRIES && (await checkRow(r1.id)).status === I.UNREADABLE);

      const sue = await person("sue");
      const s1 = await started(sue, P(11), { refuse: true, processedHoursAgo: 1 });
      const threw = await look(sue).then(() => false).catch((error) => error instanceof I.SensitiveRefused);
      check("a fresh check that Stripe refuses to hand out is a fault (a key set up wrongly), not the person's: nothing is decided", threw && (await checkRow(s1.id)).status === "started");

      const tom = await person("tom");
      const t1 = await started(tom, null);
      const tomState = await look(tom);
      check("a document with no number: \"could not be read\", not a used try, and nothing is linked", tomState.refused === "unreadable" && tomState.triesLeft === IDENTITY_TRIES && (await checkRow(t1.id)).idMark === null && (await claimsOf(tom)).length === 0);

      const sam = await person("sam");
      const f1 = await started(sam, P(12), { status: "requires_input", failed: true, recorded: "failed", refuse: true, processedHoursAgo: 60 });
      const samState = await look(sam);
      check("a failed check stays failed and stays a used try, however old it is", (await checkRow(f1.id)).status === "failed" && samState.triesLeft === IDENTITY_TRIES - 1 && samState.refused === null && (asked.sensitive.get(f1.sessionId) ?? 0) === 0);
    }

    console.log("\n10. Who gets a mark, and who does not");
    {
      const uma = await person("uma");
      const vic = await person("vic");
      await started(uma, P(13));
      await look(uma);
      const v1 = await started(vic, P(13), { notice: "2026-12-04" });
      const vicState = await look(vic);
      check("a check started under the older notice, which did not name the number, is finished the old way: passed, no mark, nothing linked", vicState.passed && (await checkRow(v1.id)).idMark === null && (await claimsOf(vic)).length === 0 && (asked.sensitive.get(v1.sessionId) ?? 0) === 1);
      check("and Stripe is not even asked for that check's number", asked.number.get(v1.sessionId) === false && asked.number.get([...answers.entries()].find(([, a]) => a.userId === uma.id)![0]) === true);

      const yan = await person("yan");
      const y1 = await started(yan, P(13), { born: now.getUTCFullYear() - 16 });
      await look(yan);
      const [yanRow] = await db.select().from(schema.user).where(eq(schema.user.id, yan.id));
      const yRow = await checkRow(y1.id);
      check("under 18 comes first: the account is paused as before, and the check gets no mark and sends no email", yanRow.pausedAt !== null && yRow.status === "verified" && yRow.adult === false && yRow.idMark === null && (await mailsTo(uma)).length === 0);

      // Without the secret nobody passes, and the check is read again later.
      const zoe = await person("zoe");
      const z1 = await started(zoe, P(14));
      delete process.env.ID_MARK_KEY;
      const without = await look(zoe);
      // The same moment, a 16-year-old's check: the age is read first, so the pause does not wait for the secret.
      const abe = await person("abe");
      await started(abe, P(15), { born: now.getUTCFullYear() - 16 });
      await look(abe);
      process.env.ID_MARK_KEY = KEY;
      check("without the secret for the mark nobody passes: the check waits", !without.passed && without.checking && (await checkRow(z1.id)).idMark === null);
      check("but an under-18 result still pauses the account without it", (await db.select().from(schema.user).where(eq(schema.user.id, abe.id)))[0].pausedAt !== null);
      check("and the waiting check passes once the secret is there", (await look(zoe)).passed && (await claimsOf(zoe)).length === 1);
    }

    console.log("\n11. Test keys without the switch: test accounts do not collide");
    {
      delete process.env.ID_MARK_TEST_SHARED;
      const wes = await person("wes");
      const xia = await person("xia");
      const w1 = await started(wes, "000000000");
      const x1 = await started(xia, "000000000");
      const [w, x] = [await look(wes), await look(xia)];
      const [wRow, xRow] = [await checkRow(w1.id), await checkRow(x1.id)];
      check("Stripe's test mode gives every check the same number, so the account is mixed into a test mark: both pass", w.passed && x.passed && wRow.idMark !== xRow.idMark && wRow.idMark!.startsWith(TEST_MARK) && xRow.idMark!.startsWith(TEST_MARK));
      process.env.ID_MARK_TEST_SHARED = "yes";
    }
  } finally {
    const ids = made.length ? made : ["-"];
    const callIds = calls.length ? calls : [randomUUID()];
    await db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.to, `oneid-${RUN}-%`), like(schema.emailOutbox.dedupeKey, `%oneid-${RUN}-%`)));
    await db.delete(schema.adminActions).where(or(inArray(schema.adminActions.targetUserId, ids), inArray(schema.adminActions.adminId, ids)));
    await db.delete(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids)));
    await db.delete(schema.payments).where(inArray(schema.payments.callId, callIds));
    await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db.delete(schema.idClaims).where(inArray(schema.idClaims.userId, ids));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
