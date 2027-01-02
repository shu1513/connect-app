import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gettingStarted, HOSTING_WORDS } from "@/lib/profiles/hosting-words";
import { ACCOUNTS_WORDS } from "./accounts-words";
import { APP_NAME } from "./app-name";
import { HOST_PROFILE_WORDS } from "./host-profile-words";
import { HOSTING_FRAME_WORDS, needsPayouts, startButtonFor, startLine, startPlan, startReadings, startShown, threeReadings, threeSteps, withoutStretches, type StartFacts } from "./hosting-frame-words";
import { partsOf, say } from "./say";
import { sentencesOf } from "./translated";

const W = HOSTING_FRAME_WORDS;
const nobody: StartFacts = { status: null, identityPassed: false, proven: false, paid: false, payoutsReady: false, hasHours: false };
/** A reading as a page's text reads once its marks are drawn: the words inside the marks stay, the marks go. */
const read = (said: string) => partsOf(said).map((part) => (typeof part === "string" ? part : part.text)).join("");

describe('the frame of "Hosting" (plans/171, piece 3c)', () => {
  it("the head of the website's page, to the letter", () => {
    expect([W.requests, W.hours, W.testConnection]).toEqual(["Requests for calls", "Available hours (and call lengths)", "Test my connection"]);
    // No row of links to the page's parts any more (the founder, 25 December 2026): its one word still in use is the website's row "Earnings" ("Getting paid" until 1 January 2027).
    expect(W.jump).toEqual({ paid: "Earnings" });
    // One place, two keys (the website's row and the apps' screen): emails and sentences quote `app.earnings` and
    // send her to the website's row too, so a translation must give both the same word.
    expect(W.app.earnings).toBe(W.jump.paid);
    expect(Object.keys(W)).not.toContain("jumpLead");
    // The website draws the marked words as a link after the sentence; the apps say the sentence alone.
    expect(read(W.paused)).toBe("Your account is paused, so nobody can ask you for a call at the moment, whatever is set up below. Why, and what to do");
    expect(withoutStretches(W.paused, ["why"])).toBe("Your account is paused, so nobody can ask you for a call at the moment, whatever is set up below.");
  });

  // plans/176-two-steps-to-start.md, part 1.
  const host: StartFacts = { status: "approved", identityPassed: false, proven: true, paid: true, payoutsReady: false, hasHours: true };

  it('"Getting started" is two steps, each one whole sentence, counted', () => {
    // No sentence above the two (the founder, 25 December 2026: "You need step 2 to accept a call." read "as if you don't need step 1").
    expect(Object.keys(W)).not.toContain("startIntro");
    const steps = startReadings({ ...nobody, status: "pending", paid: true }, W.steps, "en");
    expect(steps.map((step) => step.key)).toEqual(["page", "accept"]);
    expect(steps.map((step) => read(step.said))).toEqual([
      "To do: 1. Set up your page: your profile, your price, your hours, and one Instagram, TikTok or YouTube account.",
      "To do: 2. Confirm who you are and set up how you get paid with Stripe.",
    ]);
    // What only a screen reader is told is a marked stretch of the sentence.
    expect(partsOf(steps[1].said)).toEqual([{ mark: "sr", text: "To do:" }, " 2. Confirm who you are and set up how you get paid with Stripe."]);
    // Someone with no profile yet has no price yet, and will have one: step 2 names both, also after an ID check as a customer.
    expect(startReadings(nobody, W.steps, "en").map((step) => read(step.said))[1]).toBe("To do: 2. Confirm who you are and set up how you get paid with Stripe.");
    expect(startReadings({ ...nobody, identityPassed: true }, W.steps, "en")[1]).toMatchObject({ done: false, open: { identity: false, payouts: true } });
    expect(steps[0].missing).toEqual(["calendar", "account"]);
    expect(steps[1].open).toEqual({ identity: true, payouts: true });
    // Someone who has not applied: only her profile to go to.
    const first = startReadings(nobody, W.steps, "en");
    expect(first[0].missing).toEqual(["profile"]);
    // A host whose price is zero (a few old test hosts): no word of payouts.
    expect(read(startReadings({ ...nobody, status: "pending" }, W.steps, "en")[1].said)).toBe("To do: 2. Confirm who you are.");
  });

  it("a done step says so; step 1 is done before step 2, and people can then ask her", () => {
    const steps = startReadings(host, W.steps, "en");
    expect(steps.map((step) => read(step.said))).toEqual([
      "Done: 1. Set up your page: your profile, your price, your hours, and one Instagram, TikTok or YouTube account.",
      "To do: 2. Confirm who you are and set up how you get paid with Stripe.",
    ]);
    expect(steps.map((step) => step.done)).toEqual([true, false]);
    expect(startReadings({ ...host, identityPassed: true, payoutsReady: true }, W.steps, "en").map((step) => step.done)).toEqual([true, true]);
    // The ID check alone, or the payouts alone, do not finish step 2 for a host who charges.
    expect(startReadings({ ...host, identityPassed: true }, W.steps, "en")[1]).toMatchObject({ done: false, open: { identity: false, payouts: true } });
    expect(startReadings({ ...host, payoutsReady: true }, W.steps, "en")[1]).toMatchObject({ done: false, open: { identity: true, payouts: false } });
  });

  it("the list stays until both steps are done and her page is showing", () => {
    const shown = (facts: StartFacts) => startShown(facts, startPlan(facts, W.steps));
    expect(shown(nobody)).toBe(true);
    expect(shown(host)).toBe(true);
    expect(shown({ ...host, identityPassed: true, payoutsReady: true })).toBe(false);
    // Everything is done and her page is kept from showing: the list stays, with the sentence that says why.
    for (const status of ["pending", "declined", "suspended"]) expect(shown({ ...host, identityPassed: true, payoutsReady: true, status })).toBe(true);
    expect(startPlan({ ...host, identityPassed: true, payoutsReady: true, status: "suspended" }, W.steps)[0].note).toBe("Your page is suspended. Contact support if you think this is a mistake.");
  });

  it('the three large steps (plans/180): "Create my account", then the two steps, each done, the one she is on, or to come', () => {
    const states = (facts: StartFacts | null) => threeSteps(facts && startPlan(facts, W.steps)).map((step) => `${step.key} ${step.state}`);
    // Still making her account: the sign-up form, "Check your email", the welcome step.
    expect(states(null)).toEqual(["account now", "page later", "accept later"]);
    // On her Hosting page her account is made. The step she is on is the first that is not finished.
    expect(states(nobody)).toEqual(["account done", "page now", "accept later"]);
    const host: StartFacts = { status: "approved", identityPassed: false, proven: true, paid: true, payoutsReady: false, hasHours: true };
    expect(states(host)).toEqual(["account done", "page done", "accept now"]);
    expect(states({ ...host, identityPassed: true, payoutsReady: true })).toEqual(["account done", "page done", "accept done"]);
    // Out of order: her ID and her payouts before her hours.
    expect(states({ ...host, hasHours: false, identityPassed: true, payoutsReady: true })).toEqual(["account done", "page now", "accept done"]);
  });

  it("the three are read by their names, with what a screen reader is told in place of the tick or the ring", () => {
    expect([W.three.page, W.three.accept]).toEqual(["Set up my profile", "Verify who I am and set up payouts"]);
    const names = { account: "Create my account", page: W.three.page, accept: W.three.accept };
    const read = threeReadings(threeSteps(startPlan(nobody, W.steps)), names, W.three, "en");
    expect(read.map((step) => partsOf(step.said))).toEqual([
      [{ mark: "sr", text: "Done:" }, " Create my account"],
      [{ mark: "sr", text: "To do:" }, " Set up my profile"],
      [{ mark: "sr", text: "To do:" }, " Verify who I am and set up payouts"],
    ]);
    expect(read.map((step) => step.state)).toEqual(["done", "now", "later"]);
  });

  it("a host whose price is zero needs no payout account; someone with no profile yet will have a price", () => {
    expect(needsPayouts({ status: null, paid: false })).toBe(true);
    expect(needsPayouts({ status: "pending", paid: false })).toBe(false);
    expect(needsPayouts({ status: "pending", paid: true })).toBe(true);
  });

  it("one button for what she still needs to accept (part 3): both, or the one that is left, or none", () => {
    expect(W.startBoth).toBe("Confirm my ID and set up payouts");
    expect(startButtonFor("to_do", true)).toBe("both");
    expect(startButtonFor("to_do", false)).toBe("identity");
    expect(startButtonFor("passed", true)).toBe("payouts");
    // A check that is under way, or has no tries left, is not started again: the payout form is still offered.
    expect(startButtonFor("pending", true)).toBe("payouts");
    expect(startButtonFor("no_tries", true)).toBe("payouts");
    for (const stand of ["passed", "pending", "no_tries"] as const) expect(startButtonFor(stand, false)).toBeNull();
  });

  it("the phone apps say a step after their tick or ring: the counted sentence without what a screen reader is told", () => {
    expect(startReadings(host, W.steps, "en").map((step) => startLine(step.said))).toEqual([
      "1. Set up your page: your profile, your price, your hours, and one Instagram, TikTok or YouTube account.",
      "2. Confirm who you are and set up how you get paid with Stripe.",
    ]);
  });

  it("every reading of every step marks what a screen reader is told once, has its count, and no other mark", () => {
    for (const [key, step] of Object.entries(W.steps)) {
      const readings = Object.entries(step).filter(([, sentence]) => typeof sentence === "string") as Array<[string, string]>;
      expect(readings.length, key).toBeGreaterThanOrEqual(2);
      for (const [name, sentence] of readings) {
        const marks = partsOf(sentence).flatMap((part) => (typeof part === "string" ? [] : [part.mark]));
        expect(marks, `${key}.${name}`).toEqual(["sr"]);
        expect(sentence, `${key}.${name}`).toContain("{n}");
      }
    }
  });

  it("the English copies the check scripts read are these sentences", () => {
    for (const facts of [nobody, { ...nobody, status: "pending" }, { ...host, identityPassed: true, payoutsReady: true }] as StartFacts[]) {
      const old = gettingStarted(facts);
      const now = startPlan(facts, W.steps);
      expect(old.map((step) => [step.key, step.done, step.note])).toEqual(now.map((step) => [step.key, step.done, step.note]));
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
    // The card "My host profile" is the area "host-profile", the card of her accounts the area "accounts". The
    // apps' two money rows have their own names since 1 January 2027: "My payout account" and "Earnings".
    const P = HOST_PROFILE_WORDS;
    const A = ACCOUNTS_WORDS;
    expect(say(P.reason, { reason: "The handle {x} was misleading." }, "en")).toBe("The reason: The handle {x} was misleading.");
    expect(say(P.summary, { name: "Maya", app: APP_NAME, handle: "maya", country: "United States" }, "en")).toBe(`Maya · My ${APP_NAME} address: /@maya · United States`);
    expect({ profileTitle: P.title, changeProfile: P.change, noAccounts: A.noneYet, accounts: A.myAccounts, howToConnect: A.howToConnect, ...W.app }).toMatchObject({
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
      payouts: "My payout account",
      earnings: "Earnings",
    });
  });

  it("a translation may put the count and the screen reader's words in another order", () => {
    // A made-up language: the count written after the sentence.
    const other = { ...W.steps, page: { ...W.steps.page, done: "Seite eingerichtet ({n}) <sr>(erledigt)</sr>", toDo: "Seite einrichten ({n}) <sr>(offen)</sr>" } } as unknown as typeof W.steps;
    const steps = startReadings(nobody, other, "de");
    expect(partsOf(steps[0].said)).toEqual(["Seite einrichten (1) ", { mark: "sr", text: "(offen)" }]);
    expect(startLine(steps[0].said)).toBe("Seite einrichten (1)");
    expect(startLine(startReadings({ ...nobody, status: "approved", proven: true, hasHours: true }, other, "de")[0].said)).toBe("Seite eingerichtet (1)");
  });

  it("says nothing about a membership, a project, a contribution, a diary or a tip: the phone apps carry this area", () => {
    const all = sentencesOf(W).map((one) => one.english).join(" ").toLowerCase();
    for (const word of ["member", "project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
    // The page has no row of links to its parts (the founder, 25 December 2026), so nothing of it is said from anywhere.
    const page = readFileSync("src/app/host/page.tsx", "utf8");
    for (const piece of ["data-jump-links", "jumpLead", "jumpRow", "const jumps"]) expect(page).not.toContain(piece);
  });

  it("the website's page and the apps' door read the frame from the area, in the reader's language", () => {
    const page = readFileSync("src/app/host/page.tsx", "utf8");
    for (const piece of ['words(language, "hosting")', 'words(language, "host-terms")', "startReadings(", "said.steps, language)"]) expect(page).toContain(piece);
    for (const piece of [">Hosting</h1>", "Requests for calls", "Test my connection", "On this page", "Why, and what to do", '"Done: "', "I have read and accept the", "The reason:"]) expect(page).not.toContain(piece);
    const door = readFileSync("src/lib/app-door/hosting.ts", "utf8");
    for (const piece of ['words(language, "hosting")', 'words(language, "host-terms")', "startReadings(facts, said.steps, language)"]) expect(door).toContain(piece);
    expect(readFileSync("src/app/api/app/hosting/route.ts", "utf8")).toContain("asked.language");
  });
});
