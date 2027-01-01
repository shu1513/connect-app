import type { AppHosting } from "../../../src/lib/app-door/types";
import { applyBody, lengthsSent, applyLengthsOf, asksPriceFor, besideEachOther, bytesOf, changeBody, consentKey, countryBody, countryNoteOf, feeLineOf, moveFeeLineOf, ownFeeLineOf, priceBoxOf, priceNotesOf, countryStartOf, guidedAfter, guidedEnd, priceInMoney, priceKeptOf, moneyStartOf, priceLabelOf, priceSignOf, isHosting, isPayouts, isStripePayoutPage, isTikTokSignInPage, kindOfPicture, pictureForm, saidYes, shownOf, startOf, tickLanguage, tickWords, tikTokStart, type ProfileForm, isStayReturn, addressStandOf, worthAskingAbout, firstMissing } from "./hosting-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const hosting = (over: Partial<AppHosting> = {}): AppHosting => ({
  paused: null,
  start: { title: "Getting started", intro: "…", onWebsite: "On the website for now.", steps: [{ key: "profile", done: false, words: "Fill in your profile.", note: null, where: "profile" }] },
  agreements: [{ name: "host-agreement", title: "Host Agreement", version: "2026-11-20", href: "/host-agreement?version=2026-11-20" }],
  coming: [],
  box: null,
  seller: { question: "?", choices: [{ value: "private", label: "Private" }], hint: "…", chosen: null },
  profile: null,
  form: {
    intro: "…",
    tick: "I have read and accept the",
    forGood: "…",
    name: { min: 2, max: 50, hint: "…", start: "Hana" },
    handle: { min: 3, max: 30, hint: "…" },
    about: { max: 300 },
    countries: [{ value: "US", label: "United States" }],
    countryHint: "…",
    languages: [{ value: "en", label: "English" }],
    languagesMost: 2,
    languagesNone: "…",
    price: { label: "Price", start: "20.00", notes: [] },
  },
  rules: { cancel: { title: "…", intro: "…", choices: [{ minutes: 0, label: "Any time" }], chosen: 0, save: "Save rule" }, verified: { title: "…", label: "…", hint: "…", on: false } },
  accounts: null,
  photo: null,
  ...over,
});
const profile = { status: "approved", words: "…", reason: null, page: "/@hana", shareUrl: "https://connect.example/@hana", handle: "hana", country: "United States", displayName: "Hana H", about: "Gardens.", languages: ["en"], languageNames: ["English"], hidden: false, hide: "Hide my profile" };
const typed: ProfileForm = { displayName: " Hana ", handle: "Hana_1", about: "x", price: "20", priceCurrency: null, country: "US", languages: ["en"], sellerKind: "private", agreed: true };

