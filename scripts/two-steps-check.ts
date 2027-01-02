/**
 * Testing tool: "two steps to start" (plans/176-two-steps-to-start.md), against a database made for checking, the
 * running app and Stripe's test area.
 *
 * The journey: Maya is a new host who charges. She makes her profile on the small screens of `/start`
 * (plans/181-steps-on-their-own-pages.md), which are looked at one by one. Her page is live and she has hours, and she has neither passed the
 * ID check nor set up payouts. Sam and Ben ask her for a call. She cannot accept: the one button stands where
 * "Accept" would be. She does both, Stripe approves her, she gets one email, and she accepts.
 *
 * What is real and what is pretended:
 *   real       the pages of the running app, pressed the way a browser without scripts presses them; Sam's and
 *              Ben's cards, saved at Stripe with a test card; the ID check Stripe starts when the button is pressed;
 *              Maya's payout account, made by the button's own step and then filled in with Stripe's test values,
 *              so that Stripe approves it; the helper's round that asks Stripe and writes her email.
 *   pretended  the result of the ID check: Stripe's own pages for it cannot be walked by a script, so the check is
 *              marked as passed in our own record, as the other check scripts do it. (The passing on from Stripe's
 *              ID check to Stripe's payout form is walked by hand in a browser: see docs/module-record.md.)
 *
 * It makes its own people ("two-<run>-...@example.test") and removes them, what was written about them, and what
 * it made at Stripe. It only runs with a Stripe test key and against a database whose name ends in "_check".
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/two-steps-check.ts --app=http://localhost:<port>
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, eq, inArray, isNull, like, or } from "drizzle-orm";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppAnswer, AppRequests } from "../src/lib/app-door/types";
import { CARD_CONSENT_VERSION } from "../src/lib/booking/rules";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const HOUR = 3_600_000;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 600)})` : ""}`);
  if (!ok) failures++;
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Jar = Map<string, string>;
async function send(path: string, options: { method?: string; body?: unknown; form?: FormData; jar?: Jar } = {}) {
  const headers: Record<string, string> = { origin: BASE };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(`${BASE}${path}`, { method: options.method ?? (options.body !== undefined || options.form ? "POST" : "GET"), headers, body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined), redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attrs] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    if (!value || attrs.some((a) => /max-age=0/i.test(a))) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  return { status: response.status, text: await response.text(), to: response.headers.get("location") ?? "" };
}
/**
 * One request sent exactly as given, with nothing added: the usual `fetch` of this tool adds a browser-like mark of
 * its own, which a phone app does not send and which the app's door rightly refuses.
 */
function plain(path: string, headers: Record<string, string>): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const request = http.request(new URL(`${BASE}${path}`), { method: "GET", headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => resolve({ status: response.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8") }));
    });
    request.on("error", reject);
    request.end();
  });
}
/** The forms of a page. */
const formsOf = (html: string) => html.match(/<form[\s\S]*?<\/form>/g) ?? [];
/**
 * Presses a form of one of our pages the way a browser without scripts does: the page is read, the form that holds
 * every one of `marks` is found, and its hidden fields (among them the one that names the form's step) are sent back.
 */
async function press(path: string, marks: string[], jar: Jar, fields: Record<string, string | readonly string[]> = {}) {
  const page = await send(path, { jar });
  const form = formsOf(page.text).find((one) => marks.every((mark) => one.includes(mark)));
  if (!form) throw new Error(`No form with ${marks.join(" and ")} on ${path} (status ${page.status}).`);
  const data = new FormData();
  // (A hidden field that is also handed in is sent as handed in: a form that says something else than the page.)
  for (const [, name, , value] of form.matchAll(/<input type="hidden" name="([^"]+)"( value="([^"]*)")?\/>/g)) if (!Object.hasOwn(fields, name)) data.append(name, (value ?? "").replace(/&amp;/g, "&").replace(/&quot;/g, '"'));
  // What she typed or ticked herself, for a form that has more than its hidden fields. (A list: a field that stands
  // there several times, as the boxes of her call lengths do.)
  for (const [name, value] of Object.entries(fields)) for (const one of typeof value === "string" ? [value] : value) data.append(name, one);
  return send(path, { form: data, jar });
}
/** A page's words as a person reads them: no tags, the few marks React writes for quotes put back. */
const words = (html: string) => html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
/** The small line under a button that starts an ID check, whose notice's name is a link (so the words around it stand apart). */
const AGREE = /By continuing you agree to the\s+Identity Check Notice\s*\./;
/** The part of a page between a mark and the end of the element it stands on (enough for the small parts looked at here). */
const partOf = (html: string, mark: string, closing: string) => {
  const at = html.indexOf(mark);
  return at < 0 ? "" : html.slice(at, html.indexOf(closing, at) + closing.length);
};

