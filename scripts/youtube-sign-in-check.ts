/**
 * Testing tool: "Connect my YouTube" (plans/104-connect-your-youtube.md), against a database made for checking.
 * Google is pretended: nothing here asks Google.
 *
 * What it proves. Switched off, nothing is asked and nothing saved. The return is stopped by Connect's own checks
 * (the note, the value, the person, a refusal, the permission) before Google is asked anything. A good return
 * confirms the channel at once, with the channel's lasting number, by nobody's hand. Her new videos are shown from
 * that moment when the founder has switched posts on, and she is told so; with the founder's switch off the slide
 * is kept off and she is told nothing. Signing in again with the same channel keeps her posts and her slide as they
 * are; the same channel under a new @name keeps them too; another channel replaces the old one with its posts. A
 * channel confirmed with a code stays confirmed and gains its number. A channel that is another host's is refused
 * and nothing of hers changes. A Google account without a channel, a @name Connect cannot keep, a code Google will
 * not take and a request that breaks each save nothing and blame nobody; only a refusal of our own set-up is
 * written down for the founder's page, under a name that uses up none of her checks. An account paused or closed
 * meanwhile gets nothing. While the sign-in is on, a YouTube name cannot be typed in, "I've done it" from an old
 * page starts no check, the other networks are as before, the slide of a channel confirmed with a code asks her to
 * sign in once, and the slide of a channel confirmed by signing in opens from the number Connect holds, with no bio
 * read. With `--app`, the return address of the running app removes the note and saves nothing, and a sign-in
 * started on the small screens of `/start` (plans/181) comes back there. (What the phone
 * app is told is checked by scripts/app-hosting-check.ts, which asks the running app.)
 *
 * It sets the founder's switch for posts, so it only runs against a database made for checking (its name must end
 * in "_check"), never the shared test database. It makes its own people, removes what it made, and puts the switch
 * back as it was. No Stripe.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/youtube-sign-in-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, like } from "drizzle-orm";
import type { YouTubeChannel, YouTubeLookup, YouTubeSettings } from "../src/lib/profiles/youtube";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

// The sign-in is switched off for this script, whatever the settings file holds: each part switches it on for itself.
const AS_SET = { id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET, site: process.env.PUBLIC_APP_URL };
delete process.env.YOUTUBE_SIGN_IN;
process.env.BETTER_AUTH_SECRET ||= "pretend-signing-secret";

const RUN = randomUUID().replace(/-/g, "").slice(0, 8);
const APP = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "");

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

/** A made-up channel number of the right shape, different in every run. */
const channel = (name: string) => `UC${RUN}${name.padEnd(14, "x").slice(0, 14)}`;
/** A made-up @name, different in every run. */
const named = (name: string) => `${name}-${RUN}`;

