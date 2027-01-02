import { describe, expect, it } from "vitest";
import { CONTRIBUTION } from "@/lib/contributions/rules";
import { TIP, TIP_FEE_TERMS } from "@/lib/contributions/tip-rules";
import { moneyText } from "@/lib/format";
import { CONNECT_PART_BPS } from "@/lib/payments/fee-parts";
import { exactTipTermsFor, feeTermsOnCard, HOST_WAY_COUNTRIES, hostWayFeeCents, hostWayTipTerms, ownCurrencyOf, paymentTermsFor } from "@/lib/payments/pay-way";
import { collectionChargeOf, priceLimitsOf, worthIn, splitCharge } from "@/lib/payments/pricing";
import { ID_CHECK_TERMS } from "@/lib/safety/identity-words";
import { parse } from "./parse";
import { HOST_AGREEMENT_NAMES_NOTICE_FROM } from "./versions";
import { agreementsToAccept, blanksIn, comingVersion, comingVersions, currentVersion, DOCUMENT_NAMES, DOCUMENTS, findVersion, generalStamp, linkFor, registryProblems, TEXTS, textOf, versionHref, versionsOf, type DocumentVersion } from "./registry";

const at = (iso: string) => new Date(iso);

describe("the list of legal documents", () => {
  it("has nothing wrong with it", () => {
    expect(registryProblems()).toEqual([]);
  });

  it("every version of every document is read without a single problem, and starts with its title", () => {
    for (const name of DOCUMENT_NAMES) {
      for (const version of versionsOf(name)) {
        const { blocks, problems } = parse(textOf(name, version.version)!, linkFor);
        expect(problems, `${name} ${version.version}`).toEqual([]);
        expect(blocks[0], `${name} ${version.version}`).toMatchObject({ t: "heading", level: 1 });
      }
    }
  });

  it("a draft may hold blanks, and they are found", () => {
    expect(blanksIn("Run by [COMPANY NAME] at [ADDRESS], and again [COMPANY NAME].")).toEqual(["[COMPANY NAME]", "[ADDRESS]"]);
    expect(blanksIn(textOf("terms-of-service", "2026-11-20")!)).toContain("[COMPANY NAME]");
    expect(blanksIn("An option [as shown] here.")).toEqual([]);
    // A blank wrapped over two lines, and a number still to be settled: both must stop a version from being published.
    expect(blanksIn("write to [LEGAL\nEMAIL] or [ADDRESS].")).toEqual(["[LEGAL EMAIL]", "[ADDRESS]"]);
    expect(blanksIn("for [12] months")).toEqual(["[12]"]);
    expect(blanksIn(textOf("terms-of-service", "2026-11-20")!)).toContain("[LEGAL EMAIL]");
    expect(blanksIn(textOf("host-agreement", "2026-11-20")!)).toContain("[STATE]");
  });

  // plans/59-earnings-wait-for-the-host.md: earnings wait until the host collects them. And
  // plans/79-silent-host-is-sent-her-earnings.md: a host who gives no sign of life for 90 days is reminded twice
  // and then sent them. No version in effect or coming may say anything else, or name a time in months.
  it("the Host Agreement, section 7.7, says that earnings wait for a host who uses the account and are sent after 90 silent days", () => {
    const now = new Date();
    for (const v of [currentVersion("host-agreement", now), comingVersion("host-agreement", now)]) {
      if (!v) continue;
      const text = textOf("host-agreement", v.version)!.replace(/\s+/g, " ");
      const section = text.slice(text.indexOf("7.7 **"), text.indexOf("## 8."));
      expect(section).toContain("While your account is open and you use it, we do not send them to you ourselves: they wait until you collect them.");
      expect(section).toContain('**If you give no sign of life for 90 days** (you have not signed in, used Connect while signed in, joined a call or pressed "Collect"), we send what is ready to your payout account ourselves, ');
      expect(section).toContain("Before that we remind you by email, after 30 days and after 60 days, if more than 25 cents is ready and you have not switched reminders off.");
      expect(section).not.toMatch(/months|\[\d+\]/);
      expect(text).toContain("7.1 **You collect.** Your share is not sent by itself, except as section 7.7 says.");
    }
  });

  // The founder's decisions of 4 December 2026: the send after 90 days takes the usual 25 cents, and so does the
  // send for a closed account. The Host Agreement says so wherever it speaks of the charge. (The draft of
  // 4 December said "without the collection charge" for both, the one of 5 December still for a closed account.
  // The draft of 6 December said it first; the one of 7 December, plans/82, changed only the identity check's sentences,
  // the one of 8 December, plans/83, only section 2.2 on the host's country, and the one of 9 December, plans/78,
  // added section 21 for hosts in six more countries; the one of 10 December, plans/85, a call now with no fixed
  // length: sections 4.12, 6.2 and 8.7; the one of 11 December, plans/98, a host's followers: sections 12.5 and 15;
  // the one of 12 December, plans/99, two missed calls in a row: sections 4.3, 10.7a and 17.2a; the one of
  // 13 December, plans/98, part 3, a follower's own host page: section 12.5; the one of 14 December, the word
  // "self-employed": the short version and sections 3.1, 3.8 and 3.9; the one of 15 December, plans/117, a tip's
  // payment fee comes out of the tip: the short version and sections 6.3 and 21.4; the one of 17 December,
  // plans/132, a host sees the accounts a customer or follower connected: sections 12.5, 15.1 and 15.2; the one of
  // 21 December, plans/155, a host who is away: the short version and sections 10.7a and 17.2b; the one of
  // 23 December, the second legal review, docs/legal/lawyer-review-2026-12-23/; the one of 25 December, plans/179,
  // part 1, the Service decides the money of a call reported as taken by someone else: sections 7.4 and 8.3; the
  // one of 26 December, plans/181, part 2, no box is ticked for the agreement: section 1.3; the one of 28 December,
  // plans/182, part 14, a host's own currency: sections 6.1, 6.3, 7.2, 7.5, 10.5, 10.8 and 21, where 21.8b gives the
  // payout fee for earnings in another currency than US dollars; the one of 29 December, no choice of that
  // currency: the first paragraph of section 21.8b.)
  it("the newest Host Agreement says that the send after 90 days and the send for a closed account take the payout fee", () => {
    const newest = DOCUMENTS["host-agreement"].versions.at(-1)!;
    expect(newest.version).toBe("2026-12-31");
    const text = textOf("host-agreement", newest.version)!.replace(/\s+/g, " ");
    const section = text.slice(text.indexOf("7.7 **"), text.indexOf("## 8."));
    expect(section).toContain("we send what is ready to your payout account ourselves, less the payout fee of 25 cents (section 6.4), and tell you by email what we sent and what was kept. We do this only when more than 25 cents is ready.");
    expect(section).toContain("If your account is closed, by you or by us, we send what is due to your payout account as it becomes ready, less the payout fee of 25 cents for each send (section 6.4). 25 cents or less is sent whole.");
    expect(text).toContain("We keep the same 25 cents each time we send your earnings for you: after 90 days without a sign of life, or once your account is closed, by you or by us (section 7.7). If 25 cents or less is all that is ready in a closed account, we send it whole and keep nothing.");
    expect(text).toContain("and 25 cents each time you collect your earnings, or we send them for you: after 90 days without a sign of life from you, or once your account is closed, by you or by us.");
    expect(text).not.toContain("without the collection charge");
    expect(text).not.toContain("without the payout fee");
    // The founder, 28 December 2026: the charge is named "payout fee" ("collection charge" sounds like collecting a
    // debt). This draft had not been online, so it was corrected in place; the versions before keep the old name.
    expect(text).not.toContain("collection charge");
    expect(text).toContain("6.4 **The payout fee.** Each time you collect your earnings we keep 25 cents, which covers what sending the money costs.");
  });

  // The founder's decision of 9 December 2026 ("make it explicit"): the Host Agreement uses the word "self-employed",
  // in its short version and in section 3, and says that a host's price is not a wage.
  it("the newest Host Agreement says in so many words that a host is self-employed", () => {
    const agreement = textOf("host-agreement", DOCUMENTS["host-agreement"].versions.at(-1)!.version)!.replace(/\s+/g, " ");
    const short = agreement.slice(agreement.indexOf("## The short version"), agreement.indexOf("## 1."));
    expect(short).toContain("**You are self-employed.** You work for yourself, in a business of your own. You are not our employee or worker.");
    const section = agreement.slice(agreement.indexOf("## 3. You are self-employed"), agreement.indexOf("## 4."));
    expect(section).toContain("3.1 **Self-employed, not an employee.** You host as a self-employed person");
    expect(section).toContain("This agreement gives you no right to wages, a minimum wage, overtime pay, paid holidays, sick pay, benefits, insurance or a pension from us.");
    expect(section).toContain("Your price is what your customer pays for your call: it is not a wage from us, and it is not a promise of earnings.");
    expect(section).toContain("3.9 **Your own duties as a self-employed person.**");
    // (The second legal review of 23 December 2026 added 3.10, the fallback if a court or an authority sees it differently.)
    expect(section).toContain("3.10 **If a court or an authority sees it differently.**");
    expect(section).not.toContain("3.11");
  });

  // plans/99-host-misses-calls.md (the founder's decision of 7 December 2026): two booked calls in a row that a host is
  // not there for stop her hosting; she starts again herself once, and after a next miss only Connect can.
  it("the newest Host Agreement says what two missed calls in a row do, and what then happens to a member's unused time", () => {
    const agreement = textOf("host-agreement", DOCUMENTS["host-agreement"].versions.at(-1)!.version)!.replace(/\s+/g, " ");
    const rule = agreement.slice(agreement.indexOf("17.2a **"), agreement.indexOf("17.3 **"));
    expect(rule).toContain("You miss a booked call when you are not there at all while the customer or member was in the call");
    expect(rule).toContain("A call you joined during its booked time, however late, does not count as missed");
    expect(rule).toContain("**you can start again yourself**");
    expect(rule).toContain("only we can start it again");
    const members = agreement.slice(agreement.indexOf("10.7a **"), agreement.indexOf("## 11."));
    expect(members).toContain("is paid back to them and is not paid to you, also if you have started taking calls again in the meantime");
    expect(members).toContain("No new month begins while your hosting is stopped");
  });

  // plans/110-email-through-amazon.md (the founder's decision of 10 December 2026).
  it("the newest Privacy Policy names Amazon as the company that sends the emails, and no other email service", () => {
    const privacy = textOf("privacy-policy", DOCUMENTS["privacy-policy"].versions.at(-1)!.version)!.replace(/\s+/g, " ");
    expect(privacy).toContain("| Amazon Web Services (Amazon Simple Email Service) | Sends our emails, and tells us whether an email was delivered, bounced or was marked as spam | Your email address and the email's text |");
    expect(privacy).not.toContain("EMAIL PROVIDER");
    // The draft before it named the service the app was first written for.
    expect(textOf("privacy-policy", "2026-12-11")).toContain("[EMAIL PROVIDER: Resend]");
  });

  // plans/107-continue-with-facebook.md (the founder's decision of 9 December 2026).
  it("the newest Privacy Policy says what signing in with Facebook gives Connect, and what Connect does not keep", () => {
    const privacy = textOf("privacy-policy", DOCUMENTS["privacy-policy"].versions.at(-1)!.version)!.replace(/\s+/g, " ");
    expect(privacy).toContain("**If you sign in with Facebook:** your name, your email address and your Facebook account's number, from Meta.");
    expect(privacy).toContain("We do not keep your Facebook picture, and we keep no key to your Facebook account");
    expect(privacy).toContain('| Meta | "Continue with Facebook" | That you signed in to Connect with your Facebook account |');
    // The draft before it had neither.
    expect(textOf("privacy-policy", "2026-12-10")).not.toContain("Facebook account");
  });

  // plans/98-your-followers.md (the founder's decision of 7 December 2026): a host sees her followers. The drafts
  // before said "A host is not told who follows them or how many people do" and "You do not get ... who follows you".
  it("the newest Privacy Policy and Host Agreement say that a host sees her followers, and no longer that she does not", () => {
    const privacy = textOf("privacy-policy", DOCUMENTS["privacy-policy"].versions.at(-1)!.version)!.replace(/\s+/g, " ");
    // (Since plans/132 the accounts a follower connected are named there too.)
    expect(privacy).toContain("**A host sees who follows them:** how many people do, and for each follower the name, the photo if there is one, the social accounts the follower connected, and the day the follow began.");
    expect(privacy).toContain("A host does not see whom else a follower follows");
    expect(privacy).toContain("is shown only to hosts you have asked for a call and to hosts you follow");
    expect(privacy).not.toContain("is not told who follows them");
    const agreement = textOf("host-agreement", DOCUMENTS["host-agreement"].versions.at(-1)!.version)!.replace(/\s+/g, " ");
    // Part 3 (the founder, 7 December 2026): a follower's own host page too, while it is open to everyone.
    expect(privacy).toContain("If you are a host yourself and your host page is open to everyone, the host you follow also sees that you are a host, with a link to your page. A host page that is not open to everyone is not shown to them.");
    expect(privacy).toContain("**A host you follow sees** that you follow them, your name, your photo if you have one, the social accounts you connected, and your own host page if you have one that is open to everyone.");
    // (Since plans/132 the accounts a follower connected are named there too, and that they are no way to write to anyone.)
    expect(agreement).toContain("your followers (how many, and each one's name, photo if they have one, the social accounts they connected, the day they began to follow you, and their own host page while it is open to everyone)");
    expect(agreement).toContain("For a person who asks you for a call you see their name, their photo if they have one, the social accounts they connected, what they wrote about the call, whether their ID is confirmed, and how often you have talked.");
    expect(agreement).toContain("For a person who follows you, you see their name, their photo if they have one, the social accounts they connected, and the day they began to follow you.");
    expect(agreement).toContain("This holds for a social account they connected: seeing its name is not an invitation to write to them there");
    expect(textOf("terms-of-service", DOCUMENTS["terms-of-service"].versions.at(-1)!.version)!.replace(/\s+/g, " ")).toContain("A host you ask for a call sees your name, your photo if you have one, the social accounts you connected, what you wrote about the call, and whether your ID is confirmed.");
    expect(agreement).toContain("You do not get card numbers, identity documents, whom your followers follow besides you");
    expect(agreement).not.toContain("identity documents, who follows you");
  });

  // plans/83-a-host-changes-her-country.md, part 1 (the founder's decision of 4 December 2026): a host changes a wrong
  // country herself until her first request or booking. The drafts before said "It cannot be changed later by you."
  it("the newest Host Agreement says how a host changes her country, and no longer that she cannot", () => {
    const newest = DOCUMENTS["host-agreement"].versions.at(-1)!;
    const text = textOf("host-agreement", newest.version)!.replace(/\s+/g, " ");
    const section = text.slice(text.indexOf("2.2 **Your country.**"), text.indexOf("2.3 **"));
    expect(section).toContain("Until your first request or booking you can change your country yourself, at once, on the Service.");
    expect(section).toContain("if you move to another country, you must change it.");
    expect(section).toContain("So a change of country means a new payout account with Stripe.");
    expect(text).not.toContain("It cannot be changed later by you");
    expect(textOf("host-agreement", "2026-12-06")).toContain("It cannot be changed");
  });

  // plans/62-stand-in-hosts.md, part 2, decision 23: the promise that the check is the person's own is part of the notice,
  // whose version is written on the check's own line. No box is ticked for it any more (plans/176-two-steps-to-start.md,
  // part 4): pressing the button agrees to the notice, so the notice in effect must hold the sentence.
  it("the Identity Check Notice in effect holds the promise that the check is the person's own, word for word", () => {
    const text = textOf("identity-check-notice", currentVersion("identity-check-notice", new Date()).version)!.replace(/\s+/g, " ");
    expect(text).toContain(`"${ID_CHECK_TERMS.own}"`);
    expect(text).toContain("a member of our staff may look at the pictures of your check in Stripe's own dashboard");
  });

  // The phone apps show this notice whole, above the button that starts a check (src/lib/app-door/identity.ts), and
  // the apps say nothing of a project, a contribution, a diary or a tip (scripts/app-sweep-check.ts keeps watch with
  // the same words). So the notice names none of them: for what else waits for the check it points to section 2.1 of
  // the Host Agreement, whose text the apps never show.
  it("the Identity Check Notice in effect names no project, contribution, diary or tip, and points to the Host Agreement for what else waits for the check", () => {
    const now = new Date();
    const text = textOf("identity-check-notice", currentVersion("identity-check-notice", now).version)!.replace(/\s+/g, " ");
    expect(text).not.toMatch(/project|contribut|diary|\btip(s|ped|ping)?\b/i);
    expect(text).toContain('switch on "available now", offer a membership, keep or propose a time for someone, or do the other things section 2.1 of the [Host Agreement](host-agreement.md) names.');
    const hosts = textOf("host-agreement", currentVersion("host-agreement", now).version)!.replace(/\s+/g, " ");
    expect(hosts).toContain('2.1 **Applying.**');
    expect(hosts).toContain('**You must pass the identity check before you can accept a request for a call, switch on "available now", offer a membership, start a project, or keep or propose a time for someone.**');
  });

  // plans/62-stand-in-hosts.md, part 4, decision 34: the short notice beside the box says what, why, for how long, who does it, and how to say no.
  it("the Face Check Notice in effect says what is collected, that it is not kept, who does it, and how to say no", () => {
    const text = textOf("face-check-notice", currentVersion("face-check-notice", new Date()).version)!.replace(/\s+/g, " ");
    for (const part of ["measurements of your face are made", "**It is not kept.**", 'Amazon Web Services, Inc. ("AWS")', "as Connect's service provider", "To say no, leave the box unticked.", "you agree in writing"]) expect(text).toContain(part);
  });

  // plans/179-someone-else-took-my-call-without-staff.md, part 2: one face check, a pass closes the report, and the ID check again when Stripe has no picture.
  it("the drafts of 26 December ask for one face check before the next call, and say what a pass and a missing ID picture do", () => {
    for (const name of ["face-check-notice", "identity-check-notice"] as const) expect(versionsOf(name).find((one) => one.version === "2026-12-26"), name).toMatchObject({ version: "2026-12-26", addedOn: "2026-12-26", draft: true });
    const notice = textOf("face-check-notice", "2026-12-26")!.replace(/\s+/g, " ");
    for (const part of ["You are then asked for one face check, before the next call you enter.", "The Service closes the report by itself and writes down why", "A pass says nothing about the call that was reported", "A booked call that is cancelled this way counts as a call you missed", "You are asked to do the identity check again before your next call", "a person at Connect compares the pictures by eye first"]) expect(notice).toContain(part);
    expect(notice).not.toContain("only until our staff have looked into that report");
    const policy = textOf("identity-check-notice", "2026-12-26")!.replace(/\s+/g, " ");
    for (const part of ["The host is asked for one face check, before the next call the host enters.", "A pass closes the report", "The host is asked to do the identity check of section 2 again before the next call"]) expect(policy).toContain(part);
    expect(policy).not.toContain("Until our staff have closed the report");
    // Everything else of the two stands as it stood.
    expect(textOf("face-check-notice", "2026-12-26")!.split("## 7.")[1]).toBe(textOf("face-check-notice", "2026-12-03")!.split("## 7.")[1]);
    expect(textOf("identity-check-notice", "2026-12-26")!.split("## 4.")[1]).toBe(textOf("identity-check-notice", "2026-12-23")!.split("## 4.")[1]);
    // The Host Agreement's draft says the same.
    const host = textOf("host-agreement", versionsOf("host-agreement").at(-1)!.version)!.replace(/\s+/g, " ");
    for (const part of ["you are asked for one face check before the next call you enter", "A pass closes the report.", "a booked call that the Service cancelled because you did not pass the face check in three tries (section 2.7) counts as missed"]) expect(host).toContain(part);
  });

  // plans/179, part 3: a second customer's report puts the host on hold, which cancels nothing. No account pause.
  it("the newest agreements say that a second report puts a host on hold until a face check, and cancels nothing (plans/179, part 3)", () => {
    const flat = (name: "face-check-notice" | "identity-check-notice" | "host-agreement" | "terms-of-service" | "privacy-policy") => textOf(name, versionsOf(name).at(-1)!.version)!.replace(/\s+/g, " ");
    const notice = flat("face-check-notice");
    for (const part of [
      "If another customer tells us the same about you within your next 10 calls or within 90 days, whichever ends first, the Service puts you **on hold**",
      "The calls you have booked, your members and the monthly contributions to your project stay as they are.",
      "a pass ends the hold, and you can be booked again. It closes no report: you are asked once more, before the next call you enter",
      "up to 3 times in 24 hours. Nothing is cancelled because of it, and you stay on hold.",
      "While you are on hold it closes no report: you are asked for the one face check before the next call you enter.",
    ]) expect(notice).toContain(part);
    expect(flat("identity-check-notice")).toContain("the Service puts the host on hold: nobody can book the host until the host passes a face check, which the host can start at any time from the host's own pages.");
    const host = flat("host-agreement");
    expect(host).toContain("**On hold.** If another customer tells us the same within your next 10 calls or within 90 days, whichever ends first, the Service puts you on hold by itself, without a person deciding");
    expect(host).toContain("Your account is not paused. The calls you have booked, your members and the monthly contributions to your project stay as they are, and no money moves because of the hold.");
    // The Terms of Service and the Privacy Policy had been online as drafts: new versions, of 26 December.
    for (const name of ["terms-of-service", "privacy-policy"] as const) expect(versionsOf(name).find((one) => one.version === "2026-12-26"), name).toMatchObject({ version: "2026-12-26", effectiveFrom: "2026-12-26", addedOn: "2026-12-26", draft: true });
    const terms = flat("terms-of-service");
    expect(terms).toContain("it puts the host on hold: nobody can book that host, ask that host for a call or become that host's member until the host passes a face check. Calls that are already booked and memberships stay as they are, and the host's account is not paused;");
    expect(terms).not.toContain("pauses a host's account when two different customers have reported that someone else took");
    const privacy = flat("privacy-policy");
    expect(privacy).toContain("the host is put on hold: nobody can book that host until the host passes a face check. The host's booked calls and memberships stay as they are.");
    expect(privacy).toContain("that host is asked for one face check, before the next call the host enters");
    expect(privacy).toContain("can end the hold with a face check that the host starts from the host's own pages");
    expect(privacy).not.toContain("a host's account is paused when more than one customer has reported this");
    // The versions before keep their words: a shown version is never edited.
    expect(textOf("terms-of-service", "2026-12-23")!.replace(/\s+/g, " ")).toContain("pauses a host's account when two different customers have reported that someone else took");
    expect(textOf("privacy-policy", "2026-12-25")!.replace(/\s+/g, " ")).toContain("a host's account is paused when more than one customer has reported this");
    // Nothing else of the two changed: each differs from the version before in the lines of this change only.
    const changed = (name: "terms-of-service" | "privacy-policy", before: string) => {
      const [old, now] = [textOf(name, before)!.split("\n"), textOf(name, "2026-12-26")!.split("\n")];
      return old.filter((line) => !now.includes(line)).length;
    };
    expect([changed("terms-of-service", "2026-12-23"), changed("privacy-policy", "2026-12-25")]).toEqual([3, 8]);
  });

  // And the Identity Check Notice, which is the public policy on face data, has the face check and the rule for destroying face data from its third draft on.
  it("the third draft of the Identity Check Notice has the face check and the rule for destroying face data, and keeps what the second said", () => {
    const text = textOf("identity-check-notice", "2026-12-01")!.replace(/\s+/g, " ");
    for (const part of ["## 3a. The face check before a call", "Our rule for destroying face data", "is destroyed when the report is closed", `"${ID_CHECK_TERMS.own}"`, "a member of our staff may look at the pictures of your check in Stripe's own dashboard"]) expect(text).toContain(part);
  });

  // Decision 18: the three documents that forbid a picture of a call allow the one that is sent with a report.
  it("the Terms, the Community Rules and the Host Agreement in effect allow one still picture sent only to Connect with a report", () => {
    const now = new Date();
    const textNow = (name: "terms-of-service" | "community-rules" | "host-agreement" | "privacy-policy") => textOf(name, currentVersion(name, now).version)!.replace(/\s+/g, " ");
    expect(textNow("terms-of-service")).toContain("you may take one still picture of a call, without sound, and send it only to Connect with a report.");
    expect(textNow("community-rules")).toContain("you may take one still picture of a call and send it only to Connect with a report.");
    expect(textNow("host-agreement")).toContain("except one still picture that you send only to Connect with a report");
    // plans/80-report-picture-six-months.md: the two documents that name how long that picture is kept say 6 months, as the clean-up does.
    // (Each sentence without its end: from 5 and 6 December 2026 the drafts of plans/81-do-not-delete-yet.md go on
    // with "unless it is still needed for an open case", and this test reads whichever version is in effect today.)
    expect(textNow("privacy-policy")).toContain("| A picture you added to a report | Deleted 6 months after the report is closed");
    // (From 25 December 2026, the second legal review, the sentence reads "Only our staff see it, unless we must hand
    // it over or need it as evidence (section 4.4), and we delete it 6 months after the report is closed".)
    expect(textNow("privacy-policy")).toContain("Only our staff see it");
    expect(textNow("privacy-policy")).toContain("we delete it 6 months after the report is closed");
    expect(textNow("terms-of-service")).toContain("we delete it 6 months after the report is closed");
    for (const name of ["terms-of-service", "privacy-policy"] as const) expect(textNow(name)).not.toContain("30 days after the report is closed");
    expect(textNow("privacy-policy")).not.toContain("We never see or keep your ID document");
  });

  // plans/81-do-not-delete-yet.md, part 4: the two documents that give the times say that a record is kept longer
  // while a case is open. Read by their own versions, so the test does not depend on today's date.
  it("the drafts of 6 December 2026 say that a record is kept longer while a case is open", () => {
    const flat = (name: "terms-of-service" | "privacy-policy", version: string) => textOf(name, version)!.replace(/\s+/g, " ");
    const terms = flat("terms-of-service", "2026-12-06");
    expect(terms).toContain("we delete it 6 months after the report is closed, unless it is still needed for an open case (the Privacy Policy, section 7).");
    const privacy = flat("privacy-policy", "2026-12-06");
    expect(privacy).toContain("we delete it 6 months after the report is closed, unless it is still needed for an open case (section 7).");
    expect(privacy).toContain("| A picture you added to a report | Deleted 6 months after the report is closed. Longer while a case is open (below this table) |");
    expect(privacy).toContain("1 year; then the texts are removed, also from the emails that quoted them. Longer while a case is open (below this table) |");
    expect(privacy).toContain("**Kept longer while a case is open.** We keep the texts of a refund request, a picture added to a report and the emails that belong to them longer than their time in two cases.");
    expect(privacy).toContain("| The short record a refund decision was made from (how long together, how long bad, which grades, how the call ended) | 1 year, with the refund request. Longer while a case is open (below this table) |");
    expect(privacy).toContain("that an email of that kind was sent, and when, is kept. An email about a refund request, a report or a bank dispute is kept longer while a case is open (below this table) |");
    expect(privacy).toContain("First, while something about the same call is still open with us: a refund request that still needs an answer, a report we have not closed, or a bank dispute that has not been decided.");
    expect(privacy).toContain("Second, while we know of a legal claim, a complaint, or a request from the police, a court or another authority that they are needed for.");
    expect(privacy).toContain("We also keep the emails about a report while we have not closed it, whether or not it is about a call, and the emails about a bank dispute while the bank has not decided or something else about the same call is still open.");
    expect(privacy).toContain("When that is over, the usual time applies again.");
    expect(privacy).toContain("This holds after you delete your account too: while one of those three things is open about a call of yours we also keep your name and your email address, and an email we keep for a legal claim, a complaint or an authority still shows the address it was sent to.");
    // The Terms point to that section, so both drafts take effect on the same day.
    expect(findVersion("terms-of-service", "2026-12-06")?.effectiveFrom).toBe(findVersion("privacy-policy", "2026-12-06")?.effectiveFrom);
    // Everything else is the version before, word for word: the 90-day rule for a silent host is still there.
    expect(privacy).toContain("| If you host, the date you last used your account | For as long as you have your account |");
  });

  it("links between the documents lead to their pages", () => {
    expect(linkFor("payment-terms.md")).toEqual({ href: "/payment-terms", outside: false });
    expect(linkFor("https://stripe.com/privacy")).toEqual({ href: "https://stripe.com/privacy", outside: true });
    expect(linkFor("no-such-document.md")).toBeNull();
  });
});