describe("the server's answer for the Hosting screens", () => {
  it("is taken when it is whole, with or without a profile, a box or a list of steps", () => {
    expect(isHosting(hosting())).toBe(true);
    expect(isHosting(hosting({ profile, start: null, box: { title: "One thing", words: "…" }, paused: "Paused." }))).toBe(true);
    // Nothing stands under the tick "Only people who have confirmed their ID." any more: its line may be empty or not sent.
    const rules = hosting().rules;
    expect(isHosting(hosting({ rules: { ...rules, verified: { ...rules.verified, hint: "" } } }))).toBe(true);
    expect(isHosting(hosting({ rules: { ...rules, verified: { title: "…", label: "…", on: true } } }))).toBe(true);
  });

  it("the box of a host who is not taking calls after missed calls: whole, or not there (plans/99)", () => {
    const callsPause = { title: "You are not taking calls at the moment.", paragraphs: [["You were not there for your next booked call: ", "with Cory on ", { time: "2027-03-08T10:00:00.000Z" }, "."]], button: null };
    expect(isHosting(hosting({ profile, callsPause }))).toBe(true);
    expect(isHosting(hosting({ profile, callsPause: { ...callsPause, button: "Take calls again" } }))).toBe(true);
    expect(isHosting(hosting({ profile, callsPause: null }))).toBe(true);
    expect(isHosting({ ...hosting({ profile }), callsPause: { ...callsPause, paragraphs: [] } })).toBe(false);
    expect(isHosting({ ...hosting({ profile }), callsPause: "paused" })).toBe(false);
    // The box of a host who is on hold (plans/179): whole or not there.
    const hold = { sentence: "Customers told us that someone other than you took their calls. Nobody can book you until you pass a face check.", button: "Do the face check", page: "/face-check" };
    expect(isHosting({ ...hosting({ profile }), hold })).toBe(true);
    expect(isHosting({ ...hosting({ profile }), hold: null })).toBe(true);
    expect(isHosting({ ...hosting({ profile }), hold: { ...hold, page: "/account" } })).toBe(false);
  });
  it("is taken with a host's accounts, each with its sentence and its buttons", () => {
    const accounts = {
      title: "My social media accounts",
      intro: "…",
      elsewhere: [],
      list: [{ id: "a1", name: "Instagram: @hana", lines: [["Confirmed. It is shown on your page."]], remove: "Remove", heading: null, asHeading: null }],
      hint: "One account per network.",
    };
    expect(isHosting(hosting({ profile, accounts }))).toBe(true);
    expect(isHosting({ ...hosting({ profile }), accounts: { ...accounts, list: [{ ...accounts.list[0], lines: [[{ time: "not a moment" }]] }] } })).toBe(false);
    expect(isHosting({ ...hosting({ profile }), accounts: { ...accounts, hint: null } })).toBe(false);
    // An older server's answer, with a form for typing a name and no line under the list, is still taken: the website
    // put back to before plans/106-sign-in-only.md while this app is out must not close the whole Hosting screen.
    expect(isHosting({ ...hosting({ profile }), accounts: { ...accounts, hint: undefined, add: { network: "Network", networks: [], name: "Account name", nameMost: 200, hint: "…", button: "Add" } } })).toBe(true);
    // "Use as my heading": the sentence under the heading and the button's label are words or nothing.
    expect(isHosting(hosting({ profile, accounts: { ...accounts, list: [{ ...accounts.list[0], heading: "This account is your heading." }, { ...accounts.list[0], id: "a2", asHeading: "Use as my heading" }] } }))).toBe(true);
    expect(isHosting({ ...hosting({ profile }), accounts: { ...accounts, list: [{ ...accounts.list[0], asHeading: true }] } })).toBe(false);
    // The question before "Unlink" (plans/137): words, or missing from a server from before it.
    expect(isHosting(hosting({ profile, accounts: { ...accounts, list: [{ ...accounts.list[0], remove: "Unlink", ask: "Unlink Instagram?" }] } }))).toBe(true);
    // What stands under the question (the founder, 30 December 2026): lines of text, or none from a server from before it.
    expect(isHosting(hosting({ profile, accounts: { ...accounts, list: [{ ...accounts.list[0], remove: "Unlink", ask: "Unlink Instagram?", askLines: ["People can no longer find you by your Instagram handle."] }] } }))).toBe(true);
    expect(isHosting(hosting({ profile, accounts: { ...accounts, list: [{ ...accounts.list[0], remove: "Unlink", ask: "Unlink Instagram?", askLines: "People can no longer find you." as unknown as string[] }] } }))).toBe(false);
    expect(isHosting({ ...hosting({ profile }), accounts: { ...accounts, list: [{ ...accounts.list[0], ask: null }] } })).toBe(false);
    // An answer from a server from before the heading choice has neither field, and is still taken.
    expect(isHosting({ ...hosting({ profile }), accounts: { ...accounts, list: [{ id: "a1", name: "Instagram: @hana", lines: [["Confirmed."]], remove: "Remove" }] } })).toBe(true);
  });
  it("is taken with or without a link to share: none for a page that is hidden or not live, and none from a server from before it", () => {
    expect(isHosting(hosting({ profile: { ...profile, page: null, shareUrl: null } }))).toBe(true);
    const { shareUrl, ...before } = profile;
    expect(shareUrl).toBe("https://connect.example/@hana");
    expect(isHosting({ ...hosting(), profile: before })).toBe(true);
    expect(isHosting({ ...hosting(), profile: { ...profile, shareUrl: 7 } })).toBe(false);
  });
  // plans/176-two-steps-to-start.md: the two steps, her page's address, and the one button under step 2.
  it("takes \"Getting started\" in two steps, with the one button; and still an answer without them", () => {
    const agree = { line: "By continuing you agree to the <notice>Identity Check Notice</notice>.", name: "identity-check-notice", version: "2026-12-05", href: "/identity-notice?version=2026-12-05" };
    const two = {
      intro: "",
      steps: [
        { key: "page", done: false, line: "1. Set up your page.", note: null, missing: ["accounts", "calendar"] },
        { key: "accept", done: false, line: "2. Confirm who you are and set up how you get paid with Stripe.", note: null, missing: [] },
      ],
      link: null,
      accept: { does: "both", button: "Confirm my ID and set up payouts", agree },
      idNeeded: null,
    };
    const withTwo = (over: Record<string, unknown>) => ({ ...hosting(), start: { ...hosting().start, two: { ...two, ...over } } });
    expect(isHosting(withTwo({}))).toBe(true);
    expect(isHosting(hosting())).toBe(true);
    // plans/180-three-large-steps.md: the three large steps beside the two; a server from before them sends none.
    const three = [
      { key: "account", state: "done", name: "Create my account", says: "Done: Create my account" },
      { key: "page", state: "now", name: "Set up my profile", says: "To do: Set up my profile" },
      { key: "accept", state: "later", name: "Verify who I am and set up payouts", says: "To do: Verify who I am and set up payouts" },
    ];
    const withThree = (steps: unknown) => ({ ...withTwo({}), start: { ...withTwo({}).start, three: steps } });
    expect(isHosting(withThree(three))).toBe(true);
    expect(isHosting(withThree(three.slice(1)))).toBe(false);
    expect(isHosting(withThree([three[1], three[0], three[2]]))).toBe(false);
    expect(isHosting(withThree(three.map((step) => ({ ...step, state: "open" }))))).toBe(false);
    expect(isHosting(withThree(three.map(({ says: _says, ...step }) => step)))).toBe(false);
    expect(isHosting(withTwo({ link: "/@maya", accept: { does: "payouts", button: "Set up payouts", agree: null }, idNeeded: { line: "Your ID check is still being looked at.", button: "See my check" } }))).toBe(true);
    expect(isHosting(withTwo({ accept: null }))).toBe(true);
    // A button that starts an ID check without its notice is no answer; nor is a step of another name, or a screen the app does not have.
    expect(isHosting(withTwo({ accept: { does: "both", button: "Confirm my ID and set up payouts", agree: null } }))).toBe(false);
    expect(isHosting(withTwo({ accept: { does: "identity", button: "Confirm my ID", agree: { ...agree, version: "" } } }))).toBe(false);
    expect(isHosting(withTwo({ accept: { does: "other", button: "…", agree: null } }))).toBe(false);
    expect(isHosting(withTwo({ steps: [{ ...two.steps[0], key: "profile" }] }))).toBe(false);
    expect(isHosting(withTwo({ steps: [{ ...two.steps[0], missing: ["website"] }] }))).toBe(false);
    expect(isHosting(withTwo({ link: 7 }))).toBe(false);
    // The sentence above the two steps is gone (the founder, 25 December 2026): an answer without it is whole, and one where it is no text is not.
    expect(isHosting(withTwo({ intro: undefined }))).toBe(true);
    expect(isHosting(withTwo({ intro: 7 }))).toBe(false);
    expect(isHosting(withTwo({ idNeeded: undefined }))).toBe(false);
  });
  it("is not taken when a part is missing or of another kind", () => {
    expect(isHosting(null)).toBe(false);
    expect(isHosting({ error: { code: "paused" } })).toBe(false);
    expect(isHosting({ ...hosting(), agreements: [{ name: "host-agreement" }] })).toBe(false);
    expect(isHosting({ ...hosting(), profile: { ...profile, hidden: "no" } })).toBe(false);
    // The three ways her page can stand, with the line and its words: taken whole, or not at all (a server from before it sends none).
    const visibility = { label: "My page", stands: "My page: Unlisted", change: "Change", chosen: "unlisted", save: "Save", choices: [{ value: "public", label: "Public", line: "a" }, { value: "unlisted", label: "Unlisted", line: "b" }, { value: "hidden", label: "Hidden", line: "c" }] };
    expect(isHosting({ ...hosting(), profile: { ...profile, visibility } })).toBe(true);
    expect(isHosting({ ...hosting(), profile: { ...profile, visibility: { ...visibility, choices: [{ value: "public" }] } } })).toBe(false);
    expect(isHosting({ ...hosting(), profile: { ...profile, visibility: { ...visibility, chosen: 2 } } })).toBe(false);
    // The chosen one is one of the three choices, or none would show as chosen.
    expect(isHosting({ ...hosting(), profile: { ...profile, visibility: { ...visibility, chosen: "private" } } })).toBe(false);
    // The line, "Change", "Save" and each choice's own line are all there, or the screen could not be drawn.
    for (const gone of ["stands", "change", "save"]) expect(isHosting({ ...hosting(), profile: { ...profile, visibility: { ...visibility, [gone]: undefined } } })).toBe(false);
    expect(isHosting({ ...hosting(), profile: { ...profile, visibility: { ...visibility, choices: visibility.choices.map((one) => ({ value: one.value, label: one.label })) } } })).toBe(false);
    expect(isHosting({ ...hosting(), start: { ...hosting().start, steps: [{ key: "x", done: false, words: "…", note: null, where: "elsewhere" }] } })).toBe(false);
    expect(isHosting({ ...hosting(), rules: { cancel: hosting().rules.cancel } })).toBe(false);
    expect(isHosting({ ...hosting(), form: { ...hosting().form, price: { label: "Price" } } })).toBe(false);
  });
});

