/**
 * Testing tool: "do not delete yet", rule 1 (plans/81-do-not-delete-yet.md), against the local
 * database. A record is not deleted while something about the same call is still open: a refund
 * request that still needs an answer, a report staff have not closed, or a bank dispute the bank
 * has not decided. It makes its own people, calls, requests, reports, disputes and emails,
 * changes nobody else's rows, needs neither Stripe nor the running app, and removes what it made.
 *
 * What it proves, with records that are all past their time:
 *   1. Maria's example: the texts of her answered refund request, and their copies in the emails,
 *      stay while the bank has not decided a dispute about that call's payment, and go once it has.
 *   2. The picture of a closed report stays while the refund request for its call still needs an
 *      answer; a report made from the request for that call is followed to the call.
 *   3. The picture of a closed report stays while another report about the same call is open.
 *   4. A dispute about a membership month holds the records of a call paid from that month.
 *   5. An email stays with its record, and an email that belongs to no open case is emptied.
 *   6. A bank dispute about a contribution, which names no call, keeps its own emails until the
 *      bank has decided.
 *   And in each part: a record with nothing open still goes on time.
 *
 * Usage: npx tsx scripts/keep-while-open-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const DAY = 24 * 3_600_000;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema: s } = await import("../src/db");
  const { stillNeeded } = await import("../src/lib/still-needed");
  const R = await import("../src/lib/refunds/requests");
  const P = await import("../src/lib/safety/report-picture");
  const Retention = await import("../src/lib/retention");

  const now = new Date();
  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  /** Past one year, past 6 months after a closing, and past two years. */
  const YEAR_AGO = ago(400);
  const SEVEN_MONTHS_AGO = ago(215);
  const TWO_YEARS_AGO = ago(2 * 365 + 30);
  const NOTE = `KEEPCHECK${RUN} the picture kept freezing`;
  const SUMMARY = `{"check":"${RUN}"}`;
  const ANSWER = `KEEPCHECK${RUN} Tom's answer to Maria`;
  const RECORD = `{"record":"${RUN}"}`;

  const maria = { id: `keep-${RUN}-maria`, name: "Keep Maria", email: `keepcheck-${RUN}-maria@example.test` };
  const tom = { id: `keep-${RUN}-tom`, name: "Keep Tom", email: `keepcheck-${RUN}-tom@example.test` };
  const made = { projects: [] as string[], contributions: [] as string[], contributionPayments: [] as string[], calls: [] as string[], bookings: [] as string[], payments: [] as string[], requests: [] as string[], reports: [] as string[], disputes: [] as string[], emails: [] as string[], memberships: [] as string[], agreements: [] as string[], months: [] as string[] };

  /** A call Maria had with Tom more than a year ago. */
  async function call() {
    const [row] = await db.insert(s.calls).values({ hostId: tom.id, customerId: maria.id, startsAt: ago(401), endsAt: new Date(ago(401).getTime() + 600_000), closedAt: ago(400.9), roomName: `keepcheck-${randomUUID()}`, pricePer15Cents: 2000 }).returning({ id: s.calls.id });
    made.calls.push(row.id);
    return row.id;
  }
  /** The call's payment as our own record of it: on hold, or taken. `monthId`: paid from a membership month. */
  async function payment(callId: string, status: "held" | "charged", monthId?: string) {
    const [row] = await db
      .insert(s.payments)
      .values({ callId, kind: monthId ? "member_call" : "card", monthId: monthId ?? null, coversFrom: ago(401), coversUntil: new Date(ago(401).getTime() + 600_000), pricePer15Cents: 2000, bookedCents: 1333, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status })
      .returning({ id: s.payments.id });
    made.payments.push(row.id);
    return row.id;
  }
  /** The request for a call, as a report names it. With `callId`: the request became that call. */
  async function booking(callId: string | null) {
    const [row] = await db
      .insert(s.bookings)
      .values({ hostId: tom.id, customerId: maria.id, startsAt: ago(401), endsAt: new Date(ago(401).getTime() + 600_000), lengthMinutes: 10, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 1333, freeCancelMinutes: 0, stage: callId ? "accepted" : "declined", source: "customer", requestKey: randomUUID(), callId })
      .returning({ id: s.bookings.id });
    made.bookings.push(row.id);
    return row.id;
  }
  async function email(key: string | null, sentAt: Date, body = `Text about ${NOTE}`) {
    const [row] = await db.insert(s.emailOutbox).values({ to: maria.email, kind: "booking", subject: "Subject of the check", body, dedupeKey: key, status: "sent", sentAt, createdAt: sentAt }).returning({ id: s.emailOutbox.id });
    made.emails.push(row.id);
    return row.id;
  }
  /** A refund request with its texts, asked more than a year ago, and the two emails that quote it. */
  async function request(callId: string, status: "asked" | "answered", askedAt = YEAR_AGO) {
    const [row] = await db
      .insert(s.refundRequests)
      .values({ callId, customerId: maria.id, reason: "other", note: NOTE, summary: SUMMARY, message: status === "answered" ? ANSWER : null, autoRecord: status === "answered" ? RECORD : null, askedAt, status, ...(status === "answered" ? { decidedBy: tom.id, decidedAs: "host", decidedAt: askedAt } : {}) })
      .returning({ id: s.refundRequests.id });
    made.requests.push(row.id);
    return { id: row.id, toHost: await email(`refund-request:${row.id}:host`, askedAt), answer: await email(`refund-request:${row.id}:answer`, askedAt), decided: await email(`refund-decided:${row.id}:host`, askedAt) };
  }
  /** A report by Maria about Tom, with a picture. `closedAt`: staff closed it then; without it the report is open. */
  async function report(context: "call" | "booking" | "profile", contextId: string, closedAt: Date | null) {
    // (A report keeps the number of its call or request as it was sent: `contextId` may be in capital letters.)
    const [row] = await db
      .insert(s.reports)
      .values({ reporterId: maria.id, reportedId: tom.id, context, contextId, reason: "other", text: `Report of the check ${RUN}`, status: closedAt ? "closed" : "open", closedAt, closedBy: closedAt ? tom.id : null, createdAt: ago(420) })
      .returning({ id: s.reports.id });
    made.reports.push(row.id);
    await db.insert(s.reportPictures).values({ reportId: row.id, uploadedBy: maria.id, bytes: Buffer.from("not a real picture") });
    return row.id;
  }
  async function dispute(over: { paymentId: string } | { monthId: string } | { contributionPaymentId: string }) {
    const id = `du_keepcheck${randomUUID().replace(/-/g, "")}`;
    await db.insert(s.disputes).values({ id, ...over, hostId: tom.id, customerId: maria.id, amountCents: 1333, reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt: ago(30) });
    made.disputes.push(id);
    return id;
  }
  const bankDecides = (id: string) => db.update(s.disputes).set({ outcome: "won", status: "won", endedAt: now }).where(eq(s.disputes.id, id));
  const staffClose = (id: string) => db.update(s.reports).set({ status: "closed", closedAt: now, closedBy: tom.id }).where(eq(s.reports.id, id));

  const requestNow = async (id: string) => (await db.select().from(s.refundRequests).where(eq(s.refundRequests.id, id)))[0];
  const emailNow = async (id: string) => (await db.select().from(s.emailOutbox).where(eq(s.emailOutbox.id, id)))[0];
  const hasPicture = async (reportId: string) => (await db.select({ id: s.reportPictures.reportId }).from(s.reportPictures).where(eq(s.reportPictures.reportId, reportId))).length === 1;
  /** Every text of the request is there, word for word. `answered`: with Tom's answer and the app's own record. */
  const hasTexts = async (id: string, answered = true) => {
    const row = await requestNow(id);
    return row.note === NOTE && row.summary === SUMMARY && row.message === (answered ? ANSWER : null) && row.autoRecord === (answered ? RECORD : null);
  };
  /** Every text of the request is gone, each one of them. */
  const noTexts = async (id: string) => {
    const row = await requestNow(id);
    return row.note === "" && row.summary === null && row.message === null && row.autoRecord === null;
  };
  const quotes = async (id: string) => (await emailNow(id)).body.includes(NOTE);
  const whole = async (id: string) => {
    const row = await emailNow(id);
    return row.to === maria.email && row.subject !== "" && row.body !== "";
  };
  const emptied = async (id: string) => {
    const row = await emailNow(id);
    return row.to === "" && row.subject === "" && row.body === "";
  };
  /** The three timers as the helper runs them, held to this run's rows. */
  const forget = async () => R.forgetOldRequests(now, await stillNeeded(), { requestIds: made.requests });
  const pictures = () => P.deleteOldReportPictures(now, { reportIds: made.reports });
  const emails = () => Retention.emptyOldEmails(now, { emailKeyLike: "", userIds: [], codeLike: "", counterKeyLike: "", emailIds: made.emails });

  try {
    await db.insert(s.user).values([
      { ...maria, emailVerified: true },
      { ...tom, emailVerified: true },
    ]);

    console.log("\n1. Maria's example: an answered refund request, and then the bank opens a dispute");
    {
      const a = await call();
      const paid = await payment(a, "charged");
      const hers = await request(a, "answered");
      // Beside it: a call of the same age with nothing open.
      const quiet = await request(await call(), "answered");
      const bank = await dispute({ paymentId: paid });

      const needed = await stillNeeded();
      check("the open dispute makes the request of its call needed, and itself", needed.requestIds.includes(hers.id) && needed.disputeIds.includes(bank) && !needed.requestIds.includes(quiet.id));
      await forget();
      check("the texts are more than a year old, and stay while the bank has not decided", await hasTexts(hers.id));
      check("and so do their copies in the emails about the request", (await quotes(hers.toHost)) && (await quotes(hers.answer)));
      check("a request of the same age with nothing open loses every text on time, and its emails their copies", (await noTexts(quiet.id)) && !(await quotes(quiet.toHost)) && !(await quotes(quiet.answer)));

      await bankDecides(bank);
      check("once the bank has decided, nothing about the call is needed", !(await stillNeeded()).requestIds.includes(hers.id));
      await forget();
      check("and at the next round every text is gone, with the copies in the emails; the request itself stays", (await noTexts(hers.id)) && !(await quotes(hers.toHost)) && !(await quotes(hers.answer)) && (await requestNow(hers.id)).status === "answered");
    }

    console.log("\n2. A picture, and a refund request for the same call that still needs an answer");
    {
      const b = await call();
      await payment(b, "held");
      const waiting = await request(b, "asked");
      const fromCall = await report("call", b, SEVEN_MONTHS_AGO);
      const fromRequest = await report("booking", await booking(b), SEVEN_MONTHS_AGO);
      // Reports that name no call: made from a page, and from a request that never became a call.
      const fromPage = await report("profile", tom.id, SEVEN_MONTHS_AGO);
      const noCall = await report("booking", await booking(null), SEVEN_MONTHS_AGO);

      check("the request still needs an answer by the app's own test", (await R.unansweredRequests()).some((one) => one.request.id === waiting.id));
      check("the two pictures of reports with no call go on time", (await pictures()) === 2 && !(await hasPicture(fromPage)) && !(await hasPicture(noCall)));
      check("the picture of the report made from the call stays past its 6 months", await hasPicture(fromCall));
      check("and so does the picture of the report made from the request for that call", await hasPicture(fromRequest));
      await forget();
      check("the unanswered request keeps its own texts past the year", await hasTexts(waiting.id, false));

      // Staff close the request.
      await db.update(s.refundRequests).set({ status: "closed", decidedAs: "admin", decidedAt: now }).where(eq(s.refundRequests.id, waiting.id));
      check("once the request is closed, both pictures go at the next round", (await pictures()) === 2 && !(await hasPicture(fromCall)) && !(await hasPicture(fromRequest)));
      await forget();
      check("and the request's texts with them", await noTexts(waiting.id));
    }

    console.log("\n3. The picture of a closed report, and another report about the same call that is open");
    {
      const c = await call();
      const closed = await report("call", c, SEVEN_MONTHS_AGO);
      // The same call, with its number sent in capital letters: it is the same call.
      const capitals = await report("call", c.toUpperCase(), SEVEN_MONTHS_AGO);
      const open = await report("booking", (await booking(c)).toUpperCase(), null);
      check("an open report keeps its own picture, however old", (await pictures()) === 0 && (await hasPicture(open)));
      check("and the picture of the closed report about the same call stays with it", await hasPicture(closed));
      check("also when a report spelled the number of the call or the request in capital letters", await hasPicture(capitals));
      await staffClose(open);
      check("once the open report is closed, the older pictures go; the one just closed has its own 6 months", (await pictures()) === 2 && !(await hasPicture(closed)) && !(await hasPicture(capitals)) && (await hasPicture(open)));
    }

    console.log("\n4. A bank dispute about a membership month");
    {
      const [membership] = await db.insert(s.memberships).values({ hostId: tom.id, customerId: maria.id, status: "ended", period: 1 }).returning({ id: s.memberships.id });
      made.memberships.push(membership.id);
      const [agreement] = await db.insert(s.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: ago(430) }).returning({ id: s.membershipAgreements.id });
      made.agreements.push(agreement.id);
      const [month] = await db
        .insert(s.membershipMonths)
        .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `keepcheck-${randomUUID()}`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "finished", usedCents: 6000, takenAt: ago(430), takenCents: 6000, startsAt: ago(430), endsAt: ago(400) })
        .returning({ id: s.membershipMonths.id });
      made.months.push(month.id);

      const d = await call();
      await payment(d, "charged", month.id);
      const members = await request(d, "answered");
      const picture = await report("call", d, SEVEN_MONTHS_AGO);
      const bank = await dispute({ monthId: month.id });
      await forget();
      check("the dispute about the month holds the texts of a call paid from it", await hasTexts(members.id));
      check("and the picture of a report about that call", (await pictures()) === 0 && (await hasPicture(picture)));
      await bankDecides(bank);
      await forget();
      check("once the bank has decided, both go", (await pictures()) === 1 && (await noTexts(members.id)));
    }

    console.log("\n5. Emails more than two years old");
    {
      const e = await call();
      const paid = await payment(e, "charged");
      const old = await request(e, "answered", TWO_YEARS_AGO);
      // The open thing: a report about the call that staff have not closed, with the email staff got about it.
      const open = await report("call", e.toUpperCase(), null);
      const toStaff = await email(`report:${open}:${tom.id}`, TWO_YEARS_AGO);
      // The email a host gets when a report "Someone else took my call" about her opens.
      const toHost = await email(`face-check:told:${open}`, TWO_YEARS_AGO);
      // A report about the same call that was closed long ago, and a dispute about it the bank decided long ago.
      const closed = await report("call", e, TWO_YEARS_AGO);
      const toReporter = await email(`report-closed:${closed}`, TWO_YEARS_AGO);
      const bank = await dispute({ paymentId: paid });
      await bankDecides(bank);
      const aboutDispute = await email(`dispute:${bank}:opened:customer:${maria.id}`, TWO_YEARS_AGO);
      // Emails that belong to no open case.
      const plain = await email(`keepcheck-${RUN}:plain`, TWO_YEARS_AGO);
      const noKey = await email(null, TWO_YEARS_AGO);
      const quiet = await request(await call(), "answered", TWO_YEARS_AGO);
      // A key that only looks alike: the request's number is not where a record's number stands.
      const lookalike = await email(`follow-post:${old.id}:x`, TWO_YEARS_AGO);

      const first = await emails();
      check("the emails that belong to no open case are emptied: a plain one, one with no key, and those of a call with nothing open", (await emptied(plain)) && (await emptied(noKey)) && (await emptied(quiet.toHost)) && (await emptied(quiet.answer)) && (await emptied(quiet.decided)) && (await emptied(lookalike)), `${first} emptied`);
      check("the emails about the refund request of the call with an open report stay whole", (await whole(old.toHost)) && (await whole(old.answer)) && (await whole(old.decided)));
      check("and so do the emails about both reports and about the decided dispute over that call", (await whole(toStaff)) && (await whole(toHost)) && (await whole(toReporter)) && (await whole(aboutDispute)));
      check("asked again, nothing more is emptied", (await emails()) === 0);

      await staffClose(open);
      const second = await emails();
      check("once the report is closed, all of them are emptied at the next round", second === 7 && (await emptied(old.toHost)) && (await emptied(toStaff)) && (await emptied(toHost)) && (await emptied(toReporter)) && (await emptied(aboutDispute)), `${second} emptied`);
    }

    console.log("\n6. A bank dispute about a contribution, which belongs to no call");
    {
      const [project] = await db.insert(s.projects).values({ hostId: tom.id, name: `Keepcheck ${RUN}`, startedAt: ago(60) }).returning({ id: s.projects.id });
      made.projects.push(project.id);
      const [contribution] = await db.insert(s.contributions).values({ projectId: project.id, hostId: tom.id, contributorId: maria.id, kind: "once", amountCents: 2500, requestKey: randomUUID() }).returning({ id: s.contributions.id });
      made.contributions.push(contribution.id);
      const [paid] = await db.insert(s.contributionPayments).values({ contributionId: contribution.id, number: 1, originKey: `keepcheck-${randomUUID()}`, amountCents: 2500, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0 }).returning({ id: s.contributionPayments.id });
      made.contributionPayments.push(paid.id);
      const bank = await dispute({ contributionPaymentId: paid.id });
      const about = await email(`dispute:${bank}:opened:founder:${tom.id}`, TWO_YEARS_AGO);
      check("the dispute is needed by itself, though it names no call", (await stillNeeded()).disputeIds.includes(bank));
      check("an email about it stays while the bank has not decided", (await emails()) === 0 && (await whole(about)));
      await bankDecides(bank);
      check("and is emptied once the bank has decided", (await emails()) === 1 && (await emptied(about)));
    }
  } finally {
    const gone = async (label: string, work: () => Promise<unknown>) => work().catch((error) => console.error(`Could not remove ${label}:`, error));
    if (made.emails.length) await gone("emails", () => db.delete(s.emailOutbox).where(inArray(s.emailOutbox.id, made.emails)));
    if (made.reports.length) await gone("reports", () => db.delete(s.reports).where(inArray(s.reports.id, made.reports)));
    if (made.disputes.length) await gone("disputes", () => db.delete(s.disputes).where(inArray(s.disputes.id, made.disputes)));
    if (made.requests.length) await gone("refund requests", () => db.delete(s.refundRequests).where(inArray(s.refundRequests.id, made.requests)));
    if (made.payments.length) await gone("payments", () => db.delete(s.payments).where(inArray(s.payments.id, made.payments)));
    if (made.bookings.length) await gone("requests for calls", () => db.delete(s.bookings).where(inArray(s.bookings.id, made.bookings)));
    if (made.contributionPayments.length) await gone("contribution payments", () => db.delete(s.contributionPayments).where(inArray(s.contributionPayments.id, made.contributionPayments)));
    if (made.contributions.length) await gone("contributions", () => db.delete(s.contributions).where(inArray(s.contributions.id, made.contributions)));
    if (made.projects.length) await gone("projects", () => db.delete(s.projects).where(inArray(s.projects.id, made.projects)));
    if (made.calls.length) await gone("calls", () => db.delete(s.calls).where(inArray(s.calls.id, made.calls)));
    if (made.months.length) await gone("membership months", () => db.delete(s.membershipMonths).where(inArray(s.membershipMonths.id, made.months)));
    if (made.agreements.length) await gone("membership agreements", () => db.delete(s.membershipAgreements).where(inArray(s.membershipAgreements.id, made.agreements)));
    if (made.memberships.length) await gone("memberships", () => db.delete(s.memberships).where(inArray(s.memberships.id, made.memberships)));
    await gone("people", () => db.delete(s.user).where(inArray(s.user.id, [maria.id, tom.id])));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