async function main() {
  requireLocalDatabase();
  if (!new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_check")) throw new Error('This script only runs against a database made for checking (its name must end in "_check").');
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  if ((await fetch(`${BASE}/login`).catch(() => null))?.status !== 200) throw new Error(`The app is not running at ${BASE}.`);

  const { db, schema } = await import("../src/db");
  const B = await import("../src/lib/booking/bookings");
  const K = await import("../src/lib/booking/kept-times");
  const { tellHostsAboutNewRequests } = await import("../src/lib/booking/jobs");
  const { CalendarError } = await import("../src/lib/booking/calendar");
  const { HOST_REQUEST_REFUSALS } = await import("../src/lib/booking/host-request-refusals");
  const { KEPT_TIME_REFUSALS } = await import("../src/lib/booking/kept-refusals");
  const { approveIfReadyIn, publicProfile } = await import("../src/lib/profiles/profiles");
  const { acceptNeedsOf } = await import("../src/lib/profiles/accept-needs");
  const { hostsWhoFit } = await import("../src/lib/profiles/search");
  /** What the phone app is told to draw in the place of "Accept" on each of her requests: asked for the way the app asks. */
  const appAnswers = async (jar: Jar): Promise<AppAnswer[]> => {
    const reply = await plain("/api/app/requests", { [APP_HEADER]: "android 1.0.0", [SIGN_IN_HEADER]: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") });
    if (reply.status !== 200) throw new Error(`The app's list of requests answered ${reply.status}: ${reply.text.slice(0, 200)}`);
    return (JSON.parse(reply.text) as AppRequests).groups.flatMap((group) => group.requests.map((one) => one.answer));
  };
  const { currentVersion } = await import("../src/legal/versions");
  const { HOST_ID_WORDS } = await import("../src/lib/safety/identity-words");
  const { refreshWaitingPayouts } = await import("../src/lib/payments/payouts-ready-round");
  const { payoutsReadyKey } = await import("../src/lib/payments/payouts-ready-rules");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { stripe } = await import("../src/lib/payments/stripe");
  const { payoutAccountRequest } = await import("../src/lib/payments/host-account");
  const { BookingError } = B;

  const started = new Date();
  const noticeNow = currentVersion("identity-check-notice", started).version;
  const made: string[] = [];
  const atStripe: string[] = [];
  type Person = { id: string; name: string; email: string; jar: Jar };

  /** A person who signs up on the website and has finished sign-up, logged in. */
  async function person(kind: string): Promise<Person> {
    const email = `two-${RUN}-${kind}@example.test`;
    const password = `Tw0-${randomBytes(12).toString("base64url")}`;
    const name = `${kind[0].toUpperCase()}${kind.slice(1)} Check`;
    await send("/api/auth/sign-up/email", { body: { name, email, password, callbackURL: "/welcome" } });
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, email));
    if (!row) throw new Error(`Could not sign up ${email}.`);
    made.push(row.id);
    await db.update(schema.user).set({ emailVerified: true, adultConfirmedAt: started, termsAcceptedAt: started, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    const jar: Jar = new Map();
    const answer = await send("/api/auth/sign-in/email", { body: { email, password }, jar });
    if (answer.status !== 200) throw new Error(`Could not log in as ${email}: ${answer.status}`);
    return { id: row.id, name, email, jar };
  }
  /** The person passes the identity check: a real adult (pretended, in our own record). */
  const pass = (who: Person) => db.insert(schema.identityChecks).values({ userId: who.id, stripeSessionId: `vs_twosteps_${randomUUID()}`, status: "verified", adult: true, verifiedName: who.name, checkedAt: new Date() });
  /** Asks the way the booking page does, and saves a test card at Stripe: the request then waits for the host. */
  const ask = async (customer: Person, hostId: string, startsAt: Date) => {
    const offer = await B.offerOf(hostId);
    const { booking } = await B.askForCall({ customer, hostId, startsAt, lengthMinutes: 30, note: "", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: offer?.pricePer15Cents ?? -1, freeCancelMinutes: offer?.freeCancelMinutes ?? -1, cardTermsVersion: CARD_CONSENT_VERSION }, now: new Date() });
    if (booking.stage !== "card") return booking;
    await stripe().setupIntents.confirm(booking.stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
    return B.finishCardStep({ bookingId: booking.id, customerId: customer.id, now: new Date() });
  };
  /** The sentence a step was refused with, or null when it went through. */
  const refusal = (work: Promise<unknown>): Promise<string | null> =>
    work.then(
      () => null,
      (error: unknown) => (error instanceof BookingError || error instanceof CalendarError ? error.message : Promise.reject(error)),
    );
  const bookingOf = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const settingsOf = async (id: string) => (await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, id)))[0];
  const emailsTo = (email: string) => db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, email));
  const approvedAtStripe = async (accountId: string): Promise<boolean> => {
    for (let i = 0; i < 60; i++) {
      if (i > 0) await wait(4000);
      const seen = (await stripe().v2.core.accounts.retrieve(accountId, { include: ["configuration.recipient"] } as never)) as unknown as { configuration?: { recipient?: { capabilities?: { stripe_balance?: { stripe_transfers?: { status?: string }; payouts?: { status?: string } } } } } };
      const balance = seen.configuration?.recipient?.capabilities?.stripe_balance;
      if (balance?.stripe_transfers?.status === "active" && balance?.payouts?.status === "active") return true;
    }
    return false;
  };

  const before = await switches();
  try {
    if (before.requestsOff) await setSwitches({ requestsOff: false });
    await db.delete(schema.rateLimit).where(or(like(schema.rateLimit.key, "%/sign-in/email"), like(schema.rateLimit.key, "%/sign-up/email")));

    // ----------------------------------------------------------------------
    console.log("\n1. Maya sets up her page: profile with a price, one proven account, hours. Her page goes live");
    const maya = await person("maya");
    const handle = `two${RUN}maya`;
    // Steps 2 and 3 stand on pages of their own (plans/181-steps-on-their-own-pages.md): `/start`.
    const sentOn = (reply: { status: number; to: string }, path: string) => reply.status >= 300 && reply.status < 400 && new URL(reply.to, BASE).pathname + new URL(reply.to, BASE).search === path;
    const screenOf = (html: string) => html.match(/data-start-screen="([a-z]+)"/)?.[1] ?? "none";
    const blank = await send("/host", { jar: maya.jar });
    check("before she has a profile, her Hosting page sends her to the small screens of starting out", sentOn(blank, "/start"), `${blank.status} ${blank.to}`);
    const firstScreen = await send("/start", { jar: maya.jar });
    check("there the three large steps (plans/180) stand beside one card: her account done, the other two to do", firstScreen.status === 200 && (firstScreen.text.match(/data-start-step=/g) ?? []).length === 3 && partOf(firstScreen.text, 'data-start-step="account"', "</li>").includes('data-start-done="yes"') && (firstScreen.text.match(/data-start-done="no"/g) ?? []).length === 2, firstScreen.status);
    check("the card is \"Set up my profile\", her page's address is filled in from her name, and \"Languages I speak\" is asked", screenOf(firstScreen.text) === "profile" && /id="start-handle"[^>]*value="maya_check\d?"/.test(firstScreen.text) && words(firstScreen.text).includes("Languages I speak"), firstScreen.text.match(/id="start-handle"[^>]*/)?.[0]);
    check("none of the Hosting page's other parts stands there", !firstScreen.text.includes("data-getting-started") && !words(firstScreen.text).includes("My host profile"));
    // The form is pressed the way a browser without scripts presses it: both parts are one form.
    // The question alone names its two choices; the small "i" stands beside it, outside what names them.
    const asked = firstScreen.text.match(/<fieldset[^>]*aria-labelledby="([^"]+)"/)?.[1] ?? "none";
    check(
      "\"How do you offer paid calls?\" names the two choices by itself, and the small \"i\" beside it is no part of that name",
      new RegExp(`<span id="${asked.replace(/[^\w:-]/g, "\\$&")}"[^>]*>How do you offer paid calls\\?</span>`).test(firstScreen.text) && /data-seller-question[^>]*>[\s\S]*?<button[^>]*type="button"[^>]*aria-label="About this question"/.test(firstScreen.text) && !/<legend[^>]*data-seller-question/.test(firstScreen.text),
      asked,
    );
    const typed = { displayName: "Maya Check", handle, about: "", languages: "en", price: "80", country: "US", sellerKind: "private" };
    const profileOf = async () => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, maya.id)))[0];
    // No box is ticked for the Host Agreement (plans/181, part 2): one line right above "Continue" names the button
    // and the agreement, whose name is a link to the version in effect. Pressing the button is her yes.
    const agreementNow = (await import("../src/legal/versions")).currentVersion("host-agreement", new Date()).version;
    check("the Host Agreement has no box to tick: one line above the button names \"Continue\" and links the version in effect", !firstScreen.text.includes('name="hostAgreement"') && /By pressing "Continue" you agree to the\s+Host Agreement\s*\./.test(words(partOf(firstScreen.text, "data-host-agree", "</p>"))) && firstScreen.text.includes(`data-agreement="host-agreement@${agreementNow}"`) && firstScreen.text.includes(`name="shown" value="host-agreement@${agreementNow}"`), firstScreen.text.match(/data-agreement="[^"]*"/)?.[0]);
    const applyForm = formsOf(firstScreen.text).find((form) => form.includes('name="handle"')) ?? "";
    const agreeLine = partOf(applyForm, "data-host-agree", "</p>");
    check("the line stands inside that form, right above its button, and its link opens exactly that version", agreeLine.includes(`href="/host-agreement?version=${agreementNow}"`) && applyForm.indexOf("data-host-agree") > 0 && applyForm.indexOf("data-host-agree") < applyForm.indexOf('data-start-continue="price"') && !applyForm.slice(applyForm.indexOf("data-host-agree"), applyForm.indexOf('data-start-continue="price"')).includes("<input"), agreeLine.match(/href="[^"]*"/)?.[0]);
    const hostLines = async () => (await db.select().from(schema.agreementAcceptances).where(eq(schema.agreementAcceptances.userId, maya.id))).filter((line) => line.document === "host-agreement");
    const stale = await press("/start", ['name="handle"'], maya.jar, { ...typed, shown: "host-agreement@2026-12-25" });
    check("a form that showed an older version of the Host Agreement makes nothing and writes no yes down: she is back on that screen, told that the documents have changed", stale.status === 303 && new URL(stale.to, BASE).pathname === "/start" && new URL(stale.to, BASE).searchParams.get("notice") === (await import("../src/legal/refusal-words")).AGREEMENT_REFUSALS.changed && !(await profileOf()) && (await hostLines()).length === 0, `${stale.status} ${stale.to.slice(0, 120)}`);
    for (const [what, shown] of [["no version at all", ""], ["a version with something after it", `host-agreement@${agreementNow}@x`], ["two versions", `host-agreement@2026-12-25|host-agreement@${agreementNow}`]] as const) {
      const odd = await press("/start", ['name="handle"'], maya.jar, { ...typed, shown });
      check(`nor does a form that names ${what}`, odd.status === 303 && new URL(odd.to, BASE).searchParams.has("notice") && !(await profileOf()) && (await hostLines()).length === 0, `${odd.status} ${odd.to.slice(0, 120)}`);
    }
    check("and the screen says it", words((await send(new URL(stale.to, BASE).pathname + new URL(stale.to, BASE).search, { jar: maya.jar })).text).includes(new URL(stale.to, BASE).searchParams.get("notice") ?? "no notice"));
    // Her call lengths stand under her price (plans/198-call-lengths-on-my-price.md): three boxes, 15, 30 and 60.
    const lengthBoxes = (html: string) => [...(formsOf(html).find((form) => form.includes('name="price"')) ?? "").matchAll(/<input[^>]*name="length"[^>]*>/g)].map(([box]) => box.match(/value="([^"]*)"/)?.[1] ?? "");
    const lengthsOf = async () => (await db.select({ lengths: schema.hostCalendars.lengths }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, maya.id)))[0]?.lengths ?? "none";
    check("\"My price\" has her call lengths under her price: three boxes that start with 15, 30 and 60, under \"Call lengths I offer\" (three is the most, so nothing offers a fourth)", lengthBoxes(firstScreen.text).join(",") === "15,30,60" && words(firstScreen.text).includes("Call lengths I offer") && !firstScreen.text.includes("data-call-length-add"), lengthBoxes(firstScreen.text).join(","));
    for (const [what, length] of [["a length that is too short", ["3", "30"]], ["no length at all", ["", ""]], ["four lengths", ["10", "20", "30", "40"]]] as const) {
      const wrong = await press("/start", ['name="handle"'], maya.jar, { ...typed, length });
      check(`a form with ${what} makes nothing: no profile, and she is back on "My price", told why`, wrong.status === 303 && new URL(wrong.to, BASE).searchParams.has("notice") && new URL(wrong.to, BASE).searchParams.get("at") === "price" && !(await profileOf()), `${wrong.status} ${wrong.to.slice(0, 160)}`);
    }
    const refusedWhole = await press("/start", ['name="handle"'], maya.jar, { ...typed, sellerKind: "", length: ["45"] });
    check("a form refused for another reason (no answer to \"How do you offer paid calls?\") writes no call lengths either", refusedWhole.status === 303 && new URL(refusedWhole.to, BASE).searchParams.has("notice") && !(await profileOf()) && (await lengthsOf()) === "none", `${refusedWhole.status} ${await lengthsOf()}`);
    const sentIn = await press("/start", ['name="handle"'], maya.jar, { ...typed, length: ["45", "20", ""] });
    check("her call lengths are saved with her profile, as she typed them, an empty box left out", (await lengthsOf()) === "20,45", await lengthsOf());
    const profile = await profileOf();
    const yesLines = await hostLines();
    check("pressing \"Continue\" writes her yes down: one line for the Host Agreement in the version she was shown", yesLines.length === 1 && yesLines[0].version === agreementNow && yesLines[0].occasion === "host_application", yesLines.map((line) => `${line.version} ${line.occasion}`).join(", "));
    check("her profile is made by that form, with the address she was shown or typed, and she is taken on", sentOn(sentIn, "/start") && profile?.handle === handle && profile.status === "pending" && profile.pricePer15Cents === 2000 && profile.sellerKind === "private" && profile.country === "US", `${sentIn.status} ${sentIn.to} ${profile?.handle}`);
    const nextScreen = await send("/start", { jar: maya.jar });
    // Her hours come right after her price, and connecting an account last (the founder, 27 December 2026).
    check("next is \"My available hours\", right after her price: her time zone to choose, the calendar to paint on, a way back to her price", nextScreen.status === 200 && screenOf(nextScreen.text) === "hours" && nextScreen.text.includes('name="timeZone"') && nextScreen.text.includes("data-hours-grid") && words(nextScreen.text).includes("My time zone") && nextScreen.text.includes('data-start-back="price"'), `${nextScreen.status} ${screenOf(nextScreen.text)}`);
    const again = await send("/start?at=profile", { jar: maya.jar });
    check("the way back shows her profile filled in, to change: no address to type any more, and no agreement to accept twice", again.status === 200 && again.text.includes('data-start-form="save"') && again.text.includes('value="Maya Check"') && !again.text.includes('id="start-handle"') && !again.text.includes('name="hostAgreement"') && !again.text.includes("data-host-agree") && !(formsOf(again.text).find((form) => form.includes('data-start-form="save"')) ?? "").includes('name="shown"'), again.status);
    check("and her call lengths as she saved them, with \"+ Add call length\" under the two", lengthBoxes(again.text).join(",") === "20,45" && words(again.text).includes("+ Add call length"), lengthBoxes(again.text).join(","));
    {
      // A form from before the rows were there sends no length: her lengths stay. One with rows changes them.
      const kept = { displayName: "Maya Check", about: "", languages: "en", price: "80", sellerKind: "private" };
      const without = await press("/start?at=profile", ['data-start-form="save"'], maya.jar, { ...kept, price: "84" });
      check("a saved form with no length boxes is taken (her new price is saved) and leaves her call lengths as they are", sentOn(without, "/start") && (await profileOf())?.pricePer15Cents === 2100 && (await lengthsOf()) === "20,45", `${without.status} ${without.to} ${await lengthsOf()}`);
      const wrong = await press("/start?at=profile", ['data-start-form="save"'], maya.jar, { ...kept, displayName: "Maya Other", length: ["400"] });
      check("a wrong length on the way back saves nothing, not her name either", wrong.status === 303 && new URL(wrong.to, BASE).searchParams.has("notice") && (await lengthsOf()) === "20,45" && (await profileOf())?.displayName === "Maya Check", `${wrong.status} ${wrong.to.slice(0, 140)}`);
      const changed = await press("/start?at=profile", ['data-start-form="save"'], maya.jar, { ...kept, length: ["60", "15"] });
      check("and with other lengths typed, they are saved with the rest", sentOn(changed, "/start") && (await lengthsOf()) === "15,60" && (await profileOf())?.pricePer15Cents === 2000, `${changed.status} ${changed.to} ${await lengthsOf()}`);
      const half = await press("/start?at=profile", ['data-start-form="save"'], maya.jar, { ...kept, languages: [], length: ["30"] });
      check("a form refused for another reason (no language) changes none of her lengths either", half.status === 303 && new URL(half.to, BASE).searchParams.has("notice") && (await lengthsOf()) === "15,60", `${half.status} ${await lengthsOf()}`);
    }
    // A form left open while someone else signed in in this browser: Olga sends Maya's form. Nothing of hers changes, and Olga gets no profile.
    const olga = await person("olga");
    {
      const hers = formsOf(again.text).find((form) => form.includes('data-start-form="save"')) ?? "";
      const stale = new FormData();
      for (const [, name, , value] of hers.matchAll(/<input type="hidden" name="([^"]+)"( value="([^"]*)")?\/>/g)) stale.append(name, (value ?? "").replace(/&amp;/g, "&").replace(/&quot;/g, '"'));
      for (const [name, value] of Object.entries({ displayName: "Not Maya", about: "", languages: "en", price: "99", sellerKind: "business" })) stale.append(name, value);
      const byOther = await send("/start", { form: stale, jar: olga.jar });
      check("her form sent from another account writes nothing: not to her profile, and no profile for that account", byOther.status === 303 && new URL(byOther.to, BASE).searchParams.has("notice") && (await profileOf())?.displayName === "Maya Check" && (await profileOf())?.pricePer15Cents === 2000 && (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, olga.id))).length === 0, `${byOther.status} ${byOther.to.slice(0, 60)}`);
    }
    // (Opening "My available hours" has made her calendar already, as opening the hours page does: its choices are set here.)
    const choices = { timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 4, breakMinutes: 5 };
    await db.insert(schema.hostCalendars).values({ userId: maya.id, ...choices }).onConflictDoUpdate({ target: schema.hostCalendars.userId, set: choices });
    for (let weekday = 1; weekday <= 7; weekday++) await db.insert(schema.weeklyHours).values({ hostId: maya.id, weekday, startMinute: 540, endMinute: 720 });
    const accountScreen = await send("/start", { jar: maya.jar });
    // Which sign-ins are switched on is the running app's own setting: with none, the Hosting page says what to do.
    check("with her hours in, next is \"Connect and verify my accounts\" with its one line, and a way back to her hours, where the app has a network's sign-in switched on; otherwise her Hosting page", accountScreen.status === 200 ? screenOf(accountScreen.text) === "account" && words(accountScreen.text).includes("Connect and verify my accounts") && words(partOf(accountScreen.text, "data-account-why", "</p>")).includes("So your followers know it's really you.") && accountScreen.text.includes('data-start-back="hours"') && /name="from" value="start"/.test(accountScreen.text) : sentOn(accountScreen, "/host"), `${accountScreen.status} ${accountScreen.to}`);
    // (With no sign-in switched on, `/start` has no screen for her until an account is proven some other way.)
    const canConnect = accountScreen.status === 200;
    // "My page is ready:" (the founder, 27 December 2026) is only for a page that is open to everyone.
    const liveTooEarly = await send("/start?at=live", { jar: maya.jar });
    // Her photo stands on that screen only once she has connected an account (the founder, same day).
    if (canConnect) check("with no account yet, the screen has no photo and no \"Change photo\"", !accountScreen.text.includes("data-start-photo") && !words(accountScreen.text).includes("Change photo"));
    check("asked for \"My page is ready:\" before her page is: the screen she is on, not that one", canConnect ? screenOf(liveTooEarly.text) === "account" : sentOn(liveTooEarly, "/host"), `${liveTooEarly.status} ${liveTooEarly.to}`);
    const noAccount = await send("/host", { jar: maya.jar });
    // No "Getting started" box on the Hosting page since plans/183-hosting-rows-open-in-place.md: one green button for the step she is on.
    check(
      "her account is still missing: where one can be connected, her Hosting page has the one button \"Set up my profile\", which leads to the screens of starting out, and no button to verify yet; where none can, the button to verify stands in its place",
      (canConnect
        ? partOf(noAccount.text, 'data-next-step="page"', "</p>").includes('href="/start"') && words(partOf(noAccount.text, 'data-next-step="page"', "</p>")).includes("Set up my profile") && !noAccount.text.includes('data-next-step="accept"')
        : !noAccount.text.includes('data-next-step="page"') && noAccount.text.includes('data-next-step="accept"')) && !noAccount.text.includes("data-start-step"),
      canConnect ? words(partOf(noAccount.text, 'data-next-step="page"', "</p>")) : "no sign-in switched on",
    );
    await db.insert(schema.socialAccounts).values({ userId: maya.id, network: "youtube", nameTyped: handle, nameKey: handle, url: `https://example.test/youtube/${handle}`, code: "check", codeExpiresAt: new Date(Date.now() + 86_400_000), claimedAt: started, confirmedAt: started });
    check("with her profile and one proven account, her page goes live by itself", (await db.transaction((tx) => approveIfReadyIn(tx, maya.id))) && (await publicProfile(handle))?.userId === maya.id);
    const verifyScreen = await send("/start", { jar: maya.jar });
    const verifyForm = formsOf(verifyScreen.text).find((form) => form.includes('data-accept-setup="both"')) ?? "";
    check("with her hours in, `/start` is on step 3: the one button, no line about the notice (she agreed to it with the Host Agreement), and \"Do this later\" to her Hosting page", verifyScreen.status === 200 && screenOf(verifyScreen.text) === "verify" && words(verifyForm).includes("Confirm my ID and set up payouts") && !AGREE.test(words(verifyForm)) && !verifyForm.includes("data-id-agree") && /data-start-later[^>]*href="\/host"|href="\/host"[^>]*data-start-later/.test(verifyScreen.text) && words(verifyScreen.text).includes("Do this later"), `${verifyScreen.status} ${screenOf(verifyScreen.text)}`);
    check("step 2 is ticked there, step 3 is the one she is on, and the way back leads to the screen before it", partOf(verifyScreen.text, 'data-start-step="page"', "</li>").includes('data-state="done"') && partOf(verifyScreen.text, 'data-start-step="accept"', "</li>").includes('data-state="now"') && verifyScreen.text.includes(`data-start-back="${canConnect ? "account" : "hours"}"`));
    // "My page is ready:": the last screen of step 2, between her accounts and step 3.
    const liveScreen = await send("/start?at=live", { jar: maya.jar });
    const liveSaid = words(liveScreen.text);
    // Where her page is: at the site's public address, by the app's own rule (`siteAddress` in src/lib/profiles/host-page.ts,
    // which a script cannot read in: it is for the server only). So this script is run with the app's own addresses.
    const livePage = `${(process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "")}/@${handle}`;
    check(
      "with her page live, \"My page is ready:\" shows its address as the link to her page (in a new tab), with no button \"Look at my page\", \"Share my link\" and \"Continue\" to step 3, with a way back to her accounts (to her hours where no network's sign-in is switched on)",
      liveScreen.status === 200 &&
        screenOf(liveScreen.text) === "live" &&
        liveSaid.includes("My page is ready:") &&
        !liveSaid.includes("My page is live") &&
        !liveSaid.includes("ready to share") &&
        // Heading and address in the middle, the address blue (the founder, 29 December 2026).
        /<h1 class="[^"]*text-center[^"]*"[^>]*data-start-screen="live"/.test(liveScreen.text) &&
        /<p class="[^"]*text-center[^"]*"[^>]*><a [^>]*class="[^"]*text-\[#2563eb\][^"]*"[^>]*data-live-address/.test(liveScreen.text) &&
        // Her whole address, at the site's own public address, shown without "http://" and linked with it (not only an ending that fits).
        words(partOf(liveScreen.text, "data-live-address", "</a>")).trim().endsWith(`>${livePage.replace(/^https?:\/\//, "")}`) &&
        (liveScreen.text.includes(`<a href="${livePage}" target="_blank" rel="noopener"`) && new RegExp(`<a href="${livePage}"[^>]*data-live-address`).test(liveScreen.text)) &&
        /<a[^>]*target="_blank"[^>]*data-live-address/.test(liveScreen.text) &&
        !liveScreen.text.includes("data-live-look") &&
        /data-live-share[^>]*>\s*(<!--[^>]*-->\s*)*<button[^>]*data-share-link/.test(liveScreen.text) &&
        !liveSaid.includes("Look at my page") &&
        liveSaid.includes("Share my link") &&
        // (11) "Continue" really leads on to `/start`, which is on step 3 by then.
        /href="\/start"[^>]*data-start-continue="live"|data-start-continue="live"[^>]*href="\/start"/.test(liveScreen.text) &&
        liveScreen.text.includes(`data-start-back="${canConnect ? "account" : "hours"}"`),
      `${liveScreen.status} ${screenOf(liveScreen.text)}`,
    );
    const accountAgain = await send("/start?at=account", { jar: maya.jar });
    check(
      "back on her accounts, \"Continue\" leads to \"My page is ready:\" (where no network's sign-in is switched on there is no such screen: step 3)",
      canConnect ? screenOf(accountAgain.text) === "account" && /href="\/start\?at=live"[^>]*data-start-continue="account"|data-start-continue="account"[^>]*href="\/start\?at=live"/.test(accountAgain.text) : screenOf(accountAgain.text) === "verify",
      `${accountAgain.status} ${screenOf(accountAgain.text)}`,
    );
    if (canConnect) {
      // No photo yet: her letter, and the ways to get one, each saying that it was pressed here. With a photo: the photo and "Change photo".
      const photoPart = partOf(accountAgain.text, "data-start-photo=", "data-start-continue");
      check(
        "with an account, the screen has her photo's place: no photo yet, so the ways to get one, open, and each comes back to this screen",
        accountAgain.text.includes('data-start-photo="none"') && photoPart.includes('action="/photo?from=start"') && !photoPart.includes("<details") && !words(photoPart).includes("Change photo") && !words(photoPart).includes("Remove"),
        words(photoPart).slice(0, 200),
      );
      const [picture] = await db.insert(schema.hostPhotos).values({ userId: maya.id, network: "upload", sha256: `two-steps-${handle}`, bytes: Buffer.from([255, 216, 255]), takenAt: started, checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3 }).returning({ id: schema.hostPhotos.id });
      const withPhoto = await send("/start?at=account", { jar: maya.jar });
      const part = partOf(withPhoto.text, "data-start-photo=", "data-start-continue");
      check("with a photo: the photo and a small \"Change photo\" that opens the same ways in place", withPhoto.text.includes('data-start-photo="has"') && words(partOf(part, "<summary", "</summary>")).includes("Change photo") && part.includes('action="/photo?from=start"'), words(part).slice(0, 200));
      // Taken away again: the rest of this journey is about a host with no photo.
      await db.delete(schema.hostPhotos).where(eq(schema.hostPhotos.id, picture.id));
    }
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, maya.id));
    const liveHidden = await send("/start?at=live", { jar: maya.jar });
    check("a page she has hidden is not called live: asked for that screen, she is on step 3", screenOf(liveHidden.text) === "verify", `${liveHidden.status} ${screenOf(liveHidden.text)}`);
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, maya.id));
    const hoursAgain = await send("/start?at=hours", { jar: maya.jar });
    check(
      "back on her hours she can go on without changing anything: a plain \"Continue\", which leads to \"My page is ready:\" as a save does",
      screenOf(hoursAgain.text) === "hours" && /href="\/start\?at=live"[^>]*data-start-continue="hours"|data-start-continue="hours"[^>]*href="\/start\?at=live"/.test(hoursAgain.text),
    );

    const hosting = await send("/host", { jar: maya.jar });
    const said = words(hosting.text);
    // plans/183-hosting-rows-open-in-place.md: no "Getting started" box and no list of steps; her link at the top, and one green button.
    const stands = partOf(hosting.text, "data-page-stands", "</p>");
    const next = partOf(hosting.text, 'data-next-step="accept"', "</form>");
    check("her Hosting page has no \"Getting started\" box and no list of steps", hosting.status === 200 && !said.includes("Getting started") && !hosting.text.includes("data-getting-started") && !hosting.text.includes("data-start-step") && !said.includes("You need step 2"), hosting.status);
    check("her link stands at the top, with the \"Share\" button", stands.includes(`/@${handle}`) && /<button/.test(stands) && words(stands).trim().endsWith(`/@${handle} Share my link`), words(stands).slice(0, 300));
    // Her link stands once on the page (the founder, 25 December 2026: "there are 2 share my links. shouldn't we only have 1?").
    check("and it stands there once: no line \"Your page is public: …\", and one button to share", !said.includes("Your page is public:") && (hosting.text.match(/<button[^>]*data-share-link/g) ?? []).length === 1, said.slice(0, 200));
    check("with her profile set up, there is no button \"Set up my profile\"", !hosting.text.includes('data-next-step="page"'));
    check("the one green button is the step she is on, named as plans/180 names it: \"Verify who I am and set up payouts\"", next.includes('data-accept-setup="both"') && words(next).includes("Verify who I am and set up payouts") && !words(next).includes("Confirm my ID and set up payouts") && next.includes("bg-green-700"), words(next));
    // The founder, 29 December 2026 ("take them off"): she agreed to the notice with the Host Agreement, so the button stands alone.
    check("and no line about the Identity Check Notice under it, nor its name in the form; nothing to tick", !AGREE.test(words(next)) && !next.includes("data-id-agree") && !/<input type="checkbox"/.test(next) && !next.includes("identity-check-notice@"));
    // Her Home page offers the same step (the founder, 29 December 2026: a host who pressed "Do this later" finds it there too), over her address.
    const homeBefore = await send("/", { jar: maya.jar });
    const homeForms = formsOf(homeBefore.text).filter((form) => form.includes("data-accept-setup="));
    check("her Home page has the same green button, once, by the same name and with no line about the notice; a press leads on as from her Hosting page", homeBefore.status === 200 && homeBefore.text.includes('data-home-accept="both"') && homeForms.length === 1 && homeForms[0].includes('data-accept-setup="both"') && words(homeForms[0]).includes("Verify who I am and set up payouts") && !AGREE.test(words(homeForms[0])) && /name="from" value="host"/.test(homeForms[0]) && homeForms[0].includes("bg-green-700"), words(homeForms[0] ?? "").slice(0, 200));
    check("it stands over her address with \"Share my link\", which is on that page once", homeBefore.text.indexOf("data-home-accept") < homeBefore.text.indexOf("data-home-share") && homeBefore.text.indexOf("data-home-accept") > 0 && (homeBefore.text.match(/<button[^>]*data-share-link/g) ?? []).length === 1 && words(partOf(homeBefore.text, "data-home-share", "</p>")).trim().endsWith(`/@${handle} Share my link`), words(partOf(homeBefore.text, "data-home-share", "</p>")));
    // Each part of the page is a row that opens in place, closed when the page is opened plainly.
    const parts = [...hosting.text.matchAll(/<section id="([a-z-]+)"[^>]*data-part[^>]*><details( open="")?>/g)].map((part) => `${part[1]}${part[2] ? " open" : ""}`);
    check("the page's parts are rows, all closed: her profile, getting paid, membership, her two rules; her photo and her accounts are no rows any more (1 January 2027: they are on her Account page)", ["profile", "paid", "membership", "cancelling", "who-can-ask"].every((id) => parts.includes(id)) && !parts.includes("social") && !parts.some((part) => part.endsWith(" open")) && !parts.includes("project") && !parts.includes("photo"), parts.join());
    check("the old six lines are gone", !said.includes("Fill in your profile.") && !said.includes("Your page goes live.") && !said.includes("People can ask you for a call once these steps are done."));

    // ----------------------------------------------------------------------
    console.log("\n2. People can ask her before Stripe has approved her");
    const offer = await B.offerOf(maya.id);
    check("she can be asked, and cannot make a call yet", offer?.takesRequests === true && offer.canTakePaid === false, offer);
    check("she is among the hosts people are shown", (await hostsWhoFit(null)).includes(maya.id));
    const times = offer ? (await B.openTimes(offer, 30, new Date())).filter((time) => time.getTime() > Date.now() + 96 * HOUR) : [];
    check("her page shows her open times", times.length > 1 && words((await send(`/@${handle}`)).text).includes("Maya Check"), times.length);
    const sam = await person("sam");
    const ben = await person("ben");
    const first = await ask(sam, maya.id, times[0]);
    const second = await ask(ben, maya.id, times[times.length - 1]);
    check("Sam's and Ben's requests reach her, each with its card saved at Stripe, and wait for her answer", first.stage === "waiting" && second.stage === "waiting" && first.respondBy !== null, `${first.stage} ${second.stage}`);
    check("nothing is held or charged: no call and no payment was made", (await bookingOf(first.id)).callId === null && (await bookingOf(second.id)).callId === null && (await db.select().from(schema.calls).where(eq(schema.calls.hostId, maya.id))).length === 0);

    // ----------------------------------------------------------------------
    console.log("\n3. She cannot accept yet: the server refuses, and the one button stands where \"Accept\" would be");
    check("Accept is refused: the ID check first", (await refusal(B.accept({ bookingId: first.id, hostId: maya.id, now: new Date() }))) === HOST_ID_WORDS.refusedAccept);
    check("\"Propose another time\" is refused", (await refusal(K.proposeTime({ hostId: maya.id, bookingId: first.id, startsAt: times[1], now: new Date() }))) !== null);
    check("and a time is not kept for anyone", (await refusal(K.keepTime({ hostId: maya.id, customerId: sam.id, startsAt: times[1], lengthMinutes: 30, now: new Date() }))) !== null && (await db.select().from(schema.keptTimes).where(eq(schema.keptTimes.hostId, maya.id))).length === 0);
    check("both requests still wait", (await bookingOf(first.id)).stage === "waiting" && (await bookingOf(second.id)).stage === "waiting");
    const requests = await send("/host/requests", { jar: maya.jar });
    const setups = formsOf(requests.text).filter((form) => form.includes('data-accept-setup="both"'));
    check("on her requests, each request has the button \"Confirm my ID and set up payouts\", with no line about the notice", setups.length === 2 && setups.every((form) => words(form).includes("Confirm my ID and set up payouts") && !AGREE.test(words(form)) && !form.includes("data-id-agree")), `${requests.status} ${setups.length}`);
    // Someone who has not agreed to the notice in effect (a host from before, or a notice that changed since) still
    // reads the line, and the press is then her agreement: her line is taken away for a moment, as if the notice had changed.
    const [heldLine] = await db.select().from(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, maya.id), eq(schema.agreementAcceptances.document, "identity-check-notice")));
    check("her agreement to the notice was written down with the Host Agreement, when she pressed \"Start\"", heldLine?.version === noticeNow && heldLine.occasion === "host_application", heldLine);
    await db.delete(schema.agreementAcceptances).where(eq(schema.agreementAcceptances.id, heldLine.id));
    const unheld = formsOf((await send("/host/requests", { jar: maya.jar })).text).filter((form) => form.includes("data-accept-setup="));
    const unheldApp = await appAnswers(maya.jar);
    check("without that line the small line stands under her buttons again, with the link to the notice in effect, and the app is not told \"agreed\"", unheld.length === 2 && unheld.every((form) => AGREE.test(words(form)) && form.includes(`/identity-notice?version=${noticeNow}`)) && unheldApp.every((answer) => answer.setup?.agreed === undefined), `${unheld.length}`);
    // A page drawn while she had agreed names no notice (Astra): pressed after that is no longer so (another account
    // in this browser, or a notice that changed), it starts nothing, writes nothing, and says why.
    const drawnWhileAgreed = new FormData();
    for (const [, name, , value] of setups[0].matchAll(/<input type="hidden" name="([^"]+)"( value="([^"]*)")?\/>/g)) drawnWhileAgreed.append(name, (value ?? "").replace(/&amp;/g, "&").replace(/&quot;/g, '"'));
    const stalePress = await send("/host/requests", { form: drawnWhileAgreed, jar: maya.jar });
    const noticeLinesNow = await db.select().from(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, maya.id), eq(schema.agreementAcceptances.document, "identity-check-notice")));
    check("a button drawn while she had agreed names no notice; pressed once she has not, it starts no check and writes no agreement, and the page says why", !drawnWhileAgreed.has("shown") && stalePress.status === 303 && new URL(stalePress.to, BASE).pathname === "/host/requests" && new URL(stalePress.to, BASE).searchParams.has("notice") && noticeLinesNow.length === 0 && (await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, maya.id))).length === 0, `${stalePress.status} ${stalePress.to.slice(0, 80)} ${noticeLinesNow.length}`);
    await db.insert(schema.agreementAcceptances).values({ userId: heldLine.userId, document: heldLine.document, version: heldLine.version, occasion: heldLine.occasion, acceptedAt: heldLine.acceptedAt });
    check("no \"Accept\" and no \"Propose another time\" is offered; \"Decline\" still is", !/>Accept</.test(requests.text) && !/>Propose another time</.test(requests.text) && />Decline</.test(requests.text));
    // On her Home page the requests carry the button, so the one at the top is not drawn a second time.
    const homeAsked = await send("/", { jar: maya.jar });
    const askedForms = formsOf(homeAsked.text).filter((form) => form.includes("data-accept-setup="));
    check("on her Home page, while requests wait, the button stands on the requests and not a second time at the top", homeAsked.status === 200 && !homeAsked.text.includes("data-home-accept") && askedForms.length >= 1 && askedForms.every((form) => words(form).includes("Confirm my ID and set up payouts")) && homeAsked.text.includes("data-home-share"), `${askedForms.length} forms`);
    const inApp = await appAnswers(maya.jar);
    check("the phone app is told the same: the one button, that she has agreed to the notice (so it draws no line), and no \"Propose another time\"", inApp.length === 2 && inApp.every((answer) => answer.setup?.does === "both" && answer.setup.button === "Confirm my ID and set up payouts" && answer.setup.agreed === true && answer.setup.agree?.line === "By continuing you agree to the <notice>Identity Check Notice</notice>." && answer.setup.agree.version === noticeNow && answer.propose === null), inApp.map((answer) => answer.setup));
    await tellHostsAboutNewRequests(new Date(), maya.id);
    const [told] = await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `requests:${maya.id}:%`));
    check("the email about the new requests names both, and leads to her requests", Boolean(told?.body.includes("Before you can accept it, confirm your ID and set up payouts. The button is on that page.") && told.body.includes("/host/requests") && !told.body.includes("/identity")), told?.body);

    // ----------------------------------------------------------------------
    console.log("\n4. The short page \"Verify who I am\"");
    const idPage = await send("/identity", { jar: sam.jar });
    const idSaid = words(idPage.text);
    check("it has its sentence, the button \"Verify who I am\" and the small line", /To confirm who you are and that you are 18 or older, follow\s+Stripe\s*'s identity confirmation steps\./.test(idSaid) && idPage.text.includes('href="https://support.stripe.com/questions/stripe-identity-faq"') && />Verify who I am</.test(idPage.text) && AGREE.test(idSaid) && idPage.text.includes(`/identity-notice?version=${noticeNow}`), idPage.status);
    check("someone who comes for the first time reads no count of tries", !idSaid.includes("tries left") && !idPage.text.includes("data-id-tries"));
    check("no notice in a box, and no box to tick", !/<input type="checkbox"/.test(idPage.text) && !idPage.text.includes("data-identity-notice") && !idSaid.includes("I am doing this check myself") && !idSaid.includes("I agree, continue to Stripe"));

    // ----------------------------------------------------------------------
    console.log("\n5. The one button: her agreement is written down, Stripe's ID check starts, and only that check leads on");
    // Her button sent from another account (a tab left open while someone else signed in in this browser): nothing
    // starts for that account, and nothing is written down as agreed in its name.
    const staleSetup = new FormData();
    for (const [, name, , value] of verifyForm.matchAll(/<input type="hidden" name="([^"]+)"( value="([^"]*)")?\/>/g)) staleSetup.append(name, (value ?? "").replace(/&amp;/g, "&").replace(/&quot;/g, '"'));
    const byOlga = await send("/start", { form: staleSetup, jar: olga.jar });
    check("her button on `/start` names whose it is; sent from another account it starts no ID check and writes no agreement for that account", verifyForm.includes(`name="owner" value="${maya.id}"`) && byOlga.status === 303 && new URL(byOlga.to, BASE).pathname === "/start" && new URL(byOlga.to, BASE).searchParams.has("notice") && (await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, olga.id))).length === 0 && (await db.select().from(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, olga.id), eq(schema.agreementAcceptances.document, "identity-check-notice")))).length === 0, `${byOlga.status} ${byOlga.to.slice(0, 60)}`);
    // The same button on her requests (and on her Home page and her Hosting page) names whose it is too.
    const staleRow = new FormData();
    for (const [, name, , value] of (setups[0] ?? "").matchAll(/<input type="hidden" name="([^"]+)"( value="([^"]*)")?\/>/g)) staleRow.append(name, (value ?? "").replace(/&amp;/g, "&").replace(/&quot;/g, '"'));
    const rowByOlga = await send("/host/requests", { form: staleRow, jar: olga.jar });
    check("the button on a request names whose it is too; sent from another account it starts nothing and leads back to the requests page", staleRow.get("owner") === maya.id && staleRow.get("from") === "requests" && rowByOlga.status === 303 && new URL(rowByOlga.to, BASE).pathname === "/host/requests" && (await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, olga.id))).length === 0 && (await db.select().from(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, olga.id), eq(schema.agreementAcceptances.document, "identity-check-notice")))).length === 0, `${rowByOlga.status} ${rowByOlga.to.slice(0, 60)}`);
    // Pressed where a new host stands: on the last screen of `/start`.
    const pressed = await press("/start", ['data-accept-setup="both"'], maya.jar);
    const [checkRow] = await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, maya.id));
    check("the press leads to Stripe's own page for the ID check", pressed.status === 303 && /^https:\/\/verify\.stripe\.com\//.test(pressed.to), `${pressed.status} ${pressed.to.slice(0, 60)}`);
    // A check that was opened and not sent in is no used try, and is said nowhere (plans/200-confirm-id-where-you-book.md, rule 1).
    const afterOpening = words((await send("/identity", { jar: maya.jar })).text);
    check("opening Stripe's page uses no try: her page counts none, and says nothing of a check being looked at", !afterOpening.includes("tries left") && !afterOpening.includes("still being looked at") && afterOpening.includes("Verify who I am"));
    check("the check is written down with the version of the notice she agreed to", checkRow?.status === "started" && checkRow.noticeVersion === noticeNow, checkRow);
    check("and her agreement to the notice stays written down once: the press adds no second line", (await db.select().from(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, maya.id), eq(schema.agreementAcceptances.document, "identity-check-notice")))).length === 1);
    const back = (checkId: string, jar: Jar) => send(`/identity/return?next=${encodeURIComponent("/start")}&then=payouts&check=${encodeURIComponent(checkId)}`, { jar });
    const early = await back(checkRow.id, maya.jar);
    // (Since plans/200-confirm-id-where-you-book.md, rule 6: a check that was not sent in leads back to the page she pressed on, where the button stands as before.)
    check("coming back before the check is sent in leads nowhere but back to the page she pressed on: no payout account is made", new URL(early.to, BASE).pathname + new URL(early.to, BASE).search === "/start" && !(await settingsOf(maya.id))?.stripeAccountId, `${early.status} ${early.to}`);
    const madeUp = await back(randomUUID(), maya.jar);
    check("a made-up number leads nowhere either", new URL(madeUp.to, BASE).pathname === "/start" && !(await settingsOf(maya.id))?.stripeAccountId, madeUp.to);
    const strangers = await back(checkRow.id, sam.jar);
    check("and her number in someone else's hands does nothing", new URL(strangers.to, BASE).pathname === "/start" && (await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, sam.id))).every((row) => !row.stripeAccountId), strangers.to);

    // Pretended: Stripe's ID check went through (its pages cannot be walked by a script).
    await stripe().identity.verificationSessions.cancel(checkRow.stripeSessionId).catch(() => undefined);
    await db.update(schema.identityChecks).set({ status: "verified", adult: true, verifiedName: maya.name, checkedAt: new Date() }).where(eq(schema.identityChecks.id, checkRow.id));
    const needs = await acceptNeedsOf(maya.id);
    check("with the ID check passed, only her payouts are open", needs.idStand === "passed" && needs.payoutsOpen && needs.button === "payouts", needs);
    check("Accept is now refused for the payout account", (await refusal(B.accept({ bookingId: first.id, hostId: maya.id, now: new Date() }))) === HOST_REQUEST_REFUSALS.payoutNotReady);
    const kept = await refusal(K.proposeTime({ hostId: maya.id, bookingId: first.id, startsAt: times[1], now: new Date() }));
    check("and \"Propose another time\" is refused for it too: nothing that makes a call goes through", kept === KEPT_TIME_REFUSALS.cannotBeBooked && (await bookingOf(first.id)).stage === "waiting", kept ?? "it went through");
    const halfway = await send("/host/requests", { jar: maya.jar });
    const payoutForms = formsOf(halfway.text).filter((form) => form.includes('data-accept-setup="payouts"'));
    check("on her requests the button now reads \"Set up payouts\", with no line about the notice", payoutForms.length === 2 && payoutForms.every((form) => words(form).includes("Set up payouts") && !words(form).includes("Identity Check Notice")) && !/>Accept</.test(halfway.text), payoutForms.length);
    const inAppHalfway = await appAnswers(maya.jar);
    check("and the phone app: \"Set up payouts\", with no line about the notice", inAppHalfway.length === 2 && inAppHalfway.every((answer) => answer.setup?.does === "payouts" && answer.setup.button === "Set up payouts" && answer.setup.agree === null && answer.idNeeded === null), inAppHalfway.map((answer) => answer.setup));
    const within = await back(checkRow.id, maya.jar);
    check("coming back from that one check, within the hour, leads on to Stripe's payout form", within.status >= 300 && within.status < 400 && /^https:\/\/connect\.stripe\.com\//.test(within.to), `${within.status} ${within.to.slice(0, 60)}`);
    const account = (await settingsOf(maya.id))?.stripeAccountId ?? null;
    if (account) atStripe.push(account);
    check("her payout account was made at Stripe by that step", Boolean(account), account ?? "none");
    await db.update(schema.identityChecks).set({ createdAt: new Date(Date.now() - 61 * 60_000) }).where(eq(schema.identityChecks.id, checkRow.id));
    const late = await back(checkRow.id, maya.jar);
    // (She has passed, so she goes back to the page she pressed on, which has the button for what is left.)
    check("after an hour the same address no longer leads on: it goes back to the page she pressed on", new URL(late.to, BASE).pathname === "/start", late.to);
    const goOn = await press("/host/requests", ['data-accept-setup="payouts"'], maya.jar);
    check("the button on her requests leads to Stripe's payout form too", goOn.status === 303 && /^https:\/\/connect\.stripe\.com\//.test(goOn.to), `${goOn.status} ${goOn.to.slice(0, 60)}`);

    // ----------------------------------------------------------------------
    console.log("\n6. She fills in Stripe's form, Stripe approves her, and the helper tells her once");
    // Stripe's form cannot be filled in by a script, and an account made by the app's own step takes its details only
    // on that form. So the filling in is played with a test account opened without Stripe's pages, as
    // scripts/payouts-ready-check.ts opens its own; it takes the place of the one the button made.
    const filled = account ? ((await stripe().v2.core.accounts.create({ ...payoutAccountRequest({ id: maya.id, name: maya.name, email: maya.email }, "US", "https://accessible.stripe.com").params, dashboard: "none" } as never)) as unknown as { id: string }).id : null;
    if (filled) {
      atStripe.push(filled);
      await db.update(schema.hostSettings).set({ stripeAccountId: filled, payoutSetupAt: new Date() }).where(eq(schema.hostSettings.userId, maya.id));
      await stripe().accounts.update(filled, {
        business_type: "individual",
        business_profile: { mcc: "8999", url: "https://accessible.stripe.com", product_description: "Private one-on-one video calls with fans." },
        individual: { first_name: "Jenny", last_name: "Rosen", dob: { day: 1, month: 1, year: 1901 }, email: maya.email, phone: "+14155550123", address: { line1: "address_full_match", city: "San Francisco", postal_code: "94103", country: "US", state: "CA" }, ssn_last_4: "0000" },
        tos_acceptance: { date: Math.floor(Date.now() / 1000), ip: "8.8.8.8" },
        external_account: { object: "bank_account", country: "US", currency: "usd", routing_number: "110000000", account_number: "000123456789" } as never,
      });
      check("Stripe approves her account", await approvedAtStripe(filled));
      await db.update(schema.hostSettings).set({ payoutsCheckedAt: null }).where(eq(schema.hostSettings.userId, maya.id));
      const round = await refreshWaitingPayouts(new Date(), { hostIds: [maya.id] });
      check("the helper's round finds her ready", round.ready === 1 && (await settingsOf(maya.id)).payoutsReady === true, round);
      const ready = (await emailsTo(maya.email)).filter((one) => one.dedupeKey === payoutsReadyKey(filled));
      check("she gets one email, the one sentence, leading to her requests (two wait for her)", ready.length === 1 && ready[0].subject === "You can now receive payments" && ready[0].body.startsWith(`Hi ${maya.name},\n\nYou can now receive payments.\n\n`) && ready[0].body.endsWith("/host/requests") && !ready[0].body.includes("hours"), ready[0]?.body);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. Both steps are done: she accepts");
    const finished = await send("/start", { jar: maya.jar });
    check("`/start` has nothing left for her: it sends her to her Hosting page", sentOn(finished, "/host"), `${finished.status} ${finished.to}`);
    const done = await send("/host", { jar: maya.jar });
    check("no green button is left on her Hosting page", done.status === 200 && !done.text.includes("data-next-step") && !done.text.includes("data-getting-started"), done.status);
    const homeDone = await send("/", { jar: maya.jar });
    // (Two requests still wait there, so this line is about their rows; a host with nothing left and no request is in scripts/home-check.ts.)
    check("nor on her Home page: her requests carry no button to set anything up", homeDone.status === 200 && !homeDone.text.includes("data-accept-setup") && !homeDone.text.includes("data-home-accept"), homeDone.status);
    check("and her link, with its button, stands at the top", words(partOf(done.text, "data-page-stands", "</p>")).trim().endsWith(`/@${handle} Share my link`) && !words(done.text).includes("Your page is public:"), words(done.text).slice(0, 300));
    const open = await send("/host/requests", { jar: maya.jar });
    check("her requests offer \"Accept\" and \"Propose another time\" again, and no button to set anything up", (open.text.match(/>Accept</g) ?? []).length === 2 && />Propose another time</.test(open.text) && !open.text.includes("data-accept-setup"), open.status);
    const inAppDone = await appAnswers(maya.jar);
    check("and so does the phone app", inAppDone.length === 2 && inAppDone.every((answer) => !answer.setup && answer.accept === "Accept" && answer.propose !== null && answer.idNeeded === null), inAppDone.map((answer) => [answer.setup, answer.accept]));
    const accepted = await B.accept({ bookingId: first.id, hostId: maya.id, now: new Date() });
    const [payment] = await db.select().from(schema.payments).where(and(eq(schema.payments.callId, accepted.callId), isNull(schema.payments.extensionId)));
    check("Accept books Sam's call, with its payment waiting", (await bookingOf(first.id)).stage === "accepted" && payment?.status === "awaiting_payment" && payment.bookedCents === 4000, payment);
    check("Ben's request, for another time, still waits", (await bookingOf(second.id)).stage === "waiting");
  } catch (error) {
    check("the journey ran to its end", false, error instanceof Error ? `${error.message}\n${error.stack}` : String(error));
  } finally {
    if (before.requestsOff) await setSwitches({ requestsOff: true });
    // What this run made, and nothing else.
    const quiet = (step: () => Promise<unknown>) => step().catch((error) => console.log(`   (clean-up: ${error instanceof Error ? error.message.split("\n")[0] : error})`));
    if (made.length > 0) {
      const checks = await db.select().from(schema.identityChecks).where(inArray(schema.identityChecks.userId, made));
      for (const one of checks) if (one.stripeSessionId.startsWith("vs_1")) await stripe().identity.verificationSessions.cancel(one.stripeSessionId).catch(() => null);
      const customers = (await db.select({ id: schema.stripeCustomers.stripeCustomerId }).from(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, made))).map((row) => row.id);
      const bookings = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.hostId, made), inArray(schema.bookings.customerId, made)))).map((row) => row.id);
      const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, made), inArray(schema.calls.customerId, made)))).map((row) => row.id);
      if (calls.length > 0) await quiet(() => db.delete(schema.payments).where(inArray(schema.payments.callId, calls)));
      if (bookings.length > 0) {
        await quiet(() => db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookings)));
        await quiet(() => db.delete(schema.bookings).where(inArray(schema.bookings.id, bookings)));
      }
      if (calls.length > 0) await quiet(() => db.delete(schema.calls).where(inArray(schema.calls.id, calls)));
      const steps: Array<() => Promise<unknown>> = [
        () => db.delete(schema.keptTimes).where(inArray(schema.keptTimes.hostId, made)),
        () => db.delete(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, made)),
        () => db.delete(schema.messages).where(inArray(schema.messages.userId, made)),
        () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `two-${RUN}-%`)),
        () => db.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, made)),
        () => db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, made)),
        () => db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, made)),
        () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, made)),
        () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, made)),
        () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, made)),
        () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, made)),
        () => db.delete(schema.stripeCustomers).where(inArray(schema.stripeCustomers.userId, made)),
        () => db.delete(schema.session).where(inArray(schema.session.userId, made)),
        () => db.delete(schema.account).where(inArray(schema.account.userId, made)),
        () => db.delete(schema.user).where(inArray(schema.user.id, made)),
      ];
      for (const step of steps) await quiet(step);
      for (const id of customers) await stripe().customers.del(id).catch(() => null);
    }
    for (const accountId of atStripe) await stripe().accounts.del(accountId).catch(() => console.log(`  (the test account ${accountId} could not be closed at Stripe)`));
  }
  const left = made.length === 0 ? 0 : (await db.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.id, made))).length;
  check("everything this run made is gone again", left === 0, `${left} people left`);

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
