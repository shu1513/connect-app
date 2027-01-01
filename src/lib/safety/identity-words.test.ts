import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Only the kinds of refusal are tried here: everything that asks the database or Stripe is covered by the check scripts.
vi.mock("@/db", async () => ({ db: {}, schema: await import("@/db/schema") }));
vi.mock("server-only", () => ({}));

import { AgreementError, hostingLines, STALE_AGREEMENTS } from "@/legal/accept";
import { AGREEMENT_REFUSALS } from "@/legal/refusal-words";
import { APP_NAME } from "@/lib/home/app-name";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import { ID_CHECK_WORDS, STRIPE_ID_HELP } from "@/lib/home/id-check-words";
import { isRefusal, Refusal } from "@/lib/home/refusal";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { AREAS } from "@/words/areas";
import { refusalAreas, refusalSaid, saidIn } from "@/words/said";
import { IdentityError } from "./identity";
import { idCheckTitle, idNeededSaid } from "./identity-said";
import {
  agreePlain,
  agreeSaid,
  HOST_ID_WORDS,
  hostIdNeededWords,
  ID_CHECK_EMAILS,
  ID_CHECK_REFUSALS,
  ID_CHECK_TERMS,
  idNeededLineOf,
  idNeededWith,
  noTriesSaid,
  noticeTitleSaid,
  refusalWords,
  triesSaid,
  whatPlain,
} from "./identity-words";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const leaves = (value: unknown): unknown[] => (value !== null && typeof value === "object" ? Object.values(value).flatMap(leaves) : [value]);

describe("the identity check's areas (plans/171, part 3, piece 3g)", () => {
  it("are four areas of sentences only, each sentence sound", () => {
    expect(AREAS["id-check"]).toBe(ID_CHECK_WORDS);
    expect(AREAS["id-check-terms"]).toBe(ID_CHECK_TERMS);
    expect(AREAS["id-check-refusals"]).toBe(ID_CHECK_REFUSALS);
    expect(AREAS["agreement-refusals"]).toBe(AGREEMENT_REFUSALS);
    for (const area of [ID_CHECK_WORDS, ID_CHECK_TERMS, ID_CHECK_REFUSALS, AGREEMENT_REFUSALS]) {
      expect(leaves(area).filter((leaf) => typeof leaf !== "string")).toEqual([]);
      expect(sentencesOf(area).flatMap((one) => faultsOfEnglish(one.english).map((fault) => `${one.name}: ${fault}`))).toEqual([]);
    }
  });

  it('a sentence stands once: "Verify who I am", "My account" and "Continue" are other areas\' words', () => {
    const mine = [ID_CHECK_WORDS, ID_CHECK_TERMS, ID_CHECK_REFUSALS, AGREEMENT_REFUSALS].flatMap((area) => sentencesOf(area).map((one) => one.english));
    expect(new Set(mine).size).toBe(mine.length);
    for (const elsewhere of [BOOKING_WORDS.confirmId.button, FRAME_WORDS.account, SIGN_IN_WORDS.goOn]) expect(mine).not.toContain(elsewhere);
    expect([BOOKING_WORDS.confirmId.button, FRAME_WORDS.account, SIGN_IN_WORDS.goOn]).toEqual(["Verify who I am", "My account", "Continue"]);
    expect(idCheckTitle("en")).toBe("Verify who I am");
  });

  it("what a person agrees to is an area of its own, of exactly these two sentences, word for word", () => {
    // plans/176-two-steps-to-start.md, part 4: one small line with a link to the notice; no box is ticked.
    expect(ID_CHECK_TERMS).toEqual({
      agree: "By continuing you agree to the <notice>Identity Check Notice</notice>.",
      own: "I am doing this check myself, with my own ID. If I host calls, I am the person customers will see on them. If someone else manages my page, they must hand this step to me.",
    });
    // With its marks for whoever draws the link; and plain, for a copy of the phone app from before then.
    expect(agreeSaid(ID_CHECK_TERMS, "en")).toBe("By continuing you agree to the <notice>Identity Check Notice</notice>.");
    expect(agreePlain(ID_CHECK_TERMS, "en")).toBe("By continuing you agree to the Identity Check Notice.");
    // (The button that starts a check reads as the page is named, `idCheckTitle`: a sentence stands once. Since
    // plans/200 there is no "Start a new check": a running check has no button beside it.)
    expect(Object.keys(ID_CHECK_TERMS)).not.toContain("startAgain");
    // None of them stands in an area a round of translating takes without the lawyer.
    const agreed = Object.values(ID_CHECK_TERMS) as string[];
    expect(sentencesOf(ID_CHECK_WORDS).filter((one) => agreed.includes(one.english))).toEqual([]);
  });
});

