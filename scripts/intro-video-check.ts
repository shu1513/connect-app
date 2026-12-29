/**
 * Testing tool: a host's introduction video (plans/136-host-intro-video.md, part 1), against a database made for
 * checking. YouTube is pretended: nothing here asks a network.
 *
 * What it proves. A host without a YouTube channel cannot save one. A link that is no YouTube link is refused
 * before YouTube is asked. YouTube is asked about the video with her channel's lasting number; another channel's
 * video, one made for kids, one that may not play on other sites, a private or missing one, and an answer that
 * could not be read each save nothing. Her own video is saved, and a second one replaces it. It is shown only on
 * a page that is open to everyone: not on a hidden page, a page that is not approved, a paused or closed account,
 * and not to someone she blocked or who blocked her. It goes off her page in the same step as her channel: when
 * she replaces the channel, removes it, or closes her account. A channel swapped while YouTube answers gets no
 * video. "Remove" takes it off. Ten questions an hour, then none until the hour is over. Staff's "Remove" takes it
 * off, writes it in the admins' record, and that video is never taken again. A refused key is counted for the
 * founder's warning line. A channel without a lasting number is asked to sign in. Her own page offers "Add my intro
 * video" only while she has none and can do something about it: paste a link, or sign in with YouTube first.
 *
 * It only runs against a database made for checking (its name must end in "_check"), never the shared test
 * database. It makes its own people and removes what it made. No Stripe, no running app.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/intro-video-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, eq, inArray, like, or } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().replace(/-/g, "").slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

/** A made-up video number and channel number of the right shape, different in every run. */
const video = (n: number) => `${RUN}i${String(n).padStart(2, "0")}`;
const channel = (name: string) => `UC${RUN}${name.padEnd(14, "x").slice(0, 14)}`;
const link = (n: number) => `https://youtu.be/${video(n)}`;

