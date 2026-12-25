import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gettingStarted, HOSTING_WORDS } from "@/lib/profiles/hosting-words";
import { ACCOUNTS_WORDS } from "./accounts-words";
import { APP_NAME } from "./app-name";
import { HOST_PROFILE_WORDS } from "./host-profile-words";
import { HOSTING_FRAME_WORDS, startLine, startPlan, startReadings, withoutStretches, type StartFacts } from "./hosting-frame-words";
import { partsOf, say } from "./say";
import { sentencesOf } from "./translated";

const W = HOSTING_FRAME_WORDS;
const nobody: StartFacts = { status: null, identityPassed: false, proven: false, paid: false, payoutsReady: false, hasHours: false };
/** A reading as a page's text reads once its marks are drawn: the words inside the marks stay, the marks go. */
const read = (said: string) => partsOf(said).map((part) => (typeof part === "string" ? part : part.text)).join("");

describe('the frame of "Hosting" (plans/171, piece 3c)', () => {
  it("the head of the website's page, to the letter", () => {
    expect([W.requests, W.hours, W.testConnection]).toEqual(["Requests for calls", "Available hours (and call lengths)", "Test my connection"]);
    expect([W.jumpRow, W.jumpLead]).toEqual(["On this page", "On this page:"]);
    expect(Object.values(W.jump)).toEqual(["Profile", "Social accounts", "Photo", "Getting paid", "Cancelling rule", "Who can ask"]);
    // The website draws the marked words as a link after the sentence; the apps say the sentence alone.
    expect(read(W.paused)).toBe("Your account is paused, so nobody can ask you for a call at the moment, whatever is set up below. Why, and what to do");
    expect(withoutStretches(W.paused, ["why"])).toBe("Your account is paused, so nobody can ask you for a call at the moment, whatever is set up below.");
  });

  it('"Getting started" for someone who has not applied: each step is one whole sentence, counted, as the page has always read', () => {
    const steps = startReadings(nobody, W.steps, "en");
    expect(steps.map((step) => step.key)).toEqual(["profile", "account", "approval", "identity", "calendar"]);
    expect(steps.map((step) => read(step.said))).toEqual([
      "To do: 1. Fill in your profile. My host profile",
      "To do: 2. Prove one Instagram, TikTok or YouTube account.",
      "To do: 3. Your page goes live.",
      "To do: 4. Confirm who you are, with a photo of your ID and a selfie. You need this to accept a call. Start the check",
      "To do: 5. Set up your calendar: your time zone, the call lengths you offer, and your hours. Available hours",
    ]);
    expect(steps.map((step) => step.note)).toEqual([undefined, "You can do this once your profile is sent (step 1).", "This happens by itself after steps 1 and 2.", "You can do it now, so you can accept your first request right away.", undefined]);
    // What only a screen reader is told, and the link, are marked stretches of the sentence.
    expect(partsOf(steps[0].said)).toEqual([{ mark: "sr", text: "To do:" }, " 1. Fill in your profile. ", { mark: "go", text: "My host profile" }]);
  });

  it("a host who charges has six steps; a done step says so and has no link", () => {
    const steps = startReadings({ status: "approved", identityPassed: true, proven: true, paid: true, payoutsReady: false, hasHours: true }, W.steps, "en");
    expect(steps.map((step) => read(step.said))).toEqual([
      "Done: 1. Fill in your profile.",
      "Done: 2. Prove one Instagram, TikTok or YouTube account.",
      "Done: 3. Your page goes live.",
      "Done: 4. Confirm who you are, with a photo of your ID and a selfie. You need this to accept a call.",
      "To do: 5. Set up payouts, so you can be paid for calls. Getting paid",
      "Done: 6. Set up your calendar: your time zone, the call lengths you offer, and your hours.",
    ]);
    // With a profile, the account's step leads to her accounts.
    const pending = startReadings({ ...nobody, status: "pending" }, W.steps, "en");
    expect(read(pending[1].said)).toBe("To do: 2. Prove one Instagram, TikTok or YouTube account. My social media accounts");
    expect(pending[1].note).toBeUndefined();
  });

  it("the phone apps say a step after their tick or ring: the counted sentence without what a screen reader is told and without the link", () => {
    expect(startReadings(nobody, W.steps, "en").map((step) => startLine(step.said))).toEqual([
      "1. Fill in your profile.",
      "2. Prove one Instagram, TikTok or YouTube account.",
      "3. Your page goes live.",
      "4. Confirm who you are, with a photo of your ID and a selfie. You need this to accept a call.",
      "5. Set up your calendar: your time zone, the call lengths you offer, and your hours.",
    ]);
  });

  it("every reading of every step marks what a screen reader is told once, has its count, and only a step still to do has a link", () => {
    for (const [key, step] of Object.entries(W.steps)) {
      const readings = Object.entries(step).filter(([name]) => name === "done" || name.startsWith("toDo")) as Array<[string, string]>;
      expect(readings.length, key).toBeGreaterThanOrEqual(2);
      for (const [name, sentence] of readings) {
        const marks = partsOf(sentence).flatMap((part) => (typeof part === "string" ? [] : [part.mark]));
        expect(marks.filter((mark) => mark === "sr"), `${key}.${name}`).toHaveLength(1);
        expect(sentence, `${key}.${name}`).toContain("{n}");
        if (name === "done") expect(marks, `${key}.${name}`).toEqual(["sr"]);
        expect(marks.filter((mark) => mark !== "sr" && mark !== "go"), `${key}.${name}`).toEqual([]);
      }
    }
  });

  it("the English copies the check scripts and older copies of the app read are these sentences, cut the old way", () => {
    for (const facts of [nobody, { ...nobody, status: "pending" }, { ...nobody, status: "approved", paid: true, payoutsReady: true, hasHours: true, proven: true, identityPassed: true }] as StartFacts[]) {
      const old = gettingStarted(facts);
      const now = startPlan(facts, W.steps);
      expect(old.map((step) => [step.key, step.done, step.note])).toEqual(now.map((step) => [step.key, step.done, step.note]));
      // The old sentence with its number in front is the new one without its marked stretches.
      old.forEach((step, at) => expect(`${at + 1}. ${step.text}`).toBe(startLine(say(now[at].sentences.done, { n: at + 1 }, "en"))));
    }
    expect(HOSTING_WORDS.applyIntro).toBe(say(W.applyIntro, { app: APP_NAME }, "en"));
    expect(HOSTING_WORDS.onWebsite).toBe(`This is done on ${APP_NAME}'s website for now, under "Hosting".`);
    expect(HOSTING_WORDS.payoutsLastKnown).toBe(`This shows what ${APP_NAME} last knew about your payout account.`);
    expect(HOSTING_WORDS.paused).toBe("Your account is paused, so nobody can ask you for a call at the moment, whatever is set up below.");
    // (Where a profile stands is the area "host-profile" since the pieces were joined: a sentence stands once.)
    expect([HOST_PROFILE_WORDS.approvedHidden, HOST_PROFILE_WORDS.approvedPublic, HOST_PROFILE_WORDS.suspended]).toEqual(["Your page is ready, but hidden by you. Nobody can find it.", "Your page is public:", "Your profile has been suspended and is not public. Contact support if you think this is a mistake."]);
    expect([HOSTING_WORDS.appliedLive, HOSTING_WORDS.boxSaved, HOST_PROFILE_WORDS.reasonElsewhere, HOSTING_WORDS.applyConnected]).toEqual(["Your host profile is saved.", "Thank you. That is saved.", "The reason is in the email we sent you, and on the website.", "The accounts you have connected and your photo will be shown on your page."]);
  });

  it("where a profile stands, and the rows of the apps' screen, to the letter: each from the one area it stands in", () => {
    // The card "My host profile" is the area "host-profile", the card of her accounts the area "accounts", and the
    // button "Getting paid" under "Getting started" is the jump link's word.
    const P = HOST_PROFILE_WORDS;
    const A = ACCOUNTS_WORDS;
    expect(say(P.reason, { reason: "The handle {x} was misleading." }, "en")).toBe("The reason: The handle {x} was misleading.");
    expect(say(P.summary, { name: "Maya", app: APP_NAME, handle: "maya", country: "United States" }, "en")).toBe(`Maya · My ${APP_NAME} address: /h/maya · United States`);
    expect({ startPayouts: W.jump.paid, profileTitle: P.title, changeProfile: P.change, noAccounts: A.noneYet, accounts: A.myAccounts, howToConnect: A.howToConnect, ...W.app }).toMatchObject({
      startPayouts: "Getting paid",
      hours: "Available hours",
      profileTitle: "My host profile",
      changeProfile: "Change my profile",
      apply: "Apply to host",
      aboutHosting: "About hosting",
      noAccounts: "None yet.",
      accounts: "My accounts",
      howToConnect: "How to connect an account",
      aboutPhoto: "About my photo",
      changePhoto: "Change or remove my photo",
      choosePhoto: "Choose a photo",
      payouts: "Getting paid: my payout account",
      earnings: "My earnings",
    });
  });

  it("a translation may put the count, the link and the screen reader's words in another order", () => {
    // A made-up language: the link first, the count written after the sentence.
    const other = {
      ...W.steps,
      profile: { done: "{n}) Profil ausgefüllt <sr>(erledigt)</sr>", toDo: "<go>Zum Profil</go>: {n}) Profil ausfüllen <sr>(offen)</sr>" },
      account: { ...W.steps.account, later: "Erst nach Schritt 1." },
    } as unknown as typeof W.steps;
    const steps = startReadings(nobody, other, "de");
    expect(partsOf(steps[0].said)).toEqual([{ mark: "go", text: "Zum Profil" }, ": 1) Profil ausfüllen ", { mark: "sr", text: "(offen)" }]);
    expect(startLine(steps[0].said)).toBe(": 1) Profil ausfüllen");
    expect(steps[1].note).toBe("Erst nach Schritt 1.");
    expect(startLine(startReadings({ ...nobody, status: "pending" }, other, "de")[0].said)).toBe("1) Profil ausgefüllt");
  });

  it("says nothing about a membership, a project, a contribution, a diary or a tip: the phone apps carry this area", () => {
    const all = sentencesOf(W).map((one) => one.english).join(" ").toLowerCase();
    for (const word of ["member", "project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
    // The membership's jump link is said from an area the phone apps do not carry (piece 4d; "Membership",
    // src/lib/membership/host-said.test.ts). The project's is said from an area only the website reads (piece 4k;
    // "Project", src/lib/projects/words.test.ts).
    const page = readFileSync("src/app/host/page.tsx", "utf8");
    expect(page).toContain('["membership", words(language, "host-membership").title]');
    expect(page).toContain('["project", words(language, "project").jump]');
  });

  it("the website's page and the apps' door read the frame from the area, in the reader's language", () => {
    const page = readFileSync("src/app/host/page.tsx", "utf8");
    for (const piece of ['words(language, "hosting")', 'words(language, "host-terms")', "startReadings(", "said.steps, language)", "{said.jumpLead}", "aria-label={said.jumpRow}"]) expect(page).toContain(piece);
    for (const piece of [">Hosting</h1>", "Requests for calls", "Test my connection", "On this page", "Why, and what to do", '"Done: "', "I have read and accept the", "The reason:"]) expect(page).not.toContain(piece);
    const door = readFileSync("src/lib/app-door/hosting.ts", "utf8");
    for (const piece of ['words(language, "hosting")', 'words(language, "host-terms")', "startReadings(facts, said.steps, language)"]) expect(door).toContain(piece);
    expect(readFileSync("src/app/api/app/hosting/route.ts", "utf8")).toContain("asked.language");
  });
});