describe('the page "Verify who I am" reads in English as it always did', () => {
  it("the page's own sentences", () => {
    expect(ID_CHECK_WORDS.passed).toBe("Done. Your identity is confirmed.");
    expect(ID_CHECK_WORDS.what).toBe("To confirm who you are and that you are 18 or older, follow <stripe>Stripe</stripe>'s identity confirmation steps.");
    expect(whatPlain(ID_CHECK_WORDS)).toBe("To confirm who you are and that you are 18 or older, follow Stripe's identity confirmation steps.");
    expect(STRIPE_ID_HELP).toBe("https://support.stripe.com/questions/stripe-identity-faq");
    expect(ID_CHECK_WORDS.pending).toBe("Your last check is still being looked at. This usually takes a minute or two.");
    // The website has its waiting screen (plans/200): the founder's two lines, and Astra's for after three minutes.
    expect([ID_CHECK_WORDS.verifying, ID_CHECK_WORDS.verifyingHow, ID_CHECK_WORDS.verifyingLong]).toEqual(["Stripe is verifying…", "This may take 1 to 2 minutes.", "This is taking longer than usual. You can come back later."]);
    expect(ID_CHECK_WORDS).not.toHaveProperty("pendingReload");
    expect(ID_CHECK_WORDS.confirmed).toBe("Your identity is confirmed.");
    expect(ID_CHECK_WORDS.why).toEqual({
      expired: "Your ID has expired. Please use one that is still valid.",
      selfie: "Your selfie did not match the photo on your ID. Please try again.",
      kind: "This ID cannot be checked. Please use a passport, a driving licence or an ID card.",
    });
    expect(noTriesSaid(ID_CHECK_WORDS, "en")).toBe("You have used all 3 tries. Please write to us.");
    expect([3, 2, 1].map((left) => triesSaid(ID_CHECK_WORDS, left, "en"))).toEqual(["3 of 3 tries left", "2 of 3 tries left", "1 of 3 tries left"]);
    expect(ID_CHECK_WORDS.noticeOpen).toBe("open it on its own page");
    expect(ID_CHECK_WORDS.small).toBe("Hosts you ask for a call can see that your ID is confirmed. They never see your ID, your photos or the name on it.");
    expect(ID_CHECK_WORDS.notStarted).toBe("The check could not be started. Please try again.");
    // "Continue where I was" is gone (plans/200, decision 5): someone who has passed is sent back at once.
    expect(ID_CHECK_WORDS.backWhere).toBe("Back to where I was");
    expect(ID_CHECK_WORDS).not.toHaveProperty("goOnWhere");
  });

  it("the notice keeps its own name, a legal document's; only \"draft\" is said around it", () => {
    expect(noticeTitleSaid(ID_CHECK_WORDS, "Identity Check Notice", false, "en")).toBe("Identity Check Notice");
    expect(noticeTitleSaid(ID_CHECK_WORDS, "Identity Check Notice", true, "en")).toBe("Identity Check Notice (draft, not in force yet)");
  });

  it("a check refused for its ID: each kind has its own sentence, and none names an account", () => {
    expect(refusalWords(ID_CHECK_WORDS, "same_id", "en")).toBe(
      `This ID is already linked to another ${APP_NAME} account. One person can have one account. We have sent an email to that account's address, so you can find it. If you cannot use that account, write to us.`,
    );
    expect(refusalWords(ID_CHECK_WORDS, "same_id_gone", "en")).toBe(`This ID cannot be used for a new ${APP_NAME} account. If you think this is a mistake, write to us.`);
    expect(refusalWords(ID_CHECK_WORDS, "unreadable", "en")).toBe(
      "We could not read the number on this ID. Please try again, or use another ID (a passport, a driving licence or an ID card). This did not use up one of your tries.",
    );
    expect(refusalWords(ID_CHECK_WORDS, null, "en")).toBeNull();
    expect(ID_CHECK_WORDS.sameIdGone).not.toContain("email");
  });

  it("back from Stripe's pages, on the website and for someone who came from the phone app", () => {
    expect(ID_CHECK_WORDS).not.toHaveProperty("backPassed");
    expect([ID_CHECK_WORDS.backNotThrough, ID_CHECK_WORDS.backNotRead]).toEqual([
      "The check did not go through. You can try again.",
      "We could not read the result from Stripe just now. Please reload this page in a minute.",
    ]);
    expect(ID_CHECK_WORDS.done).toEqual({
      tab: "Back to {app}",
      title: "Thank you",
      words: "Return to the {app} app to see where your check stands. You can close this page.",
      button: "Return to the {app} app",
    });
  });

  it("what the phone apps say by themselves on their screen", () => {
    expect(ID_CHECK_WORDS.app).toEqual({ tickFirst: "Please tick the box first.", notOpened: "The page for the check could not be opened on this phone. Please try again." });
  });

  it("the emails: the one to the account that has the ID is read from its area and is English to the letter; the three lines of a new request's email stay as they were, outside every area", () => {
    expect(ID_CHECK_EMAILS.holderSubject).toBe(`Someone tried to use your ID for another ${APP_NAME} account`);
    expect(ID_CHECK_EMAILS.holderEmail).toBe(
      `Someone tried to use the ID on your ${APP_NAME} account to confirm a new account. That check was refused: one ID can be linked to one account only.\n\nIf it was you: one person can have one account, and this is yours. Sign in with this email address.\n\nIf it was not you, write to us.`,
    );
    expect(ID_CHECK_EMAILS.holderEmail).not.toMatch(/@|name/i);
    expect([HOST_ID_WORDS.inEmail, HOST_ID_WORDS.inEmailPending, HOST_ID_WORDS.inEmailNoTries]).toEqual([
      "Before you can accept it, confirm your ID. The button is on that page.",
      "Before you can accept it, your ID check has to be finished. See where it stands:",
      "Before you can accept it, you need to confirm who you are, and you have used all 3 tries of the ID check. Please write to us.",
    ]);
    const handedOut = Object.values(AREAS).flatMap((area) => sentencesOf(area).map((one) => one.english));
    // (The three lines of the email about a new request are moved: that email reads them from the area
    // "booking-email-terms", in the host's language. Piece 5b; src/lib/booking/email-words.test.ts holds the two equal.)
    // The email to the holder is written for its receiver from the area "safety-email-terms" (plans/171, part 5, piece 5j).
    const terms = AREAS["safety-email-terms"];
    expect(ID_CHECK_EMAILS.holderSubject).toBe(terms.idSubject.replace("{app}", APP_NAME));
    expect(ID_CHECK_EMAILS.holderEmail).toBe([terms.idRefused.replace("{app}", APP_NAME), terms.idYours, terms.idNotYou].join("\n\n"));
  });
});

