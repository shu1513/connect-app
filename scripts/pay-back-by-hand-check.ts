/**
 * Testing tool: the founder closes a member's pay-back that could not go to the card
 * (plans/127-paid-by-hand.md), against Stripe's test mode and a PRIVATE test database. No real money moves.
 *
 * A host who is paid the usual way (through Connect). The same step for a host paid in her own name, and a
 * host's take-back that waits on such a pay-back, are in host-way-member-check.ts (piece 5c).
 *
 *   1. Mia's month is paid with Stripe's card whose refunds fail. $10.00 is owed back to her: Stripe confirms the
 *      refund and then says that it failed. Two more pay-backs of that month ($5.00 and $4.00) are refused by
 *      Stripe outright. All three are stopped, and Mia is on the list "Owed by hand" three times.
 *   2. Without a choice nothing is closed.
 *   3. "Nothing is owed" for the $5.00: closed with nothing paid, no email, no line in the books.
 *   4. "I paid it by hand" for the $4.00, pressed twice at the same moment: booked once.
 *   5. "I paid it by hand" for the $10.00: the month is finished. Pressed again, Stripe's message again, the
 *      helper hours later: nothing more happens.
 *   6. What Mia reads on the website and what the phone apps are sent; what kept her account from being deleted.
 *   7. Noa's month, with a bank dispute: open, or a message about one not handled yet (nothing is booked); lost
 *      (the line closes with the note and the month is left alone); won after all (the line is open again, and
 *      "I paid it by hand" then books it).
 *   8. A tip's or contribution's line on the list closes with a note as before, whatever choice is sent with it.
 *
 * What is real and what is pretended:
 *   real       every request to Stripe (the month's payment, each refund and Stripe's answers).
 *   pretended  the joining (the membership is written at its card step); the month's end (the closing step is
 *              handed a later clock, and no next month is written); the bank dispute (written onto the month).
 *
 * It refuses every database whose name does not end in "_check": it is made for a private one, never the shared
 * test database. Its rows stay there (people "bh-<run>-..."); its Stripe test customers are removed.
 *
 * Usage: DATABASE_URL=postgres://localhost/<name>_check NODE_OPTIONS=--conditions=react-server npx tsx scripts/pay-back-by-hand-check.ts
 *        (the condition lets a script load the code that answers the phone apps, which is marked for the server only)
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { isMembership } from "../mobile/src/lib/membership-rules";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 700)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  requireLocalDatabase();
  if (!new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_check")) throw new Error('This script only runs against a private database made for checking (a name ending in "_check"), never the shared test database.');
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const MC = await import("../src/lib/membership/charge");
  const P = await import("../src/lib/membership/payback");
  const L = await import("../src/lib/membership/locks");
  const Mo = await import("../src/lib/membership/months");
  const Owed = await import("../src/lib/disputes/owed-by-hand");
  const { membershipHealthProblems } = await import("../src/lib/membership/health");
  const { recordMonthDispute } = await import("../src/lib/membership/ending");
  const { MEMBER_WORDS, payBackState } = await import("../src/lib/membership/member-words");
  const { membershipPageFor } = await import("../src/lib/app-door/membership");
  const { stillOpenFor } = await import("../src/lib/profiles/wiping");
  const { APP_NAME } = await import("../src/lib/home/app-name");

  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const RUN = randomUUID().slice(0, 8);
  const months = schema.membershipMonths;
  const lines = schema.membershipRefunds;
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  type Person = { id: string; name: string; email: string };
  let made = 0;
  const people: Person[] = [];
  const before = await switches();
  async function person(kind: string, name: string): Promise<Person> {
    const stamp = new Date();
    const row = { id: `bh-${RUN}-${++made}-${kind}`, name, email: `byhand-${RUN}-${made}@example.test` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
    people.push(row);
    return row;
  }
  const plain = (parts: unknown[]) => parts.map((part) => (typeof part === "string" ? part : "<time>")).join("");

  try {
    const founder = await person("founder", "Fay Founder");
    await db.insert(schema.admins).values({ userId: founder.id });
    const host = await person("host", "Ana Host");
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle: `bh${RUN}`, handleKey: `bh${RUN}`, displayName: "Ana Onstage", pricePer15Cents: 1000, status: "approved", usConfirmedAt: new Date() });
    await db.insert(schema.identityChecks).values({ userId: host.id, stripeSessionId: `vs_bh_${host.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    await db.insert(schema.hostSettings).values({ userId: host.id, payoutsReady: true }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: host.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values({ hostId: host.id, weekday: 1, startMinute: 540, endMinute: 720 });
    await db.insert(schema.membershipOffers).values({ hostId: host.id, on: true, pricePer15Cents: 750, includedMinutes: 120 });
    await setSwitches({ memberships: "named", membershipsHosts: [host.id] });

    const M = async (id: string) => (await db.select().from(months).where(eq(months.id, id)))[0];
    const lineOf = async (id: string) => (await db.select().from(lines).where(eq(lines.id, id)))[0];
    const owedFor = async (lineId: string) => (await db.select().from(schema.owedByHand).where(like(schema.owedByHand.key, `%:pay-back:${lineId}:%`)))[0];
    const emailsFor = async (lineId: string) => db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `month-payback-by-hand:${lineId}`));
    const cardEmailsFor = async (lineId: string) => db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, `month-payback:${lineId}`));
    const triesOf = async (lineId: string) => (await db.select({ id: schema.moneyOperations.id }).from(schema.moneyOperations).where(like(schema.moneyOperations.label, `monthrefund:${lineId}:%`))).length;
    const byHandInBooks = async (monthId: string) => db.select().from(schema.ledgerEntries).where(and(eq(schema.ledgerEntries.monthId, monthId), eq(schema.ledgerEntries.kind, "customer_refund"), like(schema.ledgerEntries.note, "Paid by hand%")));
    const actionsOn = async (itemId: string) => db.select().from(schema.adminActions).where(eq(schema.adminActions.targetId, itemId));
    const close = (itemId: string, how: "paid" | "not_owed" | null, note: string) =>
      Owed.closeOwedByHand({ itemId, adminId: founder.id, note, how }).then(
        (result) => result,
        (error: Error) => {
          if (error instanceof Owed.OwedError) return `refused: ${error.message}`;
          throw error;
        },
      );

    /** A member whose first month ($60.00) is taken and running. */
    async function runningMonth(memberName: string, card: string) {
      const member = await person("member", memberName);
      const at = new Date();
      const { monthId, membershipId } = await db.transaction(async (tx) => {
        await L.lockCalendar(tx, host.id);
        const [m] = await tx.insert(schema.memberships).values({ hostId: host.id, customerId: member.id, status: "joining", period: 1, ownPricePer15Cents: 750, ownMinutes: 120, inviteId: randomUUID(), invitedAt: at, inviteExpiresAt: new Date(at.getTime() + 24 * HOUR), inviteOfferVersion: 1, inviteMinutes: 120 }).returning();
        const [agreement] = await tx.insert(schema.membershipAgreements).values({ membershipId: m.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, cardWordingVersion: "check", firstMonthNumber: 1, at }).returning();
        const [agreed] = await tx.update(schema.memberships).set({ agreementId: agreement.id }).where(eq(schema.memberships.id, m.id)).returning();
        return { membershipId: m.id, monthId: (await MC.writeDownMonth(tx, agreed, { originKey: `agreement:${agreement.id}`, agreementId: agreement.id, pricePer15Cents: 750, includedMinutes: 120, cardStepExpiresAt: new Date(at.getTime() + 30 * MIN) }, at)).id };
      });
      await MC.payNow({ monthId, memberId: member.id });
      await stripe().paymentIntents.confirm((await M(monthId)).stripePaymentIntentId!, { payment_method: card, return_url: "https://example.com/return" });
      await MC.syncMonth(monthId, new Date());
      await MC.takeNow(monthId, new Date());
      const month = await M(monthId);
      if (month.status !== "running") throw new Error(`The test month is not running (it is "${month.status}").`);
      return { member, monthId, membershipId };
    }
    const owe = (monthId: string, cents: number) => db.transaction(async (tx) => (await P.owePayBack(tx, (await L.lockForMonth(tx, monthId)).month, { amountCents: cents, sourceKey: `check:${randomUUID()}`, reason: "A check." })).refund);
    const failedAtStripe = async (refundId: string) => {
      for (let i = 0; i < 80; i++) {
        const seen = await stripe().refunds.retrieve(refundId);
        if (seen.status === "failed") return seen.failure_reason ?? "failed";
        await wait(5000);
      }
      return null;
    };
    /** PRETENDED: the month's end. The closing step is handed a clock a minute after it; no next month is written. */
    const closeAtItsEnd = (monthId: string) =>
      db.transaction(async (tx) => {
        const { month } = await L.lockForMonth(tx, monthId);
        return Mo.closeAtEnd(tx, month, new Date(month.endsAt!.getTime() + MIN));
      });

    // -----------------------------------------------------------------------------------------------------------
    // 1. Two months on the card whose refunds fail. REAL: Stripe says "paid" and, a minute or two later, "failed".
    // -----------------------------------------------------------------------------------------------------------
    console.log("\n1. Pay-backs that cannot go to the card (this waits for Stripe, one to three minutes)");
    const mia = await runningMonth("Mia Member", "pm_card_refundFail");
    const noa = await runningMonth("Noa Member", "pm_card_refundFail");
    const ten = await owe(mia.monthId, 1000);
    const three = await owe(noa.monthId, 300);
    await P.sendPayBack(ten.id, new Date());
    await P.sendPayBack(three.id, new Date());
    const [tenSent, threeSent] = [await lineOf(ten.id), await lineOf(three.id)];
    const [whyTen, whyThree] = await Promise.all([tenSent.stripeRefundId ? failedAtStripe(tenSent.stripeRefundId) : null, threeSent.stripeRefundId ? failedAtStripe(threeSent.stripeRefundId) : null]);
    check("REAL: Stripe first confirms both pay-backs and then says that they failed", tenSent.status === "done" && threeSent.status === "done" && whyTen !== null && whyThree !== null, { ten: tenSent.status, three: threeSent.status, whyTen, whyThree });
    await P.payBackFailedLate(ten.id, tenSent.stripeRefundId!, whyTen ?? "failed");
    await P.payBackFailedLate(three.id, threeSent.stripeRefundId!, whyThree ?? "failed");
    // REAL: two more pay-backs of Mia's month. Stripe takes no other refund of that charge: each is stopped at once.
    const later = new Date(Date.now() + 3 * HOUR);
    const five = await owe(mia.monthId, 500);
    await P.sendPayBack(five.id, later);
    const four = await owe(mia.monthId, 400);
    await P.sendPayBack(four.id, later);
    const stopped = await Promise.all([ten, five, four, three].map((line) => lineOf(line.id)));
    check("all four are owed and stopped for good", stopped.every((line) => line.status === "owed" && line.stoppedAt !== null && line.byHand === null), stopped.map((line) => [line.amountCents, line.status, line.stoppedAt]));
    await closeAtItsEnd(mia.monthId);
    const closedMonth = await M(mia.monthId);
    check("Mia's month is over and cannot finish: $19.00 is still to be paid back, nothing is paid back", closedMonth.status === "closed" && closedMonth.toPayBackCents === 1900 && closedMonth.paidBackCents === 0 && closedMonth.expiredCents === 4100, { status: closedMonth.status, toPayBack: closedMonth.toPayBackCents, paidBack: closedMonth.paidBackCents, expired: closedMonth.expiredCents });
    const list = await Owed.owedByHandForFounder();
    const miasLines = list.open.filter((item) => item.personId === mia.member.id);
    check('Mia is on the list "Owed by hand" three times, and each line is known as a member\'s pay-back', miasLines.length === 3 && [ten, five, four].every((line) => miasLines.some((item) => Owed.stoppedPayBackOf(item) === line.id && item.amountCents === line.amountCents)), miasLines.map((item) => [item.key, item.amountCents]));
    check("each line says which membership and month it is about", miasLines.every((item) => item.about === "Membership with Ana Host, month 1."), miasLines.map((item) => item.about));
    const openBefore = (await stillOpenFor(mia.member.id, later)).map((one) => one.why);
    check("Mia's account could not be deleted: money is still to be paid back, the month is not finished, lines are open", openBefore.some((why) => why.includes("still to be paid back")) && openBefore.some((why) => why.includes("month is not finished")) && openBefore.some((why) => why.includes("Owed by hand")), openBefore);
    const [itemTen, itemFive, itemFour, itemThree] = await Promise.all([ten, five, four, three].map((line) => owedFor(line.id)));

    // -----------------------------------------------------------------------------------------------------------
    console.log("\n2. Without a choice, or without a note, nothing is closed");
    // -----------------------------------------------------------------------------------------------------------
    const noChoice = await close(itemFive.id, null, "Paid by bank transfer.");
    const noNote = await close(itemFive.id, "paid", " ");
    const afterNothing = await M(mia.monthId);
    check("a member's pay-back is not closed without a choice or without a note, and nothing changed", String(noChoice).startsWith("refused: Choose first") && String(noNote).startsWith("refused: Write a short note") && (await owedFor(five.id)).closedAt === null && (await lineOf(five.id)).status === "owed" && afterNothing.toPayBackCents === 1900, { noChoice, noNote });

    // -----------------------------------------------------------------------------------------------------------
    console.log('\n3. "Nothing is owed" for the $5.00');
    // -----------------------------------------------------------------------------------------------------------
    const notOwed = await close(itemFive.id, "not_owed", "She told us to keep it.");
    const fiveAfter = await lineOf(five.id);
    const monthAfterFive = await M(mia.monthId);
    const itemFiveAfter = await owedFor(five.id);
    const fiveActions = await actionsOn(itemFive.id);
    check("it is closed in the membership with nothing paid: the line is done and marked not owed, with no refund number", notOwed === "booked" && fiveAfter.status === "done" && fiveAfter.byHand === "not_owed" && fiveAfter.stripeRefundId === null && fiveAfter.finishedAt !== null, { notOwed, status: fiveAfter.status, byHand: fiveAfter.byHand });
    check("the month has $5.00 less to pay back and is not finished yet: $14.00 is still open", monthAfterFive.toPayBackCents === 1400 && monthAfterFive.paidBackCents === 500 && monthAfterFive.status === "closed", { toPayBack: monthAfterFive.toPayBackCents, paidBack: monthAfterFive.paidBackCents, status: monthAfterFive.status });
    check("no money moved, so the books get no line and Mia gets no email", (await byHandInBooks(mia.monthId)).length === 0 && (await emailsFor(five.id)).length === 0);
    check("the line on the list is closed with the choice and the note, and it is in the record of the founder's actions", itemFiveAfter.closedAt !== null && itemFiveAfter.closedBy === founder.id && itemFiveAfter.closedNote === "Nothing is owed: She told us to keep it." && fiveActions.length === 1 && fiveActions[0].action === "owed by hand: closed, a member's pay-back not owed" && fiveActions[0].targetUserId === mia.member.id && fiveActions[0].detail === "She told us to keep it.", { note: itemFiveAfter.closedNote, actions: fiveActions.map((one) => one.action) });
    const fiveWords = plain(MEMBER_WORDS.payBack(fiveAfter, payBackState(fiveAfter, monthAfterFive)));
    check("Mia reads that it was closed with nothing paid, never that it was paid back", fiveWords.startsWith("$5.00 was to be paid back to you.") && fiveWords.includes("with nothing paid: it is not owed any more") && !fiveWords.includes("$5.00 paid back"), fiveWords);

    // -----------------------------------------------------------------------------------------------------------
    console.log('\n4. "I paid it by hand" for the $4.00, pressed twice at the same moment');
    // -----------------------------------------------------------------------------------------------------------
    const twice = await Promise.all([close(itemFour.id, "paid", "Bank transfer on 16 December."), close(itemFour.id, "paid", "Bank transfer on 16 December.")]);
    const fourAfter = await lineOf(four.id);
    const monthAfterFour = await M(mia.monthId);
    const fourBooks = await byHandInBooks(mia.monthId);
    const fourEmails = await emailsFor(four.id);
    check("it is booked once: one press says so, the other finds the line closed", twice.filter((one) => one === "booked").length === 1 && twice.filter((one) => one === false).length === 1, twice);
    check("the line is done and marked paid by hand; the month has $10.00 left to pay back", fourAfter.status === "done" && fourAfter.byHand === "paid" && fourAfter.stripeRefundId === null && monthAfterFour.toPayBackCents === 1000 && monthAfterFour.paidBackCents === 900 && monthAfterFour.status === "closed", { status: fourAfter.status, byHand: fourAfter.byHand, toPayBack: monthAfterFour.toPayBackCents, paidBack: monthAfterFour.paidBackCents });
    check("the books have one line for it, with no Stripe number and with the founder's note, and Mia gets one email", fourBooks.length === 1 && fourBooks[0].amountCents === -400 && fourBooks[0].stripeRef === null && (fourBooks[0].note ?? "").includes("Bank transfer on 16 December.") && fourEmails.length === 1 && (await actionsOn(itemFour.id)).length === 1, { books: fourBooks.map((one) => [one.amountCents, one.note]), emails: fourEmails.length });

    // -----------------------------------------------------------------------------------------------------------
    console.log('\n5. "I paid it by hand" for the $10.00: the month is finished, once');
    // -----------------------------------------------------------------------------------------------------------
    const paid = await close(itemTen.id, "paid", "Sent $10.00 by bank transfer, reference 4471.");
    const tenAfter = await lineOf(ten.id);
    const finished = await M(mia.monthId);
    const tenEmails = await emailsFor(ten.id);
    check("the $10.00 is booked as paid by hand, and the month is finished: nothing is left to pay back, $19.00 counts as paid back", paid === "booked" && tenAfter.status === "done" && tenAfter.byHand === "paid" && tenAfter.stripeRefundId === null && finished.status === "finished" && finished.toPayBackCents === 0 && finished.paidBackCents === 1900, { paid, status: finished.status, toPayBack: finished.toPayBackCents, paidBack: finished.paidBackCents });
    // (When Stripe first confirmed this refund, Mia was told "paid back to your card". That email is there, and this one is written all the same.)
    check("Mia's email says that it was paid another way, not to her card, also after the earlier email that said it had gone to her card", (await cardEmailsFor(ten.id)).length === 1 && tenEmails.length === 1 && tenEmails[0].to === mia.member.email && tenEmails[0].subject === "$10.00 paid back to you" && tenEmails[0].body.includes(`It could not go to your card, so ${APP_NAME} paid it another way.`) && !tenEmails[0].body.includes("paid back to your card"), tenEmails.map((one) => [one.subject, one.body.slice(0, 200)]));
    const again = await close(itemTen.id, "paid", "Pressed again.");
    const againOther = await close(itemTen.id, "not_owed", "Pressed again, the other choice.");
    const lateMessage = await P.payBackFailedLate(ten.id, tenSent.stripeRefundId!, "Stripe's message, once more");
    const triesBefore = await triesOf(ten.id);
    await P.sendPayBack(ten.id, new Date(Date.now() + 6 * HOUR));
    await P.runPayBacks(new Date(Date.now() + 9 * HOUR));
    const settled = await M(mia.monthId);
    check("pressed again (either choice), Stripe's message once more, the helper hours later: nothing more happens", again === false && againOther === false && lateMessage === false && (await triesOf(ten.id)) === triesBefore && (await lineOf(ten.id)).status === "done" && (await lineOf(ten.id)).byHand === "paid" && settled.status === "finished" && settled.paidBackCents === 1900 && (await byHandInBooks(mia.monthId)).length === 2 && (await emailsFor(ten.id)).length === 1 && (await actionsOn(itemTen.id)).length === 1 && (await owedFor(ten.id)).closedNote === "Paid by hand: Sent $10.00 by bank transfer, reference 4471.", { again, againOther, lateMessage, status: settled.status });

    // -----------------------------------------------------------------------------------------------------------
    console.log("\n6. What Mia reads, what the phone apps are sent, and her account");
    // -----------------------------------------------------------------------------------------------------------
    const allLines = await db.select().from(lines).where(eq(lines.monthId, mia.monthId));
    const tenWords = plain(MEMBER_WORDS.payBack(tenAfter, payBackState(tenAfter, finished)));
    const receipt = MEMBER_WORDS.receiptPlaces(finished, allLines);
    check("the website: the $10.00 is paid back to her, another way, and nowhere 'to your card'", tenWords === `$10.00 paid back to you on <time>. It could not go to your card, so ${APP_NAME} paid it another way. A check.` && !tenWords.includes("will write to you"), tenWords);
    check("the receipt: $14.00 paid back, and the $5.00 apart as closed with nothing paid", receipt.includes("Paid back: $14.00.") && receipt.endsWith("Closed with nothing paid: $5.00.") && !receipt.includes("still to be paid back"), receipt);
    const appPage = await membershipPageFor({ id: mia.member.id, paused: false }, mia.membershipId, "on", new Date());
    const appMonth = appPage?.receipts.months[0];
    const appWords = (appMonth?.payBacks ?? []).map((line) => `${line.state}: ${plain(line.words)}`);
    check(
      "the phone apps are sent the same sentences, each line with a state they know, and the apps' own check takes the page",
      isMembership(JSON.parse(JSON.stringify(appPage))) && appWords.length === 3 && appWords.every((words) => words.startsWith("paid: ")) && appWords.filter((words) => words.includes("paid it another way")).length === 2 && appWords.filter((words) => words.includes("with nothing paid")).length === 1 && appWords.every((words) => !words.includes("to your card on")) && (appMonth?.lines ?? []).some((line) => plain(line).includes("Closed with nothing paid: $5.00.")),
      appWords,
    );
    const openAfter = (await stillOpenFor(mia.member.id, later)).map((one) => one.why);
    check("nothing of this keeps Mia's account from being deleted any more", !openAfter.some((why) => why.includes("still to be paid back") || why.includes("month is not finished") || why.includes("Owed by hand")), openAfter);
    check("the health check has nothing to say about these pay-backs", !(await membershipHealthProblems(later)).some((line) => line.includes("pay-back")), await membershipHealthProblems(later));

    // -----------------------------------------------------------------------------------------------------------
    console.log("\n7. Noa's month, with a bank dispute (PRETENDED: written onto the month)");
    // -----------------------------------------------------------------------------------------------------------
    await db.update(months).set({ dispute: "open" }).where(eq(months.id, noa.monthId));
    const whileOpen = [await close(itemThree.id, "paid", "Bank transfer."), await close(itemThree.id, "not_owed", "The bank decides.")];
    check("while the bank looks at the dispute, neither choice is taken and the line stays open", whileOpen.every((one) => String(one).startsWith("refused: This month's payment is disputed")) && (await owedFor(three.id)).closedAt === null && (await lineOf(three.id)).status === "owed", whileOpen);
    // A message from Stripe about a bank dispute that the app has not handled yet: it may be about this very payment.
    await db.update(months).set({ dispute: "none" }).where(eq(months.id, noa.monthId));
    const messageId = `evt_bh_${RUN}`;
    await db.insert(schema.stripeEvents).values({ id: messageId, type: "charge.dispute.created", payload: "{}" });
    const whileWaiting = await close(itemThree.id, "paid", "Bank transfer.");
    await db.delete(schema.stripeEvents).where(eq(schema.stripeEvents.id, messageId));
    check("while a message from Stripe about a bank dispute waits to be handled, nothing is booked either", String(whileWaiting).startsWith("refused: A message from Stripe about a bank dispute is being handled") && (await owedFor(three.id)).closedAt === null && (await lineOf(three.id)).status === "owed", whileWaiting);
    await db.update(months).set({ dispute: "lost" }).where(eq(months.id, noa.monthId));
    const noaBefore = await M(noa.monthId);
    const afterLost = await close(itemThree.id, "paid", "Sent by bank transfer before the bank decided.");
    const noaAfter = await M(noa.monthId);
    const threeAfter = await lineOf(three.id);
    check("after a lost dispute the month is over for good: the line on the list closes with the note, and the month is left alone", afterLost === true && (await owedFor(three.id)).closedAt !== null && (await owedFor(three.id)).closedNote === "Paid by hand: Sent by bank transfer before the bank decided." && threeAfter.status === "owed" && threeAfter.byHand === null && noaAfter.toPayBackCents === noaBefore.toPayBackCents && noaAfter.paidBackCents === noaBefore.paidBackCents && noaAfter.status === noaBefore.status && (await emailsFor(three.id)).length === 0, { afterLost, line: threeAfter.status, toPayBack: noaAfter.toPayBackCents });
    const onClosed = await close(itemThree.id, "paid", "Pressed on a closed line.");
    check("a press on a line that is already closed changes nothing", onClosed === false && (await lineOf(three.id)).status === "owed" && (await actionsOn(itemThree.id)).length === 1, { onClosed });
    // The bank decides the other way after all (the app's own step for that; the month's state before it is PRETENDED).
    await recordMonthDispute(noa.monthId, "won", new Date());
    const reopened = await owedFor(three.id);
    check("when the bank then decides the other way, the pay-back is owed again and its line on the list is open again, with the earlier note still on it (so nobody pays twice)", reopened.closedAt === null && reopened.closedBy === null && reopened.closedNote === "Paid by hand: Sent by bank transfer before the bank decided." && (await Owed.owedByHandForFounder()).open.find((item) => item.id === itemThree.id)?.closedNote === reopened.closedNote && (await lineOf(three.id)).status === "owed" && (await Owed.openOwedByHandOf(noa.member.id)).some((item) => item.id === itemThree.id), { closedAt: reopened.closedAt });
    const afterWon = await close(itemThree.id, "paid", "Sent by bank transfer.");
    const threeDone = await lineOf(three.id);
    check("and now \"I paid it by hand\" books it", afterWon === "booked" && threeDone.status === "done" && threeDone.byHand === "paid" && (await emailsFor(three.id)).length === 1 && (await M(noa.monthId)).paidBackCents === noaAfter.paidBackCents + 300, { afterWon, status: threeDone.status });

    // -----------------------------------------------------------------------------------------------------------
    console.log("\n8. Every other line on the list closes with a note, as before");
    // -----------------------------------------------------------------------------------------------------------
    const giver = await person("giver", "Ben Giver");
    const event = `contribution-refund:${randomUUID()}`;
    await db.transaction((tx) => Owed.writeOwedByHand(tx, { personId: giver.id, reason: "refund_failed", amountCents: 700, currency: "usd", event }));
    const [tipItem] = await Owed.openOwedByHandOf(giver.id);
    const tipNoChoice = await close(tipItem.id, null, "Sent by bank transfer.");
    const [tipAfter] = await db.select().from(schema.owedByHand).where(eq(schema.owedByHand.id, tipItem.id));
    const tipActions = await actionsOn(tipItem.id);
    check("a tip's or contribution's refund that failed needs no choice: it closes with the note alone, and the record says what it always said", Owed.stoppedPayBackOf(tipItem) === null && tipNoChoice === true && tipAfter.closedNote === "Sent by bank transfer." && tipActions.length === 1 && tipActions[0].action === "owed by hand: closed", { tipNoChoice, note: tipAfter.closedNote });
    const event2 = `contribution-refund:${randomUUID()}`;
    await db.transaction((tx) => Owed.writeOwedByHand(tx, { personId: giver.id, reason: "refund_failed", amountCents: 300, currency: "usd", event: event2 }));
    const [tipItem2] = await Owed.openOwedByHandOf(giver.id);
    const tipWithChoice = await close(tipItem2.id, "paid", "Sent by bank transfer.");
    const [tipAfter2] = await db.select().from(schema.owedByHand).where(eq(schema.owedByHand.id, tipItem2.id));
    check("a choice sent with such a line is not used", tipWithChoice === true && tipAfter2.closedNote === "Sent by bank transfer." && (await actionsOn(tipItem2.id))[0]?.action === "owed by hand: closed", { tipWithChoice, note: tipAfter2.closedNote });
    // (The database itself: a line cannot be marked "by hand" unless it is done, was stopped and has no Stripe number.)
    const [notDone] = await db.select({ id: lines.id }).from(lines).where(and(eq(lines.monthId, noa.monthId), eq(lines.status, "owed"))).limit(1);
    const wrongMark = notDone ? await db.update(lines).set({ byHand: "paid" }).where(eq(lines.id, notDone.id)).then(() => "taken", () => "refused") : "no owed line to try it on";
    check("the database refuses the mark on a line that is not done", wrongMark === "refused", wrongMark);
  } finally {
    await setSwitches({ memberships: before.memberships, membershipsHosts: before.membershipsHosts }).catch((error) => console.error("could not put the memberships switch back", error));
    // The Stripe test customers this run made.
    const ids = people.map((one) => one.id);
    if (ids.length > 0) {
      for (const row of await db.select({ id: schema.stripeCustomers.stripeCustomerId }).from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids))) await stripe().customers.del(row.id).catch(() => undefined);
    }
  }
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error instanceof Error ? `${error.name}: ${error.message.slice(0, 900)}\n${(error.stack ?? "").split("\n").slice(1, 6).join("\n")}` : error);
  process.exit(1);
});
