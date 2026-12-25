/**
 * Testing tool: the ratings, search, contacts and host-notes journeys against
 * the local database. It makes its own people, hosts and calls (with the
 * "connected / disconnected" messages a real call leaves behind), touches no
 * other account, needs neither Stripe nor the app running, and removes what it made.
 *
 * Usage: npx tsx scripts/ratings-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  const R = await import("../src/lib/ratings/ratings");
  const { RatingError } = R;
  const { averageText } = await import("../src/lib/ratings/rules");
  const { SMALL_WORDS } = await import("../src/lib/home/small-words");
  const { searchHosts } = await import("../src/lib/profiles/search");
  const P = await import("../src/lib/people/contacts");
  const { NoteError } = P;

  const now = new Date();
  const made: string[] = [];
  const calls: string[] = [];

  async function person(name: string) {
    const id = `rt-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email: `ratecheck-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return { id, name: `Check ${name}` };
  }
  async function host(name: string, displayName: string, handle: string, extra: Partial<typeof schema.hostProfiles.$inferInsert> = {}) {
    const p = await person(name);
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle, handleKey: handle.replace(/_/g, ""), displayName, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now, ...extra });
    return { ...p, handle, displayName };
  }
  async function social(userId: string, network: string, nameKey: string, confirmed: boolean) {
    await db.insert(schema.socialAccounts).values({ userId, network, nameTyped: nameKey, nameKey, url: `https://example.test/${nameKey}`, code: `connect-${randomUUID().slice(0, 10)}`, codeExpiresAt: new Date(now.getTime() + DAY), claimedAt: now, confirmedAt: confirmed ? now : null });
  }
  /**
   * A call that ended `endedMinutesAgo` ago, with its booking, as the helper leaves it once the room is closed.
   * `host` and `customer` say when each connected and left, in seconds from the start (null: never joined).
   */
  async function call(input: {
    hostId: string;
    customerId: string;
    endedMinutesAgo?: number;
    source?: string;
    host?: [number, number] | null;
    customer?: [number, number] | null;
    cancelled?: boolean;
    safetyEnded?: boolean;
    /** Ended with "End call now" by this person, 5 minutes after the start (with `safetyEnded` unset, that mark is set too). */
    endedNow?: "host" | "customer";
    /** How many seconds after the start the button was pressed (300 unless said). */
    pressedAt?: number;
    /** The room is written down as closed at the press (as it really is), not a minute after the booked end. */
    closedAtPress?: boolean;
    closed?: boolean;
  }) {
    const endsAt = new Date(Math.floor((now.getTime() - (input.endedMinutesAgo ?? 10) * MINUTE) / 1000) * 1000);
    const startsAt = new Date(endsAt.getTime() - 30 * MINUTE);
    const [c] = await db
      .insert(schema.calls)
      .values({
        hostId: input.hostId,
        customerId: input.customerId,
        startsAt,
        endsAt,
        roomName: `rate-${randomUUID()}`,
        closedAt: input.closed === false ? null : input.closedAtPress ? new Date(startsAt.getTime() + (input.pressedAt ?? 300) * 1000 + 2000) : new Date(endsAt.getTime() + MINUTE),
        cancelledAt: input.cancelled ? startsAt : null,
        cancelledBy: input.cancelled ? "host" : null,
        safetyEndedAt: input.safetyEnded || input.endedNow ? new Date(startsAt.getTime() + (input.pressedAt ?? 300) * 1000) : null,
        safetyEndedBy: input.endedNow ? (input.endedNow === "host" ? input.hostId : input.customerId) : null,
        endedNowBy: input.endedNow ?? null,
      })
      .returning();
    calls.push(c.id);
    await db.insert(schema.bookings).values({ hostId: input.hostId, customerId: input.customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", source: input.source ?? "customer", requestKey: randomUUID(), requestedAt: input.source === "admin" ? null : startsAt, decidedAt: startsAt, callId: c.id });
    const connections: Array<[string, [number, number] | null | undefined]> = [
      [input.hostId, input.host === undefined ? [0, 600] : input.host],
      [input.customerId, input.customer === undefined ? [0, 600] : input.customer],
    ];
    for (const [who, span] of connections) {
      if (!span) continue;
      const session = `PA_${randomUUID().slice(0, 12)}`;
      for (const [type, at] of [["participant_joined", span[0]], ["participant_left", span[1]]] as const) {
        await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `rate-${randomUUID()}`, callId: c.id, type, participantIdentity: who, participantSessionId: session, providerTime: new Date(startsAt.getTime() + at * 1000), payload: "{}" });
      }
    }
    return c;
  }
  const refused = async (work: Promise<unknown>, words: string) => {
    const error = await work.then(() => null).catch((e) => e);
    return error instanceof RatingError && error.message.includes(words) ? true : (console.log(`       got: ${error?.message ?? "no error"}`), false);
  };
  const hostAverage = async (id: string, at = now) => averageText(SMALL_WORDS, await R.averageFor(id, "host", at), "en");
  const customerAverage = async (id: string, at = now) => averageText(SMALL_WORDS, await R.averageFor(id, "customer", at), "en");

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. Rating a call that happened");
    const hana = await host("hana", "Hana Rate", `rt${RUN}hana`);
    {
      const ann = await person("ann");
      const stranger = await person("stranger");
      const c = await call({ hostId: hana.id, customerId: ann.id });
      check("a call both were in for 10 minutes can be rated", (await R.ratingStateOf(c, now)) === "open");
      check("a stranger cannot rate it, and learns nothing about it", await refused(R.rateCall({ callId: c.id, raterId: stranger.id, stars: 5, now }), "Call not found"));
      check("only whole stars from 1 to 5 are accepted", (await refused(R.rateCall({ callId: c.id, raterId: ann.id, stars: 6, now }), "1 to 5")) && (await refused(R.rateCall({ callId: c.id, raterId: ann.id, stars: 2.5, now }), "1 to 5")));
      await R.rateCall({ callId: c.id, raterId: ann.id, stars: 4, now });
      const [saved] = await db.select().from(schema.ratings).where(eq(schema.ratings.callId, c.id));
      check("the customer's rating is of the host, as a host: taken from the call, not from the browser", saved.raterId === ann.id && saved.ratedId === hana.id && saved.ratedAs === "host" && saved.stars === 4);
      check("the customer sees their own rating, the host sees none of their own yet", (await R.myRating(c.id, ann.id)) === 4 && (await R.myRating(c.id, hana.id)) === null);
      // Plans/157: a press on a star saves, so for five minutes another star can be pressed. After that the rating stands.
      const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
      await R.rateCall({ callId: c.id, raterId: ann.id, stars: 1, now: later(1) });
      check("another star a minute later changes the rating: still one row, now 1 star", (await R.myRating(c.id, ann.id)) === 1 && (await db.select().from(schema.ratings).where(eq(schema.ratings.callId, c.id))).length === 1);
      await R.rateCall({ callId: c.id, raterId: ann.id, stars: 4, now: later(4) });
      check("and back again, while the five minutes from the first press run", (await R.myRating(c.id, ann.id)) === 4);
      check("the five minutes are counted from the first press, not from the last change: after them the rating stands", (await refused(R.rateCall({ callId: c.id, raterId: ann.id, stars: 1, now: later(5) }), "already rated")) && (await refused(R.rateCall({ callId: c.id, raterId: ann.id, stars: 1, now: later(30) }), "can no longer be changed")) && (await R.myRating(c.id, ann.id)) === 4);
      const view = await R.myRatingGiven(c.id, ann.id);
      check("the page is told until when it can be changed", view?.stars === 4 && view.changeUntil.getTime() === later(5).getTime());
      await R.rateCall({ callId: c.id, raterId: hana.id, stars: 5, now });
      const mine = await db.select().from(schema.ratings).where(eq(schema.ratings.raterId, hana.id));
      check("the host's rating is of the customer, as a customer", mine.length === 1 && mine[0].ratedId === ann.id && mine[0].ratedAs === "customer");
      const both = await Promise.allSettled([1, 2, 3].map(() => R.rateCall({ callId: c.id, raterId: hana.id, stars: 5, now })));
      check("pressing a star again and again makes no second rating", both.every((r) => r.status === "fulfilled") && (await R.myRating(c.id, hana.id)) === 5 && (await db.select().from(schema.ratings).where(eq(schema.ratings.raterId, hana.id))).length === 1);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Calls that cannot be rated");
    {
      const bob = await person("bob");
      const state = async (input: Parameters<typeof call>[0], at = now) => R.ratingStateOf(await call(input), at);
      check("a cancelled call: never", (await state({ hostId: hana.id, customerId: bob.id, cancelled: true })) === "never");
      check("a call ended with End call and report: never", (await state({ hostId: hana.id, customerId: bob.id, safetyEnded: true })) === "never");
      // "End call now" (plans/51, decision 27): rated like any other call, by both. (Since plans/126 it can be tipped too.)
      // (Its own host and customer, so that the averages checked further down are not moved.)
      {
        const eve = await host("eve", "Eve Ender", `rt${RUN}eve`);
        const pat = await person("pat");
        const both = { hostId: eve.id, customerId: pat.id };
        const endedByHost = await call({ ...both, endedNow: "host", host: [0, 300], customer: [0, 300] });
        check("a call the host ended with End call now, after 5 minutes together: can be rated", (await R.ratingStateOf(endedByHost, now)) === "open");
        check("a call the customer ended with End call now: can be rated", (await state({ ...both, endedNow: "customer", host: [0, 300], customer: [0, 300] })) === "open");
        check("ended after 90 seconds, though both stayed connected for 10 minutes: never (time after the press is not time together)", (await state({ ...both, endedNow: "customer", pressedAt: 90 })) === "never");
        // (Since plans/125 the stars come the moment a call is over: they do not wait for the final record.)
        check("ended with End call now, record not final yet: can be rated at once", (await state({ ...both, endedNow: "host", host: [0, 300], customer: [0, 300], endedMinutesAgo: 1 })) === "open");
        const early = await call({ ...both, endedNow: "host", host: [0, 300], customer: [0, 300], closedAtPress: true, endedMinutesAgo: -10 });
        check("ended early and its room closed at the press, the booked end still 10 minutes away: can be rated at once", (await R.ratingStateOf(early, now)) === "open");
        await R.rateCall({ callId: endedByHost.id, raterId: pat.id, stars: 5, now });
        await R.rateCall({ callId: endedByHost.id, raterId: eve.id, stars: 2, now });
        check("both of its people rated it", (await db.select().from(schema.ratings).where(eq(schema.ratings.callId, endedByHost.id))).length === 2);
        const { tipFacts, tipAfterCall } = await import("../src/lib/contributions/tips");
        const { whyNoTip } = await import("../src/lib/contributions/tip-rules");
        // (Until plans/126 a call ended with the button was never asked for a tip. Whether the box is drawn also hangs on the founder's switch and Stripe's key, which this script does not set: only the call's own part of the rule is asked.)
        const tipWhy = whyNoTip(await tipFacts(db, pat.id, endedByHost, now));
        check("and he can be asked for a tip after it: the rule no longer refuses the call itself", tipWhy !== "call" && tipWhy !== "not_the_customer" && (await tipAfterCall({ viewerId: pat.id, role: "customer", call: endedByHost, now })).ask === (tipWhy === null), String(tipWhy));
        check("a call ended with the old button (End call and report): still never", (await state({ ...both, safetyEnded: true, host: [0, 300], customer: [0, 300] })) === "never");
      }
      check("a call from the admin test page: never", (await state({ hostId: hana.id, customerId: bob.id, source: "admin" })) === "never");
      check("a call only the host joined: never", (await state({ hostId: hana.id, customerId: bob.id, customer: null })) === "never");
      check("a call where the two were never in at the same moment: never", (await state({ hostId: hana.id, customerId: bob.id, host: [0, 300], customer: [400, 900] })) === "never");
      check("a call where they were together under 2 minutes: never", (await state({ hostId: hana.id, customerId: bob.id, host: [0, 600], customer: [500, 900] })) === "never");
      check("a call where someone's connection never closed (the record needs review): never", await (async () => {
        const c = await call({ hostId: hana.id, customerId: bob.id });
        await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `rate-${randomUUID()}`, callId: c.id, type: "participant_joined", participantIdentity: bob.id, participantSessionId: `PA_${randomUUID().slice(0, 12)}`, providerTime: new Date(c.startsAt.getTime() + 700_000), payload: "{}" });
        return (await R.ratingStateOf(c, now)) === "never";
      })());
      check("a call that is over, its room not confirmed closed yet: can be rated at once", (await state({ hostId: hana.id, customerId: bob.id, closed: false })) === "open");
      check("a call that ended a minute ago (its record is not final yet): can be rated at once", (await state({ hostId: hana.id, customerId: bob.id, endedMinutesAgo: 1 })) === "open");
      check("a call whose booked end is 10 minutes away, both out of it for now: not yet", (await state({ hostId: hana.id, customerId: bob.id, host: [0, 300], customer: [0, 300], closed: false, endedMinutesAgo: -10 })) === "not_yet");
      const old = await call({ hostId: hana.id, customerId: bob.id });
      const deadline = new Date(old.endsAt.getTime() + 7 * DAY);
      check("a moment before the 7 days are over: still open", (await R.ratingStateOf(old, new Date(deadline.getTime() - 1000))) === "open");
      check("once the 7 days are over: too late, and a rating is refused", (await R.ratingStateOf(old, deadline)) === "too_late" && (await refused(R.rateCall({ callId: old.id, raterId: bob.id, stars: 5, now: deadline }), "are over")));
      check("a rating of a call that is not rateable is refused", await refused(R.rateCall({ callId: (await call({ hostId: hana.id, customerId: bob.id, cancelled: true })).id, raterId: bob.id, stars: 5, now }), "cannot be rated"));
    }

    // ----------------------------------------------------------------------
    console.log("\n3. When a rating counts, and what an average shows");
    {
      // Averages are looked at "next week", when today's calls have had their 7 days.
      const nextWeek = new Date(now.getTime() + 7 * DAY + MINUTE);
      const kai = await host("kai", "Kai Average", `rt${RUN}kai`);
      const fans = await Promise.all(["f1", "f2", "f3", "f4", "f5", "f6"].map(person));
      check("a host nobody has rated is New", (await hostAverage(kai.id, nextWeek)) === "New");
      // Five calls, one after the other.
      const first: Array<Awaited<ReturnType<typeof call>>> = [];
      for (let i = 0; i < 5; i++) first.push(await call({ hostId: kai.id, customerId: fans[i].id, endedMinutesAgo: 30 - i }));
      for (let i = 0; i < 5; i++) {
        await R.rateCall({ callId: first[i].id, raterId: fans[i].id, stars: 5, now });
        await R.rateCall({ callId: first[i].id, raterId: kai.id, stars: 4, now });
      }
      check("both people have rated all five calls, but nothing counts before the 7 days are over", (await hostAverage(kai.id)) === "New" && (await hostAverage(kai.id, new Date(first[0].endsAt.getTime() + 7 * DAY - 1000))) === "New");
      check("when the first four calls' 7 days are over: still New (it takes 5 people)", (await hostAverage(kai.id, new Date(first[3].endsAt.getTime() + 7 * DAY))) === "New");
      check("when the fifth's are over, the average appears", (await hostAverage(kai.id, new Date(first[4].endsAt.getTime() + 7 * DAY))) === "5.0 from 5 ratings");
      const unanswered = await call({ hostId: kai.id, customerId: fans[5].id, endedMinutesAgo: 20 });
      await R.rateCall({ callId: unanswered.id, raterId: fans[5].id, stars: 1, now });
      check("a sixth rating, of 1 star, changes nothing that is shown: one rating can never be read off", (await hostAverage(kai.id, nextWeek)) === "5.0 from 5 ratings");
      check("and it makes no difference that the host never rated that call back", (await R.myRating(unanswered.id, kai.id)) === null);
      for (const fan of [fans[0], fans[1]]) {
        const c = await call({ hostId: kai.id, customerId: fan.id, endedMinutesAgo: 15 });
        await R.rateCall({ callId: c.id, raterId: fan.id, stars: 1, now });
      }
      check("two of the first five rate a later call 1 star: nothing moves, each person counts once", (await hostAverage(kai.id, nextWeek)) === "5.0 from 5 ratings", await hostAverage(kai.id, nextWeek));
      for (const fan of await Promise.all(["f7", "f8"].map(person))) {
        const c = await call({ hostId: kai.id, customerId: fan.id, endedMinutesAgo: 9 });
        await R.rateCall({ callId: c.id, raterId: fan.id, stars: 1, now });
      }
      check("with eight people the shown average moves, three people at a time", (await hostAverage(kai.id, nextWeek)) === "3.5 from 8 ratings", await hostAverage(kai.id, nextWeek));

      check("each customer has been rated by one host: New to other hosts", (await customerAverage(fans[2].id, nextWeek)) === "New");
      const regular = await person("regular");
      const fiveHosts = [kai, hana, await host("lee", "Lee Third", `rt${RUN}lee`), await host("moe", "Moe Fourth", `rt${RUN}moe`), await host("ned", "Ned Fifth", `rt${RUN}ned`)];
      for (const [i, h] of fiveHosts.entries()) {
        const c = await call({ hostId: h.id, customerId: regular.id, endedMinutesAgo: 5 });
        await R.rateCall({ callId: c.id, raterId: h.id, stars: 4, now });
        await R.rateCall({ callId: c.id, raterId: regular.id, stars: 5, now });
        if (i === 3) check("a customer rated by four hosts is still New", (await customerAverage(regular.id, nextWeek)) === "New");
      }
      check("a customer rated by five hosts has a customer average, separate from any host average", (await customerAverage(regular.id, nextWeek)) === "4.0 from 5 ratings" && (await hostAverage(regular.id, nextWeek)) === "New");

      const one = await host("solo", "Solo Friend", `rt${RUN}solo`);
      const friend = await person("friend");
      for (let i = 0; i < 6; i++) {
        const c = await call({ hostId: one.id, customerId: friend.id, endedMinutesAgo: 10 + i * 40 });
        await R.rateCall({ callId: c.id, raterId: friend.id, stars: 5, now });
      }
      check("six 5-star ratings from one friend do not make an average: it takes 5 different people", (await hostAverage(one.id, nextWeek)) === "New");

      const zed = await host("zed", "Zed Closed", `rt${RUN}zed`);
      for (const fan of fans.slice(0, 5)) {
        const c = await call({ hostId: zed.id, customerId: fan.id, endedMinutesAgo: 12 });
        await R.rateCall({ callId: c.id, raterId: fan.id, stars: 5, now });
      }
      check("five people's ratings make an average", (await hostAverage(zed.id, nextWeek)) === "5.0 from 5 ratings");
      await db.update(schema.user).set({ closedAt: now }).where(eq(schema.user.id, fans[2].id));
      check("ratings given by an account the founder closed stop counting", (await hostAverage(zed.id, nextWeek)) === "New", await hostAverage(zed.id, nextWeek));
      await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, fans[2].id));
      check("and count again if the account is reopened", (await hostAverage(zed.id, nextWeek)) === "5.0 from 5 ratings");
      const sixth = await call({ hostId: zed.id, customerId: fans[5].id, endedMinutesAgo: 11 });
      await R.rateCall({ callId: sixth.id, raterId: fans[5].id, stars: 1, now });
      await db.update(schema.user).set({ closedAt: now }).where(eq(schema.user.id, fans[0].id));
      check("closing one of the five does not pull a sixth person's rating into view", (await hostAverage(zed.id, nextWeek)) === "New", await hostAverage(zed.id, nextWeek));
      await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, fans[0].id));

      // Nine people's ratings of Kai now count (five of 5 stars, three of 1 star, and the regular's 5, whose call ended last): eight are shown.
      const many = await R.averagesFor([kai.id, one.id, hana.id], "host", nextWeek);
      check("several people's averages come from one question to the database, each right", averageText(SMALL_WORDS, many.get(kai.id) ?? null, "en") === "3.5 from 8 ratings" && many.get(one.id) === null && many.get(hana.id) === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Search");
    {
      const tag = `zq${RUN}`;
      const mia = await host("mia", `Mia ${tag} Stone`, `${tag}_mia`);
      await social(mia.id, "instagram", `${tag}.mia_gram`, true);
      await social(mia.id, "tiktok", `${tag}secret`, false);
      const noa = await host("noa", `Noa ${tag}`, `${tag}noa`);
      const hidden = await host("hid", `Hidden ${tag}`, `${tag}hid`, { hidden: true });
      const pending = await host("pen", `Pending ${tag}`, `${tag}pen`, { status: "pending" });
      const paused = await host("pau", `Paused ${tag}`, `${tag}pau`);
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, paused.id));
      const closed = await host("clo", `Closed ${tag}`, `${tag}clo`);
      await db.update(schema.user).set({ closedAt: now }).where(eq(schema.user.id, closed.id));
      const seeker = await person("seeker");
      const find = async (typed: string, viewer: string | null = null) => (await searchHosts(typed, viewer, now)).map((r) => r.handle);

      const all = await find(tag);
      check("finds visible hosts by a word in their name", all.includes(mia.handle) && all.includes(noa.handle));
      check("never a hidden, unapproved, paused or closed host", ![hidden, pending, paused, closed].some((h) => all.includes(h.handle)), all.join(" "));
      check("by handle, with capitals and a leading @", (await find(`@${mia.handle.toUpperCase()}`))[0] === mia.handle);
      check("by handle without its underscore, or with a space instead", (await find(`${tag}mia`))[0] === mia.handle && (await find(`${tag} mia`)).includes(mia.handle));
      check("by a confirmed social media name, exactly or loosely", (await find(`${tag}.mia_gram`))[0] === mia.handle && (await find(`${tag}.miagram`)).includes(mia.handle));
      check("an unconfirmed social media name finds nobody", (await find(`${tag}secret`)).length === 0);
      const result = (await searchHosts(mia.handle, null, now))[0];
      check("a result carries the name, price, rating and confirmed social names, and nothing private", result.displayName === mia.displayName && result.pricePer15Cents === 2000 && result.rating === null && result.socials.length === 1 && result.socials[0].name === `${tag}.mia_gram` && !("userId" in result) && !("email" in result));
      check("an exact handle comes before names that merely contain the words", (await find(noa.handle))[0] === noa.handle);
      check("too short finds nothing", (await find("z")).length === 0 && (await find(" @ ")).length === 0);
      check("% and _ are plain text, not \"anything\"", (await find("%%")).length === 0 && (await find("__")).length === 0 && (await find(`${tag}%`)).length === 0);
      check("a backslash or a quote in the search does no harm", (await find(`${tag}\\`)).length === 0 && (await find(`${tag}' or 1=1 --`)).length === 0);

      await db.insert(schema.blocks).values({ blockerId: noa.id, blockedId: seeker.id });
      check("someone a host has blocked does not find that host", !(await find(tag, seeker.id)).includes(noa.handle) && (await find(tag, seeker.id)).includes(mia.handle));
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, noa.id));
      await db.insert(schema.blocks).values({ blockerId: seeker.id, blockedId: noa.id });
      check("nor a host they have blocked themselves", !(await find(tag, seeker.id)).includes(noa.handle));
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, seeker.id));

      for (let i = 0; i < 22; i++) await host(`bulk${i}`, `Bulk ${tag} ${String(i).padStart(2, "0")}`, `${tag}bulk${i}`);
      const capped = await find(tag);
      check("at most 20 results, and an exact match is never pushed out by looser ones", capped.length === 20 && (await find(`${tag}bulk21`))[0] === `${tag}bulk21`, String(capped.length));
      // Twenty hosts whose display name is exactly what is typed, and one whose handle is.
      for (let i = 0; i < 20; i++) await host(`same${i}`, `dup${tag}`, `${tag}same${i}`);
      await host("exact", "Zzz Last", `dup${tag}`);
      const crowded = await find(`dup${tag}`);
      check("an exact handle comes first even when 20 display names match exactly too", crowded.length === 20 && crowded[0] === `dup${tag}`, crowded[0]);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. People you have talked to, and a host's private notes");
    {
      const hostA = await host("hosta", "Host Alpha", `rt${RUN}alpha`);
      const hostB = await host("hostb", "Host Beta", `rt${RUN}beta`, { hidden: true });
      const cust = await person("cust");
      const other = await person("other");
      const never = await person("never");
      await call({ hostId: hostA.id, customerId: cust.id, endedMinutesAgo: 200 });
      await call({ hostId: hostA.id, customerId: cust.id, endedMinutesAgo: 20 });
      await call({ hostId: hostB.id, customerId: cust.id, endedMinutesAgo: 100 });
      await call({ hostId: hostA.id, customerId: other.id, cancelled: true });
      await call({ hostId: hostA.id, customerId: never.id, customer: null });
      await call({ hostId: hostA.id, customerId: never.id, source: "admin" });

      const mine = await P.contactsOf(cust.id, now);
      check("a customer sees the hosts they talked to, most recent first, with how many calls", mine.length === 2 && mine[0].name === "Host Alpha" && mine[0].calls === 2 && mine[1].calls === 1, mine.map((c) => `${c.name}:${c.calls}`).join(" "));
      check("a public host is linked; a hidden host's page is not revealed, and they are still shown by their host name, never their account name", mine[0].hostHandle === hostA.handle && mine[1].hostHandle === null && mine[1].name === "Host Beta");
      // A customer who happens to be a public host too: their host never learns that from the contacts page.
      const dual = await host("dual", "Dual Persona", `rt${RUN}dual`);
      await call({ hostId: hostB.id, customerId: dual.id, endedMinutesAgo: 50 });
      const ofBeta = (await P.contactsOf(hostB.id, now)).find((c) => c.userId === dual.id);
      const ofDual = await P.contactsOf(dual.id, now);
      check("a customer who is a host too is shown to their host by their own name, with no link to their page", ofBeta?.name === "Check dual" && ofBeta.hostHandle === null && ofBeta.wasMyCustomer);
      check("and sees that host by their host name", ofDual.length === 1 && ofDual[0].name === "Host Beta" && ofDual[0].hostHandle === null);
      check("a customer cannot keep notes about hosts", mine.every((c) => !c.wasMyCustomer && c.note === null));
      const theirs = await P.contactsOf(hostA.id, now);
      check("a host sees only customers from calls that happened: not a cancelled call, one nobody joined, or a test call", theirs.length === 1 && theirs[0].userId === cust.id && theirs[0].wasMyCustomer, theirs.map((c) => c.name).join(" "));
      check("nothing about a contact gives away their email", !JSON.stringify(theirs).includes("@example.test"));
      // Their past calls (plans/139, rule 4): the calls that were counted, and no others.
      check(
        "each person comes with their past calls: as many as were counted, the newest first, each with its length",
        mine[0].pastCalls.length === 2 && mine[1].pastCalls.length === 1 && theirs[0].pastCalls.length === theirs[0].calls && mine[0].pastCalls[0].startsAt.getTime() === mine[0].lastCallAt.getTime() && mine[0].pastCalls[0].startsAt > mine[0].pastCalls[1].startsAt && [...mine, ...theirs].every((c) => c.pastCalls.every((one) => one.minutes > 0)),
        JSON.stringify(mine.map((c) => c.pastCalls)),
      );

      const noteRefused = async (work: Promise<unknown>) => (await work.then(() => null).catch((e) => e)) instanceof NoteError;
      // Every save says what the page was showing (`shown`; null: no note). It goes through only if that is still what is stored.
      const changedElsewhere = async (work: Promise<unknown>) => (await work.then(() => null).catch((e) => e)) instanceof P.NoteChangedError;
      const textOf = async (hostId: string, customerId: string) => (await P.hostNoteAbout(hostId, customerId)).text;
      const stored = await P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: "  Likes to talk about sailing.\r\nSecond line.\u0000  ", shown: null, now });
      const note = await P.hostNoteAbout(hostA.id, cust.id);
      check("a host can keep a note about their customer, saved as plain text, and the save answers with what was stored", note.allowed && note.text === "Likes to talk about sailing.\nSecond line." && stored === note.text);
      check("it shows on the host's contacts", (await P.contactsOf(hostA.id, now))[0].note === note.text);
      check("the customer cannot read it, nor another host, and the customer has none about the host", (await P.contactsOf(cust.id, now)).every((c) => c.note === null) && (await P.hostNoteAbout(hostB.id, cust.id)).text === null && !(await P.hostNoteAbout(cust.id, hostA.id)).allowed);
      check("a customer cannot write a note about their host", await noteRefused(P.saveHostNote({ hostId: cust.id, customerId: hostA.id, text: "x", shown: null, now })));
      const testOnly = await person("testonly");
      await call({ hostId: hostA.id, customerId: testOnly.id, source: "admin" });
      check("nor can a host about someone who never asked them for a call, or whose only call with them was a test call", (await noteRefused(P.saveHostNote({ hostId: hostB.id, customerId: other.id, text: "x", shown: null, now }))) && (await noteRefused(P.saveHostNote({ hostId: hostA.id, customerId: testOnly.id, text: "x", shown: null, now }))));
      check("but a host can about someone who asked and then never joined", (await noteRefused(P.saveHostNote({ hostId: hostA.id, customerId: never.id, text: "x", shown: null, now }))) === false);
      // Exactly 5,000 characters, with line breaks and an emoji (which counts as two), sent the way a browser sends a form: with CRLF.
      const full = `${"a".repeat(2498)}\n😀\n${"b".repeat(2498)}`;
      const asSent = (text: string) => text.replace(/\n/g, "\r\n");
      check("a note of exactly 5,000 characters is saved, line breaks and emoji and all", full.length === 5000 && (await P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: asSent(full), shown: note.text, now })) === full);
      check("one of 5,001 is refused, not as a change made elsewhere, and the old text is still there", (await noteRefused(P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: `${full}c`, shown: full, now }))) && !(await changedElsewhere(P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: `${full}c`, shown: full, now }))) && (await textOf(hostA.id, cust.id)) === full);
      await P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: "Changed.", shown: asSent(full), now });
      check("a note can be changed, also when the page sends what it showed with a browser's line breaks; there is one per customer", (await textOf(hostA.id, cust.id)) === "Changed." && (await db.select().from(schema.hostNotes).where(eq(schema.hostNotes.hostId, hostA.id))).length === 2);

      // The same notepad open in several places (plans/32, decision 9).
      check("a save from a page that still shows the old note is refused, and the newer text is still there", (await changedElsewhere(P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: "From an old page.", shown: full, now }))) && (await textOf(hostA.id, cust.id)) === "Changed.");
      check("so is clearing from such a page", (await changedElsewhere(P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: "", shown: full, now }))) && (await textOf(hostA.id, cust.id)) === "Changed.");
      check("and an empty save from a page that showed no note never deletes one that exists now", (await changedElsewhere(P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: "", shown: null, now }))) && (await textOf(hostA.id, cust.id)) === "Changed.");
      const twice = await P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: "Changed twice.", shown: "Changed.", now });
      check("a box's own next save goes through with what its last save answered", twice === "Changed twice." && (await P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: "Changed.", shown: twice, now })) === "Changed.");
      check("saving a note that was not changed goes through", (await P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: "Changed.", shown: "Changed.", now })) === "Changed.");

      const first = await person("first");
      await call({ hostId: hostA.id, customerId: first.id, endedMinutesAgo: 30 });
      const save = (text: string, shown: string | null) => P.saveHostNote({ hostId: hostA.id, customerId: first.id, text, shown, now });
      const oneWon = (results: PromiseSettledResult<unknown>[]) => results.filter((r) => r.status === "fulfilled").length === 1 && results.filter((r) => r.status === "rejected" && r.reason instanceof P.NoteChangedError).length === 1;
      check("an empty save where there is no note does nothing", (await save("  ", null)) === null && (await textOf(hostA.id, first.id)) === null);
      const firsts = await Promise.allSettled([save("First, from the laptop.", null), save("First, from the phone.", null)]);
      const afterFirsts = await textOf(hostA.id, first.id);
      check("of two first notes written at the same moment, one is saved and the other refused", oneWon(firsts) && (afterFirsts === "First, from the laptop." || afterFirsts === "First, from the phone."), afterFirsts ?? "none");
      const changes = await Promise.allSettled([save("Second, from the laptop.", afterFirsts), save("Second, from the phone.", afterFirsts)]);
      const afterChanges = await textOf(hostA.id, first.id);
      check("of two changes at the same moment from the same note, one is saved and the other refused", oneWon(changes) && (afterChanges === "Second, from the laptop." || afterChanges === "Second, from the phone."), afterChanges ?? "none");
      const mixed = await Promise.allSettled([save("Third.", afterChanges), save("", afterChanges)]);
      const afterMixed = await textOf(hostA.id, first.id);
      check("of a change and a clearing at the same moment, one goes through and the other is refused", oneWon(mixed) && (afterMixed === "Third." || afterMixed === null), afterMixed ?? "none");
      if (afterMixed !== null) await save("", afterMixed);
      check("clearing a note that is already gone is refused like any other change made elsewhere", (await changedElsewhere(save("", "Third."))) && (await textOf(hostA.id, first.id)) === null);
      check("and a change from a page that still shows a note that is gone never writes it back", (await changedElsewhere(save("Back again.", "Third."))) && (await textOf(hostA.id, first.id)) === null);
      await save("About the first.", null);

      // The notes for a list of customers (waiting requests, instant requests): every rule again, for each of them.
      const several = [cust.id, never.id, other.id, first.id, cust.id];
      const forList = async (hostId: string) => [...(await P.hostNotesAbout(hostId, several)).entries()].map(([id, text]) => `${id === cust.id ? "cust" : id === never.id ? "never" : id === first.id ? "first" : "?"}:${text}`).sort().join(" | ");
      check("for a list of customers a host gets their own notes, only for those there is one about", (await forList(hostA.id)) === "cust:Changed. | first:About the first. | never:x", await forList(hostA.id));
      check("another host gets none of them, nor does a customer asking about their host", (await forList(hostB.id)) === "" && (await P.hostNotesAbout(cust.id, [hostA.id])).size === 0 && (await P.hostNotesAbout(hostA.id, [])).size === 0);
      await db.insert(schema.blocks).values({ blockerId: hostA.id, blockedId: first.id });
      check("a customer the host has blocked is left out of the list's notes", (await forList(hostA.id)) === "cust:Changed. | never:x", await forList(hostA.id));
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, hostA.id));

      await db.insert(schema.blocks).values({ blockerId: cust.id, blockedId: hostA.id });
      check("after a block either way, the contact disappears on both sides", !(await P.contactsOf(hostA.id, now)).some((c) => c.userId === cust.id) &&!(await P.contactsOf(cust.id, now)).some((c) => c.name === "Host Alpha"));
      check("and the note is kept but can be neither read nor changed", !(await P.hostNoteAbout(hostA.id, cust.id)).allowed && (await noteRefused(P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: "y", shown: "Changed.", now }))) && (await db.select().from(schema.hostNotes).where(eq(schema.hostNotes.customerId, cust.id))).length === 1);
      check("nor is it among the notes for a list, though the others still are", (await forList(hostA.id)) === "first:About the first. | never:x", await forList(hostA.id));
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, cust.id));
      check("unblocked, it is back as it was", (await P.hostNoteAbout(hostA.id, cust.id)).text === "Changed.");
      await db.update(schema.user).set({ closedAt: now }).where(eq(schema.user.id, cust.id));
      check("a closed account is not listed, and its note cannot be read", !(await P.contactsOf(hostA.id, now)).some((c) => c.userId === cust.id) &&!(await P.hostNoteAbout(hostA.id, cust.id)).allowed);
      check("nor is it among the notes for a list, and it cannot be saved", (await forList(hostA.id)) === "first:About the first. | never:x" && (await noteRefused(P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: "z", shown: "Changed.", now }))), await forList(hostA.id));
      await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, cust.id));
      await P.saveHostNote({ hostId: hostA.id, customerId: cust.id, text: "   ", shown: "Changed.", now });
      check("saving an empty note removes it", (await P.hostNoteAbout(hostA.id, cust.id)).text === null && (await db.select().from(schema.hostNotes).where(eq(schema.hostNotes.customerId, cust.id))).length === 0);
    }
  } finally {
    const ids = made.length ? made : ["-"];
    const callIds = calls.length ? calls : [randomUUID()];
    await db.delete(schema.ratings).where(inArray(schema.ratings.callId, callIds));
    await db.delete(schema.hostNotes).where(or(inArray(schema.hostNotes.hostId, ids), inArray(schema.hostNotes.customerId, ids)));
    await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
    await db.delete(schema.bookings).where(inArray(schema.bookings.callId, callIds));
    await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await removeTestsOf(ids);
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