describe("\"business or private\": two short answers beside each other", () => {
  const usual = { width: 390, fontScale: 1 };
  const short = [{ label: "Privately" }, { label: "As a business" }];
  it("beside each other only when there are two and both are short", () => {
    expect(besideEachOther(short, usual)).toBe(true);
    // A server from before the short words, and a language with long ones: under each other.
    expect(besideEachOther([{ label: "As a private person" }, { label: "As a business (it is part of your work or trade, or you do it regularly to earn money)" }], usual)).toBe(false);
    expect(besideEachOther([{ label: "Privately" }, { label: "Als Unternehmerin oder Unternehmer" }], usual)).toBe(false);
    expect(besideEachOther([{ label: "Privately" }], usual)).toBe(false);
    // The words since 28 December 2026: the first is long, so the two stand under each other.
    expect(besideEachOther([{ label: "As an individual (most common)" }, { label: "As a business" }], usual)).toBe(false);
    expect(besideEachOther([{ label: "A" }, { label: "B" }, { label: "C" }], usual)).toBe(false);
  });
  it("and only where the phone has room: a narrow screen or large text puts them under each other", () => {
    expect(besideEachOther(short, { width: 320, fontScale: 1 })).toBe(false);
    expect(besideEachOther(short, { width: 360, fontScale: 1 })).toBe(true);
    expect(besideEachOther(short, { width: 390, fontScale: 1.3 })).toBe(false);
    expect(besideEachOther(short, { width: 430, fontScale: 2 })).toBe(false);
    // Text set smaller than usual makes no more room than usual text is given.
    expect(besideEachOther(short, { width: 340, fontScale: 0.8 })).toBe(false);
    // On a wide screen the row stays with somewhat larger text.
    expect(besideEachOther(short, { width: 820, fontScale: 2 })).toBe(true);
  });
});

describe("\"Free\" or \"Taken\" inside the handle's field, while she types", () => {
  it("takes the server's word with its stand", () => {
    expect(addressStandOf({ stand: "free", said: "Free" })).toEqual({ stand: "free", said: "Free" });
    expect(addressStandOf({ stand: "taken", said: "Vergeben" })).toEqual({ stand: "taken", said: "Vergeben" });
  });

  it("says nothing when the server has nothing to say, or answers something else", () => {
    for (const answer of [{ stand: "", said: "" }, { stand: "free", said: "" }, { stand: "free", said: "  " }, { stand: "maybe", said: "Free" }, { stand: "free" }, { said: "Free" }, null, "free", 3, []]) expect(addressStandOf(answer)).toBeNull();
  });

  it("asks only about what is long enough to be an address", () => {
    expect(worthAskingAbout("ab", 3)).toBe(false);
    expect(worthAskingAbout("  ab  ", 3)).toBe(false);
    expect(worthAskingAbout("abc", 3)).toBe(true);
    expect(worthAskingAbout("abcd", 5)).toBe(false);
    // A server that sends no shortest length: three, as the rule has always been.
    expect(worthAskingAbout("abc", undefined)).toBe(true);
    expect(worthAskingAbout("ab", "3")).toBe(false);
  });
});

