import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { APP_NAME } from "../../../src/lib/home/app-name";
import { NOT_KNOWN, saidAfterStep } from "./account-rules";
import { readAnswer, UNREACHABLE } from "./api-rules";
import { wordsIn } from "./words";

const SRC = path.join(__dirname, "..");
const file = (name: string) => readFileSync(path.join(SRC, name), "utf8");
/** Every file of the app that is not a test, by its path under src. */
function files(folder = SRC): string[] {
  return readdirSync(folder).flatMap((name) => {
    const whole = path.join(folder, name);
    if (statSync(whole).isDirectory()) return files(whole);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path.relative(SRC, whole)] : [];
  });
}

describe("the apps' shared pieces say their own sentences in the reader's language (plans/171, part 4, piece 4a)", () => {
  it("the words they read are the English they have always said", () => {
    expect(wordsIn("en", "app-pieces")).toEqual({ notChosen: "{label}: not chosen yet", change: "Change: {label}", choose: "Choose: {label}", ok: "OK", photoOf: "Photo of {name}", moreDays: "Show more days" });
    expect([wordsIn("en", "hours").app.chosen, wordsIn("en", "hours-grid").done, wordsIn("en", "home-calendar").close, wordsIn("en", "call").notFoundTitle, wordsIn("en", "app").back]).toEqual(["{label}: {value}", "Done", "Close", "Not found", "Back"]);
    expect([wordsIn("en", "open-times").zone, wordsIn("en", "open-times").zoneMarked]).toEqual(["Time zone: {zone}", "Time zone: {zone}. ★ {mark}"]);
  });

  it("the field that chooses a time, the little box, a photo and the short list of times type none of them", () => {
    const when = file("ui/when.tsx");
    for (const typed of ["not chosen yet", 'label="Done"', '? "Change"', ': "Choose"']) expect(when).not.toContain(typed);
    for (const piece of ['useWords("app-pieces")', 'useWords("hours").app', 'useWords("hours-grid")', "say(chosen, { label, value: shown }, language)", "say(own.notChosen, { label }, language)", "say(shown ? own.change : own.choose, { label }, language)", "label={done}"]) expect(when).toContain(piece);
    // The line has no word of its own ("{label}: {value}"), so its day and time are drawn as things that stand alone:
    // the reader's way at once, never by guessing whether the line still waits.
    expect(when).toContain("clockRead(value, language)");
    expect(when).not.toContain("sentenceLanguage");

    const box = file("ui/ask-box.tsx");
    for (const typed of ['"OK"', '"Close"']) expect(box.replace(/\/\*\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")).not.toContain(typed);
    for (const piece of ['[{ text: wordsNow("app-pieces").ok }]', "label={button.text ?? ok}", "accessibilityLabel={close}", 'useWords("home-calendar")']) expect(box).toContain(piece);

    const photo = file("ui/photo.tsx");
    expect(photo).not.toContain("Photo of");
    expect(photo).toContain("accessibilityLabel={say(photoOf, { name }, language)}");

    const slots = file("hosts/slots.tsx");
    for (const typed of ["Time zone:", 'label="Show more days"']) expect(slots).not.toContain(typed);
    for (const piece of ["zoneLineNamed(times, zoneWords, zone, zone, isMarked.size > 0 && markedLabel ? markedLabel : null, language)", "label={moreDays}"]) expect(slots).toContain(piece);
  });

  it('"Cannot reach …" is the app\'s own sentence, and no screen says it in English any more', () => {
    expect(UNREACHABLE).toBe(`Cannot reach ${APP_NAME}. Check your connection and try again.`);
    expect(readAnswer(500, null)).toEqual({ ok: false, code: "unreachable", message: UNREACHABLE });
    // Only the rules keep the English one, for where nothing is handed to them: every screen says `unreachable()`.
    const users = files().filter((name) => /\bUNREACHABLE\b/.test(file(name)));
    expect(users.sort()).toEqual(["lib/api-rules.ts", "lib/opening-rules.ts"]);
    expect(file("lib/api.ts")).toContain('export const unreachable = (): string => say(wordsNow("app").unreachable, { app: APP_NAME }, languageNow());');
    expect(files().filter((name) => file(name).includes("unreachable()")).length).toBeGreaterThanOrEqual(29);
  });

  it("\"We could not tell whether that was saved\" is the app's own sentence, handed in by the screen in the reader's language", () => {
    expect(NOT_KNOWN).toBe("We could not tell whether that was saved. Look at what the screen shows now.");
    expect(NOT_KNOWN).toBe(wordsIn("en", "app").notKnown);
    const german = "Wir konnten nicht feststellen, ob das gespeichert wurde.";
    // With nothing handed in, as before.
    expect(saidAfterStep({ ok: true, data: {} })).toBe(NOT_KNOWN);
    expect(saidAfterStep({ ok: false, code: "unreachable", message: `Cannot reach ${APP_NAME}.` })).toBe(NOT_KNOWN);
    // With the screen's own sentence: that one where nothing can be told, and the server's own sentence everywhere else.
    expect(saidAfterStep({ ok: true, data: {} }, german)).toBe(german);
    expect(saidAfterStep({ ok: true, data: { said: 3 } }, german)).toBe(german);
    expect(saidAfterStep({ ok: false, code: "unreachable", message: `Cannot reach ${APP_NAME}.` }, german)).toBe(german);
    expect(saidAfterStep({ ok: true, data: { said: "Your details were saved." } }, german)).toBe("Your details were saved.");
    expect(saidAfterStep({ ok: false, code: "not_valid", message: "Your name must be 2 to 50 characters long." }, german)).toBe("Your name must be 2 to 50 characters long.");
    expect(file("app/(tabs)/account.tsx")).toContain("saidAfterStep(await ask<AppAccountDone>(`/api/app/account/${path}`, { body }), app.notKnown)");
  });

  it('one way to draw "Not found", the screen\'s own line and "Back", each shared line from where it stands once', () => {
    const pieces = file("ui/pieces.tsx");
    expect(pieces).toContain("export function NotFound({ words, onBack }: { words: string; onBack: () => void })");
    for (const piece of ['const { notFoundTitle } = useWords("call");', 'const { back } = useWords("app");', "<Page title={notFoundTitle}>", "<Words soft>{words}</Words>", '<Button label={back} kind="plain" onPress={onBack} />']) expect(pieces).toContain(piece);
    // Every screen's own line under "Not found" is a sentence of an area now, and no mark is left (part 4, rounds one
    // and two). A conversation's (piece 4e): the area "messages". The report form's (piece 4g): the area "safety-app".
    expect(file("app/conversations/[id].tsx")).toContain("if (gone) return <NotFound words={own.notYours} onBack={back} />;");
    expect(file("app/conversations/[id].tsx")).toContain('const own = useWords("messages").app;');
    expect(file("app/conversations/[id].tsx")).not.toContain('the line under "Not found" is this screen\'s own');
    expect(file("app/report.tsx")).toContain("if (gone) return <NotFound words={own.nothingToReport} onBack={back} />;");
    expect(file("app/report.tsx")).toContain('const own = useWords("safety-app");');
    expect(file("app/report.tsx")).not.toContain('the line under "Not found" is this screen\'s own');
    expect(wordsIn("en", "safety-app").nothingToReport).toBe("There is nothing to report from here.");
    // A member's own membership is moved (piece 4b2): its line is the area "membership-app", drawn by the one piece.
    expect(file("app/memberships/[id].tsx")).toContain('const { notHere } = useWords("membership-app");');
    expect(file("app/memberships/[id].tsx")).toContain("if (gone) return <NotFound words={notHere} onBack={back} />;");
    expect(file("app/memberships/[id].tsx")).not.toContain('<Page title="Not found">');
    // A host's own membership is moved too (piece 4d): the two screens' lines are the area "host-membership-app".
    expect(file("app/host-membership/index.tsx")).toContain('const own = useWords("host-membership-app");');
    expect(file("app/host-membership/index.tsx")).toContain("if (gone) return <NotFound words={own.nothingHere} onBack={back} />;");
    expect(file("app/host-membership/change.tsx")).toContain('const { noChange } = useWords("host-membership-app");');
    expect(file("app/host-membership/change.tsx")).toContain("if (!path) return <NotFound words={noChange} onBack={back} />;");
    for (const screen of ["app/host-membership/index.tsx", "app/host-membership/change.tsx"]) {
      expect(file(screen)).not.toContain('the line under "Not found" is this screen\'s own');
      expect(file(screen)).not.toMatch(/(label|words)="[A-Z]/);
    }
    // A member's booking is moved (piece 4c): its line is the one a host's screen says under "Not found" (the area
    // "host-page": a sentence stands once), and the mark is gone.
    expect(file("app/member-book/[handle].tsx")).toContain('const { notHere } = useWords("host-page");');
    expect(file("app/member-book/[handle].tsx")).toContain("if (gone) return <NotFound words={notHere} onBack={back} />;");
    expect(file("app/member-book/[handle].tsx")).not.toContain('the line under "Not found" is this screen\'s own');
  });
});