async function main() {
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`This script sets the founder's switch for posts, so it only runs against a database made for checking (its name must end in "_check"). This one is "${database}".`);

  const { db, schema } = await import("../src/db");
  const Y = await import("../src/lib/profiles/youtube");
  const L = await import("../src/lib/profiles/youtube-login");
  const P = await import("../src/lib/profiles/profiles");
  const S = await import("../src/lib/posts/sources");
  const { POST_WORDS } = await import("../src/lib/posts/words");
  const { switches, setSwitches } = await import("../src/lib/safety/switches");
  const { TERMS_VERSION } = await import("../src/lib/terms");

  const sources = schema.postSources;
  const posts = schema.networkPosts;
  const accounts = schema.socialAccounts;
  const start = new Date();
  const now = () => new Date(start.getTime());
  const made: string[] = [];
  const before = await switches();

  const switchOn = () => Object.assign(process.env, { YOUTUBE_SIGN_IN: "on", GOOGLE_CLIENT_ID: "pretend", GOOGLE_CLIENT_SECRET: "pretend", PUBLIC_APP_URL: "https://connect.example" });
  const switchOff = () => {
    delete process.env.YOUTUBE_SIGN_IN;
    for (const [name, value] of [["GOOGLE_CLIENT_ID", AS_SET.id], ["GOOGLE_CLIENT_SECRET", AS_SET.secret], ["PUBLIC_APP_URL", AS_SET.site]] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  };

  async function person(name: string) {
    const id = `yc-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `${name} ${RUN}`, email: `ytcheck-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: start, termsAcceptedAt: start, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return id;
  }
  async function host(name: string) {
    const id = await person(name);
    const handle = `yc${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: id, handle, handleKey: handle, displayName: `Host ${name}`, pricePer15Cents: 0, status: "pending", usConfirmedAt: start });
    return id;
  }
  const entryOf = async (userId: string, network = "youtube") => (await db.select().from(accounts).where(and(eq(accounts.userId, userId), eq(accounts.network, network))))[0];
  const sourceOf = async (userId: string) => (await db.select().from(sources).where(and(eq(sources.userId, userId), eq(sources.network, "youtube"))))[0];
  const postsOf = async (userId: string) => db.select().from(posts).where(eq(posts.userId, userId));
  const refusedRows = async (userId: string) => (await db.select().from(schema.bioChecks).where(eq(schema.bioChecks.userId, userId))).filter((row) => row.result === "refused");
  /** One post of hers, as the helper would have made it from a video. */
  const aPost = async (userId: string, n: number) => {
    const source = await sourceOf(userId);
    await db.insert(posts).values({ sourceId: source.id, userId, network: "youtube", itemKey: `${RUN}y${String(n).padStart(2, "0")}`, words: `Video ${n}`, publishedAt: start, checkedAt: start });
  };

  // Google's side and the settings are pretended here. Nothing is asked of Google.
  const ON: YouTubeSettings = { clientId: "pretend", clientSecret: "pretend", returnUrl: "https://connect.example/api/social/youtube/return", signingSecret: "pretend-note-secret" };
  let asked = 0;
  const says = (answer: YouTubeChannel): YouTubeLookup => async () => (asked++, answer);
  const found = (name: string, username: string = named(name)): YouTubeChannel => ({ kind: "channel", channelId: channel(name), username });
  type Request = Parameters<typeof L.finishYouTubeLogin>[0];
  /** One sign-in from start to return, as the two addresses would run it. `change` alters what comes back. */
  const signIn = (userId: string, channelFor: YouTubeLookup, change: (request: Request) => void = () => undefined) => {
    const started = L.startYouTubeLogin({ userId, now: now(), settings: ON });
    const request: Request = { settings: ON, code: "one-time-code", state: new URL(started.url).searchParams.get("state"), scopes: Y.YOUTUBE_SCOPE, refused: false, note: started.note, userId, now: now(), channelFor };
    change(request);
    return L.finishYouTubeLogin(request);
  };
  const confirmedWords = (name: string) => `YouTube @${named(name)} is confirmed.`;
  const videosWords = POST_WORDS.onFromNow("YouTube");
  // With no posts (no host profile, or the founder has them off): the newest videos are still shown to the hosts the
  // person books from this moment, and they are told so (plans/205-one-videos-slide.md: on by default).
  const bookedWords = (name: string) => `YouTube @${named(name)} is confirmed. Hosts you book now see your newest YouTube videos. You can switch that off in My account, under the account.`;
  const Slide = await import("../src/lib/profiles/videos-slide");

  try {
    // ----------------------------------------------------------------------
    console.log(`\n1. Switched off, and ${APP_NAME}'s own checks at the return`);
    await setSwitches({ postsNetworks: [] });
    const anna = await host("anna");
    const stranger = await host("ole");
    check("switched off (the founder's setting is not \"on\"): nothing is asked and nothing saved", Y.youtubeSettings() === null && (await signIn(anna, says(found("anna")), (r) => (r.settings = null))) === L.YOUTUBE_OFF && asked === 0 && (await entryOf(anna)) === undefined);
    switchOn();
    const onNow = Y.youtubeSettings() !== null;
    process.env.PUBLIC_APP_URL = "http://connect.example";
    const offForHttp = Y.youtubeSettings() === null;
    switchOff();
    check("it is on with the setting, both keys and an https address, and off when the address is not https", onNow && offForHttp && Y.youtubeSettings() === null);

    const wrong: Array<[string, (r: Request) => void]> = [
      ["no note", (r) => (r.note = undefined)],
      ["a note that was changed", (r) => (r.note = `${r.note}x`)],
      ["a note out of date", (r) => (r.now = new Date(start.getTime() + 11 * 60_000))],
      ["a value that does not match", (r) => (r.state = "another-value")],
      ["no value", (r) => (r.state = null)],
      ["started as one person, returned as another", (r) => (r.userId = stranger)],
      ["Google returns a refusal", (r) => (r.refused = true)],
      ["no code", (r) => (r.code = null)],
      ["the permission was not given", (r) => (r.scopes = "openid email")],
    ];
    const notStopped: string[] = [];
    for (const [label, change] of wrong) {
      const message = await signIn(anna, says(found("anna")), change);
      if (message.includes("is confirmed") || asked !== 0 || (await entryOf(anna)) !== undefined || (await entryOf(stranger)) !== undefined) notStopped.push(label);
    }
    check(`the return is stopped by Connect's own checks, before anything is asked of Google (${wrong.length} cases)`, notStopped.length === 0, notStopped.join("; "));

    // ----------------------------------------------------------------------
    console.log("\n2. A good return confirms the channel; her videos follow the founder's switch");
    const first = await signIn(anna, says(found("anna", `Anna-${RUN}`)));
    const annaEntry = await entryOf(anna);
    const annaSource = await sourceOf(anna);
    check(
      "a good return: confirmed at once, with the channel's number, by nobody's hand, never on the founder's list, the @name in small letters",
      first === bookedWords("anna") && annaEntry?.hostVideosFor === channel("anna") && asked === 1 && annaEntry?.confirmedAt !== null && annaEntry.providerAccountId === channel("anna") && annaEntry.confirmedBy === null && annaEntry.claimedAt === null && annaEntry.nameKey === named("anna") && annaEntry.url === `https://www.youtube.com/@${named("anna")}`,
      first,
    );
    const unnamed = await host("una");
    check("an address that names no permissions at all: the answer that comes with Google's key decides", (await signIn(unnamed, says(found("una")), (r) => (r.scopes = null))) === bookedWords("una") && (await signIn(stranger, says({ kind: "failed", reason: "permission missing" }), (r) => (r.scopes = null))) === L.YOUTUBE_NOT_ALLOWED && (await entryOf(stranger)) === undefined);
    check("the founder has not switched posts on: her posts are kept off, and she is told nothing about her page", annaSource?.isOn === false && annaSource.accountKey === channel("anna") && !first.includes("page"));

    await setSwitches({ postsNetworks: ["youtube"] });
    const bea = await host("bea");
    const beaFirst = await signIn(bea, says(found("bea")));
    const beaSource = await sourceOf(bea);
    check("with posts switched on: her videos are shown from this moment, from the number Google gave, and she is told in the same message", beaFirst === `${confirmedWords("bea")}${videosWords}` && beaSource?.isOn === true && beaSource.accountKey === channel("bea") && beaSource.nameKey === named("bea"), beaFirst);

    // ----------------------------------------------------------------------
    console.log("\n3. Signing in again: the same channel, a new @name, another channel");
    await aPost(bea, 1);
    const again = await signIn(bea, says(found("bea")));
    check("the same channel again: her posts stay, the source is the same one, and the day it was proven is kept", again === `${confirmedWords("bea")}${videosWords}` && (await sourceOf(bea)).id === beaSource.id && (await postsOf(bea)).length === 1 && (await entryOf(bea)).confirmedAt?.getTime() === start.getTime());
    await Slide.setVideosSlide({ userId: bea, accountId: (await entryOf(bea)).id, channel: channel("bea"), on: false, paused: false });
    const whileOff = await signIn(bea, says(found("bea")));
    check("after she switched her slide off: signing in again does not switch it back on, and says nothing about videos", whileOff === confirmedWords("bea") && (await sourceOf(bea)).isOn === false && (await sourceOf(bea)).id === beaSource.id && (await entryOf(bea)).hostVideosFor === null);
    await Slide.setVideosSlide({ userId: bea, accountId: (await entryOf(bea)).id, channel: channel("bea"), on: true, paused: false });
    await aPost(bea, 2);
    const renamed = await signIn(bea, says(found("bea", named("bea.new"))));
    const beaRenamed = await entryOf(bea);
    check("the same channel under a new @name: the name is brought up to date on the account and on the source, the posts stay", renamed.startsWith(`YouTube @${named("bea.new")} is confirmed.`) && beaRenamed.nameKey === named("bea.new") && beaRenamed.providerAccountId === channel("bea") && (await sourceOf(bea)).id === beaSource.id && (await sourceOf(bea)).nameKey === named("bea.new") && (await postsOf(bea)).length === 1, renamed);
    const other = await signIn(bea, says(found("bea2")));
    const beaOther = await sourceOf(bea);
    check("another channel replaces the old one in one step: the old channel's posts go, the new channel's videos are shown", other === `${confirmedWords("bea2")}${videosWords}` && (await entryOf(bea)).providerAccountId === channel("bea2") && beaOther.id !== beaSource.id && beaOther.accountKey === channel("bea2") && beaOther.isOn === true && (await postsOf(bea)).length === 0, other);

    const cleo = await host("cleo");
    // A channel from the days of a code in the description (plans/106-sign-in-only.md): confirmed, with no number and no videos.
    await db.insert(accounts).values({ userId: cleo, network: "youtube", nameTyped: named("cleo"), nameKey: named("cleo"), url: `https://www.youtube.com/@${named("cleo")}`, code: "", codeExpiresAt: start, confirmedAt: new Date(start.getTime() - 3_600_000) });
    const cleoByCode = await entryOf(cleo);
    const cleoSignedIn = await signIn(cleo, says(found("cleo")));
    const cleoAfter = await entryOf(cleo);
    check("a channel confirmed with a code stays confirmed, keeps its day and gains its number; its videos are shown", cleoByCode.confirmedAt !== null && cleoByCode.providerAccountId === null && cleoSignedIn.startsWith(confirmedWords("cleo")) && cleoAfter.id === cleoByCode.id && cleoAfter.confirmedAt?.getTime() === cleoByCode.confirmedAt?.getTime() && cleoAfter.providerAccountId === channel("cleo") && (await sourceOf(cleo))?.accountKey === channel("cleo"), cleoSignedIn);

    // ----------------------------------------------------------------------
    console.log("\n4. A channel that is another host's");
    const dora = await host("dora");
    await signIn(dora, says(found("dora")));
    const doraSource = await sourceOf(dora);
    await aPost(dora, 3);
    const byNumber = await signIn(dora, says(found("anna", named("brand.new"))));
    const byName = await signIn(dora, says({ kind: "channel", channelId: channel("nobody"), username: named("anna") }));
    const doraAfter = await entryOf(dora);
    check("a number or a @name that is confirmed for another host is refused; her own channel, source and posts are untouched", byNumber.includes("already confirmed for another person") && byName.includes("already confirmed for another person") && doraAfter.providerAccountId === channel("dora") && (await sourceOf(dora))?.id === doraSource.id && (await postsOf(dora)).length === 1 && (await entryOf(anna)).providerAccountId === channel("anna"), `${byNumber} / ${byName}`);
    // A channel that changed hands: Mona proved it with a code, under its old @name, and its videos show for her.
    const mona = await host("mona");
    // (From the days of the code: her line carries the old @name and no number, and the channel's source is hers.)
    await db.insert(accounts).values({ userId: mona, network: "youtube", nameTyped: named("moved.old"), nameKey: named("moved.old"), url: `https://www.youtube.com/@${named("moved.old")}`, code: "", codeExpiresAt: start, confirmedAt: new Date(start.getTime() - 3_600_000) });
    await db.transaction((tx) => S.openSourceInStep(tx, { userId: mona, network: "youtube", accountKey: channel("moved"), nameKey: named("moved.old"), on: true }, now()));
    const monaSource = await sourceOf(mona);
    const movedIn = await signIn(dora, says(found("moved", named("moved.new"))));
    check("a channel whose videos are shown for another host already, under a name of before: refused, and nothing of hers is lost, her own source and posts included", monaSource?.accountKey === channel("moved") && movedIn.includes("already confirmed for another person") && (await entryOf(dora)).providerAccountId === channel("dora") && (await sourceOf(dora))?.id === doraSource.id && (await postsOf(dora)).length === 1 && (await sourceOf(mona))?.id === monaSource.id, movedIn);

    // The same for someone with no host profile (plans/129-customers-connect-accounts.md): no source is opened for
    // a customer, but a channel whose videos are shown for someone else is still not theirs to connect.
    const ned = await person("ned");
    const nedMovedIn = await signIn(ned, says(found("moved", named("moved.new"))));
    check("a customer cannot connect a channel whose videos are shown for someone else under a name of before", nedMovedIn.includes("already confirmed for another person") && (await entryOf(ned)) === undefined && (await sourceOf(mona))?.id === monaSource?.id, nedMovedIn);
    const nedOwn = await signIn(ned, says(found("ned")));
    const nedSlide = await P.switchVideos(ned, "youtube", true);
    check("a customer connects a channel of his own; the slide for videos does nothing for him, and no source is opened", nedOwn.includes("is confirmed") && (await entryOf(ned))?.providerAccountId === channel("ned") && nedSlide.outcome === "gone" && (await sourceOf(ned)) === undefined, `${nedOwn} / ${nedSlide.outcome}`);

    await setSwitches({ postsNetworks: [] });
    const whileFounderOff = await signIn(cleo, says(found("cleo")));
    await setSwitches({ postsNetworks: ["youtube"] });
    check("the founder has switched posts off since: signing in again promises no videos, and her own slide is left as it stands", whileFounderOff === bookedWords("cleo") && (await sourceOf(cleo))?.isOn === true, whileFounderOff);

    // One switch, one choice: he linked the channel as a customer, switched its videos off, and hosts later.
    const olga = await person("olga");
    const olgaFirst = await signIn(olga, says(found("olga")));
    await Slide.setVideosSlide({ userId: olga, accountId: (await entryOf(olga)).id, channel: channel("olga"), on: false, paused: false });
    await db.insert(schema.hostProfiles).values({ userId: olga, handle: `yc${RUN}olga`.toLowerCase(), handleKey: `yc${RUN}olga`.toLowerCase(), displayName: "Host olga", pricePer15Cents: 0, status: "pending", usConfirmedAt: start });
    const olgaAgain = await signIn(olga, says(found("olga")));
    check("someone who switched a channel's videos off before hosting, and signs in with it again as a host: no posts start, nothing is shown to hosts, and nothing is promised", olgaFirst === bookedWords("olga") && olgaAgain === confirmedWords("olga") && (await sourceOf(olga))?.isOn === false && (await entryOf(olga)).hostVideosFor === null, `${olgaFirst} / ${olgaAgain}`);
    const olgaOn = await Slide.setVideosSlide({ userId: olga, accountId: (await entryOf(olga)).id, channel: channel("olga"), on: true, paused: false });
    check("her one press then switches both on", olgaOn?.posts === "on" && (await sourceOf(olga))?.isOn === true && (await entryOf(olga)).hostVideosFor === channel("olga"), olgaOn?.posts ?? "");

    const eve = await host("eve");
    const fay = await host("fay");
    const both = await Promise.all([signIn(eve, says(found("same"))), signIn(fay, says(found("same")))]);
    check("two hosts connect the same channel at the same moment: one gets it, the other is told it is taken", both.filter((m) => m.includes("is confirmed")).length === 1 && both.filter((m) => m.includes("already confirmed for another person")).length === 1 && [await sourceOf(eve), await sourceOf(fay)].filter(Boolean).length === 1, both.join(" / "));

    // ----------------------------------------------------------------------
    console.log("\n5. Google's other answers, and the founder's warning");
    const gil = await host("gil");
    asked = 0;
    const noChannel = await signIn(gil, says({ kind: "no_channel" }));
    const noName = await signIn(gil, says({ kind: "no_name" }));
    const notTaken = await signIn(gil, says({ kind: "failed", reason: "the code was not accepted" }));
    const unticked = await signIn(gil, says({ kind: "failed", reason: "permission missing" }));
    const broke = await signIn(gil, async () => {
      throw new Error("boom");
    });
    const badNumber = await signIn(gil, says({ kind: "channel", channelId: "not-a-channel", username: named("gil") }));
    check(
      "a Google account with no channel, a @name Connect cannot keep, a code Google will not take, a permission taken back, a request that breaks: each says so and saves nothing",
      noChannel === L.YOUTUBE_NO_CHANNEL && noName === L.YOUTUBE_NO_NAME && notTaken.includes("was not connected") && unticked === L.YOUTUBE_NOT_ALLOWED && broke.includes("was not connected") && (await entryOf(gil)) === undefined && (await sourceOf(gil)) === undefined,
      [noChannel, noName, notTaken, unticked, broke].join(" / ").slice(0, 300),
    );
    check("an answer whose number is not a channel's number is not taken at all", badNumber.includes("could not be read") && (await entryOf(gil)) === undefined && (await sourceOf(gil)) === undefined, badNumber);
    check("none of that is blamed on our own set-up", (await refusedRows(gil)).length === 0);
    const ours = await signIn(gil, says({ kind: "refused", reason: "service_off" }));
    const gilRefused = await refusedRows(gil);
    check("when Google refuses our own set-up, the host is told to try later, and it is written down for the founder's page under its own name", ours.includes("try again later") && gilRefused.length === 1 && gilRefused[0].network === P.YOUTUBE_SIGN_IN && (await P.refusedBioChecks(now())).some((row) => row.network === P.YOUTUBE_SIGN_IN && row.count >= 1) && (await entryOf(gil)) === undefined);

    const hal = await host("hal");
    const pausedMeanwhile = await signIn(hal, async () => {
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, hal));
      return found("hal");
    });
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hal));
    const closedMeanwhile = await signIn(hal, async () => {
      await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, hal));
      return found("hal");
    });
    await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, hal));
    const noProfile = await person("ivy");
    const withoutProfile = await signIn(noProfile, says(found("ivy")));
    check("an account paused or closed while Google was answering: nothing is saved, no videos are opened", pausedMeanwhile.includes("cannot do this at the moment") && closedMeanwhile.includes("cannot do this at the moment") && (await entryOf(hal)) === undefined && (await sourceOf(hal)) === undefined);
    // Since plans/129-customers-connect-accounts.md a person with no host profile connects a channel too: for the photo only.
    check("a person with no host profile connects a channel, and no videos are opened for them", withoutProfile.includes("is confirmed") && Boolean((await entryOf(noProfile))?.confirmedAt) && (await sourceOf(noProfile)) === undefined, withoutProfile);

    // ----------------------------------------------------------------------
    console.log("\n6. A channel from the days of the code: its videos need one sign-in (plans/106-sign-in-only.md)");
    const kit = await host("kit");
    await db.insert(accounts).values({ userId: kit, network: "youtube", nameTyped: named("kit"), nameKey: named("kit"), url: `https://www.youtube.com/@${named("kit")}`, code: "", codeExpiresAt: start, confirmedAt: new Date(start.getTime() - 86_400_000) });
    check("nothing takes a typed name or checks a code any more", ["addSocialName", "socialNameReady", "markSocialNameReady", "confirmSocialName", "rejectSocialName"].every((gone) => !(gone in P)));
    switchOn();
    try {
      const kitSlide = await P.switchVideos(kit, "youtube", true);
      check("the slide of a channel that was confirmed with a code: she is asked to sign in once, and nothing is opened", kitSlide.outcome === "sign_in" && (await sourceOf(kit)) === undefined, kitSlide.outcome);
      const kitSignedIn = await signIn(kit, says(found("kit")));
      check("she signs in: her videos are shown from then on", kitSignedIn === `${confirmedWords("kit")}${videosWords}` && (await sourceOf(kit))?.isOn === true, kitSignedIn);
    } finally {
      switchOff();
    }
    await db.delete(sources).where(eq(sources.userId, kit));
    const kitAgain = await P.switchVideos(kit, "youtube", true);
    check("the slide of a channel confirmed by signing in, with no source, and the sign-in switched off: opened from the number Connect holds", kitAgain.outcome === "on" && (await sourceOf(kit))?.accountKey === channel("kit") && (await sourceOf(kit)).isOn === true, kitAgain.outcome);
    // Paused meanwhile: the slide opens nothing for a paused account, though Connect holds her channel's number.
    await db.delete(sources).where(eq(sources.userId, kit));
    await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, kit));
    const kitPaused = await P.switchVideos(kit, "youtube", true);
    check("a paused host's slide opens no source", kitPaused.outcome === "gone" && (await sourceOf(kit)) === undefined, kitPaused.outcome);
    await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, kit));
    const lou = await host("lou");
    await db.insert(accounts).values({ userId: lou, network: "youtube", nameTyped: named("lou"), nameKey: named("lou"), url: `https://www.youtube.com/@${named("lou")}`, code: "", codeExpiresAt: start, confirmedAt: new Date(start.getTime() - 86_400_000) });
    check("with the sign-in switched off the slide's answer is the same: there is no other way", (await P.switchVideos(lou, "youtube", true)).outcome === "sign_in" && (await sourceOf(lou)) === undefined);

    // ----------------------------------------------------------------------
    if (APP) {
      console.log(`\n7. Through the running app at ${APP}`);
      type Jar = Map<string, string>;
      const send = async (path: string, options: { body?: unknown; jar?: Jar } = {}) => {
        const headers: Record<string, string> = { origin: APP };
        if (options.body !== undefined) headers["content-type"] = "application/json";
        if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
        const response = await fetch(path.startsWith("http") ? path : `${APP}${path}`, { method: options.body !== undefined ? "POST" : "GET", headers, body: options.body !== undefined ? JSON.stringify(options.body) : undefined, redirect: "manual" });
        const setCookies = response.headers.getSetCookie();
        for (const cookie of setCookies) {
          const [pair, ...attributes] = cookie.split(";");
          const at = pair.indexOf("=");
          if (!pair.slice(at + 1) || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a))) options.jar?.delete(pair.slice(0, at).trim());
          else options.jar?.set(pair.slice(0, at).trim(), pair.slice(at + 1));
        }
        return { status: response.status, location: response.headers.get("location"), setCookies, text: await response.text() };
      };
      const returnAddress = `/api/social/youtube/return?code=one-time-code&state=some-value&scope=${encodeURIComponent(Y.YOUTUBE_SCOPE)}`;
      const noteRemoved = (reply: { setCookies: string[] }) =>
        reply.setCookies.some((line) => line.startsWith(`${Y.YOUTUBE_COOKIE}=;`) && /;\s*path=\/api\/social\/youtube(;|$)/i.test(line) && (/;\s*max-age=0(;|$)/i.test(line) || /;\s*expires=thu, 01 jan 1970/i.test(line)));
      const visitor = await send(returnAddress, { jar: new Map([[Y.YOUTUBE_COOKIE, "a-note-from-before"]]) });
      check("the return address without being logged in: the note is removed, and the person is sent to log in and then to the Account page", noteRemoved(visitor) && (visitor.location ?? "").includes("/login?next=%2Faccount"), `${visitor.status} ${visitor.location}`);

      await db.delete(schema.rateLimit);
      const login = { name: `YouTube Check ${RUN}`, email: `ytcheck-${RUN}-app@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
      await send("/api/auth/sign-up/email", { body: { name: login.name, email: login.email, password: login.password, callbackURL: "/welcome" } });
      let link = "";
      for (let i = 0; i < 25 && !link; i++) {
        const mail = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, login.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
        link = mail[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
        if (!link) await new Promise((resolve) => setTimeout(resolve, 200));
      }
      if (!link) throw new Error("No confirmation email for the app's person");
      await send(link, { jar: login.jar });
      const [row] = await db.select().from(schema.user).where(eq(schema.user.email, login.email));
      made.push(row.id);
      await db.update(schema.user).set({ adultConfirmedAt: start, termsAcceptedAt: start, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
      // First with no host profile (plans/129-customers-connect-accounts.md): back on the Account page, in the photo part.
      login.jar.set(Y.YOUTUBE_COOKIE, "a-note-from-before");
      const customerReply = await send(returnAddress, { jar: login.jar });
      const customerLanded = decodeURIComponent((customerReply.location ?? "").replace(/\+/g, " "));
      check("logged in with no host profile, with a note that is not ours: the note is removed, back in \"My social media accounts\" on the Account page, nothing saved", noteRemoved(customerReply) && customerLanded.includes("/account?notice=") && customerLanded.endsWith("#social") && (customerLanded.includes(L.YOUTUBE_OFF) || customerLanded.includes("YouTube was not connected")) && (await entryOf(row.id)) === undefined, `${customerReply.status} ${customerLanded.slice(0, 140)}`);
      await db.insert(schema.hostProfiles).values({ userId: row.id, handle: `yc${RUN}app`, handleKey: `yc${RUN}app`, displayName: "Host app", pricePer15Cents: 0, status: "pending", usConfirmedAt: start });
      login.jar.set(Y.YOUTUBE_COOKIE, "a-note-from-before");
      const reply = await send(returnAddress, { jar: login.jar });
      const landed = decodeURIComponent((reply.location ?? "").replace(/\+/g, " "));
      check("logged in, with a note that is not ours: the note is removed, back in \"My social media accounts\" on her Account page with a plain message, nothing saved", noteRemoved(reply) && landed.includes("/account?notice=") && landed.endsWith("#social") && (landed.includes(L.YOUTUBE_OFF) || landed.includes("YouTube was not connected")) && (await entryOf(row.id)) === undefined, `${reply.status} ${landed.slice(0, 160)}`);
      const page = await send("/account", { jar: login.jar });
      const hasButton = page.text.includes("data-connect-youtube");
      check("her Account page draws, with the button exactly when the app has the sign-in switched on", page.status === 200 && hasButton === landed.includes("YouTube was not connected"), `${page.status} button: ${hasButton}`);

      if (hasButton) {
        // The button is pressed the way a browser without scripts presses it: the form's own hidden field names the step.
        const at = page.text.indexOf("data-connect-youtube");
        const form = page.text.slice(page.text.lastIndexOf("<form", at), page.text.indexOf("</form>", at));
        const body = new FormData();
        for (const field of form.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) {
          const name = field[0].match(/name="([^"]+)"/)?.[1];
          if (name) body.set(name.replace(/&amp;/g, "&"), field[0].match(/value="([^"]*)"/)?.[1] ?? "");
        }
        const pressed = await fetch(`${APP}/host`, { method: "POST", headers: { origin: APP, cookie: [...login.jar].map(([k, v]) => `${k}=${v}`).join("; ") }, body, redirect: "manual" });
        const to = new URL(pressed.headers.get("location") ?? "about:blank");
        const kept = pressed.headers.getSetCookie().find((line) => line.startsWith(`${Y.YOUTUBE_COOKIE}=`)) ?? "";
        check(
          "pressing \"Connect my YouTube\": she is sent to Google with our return address, the one permission and a fresh value, and nothing secret in the address",
          to.origin + to.pathname === "https://accounts.google.com/o/oauth2/v2/auth" && to.searchParams.get("redirect_uri") === `${APP}${Y.YOUTUBE_RETURN_PATH}` && to.searchParams.get("scope") === Y.YOUTUBE_SCOPE && to.searchParams.get("response_type") === "code" && (to.searchParams.get("state") ?? "").length >= 20 && Boolean(to.searchParams.get("client_id")) && !to.searchParams.has("client_secret"),
          `${pressed.status} ${to.origin}${to.pathname} return: ${to.searchParams.get("redirect_uri")}`,
        );
        check("the note is kept where only this server reads it, and is sent only to the return address", /;\s*httponly/i.test(kept) && /;\s*secure/i.test(kept) && /;\s*samesite=lax/i.test(kept) && /;\s*path=\/api\/social\/youtube(;|$)/i.test(kept), kept.replace(/=[^;]*/, "=…").slice(0, 160));
        // She comes back with a code Google never gave. The running app asks the real Google once, and Google does not
        // take the code. (Should Google refuse our own set-up instead, the app says "try again later": told below.)
        login.jar.set(Y.YOUTUBE_COOKIE, kept.slice(kept.indexOf("=") + 1).split(";")[0]);
        const back = await send(`/api/social/youtube/return?code=made-up-code&state=${encodeURIComponent(to.searchParams.get("state") ?? "")}&scope=${encodeURIComponent(Y.YOUTUBE_SCOPE)}`, { jar: login.jar });
        const told = decodeURIComponent((back.location ?? "").replace(/\+/g, " "));
        const ourSetUp = told.includes("try again later");
        check("back from Google with a code Google never gave: the real Google is asked once, nothing is saved, and she is told plainly", noteRemoved(back) && (told.includes("YouTube was not connected") || ourSetUp) && (await entryOf(row.id)) === undefined && (await sourceOf(row.id)) === undefined, told.slice(0, 160));
        console.log(ourSetUp ? "       (Google refused our own set-up at this step: the keys, or the return address, are not accepted for this app's address.)" : "       (Google answered that it does not take the code: the keys were accepted as far as this step shows.)");
      }

      // The same button on the small screens of starting out (plans/181-steps-on-their-own-pages.md): a sign-in that
      // was started on `/start` comes back to `/start`, and one started anywhere else never does.
      const START_NOTE = "connect_start_back";
      const cookieLine = () => [...login.jar].map(([k, v]) => `${k}=${v}`).join("; ");
      /** Presses "Connect my YouTube" on a page, the way a browser without scripts presses it. */
      const pressConnect = async (path: string, mark: string, change: Record<string, string> = {}) => {
        const drawn = await send(path, { jar: login.jar });
        const at = drawn.text.indexOf(mark);
        const form = at < 0 ? "" : drawn.text.slice(drawn.text.lastIndexOf("<form", at), drawn.text.indexOf("</form>", at));
        const body = new FormData();
        for (const field of form.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) {
          const name = field[0].match(/name="([^"]+)"/)?.[1];
          if (name) body.set(name.replace(/&amp;/g, "&"), field[0].match(/value="([^"]*)"/)?.[1] ?? "");
        }
        for (const [name, value] of Object.entries(change)) body.set(name, value);
        const pressed = await fetch(`${APP}${path}`, { method: "POST", headers: { origin: APP, cookie: cookieLine() }, body, redirect: "manual" });
        const lines = pressed.headers.getSetCookie();
        const valueOf = (name: string) => (lines.find((line) => line.startsWith(`${name}=`)) ?? "").split(";")[0].slice(name.length + 1);
        return { from: body.get("from"), to: new URL(pressed.headers.get("location") ?? "about:blank", APP), lines, note: valueOf(Y.YOUTUBE_COOKIE), startNote: lines.find((line) => line.startsWith(`${START_NOTE}=`)) ?? "" };
      };
      const startNoteRemoved = (lines: string[]) => lines.some((line) => line.startsWith(`${START_NOTE}=;`) && /;\s*path=\/api\/social\/youtube(;|$)/i.test(line) && (/;\s*max-age=0(;|$)/i.test(line) || /;\s*expires=thu, 01 jan 1970/i.test(line)));
      // "Connect and verify my accounts" comes after her hours (the founder, 27 December 2026): she has hours, so `/start` is on it.
      await db.insert(schema.hostCalendars).values({ userId: row.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 4, breakMinutes: 5 }).onConflictDoNothing();
      for (let weekday = 1; weekday <= 7; weekday++) await db.insert(schema.weeklyHours).values({ hostId: row.id, weekday, startMinute: 540, endMinute: 720 });
      const startPage = await send("/start", { jar: login.jar });
      if (!hasButton) {
        check("with YouTube's sign-in switched off in the app, `/start` offers no YouTube button", !startPage.text.includes('data-connect="youtube"'), `${startPage.status}`);
      } else {
        check("a host with no proven account finds \"Connect and verify my accounts\" on `/start`, with the button", startPage.status === 200 && startPage.text.includes('data-start-screen="account"') && />\s*Connect and verify my accounts\s*</.test(startPage.text) && startPage.text.includes('data-connect="youtube"'), `${startPage.status}`);
        // The button names whose it is: pressed from a tab that was drawn for another account, it starts no sign-in.
        const stale = await pressConnect("/start", 'data-connect="youtube"', { owner: "someone-else" });
        check("the button on `/start` drawn for another account starts no sign-in at Google: back to `/start`, told so, with no note set", stale.to.origin === APP && stale.to.pathname === "/start" && stale.to.searchParams.has("notice") && stale.note === "" && stale.startNote === "", `${stale.to.pathname}${stale.to.search.slice(0, 40)}`);
        const there = await pressConnect("/start", 'data-connect="youtube"');
        check(
          "pressing it there sends her to Google as from the Hosting page, with a second note that says she came from `/start`: kept where only this server reads it, and sent only to YouTube's return address",
          there.from === "start" && there.to.origin + there.to.pathname === "https://accounts.google.com/o/oauth2/v2/auth" && there.startNote.startsWith(`${START_NOTE}=start;`) && /;\s*httponly/i.test(there.startNote) && /;\s*secure/i.test(there.startNote) && /;\s*samesite=lax/i.test(there.startNote) && /;\s*path=\/api\/social\/youtube(;|$)/i.test(there.startNote),
          `${there.to.origin}${there.to.pathname} ${there.startNote}`,
        );
        login.jar.set(Y.YOUTUBE_COOKIE, there.note);
        login.jar.set(START_NOTE, "start");
        const backToStart = await send(`/api/social/youtube/return?code=made-up-code&state=${encodeURIComponent(there.to.searchParams.get("state") ?? "")}&scope=${encodeURIComponent(Y.YOUTUBE_SCOPE)}`, { jar: login.jar });
        const landedOn = new URL(backToStart.location ?? "about:blank", APP);
        const toldThere = landedOn.searchParams.get("notice") ?? "";
        check(
          "back with a code Google never gave: nothing is saved, both notes are gone, and she is on \"Connect and verify my accounts\" again, told plainly",
          landedOn.pathname === "/start" && landedOn.searchParams.get("at") === "account" && (toldThere.includes("YouTube was not connected") || toldThere.includes("try again later")) && noteRemoved(backToStart) && startNoteRemoved(backToStart.setCookies) && (await entryOf(row.id)) === undefined,
          `${backToStart.status} ${landedOn.pathname}${landedOn.search.slice(0, 60)}`,
        );
        const shown = await send(`${landedOn.pathname}${landedOn.search}`, { jar: login.jar });
        check("and that screen says it, above the button", shown.status === 200 && shown.text.includes("data-start-notice") && shown.text.includes('data-connect="youtube"'), `${shown.status}`);
        // A sign-in started on `/start` and never finished leaves its note behind. The next press anywhere else takes it away.
        login.jar.set(START_NOTE, "start");
        const elsewhere = await pressConnect("/account", "data-connect-youtube");
        check("a press on her Account page afterwards takes a note left from `/start` away, so that sign-in comes back to her Account page", elsewhere.from !== "start" && startNoteRemoved(elsewhere.lines), elsewhere.lines.filter((line) => line.startsWith(START_NOTE)).join(" | "));
        login.jar.delete(START_NOTE);
      }
    }
  } finally {
    switchOff();
    // Only what this run made is removed, and the founder's switch is put back.
    await setSwitches({ postsNetworks: before.postsNetworks }).catch((error) => check("afterwards: the founder's switch for posts is put back", false, String(error)));
    const ids = made;
    if (ids.length > 0) {
      const step = async (label: string, work: () => Promise<unknown>) => work().catch((error) => check(`afterwards: ${label}`, false, String(error).slice(0, 200)));
      await step("posts", () => db.delete(posts).where(inArray(posts.userId, ids)));
      await step("sources", () => db.delete(sources).where(inArray(sources.userId, ids)));
      await step("bio checks", () => db.delete(schema.bioChecks).where(inArray(schema.bioChecks.userId, ids)));
      await step("emails", () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `ytcheck-${RUN}-%`)));
      await step("accounts on networks", () => db.delete(accounts).where(inArray(accounts.userId, ids)));
      await step("weekly hours", () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
      await step("calendars", () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
      await step("host settings", () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
      await step("profiles", () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
      await step("sessions", () => db.delete(schema.session).where(inArray(schema.session.userId, ids)));
      await step("logins", () => db.delete(schema.account).where(inArray(schema.account.userId, ids)));
      await step("people", () => db.delete(schema.user).where(inArray(schema.user.id, ids)));
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