describe("the line a host reads until she has passed (plans/82)", () => {
  it("reads in English as it always did, for each place she stands", () => {
    expect(hostIdNeededWords("to_do", HOST_ID_WORDS.toAccept)).toEqual({ line: "Confirm who you are to accept this request.", button: "Verify who I am" });
    expect(hostIdNeededWords("to_do", HOST_ID_WORDS.toUse)).toEqual({ line: "Confirm who you are to use this.", button: "Verify who I am" });
    for (const line of [HOST_ID_WORDS.toAccept, HOST_ID_WORDS.toUse]) {
      expect(hostIdNeededWords("pending", line)).toEqual({ line: "Your ID check is not finished yet.", button: "See where my check stands" });
      expect(hostIdNeededWords("no_tries", line)).toEqual({ line: "You have used all 3 tries of the ID check. Please write to us.", button: null });
      expect(hostIdNeededWords("passed", line)).toBeNull();
    }
  });

  it("asked by a sentence's name or by its English, in English it is the same answer", () => {
    expect([idNeededLineOf("toAccept"), idNeededLineOf(HOST_ID_WORDS.toAccept), idNeededLineOf("toUse"), idNeededLineOf(HOST_ID_WORDS.toUse)]).toEqual(["toAccept", "toAccept", "toUse", "toUse"]);
    for (const stand of ["passed", "pending", "no_tries", "to_do"] as const) {
      expect(idNeededSaid(stand, "toAccept", "en")).toEqual(hostIdNeededWords(stand, HOST_ID_WORDS.toAccept));
      expect(idNeededSaid(stand, "toUse", "en")).toEqual(hostIdNeededWords(stand, HOST_ID_WORDS.toUse));
    }
  });

  it("the names the code had before are the areas' own entries, not copies", () => {
    expect(HOST_ID_WORDS.toAccept).toBe(ID_CHECK_WORDS.needed.toAccept);
    expect(HOST_ID_WORDS.toUse).toBe(ID_CHECK_WORDS.needed.toUse);
    expect(HOST_ID_WORDS.button).toBe(BOOKING_WORDS.confirmId.button);
    expect([HOST_ID_WORDS.refusedAccept, HOST_ID_WORDS.refusedNow, HOST_ID_WORDS.refusedMembership, HOST_ID_WORDS.refusedKeep]).toEqual([
      ID_CHECK_REFUSALS.beforeAccept,
      ID_CHECK_REFUSALS.beforeNow,
      ID_CHECK_REFUSALS.beforeMembership,
      ID_CHECK_REFUSALS.beforeKeep,
    ]);
  });
});