describe("which version is in effect", () => {
  const extra = (over: Partial<DocumentVersion>): DocumentVersion => ({ version: "2027-03-01", effectiveFrom: "2027-04-15", addedOn: "2027-03-01", draft: false, summary: "A change.", ...over });
  const withExtra = <T>(version: DocumentVersion, run: () => T): T => {
    DOCUMENTS["terms-of-service"].versions.push(version);
    try {
      return run();
    } finally {
      DOCUMENTS["terms-of-service"].versions.pop();
    }
  };

  it("is the first one from the start", () => {
    expect(currentVersion("terms-of-service", at("2026-11-20T00:00:00Z")).version).toBe("2026-11-20");
    // (On 3 December 2026 the draft of 4 December was still coming: plans/80-report-picture-six-months.md.)
    expect(comingVersion("terms-of-service", at("2026-12-03T00:00:00Z"))?.version).toBe("2026-12-04");
    // Every version behind the next one is coming too, the nearest first: the page announces each (nobody is emailed).
    expect(comingVersions("terms-of-service", at("2026-12-03T00:00:00Z")).slice(0, 3).map((v) => v.version)).toEqual(["2026-12-04", "2026-12-06", "2026-12-07"]);
    expect(comingVersions("terms-of-service", at("2099-01-01T00:00:00Z"))).toEqual([]);
    // (On 4 and 5 December the draft of 6 December was coming: plans/81-do-not-delete-yet.md, part 4.)
    expect(comingVersion("terms-of-service", at("2026-12-04T00:00:00Z"))?.version).toBe("2026-12-06");
    expect(comingVersion("terms-of-service", at("2026-12-05T23:59:59Z"))?.version).toBe("2026-12-06");
    // (On 6 December the draft of 7 December was coming: plans/82-id-check-before-the-first-call.md.)
    expect(comingVersion("terms-of-service", at("2026-12-06T00:00:00Z"))?.version).toBe("2026-12-07");
    // (On 7 December the draft of 8 December was coming: plans/85-call-now-pay-after.md, part 4.)
    expect(comingVersion("terms-of-service", at("2026-12-07T00:00:00Z"))?.version).toBe("2026-12-08");
    // (From 8 to 13 December the draft of 14 December was coming: whether a host is a business or a private person is shown under "Full details".)
    expect(comingVersion("terms-of-service", at("2026-12-08T00:00:00Z"))?.version).toBe("2026-12-14");
    // (On 14 December the draft of 15 December was coming: plans/120, "Reserve" and a host's accounts without "account confirmed".)
    expect(comingVersion("terms-of-service", at("2026-12-14T00:00:00Z"))?.version).toBe("2026-12-15");
    // (On 15 and 16 December the draft of 17 December was coming: plans/132, a host sees the accounts a customer connected.)
    expect(comingVersion("terms-of-service", at("2026-12-15T00:00:00Z"))?.version).toBe("2026-12-17");
    // (From 17 to 22 December the draft of 23 December was coming: the second legal review.)
    expect(comingVersion("terms-of-service", at("2026-12-17T00:00:00Z"))?.version).toBe("2026-12-23");
    // (From 23 to 25 December the draft of 26 December was coming: plans/179, part 3, the hold.)
    expect(comingVersion("terms-of-service", at("2026-12-23T00:00:00Z"))?.version).toBe("2026-12-26");
    // (From 26 to 30 December the draft of 31 December was coming: the points of sections 119 to 149 of the lawyer file.)
    expect(comingVersion("terms-of-service", at("2026-12-26T00:00:00Z"))?.version).toBe("2026-12-31");
    expect(comingVersion("terms-of-service", at("2026-12-31T00:00:00Z"))).toBeNull();
  });

  it("a version whose day has not come is coming, and becomes the current one on its day, at the start of the day in UTC", () => {
    withExtra(extra({}), () => {
      expect(currentVersion("terms-of-service", at("2027-04-14T23:59:59Z")).version).toBe("2026-12-31");
      expect(comingVersion("terms-of-service", at("2027-04-14T23:59:59Z"))?.version).toBe("2027-03-01");
      expect(currentVersion("terms-of-service", at("2027-04-15T00:00:00Z")).version).toBe("2027-03-01");
      expect(comingVersion("terms-of-service", at("2027-04-15T00:00:00Z"))).toBeNull();
    });
  });

  it("the stamp names the three general documents, and changes only when one of them does", () => {
    const before = generalStamp(at("2026-12-01T00:00:00Z"));
    // (The Terms and the Community Rules have a second draft since 30 November 2026: plans/62-stand-in-hosts.md, part 2.)
    expect(generalStamp(at("2026-11-29T23:59:59Z"))).toBe("terms-of-service@2026-11-20|payment-terms@2026-11-20|community-rules@2026-11-20");
    expect(before).toBe("terms-of-service@2026-11-30|payment-terms@2026-11-20|community-rules@2026-11-30");
    // (All three have a draft of 3 December 2026: the legal review, docs/legal/lawyer-review-2026-12-03.md.)
    const reviewed = generalStamp(at("2026-12-03T00:00:00Z"));
    expect(reviewed).toBe("terms-of-service@2026-12-03|payment-terms@2026-12-03|community-rules@2026-12-03");
    // (The Terms have a draft of 4 December 2026: plans/80-report-picture-six-months.md.)
    expect(generalStamp(at("2026-12-04T00:00:00Z"))).toBe("terms-of-service@2026-12-04|payment-terms@2026-12-03|community-rules@2026-12-03");
    // (And one of 6 December 2026: plans/81-do-not-delete-yet.md, part 4.)
    // (The Payment Terms have a draft of the same day: plans/85-call-now-pay-after.md, part 4.)
    expect(generalStamp(at("2026-12-06T00:00:00Z"))).toBe("terms-of-service@2026-12-06|payment-terms@2026-12-06|community-rules@2026-12-03");
    // (And one of 7 December 2026: plans/82-id-check-before-the-first-call.md.)
    expect(generalStamp(at("2026-12-07T00:00:00Z"))).toBe("terms-of-service@2026-12-07|payment-terms@2026-12-06|community-rules@2026-12-03");
    // (And one of 8 December 2026: plans/85, part 4, the short version's sentence about the card.)
    expect(generalStamp(at("2026-12-08T00:00:00Z"))).toBe("terms-of-service@2026-12-08|payment-terms@2026-12-06|community-rules@2026-12-03");
    // (And the Payment Terms have one of 11 December 2026: plans/117-tip-fee-out-of-the-tip.md, a tip's fee comes out of the tip.)
    expect(generalStamp(at("2026-12-10T23:59:59Z"))).toBe("terms-of-service@2026-12-08|payment-terms@2026-12-06|community-rules@2026-12-03");
    expect(generalStamp(at("2026-12-11T00:00:00Z"))).toBe("terms-of-service@2026-12-08|payment-terms@2026-12-11|community-rules@2026-12-03");
    // (And the Terms have one of 14 December 2026: section 22.7, where a host's "business or private person" is shown.)
    expect(generalStamp(at("2026-12-14T00:00:00Z"))).toBe("terms-of-service@2026-12-14|payment-terms@2026-12-11|community-rules@2026-12-03");
    // (And one of 15 December 2026: plans/120, sections 4.5 and 5.5. The Payment Terms have one that day too, so that
    // people are asked once for both: plans/121-saved-cards.md, a card typed for a call stays in the account.)
    expect(generalStamp(at("2026-12-14T23:59:59Z"))).toBe("terms-of-service@2026-12-14|payment-terms@2026-12-11|community-rules@2026-12-03");
    expect(generalStamp(at("2026-12-15T00:00:00Z"))).toBe("terms-of-service@2026-12-15|payment-terms@2026-12-15|community-rules@2026-12-03");
    // (And the Terms have one of 17 December 2026: plans/132, section 14, a host sees the accounts a customer connected.)
    expect(generalStamp(at("2026-12-16T23:59:59Z"))).toBe("terms-of-service@2026-12-15|payment-terms@2026-12-15|community-rules@2026-12-03");
    // (And the Payment Terms have one that day too: plans/143, section 6.1a, what a customer's block costs.)
    expect(generalStamp(at("2026-12-18T23:59:59Z"))).toBe("terms-of-service@2026-12-17|payment-terms@2026-12-17|community-rules@2026-12-03");
    // (And the Payment Terms have one of 19 December 2026: plans/151, part 5, a call now's card is saved and has no tick box.)
    expect(generalStamp(at("2026-12-19T00:00:00Z"))).toBe("terms-of-service@2026-12-17|payment-terms@2026-12-19|community-rules@2026-12-03");
    // (And one of 20 December 2026: plans/152, part 3, a known card's first part of a call now is 75 minutes.)
    expect(generalStamp(at("2026-12-20T00:00:00Z"))).toBe("terms-of-service@2026-12-17|payment-terms@2026-12-20|community-rules@2026-12-03");
    // (And all three have one of 23 December 2026: the second legal review, docs/legal/lawyer-review-2026-12-23/.)
    const latest = generalStamp(at("2026-12-23T00:00:00Z"));
    expect(latest).toBe("terms-of-service@2026-12-23|payment-terms@2026-12-23|community-rules@2026-12-23");
    // (And the Payment Terms one of 25 December 2026: plans/179, part 1, section 8.6.)
    const newest = generalStamp(at("2026-12-25T00:00:00Z"));
    expect(newest).toBe("terms-of-service@2026-12-23|payment-terms@2026-12-25|community-rules@2026-12-23");
    // (And the Terms of Service one of 26 December 2026: plans/179, part 3, section 9.3a.)
    expect(generalStamp(at("2026-12-27T23:59:59Z"))).toBe("terms-of-service@2026-12-26|payment-terms@2026-12-25|community-rules@2026-12-23");
    // (And the Payment Terms one of 28 December 2026: plans/182, part 14, a price in the host's own currency.)
    expect(generalStamp(at("2026-12-28T00:00:00Z"))).toBe("terms-of-service@2026-12-26|payment-terms@2026-12-28|community-rules@2026-12-23");
    // (And the Payment Terms one of 30 December 2026: plans/189, every host country's own currency.)
    const last = generalStamp(at("2026-12-30T00:00:00Z"));
    expect(last).toBe("terms-of-service@2026-12-26|payment-terms@2026-12-30|community-rules@2026-12-23");
    // (And all three of 31 December 2026: the points of sections 119 to 149 of the lawyer file.)
    const stampNow = generalStamp(at("2026-12-31T00:00:00Z"));
    expect(stampNow).toBe("terms-of-service@2026-12-31|payment-terms@2026-12-31|community-rules@2026-12-31");
    withExtra(extra({}), () => {
      expect(generalStamp(at("2027-04-14T12:00:00Z"))).toBe(stampNow);
      expect(generalStamp(at("2027-04-15T12:00:00Z"))).toBe("terms-of-service@2027-03-01|payment-terms@2026-12-31|community-rules@2026-12-31");
    });
    // A new Host Agreement sends nobody back to the welcome step.
    DOCUMENTS["host-agreement"].versions.push(extra({}));
    try {
      expect(generalStamp(at("2027-05-01T00:00:00Z"))).toBe(stampNow);
    } finally {
      DOCUMENTS["host-agreement"].versions.pop();
    }
  });

  it("the newest Payment Terms say that a customer's block cancels his calls as his own cancellations (plans/143)", () => {
    const flat = (version: string) => textOf("payment-terms", version)!.replace(/\s+/g, " ");
    const terms = flat(DOCUMENTS["payment-terms"].versions.at(-1)!.version);
    expect(terms).toContain("6.1a **Blocking a host cancels your calls with that host.**");
    expect(terms).toContain("is cancelled as if you had cancelled it yourself at that moment, so 6.1 applies to it: in time you pay nothing, **later than that you pay the full booked price**");
    expect(terms).toContain("It is different when you report the host, or when the host blocks you: then you pay nothing for the calls you had booked by then (6.3).");
    expect(terms).toContain("because you reported the host or the host blocked you, or for safety), you pay nothing.");
    // The draft before keeps its words: a shown version is never edited.
    expect(flat("2026-12-15")).not.toContain("6.1a");
    expect(flat("2026-12-15")).toContain("(for example because an account was paused or closed, or for safety), you pay nothing.");
  });

  it("the newest Payment Terms and Privacy Policy say that a card typed for a call stays in the account (plans/121)", () => {
    const flat = (name: "payment-terms" | "privacy-policy", version: string) => textOf(name, version)!.replace(/\s+/g, " ");
    const terms = flat("payment-terms", DOCUMENTS["payment-terms"].versions.at(-1)!.version);
    expect(terms).toContain("A card you type with a request for a paid call is saved in your account for your later calls.");
    expect(terms).toContain("pressing the button that sends it is your agreement");
    expect(terms).toContain('2.2a **Your cards.** The page "My cards" in your account lists the cards saved there');
    expect(terms).toContain("An account keeps up to 5 cards.");
    // A card put in after a card failed is still a card of that one call. A card typed for a call now is saved
    // like any other, and there is no box to tick (plans/151, part 5); the draft before keeps its words.
    expect(terms).toContain("that card is kept for that call only");
    expect(terms).toContain("A card you type with a request for one is saved in your account like any other (section 2.2a), or you ask with a card saved there before.");
    expect(terms).toContain('The words under "Card terms" say this for your own call, with the host\'s price.');
    expect(terms).not.toContain("The card you type with a request for one is kept for that call only");
    expect(flat("payment-terms", "2026-12-17")).toContain("The card you type with a request for one is kept for that call only");
    expect(flat("payment-terms", "2026-12-17")).toContain("The words beside the box you tick say this for your own call");
    expect(terms).not.toContain("The card is removed from Stripe once the call is over and settled. A card saved for a call is not used for anything else.");
    const privacy = flat("privacy-policy", "2026-12-14");
    expect(privacy).toContain("**Cards saved in your account:**");
    expect(privacy).toContain("Never the card number.");
    expect(privacy).toContain("| A card saved in your account | At Stripe: until you remove it, it expires or you close your account");
    // The drafts before them keep their words: a shown version is never edited.
    expect(flat("payment-terms", "2026-12-11")).toContain("The card is removed from Stripe once the call is over and settled.");
    expect(flat("privacy-policy", "2026-12-12")).not.toContain("Cards saved in your account");
  });

  it("the newest Privacy Policy says what is kept for someone who asks to be told when a host has a time open (plans/149)", () => {
    expect(DOCUMENTS["privacy-policy"].versions.at(-9)!.version).toBe("2026-12-19");
    const flat = (version: string) => textOf("privacy-policy", version)!.replace(/\s+/g, " ");
    const privacy = flat("2026-12-19");
    expect(privacy).toContain('If you press "Notify me when a time opens" on a host\'s page, we keep which host it is, the hours of the week you marked,');
    expect(privacy).toContain("**A host sees how many people asked to be told when a time opens,** for each hour of the week, as numbers only: never a name, a photo, or when someone asked.");
    expect(privacy).toContain("| The hours you marked to be told when a host has a time open | Until you stop it, until you book a call with that host, or until your account or the host's is closed |");
    expect(privacy).toContain("you can withdraw it at any time, also from the link in each such email");
    // The draft before keeps its words: a shown version is never edited.
    expect(flat("2026-12-17")).not.toContain("Notify me when a time opens");
  });

  it("the newest Privacy Policy names \"Unfollow\" on the host's page as the way out of the follow a call brings: the page after a call has no \"Don't follow\" (plans/157)", () => {
    expect(DOCUMENTS["privacy-policy"].versions.at(-8)!.version).toBe("2026-12-21");
    const privacy = textOf("privacy-policy", "2026-12-21")!.replace(/\s+/g, " ");
    expect(privacy).toContain("A call with a host that took place also makes you follow that host. You can unfollow at any time on the host's page, and a host you unfollowed is not followed again for you.");
    expect(privacy).not.toContain("Don't follow");
  });

  it("the newest Privacy Policy names the one advertising email to a quiet host in the United States, and the link that stops it (plans/170)", () => {
    expect(DOCUMENTS["privacy-policy"].versions.at(-5)!.version).toBe("2026-12-24");
    const flat = (version: string) => textOf("privacy-policy", version)!.replace(/\s+/g, " ");
    const privacy = flat("2026-12-24");
    expect(privacy).toContain("| Email a host in the United States who has not used their account for 45 days, once, about taking calls again (an advertising email) | Our legitimate interest in hosts using the Service. Each such email has a link that stops these emails for good |");
    expect(privacy).toContain("An advertising email from us has a link that stops such emails.");
    expect(flat("2026-12-23")).not.toContain("advertising email");
  });

  it("the Privacy Policy of 23 December says that a person can choose to show a connected channel's newest videos to the hosts they book (plans/166)", () => {
    expect(DOCUMENTS["privacy-policy"].versions.at(-6)!.version).toBe("2026-12-23");
    const flat = (version: string) => textOf("privacy-policy", version)!.replace(/\s+/g, " ");
    const privacy = flat("2026-12-23");
    expect(privacy).toContain('Beside a connected YouTube channel you can switch on "Show my newest videos to hosts I book".');
    expect(privacy).toContain("A host you have a booked call with, or have had a call with as their customer, is then shown the newest public videos of that channel, three at most");
    expect(privacy).toContain("We ask YouTube for the channel's public list when such a host looks. Our server holds that list in its memory for up to three hours, and a picture for up to one hour, so that it does not ask YouTube again each time; none of it is written to our database.");
    expect(privacy).toContain("It is off until you switch it on, and you can switch it off at any time.");
    expect(privacy).toContain("you can choose to show its newest public videos to the hosts you book (section 4.1); we keep that choice and when you made it.");
    expect(flat("2026-12-22")).not.toContain("Show my newest videos");
  });

  it("the newest Privacy Policy says that those videos are shown from the moment the channel is connected, until the one switch is off (plans/205)", () => {
    const privacy = textOf("privacy-policy", DOCUMENTS["privacy-policy"].versions.at(-1)!.version)!.replace(/\s+/g, " ");
    expect(privacy).toContain('Beside a connected YouTube channel there is one switch, "Show my YouTube videos". It is on from the moment you connect the channel.');
    expect(privacy).toContain("its newest public videos are shown to the hosts you book unless you switch that off (section 4.1); we keep whether it is on, and since when.");
    expect(privacy).toContain("| Show the newest public videos of your YouTube channel to the hosts you book, unless you switched this off (section 4.1) | Our legitimate interest, and the host's, in a host knowing who they are about to talk to.");
    expect(privacy).toContain("If you host, the same switch also shows your new videos as posts (section 2.1).");
    // What the switch no longer is: something that is off until it is switched on, and a consent given by switching it on.
    for (const gone of ["only if you switch this on", "Show my newest videos to hosts I book", "It is off until you switch it on", "Your consent, given by switching it on", "if you switch that on (section 4.1)"]) expect(privacy, gone).not.toContain(gone);
    expect(DOCUMENTS["privacy-policy"].versions.at(-1)!.summary).toContain('until you switch that off with "Show my YouTube videos"');
  });

  it("the newest agreements promise no email about a coming change: a notice on the document's page, and one screen on its day (the founder, 24 December 2026)", () => {
    const newest = (name: "terms-of-service" | "host-agreement" | "privacy-policy") => DOCUMENTS[name].versions.at(-1)!;
    const flat = (name: "terms-of-service" | "host-agreement" | "privacy-policy") => textOf(name, newest(name).version)!.replace(/\s+/g, " ");
    const terms = flat("terms-of-service");
    expect(terms).toContain("23.2 **We tell you first.** For a change that matters to your rights or duties, we show a notice on that document's page on the Service at least 30 days before it takes effect, unless the law or a security risk requires it sooner. We do not send an email about it.");
    expect(terms).toContain("If for any reason you were not asked, then using the Service after the day the new version took effect counts as accepting it. The 30 days count from the day the notice is first shown on that page, not from the day it is read.");
    // The 30 days to reject a changed arbitration section run from the day the person accepts the version that holds it: they cannot run out unseen.
    expect(terms).toContain("you may reject the change by writing to [LEGAL EMAIL] within 30 days after the day you accept the version that contains it; this section as you had accepted it before then keeps applying to you.");
    expect(terms).toContain("25.8 **Notices.** We send notices to the email address of your account, except the notice of a new version of these documents, which we show on the Service (section 23.2) and which counts as given when it is first shown there. A notice by email counts as given when we send it there,");
    expect(terms).toContain("15.1 **You agree to hear from us electronically.** We give you agreements, receipts, notices and other information by email or on the Service, and you agree");
    expect(terms).toContain("The notice says in a sentence or two what changes. That summary is a help: the new version itself, which the notice links, is what you accept.");
    const host = flat("host-agreement");
    expect(host).toContain("We show a notice on this agreement's page on the Service at least 30 days before a change takes effect (section 19.2).");
    expect(host).toContain("19.2 **Changes to this agreement.** We may change this agreement. We show a notice on this agreement's page on the Service at least 30 days before a change takes effect, unless the law or an urgent risk requires a shorter time. We do not send an email about it.");
    expect(host).toContain("hosting after the day the new version took effect counts as accepting it.");
    expect(flat("privacy-policy")).toContain("If a change matters to you, we tell you before it takes effect, by a notice on the Service.");
    for (const text of [terms, host, flat("privacy-policy")]) {
      expect(text).not.toMatch(/told of it by email|we email you, and show a notice|tell you by email at least 30 days before a change|email you about the coming version|by email or by a notice on the Service/);
    }
    // (The Host Agreement's summary of that change is the one of 23 December: a draft of 25 December follows it, plans/179.)
    // (And the Terms' and the Privacy Policy's are those of the second review: drafts of 26 December follow them, plans/179, part 3.)
    expect(versionsOf("terms-of-service").find((one) => one.version === "2026-12-23")!.summary).toMatch(/no longer (send an email|by email)/);
    expect(versionsOf("privacy-policy").find((one) => one.version === "2026-12-25")!.summary).toMatch(/no longer (send an email|by email)/);
    expect(versionsOf("host-agreement").find((one) => one.version === "2026-12-23")!.summary).toMatch(/no longer (send an email|by email)/);
    // Other emails stay promised: a closed account, a closed host page.
    expect(terms).toContain("we tell you by email at least 30 days before.");
  });

  it("the newest Privacy Policy says a host's graph and totals cover the last 30 days, where the drafts before it said 28, and keeps nothing longer (the founder, 24 December 2026)", () => {
    const newest = DOCUMENTS["privacy-policy"].versions.at(-4)!;
    // Corrected in the draft that was then the newest, which had never been online: no new version, so no email about one.
    expect(newest).toMatchObject({ version: "2026-12-25", effectiveFrom: "2026-12-25", draft: true });
    expect(newest.summary).toContain("now covers the last 30 days; it was 28");
    const flat = (version: string) => textOf("privacy-policy", version)!.replace(/\s+/g, " ");
    const privacy = flat("2026-12-25");
    expect(privacy).toContain("**A host sees, for each of the last 30 days, how many of that day's requests came from a post,** as a number: never which post, and never who.");
    expect(privacy).toContain("how many people followed them at the end of each of the last 30 days, and a list of the people they talked with in the last 30 days, each with what the host earned from that person");
    expect(privacy).not.toContain("28 days");
    // What is kept behind the graph is kept as long as before.
    expect(privacy).toContain("is deleted after 35 days.");
    expect(privacy).toContain("kept for their graph (section 2.2) | 35 days, and deleted when the host's account is closed |");
    // The drafts before it, never online either, are left as they were written.
    expect(flat("2026-12-24")).toContain("for each of the last 28 days");
  });

  it("the Privacy Policy of 22 December says what is counted about a host's posts, what the host sees, and that the note of a press lives 30 minutes (plans/161)", () => {
    expect(DOCUMENTS["privacy-policy"].versions.at(-7)!.version).toBe("2026-12-22");
    const flat = (version: string) => textOf("privacy-policy", version)!.replace(/\s+/g, " ");
    const privacy = flat("2026-12-22");
    expect(privacy).toContain("While you are signed in and a host's post is on your screen in your home feed, we add one to a number for that post.");
    expect(privacy).toContain("After 30 minutes the note counts for nothing, and our clean-up, which runs about once an hour, deletes it. We add to a post's numbers only in its first 7 days. The four numbers are kept while the post is, and hold no names and no days.");
    expect(privacy).toContain("**A host sees four numbers under each of their own posts:**");
    expect(privacy).toContain("A host with fewer than 5 followers is shown none of these numbers.");
    expect(privacy).toContain("may be able to tell that your request came from that post");
    expect(privacy).toContain("| The note of which post of a host you pressed last (section 2.2) | Deleted by our clean-up, which runs about once an hour, once the note is 30 minutes old.");
    expect(flat("2026-12-21")).not.toContain("How a host's posts do");
    // Part 5: the number per host and day, what the host can tell from it, a host's own price changes, and the 35 days.
    expect(privacy).toContain("Each time we add to a post's third number, we also add one to a number for that host and that day: how many of the day's requests came from a post. It holds no name and no post, and is deleted after 35 days. A call booked with membership time is not counted as a request here.");
    expect(privacy).toContain("to a fourth if you had never sent that host a request or booked a call with them before.");
    expect(privacy).toContain("**A host's price changes, for their graph.** When a host's price changes, we keep a note of when it changed, the old price and the new one for 35 days");
    expect(privacy).toContain("**A host sees, for each of the last 28 days, how many of that day's requests came from a post,** as a number: never which post, and never who. A host with fewer than 5 followers is not shown it.");
    expect(privacy).toContain("may be able to tell from it that your request came from a post, also after the post is gone");
    expect(privacy).toContain("| The number of requests from posts for each host and each day, and the note of a host's price changes kept for their graph (section 2.2) | 35 days, and deleted when the host's account is closed |");
  });

  it("the Privacy Policy of 17 December says that the hosts a person asks for a call, and the hosts they follow, see the accounts they connected (plans/132)", () => {
    expect(DOCUMENTS["privacy-policy"].versions.at(-10)!.version).toBe("2026-12-17");
    const flat = (version: string) => textOf("privacy-policy", version)!.replace(/\s+/g, " ");
    const privacy = flat("2026-12-17");
    expect(privacy).toContain("**A host you ask for a call sees** your name, your photo if you have one, the social accounts you connected,");
    expect(privacy).toContain("**A host you follow sees** that you follow them, your name, your photo if you have one, the social accounts you connected,");
    expect(privacy).toContain("its name is shown to the hosts you ask for a call and the hosts you follow, and to no other user (section 4.1).");
    expect(privacy).toContain("**The social accounts you connected, if you are not a host,** are shown, by name and with a link to the account, only to hosts you have asked for a call and to hosts you follow");
    expect(privacy).toContain("Never the network's number for the account.");
    expect(privacy).toContain("for each follower the name, the photo if there is one, the social accounts the follower connected, and the day the follow began.");
    // Nothing of the earlier promise is left in it, and the draft before keeps its words: a shown version is never edited.
    expect(privacy).not.toContain("not shown to other users");
    expect(flat("2026-12-16")).toContain("is used for your photo and is not shown to other users.");
  });

  it("the Privacy Policy of 16 December said that anyone can connect a social account, and that a customer's is shown to nobody (plans/129)", () => {
    const flat = (version: string) => textOf("privacy-policy", version)!.replace(/\s+/g, " ");
    const privacy = flat("2026-12-16");
    expect(privacy).toContain("**Social accounts you connect,** if you connect one by signing in at Instagram, TikTok or YouTube");
    expect(privacy).toContain("is used for your photo and is not shown to other users.");
    // What is kept is said as it is: the square is an upload's, and a reported photo keeps the list of accounts.
    expect(privacy).toContain("Of a picture you upload we");
    expect(privacy).toContain("a list of the accounts you had connected is kept with it.");
    expect(privacy).toContain("Anyone else can connect an account to use its profile picture as their photo: such an account is not shown to other users. Our staff can see it.");
    expect(privacy).toContain("If you later become a host, the accounts you connected are shown on your host page");
    expect(privacy).toContain("and its public picture when you use that as your photo, we use YouTube API Services");
    expect(privacy).toContain("| Meta, TikTok | Connecting an Instagram or TikTok account | That you signed in for Connect |");
    // The draft before keeps its words: a shown version is never edited.
    expect(flat("2026-12-14")).toContain("when a host confirms an account:**");
    expect(flat("2026-12-14")).not.toContain("Social accounts you connect");
  });

  // plans/179, part 1: the report "Someone else took my call" is decided by the Service, by the time the two were in
  // the call together. The drafts before said that a person at Connect decides.
  it("the newest Payment Terms and Host Agreement say that the Service decides the money of a call reported as taken by someone else, by 3 minutes together (plans/179)", () => {
    const flatOf = (name: "payment-terms" | "host-agreement", version: string) => textOf(name, version)!.replace(/\s+/g, " ");
    const terms = flatOf("payment-terms", "2026-12-25");
    const rule = terms.slice(terms.indexOf("8.6 **"), terms.indexOf("8.7 "));
    expect(rule).toContain("for 24 hours after the call's booked end");
    expect(rule).toContain("**The Service then decides the charge for that call by itself, from the record of the call. No person at Connect takes part:**");
    expect(rule).toContain("if the two of you were in the call together for **3 minutes or less**, you are not charged for that call: a hold is let go, money that had already been taken is given back in full, and a member's time comes back;");
    expect(rule).toContain("if you were together for longer, the call is charged as these terms would otherwise charge it, never more.");
    expect(rule).toContain("The time together is counted from the moment the call's room opens, a few minutes before the booked start, so time you spent together before the start counts too.");
    expect(rule).toContain("what waits is let go and not charged; money that had already been taken then stays taken.");
    expect(rule).toContain("write to [SUPPORT EMAIL] within 60 days of the call and a person will look at it (section 9.5).");
    expect(rule).not.toContain("a person at Connect decides what is charged");
    // (The Host Agreement has a newer draft since, plans/181, part 2: the rule is read in the newest, and in its own.)
    for (const version of ["2026-12-25", versionsOf("host-agreement").at(-1)!.version]) expect(flatOf("host-agreement", version)).toContain("The Service then decides by itself, from the record of the call, and no person at Connect takes part:");
    const host = flatOf("host-agreement", versionsOf("host-agreement").at(-1)!.version);
    expect(host).toContain("a customer has reported that someone else took that call, until the Service has decided what the call is charged (section 8.3);");
    expect(host).toContain("The Service then decides by itself, from the record of the call, and no person at Connect takes part: if you and the customer were in the call together for 3 minutes or less (the minutes before the booked start count too), the customer is not charged and you earn nothing from that call, also where it had already been charged; if you were together for longer, the call is paid as any other.");
    expect(host).not.toContain("a person at Connect decides, and if we cannot tell");
    // The drafts before keep their words: a shown version is never edited.
    expect(flatOf("payment-terms", "2026-12-23")).toContain("a person at Connect decides what is charged");
    expect(flatOf("host-agreement", "2026-12-23")).toContain("a person at Connect decides, and if we cannot tell");
    for (const name of ["payment-terms", "host-agreement"] as const) expect(versionsOf(name).find((one) => one.version === "2026-12-25")).toMatchObject({ version: "2026-12-25", effectiveFrom: "2026-12-25", addedOn: "2026-12-25", draft: true });
    // (The Payment Terms have a newer draft since, plans/182, part 14: it keeps section 8.6 word for word.)
    const newestTerms = flatOf("payment-terms", versionsOf("payment-terms").at(-1)!.version);
    expect(newestTerms.slice(newestTerms.indexOf("8.6 **"), newestTerms.indexOf("8.7 "))).toBe(rule);
  });

  it("the Host Agreement of 26 December says that it is accepted by pressing the form's button, and no longer by ticking a box, and the newest still does (plans/181, part 2)", () => {
    const flat = (version: string) => textOf("host-agreement", version)!.replace(/\s+/g, " ");
    const newest = versionsOf("host-agreement").find((one) => one.version === "2026-12-26")!;
    expect(newest).toMatchObject({ version: "2026-12-26", effectiveFrom: "2026-12-26", addedOn: "2026-12-26", draft: true });
    expect(newest.summary).toContain("Section 1.3");
    // (A newer draft follows it, plans/182, part 14: its section 1 is the same, word for word.)
    const latest = flat(versionsOf("host-agreement").at(-1)!.version);
    expect(latest.slice(latest.indexOf("## 1. "), latest.indexOf("## 2. "))).toBe(flat("2026-12-26").slice(flat("2026-12-26").indexOf("## 1. "), flat("2026-12-26").indexOf("## 2. ")));
    const now = flat("2026-12-26");
    expect(now).toContain("1.3 You accept this agreement when you apply to host: by pressing the button on the form, beside the line that names and links this agreement.");
    expect(now).toContain("Where our phone app shows a box for it, you accept by ticking that box.");
    expect(now).toContain("Pressing such a button is your agreement and your signature.");
    expect(now).not.toContain("by ticking its box when you apply to host");
    // The draft before keeps its words: a shown version is never edited. And nothing else was changed.
    const before = flat("2026-12-25");
    expect(before).toContain("1.3 You accept this agreement by ticking its box when you apply to host.");
    const cut = (text: string) => text.slice(0, text.indexOf("1.3 You accept")) + text.slice(text.indexOf("Section 19.2 says more."));
    expect(cut(now)).toBe(cut(before));
  });

  it("the newest Payment Terms and Host Agreement say that a tip's payment fee comes out of the tip (plans/117)", () => {
    const terms = textOf("payment-terms", DOCUMENTS["payment-terms"].versions.at(-1)!.version)!.replace(/\s+/g, " ");
    expect(DOCUMENTS["payment-terms"].versions.at(-1)!.version).toBe("2026-12-31");
    expect(terms).toContain("You pay the tip you choose, and nothing is added on top.");
    expect(terms).toContain("at 2.9% plus 30 cents the host receives US $4.55 of a US $5.00 tip");
    const host = textOf("host-agreement", DOCUMENTS["host-agreement"].versions.at(-1)!.version)!.replace(/\s+/g, " ");
    expect(host).toContain("A payment fee comes out of the tip, and you receive the rest.");
    expect(host).toContain("at 2.9% plus 30 cents you receive US $4.55 of a US $5.00 tip");
    for (const text of [terms, host]) expect(text).not.toMatch(/whole tip|whole of every tip|every tip in full|US \$5\.46/);
    // The drafts before them keep their words: a shown version is never edited.
    expect(textOf("payment-terms", "2026-12-06")).toContain("whole tip");
    expect(textOf("host-agreement", "2026-12-14")).toContain("You keep every tip in full.");
  });

  it("the newest Payment Terms and Host Agreement say what a known card is, and what it can cost a host (plans/152, part 3)", () => {
    const terms = textOf("payment-terms", "2026-12-20")!.replace(/\s+/g, " ");
    expect(terms).toContain("the first 15 minutes (the first 75 minutes with a known card, section 4a.5), then each further hour");
    expect(terms).toContain("**A known card.** With a known card the first part is 75 minutes in place of 15");
    expect(terms).toContain("no payment on Connect of you, or of anyone else who has paid for a call now with the card, has ever been disputed with a bank.");
    const host = textOf("host-agreement", "2026-12-20")!.replace(/\s+/g, " ");
    expect(host).toContain("**With a known card the first check comes later.**");
    expect(host).toContain("the unpaid part is up to those 75 minutes: the time you and the customer were both connected in them. So the most of a call that one failed check can leave unpaid is an hour and a quarter.");
    expect(host).toContain("to about an hour and a quarter of talk");
    // The drafts before them keep their words: a shown version is never edited.
    expect(textOf("payment-terms", "2026-12-19")).not.toContain("A known card");
    expect(textOf("host-agreement", "2026-12-17")!.replace(/\s+/g, " ")).toContain("to about an hour of talk");
  });

  it("the newest Host Agreement says when a host who is away is stopped, and that her booked calls stay (plans/155)", () => {
    const host = textOf("host-agreement", "2026-12-21")!.replace(/\s+/g, " ");
    expect(host).toContain("17.2b **When you are away.** The Service also stops your hosting by itself, without a person deciding, when you have not opened Connect for 14 days and, in that time, requests for a call from three different customers ended because you did not answer them in time.");
    expect(host).toContain("**Calls that are already booked stay booked,**");
    expect(host).toContain("**you can always start again yourself**");
    expect(host).toContain("stopped for missed calls (section 17.2a) or because you were away (section 17.2b).**");
    // The draft before keeps its words: a shown version is never edited.
    expect(textOf("host-agreement", "2026-12-20")).not.toContain("17.2b");
  });

  it("what is asked at sign-up and for hosting, each with the address of exactly that version", () => {
    const signUp = agreementsToAccept("sign_up", at("2026-12-01T00:00:00Z"));
    expect(signUp.map((a) => [a.name, a.version, a.href])).toEqual([
      ["terms-of-service", "2026-11-30", "/terms?version=2026-11-30"],
      ["payment-terms", "2026-11-20", "/payment-terms?version=2026-11-20"],
      ["community-rules", "2026-11-30", "/rules?version=2026-11-30"],
    ]);
    expect(agreementsToAccept("hosting", at("2026-12-01T00:00:00Z")).map((a) => a.name)).toEqual(["host-agreement"]);
    expect(versionHref("privacy-policy", "2026-11-20")).toBe("/privacy?version=2026-11-20");
  });
});

