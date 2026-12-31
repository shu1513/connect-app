/**
 * Testing tool: a host offers one member more time (plans/133-offer-more-time-to-one-member.md), and less time
 * again to a member who has more than her membership's time (plans/134-offer-less-time-to-one-member.md),
 * through the real pages.
 *
 * What is real and what is pretended:
 *   real       sign-up and the confirmation link; every page (fetched from the running app with that person's
 *              login) and every button: each form is taken as the page drew it and posted with that person's
 *              cookies; the month's payment (the app's own PaymentIntent, confirmed with one of Stripe's test
 *              cards, and then the app's own "sync" address); the emails written.
 *   pretended  the welcome step's tick boxes; the host's approval, ID check, payout account and hours (written
 *              straight to the database, as the other check scripts do); that two people had a call before; the
 *              month's end (the month is closed with a later clock, by the function the always-on helper runs);
 *              a change of her hours (sent as the calendar sends it, to the same function).
 *
 * It needs the app running on the same database, and the Stripe test key. It empties the attempt limits and sets
 * the founder's memberships switch, so it only runs against a database made for checking (a name ending in
 * "_check"). It removes everything it made (people whose email starts "mmore-").
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/membership-more-time-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = (process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length) ?? "http://localhost:3000").replace(/\/$/, "");
const RUN = randomUUID().slice(0, 8);
const MIN = 60_000;
const DAY = 24 * 60 * MIN;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Jar = Map<string, string>;
type Person = { id: string; name: string; email: string; jar: Jar };
type Reply = { status: number; text: string; words: string; location: string };

const unescape = (text: string) => text.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
/** What a person reads on a page: the text, without the markup. */
const words = (html: string) => unescape(html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");

/** One request to the app, the way a browser would send it. Cookies are kept in the jar. Redirects are not followed. */
async function send(path: string, options: { json?: unknown; form?: FormData; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE };
  if (options.json !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const body = options.form ?? (options.json !== undefined ? JSON.stringify(options.json) : undefined);
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method: body !== undefined ? "POST" : "GET", headers, body, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attributes] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    if (!value || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a))) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  const text = await response.text();
  return { status: response.status, text, words: words(text), location: (response.headers.get("location") ?? "").replace(BASE, "") };
}