describe("what the server refuses with", () => {
  it("reads in English as it always did", () => {
    expect(ID_CHECK_REFUSALS).toEqual({
      passedAlready: "You have already passed the identity check.",
      noTriesLeft: "You have used all your tries. Please write to us.",
      noStripePage: "Stripe did not return a page to go to. Please try again.",
      beforeAccept: "Confirm who you are before you accept a request.",
      beforeNow: "Confirm who you are before you switch on Available now.",
      beforeMembership: "Confirm who you are before you offer a membership.",
      beforeKeep: "Confirm who you are before you keep or propose a time for someone.",
    });
    expect(AGREEMENT_REFUSALS).toEqual({ changed: "These documents have changed since this page was opened. Please read them again." });
    expect(STALE_AGREEMENTS).toBe(AGREEMENT_REFUSALS.changed);
  });

  it("each is thrown as a refusal that knows its sentence, with the English message it always had", () => {
    for (const sentence of Object.values(ID_CHECK_REFUSALS)) {
      const error = new IdentityError(sentence);
      expect(error).toBeInstanceOf(Refusal);
      expect(error.message).toBe(sentence);
      expect(isRefusal(error, sentence)).toBe(true);
      expect(refusalSaid(error, "en")).toBe(sentence);
    }
    const stale = new AgreementError(STALE_AGREEMENTS);
    expect(stale).toBeInstanceOf(Refusal);
    expect(stale).toBeInstanceOf(Error);
    expect(stale).not.toBeInstanceOf(IdentityError);
    expect(stale.message).toBe("These documents have changed since this page was opened. Please read them again.");
    expect(isRefusal(stale, AGREEMENT_REFUSALS.changed)).toBe(true);
    // A refusal thrown under a name from before piece 3g is the same refusal.
    expect(isRefusal(new Refusal(HOST_ID_WORDS.refusedKeep), ID_CHECK_REFUSALS.beforeKeep)).toBe(true);
  });

  it("both areas are looked in for a refusal's sentence, and no refusal stands in two such areas", () => {
    expect(refusalAreas()).toEqual(expect.arrayContaining(["id-check-refusals", "agreement-refusals"]));
    const all = refusalAreas().flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english));
    for (const sentence of [...Object.values(ID_CHECK_REFUSALS), ...Object.values(AGREEMENT_REFUSALS)]) expect(all.filter((one) => one === sentence), sentence).toHaveLength(1);
    // Found there for a reader of another language (English until the founder says "translate").
    const german = saidIn(["id-check-refusals", "agreement-refusals"], "de");
    expect(german.get(ID_CHECK_REFUSALS.passedAlready)).toBeTruthy();
    expect(german.get(AGREEMENT_REFUSALS.changed)).toBeTruthy();
  });
});

