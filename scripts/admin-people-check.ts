/**
 * Checks what staff find and read about a person (plans/178-admin-for-a-support-team.md, part 1) against the local
 * database: the search box's look-up, the list of everybody, a person's facts and seven lists, the request page for
 * staff, and where a typed id leads.
 *
 * What it proves: a person is found by part of the name, of the email address, of a host's handle or display name,
 * and by the account number, whatever the capitals; every word typed must be found; "@" looks at handles only; a
 * "%" that was typed is looked for as itself and never finds everybody; more than 20 matches are cut and said. The
 * list of everybody has its four choices. A person's page has the account's standing, the host's facts, and each
 * list with its whole count, its newest ten lines, the right side of each line, and each call's money. A request
 * that became a call is not listed twice. A page of a whole
 * list holds 50.
 *
 * Needs: a local database with the app's tables. The app need not run.
 * Usage: npx tsx scripts/admin-people-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const MIN = 60_000;
const DAY = 24 * 60 * MIN;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { peoplePage, reportExists, searchPeople, whereIdLeads } = await import("../src/lib/admin/people");
  const { personFacts, personLists, requestForStaff } = await import("../src/lib/admin/person");
  const { readAsked, SEARCH_SHOWN, PERSON_LIST_SHORT, PERSON_LIST_PAGE } = await import("../src/lib/admin/search-rules");
  const { standingWords, emailStateWords } = await import("../src/lib/admin/words");

  const now = new Date();
  const people: string[] = [];
  const calls: string[] = [];
  const bookings: string[] = [];
  const memberships: string[] = [];

  async function person(name: string, extra: Partial<typeof schema.user.$inferInsert> = {}) {
    const id = `apc-${RUN}-${people.length}`;
    const email = `apc-${RUN}-${name.toLowerCase().replace(/[^a-z]/g, "")}-${people.length}@example.test`;
    // (Made a month ago: what was written to the person since then is theirs.)
    const joinedAt = new Date(now.getTime() - 30 * DAY);
    await db.insert(schema.user).values({ id, name, email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York", createdAt: joinedAt, ...extra });
    people.push(id);
    return { id, name, email, joinedAt };
  }
  async function host(name: string, handle: string) {
    const made = await person(name);
    await db.insert(schema.hostProfiles).values({ userId: made.id, handle, handleKey: handle.replace(/_/g, ""), displayName: `${name} Live`, pricePer15Cents: 2500, status: "approved", usConfirmedAt: now });
    return { ...made, handle };
  }
  /** A call that began `daysAgo` days ago (a negative number: in the future). `paid`: what its one payment says. */
  async function call(hostId: string, customerId: string, daysAgo: number, paid: { status: "charged" | "held"; charged?: number; refunded?: number; monthId?: string } | null, cancelled = false) {
    const startsAt = new Date(Math.floor((now.getTime() - daysAgo * DAY) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 30 * MIN);
    const [made] = await db
      .insert(schema.calls)
      .values({ hostId, customerId, startsAt, endsAt, roomName: `apc-${randomUUID()}`, closedAt: endsAt < now ? endsAt : null, pricePer15Cents: 2500, cancelledAt: cancelled ? startsAt : null, cancelledBy: cancelled ? "host" : null })
      .returning();
    calls.push(made.id);
    if (paid) {
      await db.insert(schema.payments).values({
        callId: made.id,
        coversFrom: startsAt,
        coversUntil: endsAt,
        pricePer15Cents: 2500,
        bookedCents: 5000,
        feePercentBps: 490,
        feeFixedCents: 30,
        feeForeignCardBps: 150,
        status: paid.status,
        ...(paid.monthId ? { kind: "member_call", monthId: paid.monthId } : {}),
        chargedCents: paid.status === "charged" ? (paid.charged ?? 5000) : null,
        chargedAt: paid.status === "charged" ? endsAt : null,
        refundedCents: paid.refunded ?? 0,
        originalFeeCents: paid.status === "charged" ? 275 : null,
        originalHostShareCents: paid.status === "charged" ? 4725 : null,
      });
    }
    return made;
  }
  async function booking(hostId: string, customerId: string, stage: string, callId: string | null = null) {
    const startsAt = new Date(Math.floor((now.getTime() + 3 * DAY) / 1000) * 1000);
    const [made] = await db
      .insert(schema.bookings)
      .values({ hostId, customerId, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2500, totalCents: 5000, freeCancelMinutes: 0, note: "Looking forward to it", stage, source: "customer", requestKey: randomUUID(), requestedAt: now, callId })
      .returning();
    bookings.push(made.id);
    return made;
  }
  const find = async (typed: string) => {
    const asked = readAsked(typed);
    if (asked.kind !== "people") throw new Error(`"${typed}" was not read as words about people`);
    return searchPeople(asked);
  };
  const ids = (found: { lines: { id: string }[] }) => found.lines.map((line) => line.id);

  try {
    const maya = await host(`Maya Linq${RUN}`, `apc_${RUN}_maya`);
    const sam = await person(`Sam Parkq${RUN}`);
    const paused = await person(`Pat Pausedq${RUN}`, { pausedAt: now, pausedReason: "Harassment or threats." });
    const closed = await person(`Cleo Closedq${RUN}`, { closedAt: now, closedReason: "You asked us to close your account." });
    const boss = await person(`Bo Bossq${RUN}`);
    await db.insert(schema.admins).values({ userId: boss.id, securedAt: now });

    // ----------------------------------------------------------------------
    console.log("\n1. The search box");
    {
      check("part of a name, in other capitals", ids(await find(`PARKQ${RUN.toUpperCase()}`)).join() === sam.id);
      check("part of an email address", ids(await find(`apc-${RUN}-samparkq`)).join() === sam.id);
      check("a host by part of her handle", ids(await find(`${RUN}_maya`)).join() === maya.id);
      check("a host by her display name", ids(await find(`Linq${RUN} Live`)).join() === maya.id);
      check("by the account number", ids(await find(sam.id)).join() === sam.id);
      check("every word must be found: a first name with another person's last name finds nobody", (await find(`Sam Linq${RUN}`)).lines.length === 0);
      // A name kept with its accent as a letter and a mark apart; typed with the accent in one letter, as keyboards do.
      const jose = await person(`Jose\u0301 Tildeq${RUN}`);
      check("a name with an accent is found whichever way the accent is written", ids(await find(`jos\u00e9 tildeq${RUN}`)).join() === jose.id && ids(await find(`JOSE\u0301 tildeq${RUN}`)).join() === jose.id);
      check("two words of one person find them, in either order", ids(await find(`parkq${RUN} sam`)).join() === sam.id);
      const byHandle = await find(`@${RUN}`);
      check('"@" looks at handles only: the customer with the same letters in his address is not found', ids(byHandle).join() === maya.id, ids(byHandle).join());
      check('a "%" that was typed finds nobody, not everybody', (await find("%%")).lines.length === 0);
      check('an "_" stands for itself too', (await find(`apc_${RUN}_sam`)).lines.length === 0 && ids(await find(`apc_${RUN}_maya`)).join() === maya.id);
      const everyoneOfRun = await find(`q${RUN}`);
      check("each line says host or customer, and paused or closed", everyoneOfRun.lines.filter((line) => line.id !== jose.id).map((line) => `${line.name.split(" ")[0]}:${standingWords(line)}`).join("|") === "Bo:Customer|Cleo:Customer · Closed|Maya:Host|Pat:Customer · Paused|Sam:Customer", everyoneOfRun.lines.map((line) => standingWords(line)).join("|"));
      // 21 more people with one word in common: 20 are shown, and the answer says there are more.
      for (let i = 0; i < SEARCH_SHOWN + 1; i++) await person(`Crowd${RUN} Member${String(i).padStart(2, "0")}`);
      const crowd = await find(`crowd${RUN}`);
      check(`${SEARCH_SHOWN + 1} people match: ${SEARCH_SHOWN} are shown, by name, and "more" is said`, crowd.lines.length === SEARCH_SHOWN && crowd.more && crowd.lines[0].name.endsWith("Member00") && crowd.lines[SEARCH_SHOWN - 1].name.endsWith("Member19"));
      check("fewer than that: nothing is said", !(await find(`q${RUN}`)).more);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. The list of everybody");
    {
      /** Every page of one choice, one after another, as "Next" walks them. */
      const whole = async (show: Parameters<typeof peoplePage>[0]) => {
        const first = await peoplePage(show, 1);
        const lines = [...first.lines];
        for (let page = 2; lines.length < first.total && page < 200; page++) lines.push(...(await peoplePage(show, page)).lines);
        return { lines, total: first.total };
      };
      const all = await whole("everyone");
      const hosts = await whole("hosts");
      const pausedList = await whole("paused");
      const closedList = await whole("closed");
      const [{ total }] = await db.select({ total: (await import("drizzle-orm")).count() }).from(schema.user);
      check("everyone counts every account", all.total === total, `${all.total} of ${total}`);
      check("its pages together hold everybody, each once", all.lines.length === total && new Set(ids(all)).size === total, `${all.lines.length} of ${total}`);
      check("hosts: the host, not the customer", ids(hosts).includes(maya.id) && !ids(hosts).includes(sam.id));
      check("paused: only paused accounts", ids(pausedList).includes(paused.id) && pausedList.lines.every((line) => line.paused));
      check("closed: only closed accounts", ids(closedList).includes(closed.id) && closedList.lines.every((line) => line.closed));
      check("a page past the end is empty, with the same count", (await peoplePage("closed", 999)).lines.length === 0 && (await peoplePage("closed", 999)).total === closedList.total);
    }

    // ----------------------------------------------------------------------
    console.log("\n3. A person's facts");
    {
      check("no account has that number: nothing", (await personFacts(`apc-${RUN}-nobody`, now)) === null);
      const samFacts = await personFacts(sam.id, now);
      check("a customer: no host part, not paused, not closed, not an admin", samFacts !== null && samFacts.host === null && samFacts.pausedAt === null && samFacts.closedAt === null && !samFacts.admin && samFacts.emailConfirmed);
      const mayaFacts = await personFacts(maya.id, now);
      check("a host: her handle, her page's state, no passed ID check", mayaFacts?.host?.handle === maya.handle && mayaFacts.host.status === "approved" && mayaFacts.host.identity.passed === false && mayaFacts.host.photoId === null);
      check("a paused account says since when and why", (await personFacts(paused.id, now))?.pausedReason === "Harassment or threats.");
      check("a closed account says why", (await personFacts(closed.id, now))?.closedReason === "You asked us to close your account.");
      check("an admin's account is marked", (await personFacts(boss.id, now))?.admin === true);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. A person's lists");
    {
      // Sam's calls with Maya: one charged and partly refunded, one still held, one cancelled, one with member time, one ended early with "End call now", and 49 older ones: 55 in all.
      const refunded = await call(maya.id, sam.id, 2, { status: "charged", charged: 5000, refunded: 1000 });
      const held = await call(maya.id, sam.id, 1, { status: "held" });
      const future = await call(maya.id, sam.id, -2, null);
      const cancelledCall = await call(maya.id, sam.id, 3, null, true);
      // (A member's call belongs to a month of his membership.)
      const noFee = { feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0 };
      const [membership] = await db.insert(schema.memberships).values({ hostId: maya.id, customerId: sam.id, status: "active", period: 1 }).returning({ id: schema.memberships.id });
      const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 2500, minutes: 60, firstMonthNumber: 1, at: new Date(now.getTime() - 10 * DAY) }).returning({ id: schema.membershipAgreements.id });
      const [month] = await db
        .insert(schema.membershipMonths)
        .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `apc-${randomUUID()}`, pricePer15Cents: 2500, includedMinutes: 60, totalCents: 10000, ...noFee, startsAt: new Date(now.getTime() - 10 * DAY), endsAt: new Date(now.getTime() + 20 * DAY) } as typeof schema.membershipMonths.$inferInsert)
        .returning({ id: schema.membershipMonths.id });
      memberships.push(membership.id);
      const member = await call(maya.id, sam.id, 4, { status: "charged", charged: 5000, monthId: month.id });
      for (let i = 0; i < 49; i++) await call(maya.id, sam.id, 10 + i, { status: "charged" });
      // A call that began four minutes ago and was ended with "End call now": over, although its booked end is not here yet.
      const endedEarly = await call(maya.id, sam.id, 4 / (24 * 60), null);
      await db.update(schema.calls).set({ safetyEndedAt: now }).where(eq(schema.calls.id, endedEarly.id));
      // A second payment on the refunded call, for 15 minutes added in the call (the call's end moves, as it does for real): the call's row adds both.
      await db.update(schema.calls).set({ endsAt: new Date(refunded.endsAt.getTime() + 15 * MIN), closedAt: new Date(refunded.endsAt.getTime() + 15 * MIN) }).where(eq(schema.calls.id, refunded.id));
      const [added] = await db.insert(schema.callExtensions).values({ callId: refunded.id, minutes: 15, oldEndsAt: refunded.endsAt, newEndsAt: new Date(refunded.endsAt.getTime() + 15 * MIN), priceCents: 2500, status: "accepted", decidedAt: refunded.endsAt }).returning({ id: schema.callExtensions.id });
      await db.insert(schema.payments).values({ callId: refunded.id, extensionId: added.id, coversFrom: refunded.endsAt, coversUntil: new Date(refunded.endsAt.getTime() + 15 * MIN), pricePer15Cents: 2500, bookedCents: 2500, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged", chargedCents: 2500, chargedAt: refunded.endsAt, originalFeeCents: 150, originalHostShareCents: 2350 });
      // Requests: one waiting, one that became a call (not listed as a request).
      const waiting = await booking(maya.id, sam.id, "waiting");
      const became = await booking(maya.id, sam.id, "accepted", held.id);
      await db.insert(schema.contributions).values({ callId: refunded.id, hostId: maya.id, contributorId: sam.id, kind: "tip", amountCents: 500, tipCents: 450, status: "running", requestKey: randomUUID() });
      await db.insert(schema.reports).values([
        { reporterId: maya.id, reportedId: sam.id, context: "profile", contextId: sam.id, reason: "threats", text: "check", status: "open", createdAt: new Date(now.getTime() - DAY) },
        { reporterId: sam.id, reportedId: maya.id, context: "profile", contextId: maya.id, reason: "other", text: "check", status: "closed", createdAt: new Date(now.getTime() - 2 * DAY) },
      ]);
      await db.insert(schema.emailOutbox).values([
        { to: sam.email, kind: "notice", subject: `Your call with Maya ${RUN}`, body: "x", status: "sent", createdAt: new Date(now.getTime() - DAY) },
        { to: sam.email, kind: "notice", subject: `A failed one ${RUN}`, body: "x", status: "failed", lastError: "550 mailbox full", createdAt: now },
        { to: maya.email, kind: "notice", subject: `For Maya ${RUN}`, body: "x", status: "queued" },
        // Written to the same address before this account was made: an older account's, which had the address then.
        { to: sam.email, kind: "notice", subject: `To whoever had the address before ${RUN}`, body: "x", status: "sent", createdAt: new Date(now.getTime() - 60 * DAY) },
        { to: sam.email, kind: "notice", subject: `A bounced one ${RUN}`, body: "x", status: "sent", bouncedAt: now, lastError: "the mailbox does not exist", createdAt: new Date(now.getTime() - 2 * DAY) },
      ]);
      await db.insert(schema.adminActions).values({ adminId: boss.id, action: "account warned", targetUserId: sam.id, detail: "check" });

      const samLists = await personLists(sam, { whole: null, page: 1, now });
      check(`calls: all 55 are counted, the newest ${PERSON_LIST_SHORT} are shown, newest first`, samLists.calls.total === 55 && samLists.calls.rows.length === PERSON_LIST_SHORT && samLists.calls.rows[0].id === future.id && samLists.calls.rows[1].id === endedEarly.id && samLists.calls.rows[2].id === held.id);
      const row = (id: string) => samLists.calls.rows.find((one) => one.id === id);
      check("a call's row: the other person, his side, its length with the time that was added", row(refunded.id)?.otherName === maya.name && row(refunded.id)?.role === "customer" && row(refunded.id)?.minutes === 45 && row(held.id)?.minutes === 30);
      check("its money is the sum of the call's payments: $75.00 charged, $10.00 refunded", row(refunded.id)?.chargedCents === 7500 && row(refunded.id)?.refundedCents === 1000 && row(refunded.id)?.heldCents === 0);
      check("a call whose money is still held: $50.00 held, nothing charged", row(held.id)?.heldCents === 5000 && row(held.id)?.chargedCents === 0 && row(held.id)?.state === "ended");
      check("a call that has not happened yet is booked; a cancelled one says so", row(future.id)?.state === "booked" && row(cancelledCall.id)?.state === "cancelled" && row(cancelledCall.id)?.chargedCents === 0);
      check('a call ended with "End call now" is ended, although its booked end has not come', row(endedEarly.id)?.state === "ended");
      check("a call booked with member time is marked, and its time's worth is not shown as money charged to a card", row(member.id)?.memberTime === true && row(member.id)?.chargedCents === 0 && row(member.id)?.memberTimeBack === false && row(refunded.id)?.memberTime === false);
      check("requests: the waiting one is listed; the one that became a call is not", samLists.requests.total === 1 && samLists.requests.rows[0].id === waiting.id && samLists.requests.rows[0].stage === "waiting" && samLists.requests.rows[0].totalCents === 5000 && samLists.requests.rows[0].payAfter === false && samLists.requests.rows[0].pricePer15Cents === 2500);
      check("memberships, and tips and contributions, from the customer's side", samLists.memberships.total === 1 && samLists.memberships.rows[0].role === "customer" && samLists.memberships.rows[0].status === "active" && samLists.support.total === 1 && samLists.support.rows[0].kind === "tip" && samLists.support.rows[0].amountCents === 500 && samLists.support.rows[0].role === "customer");
      check("reports: the one about him and the one by him, newest first", samLists.reports.total === 2 && samLists.reports.rows.map((report) => `${report.side}:${report.status}`).join() === "about:open,by:closed");
      check("emails: his three, not the host's and not one written to his address before his account was made, newest first, with why one failed", samLists.emails.total === 3 && samLists.emails.rows[0].status === "failed" && samLists.emails.rows[0].lastError === "550 mailbox full" && samLists.emails.rows[1].status === "sent" && !samLists.emails.rows[1].bounced);
      check('an email that was sent and came back says "bounced", with why', samLists.emails.rows[2].bounced && samLists.emails.rows[2].lastError === "the mailbox does not exist" && emailStateWords(samLists.emails.rows[2].status, samLists.emails.rows[2].bounced) === "bounced" && emailStateWords("sent") === "sent");
      check("history: what staff did to his account, with who did it", samLists.history.total === 1 && samLists.history.rows[0].action === "account warned" && samLists.history.rows[0].adminName === boss.name);

      const mayaLists = await personLists(maya, { whole: null, page: 1, now });
      check("the same calls from the host's side", mayaLists.calls.total === 55 && mayaLists.calls.rows.every((one) => one.role === "host" && one.otherId === sam.id));
      check("the host's own email only, and no history", mayaLists.emails.total === 1 && mayaLists.history.total === 0);

      const whole = await personLists(sam, { whole: "calls", page: 1, now });
      check(`one list alone: its first page holds ${PERSON_LIST_PAGE} of the 55 calls, and no other list is read`, whole.calls.rows.length === PERSON_LIST_PAGE && whole.calls.total === 55 && whole.requests.rows.length === 0 && whole.emails.total === 0);
      const second = await personLists(sam, { whole: "calls", page: 2, now });
      check("its second page holds the other 5, none of them twice, and a third page is empty", second.calls.rows.length === 5 && new Set([...whole.calls.rows, ...second.calls.rows].map((one) => one.id)).size === 55 && (await personLists(sam, { whole: "calls", page: 3, now })).calls.rows.length === 0);

      // ----------------------------------------------------------------------
      console.log("\n5. A request for staff, and where an id leads");
      const read = await requestForStaff(waiting.id);
      check("a request: its two people, its price, where it stands", read?.customerName === sam.name && read.hostName === maya.name && read.totalCents === 5000 && read.stage === "waiting" && read.callId === null);
      check("without the notes the two wrote: staff read those only in a report", read !== null && !("note" in read) && !("hostNote" in read) && !JSON.stringify(read).includes("Looking forward to it"));
      check("no request has that id, or it is not an id: nothing", (await requestForStaff(randomUUID())) === null && (await requestForStaff("../etc")) === null);
      check("a call's id leads to the call's record", (await whereIdLeads(refunded.id)) === `/calls/${refunded.id}/results`);
      check("a request's id leads to the request for staff", (await whereIdLeads(waiting.id)) === `/admin/requests/${waiting.id}`);
      check("the id of a request that became a call leads to the call", (await whereIdLeads(became.id)) === `/calls/${held.id}/results`);
      const [aPayment] = await db.select({ id: schema.payments.id }).from(schema.payments).where(eq(schema.payments.callId, held.id));
      check("a payment's id leads to its call", (await whereIdLeads(aPayment.id)) === `/calls/${held.id}/results`);
      check("an id nothing has leads nowhere", (await whereIdLeads(randomUUID())) === null);
      const [aReport] = await db.select({ reference: schema.reports.reference }).from(schema.reports).where(eq(schema.reports.reportedId, sam.id));
      check("a report's number is known; one that is not is refused", (await reportExists(aReport.reference)) && !(await reportExists(2_000_000_000)));

      // ----------------------------------------------------------------------
      console.log('\n6. A refund begun on "Refund a call" is in the record of staff actions');
      const { recordRefundAction, REFUND_ACTION } = await import("../src/lib/admin/refund-record");
      const [cardPayment] = await db.select({ id: schema.payments.id }).from(schema.payments).where(and(eq(schema.payments.callId, refunded.id), isNull(schema.payments.extensionId)));
      const refundBy = async (decidedBy: string, decidedAs: string, amountCents: number) =>
        (await db.insert(schema.refunds).values({ paymentId: cardPayment.id, amountCents, decidedBy, decidedAs, status: "done", stripeRefundId: `re_apc${randomUUID()}`, finishedAt: now }).returning({ id: schema.refunds.id }))[0].id;
      const mine = await refundBy(boss.id, "admin", 1000);
      const hosts = await refundBy(maya.id, "host", 700);
      const atOnce = await refundBy(boss.id, "admin", 300);
      const first = await recordRefundAction({ adminId: boss.id, refundId: mine });
      const again = await recordRefundAction({ adminId: boss.id, refundId: mine });
      const linesOf = async (refundId: string) => db.select().from(schema.adminActions).where(eq(schema.adminActions.targetId, refundId));
      const written = await linesOf(mine);
      check("one line: about the call's customer, by the admin, with the amount the refund itself says", first && written.length === 1 && written[0].targetUserId === sam.id && written[0].adminId === boss.id && written[0].action === REFUND_ACTION && written[0].detail === "$10.00", written.map((line) => `${line.action}:${line.detail}`).join());
      check("the same form sent again writes no second line", !again && (await linesOf(mine)).length === 1);
      check("a refund the host made herself is not written down as the admin's", !(await recordRefundAction({ adminId: boss.id, refundId: hosts })) && (await linesOf(hosts)).length === 0);
      check("a number no refund has writes nothing", !(await recordRefundAction({ adminId: boss.id, refundId: randomUUID() })));
      const both = await Promise.all([recordRefundAction({ adminId: boss.id, refundId: atOnce }), recordRefundAction({ adminId: boss.id, refundId: atOnce })]);
      check("one form sent twice at the same moment writes one line", both.filter(Boolean).length === 1 && (await linesOf(atOnce)).length === 1, both.join());
      check("it stands in the customer's history, newest first", (await personLists(sam, { whole: null, page: 1, now })).history.rows.map((line) => line.action).join() === `${REFUND_ACTION},${REFUND_ACTION},account warned`);
    }
  } finally {
    // The script's own rows, by the people it made.
    const mine = people;
    if (mine.length > 0) {
      const emails = (await db.select({ email: schema.user.email }).from(schema.user).where(inArray(schema.user.id, mine))).flatMap((row) => [row.email, row.email.toUpperCase()]);
      await db.delete(schema.adminActions).where(or(inArray(schema.adminActions.targetUserId, mine), inArray(schema.adminActions.adminId, mine)));
      await db.delete(schema.emailOutbox).where(inArray(schema.emailOutbox.to, emails));
      await db.delete(schema.reports).where(or(inArray(schema.reports.reportedId, mine), inArray(schema.reports.reporterId, mine)));
      await db.delete(schema.contributions).where(inArray(schema.contributions.hostId, mine));
      if (bookings.length > 0) await db.delete(schema.bookings).where(inArray(schema.bookings.id, bookings));
      if (calls.length > 0) {
        const paid = (await db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.callId, calls))).map((payment) => payment.id);
        if (paid.length > 0) await db.delete(schema.refunds).where(inArray(schema.refunds.paymentId, paid));
        await db.delete(schema.payments).where(inArray(schema.payments.callId, calls));
        await db.delete(schema.callExtensions).where(inArray(schema.callExtensions.callId, calls));
        await db.delete(schema.calls).where(inArray(schema.calls.id, calls));
      }
      if (memberships.length > 0) {
        await db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.membershipId, memberships));
        await db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, memberships));
        await db.delete(schema.memberships).where(inArray(schema.memberships.id, memberships));
      }
      await db.delete(schema.admins).where(inArray(schema.admins.userId, mine));
      await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, mine));
      await db.delete(schema.user).where(inArray(schema.user.id, mine));
      const [left] = await db.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.id, mine));
      check("the script's own test data was cleaned up", !left);
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