/** A form as a page drew it: its buttons' words, every field a browser would send, and every choice of its lists. */
type Form = { buttons: string[]; fields: Array<[string, string]>; options: string[]; words: string };
const attribute = (tag: string, name: string): string | null => {
  const found = tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`));
  return found ? unescape(found[1]) : null;
};
function formsOf(html: string): Form[] {
  return [...html.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/g)].map(([, inner]) => {
    const fields: Array<[string, string]> = [];
    const options: string[] = [];
    for (const [tag, , selectAttributes, inside] of inner.matchAll(/<input\b[^>]*>|<(select)\b([^>]*)>([\s\S]*?)<\/select>/g)) {
      if (selectAttributes !== undefined) {
        const name = attribute(selectAttributes, "name");
        const all = [...inside.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)];
        options.push(...all.map((m) => words(m[2]).trim()));
        const chosen = all.find((m) => /(?:^|\s)selected(?:=|\s|$)/.test(m[1])) ?? all[0];
        if (name && chosen !== undefined) fields.push([name, attribute(chosen[1], "value") ?? ""]);
        continue;
      }
      const name = attribute(tag, "name");
      if (!name) continue;
      const type = attribute(tag, "type") ?? "text";
      if ((type === "checkbox" || type === "radio") && !/\schecked(?:=|\s|\/|>)/.test(tag)) continue;
      fields.push([name, attribute(tag, "value") ?? (type === "checkbox" ? "on" : "")]);
    }
    return { buttons: [...inner.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)].map((m) => words(m[1]).trim()), fields, options, words: words(inner) };
  });
}

async function main() {
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.replace(/^\//, "");
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits and sets the memberships switch, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script needs the Stripe test key (sk_test_...) in .env.local.");
  if ((await fetch(BASE, { redirect: "manual" }).catch(() => null)) === null) throw new Error(`The app is not running at ${BASE}.`);

  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const J = await import("../src/lib/membership/join");
  const C = await import("../src/lib/membership/charge");
  const R = await import("../src/lib/membership/room");
  const { closeMonth } = await import("../src/lib/membership/close");
  const { MembershipError } = await import("../src/lib/membership/rules");
  const { MEMBERSHIP_WORDING_VERSION: WORDING } = await import("../src/lib/membership/wording");
  const { saveHours, CalendarError } = await import("../src/lib/booking/calendar");
  const { cutAnswer } = await import("../src/lib/booking/cut-answer");

  const months = schema.membershipMonths;
  const M = async (id: string) => (await db.select().from(months).where(eq(months.id, id)))[0];
  const MS = async (id: string) => (await db.select().from(schema.memberships).where(eq(schema.memberships.id, id)))[0];
  const monthsOf = (membershipId: string) => db.select().from(months).where(eq(months.membershipId, membershipId)).orderBy(months.number);
  const agreementsOf = (membershipId: string, kind: string) => db.select().from(schema.membershipAgreements).where(and(eq(schema.membershipAgreements.membershipId, membershipId), eq(schema.membershipAgreements.kind, kind)));
  const page = (path: string, who?: Person) => send(path, { jar: who?.jar });

  /** Her hours saved as one set, the way the calendar on "Available hours" sends them: "saved", the step for her members, or the sentence it was refused with. */
  type Choices = { mark: string; members: Array<{ membershipId: string; choice: "keep" | "less" | "pause"; minutes?: number }> };
  const noHours = { remove: [] as string[], add: [] as Array<{ weekday: number; startMinute: number; endMinute: number; membersOnly: boolean }>, dates: [] };
  const hoursSave = (hostId: string, set: Partial<typeof noHours>, choices?: Choices) =>
    saveHours(hostId, { ...noHours, ...set }, choices).then(
      (answer) => ("ask" in answer ? { ask: answer.ask, said: "ask" } : { ask: null, said: "saved" }),
      (error: unknown) => {
        if (error instanceof CalendarError) return { ask: null, said: error.message };
        throw error;
      },
    );

  /** The newest email to an address whose subject contains some words. Emails are written in the same step as what they report. */
  async function emailTo(to: string, subject: string, tries = 15) {
    for (let i = 0; i < tries; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subject}%`))).orderBy(desc(schema.emailOutbox.createdAt));
      if (found.length > 0) return { subject: found[0].subject, body: found[0].body, count: found.length };
      await pause(200);
    }
    return null;
  }

  /** Signs up the way the form does and opens the link in the confirmation email. The welcome step's tick boxes are pretended. */
  async function signUp(name: string): Promise<Person> {
    const person = { name: `${name} ${RUN}`, email: `mmore-${RUN}-${name.toLowerCase()}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await send("/api/auth/sign-up/email", { json: { name: person.name, email: person.email, password: person.password, callbackURL: "/welcome" }, jar: person.jar });
    const mail = await emailTo(person.email, "Confirm your email", 25);
    const link = mail?.body.match(/https?:\/\/\S+/)?.[0];
    if (!link) throw new Error(`No confirmation email for ${person.email}`);
    // The link names the app's own address; this run may reach the app at another one.
    await send(link.replace(/^https?:\/\/[^/]+/, ""), { jar: person.jar });
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, person.email));
    const now = new Date();
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    return { id: row.id, name: person.name, email: person.email, jar: person.jar };
  }

  /**
   * Presses a button on a page as that person: the form with that button is taken as it was drawn and posted back
   * to the page's own address. `change` sets or (with null) leaves out fields. `drawn` posts a form from a page
   * that was fetched earlier. Returns where the app sends the person.
   */
  async function press(who: Person, path: string, button: string | RegExp, change: Record<string, string | null> = {}, opts: { where?: (form: Form) => boolean; drawn?: string } = {}): Promise<Reply & { found: boolean }> {
    const html = opts.drawn ?? (await page(path, who)).text;
    const form = formsOf(html).find((f) => f.buttons.some((b) => (typeof button === "string" ? b === button : button.test(b))) && (opts.where?.(f) ?? true));
    if (!form) return { status: 0, text: "", words: "", location: "", found: false };
    const data = new FormData();
    for (const [name, value] of form.fields) if (!(name in change)) data.append(name, value);
    for (const [name, value] of Object.entries(change)) if (value !== null) data.append(name, value);
    return { ...(await send(path, { form: data, jar: who.jar })), found: true };
  }
  /** The sentence the app shows after an action (it travels, signed, in the address the person is sent to). */
  const noticeOf = (reply: Reply) => decodeURIComponent(reply.location.match(/[?&]notice=([^&#]*)/)?.[1] ?? "").replace(/\+/g, " ");
  /** The form of one member's row on the host's page. */
  const ofMember = (membershipId: string) => (form: Form) => form.fields.some(([name, value]) => name === "membershipId" && value === membershipId);

  /** Pretended: these two had a call two days ago (a host can invite the people she has talked to). */
  async function talked(host: Person, member: Person) {
    const startsAt = new Date(Date.now() - 2 * DAY);
    const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: member.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), roomName: `mmore-${randomUUID()}`, pricePer15Cents: 1000, closedAt: new Date(startsAt.getTime() + 31 * MIN) }).returning();
    await db.insert(schema.bookings).values({ hostId: host.id, customerId: member.id, startsAt, endsAt: call.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 1000, totalCents: 2000, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id });
    for (const who of [host.id, member.id]) {
      await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type: "participant_joined", roomSessionId: "RM_mmore", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: startsAt, payload: "{}" });
    }
  }
  /** A member made through the membership's own functions: invited, joined, the first month held on one of Stripe's test cards. */
  async function memberOf(host: Person, name: string): Promise<{ person: Person; membershipId: string; monthId: string }> {
    const person = await signUp(name);
    await talked(host, person);
    const invitation = await J.invite({ hostId: host.id, customerId: person.id, now: new Date() });
    const started = await J.join({ customerId: person.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: WORDING, now: new Date() });
    await C.payNow({ monthId: started.monthId, memberId: person.id });
    const intentId = (await M(started.monthId)).stripePaymentIntentId;
    if (intentId) await stripe().paymentIntents.confirm(intentId, { payment_method: "pm_card_visa", return_url: "https://example.com/return" }).catch(() => undefined);
    await send(`/api/memberships/${started.membershipId}/sync`, { json: { month: started.monthId }, jar: person.jar });
    return { person, ...started };
  }
  /** A refusal's sentence, or "" when the step went through. */
  const refusal = (step: Promise<unknown>) =>
    step.then(
      () => "",
      (error: unknown) => {
        if (error instanceof MembershipError) return error.message;
        throw error;
      },
    );

  /** Removes everything this script ever made: the people whose email starts "mmore-", and all that hangs on them. */
  async function wipe() {
    const ids = (await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, "mmore-%"))).map((row) => row.id);
    if (ids.length === 0) return;
    const memberships = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)))).map((row) => row.id);
    const theirMonths = memberships.length > 0 ? await db.select().from(months).where(inArray(months.membershipId, memberships)) : [];
    const monthIds = theirMonths.map((month) => month.id);
    // Nothing stays held on a test card.
    for (const month of theirMonths) {
      if (!month.stripePaymentIntentId || (month.status !== "to_pay" && month.status !== "held")) continue;
      await stripe().paymentIntents.cancel(month.stripePaymentIntentId).catch(() => undefined);
    }
    const bookings = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)))).map((row) => row.id);
    const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id);
    // (A month that was closed has a payment of its own for the time that expired.)
    const payments = monthIds.length > 0 ? (await db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.monthId, monthIds))).map((row) => row.id) : [];
    const steps: Array<() => Promise<unknown>> = [
      async () => payments.length > 0 && (await db.delete(schema.collectionItems).where(inArray(schema.collectionItems.paymentId, payments))),
      async () => payments.length > 0 && (await db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, payments))),
      async () => payments.length > 0 && (await db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, payments))),
      async () => payments.length > 0 && (await db.delete(schema.payments).where(inArray(schema.payments.id, payments))),
      async () => monthIds.length > 0 && (await db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.monthId, monthIds))),
      async () => monthIds.length > 0 && (await db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.monthId, monthIds))),
      async () => monthIds.length > 0 && (await db.delete(schema.membershipRefunds).where(inArray(schema.membershipRefunds.monthId, monthIds))),
      async () => bookings.length > 0 && (await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookings))),
      async () => bookings.length > 0 && (await db.delete(schema.bookings).where(inArray(schema.bookings.id, bookings))),
      async () => calls.length > 0 && (await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, calls))),
      async () => calls.length > 0 && (await db.delete(schema.calls).where(inArray(schema.calls.id, calls))),
      async () => memberships.length > 0 && (await db.update(schema.memberships).set({ currentMonthId: null, agreementId: null, offerMonthId: null, moreOfferMonthId: null }).where(inArray(schema.memberships.id, memberships))),
      async () => monthIds.length > 0 && (await db.delete(months).where(inArray(months.id, monthIds))),
      async () => memberships.length > 0 && (await db.delete(schema.membershipCards).where(inArray(schema.membershipCards.membershipId, memberships))),
      async () => memberships.length > 0 && (await db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, memberships))),
      async () => memberships.length > 0 && (await db.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.membershipId, memberships))),
      async () => memberships.length > 0 && (await db.delete(schema.memberships).where(inArray(schema.memberships.id, memberships))),
      () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)),
      () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)),
      () => db.delete(schema.membershipOffers).where(inArray(schema.membershipOffers.hostId, ids)),
      () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)),
      () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)),
      () => db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, ids)),
      () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, "mmore-%")),
      () => db.delete(schema.session).where(inArray(schema.session.userId, ids)),
      () => db.delete(schema.account).where(inArray(schema.account.userId, ids)),
      () => db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)),
      () => db.delete(schema.user).where(inArray(schema.user.id, ids)),
    ];
    for (const step of steps) await step().catch((error) => console.log(`   (clean-up: ${error instanceof Error ? error.message.split("\n")[0] : error})`));
  }

  const atStart = await switches();
  try {
    await wipe();
    // Attempt limits are per network address, and every request here comes from the same one.
    await db.delete(schema.rateLimit);

    // ----------------------------------------------------------------------
    console.log("\n1. Maya has two members with 2 hours each, and room for 2 hours more");
    const maya = await signUp("Maya");
    const handle = `mm${RUN}`;
    // Pretended: an approved host who can be paid, with 1.5 hours every Monday (6 hours in four weeks) at $10.00 per 15 minutes.
    await db.insert(schema.hostProfiles).values({ userId: maya.id, handle, handleKey: handle, displayName: `Maya ${RUN}`, pricePer15Cents: 1000, status: "approved", usConfirmedAt: new Date() });
    await db.insert(schema.identityChecks).values({ userId: maya.id, stripeSessionId: `vs_mmore_${maya.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    await db.insert(schema.hostSettings).values({ userId: maya.id, payoutsReady: true }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: maya.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values({ hostId: maya.id, weekday: 1, startMinute: 540, endMinute: 630 });
    await setSwitches({ memberships: "named", membershipsHosts: [maya.id] });
    const saved = await press(maya, "/host?at=membership&memberPrice=7.50&memberMinutes=120&step=ask-on", "Save this change");
    check("she offers a membership: $7.50 per 15 minutes, 2 hours a month", saved.found && (await page("/host", maya)).words.includes("Your membership is on."), noticeOf(saved));

    const sam = await memberOf(maya, "Sam");
    const ben = await memberOf(maya, "Ben");
    const samPage = `/memberships/${sam.membershipId}`;
    check("Sam and Ben are members, each with a first month whose amount is held", (await MS(sam.membershipId)).status === "active" && (await M(sam.monthId)).status === "held" && (await MS(ben.membershipId)).status === "active", `${(await MS(sam.membershipId)).status} ${(await M(sam.monthId)).status}`);

    const hosting = await page("/host", maya);
    const offerForm = formsOf(hosting.text).find((form) => form.buttons.includes("Offer") && ofMember(sam.membershipId)(form));
    check("Sam's row on her page has \"Offer more time\", also while his month's amount is only held", hosting.words.includes("Offer more time") && Boolean(offerForm));
    check("the list holds only times that fit: up to 4 hours ($120.00 a month), no more", Boolean(offerForm?.options.includes("2 hours 30 minutes, $75.00 a month") && offerForm.options.includes("4 hours, $120.00 a month")) && offerForm?.options.length === 4, offerForm?.options);

    // ----------------------------------------------------------------------
    console.log("\n2. She offers Sam 4 hours; the room is kept, and nobody loses anything");
    const tooMuch = await press(maya, "/host", "Offer", { minutes: "270" }, { where: ofMember(sam.membershipId) });
    check("a time that does not fit is refused, whatever the form says", /no room for this much time/.test(noticeOf(tooMuch)) && (await MS(sam.membershipId)).moreOfferId === null, noticeOf(tooMuch));
    const notMore = await press(maya, "/host", "Offer", { minutes: "120" }, { where: ofMember(sam.membershipId) });
    check("and so is a time that is not more than he has", /must be more than the member has now/.test(noticeOf(notMore)), noticeOf(notMore));
    const offered = await press(maya, "/host", "Offer", { minutes: "240" }, { where: ofMember(sam.membershipId) });
    const sams = await MS(sam.membershipId);
    check("\"Offer\" saves the offer and changes nothing else about his membership", offered.found && /Offered\./.test(noticeOf(offered)) && sams.moreOfferMinutes === 240 && sams.moreOfferMonthId === sam.monthId && sams.ownMinutes === 120 && sams.hostStoppedAt === null && sams.offerId === null, noticeOf(offered));
    const offerMail = await emailTo(sam.person.email, "offers you more time");
    check("Sam is told by email, with both amounts", Boolean(offerMail?.body.includes("4 hours a month instead of 2 hours") && offerMail.body.includes("$120.00 a month instead of $60.00") && offerMail.body.includes("Nothing changes unless you accept")), offerMail?.body);
    const hostingOffered = await page("/host", maya);
    check("her page says what she offered, with \"Cancel offer\", and no second \"Offer more time\" for Sam", hostingOffered.words.includes("You offered them 4 hours a month instead of 2 hours. They have not answered yet.") && formsOf(hostingOffered.text).some((form) => form.buttons.includes("Cancel offer")) && !formsOf(hostingOffered.text).some((form) => form.buttons.includes("Offer") && ofMember(sam.membershipId)(form)));
    check("Ben's row says there is no room for more time now", hostingOffered.words.includes("Your open hours have no room for more time. Add hours first."));
    const benMore = await refusal((await import("../src/lib/membership/ending")).offerMoreTime({ membershipId: ben.membershipId, hostId: maya.id, minutes: 150, now: new Date() }));
    check("and the server refuses more time for Ben: Sam's room is kept", /no room for this much time/.test(benMore), benMore);
    const jo = await signUp("Jo");
    await talked(maya, jo);
    const invited = await refusal(J.invite({ hostId: maya.id, customerId: jo.id, now: new Date() }));
    check("she cannot invite a third person either while Sam thinks about it", invited !== "" && (await R.roomLeft(db, maya.id, new Date())) === 0, invited);
    check("at a renewal both members keep their place: an offer that was not accepted costs nobody anything", (await R.keepsPlace(db, { id: sam.membershipId, hostId: maya.id })) && (await R.keepsPlace(db, { id: ben.membershipId, hostId: maya.id })));

    // ----------------------------------------------------------------------
    console.log("\n3. Sam sees the offer; \"No thanks\" changes nothing");
    const withOffer = await page(samPage, sam.person);
    check("his page shows the offer: the times, both amounts, and that nothing changes unless he accepts", withOffer.words.includes(`Maya ${RUN} offers you more time`) && withOffer.words.includes("4 hours a month for $120.00, instead of 2 hours for $60.00. It would start with your next month, on") && withOffer.words.includes("Nothing changes unless you accept."), withOffer.words.slice(0, 600));
    check("\"Accept\" asks once more with the amount, and his next payment still says $60.00 for 2 hours", withOffer.words.includes("you pay $120.00 a month for 4 hours with") && withOffer.words.includes("on the card saved for this membership") && withOffer.words.includes("$60.00 for 2 hours"));
    const firstOfferPage = withOffer.text;
    const no = await press(sam.person, samPage, "No thanks");
    const afterNo = await MS(sam.membershipId);
    check("\"No thanks\" closes the offer and changes nothing: same time, no pause, still active", no.found && /Nothing changes/.test(noticeOf(no)) && afterNo.moreOfferId === null && afterNo.ownMinutes === 120 && afterNo.hostStoppedAt === null && afterNo.memberStoppedAt === null && afterNo.status === "active", noticeOf(no));
    check("Maya is told his answer", Boolean((await emailTo(maya.email, "your offer of more time"))?.body.includes("said no to 4 hours a month")));
    check("and the room is free again", (await R.roomLeft(db, maya.id, new Date())) === 120);

    // ----------------------------------------------------------------------
    console.log("\n4. She offers again and takes it back; old buttons agree to nothing");
    await press(maya, "/host", "Offer", { minutes: "240" }, { where: ofMember(sam.membershipId) });
    const oldAccept = await press(sam.person, samPage, "Yes, accept", {}, { drawn: firstOfferPage });
    check("\"Yes, accept\" from the page of the first offer agrees to nothing", oldAccept.found && /no longer open/.test(noticeOf(oldAccept)) && (await MS(sam.membershipId)).ownMinutes === 120 && (await agreementsOf(sam.membershipId, "more_time")).length === 0, noticeOf(oldAccept));
    const cheaper = await press(sam.person, samPage, "Yes, accept", { amount: "6000" });
    check("an \"Accept\" that says a smaller amount than the offer costs agrees to nothing", cheaper.found && /The amount has changed/.test(noticeOf(cheaper)) && (await MS(sam.membershipId)).ownMinutes === 120, noticeOf(cheaper));
    const takenBack = await press(maya, "/host", "Cancel offer", {}, { where: ofMember(sam.membershipId) });
    check("\"Cancel offer\" closes it; Sam's membership is as it was", takenBack.found && /The offer was cancelled/.test(noticeOf(takenBack)) && (await MS(sam.membershipId)).moreOfferId === null && (await MS(sam.membershipId)).ownMinutes === 120, noticeOf(takenBack));
    check("Sam is told, and his page has no offer any more", Boolean((await emailTo(sam.person.email, "the offer of more time"))?.body.includes("has cancelled the offer of 4 hours a month")) && !(await page(samPage, sam.person)).words.includes("offers you more time"));

    // The same row on the page about Sam (plans/138-manage-membership-on-the-people-list.md; a page of his own since plans/164-we-talked.md): a press there comes back there.
    const people = await page(`/contacts/${sam.person.id}`, maya);
    const fromPeople = await press(maya, `/contacts/${sam.person.id}`, "Offer", { minutes: "240" }, { drawn: people.text, where: ofMember(sam.membershipId) });
    check("\"Manage membership\" on the page about Sam holds his row, and \"Offer\" there comes back to that page", people.words.includes("Manage membership") && fromPeople.found && fromPeople.location.startsWith(`/contacts/${sam.person.id}?notice=`) && /Offered\./.test(noticeOf(fromPeople)) && (await MS(sam.membershipId)).moreOfferMinutes === 240, fromPeople.location);
    const onHosting = await press(maya, "/host", "Cancel offer", {}, { where: ofMember(sam.membershipId) });
    check("the sentence is shown on the page about Sam, and a press on Hosting still comes back to Hosting", (await page(fromPeople.location.replace(/#.*$/, ""), maya)).words.includes("Offered. They were told by email.") && onHosting.location.startsWith("/host?notice=") && (await MS(sam.membershipId)).moreOfferId === null, onHosting.location);
    // The sentence was signed for Sam's page: the same link with Ben's page, or with the list, shows it nowhere.
    const made = fromPeople.location.replace(/#.*$/, "");
    const onBens = await page(made.replace(`/contacts/${sam.person.id}`, `/contacts/${ben.person.id}`), maya);
    check("a link cannot move that sentence onto Ben's page, or to the top of the list", onBens.status === 200 && !onBens.words.includes("Offered. They were told by email.") && !(await page(made.replace(`/contacts/${sam.person.id}`, "/contacts"), maya)).words.includes("Offered. They were told by email."));

    // ----------------------------------------------------------------------
    console.log("\n5. She cuts her hours while an offer is open");
    await press(maya, "/host", "Offer", { minutes: "240" }, { where: ofMember(sam.membershipId) });
    const tuesday = await hoursSave(maya.id, { add: [{ weekday: 2, startMinute: 540, endMinute: 570, membersOnly: false }] });
    const [tuesdayRow] = await db.select().from(schema.weeklyHours).where(and(eq(schema.weeklyHours.hostId, maya.id), eq(schema.weeklyHours.weekday, 2)));
    const small = await hoursSave(maya.id, { remove: [tuesdayRow?.id ?? ""] });
    check("a cut that still leaves room for the offer is saved at once, and the offer stays", tuesday.said === "saved" && small.said === "saved" && (await MS(sam.membershipId)).moreOfferMinutes === 240, `${tuesday.said} / ${small.said}`);
    const [monday] = await db.select().from(schema.weeklyHours).where(and(eq(schema.weeklyHours.hostId, maya.id), eq(schema.weeklyHours.weekday, 1)));
    const shorter = { remove: [monday.id], add: [{ weekday: 1, startMinute: 540, endMinute: 600, membersOnly: false }] };
    const cutLook = await hoursSave(maya.id, shorter);
    const mailsBefore = (await emailTo(sam.person.email, "the offer of more time"))?.count ?? 0;
    check("a cut that leaves no room for it is not saved at once: she is shown the step first", cutLook.ask !== null && (await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.id, monday.id))).length === 1 && (await MS(sam.membershipId)).moreOfferMinutes === 240, cutLook.said);
    const step = await cutAnswer(maya.id, "", cutLook.ask!);
    check("the step says the offer is taken back, by name, and that both members still fit", step.lines.join(" | ") === `1 offer of more time no longer fits and would be cancelled: ${sam.person.name}. | All your members still fit. Nothing changes for them.` && step.plain === true && step.members.length === 2, step.lines);
    const cutSaved = await hoursSave(maya.id, shorter, { mark: cutLook.ask!.mark, members: [sam.membershipId, ben.membershipId].map((membershipId) => ({ membershipId, choice: "keep" as const })) });
    const afterCut = await MS(sam.membershipId);
    check("saving the step cuts the hours and takes the offer back; Sam keeps his 2 hours and is not paused", cutSaved.said === "saved" && afterCut.moreOfferId === null && afterCut.ownMinutes === 120 && afterCut.hostStoppedAt === null && afterCut.status === "active" && (await R.hostMinutes(db, maya.id)) === 240, cutSaved.said);
    check("Sam is told that the offer was taken back", ((await emailTo(sam.person.email, "the offer of more time"))?.count ?? 0) === mailsBefore + 1);
    const noRoom = await page("/host", maya);
    check("with 4 hours for two members of 2 hours, her page offers no more time to anyone", !formsOf(noRoom.text).some((form) => form.buttons.includes("Offer")) && noRoom.words.includes("Your open hours have no room for more time. Add hours first."));
    const back = await hoursSave(maya.id, { add: [{ weekday: 3, startMinute: 540, endMinute: 570, membersOnly: false }] });
    check("she adds the half hour again", back.said === "saved" && (await R.hostMinutes(db, maya.id)) === 360, back.said);

    // ----------------------------------------------------------------------
    console.log("\n6. Sam accepts");
    await press(maya, "/host", "Offer", { minutes: "240" }, { where: ofMember(sam.membershipId) });
    const acceptPage = (await page(samPage, sam.person)).text;
    const yes = await press(sam.person, samPage, "Yes, accept", {}, { drawn: acceptPage });
    const accepted = await MS(sam.membershipId);
    const agreements = await agreementsOf(sam.membershipId, "more_time");
    const month1 = await M(sam.monthId);
    check("\"Yes, accept\" writes the new agreement in the same step: 4 hours at his price, from month 2", yes.found && /You accepted/.test(noticeOf(yes)) && agreements.length === 1 && agreements[0].minutes === 240 && agreements[0].pricePer15Cents === 750 && agreements[0].firstMonthNumber === 2, noticeOf(yes));
    check("his next months are under that agreement with 4 hours, and the offer is closed", accepted.ownMinutes === 240 && accepted.agreementId === agreements[0]?.id && accepted.moreOfferId === null);
    check("the month he is in does not change, and nothing is charged today", month1.includedMinutes === 120 && month1.totalCents === 6000 && month1.status === "held" && month1.agreementId !== agreements[0]?.id && (await monthsOf(sam.membershipId)).length === 1);
    const twice = await press(sam.person, samPage, "Yes, accept", {}, { drawn: acceptPage });
    check("pressed a second time, it agrees once", twice.found && /You accepted/.test(noticeOf(twice)) && (await agreementsOf(sam.membershipId, "more_time")).length === 1, noticeOf(twice));
    const confirmation = await emailTo(sam.person.email, "4 hours a month from your next month");
    check("Sam gets a confirmation with the new amount, and Maya is told", Boolean(confirmation?.body.includes("you pay $120.00 a month") && confirmation.body.includes("Nothing is charged today")) && Boolean(await emailTo(maya.email, "accepted more time")), confirmation?.body);
    const afterYes = await page(samPage, sam.person);
    check("his page shows the next payment as $120.00 for 4 hours, and this month's time as it was", afterYes.words.includes("$120.00 for 4 hours") && !afterYes.words.includes("offers you more time"), afterYes.words.match(/My next payment[^.]*\./)?.[0]);
    check("her page shows his 4 hours, and her hours are full", (await page("/host", maya)).words.includes("4 hours a month at $7.50 per 15 minutes.") && (await R.roomLeft(db, maya.id, new Date())) === 0);

    // ----------------------------------------------------------------------
    console.log("\n7. \"Keep my membership\" carries the amount");
    await press(sam.person, samPage, "Cancel at the end of the month");
    check("Sam cancels: the renewal is stopped", (await MS(sam.membershipId)).memberStoppedAt !== null);
    const oldKeep = await press(sam.person, samPage, "Keep my membership", { amount: "6000" });
    check("a \"Keep my membership\" that shows the old amount brings nothing back", oldKeep.found && /monthly amount has changed since this page was opened/.test(noticeOf(oldKeep)) && (await MS(sam.membershipId)).memberStoppedAt !== null, noticeOf(oldKeep));
    const blindKeep = await press(sam.person, samPage, "Keep my membership", { amount: null });
    check("and one that sends no amount (an app from before this rule) is asked to update", blindKeep.found && /Please update the app/.test(noticeOf(blindKeep)) && (await MS(sam.membershipId)).memberStoppedAt !== null, noticeOf(blindKeep));
    const keep = await press(sam.person, samPage, "Keep my membership");
    check("the button as the page draws it, with $120.00, brings the renewal back", keep.found && (await MS(sam.membershipId)).memberStoppedAt === null, noticeOf(keep));

    // ----------------------------------------------------------------------
    console.log("\n8. The next month");
    await C.takeNow(sam.monthId, new Date());
    await closeMonth(sam.monthId, (await M(sam.monthId)).endsAt!);
    const month2 = (await monthsOf(sam.membershipId))[1];
    check("when his month ends, the next one is written with 4 hours and $120.00, under the new agreement", month2?.includedMinutes === 240 && month2.totalCents === 12000 && month2.pricePer15Cents === 750 && month2.agreementId === agreements[0]?.id && month2.number === 2, month2 ? `${month2.includedMinutes} ${month2.totalCents} ${month2.status}` : "no month");
    check("and it is held on his saved card like every month", month2?.status === "held" && (await MS(sam.membershipId)).currentMonthId === month2.id && (await MS(sam.membershipId)).status === "active", month2?.status);

    // ----------------------------------------------------------------------
    console.log("\n9. An offer that is not answered");
    const extra = await hoursSave(maya.id, { add: [{ weekday: 4, startMinute: 540, endMinute: 570, membersOnly: false }] });
    const lateOffer = await press(maya, "/host", "Offer", { minutes: "180" }, { where: ofMember(ben.membershipId) });
    check("with half an hour more a week, she offers Ben 3 hours", extra.said === "saved" && (await MS(ben.membershipId)).moreOfferMinutes === 180, `${extra.said} / ${noticeOf(lateOffer)}`);
    await C.takeNow(ben.monthId, new Date());
    await closeMonth(ben.monthId, (await M(ben.monthId)).endsAt!);
    const bens = await MS(ben.membershipId);
    const benMonth2 = (await monthsOf(ben.membershipId))[1];
    check("Ben does not answer: his next month is written with his 2 hours and $60.00, and he is not paused", benMonth2?.includedMinutes === 120 && benMonth2.totalCents === 6000 && bens.status === "active" && bens.ownMinutes === 120 && bens.hostStoppedAt === null, benMonth2 ? `${benMonth2.includedMinutes} ${bens.status}` : "no month");
    check("and the offer is gone: from his record, from his page, and from her hours", bens.moreOfferId === null && !(await page(`/memberships/${ben.membershipId}`, ben.person)).words.includes("offers you more time") && (await R.promisedMinutes(db, maya.id, new Date())) === 360);

    // ----------------------------------------------------------------------
    console.log("\n10. \"Offer less time\" (plans/134): for a member who has more than her membership's time");
    const E = await import("../src/lib/membership/ending");
    const lessForms = (html: string, membershipId: string) => formsOf(html).filter((form) => form.buttons.includes("Yes, offer") && ofMember(membershipId)(form));
    const lessPage = await page("/host", maya);
    const lessForm = lessForms(lessPage.text, sam.membershipId)[0];
    check("Sam's row has \"Offer less time\": from 3 hours 30 minutes down to her membership's 2 hours, each with its amount", lessPage.words.includes("Offer less time") && lessForm?.options.join(" | ") === "3 hours 30 minutes, $105.00 a month | 3 hours, $90.00 a month | 2 hours 30 minutes, $75.00 a month | 2 hours, $60.00 a month", lessForm?.options);
    check("she reads what a \"no\" means before she sends it", lessPage.words.includes("If they say no, or do not answer before their month ends, they are paused when it ends."));
    check("Ben, who has her membership's 2 hours, has no such button", lessForms(lessPage.text, ben.membershipId).length === 0);
    const under = await press(maya, "/host", "Yes, offer", { minutes: "90" }, { where: ofMember(sam.membershipId) });
    check("less than her membership's time is refused, whatever the form says", /Offer at least 2 hours: that is your membership's time/.test(noticeOf(under)) && (await MS(sam.membershipId)).offerId === null, noticeOf(under));
    const notLess = await press(maya, "/host", "Yes, offer", { minutes: "240" }, { where: ofMember(sam.membershipId) });
    check("and so is a time that is not less than he has", /must be less than the member has now/.test(noticeOf(notLess)) && (await MS(sam.membershipId)).offerId === null, noticeOf(notLess));
    const benLess = await refusal(E.offerLessTime({ membershipId: ben.membershipId, hostId: maya.id, minutes: 90, now: new Date() }));
    check("the server refuses it for Ben", /only to a member who has more than your membership's time/.test(benLess), benLess);
    await press(maya, "/host", "Offer", { minutes: "270" }, { where: ofMember(sam.membershipId) });
    const whileMore = await refusal(E.offerLessTime({ membershipId: sam.membershipId, hostId: maya.id, minutes: 180, now: new Date() }));
    check("while her offer of more time to Sam is open, there is no \"Offer less time\" for him, and the server refuses it", (await MS(sam.membershipId)).moreOfferMinutes === 270 && lessForms((await page("/host", maya)).text, sam.membershipId).length === 0 && /You offered this member more time\. Cancel that offer first\./.test(whileMore), whileMore);
    await press(maya, "/host", "Cancel offer", {}, { where: ofMember(sam.membershipId) });

    const lessSent = await press(maya, "/host", "Yes, offer", { minutes: "180" }, { where: ofMember(sam.membershipId) });
    const samLess = await MS(sam.membershipId);
    check("\"Yes, offer\" saves the offer and changes nothing else about his membership", lessSent.found && /Offered\./.test(noticeOf(lessSent)) && samLess.offeredMinutes === 180 && samLess.offerMonthId === month2.id && samLess.ownMinutes === 240 && samLess.hostStoppedAt === null && samLess.moreOfferId === null && samLess.status === "active", noticeOf(lessSent));
    const lessMail = await emailTo(sam.person.email, "offers you less time");
    check("Sam is told by email, with both amounts, and with no word of a cut in hours", Boolean(lessMail?.body.includes("3 hours a month instead of 4 hours") && lessMail.body.includes("$90.00 a month instead of $120.00") && lessMail.body.includes("The smaller time stays.\n") && !/cutting|adds hours/.test(lessMail.body)), lessMail?.body);
    const lessOffered = await page("/host", maya);
    const whileLess = await refusal(E.offerMoreTime({ membershipId: sam.membershipId, hostId: maya.id, minutes: 270, now: new Date() }));
    check("her page says what she offered, with the two buttons that cancel it, and offers him nothing else meanwhile", lessOffered.words.includes("You offered them 3 hours a month instead. They have not answered yet.") && formsOf(lessOffered.text).some((form) => form.buttons.includes("Take the offer back and keep them at their time") && ofMember(sam.membershipId)(form)) && lessForms(lessOffered.text, sam.membershipId).length === 0 && /You offered this member less time/.test(whileLess), whileLess);
    const samOffer = await page(samPage, sam.person);
    check("Sam's page shows the offer with both amounts and both buttons; it does not speak of a cut", samOffer.words.includes(`Maya ${RUN} offers you less time`) && samOffer.words.includes("3 hours a month for $90.00, instead of 4 hours for $120.00, from your next month. This month does not change.") && /With "No thanks" or no answer before [^.]*, your membership pauses after this month\. You can resume later at the regular 2 hours a month, if there is room\./.test(samOffer.words) && samOffer.words.includes("Accept 3 hours a month") && !/is cutting|adds hours again/.test(samOffer.words), samOffer.words.match(/offers you less time.{0,260}/)?.[0]);
    const keptAt = await press(maya, "/host", "Take the offer back and keep them at their time", {}, { where: ofMember(sam.membershipId) });
    check("she cancels it and keeps him: Sam has his 4 hours and is not paused", keptAt.found && (await MS(sam.membershipId)).offerId === null && (await MS(sam.membershipId)).ownMinutes === 240 && (await MS(sam.membershipId)).hostStoppedAt === null, noticeOf(keptAt));

    // ----------------------------------------------------------------------
    console.log("\n11. Sam accepts 3 hours; to a second offer he says \"No thanks\"");
    await press(maya, "/host", "Yes, offer", { minutes: "180" }, { where: ofMember(sam.membershipId) });
    const lessAcceptPage = (await page(samPage, sam.person)).text;
    // Pretended: since she offered, her shortest call has become longer than the time offered.
    await db.update(schema.hostCalendars).set({ lengths: "60" }).where(eq(schema.hostCalendars.userId, maya.id));
    await db.update(schema.memberships).set({ offeredMinutes: 30 }).where(eq(schema.memberships.id, sam.membershipId));
    const tooShort = await press(sam.person, samPage, "Accept 3 hours a month", {}, { drawn: lessAcceptPage });
    check("a time he could book no call with any more is not agreed to", tooShort.found && /cannot be accepted any more/.test(noticeOf(tooShort)) && (await MS(sam.membershipId)).ownMinutes === 240 && (await agreementsOf(sam.membershipId, "less_time")).length === 0, noticeOf(tooShort));
    await db.update(schema.hostCalendars).set({ lengths: "30" }).where(eq(schema.hostCalendars.userId, maya.id));
    await db.update(schema.memberships).set({ offeredMinutes: 180 }).where(eq(schema.memberships.id, sam.membershipId));
    const lessYes = await press(sam.person, samPage, "Accept 3 hours a month", {}, { drawn: lessAcceptPage });
    const samAccepted = await MS(sam.membershipId);
    const lessAgreements = await agreementsOf(sam.membershipId, "less_time");
    const month2After = await M(month2.id);
    check("\"Accept 3 hours a month\" writes the new agreement: 3 hours at his price, from month 3", lessYes.found && lessAgreements.length === 1 && lessAgreements[0].minutes === 180 && lessAgreements[0].pricePer15Cents === 750 && lessAgreements[0].firstMonthNumber === 3 && samAccepted.ownMinutes === 180 && samAccepted.offerId === null && samAccepted.hostStoppedAt === null, noticeOf(lessYes));
    check("the month he paid for keeps its 4 hours and $120.00, and nothing is charged or given back today", month2After.includedMinutes === 240 && month2After.totalCents === 12000 && month2After.status === "held" && (await monthsOf(sam.membershipId)).length === 2);
    const again = lessForms((await page("/host", maya)).text, sam.membershipId)[0];
    check("with 3 hours he can be offered less once more, down to 2 hours", again?.options.join(" | ") === "2 hours 30 minutes, $75.00 a month | 2 hours, $60.00 a month", again?.options);
    await press(maya, "/host", "Yes, offer", { minutes: "120" }, { where: ofMember(sam.membershipId) });
    const lessNo = await press(sam.person, samPage, "No thanks");
    const samNo = await MS(sam.membershipId);
    check("\"No thanks\": he keeps his month and is set to pause when it ends", lessNo.found && samNo.pausedReason === "offer" && samNo.hostStoppedAt !== null && samNo.offerId === null && samNo.ownMinutes === 180 && samNo.status === "active", noticeOf(lessNo));
    check("after that he can be offered nothing more", lessForms((await page("/host", maya)).text, sam.membershipId).length === 0);
    await C.takeNow(month2.id, new Date());
    await closeMonth(month2.id, (await M(month2.id)).endsAt!);
    check("when his month ends he is paused, and no new month is written", (await MS(sam.membershipId)).status === "paused" && (await monthsOf(sam.membershipId)).length === 2, (await MS(sam.membershipId)).status);

    // ----------------------------------------------------------------------
    console.log("\n12. Ben gets more time, then an offer of less that he does not answer; she lowers her price meanwhile");
    await press(maya, "/host", "Offer", { minutes: "180" }, { where: ofMember(ben.membershipId) });
    const benPage = `/memberships/${ben.membershipId}`;
    await press(ben.person, benPage, "Yes, accept");
    check("Ben accepts 3 hours a month", (await MS(ben.membershipId)).ownMinutes === 180, (await MS(ben.membershipId)).ownMinutes);
    const benOffered = await press(maya, "/host", "Yes, offer", { minutes: "120" }, { where: ofMember(ben.membershipId) });
    check("now he has more than her membership's time, and she offers him 2 hours again", benOffered.found && (await MS(ben.membershipId)).offeredMinutes === 120, noticeOf(benOffered));
    const lower = await press(maya, "/host?at=membership&memberPrice=7.00&memberMinutes=120&step=ask-on", "Save this change");
    const priceMail = await emailTo(ben.person.email, "will cost less");
    check("she lowers her price: his email says the offer still needs his answer and what he would pay if he accepts ($56.00), and promises no month for the same 3 hours", lower.found && (await MS(ben.membershipId)).ownPricePer15Cents === 700 && Boolean(priceMail?.body.includes("has lowered the member price to $7.00 per 15 minutes") && priceMail.body.includes("offer of 2 hours a month still needs your answer. If you accept, you pay $56.00 a month from your next month. If you say no, or do not answer in time, your membership is paused when this month ends.") && !/You do not have to do anything|for the same|\$84\.00/.test(priceMail.body)), priceMail?.body ?? noticeOf(lower));
    await C.takeNow(benMonth2.id, new Date());
    await closeMonth(benMonth2.id, (await M(benMonth2.id)).endsAt!);
    const benEnd = await MS(ben.membershipId);
    check("Ben does not answer: when his month ends he is paused, with the reason kept, and no new month is written", benEnd.status === "paused" && benEnd.pausedReason === "offer" && (await monthsOf(ben.membershipId)).length === 2, `${benEnd.status} ${benEnd.pausedReason}`);

    // ----------------------------------------------------------------------
    console.log("\n13. Resuming after such a pause: the price they had, though she has raised hers (the founder, 15 December 2026)");
    const raised = await press(maya, "/host?at=membership&memberPrice=9.00&memberMinutes=120&step=ask-on", "Save this change");
    const [hers] = await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, maya.id));
    check("she raises her member price to $9.00; the paused members' own prices stay", raised.found && hers.pricePer15Cents === 900 && (await MS(sam.membershipId)).ownPricePer15Cents === 750 && (await MS(ben.membershipId)).ownPricePer15Cents === 700, noticeOf(raised));
    const pausedPage = await page(`/memberships/${sam.membershipId}`, sam.person);
    check("Sam's own page says of resuming: his membership at the price he had", pausedPage.words.includes("When you resume, you get your membership at the price you had."), pausedPage.words.slice(0, 700));
    const benPaused = await emailTo(ben.person.email, "is paused");
    check("Ben's email about the pause says the same: at the price he had", Boolean(benPaused?.body.includes("membership time as it is then, at the price you had")), benPaused?.body.slice(0, 600));
    const resumePage = await page(`/@${handle}/membership`, sam.person);
    check("Sam's resume page says he comes back at the price he had, and shows $60.00 a month, not $72.00", resumePage.words.includes("at the price you had") && resumePage.words.includes("$60.00") && !resumePage.words.includes("$72.00"), resumePage.words.slice(0, 700));
    const resumeAs = (who: { person: Person; membershipId: string }, shown: { pricePer15Cents: number; includedMinutes: number }) => J.resume({ customerId: who.person.id, membershipId: who.membershipId, requestId: randomUUID(), agreed: true, wordingVersion: WORDING, offerVersion: hers.version, shown, now: new Date() });
    const samBack = await resumeAs(sam, { pricePer15Cents: 750, includedMinutes: 120 });
    const samMonth3 = await M(samBack.monthId);
    check("he resumes: the new month has her 2 hours at his $7.50, $60.00", samMonth3.includedMinutes === 120 && samMonth3.pricePer15Cents === 750 && samMonth3.totalCents === 6000 && (await MS(sam.membershipId)).ownPricePer15Cents === 750 && (await MS(sam.membershipId)).ownMinutes === 120, `${samMonth3.includedMinutes} ${samMonth3.pricePer15Cents} ${samMonth3.totalCents}`);
    const dearer = await refusal(resumeAs(ben, { pricePer15Cents: 900, includedMinutes: 120 }));
    check("a resume page that showed her new price to Ben is refused: nothing is agreed at $9.00", /has changed since this page was opened/.test(dearer) && (await MS(ben.membershipId)).status === "paused", dearer);
    const benBack = await resumeAs(ben, { pricePer15Cents: 700, includedMinutes: 120 });
    const benMonth3 = await M(benBack.monthId);
    check("Ben, whose price she had lowered to $7.00, comes back at $7.00: $56.00 for 2 hours", benMonth3.includedMinutes === 120 && benMonth3.pricePer15Cents === 700 && benMonth3.totalCents === 5600, `${benMonth3.includedMinutes} ${benMonth3.pricePer15Cents} ${benMonth3.totalCents}`);

    // ----------------------------------------------------------------------
    console.log("\n14. A pause the host makes herself keeps the price too; a pause the member chose does not (the founder, 15 December 2026)");
    const cleo = await memberOf(maya, "Cleo");
    const dan = await memberOf(maya, "Dan");
    for (const one of [cleo, dan]) await C.takeNow(one.monthId, new Date());
    check("Cleo and Dan join at her $9.00, and their months run", (await MS(cleo.membershipId)).ownPricePer15Cents === 900 && (await MS(dan.membershipId)).ownPricePer15Cents === 900 && (await M(cleo.monthId)).status === "running" && (await M(dan.monthId)).status === "running", `${(await M(cleo.monthId)).status} ${(await M(dan.monthId)).status}`);
    await E.stopRenewal({ membershipId: cleo.membershipId, by: "host", actorId: maya.id, now: new Date() });
    await E.stopRenewal({ membershipId: dan.membershipId, by: "member", actorId: dan.person.id, now: new Date() });
    for (const one of [cleo, dan]) await closeMonth(one.monthId, (await M(one.monthId)).endsAt!);
    check("Maya pauses Cleo after her month; Dan cancels his own: both are paused when the month ends, each with its reason", (await MS(cleo.membershipId)).status === "paused" && (await MS(cleo.membershipId)).pausedReason === "host" && (await MS(dan.membershipId)).status === "paused" && (await MS(dan.membershipId)).pausedReason === "member", `${(await MS(cleo.membershipId)).pausedReason} ${(await MS(dan.membershipId)).pausedReason}`);
    const raisedAgain = await press(maya, "/host?at=membership&memberPrice=10.00&memberMinutes=120&step=ask-on", "Save this change");
    const [hersNow] = await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, maya.id));
    check("she raises her member price to $10.00", raisedAgain.found && hersNow.pricePer15Cents === 1000, noticeOf(raisedAgain));
    const cleoResume = await page(`/@${handle}/membership`, cleo.person);
    check("Cleo's resume page: at the price she had, $72.00 a month, not $80.00", cleoResume.words.includes("at the price you had") && cleoResume.words.includes("$72.00 a month for 2 hours") && cleoResume.words.includes("Your member price is $9.00") && !cleoResume.words.includes("$80.00 a month"), cleoResume.words.slice(300, 1100));
    const danResume = await page(`/@${handle}/membership`, dan.person);
    check("Dan's resume page: like joining again, $80.00 a month", danResume.words.includes("Resuming is like joining again") && danResume.words.includes("$80.00 a month for 2 hours") && !danResume.words.includes("$72.00"), danResume.words.slice(300, 1100));
    const resumeNow = (who: { person: Person; membershipId: string }, shown: { pricePer15Cents: number; includedMinutes: number }) => J.resume({ customerId: who.person.id, membershipId: who.membershipId, requestId: randomUUID(), agreed: true, wordingVersion: WORDING, offerVersion: hersNow.version, shown, now: new Date() });
    const cleoMonth = await M((await resumeNow(cleo, { pricePer15Cents: 900, includedMinutes: 120 })).monthId);
    check("Cleo resumes at her $9.00: $72.00 for 2 hours", cleoMonth.pricePer15Cents === 900 && cleoMonth.totalCents === 7200 && cleoMonth.includedMinutes === 120, `${cleoMonth.pricePer15Cents} ${cleoMonth.totalCents}`);
    const danOld = await refusal(resumeNow(dan, { pricePer15Cents: 900, includedMinutes: 120 }));
    const danMonth = await M((await resumeNow(dan, { pricePer15Cents: 1000, includedMinutes: 120 })).monthId);
    check("Dan cannot resume at his old $9.00; he resumes at her $10.00: $80.00", /has changed since this page was opened/.test(danOld) && danMonth.pricePer15Cents === 1000 && danMonth.totalCents === 8000, `${danOld} ${danMonth.pricePer15Cents}`);
  } finally {
    await setSwitches({ memberships: atStart.memberships, membershipsHosts: atStart.membershipsHosts });
    await wipe();
    await db.delete(schema.rateLimit);
  }

  const [left] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.user).where(like(schema.user.email, "mmore-%"));
  const atEnd = await switches();
  check("the script's own test data was cleaned up, and the founder's switch is as it was before the script", left.n === 0 && atEnd.memberships === atStart.memberships && atEnd.membershipsHosts.join(",") === atStart.membershipsHosts.join(","), `${left.n} people left; ${atEnd.memberships}`);
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
