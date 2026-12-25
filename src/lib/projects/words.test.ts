import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// Only words are tried here: the steps of a project ask the database, and the check scripts cover those.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));
// ./said.ts is for the server only (it reads the reader's language for a page); here only its plain function is tried.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/language", () => ({ viewerLanguage: async () => "en" }));

import { APP_NAME } from "@/lib/home/app-name";
import { isRefusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { sentencesOf, translated } from "@/lib/home/translated";
import { SIX_NAMES_OR } from "@/lib/profiles/countries";
import { AREAS, words, type Area } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import { fixedLine, fullLine, hiddenLine, hiddenNoteSaid, moveNoteSaid, noPostsLine, ownLine, PICTURE_REMOVED_NOTE, postFormSaid, wrongLine } from "./lines";
import { PROJECT_REFUSALS as R } from "./refusal-words";
import { PICTURE, PROJECT, ProjectError, projectProblem, readPost } from "./rules";
import { startProblemSaid } from "./said";
import { PROJECT_TERMS as T, type ProjectTerms } from "./terms";
import { PROJECT_DIARY_WORDS as D, PROJECT_WORDS as W, type ProjectDiaryWords, type ProjectWords } from "./words";

const source = (path: string) => readFileSync(path, "utf8");
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
/** A sentence as a reader sees it, with "[t]" where the moment is written by the reader's browser. */
const drawn = (sentence: string, values: Record<string, string | number> = {}): string =>
  sentenceParts(sentence, values, { when: "2026-12-01T07:15:00.000Z" }, "en")
    .map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "[t]"))
    .join("");
/** Every file under a folder, by its path. */
const filesUnder = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((one) => (one.isDirectory() ? filesUnder(join(folder, one.name)) : [join(folder, one.name)]));

const MINE = ["project", "project-diary", "project-terms", "project-refusals"] as const satisfies readonly Area[];

