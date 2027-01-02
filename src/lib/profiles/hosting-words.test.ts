import { readFileSync } from "node:fs";
import { slideWords } from "@/lib/posts/words";
import { describe, expect, it } from "vitest";
import { ACCOUNT_WORDS, COUNTRY_WORDS, countryChanged, gettingStarted, hostBoxWords, HOSTING_WORDS, MOVE_WORDS, moveSwitched, moveUnderWay, type StartFacts } from "./hosting-words";
import { APP_NAME } from "@/lib/home/app-name";

const nobody: StartFacts = { status: null, identityPassed: false, proven: false, paid: false, payoutsReady: false, hasHours: false };
const noteOf = (facts: Partial<StartFacts>) => gettingStarted({ ...nobody, ...facts })[0].note;

describe("the words of the Hosting page, as the website and the app both say them", () => {
  it("the sentences the website's page has always shown, to the letter", () => {
    // (No sentence above the two steps of "Getting started" any more: the founder, 25 December 2026.)
    expect(Object.keys(HOSTING_WORDS)).not.toContain("startIntro");
    expect(HOSTING_WORDS.sellerQuestion).toBe("How do you offer paid calls?");
    expect(HOSTING_WORDS.sellerBusiness).toBe("As a business");
    expect(Object.keys(HOSTING_WORDS)).not.toContain("sellerHint");
    // (Her profile's form, where her page stands, the cancelling rule and "Who can ask me for a call": ./host-profile-words.test.ts, plans/171, piece 3d.)
    // plans/62-stand-in-hosts.md, decisions 24, 26 and 27: no person approves a page, and an edit sends nothing for another look.
    // plans/82-id-check-before-the-first-call.md: the page waits for the proven account only; the identity check comes before the first call.
    expect(HOSTING_WORDS.applyIntro).toBe(`Fill this in to become a host. Your page goes live by itself once you have proven one Instagram, TikTok or YouTube account. Nobody at ${APP_NAME} has to approve it. Before you accept your first call, you confirm who you are with a photo of your ID and a selfie.`);
    expect(HOSTING_WORDS.applied).toBe("Your host profile is saved. Your page goes live by itself once you have proven one Instagram, TikTok or YouTube account.");
    // The founder, 9 December 2026 (plans/106-sign-in-only.md): an account is connected by signing in only, and X is not offered.
    // The paragraph over the buttons and the hint under the name are gone (the founder, 21 December 2026: less to read).
    expect(Object.keys(ACCOUNT_WORDS)).not.toContain("intro");
    expect(Object.keys(HOSTING_WORDS)).not.toContain("displayNameHint");
    for (const words of [HOSTING_WORDS.applied, HOSTING_WORDS.applyIntro]) expect(words).not.toMatch(/social media account| X\b/);
    for (const words of [HOSTING_WORDS.applied, HOSTING_WORDS.applyIntro]) {
      expect(words).not.toMatch(/for approval|look(ed)? at (it )?again|we (can )?approve|waiting for approval/i);
    }
  });

  // plans/83-a-host-changes-her-country.md, part 1: no sentence says any more that the country can never be changed.
  it("says that a host can change her country herself until her first request or booking", () => {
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
    // plans/62-stand-in-hosts.md, decision 19: a host who passed the identity check under an earlier notice accepts the new one together with the Host Agreement.
    const also = hostBoxWords({ agreementOnly: true, acceptedBefore: true, notice: "also" });
    expect(also.title).toBe("The Host Agreement has a new version");
    expect(also.text).toBe("Please read the new version and accept it below. Your answer about how you offer calls is kept; you can change it here.");
    expect(hostBoxWords({ agreementOnly: false, acceptedBefore: false, notice: "also" })).toEqual({ title: "Three things we need from you", text: "" });
    const only = hostBoxWords({ agreementOnly: false, acceptedBefore: true, notice: "only" });
    expect(only.title).toBe("The Identity Check Notice has a new version");
    expect(only.text).toContain("our team may look at your ID picture at Stripe");
  });

  // plans/176-two-steps-to-start.md, part 1.
  it("\"Getting started\" for someone who has not applied: two steps, and only her profile to go to", () => {
    const steps = gettingStarted(nobody);
    expect(steps.map((step) => step.key)).toEqual(["page", "accept"]);
    expect(steps.every((step) => !step.done)).toBe(true);
    // Before her profile there is nowhere to go for her accounts or her hours.
    expect(steps[0]).toEqual({ key: "page", done: false, text: "Set up your page: your profile, your price, your hours, and one Instagram, TikTok or YouTube account.", missing: ["profile"] });
    // She has no price yet, and will have one (no price of zero can be set): the line names both.
    expect(steps[1]).toEqual({ key: "accept", done: false, text: "Confirm who you are and set up how you get paid with Stripe.", open: { identity: true, payouts: true } });
    expect(gettingStarted({ ...nobody, status: "pending", paid: true })[1]).toEqual({ key: "accept", done: false, text: "Confirm who you are and set up how you get paid with Stripe.", open: { identity: true, payouts: true } });
    // A host whose price is zero (a few old test hosts have one): the ID check alone.
    expect(gettingStarted({ ...nobody, status: "pending" })[1]).toEqual({ key: "accept", done: false, text: "Confirm who you are.", open: { identity: true, payouts: false } });
  });

  it("step 1 names what is still missing, and is done with her profile, one proven account and hours", () => {
    expect(gettingStarted({ ...nobody, status: "pending" })[0].missing).toEqual(["calendar", "account"]);
    expect(gettingStarted({ ...nobody, status: "approved", proven: true })[0].missing).toEqual(["calendar"]);
    expect(gettingStarted({ ...nobody, status: "approved", hasHours: true })[0].missing).toEqual(["account"]);
    const done = gettingStarted({ ...nobody, status: "approved", proven: true, hasHours: true })[0];
    expect([done.done, done.missing, done.note]).toEqual([true, [], undefined]);
  });

  it("the line under step 1 stands only while something keeps her page from showing, and never says that someone will look", () => {
    // The proven account is missing: the links under the line say so, no sentence does.
    expect(noteOf({ status: "pending" })).toBeUndefined();
    expect(noteOf({ status: "pending", identityPassed: true })).toBeUndefined();
    // The account is proven and the page still waits: a paused account is the one thing left that keeps a page from going live. The identity check is not.
    expect(noteOf({ status: "pending", proven: true, paused: true })).toBe("Your page goes live when your account is no longer paused.");
    expect(noteOf({ status: "pending", proven: true })).toBe("If your page is not live in a few minutes, contact support.");
    expect(noteOf({ status: "pending", identityPassed: true, proven: true })).toBe("If your page is not live in a few minutes, contact support.");
    // A declined page is not promised another look after an edit (plans/62, decision 26).
    expect(noteOf({ status: "declined" })).toBe("Your page was not approved. Contact support if you think this is a mistake.");
    expect(noteOf({ status: "suspended" })).toBe("Your page is suspended. Contact support if you think this is a mistake.");
    expect(noteOf({ status: "approved" })).toBeUndefined();
    // plans/82: after a result under 18 the page is not shown, whatever else is done, and the list says so.
    expect(noteOf({ status: "pending", proven: true, paused: true, underage: true })).toBe("Your page is not shown, because your ID check gave an age under 18. Contact support if that is wrong.");
  });

  it("step 2 is done with the ID check and, for a host who charges, payouts Stripe has approved", () => {
    const host = { ...nobody, status: "approved", proven: true, hasHours: true, paid: true };
    expect(gettingStarted({ ...host, identityPassed: true })[1]).toMatchObject({ done: false, open: { identity: false, payouts: true } });
    expect(gettingStarted({ ...host, payoutsReady: true })[1]).toMatchObject({ done: false, open: { identity: true, payouts: false } });
    expect(gettingStarted({ ...host, identityPassed: true, payoutsReady: true })[1]).toMatchObject({ done: true, open: { identity: false, payouts: false } });
    // A host whose price is zero needs no payout account.
    expect(gettingStarted({ ...host, paid: false, identityPassed: true })[1]).toMatchObject({ done: true, text: "Confirm who you are." });
  });

  it("says nothing about a project, a contribution, a diary or a tip", () => {
    const all = [...Object.values(HOSTING_WORDS), ...gettingStarted(nobody).flatMap((step) => [step.text, step.note ?? ""]), ...[true, false].flatMap((a) => Object.values(hostBoxWords({ agreementOnly: a, acceptedBefore: a })))].join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});

describe("a host's social media accounts, as the website and the app both say them (plans/106-sign-in-only.md)", () => {
  it("say nothing of a code, a bio, a name to type, or X", () => {
    const all = Object.values(ACCOUNT_WORDS).join(" ");
    expect(all).not.toMatch(/\bcode\b|\bbio\b|description|I've done it|Check now|Account name|\bX\b/);
    expect(ACCOUNT_WORDS.removed).toBe("That account is no longer on your profile.");
    // The opposite of "Connect my Instagram" (plans/137-disconnect-an-account.md): never "Remove", which could be read as the photo's or the whole account's.
    expect(ACCOUNT_WORDS.remove).toBe("Unlink");
    expect(ACCOUNT_WORDS.disconnectAsk("Instagram")).toBe("Unlink Instagram?");
    expect(ACCOUNT_WORDS.photoWentToo).toBe("Your photo came from that account, so it was removed too.");
    expect(ACCOUNT_WORDS.confirmed).toBe("Confirmed. It is shown on your page.");
    expect(ACCOUNT_WORDS.none).toBe("Connecting an account is not possible at the moment. Please try again later, or write to us.");
  });

  it("the phone apps are not sent to a button they do not have, and an account a person confirmed says that it does not count", () => {
    // One line in the apps (the founder, 16 December 2026: "this is way too much text").
    expect(ACCOUNT_WORDS.introApp).toBe(`You connect an account on ${APP_NAME}'s website, under "My account".`);
    expect(readFileSync("src/lib/app-door/hosting.ts", "utf8")).toContain("elsewhere: [],");
    expect(ACCOUNT_WORDS.confirmedByHand).toContain("does not count toward your page going live");
    expect(ACCOUNT_WORDS.confirmedByHand).not.toContain("code");
    expect(readFileSync("src/lib/app-door/hosting.ts", "utf8")).toContain("say(said.introApp, { app: APP_NAME }, mine.language)");
  });

  it("the videos slide of a channel from the days of the code names the button only while the sign-in is set up", () => {
    expect(slideWords("sign_in", "YouTube", "anna")).toContain('Press "Connect my YouTube"');
    expect(slideWords("sign_in", "YouTube", "anna", false)).not.toContain("Press");
    expect(slideWords("sign_in", "YouTube", "anna", false)).toContain("not possible at the moment");
  });

  it("tell a host with a personal Instagram account how to switch, under the button", () => {
    expect(ACCOUNT_WORDS.instagramKind).toContain("Instagram requires a Creator or Business account.");
    expect(ACCOUNT_WORDS.instagramKind).toContain("You keep your followers, posts and name.");
    // On her Account page since plans/206, in "My social media accounts".
    expect(readFileSync("src/components/accounts-part.tsx", "utf8")).toContain("{mine.terms.instagramKind}");
  });

  it("the website's section has the three buttons and no form for a name", () => {
    // The section is on the Account page since plans/206 (src/components/accounts-part.tsx).
    const page = readFileSync("src/components/accounts-part.tsx", "utf8");
    for (const piece of ["action: connectInstagram", "action: connectTikTok", "action: connectYouTube", "<form key={one.network} action={one.action}", "{mine.accounts.none}"]) expect(page).toContain(piece);
    for (const piece of ["addSocial", "socialReady", 'name="name"', "codeExpiresAt"]) expect(page).not.toContain(piece);
  });

  it("says nothing about a project, a contribution, a diary or a tip", () => {
    const all = Object.values(ACCOUNT_WORDS).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});

describe("the words of a move to another country (plans/83, parts 2 and 3)", () => {
  const part2 = "Your country is now Germany. From now on your earnings go to your new payout account. Your earlier payout account stays open: money you collected before is paid to its bank, and a refund after collecting is taken back from it.";
  it("between two of the 33 countries: the sentence of part 2, to the letter", () => {
    expect(moveSwitched("Germany")).toBe(part2);
    expect(moveSwitched("Germany", { from: "United Kingdom", fromWay: "connect", toWay: "connect" })).toBe(part2);
  });
  it("into one of the six: cards are charged in her name from now on, and what she earned before is still sent to the account she left", () => {
    expect(moveSwitched("Australia", { from: "United Kingdom", fromWay: "connect", toWay: "host" })).toBe(
      'Your country is now Australia. From now on your customers\' cards are charged in your name, and your earnings land in your new Stripe account. Your earlier payout account (United Kingdom) stays open: what you earned before the move is still sent to it when you press "Collect earnings", and a refund after collecting is taken back from it.',
    );
  });
  it("out of one of the six: Connect holds her earnings from now on, and what she earned before is still in the account she left", () => {
    expect(moveSwitched("United Kingdom", { from: "Australia", fromWay: "host", toWay: "connect" })).toBe(
      `Your country is now the United Kingdom. From now on ${APP_NAME} holds your earnings and sends them to your new payout account when you collect them. Your earlier Stripe account (Australia) stays open: what you earned before the move is still in it, and "Collect earnings" pays it to its bank.`,
    );
    expect(moveSwitched("New Zealand", { from: "Australia", fromWay: "host", toWay: "host" })).toContain("Your earlier Stripe account (Australia) stays open: what you earned before the move is still in it");
  });
  it("while a move is under way she reads that nothing changes, and that the account she has stays open", () => {
    expect(moveUnderWay("United Kingdom", "Australia")).toBe(
      "You are moving to Australia. Stripe checks your new payout account there. Until Stripe has finished, nothing changes: your page says United Kingdom, you can be booked as before, and your earnings go to the payout account you have now. That account stays open after the switch.",
    );
  });
  it("a host with no payout account for whom Connect holds money reads which countries have to wait", () => {
    expect(MOVE_WORDS.payoutsFirstHint).toBe(`${APP_NAME} holds earnings for you, or a payment to you is on its way. Before you can change to a country other than the United States or Hungary, set up payouts for the country you are in now.`);
    expect(MOVE_WORDS.payoutsFirst).toBe(`${MOVE_WORDS.payoutsFirstHint} Nothing was changed.`);
  });
  it("says nothing about a project, a contribution, a diary or a tip (the phone apps show these words)", () => {
    const ways = ["connect", "host"] as const;
    const all = [...Object.values(MOVE_WORDS), moveUnderWay("a", "b"), moveSwitched("a"), ...ways.flatMap((fromWay) => ways.map((toWay) => moveSwitched("a", { from: "b", fromWay, toWay })))].join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});
