import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCOUNT_CODE_UNTIL, ACCOUNT_WORDS, accountAdded, accountPutCode, accountReadyWords, accountWaiting, COUNTRY_WORDS, countryChanged, gettingStarted, hostBoxWords, HOSTING_WORDS, placeOf, topPriceWords, type StartFacts } from "./hosting-words";

const nobody: StartFacts = { status: null, identityPassed: false, proven: false, paid: false, payoutsReady: false, hasHours: false };
const noteOf = (facts: Partial<StartFacts>) => gettingStarted({ ...nobody, ...facts }).find((step) => step.key === "approval")?.note;

describe("the words of the Hosting page, as the website and the app both say them", () => {
  it("the sentences the website's page has always shown, to the letter", () => {
    expect(HOSTING_WORDS.startIntro).toBe("People can ask you for a call once these steps are done. Confirming who you are can wait until your first request.");
    expect(HOSTING_WORDS.sellerQuestion).toBe("Do you offer calls as a business, or as a private person?");
    expect(HOSTING_WORDS.sellerBusiness).toBe("As a business (it is part of your work or trade, or you do it regularly to earn money)");
    expect(HOSTING_WORDS.handleHint).toBe("3 to 30 letters, numbers and underscores. Choose carefully: only support can change it later.");
    expect(HOSTING_WORDS.countryHint).toBe(
      "For now, hosts can only be paid in these countries. Choose carefully: your payout account is opened for this country. Until your first request or booking you can change it at once; after that a change needs a new payout account at Stripe. Outside the United States: your price and your earnings are in US dollars, and Stripe pays you in your own money at its exchange rate of that moment.",
    );
    expect(HOSTING_WORDS.priceLabel).toBe("Price per 15 minutes, in US dollars (at least $5)");
    // plans/62-stand-in-hosts.md, decisions 24, 26 and 27: no person approves a page, and an edit sends nothing for another look.
    // plans/82-id-check-before-the-first-call.md: the page waits for the proven account only; the identity check comes before the first call.
    expect(HOSTING_WORDS.pending).toBe("Your page is not public yet. It goes live by itself once you have proven one Instagram, TikTok or YouTube account.");
    expect(HOSTING_WORDS.applyIntro).toBe("Fill this in to become a host. Your page goes live by itself once you have proven one Instagram, TikTok or YouTube account. Nobody at Connect has to approve it. Before you accept your first call, you confirm who you are with a photo of your ID and a selfie.");
    expect(HOSTING_WORDS.declined).toBe("Your profile was not approved and is not public. Contact support if you think this is a mistake.");
    expect(HOSTING_WORDS.applied).toBe("Your host profile is saved. Your page goes live by itself once you have proven one Instagram, TikTok or YouTube account.");
    // The founder, 30 November 2026: only an automatically confirmed Instagram, TikTok or YouTube account counts; an X account is an extra.
    expect(ACCOUNT_WORDS.intro).toContain("An X account, or any account we have to look at ourselves, is shown on your page too, but does not count for that.");
    expect(ACCOUNT_WORDS.confirmedByHand).toContain("It does not count toward your page going live");
    for (const words of [HOSTING_WORDS.pending, HOSTING_WORDS.applied, HOSTING_WORDS.applyIntro]) expect(words).not.toMatch(/social media account| X\b/);
    expect(HOSTING_WORDS.displayNameHint).toBe("Your name on calls. On your page it is shown below your confirmed account.");
    for (const words of [HOSTING_WORDS.pending, HOSTING_WORDS.declined, HOSTING_WORDS.applied, HOSTING_WORDS.applyIntro, HOSTING_WORDS.displayNameHint, ACCOUNT_WORDS.intro]) {
      expect(words).not.toMatch(/for approval|look(ed)? at (it )?again|we (can )?approve|waiting for approval/i);
    }
    expect(HOSTING_WORDS.nowHidden).toBe("Your profile is now hidden. Calls already booked still happen.");
    expect(HOSTING_WORDS.cancelRuleSaved).toBe("Your cancelling rule was saved. It applies to calls created from now on.");
    expect(HOSTING_WORDS.verifiedOn).toBe("Saved. From now on, only people who have confirmed their ID can ask you for a call.");
    expect(topPriceWords("$40.00")).toBe("Your price can be up to $40.00 per 15 minutes.");
  });

  // plans/83-a-host-changes-her-country.md, part 1: no sentence says any more that the country can never be changed.
  it("says that a host can change her country herself until her first request or booking", () => {
    for (const words of [HOSTING_WORDS.countryHint, HOSTING_WORDS.handleForGood]) {
      expect(words).toContain("ntil your first request or booking");
      expect(words).toContain("after that a change needs a new payout account at Stripe");
    }
    expect(countryChanged("Canada", false)).toBe("Your country is now Canada.");
    // (The phone app has no "below": its payout setup is a step of "Getting started".)
    expect(countryChanged("Canada", true, "app")).toBe('Your country is now Canada. Your payout setup starts again for it, under "Getting started".');
    expect(countryChanged("Canada", false, "app")).toBe("Your country is now Canada.");
    expect(countryChanged("Canada", true)).toBe('Your country is now Canada. Your payout setup starts again for it: press "Set up payouts" below.');
    // A refusal says that nothing was changed.
    for (const words of [COUNTRY_WORDS.same, COUNTRY_WORDS.tooLate]) expect(words).toContain("Nothing was changed.");
  });

  it("the box at the top asks for what is missing", () => {
    expect(hostBoxWords({ agreementOnly: false, acceptedBefore: false }).title).toBe("Two things we need from you");
    expect(hostBoxWords({ agreementOnly: false, acceptedBefore: true }).title).toBe("Two things we need from you");
    expect(hostBoxWords({ agreementOnly: true, acceptedBefore: true })).toEqual({ title: "The Host Agreement has a new version", text: "Please read the new version and accept it below. Your answer about how you offer calls is kept; you can change it here." });
    expect(hostBoxWords({ agreementOnly: true, acceptedBefore: false }).title).toBe("One thing we need from you");
    // plans/62-stand-in-hosts.md, decision 19: a host who passed the identity check under an earlier notice accepts the new one with the same tick.
    const also = hostBoxWords({ agreementOnly: true, acceptedBefore: true, notice: "also" });
    expect(also.title).toBe("The Host Agreement has a new version");
    expect(also.text).toContain("The Identity Check Notice has a new version too. It says that our team may look at your ID picture at Stripe when a customer reports that someone else took one of your calls. The one tick below accepts both.");
    const only = hostBoxWords({ agreementOnly: false, acceptedBefore: true, notice: "only" });
    expect(only.title).toBe("The Identity Check Notice has a new version");
    expect(only.text).toContain("our team may look at your ID picture at Stripe");
  });

  it("\"Getting started\" for someone who has not applied: five steps, the account's waits for the profile", () => {
    const steps = gettingStarted(nobody);
    // plans/82: the page goes live after the proven account; the identity check comes after that, before the first call.
    expect(steps.map((step) => step.key)).toEqual(["profile", "account", "approval", "identity", "calendar"]);
    expect(steps.every((step) => !step.done)).toBe(true);
    expect(steps[0]).toEqual({ key: "profile", done: false, text: "Fill in your profile.", go: "Your host profile" });
    // The sentence keeps the everyday word; its link has the page's name (plans/75-easier-to-use.md, choice S).
    expect(steps[4]).toEqual({ key: "calendar", done: false, text: "Set up your calendar: your time zone, the call lengths you offer, and your hours.", go: "Hours and time off" });
    expect(steps[1]).toEqual({ key: "account", done: false, text: "Prove one Instagram, TikTok or YouTube account.", note: "You can do this once your profile is sent (step 1)." });
    expect(steps[2].text).toBe("Your page goes live.");
    expect(steps[2].note).toBe("This happens by itself after steps 1 and 2.");
    expect(steps[3]).toEqual({ key: "identity", done: false, text: "Confirm who you are, with a photo of your ID and a selfie. You need this to accept a call.", go: "Start the check", note: "You can do it now, so you can accept your first request right away." });
  });

  it("the third step says that the proven account is missing, never the identity check and never that someone will look", () => {
    expect(noteOf({ status: "pending" })).toBe("It goes live by itself once you have proven one Instagram, TikTok or YouTube account (step 2).");
    expect(noteOf({ status: "pending", identityPassed: true })).toBe("It goes live by itself once you have proven one Instagram, TikTok or YouTube account (step 2).");
    // The account is proven and the page still waits: a paused account is the one thing left that keeps a page from going live. The identity check is not.
    expect(noteOf({ status: "pending", proven: true, paused: true })).toBe("Step 2 is done. Your page goes live when your account is no longer paused.");
    expect(noteOf({ status: "pending", proven: true })).toBe("Step 2 is done. If your page is not live in a few minutes, contact support.");
    expect(noteOf({ status: "pending", identityPassed: true, proven: true })).toBe("Step 2 is done. If your page is not live in a few minutes, contact support.");
    // A declined page is not promised another look after an edit (decision 26).
    expect(noteOf({ status: "declined" })).toBe("Your page was not approved. Contact support if you think this is a mistake.");
    expect(noteOf({ status: "suspended" })).toBe("Your page is suspended. Contact support if you think this is a mistake.");
    expect(noteOf({ status: "approved" })).toBeUndefined();
    // plans/82: after a result under 18 the page is not shown, whatever else is done, and the list says so.
    expect(noteOf({ status: "pending", proven: true, paused: true, underage: true })).toBe("Your page is not shown, because your ID check gave an age under 18. Contact support if that is wrong.");
  });

  it("payouts are a step only for a host who charges; with a profile the account's step leads somewhere", () => {
    const paid = gettingStarted({ ...nobody, status: "approved", paid: true, payoutsReady: true, hasHours: true });
    expect(paid.map((step) => step.key)).toEqual(["profile", "account", "approval", "identity", "payouts", "calendar"]);
    expect(paid.find((step) => step.key === "payouts")).toEqual({ key: "payouts", done: true, text: "Set up payouts, so you can be paid for calls.", go: "Getting paid" });
    expect(paid.find((step) => step.key === "account")).toEqual({ key: "account", done: false, text: "Prove one Instagram, TikTok or YouTube account.", go: "Your social media accounts" });
    expect(paid.find((step) => step.key === "approval")?.done).toBe(true);
  });

  it("says nothing about a project, a contribution, a diary or a tip", () => {
    const all = [...Object.values(HOSTING_WORDS), ...gettingStarted(nobody).flatMap((step) => [step.text, step.note ?? "", step.go ?? ""]), ...[true, false].flatMap((a) => Object.values(hostBoxWords({ agreementOnly: a, acceptedBefore: a })))].join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});

describe("a host's social media accounts, as the website and the app both say them", () => {
  it("what the forms answer with, to the letter", () => {
    expect(accountAdded("instagram", true)).toBe("Added. Now put the code shown below in that account's bio, then press \"Check now\".");
    expect(accountAdded("youtube", false)).toBe("Added. Now put the code shown below in that channel's description, then press \"I've done it\".");
    expect(accountReadyWords("confirmed", "instagram", "hana")).toBe("Account confirmed. You can remove the code.");
    expect(accountReadyWords("waiting", "youtube", "hana")).toBe("Thank you. We will look at the account and confirm it. Keep the code in the channel's description until then.");
    expect(accountReadyWords("not_found", "x", "hana")).toBe("We looked at @hana and did not find the code. Save it, wait a minute, and press Check now again.");
    expect(accountReadyWords("no_account", "instagram", "hana")).toBe("We could not read @hana. Check the name. On Instagram it must be a Creator or Business account, which is free to switch to in Instagram's settings.");
    expect(accountReadyWords("no_account", "youtube", "hana")).toBe("We could not read @hana. Check the name.");
    expect(accountReadyWords("taken", "x", "hana")).toBe("That account is already confirmed for another host. If it is yours, write to us.");
    expect(accountReadyWords("something new", "x", "hana")).toBe(ACCOUNT_WORDS.tryLater);
    expect(ACCOUNT_WORDS.removed).toBe("That account is no longer on your profile.");
  });

  it("where an account stands: the app's sentences are the ones the website's page writes around the code", () => {
    // The website's page sets the code apart in its own letters, so it writes these sentences in pieces. The pieces
    // are looked for in its source: if one of them is reworded there, this says so.
    const page = readFileSync("src/app/host/page.tsx", "utf8");
    expect(accountWaiting("CODE", "instagram")).toBe("Waiting for us to check. Keep CODE in that account's bio until it is confirmed.");
    expect(accountPutCode("youtube")).toBe("Put this code anywhere in that channel's description:");
    expect(placeOf("x")).toBe("that account's bio");
    for (const piece of ["Waiting for us to check. Keep", "in {place} until it is confirmed.", "Put this code anywhere in {place}:", `${ACCOUNT_CODE_UNTIL} <LocalTime`]) expect(page).toContain(piece);
  });

  it("says nothing about a project, a contribution, a diary or a tip", () => {
    const all = [...Object.values(ACCOUNT_WORDS), accountAdded("x", true), ...["waiting", "confirmed", "not_found", "no_account", "unavailable", "busy", "too_soon", "limit", "gone", "taken"].map((one) => accountReadyWords(one, "instagram", "hana"))].join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});
