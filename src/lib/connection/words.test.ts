import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_NAME } from "@/lib/home/app-name";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { AREAS, type Area } from "@/words/areas";
import { answerFor, type Answer } from "./answer";
import { CONNECTION_REFUSALS } from "./refusal-words";
import { appCheckSaid, CONNECTION_TERMS, CONNECTION_WORDS, testBoxSaid, type ConnectionTerms, type ConnectionWords } from "./words";

const source = (path: string) => readFileSync(path, "utf8");

// The connection check's sentences stand in the areas "connection", "connection-terms" and "connection-refusals"
// since plans/171, part 4, piece 4j. English is what the website and the app said before, to the letter.
describe("the sentences around the connection check", () => {
  it("the website's are word for word what its test box always said", () => {
    expect(testBoxSaid(CONNECTION_WORDS, HOSTING_FRAME_WORDS.testConnection)).toEqual({
      start: "Test my connection",
      testing: "Testing your connection… This takes about 12 seconds. You do not have to wait for it.",
      again: "Test again",
      answers: {
        good: { title: "No connection problems found.", tip: "This was a short check from this device, on the network you are on now." },
        weak: {
          title: "Your connection is weak.",
          tip: "The picture or sound may break up. Try moving closer to your Wi-Fi, closing other video or downloads, or using another network.",
        },
        no_connection: {
          title: "This device could not reach the video service.",
          tip: "Check that you are online. An office, school or hotel network may be blocking video calls: try another network or mobile data.",
        },
        not_measured: { title: "We could not measure your connection on this device.", tip: "That is not a sign of a problem. You can still join." },
      },
    });
    // The one line on the check's own page. Nothing stands beside the button on the website since 21 December 2026 (less to read).
    expect(CONNECTION_WORDS.takes).toBe("Takes about 12 seconds.");
  });

  it("the app's are word for word what its box always said: that the camera's picture is sent, before the check and while it runs", () => {
    const app = appCheckSaid(CONNECTION_WORDS, CONNECTION_TERMS, "en");
    expect(app.before).toBe(`About 12 seconds. The check sends your camera's picture to the video service. Nobody sees it, and ${APP_NAME} does not keep it. Your microphone is not used.`);
    expect(app.testing).toBe(
      `Testing your connection… This takes about 12 seconds. You do not have to wait for it. Your camera's picture is being sent to the video service for this check. Nobody sees it, and ${APP_NAME} does not keep it.`,
    );
    expect(app.noCamera).toBe(`The check needs your camera's picture. Switch the camera on, or allow ${APP_NAME} to use it in the phone's settings, and try again.`);
    expect(CONNECTION_WORDS.mobileData).toBe("This phone does not seem to be on Wi-Fi. On mobile data the check uses up to a few megabytes.");
    // While a check runs the app begins with the website's sentence, and never says that the camera is not used.
    expect(app.testing.startsWith(CONNECTION_WORDS.testing)).toBe(true);
    for (const said of [...Object.values(app), ...sentencesOf(CONNECTION_TERMS).map((one) => one.english)]) expect(said).not.toMatch(/does not use your camera/);
  });

  it("every answer of the rule has its title and its line, under the answer's own name", () => {
    const answers: Answer[] = ["good", "weak", "no_connection", "not_measured"];
    expect(Object.keys(CONNECTION_WORDS.answers).sort()).toEqual([...answers].sort());
    for (const answer of answers) {
      expect(CONNECTION_WORDS.answers[answer].title, answer).toMatch(/\.$/);
      expect(CONNECTION_WORDS.answers[answer].tip, answer).toMatch(/\.$/);
    }
    // What the rule gives back is one of those names.
    expect(CONNECTION_WORDS.answers[answerFor({ connected: false, interrupted: false, reports: 0, roundTripSeconds: null, lossShare: null })].title).toBe("This device could not reach the video service.");
  });

  it("what the door refuses a check with, to the letter", () => {
    expect(say(CONNECTION_REFUSALS.paused, { app: APP_NAME }, "en")).toBe(`Calls are paused across ${APP_NAME} right now, so the connection cannot be checked.`);
    expect(CONNECTION_REFUSALS.notNow).toBe("A connection check cannot be started right now. Please try again in a little while.");
  });

  it("a translation may put the app's name elsewhere, and the two stretches said while a check runs keep their order", () => {
    // A made-up German: the app's name first, where English has it in the middle.
    const words = { ...CONNECTION_WORDS, testing: "Deine Verbindung wird geprüft…", noCamera: "{app} braucht das Bild deiner Kamera." } as unknown as ConnectionWords;
    const terms = { before: "{app} behält das Bild nicht. Etwa 12 Sekunden.", sending: "{app} behält das Bild deiner Kamera nicht." } as unknown as ConnectionTerms;
    expect(appCheckSaid(words, terms, "de")).toEqual({
      before: `${APP_NAME} behält das Bild nicht. Etwa 12 Sekunden.`,
      testing: `Deine Verbindung wird geprüft… ${APP_NAME} behält das Bild deiner Kamera nicht.`,
      noCamera: `${APP_NAME} braucht das Bild deiner Kamera.`,
    });
    expect(testBoxSaid(words, "Meine Verbindung testen")).toMatchObject({ start: "Meine Verbindung testen", testing: "Deine Verbindung wird geprüft…", again: "Test again" });
  });

  it("a sentence that still waits for its translation is said in English, whole, with the app's name in it", () => {
    const app = appCheckSaid(translated(CONNECTION_WORDS, {}, true), translated(CONNECTION_TERMS, {}, true), "de");
    expect(app.before).toBe(`‹About 12 seconds. The check sends your camera's picture to the video service. Nobody sees it, and ${APP_NAME} does not keep it. Your microphone is not used.›`);
    expect(app.testing).toBe(
      `‹Testing your connection… This takes about 12 seconds. You do not have to wait for it.› ‹Your camera's picture is being sent to the video service for this check. Nobody sees it, and ${APP_NAME} does not keep it.›`,
    );
  });

  it("nothing the app says is about a project, a contribution, a diary or a tip", () => {
    for (const { english } of [...sentencesOf(CONNECTION_WORDS), ...sentencesOf(CONNECTION_TERMS)]) expect(english).not.toMatch(/project|contribut|diary|tip\b|gift/i);
  });
});

