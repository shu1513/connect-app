/**
 * Testing tool: hosts write short text posts (plans/144-text-posts-by-hosts.md, part 1), against a database made
 * for checking.
 *
 * What it proves. With the founder's switch off: nobody can post, nothing is shown, the host gets no box, and a
 * post that is kept stays kept. With it on: she gets the box and nobody else does; a post is on her page at once,
 * for a visitor who is not signed in, for a signed-in reader and for herself, the newest first, with its line
 * breaks. Each refusal with its sentence: nothing written, too long (with the count), a web address, a refused
 * word; and a refused post is saved nowhere, while ordinary swearing and a date are posted. The fourth post in 24 hours is refused; a deleted post and a post
 * older than 24 hours do not count; six presses at the same moment are counted one after the other. "Delete"
 * deletes for good, and only her own post. A host without the ID check cannot post and her box is greyed. A host
 * whose page is hidden or not approved cannot post. A paused host cannot post, and nothing of hers is shown, to
 * herself either. A host whose posting is stopped reads the sentence with the support address. A reader she
 * blocked, or who blocked her, sees none of her posts. "Take down" needs the founder's few words, hides the post
 * from everyone but her, shows her those words, cannot be deleted by her, and is in the record of staff actions;
 * "Show again" brings it back for everyone and is in the record too. The founder's list holds the posts. Her
 * newest thirty that are shown are the same thirty for her as for everyone, with a post that was taken down
 * beside them. Closing
 * her account deletes her text posts at once, whatever state each is in.
 *
 * It sets the founder's switch for text posts, so it only runs against a database made for checking (its name
 * must end in "_check"), never the shared test database. It makes its own people, removes what it made, and puts
 * the switch back as it was. No Stripe, no running app.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/text-posts-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().replace(/-/g, "").slice(0, 8);
const HOUR = 3_600_000;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`This script sets the founder's switch for text posts, so it only runs against a database made for checking (its name must end in "_check"). This one is "${database}".`);

  const { db, schema } = await import("../src/db");
  const T = await import("../src/lib/posts/text");
  const R = await import("../src/lib/posts/text-rules");
  const { TEXT_WORDS } = await import("../src/lib/posts/words");
  const { closeAccount } = await import("../src/lib/profiles/closing");
  const { switches, setSwitches } = await import("../src/lib/safety/switches");
  const { HOST_ID_WORDS } = await import("../src/lib/safety/identity-words");
  const { SUPPORT_EMAIL, TERMS_VERSION } = await import("../src/lib/terms");
  const { APP_NAME } = await import("../src/lib/home/app-name");

  const posts = schema.textPosts;
  const start = new Date();
  const made: string[] = [];
  const before = await switches();

  async function person(name: string) {
    const id = `tp-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `${name} ${RUN}`, email: `textpostscheck-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: start, termsAcceptedAt: start, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return id;
  }
  /** A host with an approved page. `id`: whether she has passed the ID check. */
  async function host(name: string, options: { id?: boolean; status?: string } = {}) {
    const id = await person(name);
    const handle = `tp${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: id, handle, handleKey: handle, displayName: `Host ${name}`, pricePer15Cents: 0, status: options.status ?? "approved", usConfirmedAt: start });
    if (options.id !== false) await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_textposts_${RUN}_${name}`, status: "verified", adult: true, verifiedName: `Host ${name}`, checkedAt: start });
    return id;
  }
  const keptOf = async (userId: string) => db.select().from(posts).where(eq(posts.userId, userId));
  const wordsOn = async (hostId: string, viewerId: string | null) => (await T.textPostsOnPage(hostId, viewerId)).posts.map((post) => post.words);
  const idsOn = async (hostId: string, viewerId: string | null) => (await T.textPostsOnPage(hostId, viewerId)).posts.map((post) => post.id).join();
  /** Her posts in these states as the database orders them, the newest first, at most a page of them. */
  const newestOf = async (userId: string, states: string[] = ["shown", "cleared"]) =>
    (await db.select({ id: posts.id }).from(posts).where(and(eq(posts.userId, userId), inArray(posts.state, states))).orderBy(desc(posts.createdAt), desc(posts.id)).limit(R.TEXT_POSTS.onPage)).map((post) => post.id).join();
  const why = async (userId: string, typed: string, now?: Date) => {
    const result = await T.writeTextPost(userId, typed, now);
    return result.ok ? "posted" : result.why;
  };
  const said = async (userId: string, typed: string) => {
    const result = await T.writeTextPost(userId, typed);
    return result.ok ? "posted" : T.writeRefusedWords(result);
  };
  const actionsOn = async (postId: string) => (await db.select().from(schema.adminActions).where(eq(schema.adminActions.targetId, postId))).map((row) => `${row.action}|${row.adminId}|${row.targetUserId}|${row.detail}`).sort();

  try {
    const staff = await person("staff");
    const ben = await person("ben");
    const sam = await person("sam");
    const anna = await host("anna");

    // ---------------------------------------------------------------- the founder's switch, born off
    console.log("\nThe founder's switch");
    await setSwitches({ textPosts: false });
    check("off: she cannot post", (await why(anna, "Hello, this is my first post")) === "not_now" && (await keptOf(anna)).length === 0);
    check("off: the sentence she reads", (await said(anna, "Hello")) === TEXT_WORDS.notNow);
    const [early] = await db.insert(posts).values({ userId: anna, words: "Kept while the switch is off", createdAt: new Date(start.getTime() - 30 * HOUR) }).returning();
    const off = await T.textPostsOnPage(anna, anna);
    check("off: nothing is shown, to herself either, and she gets no box", off.posts.length === 0 && off.box === null && (await wordsOn(anna, null)).length === 0 && (await wordsOn(anna, ben)).length === 0);
    await setSwitches({ textPosts: true });
    check("the switch is read back", (await switches()).textPosts === true);
    check("on: the post that was kept is back, nothing was deleted", (await wordsOn(anna, null)).join() === "Kept while the switch is off");
    const own = await T.textPostsOnPage(anna, anna);
    check("on: she gets the box, open, and nobody else gets one", own.box?.idStand === "passed" && (await T.textPostsOnPage(anna, ben)).box === null && (await T.textPostsOnPage(anna, null)).box === null);
    await db.delete(posts).where(eq(posts.id, early.id));

    // ---------------------------------------------------------------- writing
    console.log("\nWriting a post");
    const first = await T.writeTextPost(anna, "  Hello from Anna.\r\n\r\n\r\n\r\nSecond line.  \n");
    check("a post is saved, with its line breaks, a row of empty lines as one", first.ok && (await keptOf(anna))[0]?.words === "Hello from Anna.\n\nSecond line." && (await keptOf(anna))[0]?.state === "shown");
    check("it is on her page at once: for a visitor, for a signed-in reader, for herself", (await wordsOn(anna, null)).length === 1 && (await wordsOn(anna, ben)).length === 1 && (await wordsOn(anna, anna)).length === 1);
    const second = await T.writeTextPost(anna, "A newer post");
    check("the newest stands first", second.ok && (await wordsOn(anna, null)).join("|") === "A newer post|Hello from Anna.\n\nSecond line.");

    console.log("\nEach refusal, with its sentence");
    check("nothing written", (await said(anna, " \n\t ")) === "Write something first." && (await said(anna, "")) === "Write something first.");
    check("too long: the sentence names the count", (await said(anna, "a".repeat(512))) === "A post can be up to 500 characters. This one has 512.");
    check("500 characters are counted as whole characters, and are not too long", (await why(sam, "😀".repeat(500))) === "not_now" && (await said(anna, `${"😀".repeat(500)}!`)) === "A post can be up to 500 characters. This one has 501.");
    check("a web address", (await said(anna, "Book me at example.com today")) === "Your post was not posted. Posts cannot hold web addresses. If yours has none, check that a space follows every full stop.");
    check("a web address in other letters, an email address, four numbers", (await why(anna, "café.com")) === "web_address" && (await why(anna, "write to me@example.org")) === "web_address" && (await why(anna, "192.0.2.1")) === "web_address");
    check("no space after a full stop is refused the same way", (await why(anna, "See you soon.Bye")) === "web_address");
    check("a refused word", (await said(anna, "you are a slut")) === `Your post was not posted. It has words that ${APP_NAME} does not allow. Please take them out and post again.`);
    check("a refused post is saved nowhere", (await keptOf(anna)).length === 2);
    check("someone who is no host cannot post", (await why(ben, "Hello")) === "not_now" && (await keptOf(ben)).length === 0);

    // ---------------------------------------------------------------- three in 24 hours
    console.log("\nThree posts in 24 hours");
    const third = await T.writeTextPost(anna, "The third post. That was fucking great, see you on 17.12.2026. Awww. Thank you!");
    check("the third post goes through: ordinary swearing, a date and \"Awww.\" are posted", third.ok && (await keptOf(anna)).length === 3);
    check("the fourth is refused, with its sentence", (await said(anna, "The fourth post")) === "You have posted 3 times in the last 24 hours. Please try again later." && (await keptOf(anna)).length === 3);
    check("the count comes before the words: a fourth post with a web address reads the same sentence", (await why(anna, "example.com")) === "too_many");

    console.log("\nDelete");
    const thirdId = third.ok ? third.id : "";
    check("someone else cannot delete her post", !(await T.deleteTextPost(ben, thirdId)) && !(await T.deleteTextPost(sam, thirdId)) && (await keptOf(anna)).length === 3);
    check("a number that is no post changes nothing", !(await T.deleteTextPost(anna, "not-a-number")) && !(await T.deleteTextPost(anna, randomUUID())));
    check("she deletes her own post: it is gone for good, for everyone", (await T.deleteTextPost(anna, thirdId)) && (await keptOf(anna)).length === 2 && !(await idsOn(anna, null)).includes(thirdId) && !(await idsOn(anna, anna)).includes(thirdId));
    check("deleting it a second time changes nothing", !(await T.deleteTextPost(anna, thirdId)));
    check("a deleted post does not count: she can post again", (await why(anna, "The third post, fixed")) === "posted");
    // Her three posts become 25 hours old: none counts any more.
    await db.update(posts).set({ createdAt: new Date(Date.now() - 25 * HOUR) }).where(eq(posts.userId, anna));
    check("a post older than 24 hours does not count", (await why(anna, "A post on the next day")) === "posted");
    check("her page shows them all, the newest first", (await wordsOn(anna, null))[0] === "A post on the next day" && (await wordsOn(anna, null)).length === 4 && (await idsOn(anna, null)) === (await newestOf(anna)) && (await idsOn(anna, anna)) === (await newestOf(anna)));
    // One post in the last 24 hours. A second, and then six presses at the same moment for the one place left.
    // (Six connections are opened first, so that the six presses really run side by side.)
    await T.writeTextPost(anna, "The second of today");
    await Promise.all(Array.from({ length: 6 }, () => db.execute(sql`select pg_sleep(0.05)`)));
    const together = await Promise.all(Array.from({ length: 6 }, (_, n) => why(anna, `Pressed at the same moment, ${n}`)));
    check("six presses at the same moment are counted one after the other: one goes through", together.filter((one) => one === "posted").length === 1 && together.filter((one) => one === "too_many").length === 5 && (await keptOf(anna)).length === 6, together.join());

    // ---------------------------------------------------------------- who may post
    console.log("\nWho may post");
    const cara = await host("cara", { id: false });
    check("a host without the ID check cannot post, and reads today's line", (await said(cara, "Hello")) === HOST_ID_WORDS.toUse && HOST_ID_WORDS.toUse === "Confirm who you are to use this." && (await keptOf(cara)).length === 0);
    check("her box is there, greyed", (await T.textPostsOnPage(cara, cara)).box?.idStand === "to_do");
    await db.insert(schema.identityChecks).values({ userId: cara, stripeSessionId: `vs_textposts_${RUN}_cara`, status: "verified", adult: true, verifiedName: "Host cara", checkedAt: new Date() });
    check("once she has passed, she can post", (await why(cara, "Hello from Cara")) === "posted" && (await T.textPostsOnPage(cara, cara)).box?.idStand === "passed");

    const dora = await host("dora", { status: "pending" });
    check("a host whose page is not approved cannot post, and gets no box", (await why(dora, "Hello")) === "not_now" && (await T.textPostsOnPage(dora, dora)).box === null);
    await db.update(schema.hostProfiles).set({ status: "approved", hidden: true }).where(eq(schema.hostProfiles.userId, dora));
    check("a host whose page is hidden cannot post", (await why(dora, "Hello")) === "not_now");
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, dora));
    check("with her page open to everyone she can", (await why(dora, "Hello from Dora")) === "posted");
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, dora));
    check("a page she hid afterwards shows no text post, to herself either", (await wordsOn(dora, null)).length === 0 && (await wordsOn(dora, dora)).length === 0);

    // A paused host.
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, cara));
    const paused = await T.textPostsOnPage(cara, cara);
    check("a paused host cannot post", (await why(cara, "Hello again")) === "not_now" && (await keptOf(cara)).length === 1);
    check("while her account is paused nothing of hers is shown, to herself either, and she gets no box", paused.posts.length === 0 && paused.box === null && (await wordsOn(cara, null)).length === 0 && (await wordsOn(cara, ben)).length === 0);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cara));
    check("with the pause lifted her post is shown again", (await wordsOn(cara, null)).join() === "Hello from Cara");

    // Posting stopped (the step that sets this comes with part 2; writing asks it already).
    await db.update(schema.hostProfiles).set({ textPostsStoppedAt: new Date() }).where(eq(schema.hostProfiles.userId, cara));
    check("a host whose posting is stopped reads the sentence with the support address", (await said(cara, "Hello again")) === `You cannot post at the moment, because two of your posts were removed. Write to us if you think this is a mistake. ${SUPPORT_EMAIL}` && (await keptOf(cara)).length === 1);
    check("her posts stay shown, and nothing else of hers changes", (await wordsOn(cara, null)).length === 1);
    await db.update(schema.hostProfiles).set({ textPostsStoppedAt: null }).where(eq(schema.hostProfiles.userId, cara));

    // ---------------------------------------------------------------- a blocked reader
    console.log("\nA blocked reader");
    await db.insert(schema.blocks).values({ blockerId: anna, blockedId: sam });
    check("a reader she blocked sees none of her posts; others still do", (await wordsOn(anna, sam)).length === 0 && (await wordsOn(anna, ben)).length > 0 && (await wordsOn(anna, anna)).length > 0);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, anna));
    await db.insert(schema.blocks).values({ blockerId: sam, blockedId: anna });
    check("a reader who blocked her sees none either", (await wordsOn(anna, sam)).length === 0);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, sam));
    check("with no block he sees them again", (await wordsOn(anna, sam)).length > 0);

    // ---------------------------------------------------------------- the founder: "Take down" and "Show again"
    console.log("\n\"Take down\" and \"Show again\"");
    const [target] = (await keptOf(anna)).filter((post) => post.words === "A post on the next day");
    const shownBefore = (await wordsOn(anna, null)).length;
    const listed = (await T.allTextPosts()).filter((post) => post.handle === `tp${RUN}anna`);
    check("the founder's list holds her posts, the newest first", listed.length === 6 && listed.map((post) => post.id).join() === (await newestOf(anna)) && listed.every((post) => post.state === "shown"));
    check("\"Take down\" without the few words changes nothing", (await T.takeDownTextPost({ postId: target.id, adminId: staff, note: "  \n " })) === "no_note" && (await keptOf(anna)).find((post) => post.id === target.id)?.state === "shown" && (await actionsOn(target.id)).length === 0);
    check("\"Take down\" on a number that is no post changes nothing", (await T.takeDownTextPost({ postId: randomUUID(), adminId: staff, note: "spam" })) === "gone" && (await T.takeDownTextPost({ postId: "x", adminId: staff, note: "spam" })) === "gone");
    const down = await T.takeDownTextPost({ postId: target.id, adminId: staff, note: " advertising\nanother service " });
    const kept = (await keptOf(anna)).find((post) => post.id === target.id);
    check("\"Take down\": the post is kept, with who decided, when, and the few words", down === "done" && kept?.state === "taken_down" && kept.decidedBy === staff && kept.decidedAt !== null && kept.decidedNote === "advertising another service");
    check("nobody else sees it any more", !(await wordsOn(anna, null)).includes("A post on the next day") && !(await wordsOn(anna, ben)).includes("A post on the next day") && (await wordsOn(anna, null)).length === shownBefore - 1);
    const hers = (await T.textPostsOnPage(anna, anna)).posts.find((post) => post.id === target.id);
    check("she still sees it, with the founder's words", hers?.takenDown === "advertising another service" && `${TEXT_WORDS.takenDown}${hers.takenDown}` === `Removed by ${APP_NAME}: advertising another service` && TEXT_WORDS.onlyYou === "Only you see this.");
    check("her other posts carry no such words", (await T.textPostsOnPage(anna, anna)).posts.filter((post) => post.takenDown !== null).length === 1);
    check("she cannot delete a post the founder took down", !(await T.deleteTextPost(anna, target.id)) && (await keptOf(anna)).some((post) => post.id === target.id));
    check("taking it down a second time changes nothing", (await T.takeDownTextPost({ postId: target.id, adminId: staff, note: "again" })) === "gone" && (await keptOf(anna)).find((post) => post.id === target.id)?.decidedNote === "advertising another service");
    check("the step is in the record of staff actions, with whose post it was", (await actionsOn(target.id)).join() === `text post taken down|${staff}|${anna}|@tp${RUN}anna: advertising another service`);
    check("the founder's list says so", (await T.allTextPosts()).some((post) => post.id === target.id && post.state === "taken_down" && post.note === "advertising another service"));

    const again = await T.showTextPostAgain({ postId: target.id, adminId: staff });
    const cleared = (await keptOf(anna)).find((post) => post.id === target.id);
    check("\"Show again\": everyone sees it again, and the few words are gone", again && cleared?.state === "cleared" && cleared.decidedNote === null && cleared.decidedBy === staff && (await wordsOn(anna, null)).includes("A post on the next day") && (await T.textPostsOnPage(anna, anna)).posts.every((post) => post.takenDown === null));
    check("it stands where it stood: the newest first", (await wordsOn(anna, ben)).length === shownBefore && (await idsOn(anna, ben)) === (await newestOf(anna)) && (await idsOn(anna, ben)).split(",").indexOf(target.id) === 2);
    check("\"Show again\" on a post that is shown changes nothing", !(await T.showTextPostAgain({ postId: target.id, adminId: staff })) && !(await T.showTextPostAgain({ postId: randomUUID(), adminId: staff })));
    check("both steps are in the record of staff actions", (await actionsOn(target.id)).join("\n") === [`text post shown again|${staff}|${anna}|@tp${RUN}anna`, `text post taken down|${staff}|${anna}|@tp${RUN}anna: advertising another service`].join("\n"));
    check("a post shown again can be taken down again, and deleted by her once it is shown", (await T.takeDownTextPost({ postId: target.id, adminId: staff, note: "spam" })) === "done" && (await T.showTextPostAgain({ postId: target.id, adminId: staff })) && (await T.deleteTextPost(anna, target.id)));

    // ---------------------------------------------------------------- her page holds her newest thirty
    await db.insert(posts).values(Array.from({ length: R.TEXT_POSTS.onPage + 5 }, (_, n) => ({ userId: dora, words: `Old post ${n}`, createdAt: new Date(start.getTime() - (n + 30) * HOUR) })));
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, dora));
    check("her page shows her newest thirty text posts", (await wordsOn(dora, null)).length === R.TEXT_POSTS.onPage && (await wordsOn(dora, null))[0] === "Hello from Dora" && (await idsOn(dora, null)) === (await newestOf(dora)) && (await idsOn(dora, dora)) === (await newestOf(dora)));
    // One of her newest is taken down. Everyone now sees the thirty-first; so must she, or she could not delete it.
    const [doraNewest] = (await newestOf(dora)).split(",");
    await T.takeDownTextPost({ postId: doraNewest, adminId: staff, note: "spam" });
    const forAll = await idsOn(dora, null);
    const forHer = (await T.textPostsOnPage(dora, dora)).posts;
    check("with one taken down, everyone sees the next thirty", forAll === (await newestOf(dora)) && !forAll.includes(doraNewest) && forAll.split(",").length === R.TEXT_POSTS.onPage);
    check("she sees those same thirty, and the one taken down beside them, in its place by time", forHer.length === R.TEXT_POSTS.onPage + 1 && forHer[0].id === doraNewest && forHer[0].takenDown === "spam" && forHer.slice(1).map((post) => post.id).join() === forAll);

    // ---------------------------------------------------------------- closing an account
    console.log("\nClosing an account");
    const [toTakeDown] = await keptOf(anna);
    await T.takeDownTextPost({ postId: toTakeDown.id, adminId: staff, note: "spam" });
    check("before: she has posts that are shown and one that is taken down", (await keptOf(anna)).some((post) => post.state === "taken_down") && (await keptOf(anna)).some((post) => post.state === "shown"));
    await closeAccount({ userId: anna, by: staff });
    check("the account is closed: her text posts are deleted at once, whatever state each is in", (await keptOf(anna)).length === 0 && (await wordsOn(anna, null)).length === 0);
    check("a closed account cannot post", (await why(anna, "Hello")) === "not_now");
    check("another host's posts are not touched", (await keptOf(cara)).length === 1 && (await keptOf(dora)).length === R.TEXT_POSTS.onPage + 6 && (await keptOf(dora)).some((post) => post.state === "taken_down"));
    await closeAccount({ userId: dora, by: dora, byOwner: true });
    check("an account its owner deletes: her text posts are deleted at once, the one taken down too", (await keptOf(dora)).length === 0);
  } finally {
    // Only what this run made is removed, and the founder's switch is put back.
    await setSwitches({ textPosts: before.textPosts }).catch((error) => check("afterwards: the founder's switch for text posts is put back", false, String(error)));
    const ids = made;
    if (ids.length > 0) {
      const step = async (label: string, work: () => Promise<unknown>) => work().catch((error) => check(`afterwards: ${label}`, false, String(error).slice(0, 200)));
      await step("text posts", () => db.delete(posts).where(or(inArray(posts.userId, ids), inArray(posts.decidedBy, ids))));
      await step("blocks", () => db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
      await step("admin actions", () => db.delete(schema.adminActions).where(or(inArray(schema.adminActions.adminId, ids), inArray(schema.adminActions.targetUserId, ids))));
      await step("emails", () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `textpostscheck-${RUN}-%`)));
      await step("ID claims", () => db.delete(schema.idClaims).where(inArray(schema.idClaims.userId, ids)));
      await step("ID checks", () => db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)));
      await step("weekly hours", () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
      await step("calendars", () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
      await step("host settings", () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
      await step("profiles", () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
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