describe("another language orders a sentence its own way", () => {
  // Made-up translations, only to show that each sentence is filled whole. No translation file is read.
  const german = translated(ID_CHECK_WORDS, {
    tries: [ID_CHECK_WORDS.tries, "Von {tries, plural, one {# Versuch} other {# Versuchen}} noch {left} übrig"],
    noTries: [ID_CHECK_WORDS.noTries, "Schreib uns bitte: {tries, plural, one {dein # Versuch ist} other {alle # Versuche sind}} verbraucht."],
    noticeDraft: [ID_CHECK_WORDS.noticeDraft, "Entwurf, noch nicht in Kraft: {notice}"],
    sameIdGone: [ID_CHECK_WORDS.sameIdGone, "Für ein neues Konto bei {app} kann dieser Ausweis nicht verwendet werden."],
    "needed.toUse": [ID_CHECK_WORDS.needed.toUse, "Um das zu nutzen, bestätige, wer du bist."],
    "needed.noTries": [ID_CHECK_WORDS.needed.noTries, "Die Ausweisprüfung: {tries, plural, one {# Versuch} other {alle # Versuche}} verbraucht. Schreib uns bitte."],
    "needed.buttonPending": [ID_CHECK_WORDS.needed.buttonPending, "Stand meiner Prüfung"],
  });
  const terms = translated(ID_CHECK_TERMS, { agree: [ID_CHECK_TERMS.agree, "Dem <notice>Identity Check Notice</notice> stimmst du zu, wenn du weitermachst."] });

  it("the page's sentences", () => {
    expect(triesSaid(german, 2, "de")).toBe("Von 3 Versuchen noch 2 übrig");
    expect(noTriesSaid(german, "de")).toBe("Schreib uns bitte: alle 3 Versuche sind verbraucht.");
    // The notice's name stays the document's own, wherever the language puts it.
    expect(noticeTitleSaid(german, "Identity Check Notice", true, "de")).toBe("Entwurf, noch nicht in Kraft: Identity Check Notice");
    expect(noticeTitleSaid(german, "Identity Check Notice", false, "de")).toBe("Identity Check Notice");
    expect(refusalWords(german, "same_id_gone", "de")).toBe(`Für ein neues Konto bei ${APP_NAME} kann dieser Ausweis nicht verwendet werden.`);
    expect(agreeSaid(terms, "de")).toBe("Dem <notice>Identity Check Notice</notice> stimmst du zu, wenn du weitermachst.");
    expect(agreePlain(terms, "de")).toBe("Dem Identity Check Notice stimmst du zu, wenn du weitermachst.");
    // A sentence with no translation yet stays the English one.
    expect(refusalWords(german, "same_id", "de")).toBe(refusalWords(ID_CHECK_WORDS, "same_id", "en"));
    expect(german.passed).toBe(ID_CHECK_WORDS.passed);
  });

  it("the host's line, with the way to the check in the same language", () => {
    const said = { needed: german.needed, ageRefused: german.ageRefused, button: "Bestätigen, wer ich bin" };
    expect(idNeededWith(said, "to_do", "toUse", "de")).toEqual({ line: "Um das zu nutzen, bestätige, wer du bist.", button: "Bestätigen, wer ich bin" });
    expect(idNeededWith(said, "to_do", "toAccept", "de")).toEqual({ line: ID_CHECK_WORDS.needed.toAccept, button: "Bestätigen, wer ich bin" });
    expect(idNeededWith(said, "pending", "toUse", "de")).toEqual({ line: ID_CHECK_WORDS.needed.pending, button: "Stand meiner Prüfung" });
    expect(idNeededWith(said, "no_tries", "toAccept", "de")).toEqual({ line: "Die Ausweisprüfung: alle 3 Versuche verbraucht. Schreib uns bitte.", button: null });
    expect(idNeededWith(said, "passed", "toUse", "de")).toBeNull();
    // Stripe will not check her because of her age (plans/200, rule 4): the page's own sentence, and no way to the check.
    expect(idNeededWith(said, "age_refused", "toAccept", "de")).toEqual({ line: "Stripe cannot check your ID. Please write to us.", button: null });
    expect(noTriesSaid(ID_CHECK_WORDS, "en", true)).toBe("Stripe cannot check your ID. Please write to us.");
    expect(noTriesSaid(ID_CHECK_WORDS, "en")).toBe("You have used all 3 tries. Please write to us.");
  });
});