// A host's project pages say their sentences from the areas "project", "project-diary", "project-terms" and
// "project-refusals" since plans/171, part 4, piece 4k (first half). English is what the pages said before, to the letter.
describe("the sentences of a host's project pages", () => {
  it("her own page says what it always said", () => {
    expect([W.title, W.back, W.jump, W.start, W.startButton, W.name, W.write, W.addToDiary, W.myPosts, W.end, W.earlierTitle]).toEqual([
      "My project",
      "← My project",
      "Project",
      "Start a project",
      "Start the project",
      "Name",
      "Write a post",
      "Add to the diary",
      "My posts",
      "End this project",
      "Earlier projects",
    ]);
    expect(W.intro).toBe("Anyone can read your project diary when your page is public.");
    expect(say(W.about, { max: PROJECT.descriptionMax }, "en")).toBe("What it is about (up to 1000 characters)");
    expect(drawn(W.earlierEndedOn)).toBe("This project has ended ([t]). Its posts can no longer be changed. You can remove a post from its diary.");
    expect(W.earlierEnded).toBe("This project has ended. Its posts can no longer be changed. You can remove a post from its diary.");
    expect(drawn(W.started)).toBe("Started [t].");
    expect(W.diaryAt).toBe("Its diary: <address></address>");
    expect(W.notPublic).toBe("Your host page is not public at the moment, so nobody else can read the diary.");
    expect(drawn(W.earlierRow, { name: "Night drawings" })).toBe("Night drawings, ended [t].");
    expect([W.itsPosts, W.itsDiary, W.changeOrPictures, W.itsPictures, W.newer, W.older]).toEqual(["Its posts", "Its diary, as others see it", "Change, or add pictures", "Its pictures", "Newer posts", "Older posts"]);
    // The Hosting page's own part.
    expect(drawn(W.hosting.running, { name: "Night drawings" })).toBe("Running: Night drawings.");
    expect(sentenceParts(W.hosting.running, { name: "Night drawings" }, {}, "en")).toEqual(["Running: ", { bold: "Night drawings" }, "."]);
    expect([W.hosting.none, W.hosting.manage, W.hosting.seeEarlier]).toEqual(["You have no project at the moment.", "Write a post, change or end it", "See my earlier projects"]);
  });

  it("an empty list of posts, a hidden post and a post that cannot be changed", () => {
    expect([noPostsLine(2, false, W), noPostsLine(2, true, W), noPostsLine(1, true, W), noPostsLine(1, false, W)]).toEqual([
      "There are no older posts.",
      "There are no older posts.",
      "No posts are left in this diary.",
      "Nothing yet. Your first post appears here.",
    ]);
    expect(hiddenLine(null, W, "en")).toBe(`Hidden by ${APP_NAME}: nobody else can see this post. You can remove it.`);
    expect(hiddenLine("Not a diary post.", W, "en")).toBe(`Hidden by ${APP_NAME}: nobody else can see this post. "Not a diary post." You can remove it.`);
    // The note the app writes by itself is saved in English, as it always was.
    expect(PICTURE_REMOVED_NOTE).toBe(`A picture of this post was removed by ${APP_NAME}.`);
    expect(source("src/lib/projects/picture-steps.ts")).toContain("hiddenNote: PICTURE_REMOVED_NOTE");
    expect(hiddenLine(PICTURE_REMOVED_NOTE, W, "en")).toBe(`Hidden by ${APP_NAME}: nobody else can see this post. "A picture of this post was removed by ${APP_NAME}." You can remove it.`);
    expect(fixedLine({ hidden: false, note: null }, true, W, "en")).toBeNull();
    expect(fixedLine({ hidden: false, note: null }, false, W, "en")).toBe("This project has ended, so its posts can no longer be changed. You can remove this one.");
    expect(fixedLine({ hidden: true, note: null }, true, W, "en")).toBe(`This post was hidden by ${APP_NAME}, so it cannot be changed. You can remove it.`);
    // A hidden post of an ended project says that it was hidden, with its note, as before.
    expect(fixedLine({ hidden: true, note: "Not a diary post." }, false, W, "en")).toBe(`This post was hidden by ${APP_NAME}, so it cannot be changed. You can remove it. "Not a diary post."`);
  });

  it("a post's own page and its form", () => {
    expect(W.post.title).toBe("My post");
    expect(drawn(W.post.writtenIn, { project: "Night drawings" })).toBe("In “Night drawings”, written [t].");
    expect([W.post.save, W.post.pictures, W.post.shown, W.post.clearAway, W.post.removePicture, W.post.noMore, W.post.addButton, W.post.remove]).toEqual([
      "Save the post",
      "Pictures",
      "Shown in your diary.",
      "Clear this away",
      "Remove this picture",
      "No pictures can be added to this post.",
      "Add this picture",
      "Remove this post",
    ]);
    expect(W.post.refused).toBe("This picture was not accepted. It looks like it breaks the rules on nudity, violence or self-harm. Nobody can see it.");
    expect(say(W.post.checkSaid, { detail: "nudity: 0.93" }, "en")).toBe("What the automatic check said: nudity: 0.93");
    expect(say(W.post.held, { app: APP_NAME }, "en")).toBe(`${APP_NAME} is looking at this picture. Nobody can see it for now.`);
    expect(W.post.beingChecked).toBe("Being checked. This usually takes a few seconds; reload the page to see when it is done. Only you can see it until then.");
    expect(fullLine(W, "en")).toBe("This post has its 4 pictures. Remove one to add another.");
    expect(W.post.add).toBe("Add a picture (JPEG, PNG or WebP, up to 10 MB)");
    expect(postFormSaid(W, "en")).toEqual({
      notSaved: "Nothing was saved. What you typed is still below.",
      text: "Your post (up to 5000 characters)",
      links: "YouTube links (optional, up to 3)",
      linkLabels: ["YouTube link 1", "YouTube link 2", "YouTube link 3"],
      plainText: "Other web addresses in your text are shown as plain text. Only these links can be clicked.",
    });
  });

  it("her contributors, each payment with where it stands", () => {
    const c = W.contributions;
    // ("This monthly contribution has ended." is the word of the contributor's own page: read from the area "contribution".)
    expect([c.title, c.onceLegend, c.monthlyLegend, c.saveAmounts, c.nobody, AREAS.contribution.endedMonthly, c.notPaid, c.beingLetGo, c.letGo]).toEqual([
      "Contributions",
      "Once, in dollars",
      "Every month, in dollars",
      "Save the amounts",
      "Nobody has contributed yet.",
      "This monthly contribution has ended.",
      "Not paid yet.",
      "Being let go.",
      "Let go. Nothing was charged.",
    ]);
    expect([say(c.amountOnce, { place: 2 }, "en"), say(c.amountMonthly, { place: 3 }, "en"), say(c.month, { number: 12 }, "en")]).toEqual(["Suggested amount 2, once", "Suggested amount 3, every month", "Month 12:"]);
    expect(say(c.totals, { paid: "$1,250.00", share: "$1,180.00" }, "en")).toBe("Contributors have paid $1,250.00 in all, after refunds. Your share of it is $1,180.00.");
    expect(say(c.ready, { amount: "$80.00" }, "en")).toBe("$80.00 is ready to collect on <link>Hosting, under Earnings</link>.");
    expect([drawn(c.rowMonthly, { name: "Sam", amount: "$25.00" }), drawn(c.rowOnce, { name: "Sam", amount: "$25.00" })]).toEqual(["Sam: $25.00 every month, since [t].", "Sam: $25.00, once, since [t]."]);
    expect([say(c.looking, { app: APP_NAME }, "en"), say(c.paidBack, { amount: "$5.00" }, "en"), say(c.onItsWayBack, { amount: "$5.00" }, "en")]).toEqual([`${APP_NAME} is looking at this payment.`, "$5.00 was paid back.", "$5.00 is on its way back."]);
    // What a contribution's payment shares with a tip's is the tip's sentence: each stands once.
    const tip = AREAS.tip;
    expect([tip.letGo, tip.refund, tip.giveBack, drawn(tip.taken, { amount: "$25.00" }), say(tip.hostShare, { amount: "$23.60" }, "en")]).toEqual(["Let it go", "Refund", "Give back, in dollars", "$25.00 was taken on [t].", "My share: $23.60."]);
    expect([say(tip.sent, { amount: "$23.35" }, "en"), say(tip.sentAfter, { amount: "$23.35", charge: "$0.25" }, "en")]).toEqual(["$23.35 was sent to you.", "$23.35 was sent to you, after $0.25 of the collection charge."]);
  });

  it("what a step answers with", () => {
    expect(W.done).toEqual({
      started: "Your project has started. Write your first post below.",
      saved: "Your project was saved.",
      ended: "Your project has ended. Its diary stays readable, marked as ended.",
      posted: "Your post is in the diary.",
      postSaved: "Your post was saved.",
      postRemoved: "The post was removed from the diary.",
      pictureRemoved: "The picture was removed.",
      pictureAdded: "Your picture was added. It is being checked, which usually takes a few seconds.",
      amountsSaved: "Your suggested amounts were saved.",
      lettingGo: "The payment is being let go. The list below says so once that is done.",
    });
  });

  it("the diary as everyone reads it, and the project's box on her page and after a call", () => {
    expect(say(D.tabTitle, { project: "Night drawings", host: "Jordan Lee" }, "en")).toBe("Night drawings, a project by Jordan Lee");
    expect(drawn(D.by, { host: "Jordan Lee" })).toBe("A project by Jordan Lee, started [t].");
    expect([D.ended, D.contribute, D.once, D.monthly, D.other, D.contributeOnce, D.contributeMonthly, D.nextPage, D.diary, D.nothingWritten, D.opensYouTube, D.report]).toEqual([
      "This project has ended.",
      "Contribute",
      "Once",
      "Every month",
      "Or another amount, in dollars ($5 to $100,000)",
      "Contribute once",
      "Contribute every month",
      "The next page shows everything before you pay.",
      "The diary",
      "Nothing has been written yet.",
      "(opens YouTube)",
      "Report this post",
    ]);
    expect(say(D.aMonth, { amount: "$25.00" }, "en")).toBe("$25.00 a month");
    expect([ownLine({ is: "monthly", amountCents: 2500, paused: false }, money, D, "en"), ownLine({ is: "monthly", amountCents: 2500, paused: true }, money, D, "en"), ownLine({ is: "card_step" }, money, D, "en")]).toEqual([
      "You contribute $25.00 a month",
      "Your $25.00 a month is paused",
      "Finish contributing",
    ]);
    expect(wrongLine(true, "help@example.com", D, "en")).toBe('Something here that should not be? Use "Report this post", or write to help@example.com.');
    expect(wrongLine(false, "help@example.com", D, "en")).toBe("Something here that should not be? Write to help@example.com.");
    expect([say(D.workingOn, { host: "Jordan Lee" }, "en"), D.read, say(D.hostWorkingOn, { host: "Jordan Lee", project: "Night drawings" }, "en"), D.see]).toEqual([
      "A project Jordan Lee is working on.",
      "Read the diary",
      "Jordan Lee is working on Night drawings",
      "See the project",
    ]);
  });

  it("what a host or a visitor goes ahead on stands in the area for a lawyer, to the letter", () => {
    expect(T.collecting).toBe(
      "People can support this project with money, once or every month. A contribution buys nothing: no call and no promised reward. You suggest up to three amounts for each kind, and a contributor can also type their own ($5 to $100,000). A kind you leave empty is not offered; with no amount at all, your project takes no contributions.",
    );
    expect(T.notReady).toBe("Nothing is ready to collect right now: a share can be collected 7 days after its money was taken, or 30 days for large amounts from one person.");
    expect(T.monthlyPaused).toBe("Paused, because one of the two accounts was paused; it carries on when that is over.");
    expect(drawn(T.held, { amount: "$25.00" })).toBe("$25.00 is held on their card and taken on [t]. Until then you can let it go, at no cost to anyone.");
    expect(T.disputed).toBe("The contributor's bank has disputed this charge, so nothing can be collected or refunded from it now.");
    expect(say(T.shareSent, { app: APP_NAME }, "en")).toBe(`Your share has been sent to you, so only ${APP_NAME} can refund this now. If ${APP_NAME} does, you owe your share of it back: you are told, and it is listed under your earnings.`);
    expect(say(T.refunded, { amount: "$25.00" }, "en")).toBe("The refund of $25.00 is on its way to the contributor's card. Our fee goes back in the same proportion.");
    expect(T.endMeans).toBe("The diary stays readable at its address, marked as ended, and you can then start a new project. Ending cannot be undone.");
    expect(say(T.endYes, { name: "Night drawings" }, "en")).toBe("Yes, end “Night drawings”.");
    expect(say(T.removeMeans, { app: APP_NAME }, "en")).toBe(`It disappears from the diary with its pictures and cannot be brought back. If it was reported, ${APP_NAME} keeps what it said.`);
    expect(say(T.pictures, { most: PICTURE.perPost, app: APP_NAME }, "en")).toBe(
      `Up to 4 in a post. ${APP_NAME} makes its own copy of your picture and checks it automatically before anyone else can see it. The copy is usually sent to an outside checking service for that.`,
    );
    expect(say(T.contribute, { host: "Jordan Lee" }, "en")).toBe(
      "A contribution supports Jordan Lee's project. It does not buy a call or any promised reward, and it is not a donation to a charity. The amount is first only held on your card and normally taken three days later; until then you can cancel and pay nothing.",
    );
    // The six countries are written in the language of the sentence they stand in.
    const asked: string[] = [];
    const six = (inside: string) => (asked.push(inside), SIX_NAMES_OR);
    expect(moveNoteSaid(T, six, "en")).toBe(
      `Projects are not offered for hosts based in ${SIX_NAMES_OR}. While you are based in one of them, your project is not shown and its monthly contributions are not charged. Nothing is deleted: if you move back, your project is shown again and the monthly contributions go on.`,
    );
    // Still waiting for its translation: English, whole, with the countries in English too.
    expect(moveNoteSaid(translated(T, {}), six, "de")).toBe(moveNoteSaid(T, six, "en"));
    const german = { ...T, moveNote: "In {countries} gibt es keine Projekte." } as unknown as ProjectTerms;
    expect(moveNoteSaid(german, (inside) => (asked.push(inside), "A oder B"), "de")).toBe("In A oder B gibt es keine Projekte.");
    expect(asked).toEqual(["en", "en", "en", "de"]);
  });

  it("what the server refuses a step with, to the letter, as a refusal that knows its sentence", () => {
    expect(projectProblem({ name: " ", description: "" })?.message).toBe("Give your project a name.");
    expect(projectProblem({ name: "n".repeat(PROJECT.nameMax + 1), description: "" })?.message).toBe("Please keep the name under 80 characters.");
    expect(projectProblem({ name: "Night drawings", description: "d".repeat(PROJECT.descriptionMax + 1) })?.message).toBe("Please keep the description under 1000 characters.");
    expect(projectProblem({ name: "Night drawings", description: "" })).toBeNull();
    const thrown = (run: () => unknown): ProjectError => {
      try {
        run();
      } catch (error) {
        if (error instanceof ProjectError) return error;
        throw error;
      }
      throw new Error("nothing was refused");
    };
    expect(thrown(() => readPost({ text: "  ", links: [] })).message).toBe("Write something in your post first.");
    expect(thrown(() => readPost({ text: "t".repeat(PROJECT.postTextMax + 1), links: [] })).message).toBe("Please keep a post under 5000 characters.");
    expect(thrown(() => readPost({ text: "Hello", links: ["https://example.com/watch"] })).message).toBe("A link must be the address of a YouTube video or channel, for example https://www.youtube.com/watch?v=… or https://youtu.be/…");
    const many = thrown(() => readPost({ text: "Hello", links: Array.from({ length: PROJECT.linksMax + 1 }, (_, n) => `https://youtu.be/abcdefghij${n}`) }));
    expect(many.message).toBe("A post can have up to 3 YouTube links.");
    expect(isRefusal(many, R.linksMany)).toBe(true);
    expect(many.values).toEqual({ most: 3 });
    expect([
      R.off,
      R.notRunning,
      R.pausedStart,
      R.pageFirst,
      R.payoutsFirst,
      R.identityFirst,
      R.already,
      R.tickFirst,
      R.postNotFound,
      R.postEnded,
      R.pausedWrite,
      R.pictureNotFound,
      R.uploadsOff,
      R.picturesEnded,
      R.unreadable,
      R.refusedBefore,
      R.pictureWentWrong,
    ]).toEqual([
      "Projects are not open at the moment.",
      "That project is not running any more. Open the page again to see how things stand. Nothing was changed.",
      "Your account is paused, so you cannot start a project at the moment.",
      "Your host page must be approved before you can start a project.",
      "Your payout account must be ready before you can start a project.",
      "Confirm who you are before you start a project.",
      "You already have a project. End it before you start another.",
      "Tick the box to end your project. Nothing was changed.",
      "Post not found.",
      "This project has ended, so its posts can no longer be changed.",
      "Your account is paused, so you cannot write or change posts at the moment.",
      "Picture not found.",
      "Pictures cannot be uploaded at the moment.",
      "This project has ended, so no pictures can be added to its posts.",
      "That upload could not be read. Please try again.",
      "This picture was not accepted before, so it was not added again.",
      "Something went wrong. The picture was not added. Please try again.",
    ]);
    expect(new ProjectError(R.postHidden, { app: APP_NAME }).message).toBe(`This post was hidden by ${APP_NAME} and cannot be changed. You can remove it.`);
    expect(new ProjectError(R.postKept, { app: APP_NAME }).message).toBe(`This post is kept by ${APP_NAME} and cannot be removed.`);
    expect(new ProjectError(R.picturesHidden, { app: APP_NAME }).message).toBe(`This post was hidden by ${APP_NAME}, so no pictures can be added to it.`);
    expect(new ProjectError(R.dayLimit, { most: PICTURE.perDay }).message).toBe("You have uploaded 20 pictures in the last 24 hours, which is the limit. Please try again tomorrow.");
    expect(new ProjectError(R.postFull, { most: PICTURE.perPost }).message).toBe("A post can have up to 4 pictures. Remove one first.");
    expect(say(R.cannotBeUsed, { app: APP_NAME }, "en")).toBe(`That picture cannot be used on ${APP_NAME}.`);
    // Why she cannot start one is said from the same area, whichever reason it is.
    expect(startProblemSaid(R.pageFirst, "en")).toBe("Your host page must be approved before you can start a project.");
    expect(refusalSaid(new ProjectError(R.dayLimit, { most: 20 }), "fr")).toBe("You have uploaded 20 pictures in the last 24 hours, which is the limit. Please try again tomorrow.");
  });

  it("a translation may put its blanks in another order, and a thing inside a sentence follows that sentence", () => {
    const made: ProjectWords = {
      ...W,
      hidden: "Niemand sonst sieht diesen Beitrag: {app} hat ihn verborgen. Du kannst ihn entfernen.",
      hiddenNoted: 'Du kannst ihn entfernen. "{note}" Verborgen von {app}.',
      pictureRemovedNote: "{app} hat ein Bild dieses Beitrags entfernt.",
      earlierRow: "Beendet <when></when>: {name}.",
      post: { ...W.post, full: "Entferne eines: dieser Beitrag hat {most, plural, one {# Bild} other {# Bilder}}.", writtenIn: "Geschrieben <when></when> in „{project}“." },
      form: { ...W.form, link: "{place}. YouTube-Link", links: "Bis zu {most} YouTube-Links (freiwillig)" },
    } as unknown as ProjectWords;
    expect(hiddenLine(null, made, "de")).toBe(`Niemand sonst sieht diesen Beitrag: ${APP_NAME} hat ihn verborgen. Du kannst ihn entfernen.`);
    // The app's own note is said in the language of the sentence around it; what a person typed stays as typed.
    expect(hiddenLine(PICTURE_REMOVED_NOTE, made, "de")).toBe(`Du kannst ihn entfernen. "${APP_NAME} hat ein Bild dieses Beitrags entfernt." Verborgen von ${APP_NAME}.`);
    expect(hiddenLine("Not a diary post.", made, "de")).toBe(`Du kannst ihn entfernen. "Not a diary post." Verborgen von ${APP_NAME}.`);
    expect(hiddenNoteSaid(PICTURE_REMOVED_NOTE, made, "en")).toBe(PICTURE_REMOVED_NOTE);
    expect(fullLine(made, "de")).toBe("Entferne eines: dieser Beitrag hat 4 Bilder.");
    expect(postFormSaid(made, "de").linkLabels).toEqual(["1. YouTube-Link", "2. YouTube-Link", "3. YouTube-Link"]);
    expect(postFormSaid(made, "de").links).toBe("Bis zu 3 YouTube-Links (freiwillig)");
    expect(sentenceParts(made.earlierRow, { name: "Nachtbilder" }, { when: "2026-12-01T07:15:00.000Z" }, "de")).toEqual(["Beendet ", { time: "2026-12-01T07:15:00.000Z" }, ": Nachtbilder."]);
    const diary = { ...D, own: { ...D.own, monthly: "{amount} im Monat gibst du" }, wrongReport: "Schreib an {supportEmail} oder melde den Beitrag." } as unknown as ProjectDiaryWords;
    expect(ownLine({ is: "monthly", amountCents: 2500, paused: false }, money, diary, "de")).toBe("$25.00 im Monat gibst du");
    expect(wrongLine(true, "help@example.com", diary, "de")).toBe("Schreib an help@example.com oder melde den Beitrag.");
  });

  it("a sentence that still waits for its translation is said in English, whole, also around the app's own note", () => {
    const waiting = translated(W, {});
    expect(hiddenLine(PICTURE_REMOVED_NOTE, waiting, "de")).toBe(hiddenLine(PICTURE_REMOVED_NOTE, W, "en"));
    expect(fixedLine({ hidden: true, note: PICTURE_REMOVED_NOTE }, true, waiting, "de")).toBe(fixedLine({ hidden: true, note: PICTURE_REMOVED_NOTE }, true, W, "en"));
    expect(fullLine(waiting, "fr")).toBe("This post has its 4 pictures. Remove one to add another.");
    // With the marks switched on, each waiting sentence shows as one.
    const marked = translated(W, {}, true);
    expect(marked.title).toBe("‹My project›");
    expect(hiddenLine(null, marked, "de")).toBe(`‹Hidden by ${APP_NAME}: nobody else can see this post. You can remove it.›`);
    expect(translated(T, {}, true).endMeans).toBe(`‹${T.endMeans}›`);
    expect(translated(R, {}, true).off).toBe("‹Projects are not open at the moment.›");
    // Every language still reads English: nothing of this piece is translated yet.
    for (const area of MINE) expect(sentencesOf(words("fr", area)).map((one) => one.name)).toEqual(sentencesOf(AREAS[area]).map((one) => one.name));
  });

  it("the areas are these objects, and hold sentences only", () => {
    expect(MINE.map((area) => AREAS[area])).toEqual([W, D, T, R]);
    expect(MINE.map((area) => sentencesOf(AREAS[area]).length)).toEqual([87, 24, 13, 30]);
    for (const area of MINE) {
      const walk = (value: unknown): void => {
        if (typeof value === "string") return;
        expect(value !== null && typeof value === "object" && !Array.isArray(value), area).toBe(true);
        Object.values(value as object).forEach(walk);
      };
      walk(AREAS[area]);
    }
    expect(refusalAreas()).toContain("project-refusals");
    // The four stand side by side in the list, in this order.
    const names = Object.keys(AREAS);
    expect(names.slice(names.indexOf(MINE[0]), names.indexOf(MINE[0]) + 4)).toEqual([...MINE]);
  });

  it("each sentence stands once: none of this piece's is said by another area, but the name of a project", () => {
    const others = (Object.keys(AREAS) as Area[]).filter((area) => !(MINE as readonly string[]).includes(area));
    const elsewhere = new Set(others.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    const all = MINE.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english));
    expect(new Set(all).size).toBe(all.length);
    // "Name" is a person's name on the account's page and a project's here: two things, which a language may name differently.
    // Two short ones read alike on another feature's own screen (a month of a membership that is not paid, the title
    // of the page that contributes): each screen keeps its own.
    expect(all.filter((sentence) => elsewhere.has(sentence)).sort()).toEqual(["Contribute", "Name", "Not paid yet."]);
    // What a contributor's own page said first is read from its area; the diary's link on Home reads this piece's.
    expect(AREAS.contribution.endedMonthly).toBe("This monthly contribution has ended.");
    expect(source("src/app/host/project/page.tsx")).toContain('words(language, "contribution").endedMonthly');
    expect(D.read).toBe("Read the diary");
    // What other areas said first is read from them.
    expect([AREAS.statement.back, AREAS.account.save, AREAS.cards.remove, AREAS["host-page"].notFound, AREAS["request-refusals"].wentWrong, AREAS.photo.placeTaken]).toEqual([
      "← Hosting",
      "Save",
      "Remove",
      "Not found",
      "Something went wrong. Nothing was changed. Please try again.",
      "Another picture is being worked on right now. Please try again in a moment.",
    ]);
    expect([AREAS["photo-refusals"].choosePicture, AREAS["photo-refusals"].tooLarge, AREAS["photo-refusals"].chooseOne]).toEqual(["Please choose a picture.", "A picture can be up to 10 MB.", "Please choose one picture."]);
  });

  it("only the website says them: the phone apps and their door name none of it", () => {
    const names = /PROJECT_WORDS|PROJECT_DIARY_WORDS|PROJECT_TERMS|PROJECT_REFUSALS|projects\/(words|terms|refusal-words|lines|said)|"project(-diary|-terms|-refusals)?"\)/;
    const door = [...filesUnder("src/lib/app-door"), ...filesUnder("src/app/api/app")].filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path));
    expect(door.length).toBeGreaterThan(50);
    for (const path of [...door, "mobile/src/lib/words.ts", "mobile/metro.config.js"]) expect(source(path), path).not.toMatch(names);
    for (const path of filesUnder("mobile/src").filter((one) => /\.tsx?$/.test(one))) expect(source(path), path).not.toMatch(names);
  });

  it("the pages and their steps read the areas in the reader's language", () => {
    const page = source("src/app/host/project/page.tsx");
    for (const piece of ["await projectSaid()", 'words(await viewerLanguage(), "project").title', "startProblemSaid(cannotStart, language)", "postFormSaid(said, language)", "{terms.collecting}", "{terms.endMeans}", 'words(language, "tip")', "hiddenLine(post.hiddenNote, said, language)"])
      expect(page, piece).toContain(piece);
    for (const gone of ["My project", "Start the project", "Nobody has contributed yet.", "People can support this project", "Ending cannot be undone", "Hidden by", "Older posts"]) expect(page.replace(/^\s*(\/\/|\*|\/\*).*$/gm, ""), gone).not.toContain(gone);
    const post = source("src/app/host/project/posts/[id]/page.tsx");
    for (const piece of ["await projectSaid()", "fixedLine(", "fullLine(mine, language)", "say(terms.pictures, { most: PICTURE.perPost, app: APP_NAME }, language)", "say(terms.removeMeans, { app: APP_NAME }, language)"]) expect(post, piece).toContain(piece);
    const form = source("src/app/host/project/post-form.tsx");
    for (const piece of ["{props.said.notSaved}", "{props.said.text}", "{props.said.links}", "props.said.linkLabels[index]", "{props.said.plainText}"]) expect(form, piece).toContain(piece);
    // The form runs in the browser: it is handed its words and reads no area itself.
    expect(form).not.toMatch(/@\/words\/|projects\/(words|said)"/);
    for (const path of ["src/app/host/project/actions.ts", "src/app/host/project/contribution-actions.ts", "src/app/host/project/posts/[id]/pictures/route.ts"]) {
      const step = source(path);
      for (const piece of ["await projectSaid()", "refusalSaid(error, language)"]) expect(step, `${path}: ${piece}`).toContain(piece);
      expect(step, path).not.toContain("error.message");
    }
    const diary = source("src/app/h/[handle]/project/diary.tsx");
    for (const piece of ["await projectSaid()", 'words(language, "project-diary").tabTitle', "say(terms.contribute, { host: profile.displayName }, language)", "ownLine(own, formatMoney, said, language)", "wrongLine(canReport, SUPPORT_EMAIL, said, language)"])
      expect(diary, piece).toContain(piece);
    expect(source("src/app/h/[handle]/page.tsx")).toContain('words(language, "project-diary")');
    expect(source("src/app/calls/[id]/results/page.tsx")).toContain('words(language, "project-diary").hostWorkingOn');
    const hosting = source("src/app/host/page.tsx");
    for (const piece of ['words(language, "project").jump', 'moveNoteSaid(words(language, "project-terms"), countrySaid.six, language)', "startProblemSaid(cannotStart, language)", "said.hosting.running"]) expect(hosting, piece).toContain(piece);
    // No mark of this piece is left in its own files.
    for (const path of ["src/lib/projects/copy.ts", "src/lib/profiles/move.ts", "src/app/host/project/page.tsx", "src/app/h/[handle]/project/diary.tsx"]) expect(source(path), path).not.toMatch(/plans\/171, part 4\.?\s*$/m);
  });
});
