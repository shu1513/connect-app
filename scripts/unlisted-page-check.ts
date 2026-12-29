/**
 * Testing tool: checks the third way a host's page can stand, "Unlisted" (plans/188-unlisted-page.md), against the
 * app running on this computer and its database. Two hosts are made, alike in everything but that one is public and
 * the other unlisted:
 *
 *   - her own choice writes the two fields together, and the old switch of an installed app still means "hidden"
 *     and "public";
 *   - the unlisted page opens for a visitor who is not signed in, with its card for a chat app, and tells a search
 *     engine not to list it; the public one carries the facts for machines and no such note;
 *   - the search does not find her, not by her name and not by her whole address; "Hosts to explore" and the list for
 *     search engines (/sitemap.xml) leave her out; her public twin is in all of them;
 *   - anyone can follow her, and she is then among the hosts they follow;
 *   - where she follows another host, that host's list of followers gives no link to her page;
 *   - hidden, her address is "not found" again.
 *
 * It writes its people straight to the database and removes what it made.
 *
 * Usage: npx tsx --conditions=react-server scripts/unlisted-page-check.ts            (the app on http://localhost:3000)
 *        npx tsx --conditions=react-server scripts/unlisted-page-check.ts --app=http://localhost:3210
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

/** A host's page as someone who is not signed in gets it. */
async function pageOf(handle: string) {
  const reply = await fetch(`${BASE}/@${handle}`, { redirect: "manual" });
  const html = await reply.text();
  return { status: reply.status, noList: /<meta name="robots" content="noindex, nofollow"/.test(html), facts: html.includes("data-found-facts"), card: html.includes('property="og:title"') };
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const P = await import("../src/lib/profiles/profiles");
  const { searchHosts, hostsWhoFit, findableHandles } = await import("../src/lib/profiles/search");
  const F = await import("../src/lib/follows/follows");
  const { followersOf } = await import("../src/lib/follows/followers");
  const { stripeConfigured } = await import("../src/lib/payments/stripe");
  if ((await fetch(`${BASE}/login`).then((reply) => reply.status).catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const now = new Date();
  const made: string[] = [];

  const person = async (name: string) => {
    const id = `ul-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `${name} Person`, email: `unlisted-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return id;
  };
  /** An approved host with a price, payouts ready, and hours on every day that are open to everyone. */
  const host = async (name: string) => {
    const id = await person(name);
    const handle = `ul${RUN}${name.toLowerCase()}`;
    await db.insert(schema.hostProfiles).values({ userId: id, handle, handleKey: handle, displayName: `${name} Unlisted ${RUN}`, about: `About ${name}.`, languages: ["en"], pricePer15Cents: 2000, status: "approved", decidedAt: now, usConfirmedAt: now });
    await db.insert(schema.hostSettings).values({ userId: id, payoutsReady: true }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: id, weekday, startMinute: 0, endMinute: 1440, membersOnly: false })));
    return { id, handle, name: `${name} Unlisted ${RUN}` };
  };
  const fieldsOf = async (id: string) => (await db.select({ hidden: schema.hostProfiles.hidden, unlisted: schema.hostProfiles.unlisted }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, id)))[0];
  const stands = async (id: string) => {
    const fields = await fieldsOf(id);
    return `${P.pageVisibilityOf(fields)} ${fields.hidden}/${fields.unlisted}`;
  };

  try {
    const open = await host("Open");
    const quiet = await host("Quiet");
    const sam = await person("Sam");

    // ----------------------------------------------------------------------
    console.log("\n1. Her own choice");
    check("a new page is public", (await stands(quiet.id)) === "public false/false");
    await P.setPageVisibility(quiet.id, "hidden");
    const hidden = await stands(quiet.id);
    await P.setPageVisibility(quiet.id, "unlisted");
    const unlisted = await stands(quiet.id);
    check("hidden, then unlisted: the two fields are written together, never both", hidden === "hidden true/false" && unlisted === "unlisted false/true", `${hidden}; ${unlisted}`);
    await P.setProfileHidden(quiet.id, true);
    const oldHidden = await stands(quiet.id);
    await P.setProfileHidden(quiet.id, false);
    const oldShown = await stands(quiet.id);
    check("the one button of an installed app from before: hidden, and public again", oldHidden === "hidden true/false" && oldShown === "public false/false", `${oldHidden}; ${oldShown}`);
    check("only the three are taken as a choice", P.isPageVisibility("unlisted") && !P.isPageVisibility("private") && !P.isPageVisibility(null) && !P.isPageVisibility(true));
    await P.setPageVisibility(quiet.id, "unlisted");

    // ----------------------------------------------------------------------
    console.log("\n2. Her page opens for anyone who has its address");
    const [openPage, quietPage] = [await pageOf(open.handle), await pageOf(quiet.handle)];
    check("a visitor who is not signed in opens the unlisted page, as the public one", openPage.status === 200 && quietPage.status === 200, `${openPage.status} ${quietPage.status}`);
    check("it tells a search engine not to list it, and carries no facts for machines; the public one is the other way round", quietPage.noList && !quietPage.facts && !openPage.noList && openPage.facts, JSON.stringify({ quietPage, openPage }));
    check("it keeps its card for a chat app: she sends her link herself", quietPage.card && openPage.card);
    const read = await P.publicProfile(quiet.handle);
    check("the public reader gives it, and says that it is unlisted", read?.userId === quiet.id && read.unlisted === true && (await P.publicProfile(open.handle))?.unlisted === false);

    // ----------------------------------------------------------------------
    console.log("\n3. She is found nowhere");
    const found = async (typed: string) => (await searchHosts(typed, null, now)).map((one) => one.handle);
    const [byName, byHandle, twin] = [await found(quiet.name), await found(quiet.handle), await found(open.name)];
    check("the search does not find her by her name or by her whole address; her public twin is found", !byName.includes(quiet.handle) && !byHandle.includes(quiet.handle) && twin.includes(open.handle), `${byName.join()} / ${byHandle.join()} / ${twin.join()}`);
    const fit = new Set(await hostsWhoFit(null));
    // (Both charge: with no Stripe key set, a host who charges fits nowhere, as scripts/look-around-check.ts says.)
    check(stripeConfigured() ? '"Hosts to explore" can draw her twin and never her' : '"Hosts to explore" never draws her (with no Stripe key set, not her twin either, who charges)', fit.has(open.id) === stripeConfigured() && !fit.has(quiet.id));
    const listed = new Set(await findableHandles());
    const sitemap = await fetch(`${BASE}/sitemap.xml`).then((reply) => reply.text());
    check("the list for search engines names her twin and not her", listed.has(open.handle) && !listed.has(quiet.handle) && sitemap.includes(`/@${open.handle}<`) && !sitemap.includes(quiet.handle), `${listed.has(open.handle)} ${listed.has(quiet.handle)} ${sitemap.includes(`/@${open.handle}<`)} ${sitemap.includes(quiet.handle)}`);

    // ----------------------------------------------------------------------
    console.log("\n4. Following");
    await F.follow({ followerId: sam, handle: quiet.handle, now });
    const mine = await F.followedHosts(sam, now);
    check("anyone can follow her, and she is then among the hosts they follow", (await F.followingOf(sam, quiet.id)) === "following" && mine.some((one) => one.handle === quiet.handle), mine.map((one) => one.handle).join());
    // She follows her public twin, and so does a third host whose page is public.
    const third = await host("Third");
    await F.follow({ followerId: quiet.id, handle: open.handle, now });
    await F.follow({ followerId: third.id, handle: open.handle, now });
    const cards = (await followersOf(open.id, 1, now)).cards;
    // (A card carries no account id: the two are told apart by their account's name.)
    const cardOf = (name: string) => cards.find((one) => one.name === `${name} Person`);
    check("where she follows a host, that host's list of followers has no link to her page; a public host's is linked", cards.length === 2 && cardOf("Quiet") !== undefined && cardOf("Quiet")?.hostPage === null && cardOf("Third")?.hostPage?.handle === third.handle, JSON.stringify(cards.map((one) => [one.name, one.hostPage?.handle ?? null])));

    // ----------------------------------------------------------------------
    console.log("\n5. Hidden again");
    await P.setPageVisibility(quiet.id, "hidden");
    check('her address is "not found" for a visitor, and the public reader gives nothing', (await pageOf(quiet.handle)).status === 404 && (await P.publicProfile(quiet.handle)) === null);
  } finally {
    const ids = made.length ? made : ["-"];
    await db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids)));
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