describe("the pages, the door and the app's screen say nothing by themselves", () => {
  const FILES = [
    "../../app/identity/page.tsx",
    "../../app/identity/actions.ts",
    "../../app/identity/return/page.tsx",
    "../../app/identity/wait/page.tsx",
    "../../components/confirm-id-box.tsx",
    "../../components/confirm-id-first.tsx",
    "../../components/id-waiting.tsx",
    "../../app/identity/done/page.tsx",
    "../../app/identity/done/stay/page.tsx",
    "../../components/identity-done.tsx",
    "../../components/host-id-needed.tsx",
    "../app-door/identity.ts",
    "../../app/api/app/identity/route.ts",
    "../../app/api/app/identity/start/route.ts",
    "../../../mobile/src/app/identity.tsx",
    "../../../mobile/src/requests/id-needed.tsx",
    "../../../mobile/src/hosts/confirm-id-box.tsx",
  ];
  // Every sentence without a blank, and the beginning of each one with: none is typed into a page.
  const typed = [ID_CHECK_WORDS, ID_CHECK_TERMS, ID_CHECK_REFUSALS, AGREEMENT_REFUSALS].flatMap((area) => sentencesOf(area).map((one) => one.english.split("{")[0])).filter((start) => start.length >= 12);

  it("no sentence of the check is written in them, between quotes or as the words of a part", () => {
    for (const file of FILES) {
      const code = read(file);
      for (const start of typed) {
        expect(code, `${file}: "${start}"`).not.toContain(`"${start}`);
        expect(code, `${file}: "${start}"`).not.toContain(`\`${start}`);
        expect(code, `${file}: "${start}"`).not.toContain(`>${start}`);
      }
      // (The pages' own comments name the page: "Verify who I am". As a title or a label it is not typed.)
      for (const label of ['"Thank you"', 'label="Continue"', 'title: "Verify who I am"', 'label="Verify who I am"', '"My account"', ">Thank you<", "Continue where I was\n", "Reload this page"]) expect(code, `${file}: ${label}`).not.toContain(label);
    }
  });

  it("each asks for the reader's language: a page the page's, a door address the asker's, the app its own", () => {
    for (const page of ["../../app/identity/page.tsx", "../../app/identity/actions.ts", "../../app/identity/return/page.tsx", "../../app/identity/done/page.tsx", "../../app/identity/done/stay/page.tsx", "../../components/identity-done.tsx", "../../components/host-id-needed.tsx"]) expect(read(page), page).toContain("await viewerLanguage()");
    expect(read("../../app/api/app/identity/route.ts")).toContain("identityFor(asked.person!, asked.language)");
    const start = read("../../app/api/app/identity/start/route.ts");
    expect(start).toContain('refuseWith("not_valid", error, asked.language)');
    expect(start).toContain('words(asked.language, "id-check").notStarted');
    const screen = read("../../../mobile/src/app/identity.tsx");
    expect(screen).toContain('useWords("id-check").app');
    expect(screen).toContain('useWords("sign-in").goOn');
  });
});

