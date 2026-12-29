/**
 * Testing tool: checks "Hosts to explore", the short list of hosts a visitor sees before typing anything
 * (plans/75-easier-to-use.md, part 7), against the app running on this computer and its database:
 *
 *   - a host whose page is hidden, unlisted, waiting, declined or suspended, or whose account is paused or closed, or who has
 *     no weekly hours, or only hours for members, is never in it (a host who charges fits before her payouts are set up: plans/176, part 2);
 *   - a host who is paused drops out of it at once, on the front page too;
 *   - a host who is available now stands before one who is not; with the apps' switch off nobody is marked, and
 *     neither on the website while the founder has stopped new requests (that switch is put back at once);
 *   - never more than six, and the same order when asked twice;
 *   - a signed-in person is not shown their own page, or a host with a block in either direction;
 *   - the front page draws exactly the hosts the reader gives, as short cards under the search box;
 *   - with no host that fits, the front page has no heading and no empty box. (Only where the database has no
 *     other host that fits: this tool never touches a host it did not make, so elsewhere it says "not checked".)
 *
 * It writes its hosts straight to the database and removes what it made. The database may hold other hosts: who
 * fits is asked of the reader's own first step (`hostsWhoFit`), which is not cut to six.
 *
 * Usage: npx tsx scripts/look-around-check.ts            (the app on http://localhost:3000)
 *        npx tsx scripts/look-around-check.ts --app=http://localhost:3210
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

/** The front page as someone who is not signed in gets it. */
async function frontPage() {
  const reply = await fetch(`${BASE}/`, { redirect: "manual" });
  const html = await reply.text();
  const from = html.indexOf("data-hosts-to-explore");
  // The list ends where its section ends.
  const list = from === -1 ? "" : html.slice(from, html.indexOf("</section>", from));
  return { status: reply.status, html, list, handles: [...list.matchAll(/data-explore-host="([^"]+)"/g)].map((found) => found[1]) };
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { hostsToExplore, hostsWhoFit } = await import("../src/lib/profiles/search");
  const { dailyDraw, drawDay, SEARCH } = await import("../src/lib/profiles/search-rules");
  // The heading's English, from the words of the search (plans/171, part 2, piece 2b).
  const EXPLORE_TITLE = (await import("../src/lib/home/search-words")).SEARCH_WORDS.exploreTitle;
  const { stripeConfigured } = await import("../src/lib/payments/stripe");
  if ((await fetch(`${BASE}/login`).then((reply) => reply.status).catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const now = new Date();
  const made: string[] = [];

  /** A person, written straight to the database. */
  const person = async (name: string, more: { paused?: boolean; closed?: boolean } = {}) => {
    const id = `la-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `${name} Person`, email: `lookaround-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York", pausedAt: more.paused ? now : null, closedAt: more.closed ? now : null });
    made.push(id);
    return id;
  };
  /** A host. Left to itself: an approved page open to everyone, free calls, hours on every day that are open to everyone. */
  const host = async (name: string, opts: { status?: string; hidden?: boolean; unlisted?: boolean; paused?: boolean; closed?: boolean; price?: number; payouts?: boolean; hours?: "everyone" | "members" | "none" } = {}) => {
    const id = await person(name, opts);
    const handle = `la${RUN}${name.toLowerCase()}`;
    await db.insert(schema.hostProfiles).values({ userId: id, handle, handleKey: handle, displayName: `${name} Look ${RUN}`, about: `About ${name}, which a short card leaves out.`, languages: ["en"], pricePer15Cents: opts.price ?? 0, status: opts.status ?? "approved", hidden: opts.hidden ?? false, unlisted: opts.unlisted ?? false, usConfirmedAt: now });
    await db.insert(schema.hostSettings).values({ userId: id, payoutsReady: opts.payouts ?? false }).onConflictDoNothing();
    if (opts.hours !== "none") {
      await db.insert(schema.hostCalendars).values({ userId: id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
      await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: id, weekday, startMinute: 0, endMinute: 1440, membersOnly: opts.hours === "members" })));
    }
    return { id, handle };
  };
  /** Switches "Available now" on for a host, as her own screen does, said again this very moment. */
  const goOnline = async (hostId: string) => {
    const at = new Date();
    await db.update(schema.hostCalendars).set({ availableUntil: new Date(at.getTime() + 60 * MINUTE), availableSeenAt: at }).where(eq(schema.hostCalendars.userId, hostId));
  };

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. With no host that fits");
    const others = await hostsWhoFit(null);
    if (others.length === 0) {
      const empty = await frontPage();
      check("the front page has no heading and no empty box", empty.status === 200 && !empty.html.includes(EXPLORE_TITLE) && !empty.html.includes("data-hosts-to-explore") && empty.html.includes('name="q"'));
    } else {
      console.log(` note  not checked here: this database already holds ${others.length} hosts that fit, and this tool only touches hosts it made.`);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Who can be in the list");
    const good = await host("Good");
    const paidReady = await host("PaidReady", { price: 2000, payouts: true });
    const never = {
      "a hidden page": await host("Hidden", { hidden: true }),
      // Her page opens with its address and is in no list (plans/188-unlisted-page.md).
      "an unlisted page": await host("Unlisted", { unlisted: true }),
      "a page waiting for approval": await host("Pending", { status: "pending" }),
      "a declined page": await host("Declined", { status: "declined" }),
      "a suspended page": await host("Suspended", { status: "suspended" }),
      "a paused account": await host("Paused", { paused: true }),
      "a closed account": await host("Closed", { closed: true }),
      "no weekly hours": await host("NoHours", { hours: "none" }),
      "only hours for members": await host("MembersOnly", { hours: "members" }),
    };
    // People can ask her before her payouts are set up (plans/176-two-steps-to-start.md, part 2): she fits.
    const paidNotReady = await host("PaidNotReady", { price: 2000, payouts: false });
    // Eight more good hosts, so there are more than six whatever else the database holds.
    const more = [];
    for (let i = 1; i <= 8; i++) more.push(await host(`More${i}`));
    const fit = new Set(await hostsWhoFit(null));
    check("a host with an open page and weekly hours for everyone fits", fit.has(good.id) && more.every((one) => fit.has(one.id)));
    check(stripeConfigured() ? "a host who charges and has getting paid set up fits" : "with no Stripe key set, a host who charges does not fit (her page says she takes no calls)", fit.has(paidReady.id) === stripeConfigured());
    check(stripeConfigured() ? "and so does one who charges and has not set up getting paid yet: people can ask her before that" : "nor one who has not set up getting paid", fit.has(paidNotReady.id) === stripeConfigured());
    for (const [why, one] of Object.entries(never)) check(`never in it: ${why}`, !fit.has(one.id));

    // ----------------------------------------------------------------------
    console.log("\n3. Six at most, in a steady order, and the front page draws them");
    const first = await hostsToExplore(null, new Date());
    const again = await hostsToExplore(null, new Date());
    const handlesOf = (list: { handle: string }[]) => list.map((one) => one.handle).join(",");
    const fitHandles = new Set((await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, [...fit]))).map((row) => row.handle));
    check("never more than six, though more than six fit", fit.size > SEARCH.explore && first.length === SEARCH.explore, `${first.length} of ${fit.size}`);
    check("asked twice, the same hosts in the same order", handlesOf(first) === handlesOf(again), `${handlesOf(first)} / ${handlesOf(again)}`);
    check("everyone in it is a host who fits", first.every((one) => fitHandles.has(one.handle)));
    const page = await frontPage();
    const afterPage = await hostsToExplore(null, new Date());
    check(`the front page has the heading "${EXPLORE_TITLE}" once, under the search box`, page.status === 200 && page.html.split(`>${EXPLORE_TITLE}<`).length === 2 && page.html.indexOf('name="q"') !== -1 && page.html.indexOf('name="q"') < page.html.indexOf("data-hosts-to-explore"));
    check("it draws exactly the hosts the reader gives, in their order", page.handles.join(",") === handlesOf(afterPage) && page.handles.length === SEARCH.explore, `${page.handles.join(",")} / ${handlesOf(afterPage)}`);
    check("each card leads to its host's page", page.handles.every((handle) => page.list.includes(`href="/@${handle}"`)));
    check("the cards are short: no languages, no social accounts line, no about text", !page.list.includes("Languages:") && !page.list.includes("data-socials") && !page.list.includes("which a short card leaves out"), page.list.includes("Languages:") ? "languages" : "");

    // ----------------------------------------------------------------------
    console.log("\n4. Available now comes first");
    // The host of this run who stands last in today's draw: without "Available now" she would not be among the six.
    const drawn = dailyDraw([...fit], drawDay(new Date()));
    const mine = [good, ...more];
    const last = mine.reduce((a, b) => (drawn.indexOf(a.id) > drawn.indexOf(b.id) ? a : b));
    check("(the host tried here stands behind the first six of today's draw)", drawn.indexOf(last.id) >= SEARCH.explore, `place ${drawn.indexOf(last.id) + 1} of ${drawn.length}`);
    await goOnline(last.id);
    const withNow = await hostsToExplore(null, new Date());
    const marks = withNow.map((one) => one.availableNow);
    check("a host who switches \"Available now\" on is in the list, marked as available", withNow.find((one) => one.handle === last.handle)?.availableNow === true, handlesOf(withNow));
    check("everyone available now stands before everyone who is not, and still no more than six", withNow.length <= SEARCH.explore && marks.every((mark, at) => at === 0 || !mark || marks[at - 1]), marks.join(","));
    await goOnline(last.id);
    const nowPage = await frontPage();
    const cardOf = (html: string, handle: string) => html.slice(html.indexOf(`data-explore-host="${handle}"`)).split("</li>")[0];
    check('on the front page her card says "Available now", and a card of someone who is not does not', nowPage.handles.includes(last.handle) && cardOf(nowPage.list, last.handle).includes("Available now") && nowPage.handles.filter((handle) => handle !== last.handle && !cardOf(nowPage.list, handle).includes("Available now")).length > 0, nowPage.handles.join(","));
    await goOnline(last.id);
    const switchedOff = await hostsToExplore(null, new Date(), { availableNow: false });
    // The draw alone: the first six of today's draw as this tool worked it out itself. (Not an earlier list: another host may have gone online or offline since.)
    const drawnNow = dailyDraw(await hostsWhoFit(null), drawDay(new Date())).slice(0, SEARCH.explore);
    const handleOf = new Map((await db.select({ id: schema.hostProfiles.userId, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, drawnNow))).map((row) => [row.id, row.handle]));
    check("with the apps' switch for \"Available now\" off, nobody is marked and the order is the draw alone", switchedOff.every((one) => !one.availableNow) && handlesOf(switchedOff) === drawnNow.map((id) => handleOf.get(id)).join(","), handlesOf(switchedOff));
    // The founder's switch "no new requests": the website then puts nobody forward as available. Put back at once.
    const { setSwitches, switches } = await import("../src/lib/safety/switches");
    const before = (await switches()).requestsOff;
    try {
      await setSwitches({ requestsOff: true });
      await goOnline(last.id);
      const stopped = await frontPage();
      check('while the founder has stopped new requests, the front page still has the list, and no card says "Available now"', stopped.handles.length === SEARCH.explore && !stopped.list.includes("Available now"), stopped.handles.join(","));
    } finally {
      await setSwitches({ requestsOff: before });
    }

    // ----------------------------------------------------------------------
    console.log("\n5. A host who is paused drops out at once");
    await goOnline(last.id);
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, last.id));
    const paused = await hostsToExplore(null, new Date());
    const pausedPage = await frontPage();
    check("she is gone from the list the moment her account is paused, available now or not", !paused.some((one) => one.handle === last.handle) && !(await hostsWhoFit(null)).includes(last.id));
    check("and from the front page", pausedPage.status === 200 && !pausedPage.html.includes(last.handle));
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, last.id));
    await goOnline(last.id);
    check("with the pause lifted she is back", (await hostsToExplore(null, new Date())).some((one) => one.handle === last.handle));

    // ----------------------------------------------------------------------
    console.log("\n6. A signed-in person: not their own page, and nobody blocked either way");
    // Vera is a host who fits herself. She has blocked one host, and another host has blocked her.
    const vera = await host("Vera");
    const sheBlocked = await host("SheBlocked");
    const blockedHer = await host("BlockedHer");
    await db.insert(schema.blocks).values([
      { blockerId: vera.id, blockedId: sheBlocked.id },
      { blockerId: blockedHer.id, blockedId: vera.id },
    ]);
    for (const one of [vera, sheBlocked, blockedHer]) await goOnline(one.id);
    const forAll = new Set(await hostsWhoFit(null));
    const forVera = new Set(await hostsWhoFit(vera.id));
    check("someone not signed in can be shown all three", [vera, sheBlocked, blockedHer].every((one) => forAll.has(one.id)));
    check("Vera is not shown her own page", !forVera.has(vera.id));
    check("nor the host she blocked, nor the host who blocked her", !forVera.has(sheBlocked.id) && !forVera.has(blockedHer.id));
    check("everyone else who fits is still there for her", [...forAll].filter((id) => !forVera.has(id)).sort().join(",") === [vera.id, sheBlocked.id, blockedHer.id].sort().join(","));
    // All three are available now, so for a visitor they stand in the list itself; for Vera none of them does.
    for (const one of [vera, sheBlocked, blockedHer]) await goOnline(one.id);
    const visitorList = handlesOf(await hostsToExplore(null, new Date()));
    const veraList = handlesOf(await hostsToExplore(vera.id, new Date()));
    check("the list itself shows the three to a visitor, and none of them to Vera", [vera, sheBlocked, blockedHer].every((one) => visitorList.includes(one.handle) && !veraList.includes(one.handle)), `${visitorList} / ${veraList}`);
  } finally {
    const ids = made.length ? made : ["-"];
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