describe("the form", () => {
  it("starts empty for someone who applies, with the server's start values", () => {
    expect(startOf(hosting())).toEqual({ displayName: "Hana", handle: "", about: "", price: "20.00", priceCurrency: null, country: "", languages: [], sellerKind: null, agreed: false });
  });
  it("starts on the country the server guessed for someone who applies, if it is in the list; never for a host", () => {
    const guessed = (countryStart: unknown, more: object = {}) => hosting({ ...more, form: { ...hosting().form, countryStart } as AppHosting["form"] });
    const listed = hosting().form.countries[0].value;
    expect(startOf(guessed(listed)).country).toBe(listed);
    expect(countryStartOf(guessed(listed))).toBe(listed);
    expect(startOf(guessed("ZZ")).country).toBe("");
    expect(startOf(guessed(null)).country).toBe("");
    expect(startOf(guessed(listed, { profile })).country).toBe("");
    // (An answer from a server older than the guess has no such field, and is still whole.)
    expect(isHosting(hosting())).toBe(true);
    expect(isHosting(guessed(listed))).toBe(true);
    expect(isHosting(guessed(7))).toBe(false);
  });

  it("her page's address starts with the free one the server made from her name; empty from an older server, and for a host", () => {
    const withStart = (start: string | undefined, more: Partial<AppHosting> = {}) => hosting({ ...more, form: { ...hosting().form, handle: { ...hosting().form.handle, ...(start === undefined ? {} : { start }) } } });
    expect(startOf(withStart("hana_ito")).handle).toBe("hana_ito");
    expect(startOf(withStart(undefined)).handle).toBe("");
    expect(startOf(withStart("")).handle).toBe("");
    expect(startOf(withStart("hana_ito", { profile })).handle).toBe("");
  });

  it("after a new profile, Continue leads to her hours, then her accounts, each only while her page lacks it", () => {
    const lacking = (missing: ("profile" | "accounts" | "calendar")[], more: Partial<AppHosting> = {}) => {
      const base = hosting(more);
      const two = { steps: [{ key: "page" as const, done: missing.length === 0, line: "1.", note: null, missing }, { key: "accept" as const, done: false, line: "2.", note: null, missing: [] }], link: null, idNeeded: null, accept: null };
      return { ...base, start: { title: "Getting started", intro: "", onWebsite: "", steps: [], two } } as unknown as AppHosting;
    };
    const accounts = { title: "My social media accounts" } as unknown as AppHosting["accounts"];
    // Her hours first, right after her price (the founder, 27 December 2026).
    expect(guidedAfter(lacking(["calendar", "accounts"], { accounts }))).toBe("/hosting/calendar");
    expect(guidedAfter(lacking(["calendar"], { accounts }))).toBe("/hosting/calendar");
    // A server from before that day names her accounts first: her hours come first all the same.
    expect(guidedAfter(lacking(["accounts", "calendar"], { accounts }))).toBe("/hosting/calendar");
    // Hours she has: on to her accounts.
    expect(guidedAfter(lacking(["accounts"], { accounts }))).toBe("/hosting/accounts");
    // (No accounts part to open, or nothing missing: back to the Hosting screen.)
    expect(guidedAfter(lacking(["accounts"], { accounts: null }))).toBeNull();
    expect(guidedAfter(lacking([], { accounts }))).toBeNull();
    // A server from before the two steps says nothing about what is missing: back to the Hosting screen.
    expect(guidedAfter(hosting({ accounts }))).toBeNull();
  });
  it("the guided way ends on \"My page is ready:\" only where her page is open to everyone", () => {
    expect(guidedEnd(hosting({ profile: { ...profile, shareUrl: "https://creatorblvd.com/@hana_ito" } }))).toBe("/hosting/live");
    expect(guidedEnd(hosting({ profile: { ...profile, shareUrl: null } }))).toBe("/hosting");
    expect(guidedEnd(hosting({ profile: null }))).toBe("/hosting");
  });
  it("takes the small \"i\" beside \"business or private\", and an answer without it", () => {
    const withAbout = (about: unknown) => hosting({ seller: { ...hosting().seller, about } as AppHosting["seller"] });
    expect(isHosting(withAbout({ label: "About this question", lines: ["One.", "Two."] }))).toBe(true);
    expect(isHosting(hosting())).toBe(true);
    expect(isHosting(withAbout({ label: "About this question", lines: [7] }))).toBe(false);
    expect(isHosting(withAbout("About this question"))).toBe(false);
  });
  it("the Hosting screen's one button: her profile, then her hours, then an account, in whatever order the server names them", () => {
    expect(firstMissing(["profile"], true)).toBe("profile");
    expect(firstMissing(["calendar", "accounts"], true)).toBe("calendar");
    expect(firstMissing(["accounts", "calendar"], true)).toBe("calendar");
    expect(firstMissing(["accounts"], true)).toBe("accounts");
    expect(firstMissing(["accounts"], false)).toBeNull();
    expect(firstMissing([], true)).toBeNull();
  });
  it("takes the fee sentences for a picked country, by country, and an answer without them (plans/78, part 6)", () => {
    const withFees = (countryFees: unknown) => hosting({ form: { ...hosting().form, countryFees } as AppHosting["form"] });
    expect(isHosting(withFees({ JP: "For hosts in Japan the fee is different." }))).toBe(true);
    expect(isHosting(withFees({}))).toBe(true);
    expect(isHosting(withFees({ JP: 7 }))).toBe(false);
    expect(isHosting(withFees("JP"))).toBe(false);
    expect(isHosting(withFees(null))).toBe(false);
  });
  it("a host's answer may carry the change of country, whole or not at all", () => {
    const change = { open: "Change my country", hint: "…", choose: "Choose my country", button: "Change my country", sure: "Change your country?", countries: [{ value: "CA", label: "Canada" }] };
    expect(isHosting(hosting({ profile: { ...profile, countryChange: change, countryFixed: "(to change it, write to support)" } }))).toBe(true);
    expect(isHosting(hosting({ profile: { ...profile, countryChange: null } }))).toBe(true);
    // (A server older than the change sends neither.)
    expect(isHosting(hosting({ profile }))).toBe(true);
    expect(isHosting(hosting({ profile: { ...profile, countryChange: { ...change, countries: "CA" } as never } }))).toBe(false);
    // (Plan 83, part 3: the sentence for a picked country, by its code; absent from an older server.)
    expect(isHosting(hosting({ profile: { ...profile, countryChange: { ...change, notes: { AU: "For hosts in Australia the fee is different." } } } }))).toBe(true);
    expect(isHosting(hosting({ profile: { ...profile, countryChange: { ...change, notes: { AU: 7 } } as never } }))).toBe(false);
    // (29 December 2026: the line that says what she gets of her price there. For the price she has where no new one is asked; nothing from an older server.)
    const moved = hosting({ profile: { ...profile, countryChange: { ...change, feeLines: { AU: { text: "Of {price} you get {share}.", percentBps: 350, fixedCents: 20, hostingBps: 200, currency: "usd" } }, priceNow: "40.00" } } });
    expect(isHosting(moved)).toBe(true);
    expect(moveFeeLineOf(moved, "AU", "")).toBe("Of $40.00 you get $38.40.");
    expect(moveFeeLineOf(moved, "CA", "")).toBeNull();
    expect(moveFeeLineOf(hosting({ profile: { ...profile, countryChange: change } }), "AU", "")).toBeNull();
    expect(isHosting(hosting({ profile: { ...profile, countryChange: { ...change, priceNow: 40 } as never } }))).toBe(false);
    expect(isHosting(hosting({ profile: { ...profile, countryFixed: 7 as never } }))).toBe(false);
  });
  it("a change of country may ask for her price in US dollars, for the countries the server names (plans/182, part 11)", () => {
    const change = { open: "I have moved to another country", hint: "…", choose: "Choose my country", button: "Start the move", sure: "Start your move?", countries: [{ value: "GB", label: "United Kingdom" }, { value: "NZ", label: "New Zealand" }] };
    const price = { countries: ["GB", "NZ"], label: "Price per hour, in US dollars" };
    const asking = hosting({ profile: { ...profile, countryChange: { ...change, price } } });
    expect(isHosting(asking)).toBe(true);
    expect(isHosting(hosting({ profile: { ...profile, countryChange: { ...change, price: { countries: "GB", label: "Price" } } as never } }))).toBe(false);
    expect(isHosting(hosting({ profile: { ...profile, countryChange: { ...change, price: { countries: ["GB"] } } as never } }))).toBe(false);
    expect(isHosting(hosting({ profile: { ...profile, countryChange: { ...change, price: { ...price, sign: "$" } } } }))).toBe(true);
    expect(isHosting(hosting({ profile: { ...profile, countryChange: { ...change, price: { ...price, sign: 7 } } as never } }))).toBe(false);
    expect(asksPriceFor(asking, "GB")).toBe(true);
    expect(asksPriceFor(asking, "")).toBe(false);
    expect(asksPriceFor(asking, "DE")).toBe(false);
    expect(countryBody(asking, "GB", " 30 ")).toEqual({ country: "GB", price: "30" });
    expect(countryBody(asking, "DE", "30")).toEqual({ country: "DE" });
    // A host whose price is in US dollars, and a server from before this: no field, and only the country is sent.
    const plain = hosting({ profile: { ...profile, countryChange: change } });
    expect(asksPriceFor(plain, "GB")).toBe(false);
    expect(countryBody(plain, "GB", "30")).toEqual({ country: "GB" });
    expect(countryBody(hosting({ profile: { ...profile, countryChange: null } }), "GB", "30")).toEqual({ country: "GB" });
  });
  it("a host's answer may carry a move that is under way, whole or not at all", () => {
    const move = { goOn: "Continue at Stripe", cancel: "Cancel the move", cancelSure: "Cancel your move?" };
    expect(isHosting(hosting({ profile: { ...profile, move } }))).toBe(true);
    // (A paused host can cancel, and cannot go on.)
    expect(isHosting(hosting({ profile: { ...profile, move: { ...move, goOn: null } } }))).toBe(true);
    expect(isHosting(hosting({ profile: { ...profile, move: null } }))).toBe(true);
    expect(isHosting(hosting({ profile: { ...profile, move: { ...move, cancel: 7 } as never } }))).toBe(false);
    expect(isHosting(hosting({ profile: { ...profile, move: "yes" as never } }))).toBe(false);
  });
  it("starts as the profile stands for a host, and never with the tick set", () => {
    const start = startOf(hosting({ profile, seller: { ...hosting().seller, chosen: "business" }, form: { ...hosting().form, name: { ...hosting().form.name, start: "Hana H" }, price: { ...hosting().form.price, start: "25.50" } } }));
    expect(start).toEqual({ displayName: "Hana H", handle: "", about: "Gardens.", price: "25.50", priceCurrency: null, country: "", languages: ["en"], sellerKind: "business", agreed: false });
  });
  it("the money of her price is never asked: it follows her country, and the label, the mark and the country's note follow it (plans/182, part 4)", () => {
    const money: NonNullable<AppHosting["form"]["price"]["money"]> = { currency: "usd", choices: [], byCountry: {}, own: { AU: "aud" }, labels: { usd: "Price, in US dollars", aud: "Price, in Australian dollars" }, countryFees: { AU: "In Australian dollars the fee is…" } };
    const withMoney = (over: Partial<typeof money> = {}, more: Partial<AppHosting> = {}) => hosting({ ...more, form: { ...hosting().form, countries: [{ value: "US", label: "United States" }, { value: "AU", label: "Australia" }], countryFees: { AU: "Stripe converts it." }, countryStart: "AU", price: { ...hosting().form.price, money: { ...money, ...over } } } });
    expect(isHosting(withMoney())).toBe(true);
    expect(isHosting(withMoney({ own: { AU: 7 } as never }))).toBe(false);
    expect(isHosting(withMoney({ own: "aud" as never }))).toBe(false);
    expect(isHosting(withMoney({ labels: { usd: 7 } as never }))).toBe(false);
    // Someone who applies: the money of the country that is picked, where the server names one; US dollars elsewhere.
    expect(moneyStartOf(withMoney(), "AU")).toBe("aud");
    expect(moneyStartOf(withMoney(), "US")).toBe("usd");
    expect(moneyStartOf(withMoney(), "")).toBe("usd");
    expect(moneyStartOf(withMoney(), "constructor")).toBe("usd");
    // The founder's switch closed (no country named), or a server that sends no `own` yet: US dollars.
    expect(moneyStartOf(withMoney({ own: {} }), "AU")).toBe("usd");
    expect(moneyStartOf(withMoney({ own: undefined }), "AU")).toBe("usd");
    expect(startOf(withMoney()).priceCurrency).toBe("aud");
    expect(priceLabelOf(withMoney(), "aud")).toBe("Price, in Australian dollars");
    expect(priceLabelOf(withMoney(), "usd")).toBe("Price, in US dollars");
    expect(priceLabelOf(withMoney(), null)).toBe("Price");
    // The mark inside the field, before the number: of the money the field is in; none from an older server.
    const signs = { usd: "$", aud: "A$" };
    expect(isHosting(withMoney({ signs }))).toBe(true);
    expect(isHosting(withMoney({ signs: { usd: 7 } as never }))).toBe(false);
    expect(priceSignOf(withMoney({ signs }), "aud")).toBe("A$");
    expect(priceSignOf(withMoney({ signs }), null)).toBe("$");
    expect(priceSignOf(withMoney({ signs }), "constructor")).toBe("");
    expect(priceSignOf(withMoney(), "usd")).toBe("");
    expect(countryNoteOf(withMoney(), "AU", "aud")).toBe("In Australian dollars the fee is…");
    expect(countryNoteOf(withMoney(), "AU", "usd")).toBe("Stripe converts it.");
    expect(countryNoteOf(withMoney(), "US", null)).toBeNull();
    expect(countryNoteOf(withMoney(), "", "aud")).toBeNull();
    // In her own money the usual note ("Stripe converts it") is never hers: a server of today sends none for it.
    expect(countryNoteOf(withMoney({ countryFees: {} }), "AU", "aud")).toBeNull();
    // The ONE line under her price (the founder, 29 December 2026): nothing while the field is empty, then what she
    // gets of what she typed, in the money her price is in; nothing with a server from before it.
    const line = (currency: string, fixedCents: number) => ({ text: "Of {price} you get {share}: {hostingFee} and {stripeFee}.", percentBps: 350, fixedCents, hostingBps: 200, currency });
    const lined = hosting({ ...withMoney({ feeLines: { AU: line("aud", 30) } }), form: { ...withMoney({ feeLines: { AU: line("aud", 30) } }).form, feeLines: { AU: line("usd", 20) } } });
    expect(isHosting(lined)).toBe(true);
    expect(feeLineOf(lined, "AU", "aud", "")).toBeNull();
    expect(feeLineOf(lined, "AU", "aud", "20")).toBe("Of A$20.00 you get A$19.00: A$0.40 and A$0.60.");
    expect(feeLineOf(lined, "AU", "usd", "20")).toBe("Of $20.00 you get $19.10: $0.40 and $0.50.");
    expect(feeLineOf(lined, "US", null, "20")).toBeNull();
    expect(feeLineOf(withMoney(), "AU", "aud", "20")).toBeNull();
    expect(isHosting(hosting({ ...lined, form: { ...lined.form, feeLines: { AU: { ...line("usd", 20), percentBps: "350" } } as never } }))).toBe(false);
    // A host who already has a price (Astra, 29 December 2026): her own line follows the field too, and the note that
    // says the same for her saved price is left out. Nothing changes with a server that sends no line.
    const own = line("eur", 25);
    const priced = (price: Record<string, unknown>) => hosting({ form: { ...lined.form, price: { ...lined.form.price, start: "20.00", notes: ["Of €20.00 you get €19.05: €0.40 and €0.55.", "Another note."], ...price } } as never });
    expect(isHosting(priced({ line: own }))).toBe(true);
    expect(ownFeeLineOf(priced({ line: own }), "40")).toBe("Of €40.00 you get €38.35: €0.80 and €0.85.");
    expect(ownFeeLineOf(priced({ line: own }), "")).toBeNull();
    expect(priceNotesOf(priced({ line: own }))).toEqual(["Another note."]);
    expect(ownFeeLineOf(priced({}), "40")).toBeNull();
    expect(priceNotesOf(priced({}))).toEqual(["Of €20.00 you get €19.05: €0.40 and €0.55.", "Another note."]);
    expect(isHosting(priced({ line: null }))).toBe(true);
    expect(isHosting(priced({ line: { ...own, currency: 7 } }))).toBe(false);
    // Under the field while she types her price per hour (plans/194, part 2): the price per minute, "Taken as" for a
    // price that cannot be divided by four, or one red line for a price that is too low or too high.
    const box = { perMinute: "{amount} per minute", takenAs: "Taken as {amount} per hour.", atLeast: "Your price must be at least {amount} per hour.", upTo: "Your price can be up to {amount} per hour." };
    const boxed = priced({ box, limits: { eur: { min: 4, max: 4000 } } });
    expect(isHosting(boxed)).toBe(true);
    expect(priceBoxOf(boxed, "eur", "100")).toEqual({ red: null, perMinute: "€1.67 per minute", takenAs: null });
    expect(priceBoxOf(boxed, "eur", "99.99")).toEqual({ red: null, perMinute: "€1.67 per minute", takenAs: "Taken as €100.00 per hour." });
    expect(priceBoxOf(boxed, "eur", "3")).toEqual({ red: "Your price must be at least €4.00 per hour.", perMinute: null, takenAs: null });
    expect(priceBoxOf(boxed, "eur", "4001").red).toBe("Your price can be up to €4,000.00 per hour.");
    expect(priceBoxOf(boxed, "eur", "")).toEqual({ red: null, perMinute: null, takenAs: null });
    // A money the server sent no limits for: no red line. A server from before: nothing under the field.
    expect(priceBoxOf(boxed, "sek", "3").red).toBeNull();
    expect(priceBoxOf(priced({}), "eur", "100")).toEqual({ red: null, perMinute: null, takenAs: null });
    expect(isHosting(priced({ box: { ...box, upTo: 7 } }))).toBe(false);
    expect(isHosting(priced({ limits: { eur: { min: "4", max: 4000 } } }))).toBe(false);
    // The fee line is for a 1-hour call at the price as it is taken: €99.99 per hour is taken as €100.00.
    expect(ownFeeLineOf(priced({ line: own }), "99.99")).toBe(ownFeeLineOf(priced({ line: own }), "100"));
    // What is sent: the money the field showed, with the price.
    expect(applyBody({ ...typed, country: "AU", priceCurrency: "aud" }, []).priceCurrency).toBe("aud");
    expect("priceCurrency" in applyBody(typed, [])).toBe(false);
    expect(changeBody({ ...typed, priceCurrency: "usd" }).priceCurrency).toBe("usd");
    expect("priceCurrency" in changeBody(typed)).toBe(false);
    // A host there is: the money her price is in, whatever country the form holds (hers is not on it).
    const hers = withMoney({ currency: "aud", own: {} }, { profile });
    expect(moneyStartOf(hers, "")).toBe("aud");
    expect(moneyStartOf(hers, "US")).toBe("aud");
    expect(startOf(hers).priceCurrency).toBe("aud");
    // Her typing stays while the money of her saved price is the same; a change of country that wrote a new price
    // in another money starts the field from the price on file (plans/182, part 11).
    expect(priceKeptOf(hers, hers, "40")).toBe("40");
    expect(priceKeptOf(null, hers, "40")).toBe("40");
    const moved = withMoney({ currency: "usd", own: {} }, { profile });
    expect(priceKeptOf(hers, moved, "40")).toBe(moved.form.price.start);
    expect(moneyStartOf(moved, "")).toBe("usd");
    // Someone who applies and picks another country: her number stays under the same money, and goes under another.
    expect(priceInMoney("40", "usd", "usd")).toBe("40");
    expect(priceInMoney("40", "usd", "aud")).toBe("");
    expect(priceInMoney("40", "aud", "usd")).toBe("");
    expect(priceInMoney("40", null, null)).toBe("40");
    // A server from before plan 182: the one label, nothing sent.
    expect(moneyStartOf(hosting(), "AU")).toBeNull();
    expect(startOf(hosting()).priceCurrency).toBeNull();
  });
  it("a language is ticked and unticked; past the most allowed a further tick does nothing", () => {
    expect(tickLanguage([], "en", 2)).toEqual(["en"]);
    expect(tickLanguage(["en"], "en", 2)).toEqual([]);
    expect(tickLanguage(["en", "fr"], "de", 2)).toEqual(["en", "fr"]);
    expect(tickLanguage(["en", "fr"], "fr", 2)).toEqual(["en"]);
  });
  it("sends everything as typed, and the documents' versions only with the tick", () => {
    const { agreements } = hosting();
    expect(applyBody(typed, agreements)).toEqual({ displayName: " Hana ", handle: "Hana_1", about: "x", price: "20", country: "US", languages: ["en"], sellerKind: "private", agreed: true, agreements: [{ name: "host-agreement", version: "2026-11-20" }] });
    expect(applyBody({ ...typed, agreed: false }, agreements)).toMatchObject({ agreed: false, agreements: [] });
    expect(shownOf(agreements)).toEqual([{ name: "host-agreement", version: "2026-11-20" }]);
  });
  it("her call lengths under her price while she applies: the server's to begin with, hers once she changed a box (plans/198)", () => {
    const rows = { label: "Call lengths I offer", offered: [15, 30, 60], most: 3, min: 5, max: 360, minutesLabel: "Minutes", minutesWord: "minutes", add: "Add call length", remove: "Remove this length" };
    const asked = hosting();
    const page = { ...asked, form: { ...asked.form, lengths: rows } };
    // The boxes start with what the server sent; the price of a call is counted from the price she is typing.
    expect(applyLengthsOf(page, typed, false)).toEqual({ said: { ...rows, pricePer15Cents: 500, currency: "usd" }, rows: ["15", "30", "60"] });
    expect(applyLengthsOf(page, { ...typed, price: "80", priceCurrency: "eur", lengths: ["20", ""] }, false)).toMatchObject({ said: { pricePer15Cents: 2000, currency: "eur" }, rows: ["20", ""] });
    // No price beside a length while her price is wrong or missing.
    expect(applyLengthsOf(page, typed, true)?.said.pricePer15Cents).toBeNull();
    expect(applyLengthsOf(page, { ...typed, price: "" }, false)?.said.pricePer15Cents).toBeNull();
    // No rows for a host, nor with a server from before.
    expect(applyLengthsOf({ ...page, profile }, typed, false)).toBeNull();
    expect(applyLengthsOf(asked, typed, false)).toBeNull();
    // What is sent: nothing until she changed a box (the server's own stay), then the boxes that hold something,
    // as numbers; an empty list when she cleared them all, which the server refuses.
    expect("lengths" in applyBody(typed, [])).toBe(false);
    expect(applyBody({ ...typed, lengths: ["45", "", "20"] }, []).lengths).toEqual([45, 20]);
    expect(applyBody({ ...typed, lengths: [""] }, []).lengths).toEqual([]);
    expect(lengthsSent(["007"])).toEqual([7]);
  });
  it("a change never sends the handle, the country or anything about the agreement", () => {
    expect(changeBody(typed)).toEqual({ displayName: " Hana ", about: "x", price: "20", languages: ["en"], sellerKind: "private" });
  });
  it("the tick names each document by its title", () => {
    expect(tickWords("I have read and accept the", hosting().agreements)).toBe("I have read and accept the Host Agreement.");
  });
});