describe("what the list refuses", () => {
  const PLAIN = "# Payment Terms\n\nNo blanks.";
  /** The list's problems with one more version of the Payment Terms, and, if asked, with its first version turned into a published one. */
  const check = (version: DocumentVersion, text: string = PLAIN, firstPublished = false): string[] => {
    const versions = DOCUMENTS["payment-terms"].versions;
    const texts = TEXTS["payment-terms"];
    // These checks start from the first version alone: the later drafts are set aside and put back afterwards.
    const later = versions.splice(1);
    const laterTexts = later.map((v) => [v.version, texts[v.version]] as const);
    for (const v of later) delete texts[v.version];
    const original = { ...versions[0] };
    const originalText = texts[versions[0].version];
    if (firstPublished) {
      versions[0].draft = false;
      texts[versions[0].version] = PLAIN;
    }
    versions.push(version);
    const had = texts[version.version];
    texts[version.version] = text;
    try {
      return registryProblems();
    } finally {
      versions.pop();
      if (had === undefined) delete texts[version.version];
      else texts[version.version] = had;
      Object.assign(versions[0], original);
      texts[versions[0].version] = originalText;
      versions.push(...later);
      for (const [name, text] of laterTexts) texts[name] = text;
    }
  };
  const next: DocumentVersion = { version: "2027-03-01", effectiveFrom: "2027-04-15", addedOn: "2027-03-01", draft: false, summary: "A change." };

  it("a published version that still has a blank", () => {
    expect(check(next, "# Payment Terms\n\nRun by [COMPANY NAME].").join(" ")).toMatch(/published but still has blanks/);
    expect(check(next, " ").join(" ")).toMatch(/has no text/);
  });

  it("a published version that follows a published one with less than 30 days' notice, unless it says why", () => {
    expect(check({ ...next, effectiveFrom: "2027-03-20" }, PLAIN, true).join(" ")).toMatch(/less than 30 days/);
    expect(check({ ...next, effectiveFrom: "2027-03-31" }, PLAIN, true)).toEqual([]);
    expect(check({ ...next, effectiveFrom: "2027-03-05", urgent: "A court order of 3 March 2027." }, PLAIN, true)).toEqual([]);
  });

  it("two versions that take effect on the same day, and an urgency that does not say why", () => {
    expect(check({ ...next, effectiveFrom: "2026-11-20" }).join(" ")).toMatch(/takes effect on the same day as 2026-11-20/);
    expect(check({ ...next, effectiveFrom: "2027-03-05", urgent: "  " }, PLAIN, true).join(" ")).toMatch(/marked urgent without saying why.*less than 30 days/);
  });

  it("but not a first published version after a draft: nothing was in force before it", () => {
    expect(check({ ...next, effectiveFrom: "2027-03-02" })).toEqual([]);
  });

  it("a later version that does not say what changed, and a draft after a published version", () => {
    expect(check({ ...next, summary: " " }).join(" ")).toMatch(/does not say what changed/);
    expect(check({ ...next, draft: true }, PLAIN, true).join(" ")).toMatch(/draft after a published version/);
  });
});