// The founder, 29 December 2026 ("take them off"): a host agrees to the Identity Check Notice with the Host
// Agreement, so the small line no longer stands under her buttons (plans/176, "The notice's line leaves the host's buttons").
describe("the notice is accepted with the Host Agreement", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

  it("accepting the Host Agreement writes a line for the notice too, from the version that names it and not before", () => {
    expect(hostingLines(new Date("2026-12-29T12:00:00Z"))).toEqual([{ name: "host-agreement", version: "2026-12-29" }]);
    expect(hostingLines(new Date("2026-12-30T00:00:00Z"))).toEqual([
      { name: "host-agreement", version: "2026-12-30" },
      { name: "identity-check-notice", version: "2026-12-30" },
    ]);
  });

  it("someone who has agreed to the notice in effect is not asked again when a check starts", () => {
    const accept = read("../../legal/accept.ts");
    const step = accept.slice(accept.indexOf("export async function acceptIdentityNotice"), accept.indexOf("export async function holdsIdentityNotice"));
    // Judged before anything the page sent: nothing is refused and nothing is written for them.
    expect(step.indexOf("if (await holdsIdentityNotice(input.userId, input.now)) return due;")).toBeGreaterThan(0);
    expect(step.indexOf("if (await holdsIdentityNotice(input.userId, input.now)) return due;")).toBeLessThan(step.indexOf("throw new AgreementError(STALE_AGREEMENTS)"));
    // Every place that accepts the Host Agreement writes the same lines; a host who holds it already gets nothing written.
    expect(accept).toContain("if (await holdsHostAgreement(input.userId, input.now, tx)) return;");
    expect(accept.match(/writeLines\(tx, (?:input\.)?userId, hostingLines\(/g)?.length).toBe(2);
    expect(accept).not.toMatch(/writeLines\(tx, (?:input\.)?userId, agreementsToAccept\("hosting"/);
  });

  it("the line is drawn only for someone who has not agreed, on the website and in the phone apps", () => {
    // Where no line is drawn the form names no notice either (Astra): a press agrees to nothing the page did not show.
    const button = read("../../components/accept-setup.tsx");
    expect(button).toContain("const agreement = startsCheck && !needs.noticeAgreed ? idAgreement(language) : null;");
    expect(button).toContain('{agreement && <input type="hidden" name="shown"');
    const page = read("../../app/identity/page.tsx");
    expect(page).toContain("const noticeAgreed = await holdsIdentityNotice(user.id, new Date());");
    expect(page.indexOf("{!noticeAgreed && (")).toBeLessThan(page.indexOf("data-id-agree={agreement.version}"));
    expect(page).toContain('{!noticeAgreed && <input type="hidden" name="shown"');
    expect(read("../profiles/accept-needs.ts")).toContain("holdsIdentityNotice(hostId, new Date(), reader),");
    // The apps: the server says "agreed", and the app draws no line then. The notice itself is still sent.
    expect(read("../app-door/requests.ts")).toContain("agree: agreement, ...(agreement && needs.noticeAgreed ? { agreed: true as const } : {})");
    expect(read("../app-door/identity.ts")).toContain("agreed: current ? await holdsIdentityNotice(person.id, new Date()) : false,");
    const appButton = read("../../../mobile/src/requests/accept-setup.tsx");
    expect(appButton).toContain("{agree && setup.agreed !== true ? <MarkedWords");
    expect(appButton).toContain("const agreements = setup.agreed === true ? [] : [{ name: setup.agree.name, version: setup.agree.version }];");
    const appScreen = read("../../../mobile/src/app/identity.tsx");
    expect(appScreen).toContain("agreeLine !== null && state.agreed !== true ? <MarkedWords");
    expect(appScreen).toContain("agreements: state?.agreed === true ? [] : [{ name: notice.name, version: notice.version }]");
  });
});