describe("a host's photo", () => {
  const photo = {
    title: "My photo",
    locked: null,
    intro: "…",
    id: null,
    from: ["You have no photo yet."],
    consent: { title: "Before your photo is checked", words: "…", agree: "I agree", no: "Not now" },
    upload: { label: "Upload a picture (JPEG, PNG or WebP, up to 10 MB)", fromPictures: "Choose from my pictures", fromCamera: "Take a picture" },
    instagram: null,
    remove: null,
    after: null,
    elsewhere: [],
  };
  it("takes the buttons for a YouTube and a TikTok picture, and an answer from before them (plans/129)", () => {
    // A server from before the plan sends neither: taken as it is.
    expect(isHosting(hosting({ profile, photo }))).toBe(true);
    expect(isHosting(hosting({ profile, photo: { ...photo, youtube: "Use my YouTube photo", tiktok: null } }))).toBe(true);
    expect(isHosting(hosting({ profile, photo: { ...photo, youtube: null, tiktok: "Use my TikTok photo" } }))).toBe(true);
    for (const wrong of [{ youtube: 1 }, { tiktok: ["x"] }, { youtube: {} }]) expect(isHosting({ ...hosting({ profile }), photo: { ...photo, ...wrong } })).toBe(false);
    // The connected accounts of someone with no host profile, each with "Unlink" (plans/137): a whole list, an
    // empty one, or none from a server from before it. A line that is not whole closes the answer.
    const one = { id: "s1", name: "Instagram @ben", disconnect: "Unlink", ask: "Unlink Instagram?" };
    expect(isHosting(hosting({ profile, photo: { ...photo, accounts: [one] } }))).toBe(true);
    expect(isHosting(hosting({ profile, photo: { ...photo, accounts: [] } }))).toBe(true);
    for (const wrong of [null, "x", [{ ...one, ask: undefined }], [{ ...one, id: 1 }], [null]]) expect(isHosting({ ...hosting({ profile }), photo: { ...photo, accounts: wrong } })).toBe(false);
  });
  it("only TikTok's own sign-in page is ever opened for the photo", () => {
    const page = "https://www.tiktok.com/v2/auth/authorize/?client_key=k&state=app.x.1.s";
    expect(isTikTokSignInPage(page)).toBe(true);
    for (const other of ["http://www.tiktok.com/v2/auth/authorize/", "https://www.tiktok.com.evil.example/v2/auth/authorize/", "https://evil.example/www.tiktok.com/v2/auth/authorize/", "https://user:pw@www.tiktok.com/v2/auth/authorize/", "https://www.tiktok.com:8443/v2/auth/authorize/", "https://www.tiktok.com/@someone", "https://tiktok.com/v2/auth/authorize/", "", null, 7]) {
      expect(isTikTokSignInPage(other)).toBe(false);
    }
    const tryId = "0b6f5c1e-2d3a-4b7c-8e9f-a1b2c3d4e5f6";
    expect(tikTokStart({ url: page, tryId })).toEqual({ url: page, tryId });
    expect(tikTokStart({ said: "Connect your TikTok account first." })).toEqual({ said: "Connect your TikTok account first." });
    // An address that is not TikTok's is not opened, whatever else the answer carries.
    expect(tikTokStart({ url: "https://evil.example/", tryId })).toBeNull();
    expect(tikTokStart({ url: "https://evil.example/", tryId, said: "x" })).toEqual({ said: "x" });
    for (const nothing of [null, undefined, "x", {}, { url: page }]) expect(tikTokStart(nothing)).toBeNull();
  });
  it("is taken as part of the answer, also a locked one with no buttons", () => {
    expect(isHosting(hosting({ profile, photo }))).toBe(true);
    expect(isHosting(hosting({ profile, photo: { ...photo, locked: `Removed by ${APP_NAME}.`, upload: null, from: ["Uploaded ", { time: "2026-11-29T10:00:00.000Z" }, "."] } }))).toBe(true);
    expect(isHosting({ ...hosting({ profile }), photo: { ...photo, consent: { title: "x" } } })).toBe(false);
    expect(isHosting({ ...hosting({ profile }), photo: { ...photo, upload: { label: "x" } } })).toBe(false);
  });

  it("the picture's bytes come out of the chooser's text exactly", () => {
    expect(Array.from(bytesOf("/9j/4A==") ?? [])).toEqual([255, 216, 255, 224]);
    expect(Array.from(bytesOf("AAEC") ?? [])).toEqual([0, 1, 2]);
    expect(Array.from(bytesOf("AAE=") ?? [])).toEqual([0, 1]);
    expect(Array.from(bytesOf("AA\nEC") ?? [])).toEqual([0, 1, 2]);
    for (const none of ["", "abc", "ab!d", "====", "a=bc"]) expect(bytesOf(none)).toBeNull();
  });

  it("the kind of a picture is read from its own first bytes, whatever the phone calls it", () => {
    expect(kindOfPicture(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]))).toBe("image/jpeg");
    expect(kindOfPicture(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(kindOfPicture(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]))).toBe("image/webp");
    expect(kindOfPicture(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45]))).toBeNull();
    expect(kindOfPicture(Uint8Array.from([1, 2, 3]))).toBeNull();
    expect(kindOfPicture(new Uint8Array(0))).toBeNull();
  });

  it("is sent as one file named \"picture\", with its bytes untouched", () => {
    const form = pictureForm(Uint8Array.from([255, 216, 255, 0, 13, 10]), "image/jpeg", () => 0);
    const boundary = "----connectaaaaaaaaaaaaaaaaaaaaaaaa";
    expect(form.kind).toBe(`multipart/form-data; boundary=${boundary}`);
    const head = `--${boundary}\r\nContent-Disposition: form-data; name="picture"; filename="picture"\r\nContent-Type: image/jpeg\r\n\r\n`;
    const tail = `\r\n--${boundary}--\r\n`;
    expect(String.fromCharCode(...form.bytes.slice(0, head.length))).toBe(head);
    expect(Array.from(form.bytes.slice(head.length, head.length + 6))).toEqual([255, 216, 255, 0, 13, 10]);
    expect(String.fromCharCode(...form.bytes.slice(head.length + 6))).toBe(tail);
    // A kind that could break the form's own line is never written into it.
    expect(String.fromCharCode(...pictureForm(Uint8Array.from([1]), 'image/x"\r\nX: y').bytes)).toContain("Content-Type: application/octet-stream\r\n");
  });

  it("the yes is kept for one person", () => {
    expect(consentKey("user_1")).toBe("connect.photo-yes.user_1");
    expect(consentKey("a/b c")).toBe("connect.photo-yes.a_b_c");
    // Two ids that share a place in the store: the yes of one is not the other's, who is asked.
    expect(consentKey("a/b")).toBe(consentKey("a_b"));
    expect(saidYes("a/b", "a/b")).toBe(true);
    expect(saidYes("a/b", "a_b")).toBe(false);
    expect(saidYes("1", "a_b")).toBe(false);
    expect(saidYes(null, "a_b")).toBe(false);
    expect(saidYes("", "")).toBe(false);
  });
});