// The review of 23 December 2026 (docs/legal/lawyer-review-2026-12-23/): seven documents got a new version in two rounds,
// first the answers to the lawyer points, then the clauses for the edge cases.
describe("the versions of the review of 23 December 2026", () => {
  const REVIEWED = [
    ["terms-of-service", "2026-12-23"],
    ["payment-terms", "2026-12-23"],
    ["community-rules", "2026-12-23"],
    ["host-agreement", "2026-12-23"],
    ["privacy-policy", "2026-12-25"],
    ["copyright-policy", "2026-12-23"],
    ["identity-check-notice", "2026-12-23"],
  ] as const;
  const read = (name: (typeof REVIEWED)[number][0], version: string) => textOf(name, version)!;

  it("seven documents have one, all drafts added that day; the Face Check Notice has none", () => {
    for (const [name, version] of REVIEWED) {
      expect(versionsOf(name).find((one) => one.version === version), name).toMatchObject({ addedOn: "2026-12-23", draft: true });
    }
    expect(versionsOf("face-check-notice").some((one) => one.addedOn === "2026-12-23")).toBe(false);
  });

  it("no clause number stands twice in any of them", () => {
    for (const [name, version] of REVIEWED) {
      const numbers = [...read(name, version).matchAll(/^(?:\*\*)?(\d+a?\.\d+[a-z]?) \*\*/gm)].map((found) => found[1]);
      expect(numbers.filter((one, i) => numbers.indexOf(one) !== i), name).toEqual([]);
    }
  });

  it("the clauses the documents lean on across each other are there under their numbers", () => {
    const terms = read("terms-of-service", "2026-12-23");
    for (const heading of [
      "1.4a **If you use the Service without an account.**",
      "17.8 **Who else is protected, and one limit for all.**",
      "18.4 **Loss you cause us yourself.**",
      "24.4 **If a user dies, or can no longer act for themselves.**",
      "25.16 **Mistakes, and which words count.**",
    ]) {
      expect(terms).toContain(heading);
    }
    // The name of the app is in 1.1 since the second round; 25.15 went with it.
    expect(terms).not.toMatch(/^25\.15 /m);
    const payments = read("payment-terms", "2026-12-23");
    expect(payments).toContain("4.4a **If money you owe cannot be taken.**");
    expect(payments).toContain("14.4 **Clocks, time zones and deadlines.**");
    const hosts = read("host-agreement", "2026-12-23");
    expect(hosts).toContain("5.4a **Where the money waits, and what a freeze does.**");
    expect(hosts).toContain("9.4a **One account between you and us.**");
  });

  it('none of them says "instant call": the name is "call now"', () => {
    for (const [name, version] of REVIEWED) {
      expect(read(name, version), name).not.toMatch(/instant call/i);
    }
  });
});

