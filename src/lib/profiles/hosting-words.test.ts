import { readFileSync } from "node:fs";
import { slideWords } from "@/lib/posts/words";
import { describe, expect, it } from "vitest";
import { ACCOUNT_WORDS, COUNTRY_WORDS, countryChanged, gettingStarted, hostBoxWords, HOSTING_WORDS, MOVE_WORDS, moveSwitched, moveUnderWay, topPriceWords, type StartFacts } from "./hosting-words";
import { APP_NAME } from "@/lib/home/app-name";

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
    expect(HOSTING_WORDS.priceLabel).toBe("Price per 15 minutes, in US dollars (at least $1)");
    expect(HOSTING_WORDS.freeNoMore).toContain("to at least $1 per 15 minutes.");
    // plans/62-stand-in-hosts.md, decisions 24, 26 and 27: no person approves a page, and an edit sends nothing for another look.
    // plans/82-id-check-before-the-first-call.md: the page waits for the proven account only; the identity check comes before the first call.
    expect(HOSTING_WORDS.pending).toBe("Your page is not public yet. It goes live by itself once you have proven one Instagram, TikTok or YouTube account.");
    expect(HOSTING_WORDS.applyIntro).toBe(`Fill this in to become a host. Your page goes live by itself once you have proven one Instagram, TikTok or YouTube account. Nobody at ${APP_NAME} has to approve it. Before you accept your first call, you confirm who you are with a photo of your ID and a selfie.`);
    expect(HOSTING_WORDS.declined).toBe("Your profile was not approved and is not public. Contact support if you think this is a mistake.");
    expect(HOSTING_WORDS.applied).toBe("Your host profile is saved. Your page goes live by itself once you have proven one Instagram, TikTok or YouTube account.");
    // The founder, 9 December 2026 (plans/106-sign-in-only.md): an account is connected by signing in only, and X is not offered.
    expect(ACCOUNT_WORDS.intro).toContain("You connect an account by signing in at Instagram, TikTok or YouTube with a button below: there is nothing to type and nothing to paste");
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
    expect(steps[4]).toEqual({ key: "calendar", done: false, text: "Set up your calendar: your time zone, the call lengths you offer, and your hours.", go: "Available hours" });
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

describe("a host's social media accounts, as the website and the app both say them (plans/106-sign-in-only.md)", () => {
  it("say nothing of a code, a bio, a name to type, or X", () => {
    const all = Object.values(ACCOUNT_WORDS).join(" ");
    expect(all).not.toMatch(/\bcode\b|\bbio\b|description|I've done it|Check now|Account name|\bX\b/);
    expect(ACCOUNT_WORDS.removed).toBe("That account is no longer on your profile.");
    // The opposite of "Connect your Instagram" (plans/137-disconnect-an-account.md): never "Remove", which could be read as the photo's or the whole account's.
    expect(ACCOUNT_WORDS.remove).toBe("Unlink");
    expect(ACCOUNT_WORDS.disconnectAsk("Instagram")).toBe("Unlink Instagram?");
    expect(ACCOUNT_WORDS.photoWentToo).toBe("Your photo came from that account, so it was removed too.");
    expect(ACCOUNT_WORDS.confirmed).toBe("Confirmed. It is shown on your page.");
    expect(ACCOUNT_WORDS.none).toBe("Connecting an account is not possible at the moment. Please try again later, or write to us.");
  });

  it("the phone apps are not sent to a button they do not have, and an account a person confirmed says that it does not count", () => {
    expect(ACCOUNT_WORDS.intro).toContain("with a button below");
    // One line in the apps (the founder, 16 December 2026: "this is way too much text").
    expect(ACCOUNT_WORDS.introApp).toBe(`You connect an account on ${APP_NAME}'s website, under "Hosting".`);
    expect(readFileSync("src/lib/app-door/hosting.ts", "utf8")).toContain("elsewhere: [],");
    expect(ACCOUNT_WORDS.confirmedByHand).toContain("does not count toward your page going live");
    expect(ACCOUNT_WORDS.confirmedByHand).not.toContain("code");
    expect(readFileSync("src/lib/app-door/hosting.ts", "utf8")).toContain("ACCOUNT_WORDS.introApp");
  });

  it("the videos slide of a channel from the days of the code names the button only while the sign-in is set up", () => {
    expect(slideWords("sign_in", "YouTube", "anna")).toContain('Press "Connect your YouTube"');
    expect(slideWords("sign_in", "YouTube", "anna", false)).not.toContain("Press");
    expect(slideWords("sign_in", "YouTube", "anna", false)).toContain("not possible at the moment");
  });

  it("tell a host with a personal Instagram account how to switch, under the button", () => {
    expect(ACCOUNT_WORDS.instagramKind).toContain("Instagram lets only Creator and Business accounts sign in to other services.");
    expect(ACCOUNT_WORDS.instagramKind).toContain("You keep your followers, your posts and your name.");
    expect(readFileSync("src/app/host/page.tsx", "utf8")).toContain("{ACCOUNT_WORDS.instagramKind}");
  });

  it("the website's section has the three buttons and no form for a name", () => {
    const page = readFileSync("src/app/host/page.tsx", "utf8");
    for (const piece of ["action={connectInstagram}", "action={connectTikTok}", "action={connectYouTube}", "{ACCOUNT_WORDS.none}"]) expect(page).toContain(piece);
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
    expect(MOVE_WORDS.payoutsFirstHint).toBe(`${APP_NAME} holds earnings for you, or a payment to you is on its way. Before you can change to Australia, Gibraltar, Hong Kong, Japan, New Zealand or Singapore, set up payouts for the country you are in now.`);
    expect(MOVE_WORDS.payoutsFirst).toBe(`${MOVE_WORDS.payoutsFirstHint} Nothing was changed.`);
  });
  it("says nothing about a project, a contribution, a diary or a tip (the phone apps show these words)", () => {
    const ways = ["connect", "host"] as const;
    const all = [...Object.values(MOVE_WORDS), moveUnderWay("a", "b"), moveSwitched("a"), ...ways.flatMap((fromWay) => ways.map((toWay) => moveSwitched("a", { from: "b", fromWay, toWay })))].join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});