describe("the payout account at Stripe", () => {
  it("the answer is taken when it is whole, with or without a button and a second sentence", () => {
    expect(isPayouts({ title: "Getting paid", words: "Your payout account is ready.", lastKnown: null, paused: null, button: "Update my payout details at Stripe" })).toBe(true);
    expect(isPayouts({ title: "Getting paid", words: "Paid calls are switched off.", lastKnown: "What is shown is what we last knew.", paused: "Your account is paused.", button: null })).toBe(true);
    for (const broken of [null, {}, { title: "x", words: "", lastKnown: null, paused: null, button: null }, { title: "x", words: "y", paused: null, button: null }, { title: "x", words: "y", lastKnown: null, button: null }, { title: "x", words: "y", lastKnown: null, paused: null, button: 3 }]) expect(isPayouts(broken)).toBe(false);
  });
  it("the answer may list the payout accounts a host had before she moved, each whole", () => {
    const answer = { title: "Getting paid", words: "Your payout account is ready.", lastKnown: null, paused: null, button: "Update my payout details at Stripe" };
    expect(isPayouts({ ...answer, earlier: [] })).toBe(true);
    expect(isPayouts({ ...answer, earlier: [{ id: "c1", words: "Your earlier payout account, for the United Kingdom, stays open.", button: "Update its bank details at Stripe" }] })).toBe(true);
    for (const broken of ["c1", [{ id: "c1", words: "x" }], [{ id: 1, words: "x", button: "y" }], [null]]) expect(isPayouts({ ...answer, earlier: broken })).toBe(false);
  });
  it("only Stripe's own page for it is ever opened", () => {
    expect(isStripePayoutPage("https://connect.stripe.com/setup/e/acct_1/abc")).toBe(true);
    for (const other of ["http://connect.stripe.com/setup/x", "https://connect.stripe.com.evil.example/setup", "https://evil.example/connect.stripe.com", "https://user:pw@connect.stripe.com/x", "https://connect.stripe.com:8443/x", "https://verify.stripe.com/start/x", "connect://hosting", "", null, 7]) expect(isStripePayoutPage(other)).toBe(false);
  });
});

describe("the way back from Stripe's ID check that opens no screen (plans/176, part 3)", () => {
  it("is the one fixed link, and nothing else", () => {
    expect(isStayReturn("connect", "connect://stay")).toBe(true);
    expect(isStayReturn("connect", "connect://stay?x=1")).toBe(true);
    expect(isStayReturn("connect", "connect://stay/")).toBe(true);
    for (const other of ["connect://identity", "connect://stayhere", "connect://hosting/stay", "https://stay", "other://stay", "", null, undefined]) expect(isStayReturn("connect", other)).toBe(false);
    expect(isStayReturn("not a scheme", "not a scheme://stay")).toBe(false);
  });
});