// plans/182-a-hosts-own-currency.md, part 14: the Payment Terms and the Host Agreement say what holds when a host's
// prices are in the currency of her own country. The founder's switch is closed, so every sentence must be true
// today and after he opens it, and nothing may promise the choice to anyone.
describe("the versions of 28 December 2026: a price in the host's own currency (plans/182, part 14)", () => {
  const BEFORE = { "payment-terms": "2026-12-25", "host-agreement": "2026-12-26" } as const;
  const flat = (name: keyof typeof BEFORE, version = "2026-12-28") => textOf(name, version)!.replace(/\s+/g, " ");
  const aud = (cents: number) => moneyText(cents, "aud");

  it("both are drafts added and in effect that day, and say what changed", () => {
    for (const name of ["payment-terms", "host-agreement"] as const) {
      const one = versionsOf(name).find((version) => version.version === "2026-12-28");
      expect(one, name).toMatchObject({ version: "2026-12-28", effectiveFrom: "2026-12-28", addedOn: "2026-12-28", draft: true });
      expect(one!.summary, name).toMatch(/the Australian dollar, for a host in Australia/);
    }
  });

  it("the Payment Terms say that the customer is charged in the currency shown, that the rough figure is an estimate, and what a membership does", () => {
    const terms = flat("payment-terms");
    expect(terms).toContain("1.3 Prices are in US dollars, and so is every hold, charge and refund, except where section 1.3a applies.");
    expect(terms).toContain("**A refund gives back the amount in the currency of the charge:");
    expect(terms).toContain("1.3a **A price in the host's own currency.** We may let a host set their prices in the currency of the host's own country in place of US dollars.");
    expect(terms).toContain("**You are charged in the currency you were shown when you agreed.** The hold, the charge and every refund of that payment are in that currency, also if the host's prices are in another currency by then, and we do not turn the amount into another currency.");
    expect(terms).toContain("**A rough figure in another currency is an estimate only.**");
    expect(terms).toContain("It is not the price, it is not what you are charged, and it promises nothing about the rate or the charges of your card company.");
    expect(terms).toContain("10.13 **If the host's prices are later in another currency.** Your monthly amount is charged in the currency you were shown when you joined.");
    expect(terms).toContain("you keep the month you have paid for and can book calls that its time covers in full (its time is not put together with a card payment in another currency), and you are not charged for a next month.");
    expect(terms).toContain('What sections 10.8, 10.11, 10.11a and 10.12 say about a price that only goes down, and about resuming "at the price you had", does not apply between two currencies');
    expect(terms).toContain("Section 10.13 says what applies if the host's prices are later in another currency.");
    expect(terms).toContain("does not count, nor does a call that was charged in another currency than this one;");
    // The draft before keeps its words: a shown version is never edited.
    const before = flat("payment-terms", BEFORE["payment-terms"]);
    expect(before).toContain("1.3 Prices are in US dollars, and so is every hold, charge and refund. If your card is in another currency");
    expect(before).not.toMatch(/1\.3a|10\.13/);
  });

  it("the Host Agreement says the same for a host, in one new section 21.8b that the others point to", () => {
    const host = flat("host-agreement");
    expect(host).toContain("21.8b **Where your prices are in your own currency.** We may let you set your prices in the currency of your own country in place of US dollars.");
    expect(host).toContain("Prices are in US dollars, except where section 21.8b applies.");
    expect(host).toContain("Neither we nor Stripe exchange it on the way into your Stripe account");
    expect(host).toContain("are counted in the currency of the payment they belong to, to the cent and with no exchange rate.");
    expect(host).toContain("10.8 **If your prices are later in another currency.** A member pays each month in the currency they were shown when they joined.");
    expect(host).toContain('about resuming "at the price they had", does not apply between two currencies');
    expect(host).toContain("you set a new price in US dollars with the change; without one the change is not made.");
    expect(host).toContain("keep their currency and their price: they are charged in it and paid into the Stripe account of the country you left");
    for (const pointer of [
      "Where your prices are in your own country's currency, section 21.8b gives your fee and your payout fee.",
      "and section 21.8b what applies to a payment in a host's own currency.",
      "(for a payment in your own currency nothing is exchanged: section 21.8b)",
      "Section 21.8b gives the fee for a price in your own currency.",
      "Section 21.8b gives the fee of a tip in your own currency.",
      "Section 21.8b gives the payout fee for earnings in your own currency.",
      "For a payment in your own currency, section 21.8b applies in place of this section.",
      "Section 21.8b says what else a change of country does where your prices are in your own currency.",
      "(section 10.8 says what applies if your prices are later in another currency)",
    ]) expect(host).toContain(pointer);
    // What a host of section 21 with a price in US dollars reads is what it was: the six countries' rates, word for word.
    const rates = (text: string) => text.slice(text.indexOf("- **Australia:** 3.65% and 20 cents"), text.indexOf("21.4 **Tips and projects.**"));
    expect(rates(host)).toBe(rates(flat("host-agreement", BEFORE["host-agreement"])));
    expect(flat("host-agreement", BEFORE["host-agreement"])).not.toMatch(/21\.8b|10\.8 \*\*/);
  });

  it("neither promises the choice to anyone: it is only where we have switched it on", () => {
    expect(flat("payment-terms")).toContain("Today that currency can only be the Australian dollar, for a host in Australia, and only where we have switched this on for that host; we are not obliged to offer it.");
    expect(flat("host-agreement")).toContain("Today that currency can only be the Australian dollar, for a host in Australia, and only where we have switched this on for you; we are not obliged to offer it.");
    expect(ownCurrencyOf("AU")).toBe("aud");
    // (That was the whole list then. Since plans/189 every country but Japan has its own: the drafts of 30 December.)
    expect(HOST_WAY_COUNTRIES.filter((country) => ownCurrencyOf(country) === null)).toEqual(["JP"]);
    // (Hungary is not among them at all: it is still paid Connect's way and in US dollars.)
    expect(HOST_WAY_COUNTRIES).not.toContain("HU");
  });

  it("every Australian-dollar figure in them is the code's own", () => {
    const [terms, host] = [flat("payment-terms"), flat("host-agreement")];
    const call = paymentTermsFor("AU", "aud");
    const tip = exactTipTermsFor("AU", "aud");
    // The fee of a call: 2% for hosting, and Stripe's 1.65% and 30 cents, 3.5% with any other card.
    expect([CONNECT_PART_BPS, call.feePercentBps - CONNECT_PART_BPS, call.feePercentBps, call.feePercentBps + call.feeForeignCardBps, call.feeFixedCents]).toEqual([200, 165, 365, 550, 30]);
    expect(host).toContain("The fee for hosting stays 2% of the amount charged.");
    expect(host).toContain("In Australian dollars it is 1.65% and 30 Australian cents with an Australian card, and 3.5% and 30 Australian cents with any other card; a card whose country Stripe does not tell us counts as any other card. Together we keep 3.65% and 30 Australian cents, or 5.5% and 30 Australian cents:");
    expect(host).toContain(`of ${aud(8000)} paid with an Australian card you receive ${aud(8000 - hostWayFeeCents({ ...call, cardCountry: "AU", currency: "aud" }, 8000))}.`);
    expect(host).toContain("of A$80.00 paid with an Australian card you receive A$76.78.");
    // A card whose country is not known counts as any other card.
    expect(hostWayFeeCents({ ...call, cardCountry: null, currency: "aud" }, 8000)).toBe(hostWayFeeCents({ ...call, cardCountry: "US", currency: "aud" }, 8000));
    // A tip: Stripe's price for the card, and nothing for hosting.
    expect([tip.feePercentBps, tip.feePercentBps + tip.feeForeignCardBps, tip.feeFixedCents]).toEqual([165, 350, 30]);
    const tipLeft = (cardCountry: string) => 1000 - hostWayFeeCents({ ...tip, cardCountry, currency: "aud" }, 1000);
    expect(host).toContain(`of a ${aud(1000)} tip you receive ${aud(tipLeft("AU"))} with an Australian card and ${aud(tipLeft("US"))} with any other.`);
    expect(host).toContain("of a A$10.00 tip you receive A$9.53 with an Australian card and A$9.35 with any other.");
    expect(terms).toContain("(in Australian dollars 1.65% plus 30 Australian cents with an Australian card, and 3.5% plus 30 Australian cents with any other card or a card whose country Stripe does not tell us)");
    // Collecting: 0.25%, rounded up, and 25 cents; nothing while no more than the charge is ready.
    const limits = priceLimitsOf("aud");
    expect([limits.payoutFeeBps, limits.payoutFeeCents, collectionChargeOf(7530, "aud")]).toEqual([25, 25, 44]);
    expect(host).toContain("in Australian dollars 0.25% of what you collect, rounded up to a whole cent, plus 25 Australian cents (collecting A$75.30 costs 44 Australian cents).");
    expect(host).toContain("Nothing is collected or sent while what is ready is not more than the payout fee; in a closed account such an amount is sent whole.");
    // The fixed amounts: the same numbers as in US dollars.
    const dollars = priceLimitsOf("usd");
    expect([limits.minChargeCents, limits.highestTopPricePer15Cents]).toEqual([dollars.minChargeCents, dollars.highestTopPricePer15Cents]);
    expect(host).toContain(`the same number applies in your currency: in Australian dollars ${aud(limits.highestTopPricePer15Cents)}, ${aud(CONTRIBUTION.lineCents).replace(/\.00$/, "")} and ${aud(limits.minChargeCents)}.`);
    expect(terms).toContain(`in Australian dollars the smallest charge (section 4.3) is ${aud(limits.minChargeCents)}, and a tip (section 11.5) is from ${aud(TIP.minCents).replace(/\.00$/, "")} to ${aud(TIP.maxCents).replace(/\.00$/, "")} and is confirmed once more from ${aud(TIP.sureFromCents).replace(/\.00$/, "")}.`);
    expect(host).toContain("If one person has given you more than US $1,000 in 30 days, or more than the same number in another currency, or money in two currencies, that person's money is ready 30 days after it was taken.");
  });

  it("a tip in US dollars: 2.9% plus 30 cents, and no more than 1.5% of the tip on top with a card from outside the United States", () => {
    // True while the founder's switch for the card's own fee is closed (one rate for every card) and once it is open.
    expect(TIP_FEE_TERMS).toEqual({ percentBps: 290, fixedCents: 30, foreignCardBps: 0 });
    const byCard = exactTipTermsFor("US");
    expect([byCard.feePercentBps, byCard.feeFixedCents, byCard.feeForeignCardBps]).toEqual([290, 30, 150]);
    expect(flat("payment-terms")).toContain("For most hosts the fee is 2.9% plus 30 cents, and no more than 1.5% of the tip on top of that when your card was issued outside the United States.");
    expect(flat("host-agreement")).toContain("The fee is today 2.9% plus 30 cents, and no more than 1.5% of the tip on top of that when the customer's card was issued outside the United States (for a host of section 21, the fee of section 21.4):");
    // A host of section 21: no more than Stripe's price there for a card from another country, by either rule.
    for (const country of HOST_WAY_COUNTRIES) {
      const one = hostWayTipTerms(country)!;
      const card = exactTipTermsFor(country);
      expect(card.feePercentBps + Math.max(card.feeForeignCardBps, card.feeNearCardBps ?? 0), country).toBeLessThanOrEqual(one.percentBps);
      expect(card.feeFixedCents, country).toBe(one.fixedCents);
    }
    expect(flat("payment-terms")).toContain("the fee is no more than Stripe's price in the host's country for a card from another country.");
    expect(flat("host-agreement")).toContain("For you that fee is no more than Stripe's price in your country for a card from another country, as listed in section 21.3, in place of the 2.9% plus 30 cents.");
  });

  it("section 7.1: a host collects whenever more than 25 cents is ready, with no 24 hours between two collections (the founder, 28 December 2026)", () => {
    expect(flat("host-agreement")).toContain("You can collect whenever more than 25 cents is ready. Each collection carries the payout fee (section 6.4).");
    expect(flat("host-agreement")).not.toContain("once in any 24 hours");
    expect(flat("host-agreement", BEFORE["host-agreement"])).toContain("You can collect once in any 24 hours, when more than 25 cents is ready.");
    expect(versionsOf("host-agreement").find((one) => one.version === "2026-12-28")!.summary).toContain("Section 7.1: you can collect whenever more than 25 cents is ready");
  });

  it("nothing else changed: each differs from the version before in the lines of this change only", () => {
    const changed = (name: keyof typeof BEFORE) => {
      const [old, now] = [textOf(name, BEFORE[name])!.split("\n"), textOf(name, "2026-12-28")!.split("\n")];
      return [old.filter((line) => !now.includes(line)).length, now.filter((line) => !old.includes(line)).length];
    };
    expect(changed("payment-terms")).toEqual([11, 49]);
    // (More lines each way than the change of plan 182, all corrected in place the same day: two for section 7.1; seven
    // where "collection charge" became "payout fee"; and one in section 21.9, which now names section 21.8b beside
    // section 6.4 for the payout fee after a change of country.)
    expect(changed("host-agreement")).toEqual([25, 107]);
    expect(flat("host-agreement")).toContain("and the payout fee of section 6.4, or of section 21.8b for earnings in your own currency, is taken for each collection.");
    // No clause number stands twice.
    for (const name of ["payment-terms", "host-agreement"] as const) {
      const numbers = [...textOf(name, "2026-12-28")!.matchAll(/^(?:\*\*)?(\d+a?\.\d+[a-z]?) \*\*/gm)].map((found) => found[1]);
      expect(numbers.filter((one, i) => numbers.indexOf(one) !== i), name).toEqual([]);
    }
  });
});