async function main() {
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`This script only runs against a database made for checking (its name must end in "_check"). This one is "${database}".`);

  const { db, schema } = await import("../src/db");
  const I = await import("../src/lib/intro/intro");
  const P = await import("../src/lib/profiles/profiles");
  const { YOUTUBE_INTRO, INTRO } = await import("../src/lib/intro/rules");
  const { closeAccount } = await import("../src/lib/profiles/closing");
  const { refusePost } = await import("../src/lib/posts/sources");
  const { isBlockedEitherWay } = await import("../src/lib/safety/block-check");
  const { TERMS_VERSION } = await import("../src/lib/terms");
  type VideoAnswer = Awaited<ReturnType<typeof I.askYouTubeAboutVideo>>;

  const profiles = schema.hostProfiles;
  const start = new Date();
  const made: string[] = [];

  async function person(name: string) {
    const id = `iv-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `${name} ${RUN}`, email: `introcheck-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: start, termsAcceptedAt: start, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return id;
  }
  const handleOf = (name: string) => `iv${RUN}${name}`.toLowerCase();
  async function host(name: string) {
    const id = await person(name);
    const handle = handleOf(name);
    await db.insert(profiles).values({ userId: id, handle, handleKey: handle, displayName: `Host ${name}`, pricePer15Cents: 0, status: "approved", usConfirmedAt: start });
    // A second confirmed account, so that her YouTube account can be removed or replaced: an approved host keeps one.
    await db.insert(schema.socialAccounts).values({ userId: id, network: "instagram", nameTyped: `iv${RUN}${name}ig`, nameKey: `iv${RUN}${name}ig`, url: "https://example.test/ig", code: "KEEP", codeExpiresAt: new Date(start.getTime() + DAY), confirmedAt: start });
    return id;
  }
  /** She signs in at Google, and Google names her channel: what the return from "Connect my YouTube" calls. */
  const connect = (userId: string, name: string, channelId: string) => P.confirmSocialByLogin({ userId, network: "youtube", accountId: channelId, username: `iv${RUN}${name}` });
  const youtubeAccountOf = async (userId: string) => (await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, "youtube"))))[0];
  const savedOf = async (userId: string) => (await db.select({ key: profiles.introVideoKey, channel: profiles.introVideoChannel, setAt: profiles.introVideoSetAt }).from(profiles).where(eq(profiles.userId, userId)))[0];

  /** The pretend YouTube: what it answers next, and what it was asked. */
  const asked: Array<{ videoKey: string; channelId: string }> = [];
  let next: VideoAnswer = { kind: "ok" };
  let during: (() => Promise<unknown>) | null = null;
  const ask: typeof I.askYouTubeAboutVideo = async (videoKey, channelId) => {
    asked.push({ videoKey, channelId });
    if (during) await during();
    return next;
  };
  const save = async (userId: string, n: number, answer: VideoAnswer = { kind: "ok" }, now?: Date) => {
    next = answer;
    return (await I.saveIntroVideo({ userId, link: link(n), ask, now })).outcome;
  };
  /**
   * What a visitor's page is given. The page's own reading (src/lib/profiles/host-page.ts) can only be loaded by the
   * website itself, so its three steps are taken here one by one, and its own line is looked at below.
   */
  const shownTo = async (viewer: string | null, name: string) => {
    const profile = await P.publicProfile(handleOf(name));
    if (!profile) return null;
    const blocked = viewer ? await isBlockedEitherWay(viewer, profile.userId) : false;
    return blocked ? null : I.introVideoOf(profile.userId);
  };

  /**
   * Whether her own page would offer her "Add my intro video", with the two switches set as said: Connect's own
   * YouTube key (intro videos can be saved) and the YouTube sign-in. Made-up values, put back afterwards.
   */
  const SWITCHES = ["YOUTUBE_API_KEY", "YOUTUBE_SIGN_IN", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "BETTER_AUTH_SECRET", "PUBLIC_APP_URL"] as const;
  const offered = async (userId: string, on: { key: boolean; signIn: boolean }) => {
    const before = SWITCHES.map((name) => process.env[name]);
    Object.assign(process.env, { GOOGLE_CLIENT_ID: "check-only", GOOGLE_CLIENT_SECRET: "check-only", BETTER_AUTH_SECRET: "check-only-check-only-check-only", PUBLIC_APP_URL: "http://localhost:3000" });
    if (on.key) process.env.YOUTUBE_API_KEY = "check-only-key";
    else delete process.env.YOUTUBE_API_KEY;
    if (on.signIn) process.env.YOUTUBE_SIGN_IN = "on";
    else delete process.env.YOUTUBE_SIGN_IN;
    try {
      return await I.canAddIntroVideo(userId);
    } finally {
      SWITCHES.forEach((name, at) => (before[at] === undefined ? delete process.env[name] : (process.env[name] = before[at])));
    }
  };

  try {
    const staff = await person("staff");
    const sam = await person("sam");
    const anna = await host("anna");
    const annaChannel = channel("anna");

    console.log("\nThe page's own reading");
    const hostPage = readFileSync("src/lib/profiles/host-page.ts", "utf8");
    check("a host's page asks for the video only when it is open to everyone and nobody is blocked", hostPage.includes("const introVideo = profile.openToAll && !blocked ? await introVideoOf(profile.userId) : null;"));
    check('"Add my intro video" is asked for her alone, on a page that is open to everyone and shows no video', hostPage.includes("const addIntro = viewer?.id === profile.userId && profile.openToAll && !introVideo ? await canAddIntroVideo(profile.userId) : false;"));
    const page = readFileSync("src/app/h/[handle]/page.tsx", "utf8");
    check("the video stands above every other part of her page, right under her name and accounts", page.indexOf("<IntroVideo ") > page.indexOf("data-socials") && page.indexOf("<IntroVideo ") < page.indexOf("{notice && ("));

    console.log("\nA host without a YouTube channel");
    check("she cannot save a video, and YouTube is not asked", (await save(anna, 1)) === "no_channel" && asked.length === 0);
    check("her Hosting page knows she has no channel", (await I.introVideoForHosting(anna)).channel === null);
    check('her own page offers "Add my intro video" only while she can sign in with YouTube', (await offered(anna, { key: true, signIn: true })) && !(await offered(anna, { key: true, signIn: false })));
    check("and not while intro videos cannot be saved", !(await offered(anna, { key: false, signIn: true })));

    console.log("\nSaving");
    await connect(anna, "anna", annaChannel);
    check('with her channel connected and no video, her own page offers "Add my intro video", the sign-in on or off', (await offered(anna, { key: true, signIn: false })) && (await offered(anna, { key: true, signIn: true })));
    check("and still not while intro videos cannot be saved", !(await offered(anna, { key: false, signIn: true })));
    next = { kind: "ok" };
    check("a link that is no YouTube link is refused before YouTube is asked", (await I.saveIntroVideo({ userId: anna, link: "https://vimeo.com/12345", ask })).outcome === "bad_link" && asked.length === 0);
    check("another channel's video is not saved", (await save(anna, 1, { kind: "other_channel" })) === "other_channel" && (await savedOf(anna)).key === null);
    check("YouTube was asked about that video, with her channel's lasting number", asked.length === 1 && asked[0].videoKey === video(1) && asked[0].channelId === annaChannel);
    check("a video made for kids is not saved", (await save(anna, 1, { kind: "for_kids" })) === "for_kids" && (await savedOf(anna)).key === null);
    check("a video that may not play on other sites is not saved", (await save(anna, 1, { kind: "no_embedding" })) === "no_embedding" && (await savedOf(anna)).key === null);
    check("a private or missing video is not saved", (await save(anna, 1, { kind: "no_video" })) === "no_video" && (await savedOf(anna)).key === null);
    check("an answer that could not be read saves nothing", (await save(anna, 1, { kind: "unavailable" })) === "try_later" && (await savedOf(anna)).key === null);
    check("nothing is shown yet", (await I.introVideoOf(anna)) === null && (await shownTo(null, "anna")) === null);

    check("her own video is saved", (await save(anna, 1)) === "saved");
    const saved = await savedOf(anna);
    check("with its number, her channel's number and the time", saved.key === video(1) && saved.channel === annaChannel && saved.setAt !== null);
    check("a visitor who is not signed in is shown it", (await shownTo(null, "anna")) === video(1));
    check("a signed-in visitor and she herself are shown it", (await shownTo(sam, "anna")) === video(1) && (await shownTo(anna, "anna")) === video(1));
    check("the picture's address finds it by her handle, in any letters", (await I.introVideoByHandle(handleOf("anna").toUpperCase())) === video(1) && (await I.introVideoByHandle("nobody-here")) === null);
    check("her Hosting page shows it as set", (await I.introVideoForHosting(anna)).videoKey === video(1));
    check('with a video, her own page no longer offers "Add my intro video"', !(await offered(anna, { key: true, signIn: true })));
    check("a second video replaces the first", (await save(anna, 2)) === "saved" && (await shownTo(null, "anna")) === video(2));
    check("a video that is refused leaves the one she has", (await save(anna, 3, { kind: "other_channel" })) === "other_channel" && (await shownTo(null, "anna")) === video(2));

    console.log("\nWho is shown it");
    await db.update(profiles).set({ hidden: true }).where(eq(profiles.userId, anna));
    check("a hidden page: not shown, and no picture", (await I.introVideoOf(anna)) === null && (await I.introVideoByHandle(handleOf("anna"))) === null);
    check("she still sees it as set on her Hosting page", (await I.introVideoForHosting(anna)).videoKey === video(2));
    await db.update(profiles).set({ hidden: false }).where(eq(profiles.userId, anna));
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, anna));
    check("a paused account: not shown", (await I.introVideoOf(anna)) === null);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, anna));
    await db.insert(schema.blocks).values({ blockerId: anna, blockedId: sam });
    check("someone she blocked is not shown it; others are", (await shownTo(sam, "anna")) === null && (await shownTo(null, "anna")) === video(2));
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, anna));
    await db.insert(schema.blocks).values({ blockerId: sam, blockedId: anna });
    check("someone who blocked her is not shown it", (await shownTo(sam, "anna")) === null);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, sam));
    check("afterwards it is shown again", (await shownTo(sam, "anna")) === video(2));

    const pia = await host("pia");
    await connect(pia, "pia", channel("pia"));
    await db.update(profiles).set({ status: "pending" }).where(eq(profiles.userId, pia));
    check("a host whose page is not approved yet can save one", (await save(pia, 4)) === "saved" && (await I.introVideoForHosting(pia)).videoKey === video(4));
    check("and it is shown to nobody until her page is", (await I.introVideoOf(pia)) === null);
    await db.update(profiles).set({ status: "approved" }).where(eq(profiles.userId, pia));
    check("approved: it is shown", (await I.introVideoOf(pia)) === video(4));

    console.log("\nHer channel changes");
    await connect(anna, "annatwo", channel("annatwo"));
    check("she connects another channel: the video is off her page in that step", (await I.introVideoOf(anna)) === null && (await shownTo(null, "anna")) === null);
    check("and her Hosting page shows none", (await I.introVideoForHosting(anna)).videoKey === null);
    check("a video saved now is saved for the new channel", (await save(anna, 5)) === "saved" && (await savedOf(anna)).channel === channel("annatwo") && asked.at(-1)?.channelId === channel("annatwo"));
    const account = await youtubeAccountOf(anna);
    await P.removeSocialName(anna, account.id);
    check("she removes her YouTube account: the video is off her page in that step", (await youtubeAccountOf(anna)) === undefined && (await I.introVideoOf(anna)) === null);
    check("the founder's list leaves out a video whose channel is gone", (await savedOf(anna)).key === video(5) && !(await I.allIntroVideos(500)).some((one) => one.hostUserId === anna));
    check("and she cannot save one without a channel", (await save(anna, 5)) === "no_channel");

    await connect(anna, "anna", annaChannel);
    const before = asked.length;
    during = () => connect(anna, "annatwo", channel("annatwo"));
    const raced = await save(anna, 6);
    during = null;
    check("a channel swapped while YouTube answers gets no video", raced === "no_channel" && asked.length === before + 1 && (await savedOf(anna)).key === video(5), raced);
    check("the channel she swapped back to has the video that was saved for it", (await I.introVideoOf(anna)) === video(5));

    console.log('\n"Remove"');
    await connect(anna, "anna", annaChannel);
    check("back on her first channel: that other channel's video is not shown", (await I.introVideoOf(anna)) === null);
    // (Anna has asked ten times within this run's few seconds. Her questions are forgotten here; the ten an hour are checked below.)
    await db.delete(schema.bioChecks).where(eq(schema.bioChecks.userId, anna));
    check("saved again", (await save(anna, 7)) === "saved" && (await shownTo(null, "anna")) === video(7));
    check('"Remove" takes it off', (await I.removeIntroVideo(anna)) === true && (await shownTo(null, "anna")) === null && (await savedOf(anna)).channel === null);
    check("a second press changes nothing", (await I.removeIntroVideo(anna)) === false);
    check('without a video, her own page offers "Add my intro video" again', await offered(anna, { key: true, signIn: false }));
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, anna));
    check("but not while her account is paused: a paused account can save nothing", !(await offered(anna, { key: true, signIn: true })));
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, anna));
    check("afterwards it is offered again", await offered(anna, { key: true, signIn: false }));

    console.log("\nTen questions an hour");
    const ben = await host("ben");
    await connect(ben, "ben", channel("ben"));
    const clock = new Date(start.getTime() + 2 * DAY);
    let outcomes = "";
    for (let n = 0; n < INTRO.savesPerHour; n++) outcomes += `${await save(ben, 10, { kind: "other_channel" }, new Date(clock.getTime() + n * MINUTE))} `;
    check(`the first ${INTRO.savesPerHour} are asked`, outcomes.trim().split(" ").every((one) => one === "other_channel"), outcomes);
    const askedBefore = asked.length;
    check("the next one is not, and she is told to wait", (await save(ben, 10, { kind: "ok" }, new Date(clock.getTime() + 30 * MINUTE))) === "limit" && asked.length === askedBefore && (await savedOf(ben)).key === null);
    check("a link that is no link does not count", (await I.saveIntroVideo({ userId: ben, link: "nothing", ask, now: new Date(clock.getTime() + 31 * MINUTE) })).outcome === "bad_link");
    check("an hour after the first, she can ask again", (await save(ben, 10, { kind: "ok" }, new Date(clock.getTime() + 61 * MINUTE))) === "saved");

    console.log("\nStaff take one off");
    check("not when she has saved another video since", (await I.removeIntroVideoByStaff({ hostUserId: ben, videoKey: video(11), by: staff })) === null && (await I.introVideoOf(ben)) === video(10));
    const listed = (await I.allIntroVideos(500)).filter((one) => one.hostUserId === ben);
    check("the founder's list names it", listed.length === 1 && listed[0].videoKey === video(10) && listed[0].handle === handleOf("ben"));
    const gone = await I.removeIntroVideoByStaff({ hostUserId: ben, videoKey: video(10), by: staff });
    check("staff's \"Remove\" takes it off her page", gone?.videoKey === video(10) && (await I.introVideoOf(ben)) === null);
    const record = await db.select().from(schema.adminActions).where(and(eq(schema.adminActions.adminId, staff), eq(schema.adminActions.targetUserId, ben)));
    check("it is written in the admins' record", record.length === 1 && record[0].action === "intro video removed" && record[0].detail.includes(video(10)));
    const askedThen = asked.length;
    check("that video is never taken again, and YouTube is not asked", (await save(ben, 10, { kind: "ok" }, new Date(clock.getTime() + 3 * DAY))) === "taken_down" && asked.length === askedThen && (await I.introVideoOf(ben)) === null);
    check("another video of hers is", (await save(ben, 12, { kind: "ok" }, new Date(clock.getTime() + 3 * DAY))) === "saved");

    console.log("\nStaff's removal and her posts are one list");
    const cara = await host("cara");
    await connect(cara, "cara", channel("cara"));
    check("Cara's video is saved", (await save(cara, 20)) === "saved" && (await I.introVideoOf(cara)) === video(20));
    // Staff remove it while she is saving the same video again, and YouTube is still answering.
    during = () => I.removeIntroVideoByStaff({ hostUserId: cara, videoKey: video(20), by: staff });
    const savedBack = await save(cara, 20);
    during = null;
    check("a video staff removed while YouTube answered is not saved back", savedBack === "taken_down" && (await savedOf(cara)).key === null && (await I.introVideoOf(cara)) === null);
    // The same video as a post of hers: staff's "Remove" on the intro takes the post down, and "Hide" on a post takes the intro down.
    // (Connecting her channel opened her source for posts already.)
    const [source] = await db.select({ id: schema.postSources.id }).from(schema.postSources).where(eq(schema.postSources.userId, cara));
    const post = async (n: number) => (await db.insert(schema.networkPosts).values({ sourceId: source.id, userId: cara, network: "youtube", itemKey: video(n), words: "A video", publishedAt: start, checkedAt: start, state: "shown" }).returning({ id: schema.networkPosts.id }))[0].id;
    await post(21);
    check("another video of hers is both a post and her intro", (await save(cara, 21)) === "saved");
    await I.removeIntroVideoByStaff({ hostUserId: cara, videoKey: video(21), by: staff });
    check("staff remove the intro: the same video is no longer a post", (await db.select().from(schema.networkPosts).where(eq(schema.networkPosts.itemKey, video(21)))).length === 0);
    const hiddenPost = await post(22);
    check("a third video is both", (await save(cara, 22)) === "saved" && (await I.introVideoOf(cara)) === video(22));
    await refusePost(hiddenPost, staff);
    check("staff hide the post: the same video is no longer her intro", (await I.introVideoOf(cara)) === null && (await I.introVideoForHosting(cara)).videoKey === null && !(await I.allIntroVideos(500)).some((one) => one.hostUserId === cara));

    console.log("\nOur own key refused");
    const later = new Date(clock.getTime() + 5 * DAY);
    const refusedBefore = (await P.refusedBioChecks(later)).find((one) => one.network === YOUTUBE_INTRO)?.count ?? 0;
    check("she is told to try later, and her video stays", (await save(ben, 13, { kind: "refused", code: 403 }, later)) === "try_later" && (await I.introVideoOf(ben)) === video(12));
    check("it is counted for the founder's warning line", ((await P.refusedBioChecks(new Date(later.getTime() + MINUTE))).find((one) => one.network === YOUTUBE_INTRO)?.count ?? 0) === refusedBefore + 1);
    const key = process.env.YOUTUBE_API_KEY;
    delete process.env.YOUTUBE_API_KEY;
    check("without our own key nothing can be saved", I.introVideoOpen() === false && (await I.saveIntroVideo({ userId: ben, link: link(14) })).outcome === "not_open");
    if (key !== undefined) process.env.YOUTUBE_API_KEY = key;

    console.log("\nA channel from the days of a code in the bio");
    const olga = await host("olga");
    await db.insert(schema.socialAccounts).values({ userId: olga, network: "youtube", nameTyped: `iv${RUN}olga`, nameKey: `iv${RUN}olga`, url: "https://example.test/yt", code: "OLD", codeExpiresAt: new Date(start.getTime() + DAY), confirmedAt: start });
    const askedOlga = asked.length;
    check("she is asked to sign in at Google once, and YouTube is not asked", (await save(olga, 15)) === "needs_sign_in" && asked.length === askedOlga);
    const hosting = await I.introVideoForHosting(olga);
    check("her Hosting page knows", hosting.channel?.hasNumber === false && hosting.videoKey === null);

    console.log("\nClosing the account");
    check("Ben's video is shown", (await shownTo(null, "ben")) === video(12));
    await closeAccount({ userId: ben, by: staff });
    const closed = await savedOf(ben);
    check("closed: the video's number is gone with it", closed.key === null && closed.channel === null && closed.setAt === null && (await I.introVideoOf(ben)) === null);
    check("and a closed account saves none", (await save(ben, 16)) !== "saved" && (await savedOf(ben)).key === null);
  } finally {
    // Only what this run made is removed.
    const ids = made;
    if (ids.length > 0) {
      const step = async (label: string, work: () => Promise<unknown>) => work().catch((error) => check(`afterwards: ${label}`, false, String(error).slice(0, 200)));
      await step("posts", () => db.delete(schema.networkPosts).where(inArray(schema.networkPosts.userId, ids)));
      await step("sources", () => db.delete(schema.postSources).where(inArray(schema.postSources.userId, ids)));
      await step("refusals", () => db.delete(schema.postRefusals).where(like(schema.postRefusals.itemKey, `${RUN}i%`)));
      await step("blocks", () => db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
      await step("bio checks", () => db.delete(schema.bioChecks).where(inArray(schema.bioChecks.userId, ids)));
      await step("admin actions", () => db.delete(schema.adminActions).where(or(inArray(schema.adminActions.adminId, ids), inArray(schema.adminActions.targetUserId, ids))));
      await step("emails", () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `introcheck-${RUN}-%`)));
      await step("accounts on networks", () => db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids)));
      await step("weekly hours", () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
      await step("calendars", () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
      await step("host settings", () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
      await step("profiles", () => db.delete(profiles).where(inArray(profiles.userId, ids)));
      await step("sessions", () => db.delete(schema.session).where(inArray(schema.session.userId, ids)));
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
