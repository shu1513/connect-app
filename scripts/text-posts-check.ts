/**
 * Testing tool: hosts write short text posts (plans/144-text-posts-by-hosts.md, parts 1 and 2), against a database
 * made for checking.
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
 * "Restore" brings it back for everyone and is in the record too. The founder's list holds the posts. Her
 * newest thirty that are shown are the same thirty for her as for everyone, with a post that was taken down
 * beside them. Closing
 * her account deletes her text posts at once, whatever state each is in.
 *
 * Part 2. A report about a text post names its host, keeps the post's words, and blocks nobody. Two people do not
 * hide a post and three do, when their reports are within 7 days; three sent at the same moment do; one person twice counts once; an account made today,
 * a paused one and a closed one do not count, nor a report the team has closed; she sees a hidden post greyed and
 * cannot delete it; a blocked person, she herself, and anyone while the switch is off cannot report. After "Show
 * again" more reports do not hide. "Delete" on a reported post hides and keeps it, with "Let it go" and "Take
 * down"; a post nobody reported, or reported only before the founder's last decision, is deleted for good. The
 * second "Take down" stops her posting and nothing else; "Let her post again"; "Restore" undoes the stop. A
 * report that reaches the post's lock after it stopped being shown is not written. A post she deleted while it was
 * reported does not count toward her three a day. Closing an account deletes her posts in every state and the stop. And
 * the founder's rule (F7): five customers who each paid her for a call report one of her text posts, none is
 * counted, the round does not pause her, and a sixth report, about her page, counts as one.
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
import { readFileSync } from "node:fs";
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
  const PR = await import("../src/lib/posts/rules");
  const { TEXT_WORDS } = await import("../src/lib/posts/words");
  const { closeAccount } = await import("../src/lib/profiles/closing");
  const { switches, setSwitches } = await import("../src/lib/safety/switches");
  const { HOST_ID_WORDS } = await import("../src/lib/safety/identity-words");
  const { SUPPORT_EMAIL, TERMS_VERSION } = await import("../src/lib/terms");
  const { APP_NAME } = await import("../src/lib/home/app-name");
  const { createReport, closeReport, ReportError } = await import("../src/lib/safety/reports");
  const { ABOUT_A_POST, reportNotice } = await import("../src/lib/safety/report-words");
  const { countedReporters, reportFacts, runAutoPauses } = await import("../src/lib/safety/auto-pause");

  const posts = schema.textPosts;
  const start = new Date();
  const made: string[] = [];
  const calls: string[] = [];
  const before = await switches();

  /** `daysOld`: how long ago the account was made. Only a reporter whose account is at least 3 days old counts toward the three. */
  async function person(name: string, daysOld = 0) {
    const id = `tp-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `${name} ${RUN}`, email: `textpostscheck-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: start, termsAcceptedAt: start, termsVersion: TERMS_VERSION, timeZone: "America/New_York", createdAt: new Date(start.getTime() - daysOld * 24 * HOUR) });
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
  /**
   * Her page as a person reads it to its end: the first six, then "Show more" pressed until the button is gone, the
   * way the page does it (the reading, then the cut, then on from the last post's moment and number). Each view is
   * kept. `between`: something that happens after a view was read, before the next press.
   */
  type Shown = Awaited<ReturnType<typeof T.textPostsOnPage>>["posts"];
  async function presses(hostId: string, viewerId: string | null, between?: (press: number, shown: Shown) => Promise<unknown>): Promise<Shown[]> {
    const views: Shown[] = [];
    let after: ReturnType<typeof PR.readAfter> = null;
    for (let press = 0; press < 50; press++) {
      const read = await T.textPostsOnPage(hostId, viewerId, after);
      const cut = PR.pagePosts(read.posts.map((post) => ({ ...post, at: post.createdAt })), after);
      views.push(cut.shown);
      if (!cut.next) return views;
      await between?.(press, cut.shown);
      after = PR.readAfter(cut.next);
    }
    throw new Error("\"Show more\" never came to an end");
  }
  /** Every post on her page for this person, after the last press. */
  const allOn = async (hostId: string, viewerId: string | null) => (await presses(hostId, viewerId)).at(-1) ?? [];
  const wordsOn = async (hostId: string, viewerId: string | null) => (await allOn(hostId, viewerId)).map((post) => post.words);
  const idsOn = async (hostId: string, viewerId: string | null) => (await allOn(hostId, viewerId)).map((post) => post.id).join();
  /** Her posts in these states as the database orders them, the newest first: all of them. */
  const newestOf = async (userId: string, states: string[] = ["shown", "cleared"]) =>
    (await db.select({ id: posts.id }).from(posts).where(and(eq(posts.userId, userId), inArray(posts.state, states))).orderBy(desc(posts.createdAt), desc(posts.id))).map((post) => post.id).join();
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
    check("off: no line to write in on her home page", (await T.writeLineOnHome(anna)) === null);
    await setSwitches({ textPosts: true });
    check("the switch is read back", (await switches()).textPosts === true);
    check("on: the post that was kept is back, nothing was deleted", (await wordsOn(anna, null)).join() === "Kept while the switch is off");
    const own = await T.textPostsOnPage(anna, anna);
    check("on: she gets the box, open, and nobody else gets one", own.box?.idStand === "passed" && (await T.textPostsOnPage(anna, ben)).box === null && (await T.textPostsOnPage(anna, null)).box === null);
    const line = await T.writeLineOnHome(anna);
    check("on: her home page has the line she writes in, with her name and the way to her page; someone who is no host has none", line?.name === "Host anna" && line.handle === `tp${RUN}anna` && line.photoId === null && (await T.writeLineOnHome(ben)) === null);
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
    check("someone else cannot delete her post", (await T.deleteTextPost(ben, thirdId)) === "no" && (await T.deleteTextPost(sam, thirdId)) === "no" && (await keptOf(anna)).length === 3);
    check("a number that is no post changes nothing", (await T.deleteTextPost(anna, "not-a-number")) === "no" && (await T.deleteTextPost(anna, randomUUID())) === "no");
    check("she deletes her own post: it is gone for good, for everyone", (await T.deleteTextPost(anna, thirdId)) === "deleted" && (await keptOf(anna)).length === 2 && !(await idsOn(anna, null)).includes(thirdId) && !(await idsOn(anna, anna)).includes(thirdId));
    check("deleting it a second time changes nothing", (await T.deleteTextPost(anna, thirdId)) === "no");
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
    check("her home page has no line, not a greyed one either", (await T.writeLineOnHome(cara)) === null);
    await db.insert(schema.identityChecks).values({ userId: cara, stripeSessionId: `vs_textposts_${RUN}_cara`, status: "verified", adult: true, verifiedName: "Host cara", checkedAt: new Date() });
    check("once she has passed, she can post, and her home page has the line", (await why(cara, "Hello from Cara")) === "posted" && (await T.textPostsOnPage(cara, cara)).box?.idStand === "passed" && (await T.writeLineOnHome(cara)) !== null);

    const dora = await host("dora", { status: "pending" });
    check("a host whose page is not approved cannot post, and gets no box, on her home page either", (await why(dora, "Hello")) === "not_now" && (await T.textPostsOnPage(dora, dora)).box === null && (await T.writeLineOnHome(dora)) === null);
    await db.update(schema.hostProfiles).set({ status: "approved", hidden: true }).where(eq(schema.hostProfiles.userId, dora));
    check("a host whose page is hidden cannot post, and has no line on her home page", (await why(dora, "Hello")) === "not_now" && (await T.writeLineOnHome(dora)) === null);
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, dora));
    check("with her page open to everyone she can", (await why(dora, "Hello from Dora")) === "posted");
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, dora));
    check("a page she hid afterwards shows no text post, to herself either", (await wordsOn(dora, null)).length === 0 && (await wordsOn(dora, dora)).length === 0);

    // A paused host.
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, cara));
    const paused = await T.textPostsOnPage(cara, cara);
    check("a paused host cannot post, and has no line on her home page", (await why(cara, "Hello again")) === "not_now" && (await keptOf(cara)).length === 1 && (await T.writeLineOnHome(cara)) === null);
    check("while her account is paused nothing of hers is shown, to herself either, and she gets no box", paused.posts.length === 0 && paused.box === null && (await wordsOn(cara, null)).length === 0 && (await wordsOn(cara, ben)).length === 0);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cara));
    check("with the pause lifted her post is restored, and the line on her home page", (await wordsOn(cara, null)).join() === "Hello from Cara" && (await T.writeLineOnHome(cara)) !== null);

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

    // ---------------------------------------------------------------- the founder: "Take down" and "Restore"
    console.log("\n\"Take down\" and \"Restore\"");
    const [target] = (await keptOf(anna)).filter((post) => post.words === "A post on the next day");
    const shownBefore = (await wordsOn(anna, null)).length;
    // (Asked without the list's limit of 50, so that other posts in the database cannot push hers out of it.)
    const listed = (await T.allTextPosts(10_000)).filter((post) => post.handle === `tp${RUN}anna`);
    check("the founder's list holds her posts, the newest first", listed.length === 6 && listed.map((post) => post.id).join() === (await newestOf(anna)) && listed.every((post) => post.state === "shown"));
    check("\"Take down\" without the few words changes nothing", (await T.takeDownTextPost({ postId: target.id, adminId: staff, note: "  \n " })) === "no_note" && (await keptOf(anna)).find((post) => post.id === target.id)?.state === "shown" && (await actionsOn(target.id)).length === 0);
    check("\"Take down\" on a number that is no post changes nothing", (await T.takeDownTextPost({ postId: randomUUID(), adminId: staff, note: "spam" })) === "gone" && (await T.takeDownTextPost({ postId: "x", adminId: staff, note: "spam" })) === "gone");
    const down = await T.takeDownTextPost({ postId: target.id, adminId: staff, note: " advertising\nanother service " });
    const kept = (await keptOf(anna)).find((post) => post.id === target.id);
    check("\"Take down\": the post is kept, with who decided, when, and the few words", down === "done" && kept?.state === "taken_down" && kept.decidedBy === staff && kept.decidedAt !== null && kept.decidedNote === "advertising another service");
    check("nobody else sees it any more", !(await wordsOn(anna, null)).includes("A post on the next day") && !(await wordsOn(anna, ben)).includes("A post on the next day") && (await wordsOn(anna, null)).length === shownBefore - 1);
    const hers = (await allOn(anna, anna)).find((post) => post.id === target.id);
    check("she still sees it, with the founder's words", hers?.takenDown === "advertising another service" && `${TEXT_WORDS.takenDown}${hers.takenDown}` === `Removed by ${APP_NAME}: advertising another service` && TEXT_WORDS.onlyYou === "Only you see this.");
    check("her other posts carry no such words", (await allOn(anna, anna)).filter((post) => post.takenDown !== null).length === 1);
    check("she cannot delete a post the founder took down", (await T.deleteTextPost(anna, target.id)) === "no" && (await keptOf(anna)).some((post) => post.id === target.id));
    check("taking it down a second time changes nothing", (await T.takeDownTextPost({ postId: target.id, adminId: staff, note: "again" })) === "gone" && (await keptOf(anna)).find((post) => post.id === target.id)?.decidedNote === "advertising another service");
    check("the step is in the record of staff actions, with whose post it was", (await actionsOn(target.id)).join() === `text post taken down|${staff}|${anna}|@tp${RUN}anna: advertising another service`);
    check("it is among the posts that are taken down, with the founder's words, and not among the newest that are shown", (await T.textPostsTakenDown()).some((post) => post.id === target.id && post.state === "taken_down" && post.note === "advertising another service") && !(await T.allTextPosts(10_000)).some((post) => post.id === target.id));

    const again = await T.showTextPostAgain({ postId: target.id, adminId: staff });
    const cleared = (await keptOf(anna)).find((post) => post.id === target.id);
    check("\"Restore\": everyone sees it again, and the few words are gone", again === "shown" && cleared?.state === "cleared" && cleared.decidedNote === null && cleared.decidedBy === staff && (await wordsOn(anna, null)).includes("A post on the next day") && (await allOn(anna, anna)).every((post) => post.takenDown === null));
    check("it stands where it stood: the newest first", (await wordsOn(anna, ben)).length === shownBefore && (await idsOn(anna, ben)) === (await newestOf(anna)) && (await idsOn(anna, ben)).split(",").indexOf(target.id) === 2);
    check("\"Restore\" on a post that is shown changes nothing", !(await T.showTextPostAgain({ postId: target.id, adminId: staff })) && !(await T.showTextPostAgain({ postId: randomUUID(), adminId: staff })));
    check("both steps are in the record of staff actions", (await actionsOn(target.id)).join("\n") === [`text post restored|${staff}|${anna}|@tp${RUN}anna`, `text post taken down|${staff}|${anna}|@tp${RUN}anna: advertising another service`].join("\n"));
    check("a post restored can be taken down again, and deleted by her once it is shown", (await T.takeDownTextPost({ postId: target.id, adminId: staff, note: "spam" })) === "done" && (await T.showTextPostAgain({ postId: target.id, adminId: staff })) === "shown" && (await T.deleteTextPost(anna, target.id)) === "deleted");

    // ================================================================ part 2: "Report", three reports hide, two strikes
    console.log("\n\"Report\" under a text post");
    const erin = await host("erin");
    const erinHandle = `tp${RUN}erin`;
    // Six readers whose accounts are ten days old, and one made today.
    const [r1, r2, r3, r4, r5, r6] = await Promise.all(["r1", "r2", "r3", "r4", "r5", "r6"].map((name) => person(name, 10)));
    const young = await person("young");
    /** A post of hers, put straight into the table: "Post" takes three in 24 hours. */
    const post = async (userId: string, words: string, state = "shown", hoursAgo = 1) => (await db.insert(posts).values({ userId, words, state, createdAt: new Date(Date.now() - hoursAgo * HOUR) }).returning())[0].id;
    const stateOf = async (postId: string) => (await db.select({ state: posts.state }).from(posts).where(eq(posts.id, postId)))[0]?.state ?? "gone";
    const reportPost = (reporterId: string, postId: string) => createReport({ reporterId, context: R.TEXT_POST_PLACE, contextId: postId, reason: "other", text: "check", now: new Date() });
    /** What the reporter is told when a report is not taken; "taken" when it was. */
    const refusal = (work: Promise<unknown>) => work.then(() => "taken", (error) => (error instanceof ReportError ? error.message : `error: ${String(error).slice(0, 120)}`));
    const reportsOn = async (postId: string) => db.select().from(schema.reports).where(and(eq(schema.reports.context, R.TEXT_POST_PLACE), eq(schema.reports.contextId, postId)));
    const hersOf = async (hostId: string, postId: string) => (await allOn(hostId, hostId)).find((one) => one.id === postId);
    const stoppedAt = async (hostId: string) => (await db.select({ at: schema.hostProfiles.textPostsStoppedAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)))[0]?.at ?? null;
    /** What the report's own step finds under the post's lock: whether a report may still be written about it. */
    const held = (postId: string, hostId: string) => db.transaction((tx) => T.holdTextPost(tx, postId, hostId));
    const staffLines = async (hostId: string) => (await db.select().from(schema.adminActions).where(eq(schema.adminActions.targetUserId, hostId))).map((row) => `${row.action}|${row.detail}`).sort();

    const p1 = await post(erin, "A post that three people report.\nIts second line.");
    // (The number is sent in capitals: the report names the post by its own number, as the database spells it.)
    const one = await reportPost(r1, p1.toUpperCase());
    const [saved] = await reportsOn(p1);
    const kept1 = saved ? (JSON.parse(saved.snapshot) as { textPost?: { id?: string; words?: string } }).textPost : undefined;
    check("the place of a text post is in the list of reports about a post", ABOUT_A_POST.includes(R.TEXT_POST_PLACE) && R.TEXT_POST_PLACE === "textpost");
    check("a report about a text post names its host and keeps the post's words as they were", saved?.reportedId === erin && saved.reporterId === r1 && saved.status === "open" && kept1?.id === p1 && kept1.words === "A post that three people report.\nIts second line.");
    check("it blocks nobody, and the thank-you promises no block", one.block === "none" && (await idsOn(erin, r1)).includes(p1) && reportNotice(one).notice === `Thank you. Your report is R-${one.reference}. We will look at it.` && (await db.select().from(schema.blocks).where(eq(schema.blocks.blockerId, r1))).length === 0);
    await reportPost(r2, p1);
    check("two people do not hide a post", (await stateOf(p1)) === "shown" && (await idsOn(erin, null)).includes(p1));
    await reportPost(r1, p1);
    check("one person twice counts once: three reports from two people do not hide it", (await stateOf(p1)) === "shown" && (await reportsOn(p1)).length === 3);
    await reportPost(young, p1);
    check("an account made today does not count: its report reaches the founder, and the post stays", (await stateOf(p1)) === "shown" && (await reportsOn(p1)).some((row) => row.reporterId === young));
    const pausedOne = await person("pausedone", 10);
    const closedOne = await person("closedone", 10);
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, pausedOne));
    await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, closedOne));
    await reportPost(pausedOne, p1);
    check("nor does a paused account", (await stateOf(p1)) === "shown" && (await reportsOn(p1)).length === 5);
    check("nor a closed one", (await refusal(reportPost(closedOne, p1))) === "taken" && (await stateOf(p1)) === "shown" && (await reportsOn(p1)).length === 6);
    // The line of 3 days itself: an account one hour younger does not count, one an hour older does.
    const pLine = await post(erin, "A post for the line of three days.");
    await reportPost(r1, pLine);
    await reportPost(r2, pLine);
    await reportPost(await person("almost3", 3 - 1 / 24), pLine);
    check("an account 3 days less an hour old does not count", (await stateOf(pLine)) === "shown");
    await reportPost(await person("just3", 3 + 1 / 24), pLine);
    check("an account 3 days and an hour old does", (await stateOf(pLine)) === "waiting");
    await reportPost(r3, p1);
    check("the third person hides it: nobody sees it any more", (await stateOf(p1)) === "waiting" && !(await idsOn(erin, null)).includes(p1) && !(await idsOn(erin, ben)).includes(p1) && !(await idsOn(erin, r3)).includes(p1));
    const hidden = await hersOf(erin, p1);
    check("she sees it greyed, with the sentence that the team is looking", hidden?.waiting === true && hidden.takenDown === null && TEXT_WORDS.waiting === "Not shown. Our team is looking at this post.");
    check("she cannot delete a post that three reports have hidden", (await T.deleteTextPost(erin, p1)) === "no" && (await stateOf(p1)) === "waiting");
    check("a post that is hidden cannot be reported any more", (await refusal(reportPost(r4, p1))) === "Post not found." && (await reportsOn(p1)).length === 7);
    const waits = (await T.textPostsWaiting()).find((row) => row.id === p1);
    check("it waits for the founder, with its open reports counted, and is not among the newest posts", waits?.state === "waiting" && waits.reports === 7 && waits.handle === erinHandle && !(await T.allTextPosts(10_000)).some((row) => row.id === p1));
    check("where the reported post stands is read for its reports", (await T.textPostStates([p1, randomUUID(), "x"])).get(p1) === "waiting" && (await T.textPostStates([p1, randomUUID(), "x"])).size === 1);

    console.log("\n\"Restore\" on a hidden post");
    check("\"Restore\": everyone sees it again", (await T.showTextPostAgain({ postId: p1, adminId: staff })) === "shown" && (await stateOf(p1)) === "cleared" && (await idsOn(erin, null)).includes(p1) && (await hersOf(erin, p1))?.waiting === false && !(await T.textPostsWaiting()).some((row) => row.id === p1));
    await reportPost(r4, p1);
    check("after \"Restore\" more reports do not hide it", (await stateOf(p1)) === "cleared" && (await reportsOn(p1)).filter((row) => row.status === "open").length === 8 && (await idsOn(erin, null)).includes(p1));

    console.log("\n\"Delete\" on a reported post");
    check("\"Delete\" on a post restored, with a report made since: it is hidden and kept", (await T.deleteTextPost(erin, p1)) === "kept" && (await stateOf(p1)) === "withdrawn" && TEXT_WORDS.removedKept === "Your post is no longer shown. Our team still has to look at it.");
    check("nobody sees it, she neither, and it waits for the founder", !(await idsOn(erin, null)).includes(p1) && !(await idsOn(erin, erin)).includes(p1) && (await T.textPostsWaiting()).find((row) => row.id === p1)?.state === "withdrawn");
    check("she cannot delete it a second time, and \"Restore\" is not for a post she deleted", (await T.deleteTextPost(erin, p1)) === "no" && (await T.showTextPostAgain({ postId: p1, adminId: staff })) === false && (await stateOf(p1)) === "withdrawn");
    check("\"Let it go\": it is deleted for good, counts as no strike, and is in the record", (await T.letTextPostGo({ postId: p1, adminId: staff })) && (await stateOf(p1)) === "gone" && (await stoppedAt(erin)) === null && (await staffLines(erin)).includes(`text post let go|@${erinHandle}`));
    check("\"Let it go\" a second time, or on a number that is no post, changes nothing", !(await T.letTextPostGo({ postId: p1, adminId: staff })) && !(await T.letTextPostGo({ postId: randomUUID(), adminId: staff })));
    check("\"Let it go\" on a post she did not delete changes nothing: one hidden by three reports stays", !(await T.letTextPostGo({ postId: pLine, adminId: staff })) && (await stateOf(pLine)) === "waiting");
    check("the reports about it still hold its words", (await reportsOn(p1)).length === 8 && (await reportsOn(p1)).every((row) => (JSON.parse(row.snapshot) as { textPost?: { words?: string } }).textPost?.words?.startsWith("A post that three people report.")));

    const p2 = await post(erin, "Reported once, then deleted by her.");
    await reportPost(r5, p2);
    check("\"Delete\" on a post with one open report: hidden and kept", (await T.deleteTextPost(erin, p2)) === "kept" && (await stateOf(p2)) === "withdrawn" && !(await idsOn(erin, null)).includes(p2));
    check("a report that reaches the post's lock after her \"Delete\" is not written", !(await held(p2, erin)) && (await held(randomUUID(), erin)) === false);
    check("\"Take down\" on it is a strike she reads on her page", (await T.takeDownTextPost({ postId: p2, adminId: staff, note: "spam" })) === "done" && (await stateOf(p2)) === "taken_down" && (await hersOf(erin, p2))?.takenDown === "spam" && (await stoppedAt(erin)) === null);
    const p3 = await post(erin, "Nobody reported this one.");
    check("\"Let it go\" on a post that is shown changes nothing", !(await T.letTextPostGo({ postId: p3, adminId: staff })) && (await stateOf(p3)) === "shown");
    check("a post nobody reported is still deleted for good", (await T.deleteTextPost(erin, p3)) === "deleted" && (await stateOf(p3)) === "gone");
    // A post she deleted while it was reported does not use up one of her three posts of the day (M6).
    const hedy = await host("hedy");
    const hedyPosts = [await T.writeTextPost(hedy, "Hedy's first"), await T.writeTextPost(hedy, "Hedy's second"), await T.writeTextPost(hedy, "Hedy's third")];
    const hedyThird = hedyPosts[2].ok ? hedyPosts[2].id : "";
    await reportPost(r2, hedyThird);
    check("a post she deleted while it was reported does not count toward her three: she writes it again at once", (await why(hedy, "Hedy's fourth")) === "too_many" && (await T.deleteTextPost(hedy, hedyThird)) === "kept" && (await why(hedy, "Hedy's third, written again")) === "posted" && (await why(hedy, "Hedy's fourth")) === "too_many");
    const p4 = await post(erin, "Reported, hidden by three, restored, then deleted.");
    for (const reporter of [r4, r5, r6]) await reportPost(reporter, p4);
    check("three reports hide it; restored, with no report since, she deletes it for good", (await stateOf(p4)) === "waiting" && (await T.showTextPostAgain({ postId: p4, adminId: staff })) === "shown" && (await T.deleteTextPost(erin, p4)) === "deleted" && (await stateOf(p4)) === "gone");
    const p5 = await post(erin, "Reported, and the team closed the report.");
    await reportPost(r6, p5);
    await closeReport({ reportId: (await reportsOn(p5))[0].id, adminId: staff, note: "check: nothing wrong" });
    check("a report the team has closed does not keep a post: it is deleted for good", (await T.deleteTextPost(erin, p5)) === "deleted");
    const p6 = await post(erin, "Two open reports and one closed.");
    await reportPost(r4, p6);
    await reportPost(r5, p6);
    await closeReport({ reportId: (await reportsOn(p6)).find((row) => row.reporterId === r4)!.id, adminId: staff, note: "check: nothing wrong" });
    await reportPost(r6, p6);
    check("nor does a closed report count toward the three", (await stateOf(p6)) === "shown" && (await reportsOn(p6)).length === 3);

    // The three must report within 7 days (the founder, 17 December 2026). Two reports that are 8 days old and one of
    // today do not hide a post; with one that is 6 days old and one more of today, three are within 7 days.
    console.log("\nThree reports within 7 days");
    const [w1, w2, w3, w4, w5] = await Promise.all(["w1", "w2", "w3", "w4", "w5"].map((name) => person(name, 20)));
    const pWeek = await post(erin, "Reported twice, eight days ago.");
    const oldReport = (reporterId: string, daysAgo: number) => db.insert(schema.reports).values({ reporterId, reportedId: erin, context: R.TEXT_POST_PLACE, contextId: pWeek, reason: "other", text: "check", createdAt: new Date(Date.now() - daysAgo * 24 * HOUR) });
    await oldReport(w1, 8);
    await oldReport(w2, 8);
    await reportPost(w3, pWeek);
    check("two reports 8 days old and one of today do not hide a post", (await stateOf(pWeek)) === "shown" && (await reportsOn(pWeek)).length === 3 && R.TEXT_POSTS.reportsWithinDays === 7);
    check("the founder's row still counts every open report, whatever its age", (await T.allTextPosts(10_000)).find((row) => row.id === pWeek)?.reports === 3);
    await oldReport(w4, 6);
    await reportPost(w5, pWeek);
    check("a third report within 7 days hides it", (await stateOf(pWeek)) === "waiting" && (await reportsOn(pWeek)).length === 5);
    const pOld = await post(erin, "Reported once, eight days ago, then deleted by her.");
    await db.insert(schema.reports).values({ reporterId: w1, reportedId: erin, context: R.TEXT_POST_PLACE, contextId: pOld, reason: "other", text: "check", createdAt: new Date(Date.now() - 8 * 24 * HOUR) });
    check("\"Delete\" keeps a post with an open report however old the report is", (await T.deleteTextPost(erin, pOld)) === "kept" && (await stateOf(pOld)) === "withdrawn");

    console.log("\nThree reports at the same moment");
    // Five posts, one after the other, each reported by the same three people at the same moment. Without the post's
    // lock each of the three counts only itself, and the post stays. (Connections are opened first, so that the
    // three reports really run side by side.)
    const [s1, s2, s3] = await Promise.all(["s1", "s2", "s3"].map((name) => person(name, 10)));
    await Promise.all(Array.from({ length: 6 }, () => db.execute(sql`select pg_sleep(0.05)`)));
    const atOnce: string[] = [];
    for (const n of ["one", "two", "three", "four", "five"]) {
      const postId = await post(erin, `Reported by three at the same moment, ${n}.`);
      await Promise.all([s1, s2, s3].map((reporter) => reportPost(reporter, postId)));
      atOnce.push(postId);
    }
    const after = await Promise.all(atOnce.map(stateOf));
    check("three reports sent at the same moment hide the post, every time", after.every((state) => state === "waiting"), after.join());

    console.log("\nWho cannot report");
    const p7 = await post(erin, "A post for those who cannot report it.");
    await db.insert(schema.blocks).values({ blockerId: erin, blockedId: r1 });
    check("someone she blocked cannot report her post", (await refusal(reportPost(r1, p7))) === "Post not found.");
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, erin));
    await db.insert(schema.blocks).values({ blockerId: r1, blockedId: erin });
    check("nor someone who blocked her", (await refusal(reportPost(r1, p7))) === "Post not found.");
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, r1));
    check("she cannot report her own post", (await refusal(reportPost(erin, p7))) === "You cannot report yourself.");
    check("a number that is no post is refused", (await refusal(reportPost(r1, randomUUID()))) === "Post not found." && (await refusal(reportPost(r1, "x"))) === "Post not found.");
    await setSwitches({ textPosts: false });
    check("with the founder's switch off no text post can be reported", (await refusal(reportPost(r1, p7))) === "Post not found.");
    await setSwitches({ textPosts: true });
    check("under the post's lock a report may be written about a post that is shown, and not about one that is hidden or taken down", (await held(p7, erin)) && !(await held(atOnce[1], erin)) && !(await held(p2, erin)));
    check("none of those wrote a report", (await reportsOn(p7)).length === 0 && (await T.openTextPost(p7, r1))?.hostName === "Host erin" && (await T.openTextPost(p7, r1))?.words === "A post for those who cannot report it.");
    // What the phone apps may send is a list of their own (src/lib/app-door/report.ts). Only that file's words are
    // read here; that the apps' door refuses any other place is proved by scripts/app-posts-check.ts and its like.
    const appPlaces = /APP_REPORT_PLACES = \[([^\]]*)\]/.exec(readFileSync("src/lib/app-door/report.ts", "utf8"))?.[1] ?? "textpost";
    check("the phone apps' own list of places, as its file has it, names no text post yet (part 4 adds it)", appPlaces.includes("\"video\"") && !appPlaces.includes(R.TEXT_POST_PLACE));

    // ---------------------------------------------------------------- two strikes
    console.log("\nTwo posts taken down stop her posting");
    const fay = await host("fay");
    const fayHandle = `tp${RUN}fay`;
    // (Written more than 24 hours ago, so that the three do not use up her three posts of today.)
    const [f1, f2, f3] = [await post(fay, "Fay's first.", "shown", 30), await post(fay, "Fay's second.", "shown", 29), await post(fay, "Fay's third.", "shown", 28)];
    check("the first \"Take down\" does not stop her", (await T.takeDownTextPost({ postId: f1, adminId: staff, note: "spam" })) === "done" && (await stoppedAt(fay)) === null && (await T.hostsStoppedPosting()).every((row) => row.userId !== fay));
    check("the second does", (await T.takeDownTextPost({ postId: f2, adminId: staff, note: "spam again" })) === "stopped" && (await stoppedAt(fay)) !== null && (await T.hostsStoppedPosting()).some((row) => row.userId === fay && row.handle === fayHandle));
    check("she reads why, with the support address, and her box is closed", (await said(fay, "Hello again")) === `You cannot post at the moment, because two of your posts were removed. Write to us if you think this is a mistake. ${SUPPORT_EMAIL}` && (await T.textPostsOnPage(fay, fay)).box?.stopped === true);
    check("her home page has no line while her posting is stopped", (await T.writeLineOnHome(fay)) === null);
    const fayRow = (await db.select().from(schema.user).where(eq(schema.user.id, fay)))[0];
    check("nothing else of hers changes: her account is not paused, her page is open, her third post is shown", fayRow.pausedAt === null && (await wordsOn(fay, null)).join() === "Fay's third." && (await T.textPostsOnPage(fay, fay)).box?.idStand === "passed");
    check("the stop is in the record of staff actions", (await staffLines(fay)).includes(`text posting stopped|@${fayHandle}: 2 of her posts are taken down`));
    const fayStop = await stoppedAt(fay);
    check("\"Let her post again\" from a page that shows an earlier stop changes nothing", !(await T.letPostAgain({ hostUserId: fay, adminId: staff, since: new Date(fayStop!.getTime() - 60_000) })) && (await stoppedAt(fay)) !== null);
    check("\"Let her post again\": she can post, and is off the founder's list", (await T.letPostAgain({ hostUserId: fay, adminId: staff, since: fayStop! })) && (await stoppedAt(fay)) === null && (await T.textPostsOnPage(fay, fay)).box?.stopped === false && (await why(fay, "Fay posts again")) === "posted" && (await T.hostsStoppedPosting()).every((row) => row.userId !== fay) && (await staffLines(fay)).includes(`text posting allowed again|@${fayHandle}`));
    check("pressed a second time it changes nothing", !(await T.letPostAgain({ hostUserId: fay, adminId: staff })) && !(await T.letPostAgain({ hostUserId: "nobody", adminId: staff })));
    check("her two posts stay taken down, so the next one stops her again", (await T.takeDownTextPost({ postId: f3, adminId: staff, note: "spam a third time" })) === "stopped" && (await stoppedAt(fay)) !== null);
    check("\"Restore\" on one of three leaves her stopped", (await T.showTextPostAgain({ postId: f3, adminId: staff })) === "shown" && (await stoppedAt(fay)) !== null);
    check("\"Restore\" undoes the stop once fewer than two are taken down", (await T.showTextPostAgain({ postId: f2, adminId: staff })) === "posting_again" && (await stoppedAt(fay)) === null && (await staffLines(fay)).filter((line) => line === `text posting allowed again|@${fayHandle}`).length === 2);
    // A post three reports have hidden, and one she deleted while reported, are strikes too when taken down.
    check("\"Take down\" on a post that three reports have hidden is her second strike", (await T.takeDownTextPost({ postId: atOnce[0], adminId: staff, note: "advertising" })) === "stopped" && (await stoppedAt(erin)) !== null && (await hersOf(erin, atOnce[0]))?.takenDown === "advertising" && (await hersOf(erin, atOnce[0]))?.waiting === false);

    // ---------------------------------------------------------------- F7: reports about a post never pause her account
    console.log("\nReports about a text post never count toward the pause of her account (F7)");
    const gina = await host("gina");
    // A post the founder has restored: five people can report it, since reports no longer hide it.
    const g1 = await post(gina, "Five paying customers report this post.", "cleared");
    const five = await Promise.all(["c1", "c2", "c3", "c4", "c5"].map((name) => person(name, 10)));
    for (const customer of five) {
      // A call that ended ten days ago, paid for and kept: only someone who really paid her counts toward the pause.
      const endsAt = new Date(Math.floor((Date.now() - 10 * 24 * HOUR) / 1000) * 1000);
      const startsAt = new Date(endsAt.getTime() - 30 * 60_000);
      const [call] = await db.insert(schema.calls).values({ hostId: gina, customerId: customer, startsAt, endsAt, roomName: `textposts-${randomUUID()}`, closedAt: endsAt, pricePer15Cents: 2000 }).returning();
      calls.push(call.id);
      await db.insert(schema.payments).values({ callId: call.id, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents: 2000, bookedCents: 4000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged", chargedCents: 4000, chargedAt: endsAt, refundedCents: 0, originalFeeCents: 226, originalHostShareCents: 3774 });
      await reportPost(customer, g1);
    }
    const at = new Date();
    const round = await runAutoPauses(at, gina);
    const facts = await reportFacts(gina, at);
    check("five customers who each paid her report one of her text posts: none is counted, and the round does not pause her", (await reportsOn(g1)).length === 5 && !(await countedReporters(at, gina)).has(gina) && facts.reporters === 0 && facts.people === 5 && round.paused.length === 0 && (await db.select().from(schema.user).where(eq(schema.user.id, gina)))[0].pausedAt === null, `counted ${facts.reporters} of ${facts.people}, paused ${round.paused.length}`);
    check("and the post is still shown: reports do not hide a post the founder has restored", (await stateOf(g1)) === "cleared");
    await db.insert(schema.reports).values({ reporterId: five[0], reportedId: gina, context: "profile", contextId: `tp${RUN}gina`, reason: "other", text: "check", createdAt: new Date(Date.now() - 1000) });
    const later = new Date();
    const pageRound = await runAutoPauses(later, gina);
    const pageFacts = await reportFacts(gina, later);
    check("a sixth report, about her page, counts as one", (await countedReporters(later, gina)).get(gina)?.size === 1 && pageFacts.reporters === 1 && pageRound.paused.length === 0, `counted ${pageFacts.reporters}`);

    // ---------------------------------------------------------------- "Show more" reaches every post (the founder, 17 December 2026)
    {
    console.log("\n\"Show more\" on her page");
    await db.insert(posts).values(Array.from({ length: 35 }, (_, n) => ({ userId: dora, words: `Old post ${n}`, createdAt: new Date(start.getTime() - (n + 30) * HOUR) })));
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, dora));
    const everyone = await presses(dora, null);
    const lastView = everyone.at(-1)!.map((post) => post.id);
    check("her page shows her first six, then ten more at each press, and the button is gone when her first post is on it: 6, 16, 26, 36", everyone.map((view) => view.length).join() === "6,16,26,36", everyone.map((view) => view.length).join());
    check("every one of her 36 posts is reached, the 31st too, each once, in the order of the database", lastView.join() === (await newestOf(dora)) && new Set(lastView).size === 36 && lastView[30] === (await newestOf(dora)).split(",")[30] && everyone.at(-1)![35].words === "Old post 34");
    check("a press only adds under what stood there: nothing moves", everyone.every((view, n) => n === 0 || view.slice(0, everyone[n - 1].length).map((post) => post.id).join() === everyone[n - 1].map((post) => post.id).join()));
    check("she herself is handed the same list", (await idsOn(dora, dora)) === lastView.join());

    // Between the second and the third press: the very post the list ended at is deleted, one above it and one that
    // was still to come; and she writes a new post.
    const gone: string[] = [];
    const meanwhile = await presses(dora, null, async (press, shown) => {
      if (press !== 1) return;
      gone.push(shown[15].id, shown[2].id, lastView[19]);
      await db.delete(posts).where(inArray(posts.id, gone));
      await db.insert(posts).values({ userId: dora, words: "Written between two presses", createdAt: new Date() });
    });
    const third = meanwhile[2].map((post) => post.id);
    const stillThere = lastView.filter((id) => !gone.includes(id));
    check("(three posts were deleted between two presses, the one the list ended at among them)", gone.length === 3 && new Set(gone).size === 3 && meanwhile[1].length === 16);
    check(
      "the next press neither skips nor repeats a post: the new post on top, what is left of the sixteen, and the next ten that still exist",
      new Set(third).size === third.length && meanwhile[2][0].words === "Written between two presses" && third.slice(1).join() === stillThere.slice(0, 24).join(),
      `${third.length} posts`,
    );
    check("and to the end: every post that is left, each once", meanwhile.at(-1)!.map((post) => post.id).slice(1).join() === stillThere.join() && (await idsOn(dora, null)) === (await newestOf(dora)));

    // What only she sees stands in its place in the order: one taken down (her newest), one hidden by three reports (her twentieth).
    const [doraNewest] = (await newestOf(dora)).split(",");
    const doraTwentieth = (await newestOf(dora)).split(",")[19];
    await T.takeDownTextPost({ postId: doraNewest, adminId: staff, note: "spam" });
    await db.update(posts).set({ state: "waiting" }).where(eq(posts.id, doraTwentieth));
    const forAll = await idsOn(dora, null);
    const forHer = await allOn(dora, dora);
    check("with one taken down and one hidden, everyone else is handed neither, and reaches all the others", forAll === (await newestOf(dora)) && !forAll.includes(doraNewest) && !forAll.includes(doraTwentieth) && forAll.split(",").length === 32);
    check("she is handed both, each in its place by time, and reaches all 34", forHer.length === 34 && forHer[0].id === doraNewest && forHer[0].takenDown === "spam" && forHer[19].id === doraTwentieth && forHer[19].waiting && forHer.filter((post) => post.id !== doraNewest && post.id !== doraTwentieth).map((post) => post.id).join() === forAll);
    const herViews = await presses(dora, dora);
    check("her own presses count them: 6, 16, 26, 34", herViews.map((view) => view.length).join() === "6,16,26,34", herViews.map((view) => view.length).join());

    // Twelve posts of one moment, to the millisecond (written by the database itself, a few millionths of a second
    // apart): the order is by their numbers, and a press that ends among them goes on with the right one.
    const ivy = await host("ivy");
    await db.execute(sql`insert into text_posts (user_id, words, created_at) select ${ivy}, 'Same moment ' || n, timestamptz '2026-12-01 12:00:00.123+00' + n * interval '1 microsecond' from generate_series(1, 12) n`);
    const sameMoment = await presses(ivy, null);
    const byNumber = (await keptOf(ivy)).map((post) => post.id).sort().reverse().join();
    check("twelve posts of the same moment: 6, then all 12, each once, ordered by their numbers", sameMoment.map((view) => view.length).join() === "6,12" && sameMoment[1].map((post) => post.id).join() === byNumber && sameMoment[0].map((post) => post.id).join() === byNumber.split(",").slice(0, 6).join(), sameMoment.map((view) => view.length).join());
    }

    // ---------------------------------------------------------------- closing an account
    console.log("\nClosing an account");
    const [toTakeDown] = await keptOf(anna);
    await T.takeDownTextPost({ postId: toTakeDown.id, adminId: staff, note: "spam" });
    check("before: she has posts that are shown and one that is taken down", (await keptOf(anna)).some((post) => post.state === "taken_down") && (await keptOf(anna)).some((post) => post.state === "shown"));
    await closeAccount({ userId: anna, by: staff });
    check("the account is closed: her text posts are deleted at once, whatever state each is in", (await keptOf(anna)).length === 0 && (await wordsOn(anna, null)).length === 0);
    check("a closed account cannot post", (await why(anna, "Hello")) === "not_now");
    check("another host's posts are not touched", (await keptOf(cara)).length === 1 && (await keptOf(dora)).length === 34 && (await keptOf(dora)).some((post) => post.state === "taken_down"));
    await closeAccount({ userId: dora, by: dora, byOwner: true });
    check("an account its owner deletes: her text posts are deleted at once, the one taken down too", (await keptOf(dora)).length === 0);
    // Erin has posts in every state, and her posting is stopped.
    check("\"Delete\" on a post with two open reports keeps it", (await T.deleteTextPost(erin, p6)) === "kept");
    const erinStates = [...new Set((await keptOf(erin)).map((one) => one.state))].sort().join();
    check("before: she has posts that are shown, hidden, deleted while reported and taken down, and cannot post", erinStates === "shown,taken_down,waiting,withdrawn" && (await stoppedAt(erin)) !== null && (await T.hostsStoppedPosting()).some((row) => row.userId === erin), erinStates);
    await closeAccount({ userId: erin, by: staff });
    check("her account is closed: every one of them is deleted at once, and the reports keep their words", (await keptOf(erin)).length === 0 && (await T.textPostsWaiting()).every((row) => row.hostUserId !== erin) && (await reportsOn(p6)).length === 3);
    check("the stop of her posting goes with it: she is off the founder's list", (await stoppedAt(erin)) === null && (await T.hostsStoppedPosting()).every((row) => row.userId !== erin));
  } finally {
    // Only what this run made is removed, and the founder's switch is put back.
    await setSwitches({ textPosts: before.textPosts }).catch((error) => check("afterwards: the founder's switch for text posts is put back", false, String(error)));
    const ids = made;
    if (ids.length > 0) {
      const step = async (label: string, work: () => Promise<unknown>) => work().catch((error) => check(`afterwards: ${label}`, false, String(error).slice(0, 200)));
      await step("text posts", () => db.delete(posts).where(or(inArray(posts.userId, ids), inArray(posts.decidedBy, ids))));
      await step("reports", () => db.delete(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids))));
      if (calls.length > 0) await step("payments", () => db.delete(schema.payments).where(inArray(schema.payments.callId, calls)));
      if (calls.length > 0) await step("calls", () => db.delete(schema.calls).where(inArray(schema.calls.id, calls)));
      await step("blocks", () => db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
      await step("admin actions", () => db.delete(schema.adminActions).where(or(inArray(schema.adminActions.adminId, ids), inArray(schema.adminActions.targetUserId, ids))));
      await step("emails", () => db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.to, `textpostscheck-${RUN}-%`), like(schema.emailOutbox.dedupeKey, `%tp-${RUN}-%`))));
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