// The founder, 28 December 2026: "do native currency only", "No switch at all". A host is never asked which currency
// her prices are in and cannot change it (plans/182-a-hosts-own-currency.md, "No choice of a currency"). The draft
// of 28 December said "You have the choice only while…" and was online, so the new words are a new version.
describe("the Host Agreement of 29 December 2026: a host does not choose the currency of her prices", () => {
  const flat = (version: string) => textOf("host-agreement", version)!.replace(/\s+/g, " ");

  it("is a draft added and in effect that day, and says what changed", () => {
    const one = versionsOf("host-agreement").find((version) => version.version === "2026-12-29")!;
    expect(one).toMatchObject({ version: "2026-12-29", effectiveFrom: "2026-12-29", addedOn: "2026-12-29", draft: true });
    expect(one.summary).toContain("Section 21.8b: you do not choose the currency of your prices.");
    // The Payment Terms needed no new words that day: they never promised a host a choice.
    expect(versionsOf("payment-terms").some((version) => version.version === "2026-12-29")).toBe(false);
  });

  it("section 21.8b: her country's currency where it was open when she made her profile, US dollars otherwise, and no way to change it", () => {
    const now = flat("2026-12-29");
    expect(now).toContain("21.8b **Where your prices are in your own currency.** Your prices are in US dollars, unless they are in the currency of your own country.");
    expect(now).toContain("They are in the currency of your own country where we had opened that currency for your country when you made your host profile.");
    expect(now).toContain("Today that currency can only be the Australian dollar, for a host in Australia; we are not obliged to open it, and we may close it again for hosts who start later.");
    expect(now).toContain("You do not choose the currency of your prices, and you cannot change it: it stays as it is, unless you change your country (below).");
    expect(now).toContain("Everything you sell is in that one currency: a call booked for a later time, a call now, time added during a call, your member price, and a tip.");
    // Nothing promises a choice any more.
    for (const gone of ["We may let you set your prices", "You have the choice", "you cannot choose while", "that one choice", "switched this on for you"]) expect(now, gone).not.toContain(gone);
    // The draft before keeps its words: a shown version is never edited.
    expect(flat("2026-12-28")).toContain("You have the choice only while nothing that carries an amount stands with you on Connect");
  });

  it("nothing else changed: only the lines of that paragraph differ from the version before, and no clause number stands twice", () => {
    const [old, now] = [textOf("host-agreement", "2026-12-28")!.split("\n"), textOf("host-agreement", "2026-12-29")!.split("\n")];
    const [gone, added] = [old.filter((line) => !now.includes(line)), now.filter((line) => !old.includes(line))];
    expect([gone.length, added.length]).toEqual([12, 11]);
    expect(old.indexOf(gone[0])).toBe(now.indexOf(added[0]));
    expect(gone[0]).toMatch(/^21\.8b \*\*Where your prices are in your own currency\.\*\*/);
    expect(now.slice(now.indexOf(added[0]) + added.length)).toEqual(old.slice(old.indexOf(gone[0]) + gone.length));
    const numbers = [...textOf("host-agreement", "2026-12-29")!.matchAll(/^(?:\*\*)?(\d+a?\.\d+[a-z]?) \*\*/gm)].map((found) => found[1]);
    expect(numbers.filter((one, i) => numbers.indexOf(one) !== i)).toEqual([]);
  });
});

