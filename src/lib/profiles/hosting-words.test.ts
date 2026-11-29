import { describe, expect, it } from "vitest";
import { gettingStarted, hostBoxWords, HOSTING_WORDS, topPriceWords, type StartFacts } from "./hosting-words";

const nobody: StartFacts = { status: null, identityPassed: false, proven: false, paid: false, payoutsReady: false, hasHours: false };
const noteOf = (facts: Partial<StartFacts>) => gettingStarted({ ...nobody, ...facts }).find((step) => step.key === "approval")?.note;

describe("the words of the Hosting page, as the website and the app both say them", () => {
  it("the sentences the website's page has always shown, to the letter", () => {
    expect(HOSTING_WORDS.startIntro).toBe("People can ask you for a call once every step here is done.");
    expect(HOSTING_WORDS.sellerQuestion).toBe("Do you offer calls as a business, or as a private person?");
    expect(HOSTING_WORDS.sellerBusiness).toBe("As a business (it is part of your work or trade, or you do it regularly to earn money)");
    expect(HOSTING_WORDS.handleHint).toBe("3 to 30 letters, numbers and underscores. Choose carefully: only support can change it later.");
    expect(HOSTING_WORDS.countryHint).toBe(
      "For now, hosts can only be paid in these countries. Choose carefully: this cannot be changed later, because your payout account is opened for this country. Outside the United States: your price and your earnings are in US dollars, and Stripe pays you in your own money at its exchange rate of that moment.",
    );
    expect(HOSTING_WORDS.priceLabel).toBe("Price per 15 minutes, in US dollars (at least $5)");
    expect(HOSTING_WORDS.pending).toBe("Waiting for approval. Your page is not public yet.");
    expect(HOSTING_WORDS.declined).toBe("Your profile was not approved. You can change it below and it will be looked at again.");
    expect(HOSTING_WORDS.applied).toBe("Your host profile was sent for approval. It becomes public once it is approved.");
    expect(HOSTING_WORDS.nowHidden).toBe("Your profile is now hidden. Calls already booked still happen.");
    expect(HOSTING_WORDS.cancelRuleSaved).toBe("Your cancelling rule was saved. It applies to calls created from now on.");
    expect(HOSTING_WORDS.verifiedOn).toBe("Saved. From now on, only people who have confirmed their ID can ask you for a call.");
    expect(topPriceWords("$40.00")).toBe("Your price can be up to $40.00 per 15 minutes.");
  });

  it("the box at the top asks for what is missing", () => {
    expect(hostBoxWords({ agreementOnly: false, acceptedBefore: false }).title).toBe("Two things we need from you");
    expect(hostBoxWords({ agreementOnly: false, acceptedBefore: true }).title).toBe("Two things we need from you");
    expect(hostBoxWords({ agreementOnly: true, acceptedBefore: true })).toEqual({ title: "The Host Agreement has a new version", text: "Please read the new version and accept it below. Your answer about how you offer calls is kept; you can change it here." });
    expect(hostBoxWords({ agreementOnly: true, acceptedBefore: false }).title).toBe("One thing we need from you");
  });

  it("\"Getting started\" for someone who has not applied: five steps, the account's waits for the profile", () => {
    const steps = gettingStarted(nobody);
    expect(steps.map((step) => step.key)).toEqual(["profile", "identity", "account", "approval", "calendar"]);
    expect(steps.every((step) => !step.done)).toBe(true);
    expect(steps[0]).toEqual({ key: "profile", done: false, text: "Fill in your profile and send it for approval.", go: "Your host profile" });
    expect(steps[2]).toEqual({ key: "account", done: false, text: "Prove one social media account: Instagram, TikTok, YouTube or X.", note: "You can do this once your profile is sent (step 1)." });
    expect(steps[3].note).toBe("This comes after steps 1, 2 and 3.");
  });

  it("the approval step says what it waits for, in each state", () => {
    expect(noteOf({ status: "pending", identityPassed: true, proven: true })).toBe("We look at every profile ourselves. You will get an email with the answer.");
    expect(noteOf({ status: "pending" })).toBe("We look at your profile once you have confirmed who you are (step 2) and proven one social media account (step 3).");
    expect(noteOf({ status: "pending", proven: true })).toBe("We look at your profile once you have confirmed who you are (step 2).");
    expect(noteOf({ status: "pending", identityPassed: true })).toBe("We look at your profile once you have proven one social media account (step 3).");
    expect(noteOf({ status: "declined" })).toBe("Not approved as it is. Change your profile below and we look at it again.");
    expect(noteOf({ status: "suspended" })).toBe("Your page is suspended. Contact support if you think this is a mistake.");
    expect(noteOf({ status: "approved" })).toBeUndefined();
  });

  it("payouts are a step only for a host who charges; with a profile the account's step leads somewhere", () => {
    const paid = gettingStarted({ ...nobody, status: "approved", paid: true, payoutsReady: true, hasHours: true });
    expect(paid.map((step) => step.key)).toEqual(["profile", "identity", "account", "approval", "payouts", "calendar"]);
    expect(paid.find((step) => step.key === "payouts")).toEqual({ key: "payouts", done: true, text: "Set up payouts, so you can be paid for calls.", go: "Getting paid" });
    expect(paid.find((step) => step.key === "account")).toEqual({ key: "account", done: false, text: "Prove one social media account: Instagram, TikTok, YouTube or X.", go: "Your social media accounts" });
    expect(paid.find((step) => step.key === "approval")?.done).toBe(true);
  });

  it("says nothing about a project, a contribution, a diary or a tip", () => {
    const all = [...Object.values(HOSTING_WORDS), ...gettingStarted(nobody).flatMap((step) => [step.text, step.note ?? "", step.go ?? ""]), ...[true, false].flatMap((a) => Object.values(hostBoxWords({ agreementOnly: a, acceptedBefore: a })))].join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });
});