describe("where these sentences stand", () => {
  const mine: Area[] = ["connection", "connection-terms", "connection-refusals"];

  it("the areas are these objects, and hold sentences only", () => {
    expect([AREAS.connection, AREAS["connection-terms"], AREAS["connection-refusals"]]).toEqual([CONNECTION_WORDS, CONNECTION_TERMS, CONNECTION_REFUSALS]);
    // 13 for the check itself, 2 about the camera's picture, 2 of the door.
    expect(mine.map((area) => sentencesOf(AREAS[area]).length)).toEqual([13, 2, 2]);
    // What tells a person what happens to their camera's picture stands in the area a round of translating can leave out, and nowhere else.
    expect(sentencesOf(CONNECTION_TERMS).every((one) => /camera's picture/.test(one.english))).toBe(true);
    expect(sentencesOf(CONNECTION_WORDS).filter((one) => /sent|sends|keep|Nobody sees/.test(one.english))).toEqual([]);
  });

  it("each sentence stands once: none of this piece's is said by another area, and its name is the Hosting page's word", () => {
    const others = (Object.keys(AREAS) as Area[]).filter((area) => !mine.includes(area));
    const elsewhere = new Set(others.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    const all = mine.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english));
    expect(all.filter((english) => elsewhere.has(english))).toEqual([]);
    expect(all.filter((english, place) => all.indexOf(english) !== place)).toEqual([]);
    expect(all).not.toContain("Test my connection");
    expect(HOSTING_FRAME_WORDS.testConnection).toBe("Test my connection");
  });

  it("the apps carry the two areas they say by themselves, and not what only the door says", () => {
    const list = source("mobile/src/lib/words.ts");
    const carried = list.slice(list.indexOf("export const APP_AREAS = {"), list.indexOf("} as const;", list.indexOf("export const APP_AREAS = {")));
    expect(carried).toContain("connection: CONNECTION_WORDS,");
    expect(carried).toContain('"connection-terms": CONNECTION_TERMS,');
    expect(list).not.toMatch(/CONNECTION_REFUSALS/);
    // The folder the apps read imports nothing a phone lacks: only its own files and the home folder's.
    for (const file of ["src/lib/connection/words.ts", "src/lib/connection/answer.ts"]) {
      for (const from of [...source(file).matchAll(/from "([^"]+)"/g)].map((found) => found[1])) expect(from, file).toMatch(/^(\.\/|\.\.\/home\/)/);
    }
  });

  it("the website's page and box, the call's page, the door and the apps' screens read them in the reader's language", () => {
    const page = source("src/app/connection-test/page.tsx");
    for (const piece of ['words(language, "connection")', 'words(language, "hosting").testConnection', "{said.takes}", "testBoxSaid(said, name)", 'words(await viewerLanguage(), "hosting").testConnection']) expect(page).toContain(piece);
    expect(page).not.toMatch(/Test my connection|Takes about/);
    const box = source("src/components/connection-test.tsx");
    for (const piece of ["{said.start}", "{said.testing}", "said.answers[state].title", "said.answers[state].tip", "{said.again}"]) expect(box).toContain(piece);
    expect(box).not.toMatch(/checkWords|WORDS\[/);
    expect(source("src/app/calls/[id]/page.tsx")).toContain('testBoxSaid(words(language, "connection"), words(language, "hosting").testConnection)');
    const door = source("src/app/api/app/connection-test/route.ts");
    for (const piece of ['words(asked.language, "connection-refusals")', "say(refusals.paused, { app: APP_NAME }, asked.language), undefined, asked.language)", 'refuse("not_valid", refusals.notNow, undefined, asked.language)']) expect(door).toContain(piece);
    expect(door).not.toMatch(/Calls are paused|cannot be started/);
    const check = source("mobile/src/room/connection-check.tsx");
    for (const piece of ['useWords("connection")', 'useWords("connection-terms")', 'useWords("hosting").testConnection', "appCheckSaid(words, terms, language)", "words.answers[answer].title", "words.answers[answer].tip", "{said.before}", "{words.mobileData}", "{said.noCamera}", "words.again"]) expect(check).toContain(piece);
    expect(source("mobile/src/app/connection-check.tsx")).toContain('useWords("hosting").testConnection');
    expect(source("mobile/src/app/(tabs)/account.tsx")).toContain('useWords("hosting").testConnection');
  });
});