// plans/189-every-host-countrys-own-currency.md (the founder, 28 December 2026: "build it for all the countries"):
// every host outside the United States is paid in her own name and in her own country's currency. The drafts
// before named six countries and the Australian dollar only, and were online, so the new words are new versions.
describe("the versions of 30 December 2026: every host country's own currency (plans/189)", () => {
  const flat = (name: "payment-terms" | "host-agreement", version = "2026-12-30") => textOf(name, version)!.replace(/\s+/g, " ");
  const OWN = HOST_WAY_COUNTRIES.filter((country) => ownCurrencyOf(country) !== null);

  it("both are drafts added and in effect that day, and say what changed", () => {
    for (const name of ["payment-terms", "host-agreement"] as const) {
      expect(versionsOf(name).find((one) => one.version === "2026-12-30"), name).toMatchObject({ version: "2026-12-30", effectiveFrom: "2026-12-30", addedOn: "2026-12-30", draft: true });
    }
    expect(versionsOf("host-agreement").find((one) => one.version === "2026-12-30")!.summary).toContain("Section 21 is now for every host outside the United States and Hungary, not for six countries only");
    expect(versionsOf("payment-terms").find((one) => one.version === "2026-12-30")!.summary).toContain("except the Japanese yen and the Hungarian forint");
  });

  it("section 21 is for every host outside the United States, and no passage names the six countries any more", () => {
    const now = flat("host-agreement");
    expect(now).toContain("## 21. Hosts outside the United States");
    expect(now).toContain("This section applies to you while the country on your profile is any country other than the United States and Hungary.");
    expect(now).toContain("- **If you are based outside the United States and Hungary,** the customer's card is charged in your own name,");
    expect(now).toContain("Today we have opened it for every country of this section except Japan (a host in Hungary, for whom this section is not, has prices in US dollars too); we are not obliged to keep it open, and we may close it again for hosts who start later.");
    for (const gone of ["six countries", "Australia, Gibraltar, Hong Kong, Japan, New Zealand or Singapore", "can only be the Australian dollar", "also into Australia"]) expect(now, gone).not.toContain(gone);
    const terms = flat("payment-terms");
    expect(terms).toContain("1.1a **What your card statement shows.** For a host in the United States or Hungary the payment is made in Connect's name,");
    expect(terms).toContain("For a host in any other country the payment is made in the host's own name,");
    expect(terms).toContain("Today that can be the currency of every country where a host can be based, except the Japanese yen and the Hungarian forint, and only where we have switched this on for that host; we are not obliged to offer it.");
    for (const gone of ["For most hosts", "can only be the Australian dollar", "today Australia, Gibraltar"]) expect(terms, gone).not.toContain(gone);
    // The drafts before keep their words: a shown version is never edited.
    expect(flat("host-agreement", "2026-12-29")).toContain("## 21. Hosts in Australia, Gibraltar, Hong Kong, Japan, New Zealand and Singapore");
    expect(flat("payment-terms", "2026-12-28")).toContain("For most hosts the payment is made in Connect's name,");
  });

  it("every figure the Host Agreement names for a country's own currency is the code's own", () => {
    const now = flat("host-agreement");
    const percent = (bps: number) => `${bps / 100}%`;
    // A payment in euros with a card from the Area, and in Australian dollars with an Australian card: what she receives.
    const onHomeCard = (country: string) => feeTermsOnCard({ ...paymentTermsFor(country, ownCurrencyOf(country)!), cardCountry: country, currency: ownCurrencyOf(country)! });
    expect(8000 - splitCharge(8000, onHomeCard("BE").terms, onHomeCard("BE").foreignCard).feeCents).toBe(7695);
    expect(8000 - splitCharge(8000, onHomeCard("AU").terms, onHomeCard("AU").foreignCard).feeCents).toBe(7678);
    expect(now).toContain("of A$80.00 you receive A$76.78, and of 80.00 euros you receive 76.95 euros.");
    // Each country's rate for a card from home and from elsewhere stands in the list of section 21.8b, less our own 2%.
    const list = now.slice(now.indexOf("21.8b **Where your prices are in your own currency.**"), now.indexOf("**Tips.** A tip is in the currency of the call it is for."));
    for (const country of OWN) {
      const terms = paymentTermsFor(country, ownCurrencyOf(country)!);
      expect(list, country).toContain(`${percent(terms.feePercentBps - 200)} `);
      expect(list, country).toContain(`${percent(terms.feePercentBps - 200 + terms.feeForeignCardBps)} `);
      if (terms.feeNearCardBps != null) expect(list, country).toContain(`${percent(terms.feePercentBps - 200 + terms.feeNearCardBps)} `);
    }
    // The payout fee's fixed amount, the smallest charge, and the round amounts of each currency.
    const fixed: Record<string, number> = { aud: 25, cad: 25, nzd: 25, sgd: 50, hkd: 500, eur: 10, gbp: 10, chf: 55, czk: 800, dkk: 500, nok: 500, sek: 500, pln: 135, ron: 150 };
    const smallest: Record<string, number> = { aud: 50, cad: 50, nzd: 50, sgd: 50, eur: 50, chf: 50, gbp: 30, hkd: 400, pln: 200, ron: 200, dkk: 250, nok: 300, sek: 300, czk: 1500 };
    const moneys = [...new Set(OWN.map((country) => ownCurrencyOf(country)!))].sort();
    expect(moneys).toEqual(Object.keys(fixed).sort());
    for (const money of moneys) {
      expect(priceLimitsOf(money).payoutFeeCents, money).toBe(fixed[money]);
      expect(priceLimitsOf(money).minChargeCents, money).toBe(smallest[money]);
    }
    expect(now).toContain("The fixed amount is A$0.25, CA$0.25, NZ$0.25, S$0.50, HK$5.00, 0.10 euros, 10 pence, 0.55 Swiss francs, 8 Czech koruna, 5 Danish, Norwegian or Swedish kronor, 1.35 zloty or 1.50 lei");
    expect(now).toContain("A$0.50, CA$0.50, NZ$0.50, S$0.50, 0.50 euros, 0.50 Swiss francs, 30 pence, HK$4.00, 2.00 zloty, 2.00 lei, 2.50 Danish kroner, 3.00 Norwegian or Swedish kronor and 15 Czech koruna.");
    // "5 times that number in zloty and lei; 10 times in kronor and Hong Kong dollars; 40,000 and 25,000 koruna."
    for (const money of ["aud", "cad", "nzd", "sgd", "eur", "gbp", "chf"] as const) expect([priceLimitsOf(money).highestTopPricePer15Cents, worthIn(100_000, money)], money).toEqual([250_000, 100_000]);
    for (const money of ["pln", "ron"] as const) expect([priceLimitsOf(money).highestTopPricePer15Cents, worthIn(100_000, money)], money).toEqual([1_250_000, 500_000]);
    for (const money of ["dkk", "nok", "sek", "hkd"] as const) expect([priceLimitsOf(money).highestTopPricePer15Cents, worthIn(100_000, money)], money).toEqual([2_500_000, 1_000_000]);
    expect([priceLimitsOf("czk").highestTopPricePer15Cents, worthIn(100_000, "czk")]).toEqual([4_000_000, 2_500_000]);
  });

  it("the Payment Terms give a tip's amounts for every currency as the code has them", () => {
    const terms = flat("payment-terms");
    expect(terms).toContain("A tip (section 11.5) is from 2 to 500, and is confirmed once more from 100, in Australian, Canadian, New Zealand and Singapore dollars, euros, pounds and Swiss francs.");
    expect(terms).toContain("5 times as large in zloty and lei, 10 times as large in Danish, Norwegian and Swedish kronor and in Hong Kong dollars, and 25 times as large in Czech koruna.");
    expect([worthIn(200, "eur"), worthIn(200, "pln"), worthIn(200, "sek"), worthIn(200, "hkd"), worthIn(200, "czk")]).toEqual([200, 1000, 2000, 2000, 5000]);
  });

  it("no clause number stands twice in either", () => {
    for (const name of ["payment-terms", "host-agreement"] as const) {
      const numbers = [...textOf(name, "2026-12-30")!.matchAll(/^(?:\*\*)?(\d+a?\.\d+[a-z]?) \*\*/gm)].map((found) => found[1]);
      expect(numbers.filter((one, i) => numbers.indexOf(one) !== i), name).toEqual([]);
    }
  });

  // The founder, 29 December 2026 ("take them off"): the small line "By continuing you agree to the Identity Check
  // Notice." leaves a host's buttons. She agrees to the notice with the Host Agreement, whose section 2.1b names it.
  it("the Host Agreement of 30 December names the Identity Check Notice, and the notice and the Privacy Policy no longer say it is linked beside every button", () => {
    const flat = (name: "host-agreement" | "identity-check-notice" | "privacy-policy", version: string) => textOf(name, version)!.replace(/\s+/g, " ");
    // The Host Agreement: the first version that names the notice is the one the rule in the code names.
    expect(HOST_AGREEMENT_NAMES_NOTICE_FROM).toBe("2026-12-30");
    const host = flat("host-agreement", HOST_AGREEMENT_NAMES_NOTICE_FROM);
    for (const part of [
      "2.1b **The identity check, and your agreement to it.**",
      "[Identity Check Notice](identity-check-notice.md)",
      "By accepting this agreement you confirm that you have read that notice, and you agree in writing to what its section 6 says",
      "every identity check on your account is your own",
      "under the notice as it stands when you accept this agreement, so no line about the notice stands beside the buttons that start one",
      "If the notice changes later, you are asked for its new version by itself",
      "Stripe asks you again on its own page, and you can say no there",
    ])
      expect(host, part).toContain(part);
    expect(flat("host-agreement", "2026-12-29")).not.toContain("identity-check-notice.md");
    expect(versionsOf("host-agreement").find((one) => one.version === "2026-12-30")!.summary).toContain("New section 2.1b");
    // The notice: a new draft, which says how a host agrees and how anyone else does.
    expect(versionsOf("identity-check-notice").find((one) => one.version === "2026-12-30")).toMatchObject({ version: "2026-12-30", effectiveFrom: "2026-12-30", draft: true });
    const notice = flat("identity-check-notice", "2026-12-30");
    for (const part of [
      "A host agrees to it by accepting the [Host Agreement](host-agreement.md), whose section 2.1b names it.",
      "If you host, you agree to this notice by accepting the Host Agreement (its section 2.1b), and that agreement covers each identity check you start as a host under the version of this notice in effect when you accept it.",
      "If this notice changes, you agree to the new version before your next check",
      "If you do not host, you agree by pressing a button that starts an identity check, beside which this notice is linked.",
      "You agree to a version of this notice once",
      "**The check must be your own.** You also promise:",
      ID_CHECK_TERMS.own,
    ])
      expect(notice, part).toContain(part);
    expect(notice).not.toContain("linked beside every button");
    expect(notice).not.toContain("By pressing the button you also promise");
    // What is consented to has not changed by a word, nor has anything from section 2 to section 5 or after section 6.
    const [before, now] = [textOf("identity-check-notice", "2026-12-26")!, textOf("identity-check-notice", "2026-12-30")!];
    expect(now.slice(now.indexOf("## 2. "), now.indexOf("## 6. "))).toBe(before.slice(before.indexOf("## 2. "), before.indexOf("## 6. ")));
    expect(now.slice(now.indexOf("## 6a. "))).toBe(before.slice(before.indexOf("## 6a. ")));
    expect(now).toContain("**you agree in\nwriting that Stripe, for Connect, may collect the picture of your face and your identity\ndocument, make and use measurements of your face to compare the two, and keep them for the\ntime stated in section 5.**");
    // The Privacy Policy: only the table's line for the identity check differs.
    expect(versionsOf("privacy-policy").find((one) => one.version === "2026-12-30")).toMatchObject({ version: "2026-12-30", effectiveFrom: "2026-12-30", draft: true });
    const [oldLines, newLines] = [textOf("privacy-policy", "2026-12-26")!.split("\n"), textOf("privacy-policy", "2026-12-30")!.split("\n")];
    const changed = newLines.filter((line, i) => line !== oldLines[i]);
    expect(newLines.length).toBe(oldLines.length);
    expect(changed.length).toBe(1);
    expect(changed[0]).toContain("a host gives it by accepting the Host Agreement, whose section 2.1b names the Identity Check Notice; anyone else, and a host after the notice has changed, gives it by pressing a button beside which the notice is linked or named.");
  });
});

// The lawyer's sections 151 to 154 (docs/for-the-lawyer.md, section 156): the identity check's new rules of
// plans/200-confirm-id-where-you-book.md, and what is kept for a host's ID choice after two blocks or reports
// (plans/203-after-a-bad-call.md, part B).
describe("the drafts of 1 January 2027: tries, a check refused for age, and a host's ID choice", () => {
  const flat = (name: "identity-check-notice" | "privacy-policy", version: string) => textOf(name, version)!.replace(/\s+/g, " ");

  it("the Identity Check Notice has a new draft, because the one before had been online", () => {
    expect(versionsOf("identity-check-notice").find((one) => one.version === "2027-01-01")).toMatchObject({ version: "2027-01-01", effectiveFrom: "2027-01-01", addedOn: "2027-01-01", draft: true });
    const notice = flat("identity-check-notice", "2027-01-01");
    for (const part of [
      "**You have three tries.** A try is a check that Stripe ran and answered.",
      "Stripe checks nobody who is younger than the age at which a person becomes an adult where they live.",
      "Where a check did not pass, Stripe also tells Connect its reason.",
      "That Stripe would not check a person pauses nobody.",
      "**We do not keep Stripe's reason for a check that did not pass,** except the fact that Stripe would not check a person because of their age.",
      "A check whose ID number we could not read, or one our staff set aside, does not count either.",
      "An identity check pauses an account only when a full date of birth shows that the person is under 18.",
      "If the date of birth shows that the person is under 18, we keep that result too.",
      "While you have tries left, we tell you what to do:",
      "**Your three tries are used up, or Stripe will not check your ID because of your age:** write to [SUPPORT EMAIL].",
      // Still true, and still said: a check refused for a linked ID was run by Stripe.
      "It counts as one of your tries.",
    ])
      expect(notice, part).toContain(part);
  });

  it("what a person consents to has not changed by a word, nor has anything after section 3 but two points of section 7", () => {
    const [before, now] = [textOf("identity-check-notice", "2026-12-30")!, textOf("identity-check-notice", "2027-01-01")!];
    expect(now.slice(now.indexOf("## 3a. "), now.indexOf("## 7. "))).toBe(before.slice(before.indexOf("## 3a. "), before.indexOf("## 7. ")));
    expect(now.slice(now.indexOf("## 2. "), now.indexOf("## 3. "))).toBe(before.slice(before.indexOf("## 2. "), before.indexOf("## 3. ")));
    const added = now.slice(now.indexOf("## 7. ")).split("\n").filter((line) => !before.includes(line));
    expect(added).toEqual([
      "- **Your three tries are used up, or Stripe will not check your ID because of your age:** write",
      "  to [SUPPORT EMAIL]. A person looks at it. Please do not send us the ID.",
      // The founder, 1 January 2027: a person who refuses the face check gets no other way to confirm their ID.
      "- **You cannot or do not want to have your face compared:** do not start the check. Connect",
      "  offers no other way to confirm who you are. Section 6 says what you can still use without",
      "  the check.",
    ]);
    expect(now).not.toContain("another way to confirm who you are is available");
    // What a person can still use without the check is said where the sentence points.
    expect(now.replace(/\s+/g, " ")).toContain("You do not have to do the check. If you choose not to, you can still use Connect as a customer for paid calls with hosts who do not ask for it; you cannot take calls as a host.");
  });

  it("the Privacy Policy's draft of 31 December, never online, says the same in place, and what is kept for a host's ID choice", () => {
    const policy = flat("privacy-policy", "2026-12-31");
    for (const part of [
      "Where a check did not pass, Stripe also tells us its reason: we read it when we show you the result, to tell you what to do, and do not keep it.",
      "we keep the fact that Stripe would not check them.",
      "if it shows that the person is under 18, we keep that result too.",
      "a check whose ID number we could not read, or one our staff set aside, does not count.",
      "That Stripe would not check a person pauses nobody.",
      "**No further identity check:** after three tries that did not pass, or where Stripe will not check a person because of their age, the Service starts no further check for that person by itself.",
      '**If you host, when the Service offered you your choice "Only people who have confirmed their ID":**',
      "a report about a post does not count.",
      "The number is removed when you switch the choice on or when that person's account is deleted, and both are removed when you delete your own account.",
      "The time: while you have your account. The account number: until you switch the choice on, or until that person's account is deleted if that comes first",
    ])
      expect(policy, part).toContain(part);
    // Said of an identity check only: an account can be paused for other reasons (the Terms, section 9).
    for (const part of [
      "That Stripe would not check a person pauses nobody.",
    ])
      expect(policy, part).toContain(part);
    expect(versionsOf("privacy-policy").find((one) => one.version === "2026-12-31")!.summary).toContain("Added on 1 January 2027, before this draft was shown to anyone");
  });
});
