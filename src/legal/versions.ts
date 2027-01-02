/**
 * The legal documents of the site and their versions (plans/46-agreements-live.md).
 *
 * Every version is a file of its own under ./documents and is named here with the day it takes
 * effect. A version that people have been shown is never edited and never taken out: a change is
 * a new version. So the text someone accepted last year can always be shown again.
 *
 * Two kinds of version:
 *   - a DRAFT may still hold blanks ("[COMPANY NAME]"). Every page that shows one says "Draft. Not
 *     in force yet." Accepting a draft proves only that the draft was accepted.
 *   - a PUBLISHED version holds no blank (a test refuses one that does): names and addresses are
 *     written into its text. Its text is frozen, so nothing set later can change what an earlier
 *     acceptance was an acceptance of.
 *
 * A version whose day has not come is "coming": it can be read at its own address, and the page
 * of the current version announces it. Nobody is emailed about it (the founder, 24 December 2026:
 * a new version is accepted on one screen when the person next opens the Service). A published
 * version that follows a published one must be added here at least 30 days before its day,
 * unless it says why it is urgent; registry.test.ts keeps watch over that.
 *
 * This file holds the list without the texts, so that code which only needs to know WHICH version
 * is in effect (the gate of every page, the app's door) does not carry seven long documents with
 * it. The texts are in registry.ts.
 *
 * No database and no network here.
 */
export const DOCUMENT_NAMES = ["terms-of-service", "payment-terms", "community-rules", "host-agreement", "privacy-policy", "copyright-policy", "identity-check-notice", "face-check-notice"] as const;
export type DocumentName = (typeof DOCUMENT_NAMES)[number];

export type DocumentVersion = {
  /** The version's name: the day it was written, as "2026-11-20". Never reused. */
  version: string;
  /** The day it takes effect, at the start of that day in UTC. */
  effectiveFrom: string;
  /** The day it was added to this list, which is the day people could first read it. */
  addedOn: string;
  /** A draft may hold blanks and is not in force. */
  draft: boolean;
  /** What changed against the version before, in a sentence or two, for the notice on the document's page. Empty for a first version. */
  summary: string;
  /** Why a published version takes effect less than 30 days after it was added: the law, or an urgent risk. */
  urgent?: string;
};

/** How long before its day a new published version has to be readable (the Terms, section 23.2; the Host Agreement, 19.2). */
export const NOTICE_DAYS = 30;

const first = (): DocumentVersion[] => [{ version: "2026-11-20", effectiveFrom: "2026-11-20", addedOn: "2026-11-20", draft: true, summary: "" }];
/**
 * The second draft of five documents (plans/62-stand-in-hosts.md, part 2, decision 18): one still picture of a call
 * may be sent to Connect with a report, and staff may look at a host's ID picture at Stripe after a report that
 * someone else took a call. A draft follows a draft, so it takes effect on the day it is added: nothing was in force.
 */
const second = (summary: string): DocumentVersion[] => [...first(), { version: "2026-11-30", effectiveFrom: "2026-11-30", addedOn: "2026-11-30", draft: true, summary }];
/**
 * The third draft of two documents (plans/62-stand-in-hosts.md, part 4, decision 34): the face check before a call.
 * A document cannot have two versions that take effect on one day, so these take effect the day after the second.
 */
const third = (before: string, summary: string): DocumentVersion[] => [...second(before), { version: "2026-12-01", effectiveFrom: "2026-12-01", addedOn: "2026-11-30", draft: true, summary }];
/**
 * The fourth draft of the Privacy Policy (plans/72-page-visits.md, choice B): it takes back "We do not use advertising
 * or analytics trackers" and says how visits to host pages are counted, so the privacy page never hides counting
 * that is on. The third draft took 1 December, and a document cannot have two versions that take effect on one day,
 * so this one is named for, and takes effect on, the day after. A draft follows a draft: nothing was in force.
 */
const VISITS_DRAFT: DocumentVersion = {
  version: "2026-12-02",
  effectiveFrom: "2026-12-02",
  addedOn: "2026-12-02",
  draft: true,
  summary:
    "We count visits to host pages ourselves, without cookies and without any other company's tool, so that a host can see how many visits their page had (sections 2.2, 2.4, 3, 4.1, 7 and 12). A scrambled mark made from your internet address and your browser's name is kept until the next day; after that only a number for each host and each day. The count keeps no record of who opened which page.",
};
const ONE_PICTURE = "You may now take one still picture of a call and send it only to Connect with a report.";
/**
 * The legal review of 3 December 2026 (docs/legal/lawyer-review-2026-12-03.md): seven documents were brought up to
 * what the app does today ("End call now", messages, the steps the Service takes by itself, the refund for a bad
 * connection, memberships paused with an account, the phone apps) and made firmer. A draft follows a draft, so each
 * takes effect on the day it is added: nothing was in force.
 */
const review = (summary: string): DocumentVersion => ({ version: "2026-12-03", effectiveFrom: "2026-12-03", addedOn: "2026-12-03", draft: true, summary });
const REVIEW: Record<DocumentName, string> = {
  "terms-of-service":
    "The Terms now describe \"End call now\" (section 7.5), messages between a host and a customer (new section 7a), the steps the Service takes by itself and how to have a person look (new section 9.3a), the measuring of each person's connection during a call (7.3), and the Connect apps for phones (new section 13a). Sections 4, 16 and 17 say more plainly what \"ID confirmed\" and \"account confirmed\" do and do not mean and what we do not promise. Section 20 (arbitration) and section 21 were made more exact, and section 22 adds two rights for people in the United Kingdom and Europe.",
  "payment-terms":
    "Section 8 is new: what is charged when one of you ends a call with \"End call now\" (a customer who ends a booked call pays the whole booked time), and that a report does not change a charge. Section 9 adds the refund the Service decides by itself when the host's connection was clearly bad, and what happens while a bank dispute is open. Section 10 lets every member cancel a first membership within 14 days and says what happens to a membership when an account is paused. New sections 1.5 and 1.6 say what a booking buys and that charges are made without asking again.",
  "community-rules":
    "The rules now also hold in messages. Rule 2 names child sexual abuse and exploitation in every form. Rule 3 forbids letting another person or a program take your call, and programs that change your face or voice. A new rule 13: report only what happened. \"End call now\" replaces \"End call and report\", and the page says which steps the Service takes by itself.",
  "host-agreement":
    "Your page is shown by the Service itself, without anyone at Connect approving it (2.1), and you must do the identity check and take every call yourself (2.5, 2.7). New: \"End call now\" (4.7, 8.6), times you keep or propose (4.10), messages (4.11), the highest price (6.1), a refund the Service decides by itself when your connection was clearly bad (8.3), your choice in a bank dispute (9.1), how money you owe is taken back (9.4), memberships paused with an account (10.7), and the pauses the Service makes by itself (17.2).",
  "privacy-policy":
    "New: messages between a host and a customer (kept 12 months, read by staff only when reported), how connection grades reach us during a call, the Connect apps and their notifications, and a full list of the steps the Service takes without a person, with your right to have a person look (section 3). The periods for emails and sign-in records are now the real ones (section 7).",
  "copyright-policy":
    "Section 7 now says what records we hold, which legal process the authorities need for each (a search warrant for the contents of messages), and how emergencies and requests to keep records are handled. Section 5 names our process for intimate pictures shared without consent under the United States Take It Down Act.",
  "identity-check-notice":
    "A new section 6a for people in Washington and Nevada (consumer health data). Section 2 says what a passed check does not mean, section 1 that we may ask anyone for the check, and section 5 names the shorter time Texas sets for destroying face data.",
  "face-check-notice":
    "Section 7: your written agreement now also names that Connect fetches the picture of your face from your identity check at Stripe and gives it to Amazon Web Services for the comparison. Section 2 says that both pictures pass through our server's memory for a moment and are not saved. New: whom to write to when a disability or a technical problem keeps you from doing the check.",
};

/**
 * The picture sent with a report is deleted 6 months after the report is closed, not 30 days
 * (plans/80-report-picture-six-months.md; the founder's decision of 3 December 2026). The two documents that name
 * the time say the new one. The review's drafts took 3 December, and a document cannot have two versions that take
 * effect on one day, so these are named for, and take effect on, the day after; by UTC, the clock these days are
 * counted in, that day had begun when they were added. A draft follows a draft: nothing was in force.
 */
const sixMonths = (summary: string): DocumentVersion => ({ version: "2026-12-04", effectiveFrom: "2026-12-04", addedOn: "2026-12-04", draft: true, summary });

/**
 * A host who gives no sign of life for 90 days is reminded twice and then sent her earnings
 * (plans/79-silent-host-is-sent-her-earnings.md; the founder's decision of 4 December 2026). The Host Agreement
 * says so (sections 7.1 and 7.7), and the Privacy Policy names the one date that is kept for it. These words are in
 * before the reminders and the send are built, so that every host has accepted them: section 19.2 of the Host
 * Agreement keeps a change away from calls already booked. The Privacy Policy's last draft took 4 December, and a
 * document cannot have two versions that take effect on one day, so its new one is named for, and takes effect on,
 * the day after. A draft follows a draft: nothing was in force.
 */
const SILENT_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-04",
  effectiveFrom: "2026-12-04",
  addedOn: "2026-12-04",
  draft: true,
  summary:
    "Sections 7.1 and 7.7: if you give no sign of life for 90 days (you have not signed in, used Connect while signed in, joined a call or pressed \"Collect\"), we send the earnings that are ready to your payout account ourselves, without the collection charge. Before that we remind you by email, after 30 days and after 60 days, unless you have switched reminders off.",
};
const SILENT_HOST_PRIVACY: DocumentVersion = {
  version: "2026-12-05",
  effectiveFrom: "2026-12-05",
  addedOn: "2026-12-04",
  draft: true,
  summary:
    "If you host, we keep the date you last used your account, for as long as you have the account (sections 2.2 and 7). We need it because earnings a host has not collected are sent to the host after 90 days without a sign of life, with two reminders before (section 3). No such date is kept for a person who only books calls.",
};

/**
 * The send after 90 days without a sign of life takes the usual collection charge of 25 cents
 * (plans/79-silent-host-is-sent-her-earnings.md, decision 8; the founder's decision of 4 December 2026: the charge
 * covers what Stripe takes for a payout, "so we shouldn't lose that money"). The Host Agreement's draft of 4 December
 * said "without the collection charge". Its new one says the charge in the short version and in sections 6.4 and
 * 7.7. A document cannot have two versions that take effect on one day, so it is named for, and takes effect on, the
 * day after. A draft follows a draft: nothing was in force.
 */
const SILENT_HOST_CHARGE: DocumentVersion = {
  version: "2026-12-05",
  effectiveFrom: "2026-12-05",
  addedOn: "2026-12-04",
  draft: true,
  summary:
    "The short version and sections 6.4 and 7.7: when we send your earnings for you after 90 days without a sign of life, we keep the usual collection charge of 25 cents, as for your own collection, and we send them only when more than 25 cents is ready. The draft before said this send was without the charge.",
};

/**
 * A closed account pays the usual collection charge too (plans/79, decision 8; the founder's decision of
 * 4 December 2026, after the one above). The draft of 5 December said "We keep nothing when we send what is due to
 * a closed account". The new one says the charge for a closed account in the short version and in sections 6.4
 * and 7.7, and that 25 cents or less is sent whole. Named for the day after, as above. A draft follows a draft.
 */
const CLOSED_ACCOUNT_CHARGE: DocumentVersion = {
  version: "2026-12-06",
  effectiveFrom: "2026-12-06",
  addedOn: "2026-12-04",
  draft: true,
  summary:
    "The short version and sections 6.4 and 7.7: when your account is closed, we send what is due to you less the usual collection charge of 25 cents for each send. 25 cents or less is sent whole.",
};

/**
 * A record is not deleted while a case about it is open (plans/81-do-not-delete-yet.md; the founder asked for the
 * two rules on 3 December 2026). The timers and the wipe of a deleted account wait while something about the same
 * call is still open, or while staff keep a record for a case, and the two documents that give the times say so:
 * the Privacy Policy in section 7 and in its short version, the Terms in section 7.2. The Privacy Policy's last
 * draft took 5 December, and a document cannot have two versions that take effect on one day, so its new one is
 * named for, and takes effect on, 6 December. The Terms point to that section of the Privacy Policy, so their new
 * draft takes effect on the same day and not a day before. A draft follows a draft: nothing was in force.
 */
const OPEN_CASE_TERMS: DocumentVersion = {
  version: "2026-12-06",
  effectiveFrom: "2026-12-06",
  addedOn: "2026-12-04",
  draft: true,
  summary: "Section 7.2: a picture sent to us with a report is deleted 6 months after the report is closed, unless it is still needed for an open case (the Privacy Policy, section 7).",
};
const OPEN_CASE_PRIVACY: DocumentVersion = {
  version: "2026-12-06",
  effectiveFrom: "2026-12-06",
  addedOn: "2026-12-04",
  draft: true,
  summary:
    "Section 7: we keep the texts of a refund request, a picture added to a report and the emails that belong to them longer than their usual time in two cases: while something about the same call is still open with us (a refund request that still needs an answer, a report we have not closed, a bank dispute that has not been decided), and while we know of a legal claim, a complaint or a request from an authority that they are needed for. This also holds after you delete your account.",
};

/**
 * A host's page goes live before the identity check, and the check comes before her first call
 * (plans/82-id-check-before-the-first-call.md; the founder's decision of 4 December 2026). Three documents said
 * that every host has passed the check before her page is shown; each now says that a page may be shown before
 * the check and what a host cannot do until she has passed it. A document cannot have two versions that take
 * effect on one day, so each new draft is named for, and takes effect on, the day after that document's last one.
 * A draft follows a draft: nothing was in force.
 */
const ID_BEFORE_CALL_TERMS: DocumentVersion = {
  version: "2026-12-07",
  effectiveFrom: "2026-12-07",
  addedOn: "2026-12-04",
  draft: true,
  summary:
    "Section 4.4: a host's page may now be shown before that host has passed the identity check. Every host has passed it before they take a call: a host who has not cannot accept a request. A page is shown once one social account is confirmed, and its being shown does not mean that the host has passed the check. Section 4.5 says the same about a confirmed social account.",
};
const ID_BEFORE_CALL_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-07",
  effectiveFrom: "2026-12-07",
  addedOn: "2026-12-04",
  draft: true,
  summary:
    "Section 2.1: your page is now shown once you have shown that you control an Instagram, TikTok or YouTube account, before the identity check. You must pass the identity check before you can accept a request for a call, switch on \"available now\", offer a membership, or keep or propose a time for someone. The summary and section 2.5 now say that you do the identity check yourself, before your first call.",
};
const ID_BEFORE_CALL_NOTICE: DocumentVersion = {
  version: "2026-12-04",
  effectiveFrom: "2026-12-04",
  addedOn: "2026-12-04",
  draft: true,
  summary:
    "Section 1: a host's page may be shown before the identity check. A host must pass the check before they can take a call: until then they cannot accept a request, switch on \"available now\", offer a membership, or keep or propose a time for someone. Section 6 says \"you cannot take calls as a host\" in place of \"you cannot host\".",
};

/**
 * One ID, one account (plans/86-one-id-one-account.md; the founder's decision of 5 December 2026). Stripe now also
 * tells Connect the number of the document, and Connect keeps a scrambled mark of it. The Identity Check Notice is
 * what a person agrees to right before the check, so only a check started under this version of it gets a mark
 * (ID_MARK_NOTICE in src/lib/safety/identity-rules.ts is this version's day: change the two together). Each is
 * named for the day after that document's last draft. A draft follows a draft: nothing was in force.
 */
const ONE_ID_NOTICE: DocumentVersion = {
  version: "2026-12-05",
  effectiveFrom: "2026-12-05",
  addedOn: "2026-12-05",
  draft: true,
  summary:
    "Sections 2 and 3: the check now also makes sure that the same ID is not used for more than one account. Stripe tells us the number of your document; we keep only a scrambled mark of it, never the number, and a check with an ID that is already linked to another account is refused. Section 5: how long the mark is kept. Section 7: what to do if such a refusal is wrong.",
};
const ONE_ID_PRIVACY: DocumentVersion = {
  version: "2026-12-07",
  effectiveFrom: "2026-12-07",
  addedOn: "2026-12-05",
  draft: true,
  summary:
    "Section 2.3: Stripe also tells us the number of your identity document. We keep only a scrambled mark of it, never the number, so that one ID is linked to one account. Section 3: an identity check with an ID that is already linked to another account is refused by the Service itself. Section 7: how long the mark is kept.",
};

/**
 * A host can change the country on her profile herself until her first request or booking
 * (plans/83-a-host-changes-her-country.md, part 1; the founder's decision of 4 December 2026). Section 2.2 of the
 * Host Agreement said "It cannot be changed later by you". The new one says how it is changed, that a host must
 * change it when she moves, and that a new country means a new payout account. Named for the day after the draft
 * before (plan 82's, of 7 December), as above. A draft follows a draft: nothing was in force.
 */
const OWN_COUNTRY_CHANGE: DocumentVersion = {
  version: "2026-12-08",
  effectiveFrom: "2026-12-08",
  addedOn: "2026-12-04",
  draft: true,
  summary:
    "Section 2.2: you can change the country on your profile yourself until your first request or booking; your payout setup then starts again for the new country. After that a change needs a new payout account first. You must change your country when you move. The draft before said you could not change it.",
};

/**
 * Hosts in six more countries (plans/78-six-more-host-countries.md, part 6; the founder's decision of 4 December
 * 2026 to open the sign-up list for them). The customer's card is charged in such a host's own name, so her fee,
 * where her money waits and how it is collected are different. A new section 21 says so, and the short version
 * points to it. Named for the day after the draft before (plan 83's, of 8 December), as above. A draft follows a
 * draft: nothing was in force.
 */
const SIX_COUNTRIES_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-09",
  effectiveFrom: "2026-12-09",
  addedOn: "2026-12-04",
  draft: true,
  summary:
    "A new section 21, for hosts in Australia, Gibraltar, Hong Kong, Japan, New Zealand and Singapore: the customer's card is charged in the host's own name, the fee is Stripe's price in the host's country plus Connect's 2%, the host's share waits in the host's own Stripe account, a member's month is collected once the month is over, and money that goes back comes out of that account. Nothing changes for hosts in other countries.",
};

/**
 * A call now with no fixed length, paid for after the call (plans/85-call-now-pay-after.md, part 4; the founder's
 * decisions of 5 December 2026). The Payment Terms get a section 4a for it; the Host Agreement says that the host
 * carries the loss of a payment that fails (8.7, decision 11) and pays the fixed card fee for every part (6.2,
 * decision 18); the Terms' short version no longer says of every call that the card is held before it. These words
 * were in before a call now began to be paid for afterwards (it had a switch then; since 6 December 2026 it is
 * the only way for a host who charges). A document cannot have two versions that take effect on
 * one day, so each is named for, and takes effect on, the day after that document's last one (the Payment Terms'
 * last was 3 December, so theirs is the day they were added). A draft follows a draft: nothing was in force.
 */
const PAY_AFTER_PAYMENT_TERMS: DocumentVersion = {
  version: "2026-12-06",
  effectiveFrom: "2026-12-06",
  addedOn: "2026-12-06",
  draft: true,
  summary:
    "A new section 4a, for a call now with no fixed length: nothing is held on your card before it, your bank is asked during the call (for the first 15 minutes, then for each further hour), and you are charged after it for the time you and the host were both connected. If a payment does not go through you owe the amount, and you cannot ask for or book a new call until it is paid. A prepaid card cannot be used for such a call. Sections 1.4, 2.2, 3.2, 3.4, 4.2, 5 and 8.2 say where such a call differs.",
};
const PAY_AFTER_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-10",
  effectiveFrom: "2026-12-10",
  addedOn: "2026-12-06",
  draft: true,
  summary:
    "A call now with no fixed length (new sections 4.12 and 8.7, and the short version): nothing is held on the customer's card before such a call, and if the customer's bank says no you are not paid for that part of the call unless the customer pays afterwards; Connect does not pay in their place. Section 6.2: such a call is charged in parts (the first 15 minutes, then each further hour), and the fixed part of the fee is taken for each part.",
};
const PAY_AFTER_TERMS: DocumentVersion = {
  version: "2026-12-08",
  effectiveFrom: "2026-12-08",
  addedOn: "2026-12-06",
  draft: true,
  summary: "The short version: a call now with no fixed length is not held on your card before the call; you pay after it for the time you talked (the Payment Terms, section 4a).",
};
const PAY_AFTER_PRIVACY: DocumentVersion = {
  version: "2026-12-08",
  effectiveFrom: "2026-12-08",
  addedOn: "2026-12-06",
  draft: true,
  summary:
    "Section 2.3: for a call that is paid for after it, Stripe also tells us the kind of your card and a mark of the card, never the card number. Section 3: such a call is not accepted with a prepaid card, or with a card that still owes for an earlier such call on any account. Section 7: how long the mark is kept.",
};

/**
 * A host sees her followers (plans/98-your-followers.md; the founder's decision of 7 December 2026). Until now both
 * documents said that a host is not told who follows them or how many people do. A document cannot have two versions
 * that take effect on one day, so each is named for, and takes effect on, the day after that document's last one.
 * A draft follows a draft: nothing was in force.
 */
const FOLLOWERS_PRIVACY: DocumentVersion = {
  version: "2026-12-09",
  effectiveFrom: "2026-12-09",
  addedOn: "2026-12-07",
  draft: true,
  summary:
    "A host now sees who follows them: how many people, and for each follower the name, the photo if there is one, and the day the follow began (the short version, sections 2.2, 3 and 4.1). Your photo is therefore also shown to hosts you follow. A host does not see whom else a follower follows; only you see the list of hosts you follow.",
};
const FOLLOWERS_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-11",
  effectiveFrom: "2026-12-11",
  addedOn: "2026-12-07",
  draft: true,
  summary:
    "Section 12.5: you can now see your followers: how many, and each one's name, photo if they have one, and the day they began to follow you. You do not see whom they follow besides you. Sections 15.1 and 15.2: what you see about a follower is kept private like what you see about a customer.",
};

/**
 * A host who is not there for two booked calls in a row (plans/99-host-misses-calls.md; the founder's decision of
 * 7 December 2026). Named for, and taking effect on, the day after the Host Agreement's last one. A draft follows
 * a draft: nothing was in force.
 */
const MISSED_CALLS_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-12",
  effectiveFrom: "2026-12-12",
  addedOn: "2026-12-07",
  draft: true,
  summary:
    "New section 17.2a: if you are not there at all for two booked calls in a row, your hosting is stopped by the Service itself; you can start it again yourself, and if you then miss your next booked call only we can start it again. New section 10.7a: a member's unused time of a month in which your hosting was stopped is paid back to them at the month's end, also if you have started again by then, and no new month begins while your hosting is stopped. The short version and section 4.3 point to it.",
};

/**
 * A follower who has a host page that is open to everyone is shown to the host they follow as a host, with a link
 * to that page (plans/98-your-followers.md, part 3; the founder's decision of 7 December 2026). The drafts of the
 * same day listed what a host sees of a follower without it. Each is named for, and takes effect on, the day after
 * that document's last one (the Host Agreement's last was plan 99's, of 12 December). A draft follows a draft:
 * nothing was in force.
 */
const FOLLOWER_HOST_PAGE_PRIVACY: DocumentVersion = {
  version: "2026-12-10",
  effectiveFrom: "2026-12-10",
  addedOn: "2026-12-07",
  draft: true,
  summary:
    "If you are a host and your host page is open to everyone, a host you follow now also sees that you are a host, with a link to your page (the short version, sections 3 and 4.1). A host page that is hidden or not approved is not shown to them.",
};
/**
 * "Continue with Facebook" (plans/107-continue-with-facebook.md; the founder's decision of 9 December 2026): what
 * Connect gets from Meta when a person signs in with Facebook, and what it does not keep. Named for, and taking
 * effect on, the day after the policy's last draft. A draft follows a draft: nothing was in force.
 */
const FACEBOOK_SIGN_IN_PRIVACY: DocumentVersion = {
  version: "2026-12-11",
  effectiveFrom: "2026-12-11",
  addedOn: "2026-12-09",
  draft: true,
  summary:
    "New: signing in with Facebook (section 2.1 and the list of companies). We get your name, your email address and your Facebook account's number from Meta, and we keep no picture and no key to your Facebook account.",
};
/**
 * The emails go out through Amazon (plans/110-email-through-amazon.md; the founder's decision of 10 December 2026).
 * The list of companies named another email service, which never sent an email for Connect. Named for, and taking
 * effect on, the day after the policy's last draft. A draft follows a draft: nothing was in force.
 */
const EMAIL_THROUGH_AMAZON_PRIVACY: DocumentVersion = {
  version: "2026-12-12",
  effectiveFrom: "2026-12-12",
  addedOn: "2026-12-10",
  draft: true,
  summary: "The list of companies (section 4.3): our emails are sent by Amazon Web Services. It receives your email address and the email's text, and tells us whether an email was delivered, bounced or was marked as spam.",
};
const FOLLOWER_HOST_PAGE_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-13",
  effectiveFrom: "2026-12-13",
  addedOn: "2026-12-07",
  draft: true,
  summary: "Section 12.5: among your followers you now also see who is a host with a page that is open to everyone, with a link to that page.",
};

/**
 * The payment fee of a tip comes out of the tip (the founder's decision of 11 December 2026,
 * plans/117-tip-fee-out-of-the-tip.md). The drafts before said that the fee is added on top and that the host
 * receives the whole tip. A draft follows a draft: nothing was in force. The Payment Terms' takes effect the day it
 * is added, as the drafts before it. The Host Agreement already has drafts dated up to 14 December, so its one is
 * named for, and takes effect on, the day after its last.
 */
const TIP_FEE_PAYMENT_TERMS: DocumentVersion = {
  version: "2026-12-11",
  effectiveFrom: "2026-12-11",
  addedOn: "2026-12-11",
  draft: true,
  summary:
    "Sections 1.2 and 11.5: you pay the tip you choose and nothing is added on top. The payment fee now comes out of the tip, and the page shows what the host receives before you pay. At 2.9% plus 30 cents the host receives US $4.55 of a US $5.00 tip; for a host whose payments are made in the host's own name, the fee of the host's country applies.",
};
/**
 * A card typed for a call stays in the account (plans/121-saved-cards.md, the founder's yes of 14 December 2026).
 * The drafts before said the card is removed once the call is over. A draft follows a draft: nothing was in force.
 * The Payment Terms' is named for, and takes effect on, 15 December: the day the Terms of Service's next draft
 * takes effect, so people are asked to accept once for both and not on two days running.
 */
const SAVED_CARDS_PAYMENT_TERMS: DocumentVersion = {
  version: "2026-12-15",
  effectiveFrom: "2026-12-15",
  addedOn: "2026-12-14",
  draft: true,
  summary:
    'Sections 2.2 and 2.2a: a card you type when you ask for a paid call is now saved in your account for your later calls, and pressing the button that sends the request is your agreement. You can remove a card at any time under "My cards". The draft before said the card is removed once the call is over.',
};
/**
 * A customer who blocks a host cancels his calls with her as his own cancellations
 * (plans/143-a-block-follows-the-cancelling-rule.md; the founder, 17 December 2026: "do the fair thing here so
 * customer can't avoid the late charge by blocking"). The draft before did not say what a block's cancellations
 * cost. Named for, and taking effect on, the day it was added: the Terms of Service's draft of the same day is
 * accepted with it. A draft follows a draft: nothing was in force.
 */
const BLOCK_CANCELS_PAYMENT_TERMS: DocumentVersion = {
  version: "2026-12-17",
  effectiveFrom: "2026-12-17",
  addedOn: "2026-12-17",
  draft: true,
  summary:
    "New section 6.1a, and section 6.3: if you block a host, your calls with that host that are still to come are cancelled as if you had cancelled them yourself, so one that is past its free cancellation time is charged in full. You pay nothing when you report the host or when the host blocks you.",
};
/**
 * A call now has no tick box, and the card typed for one is saved in the account like any other
 * (plans/151-call-now-starts-at-accept.md, part 5; the founder, 19 December 2026). The drafts before said that
 * card is kept for that call only, and spoke of a box to tick. Named for, and taking effect on, the day it was
 * added. A draft follows a draft: nothing was in force.
 *
 * The same day, before this draft was shown to anyone (the website still showed the draft of 11 December), part 1
 * of that plan changed its section 4a.2: a call now starts the moment the host accepts, so the free cancelling
 * between her yes and the start is gone. The summary says both.
 *
 * The day after, still before it was shown to anyone, part 4 added to its section 4a.1 that leaving a call now for
 * more than 30 seconds ends it for both. The summary says that too.
 */
const CALL_NOW_CARD_PAYMENT_TERMS: DocumentVersion = {
  version: "2026-12-19",
  effectiveFrom: "2026-12-19",
  addedOn: "2026-12-19",
  draft: true,
  summary:
    'Section 2.2: a card you type when you ask for a call now is saved in your account for your later calls, like a card typed for a booked call, and you can ask for a call now with a saved card. There is no box to tick: pressing "Call now" is your agreement, and the words are under "Card terms" above the button. Section 4a.2: a call now starts the moment the host accepts, as a phone call does, so it can no longer be cancelled for free after that; you can end it at any time and pay only for the time you were both in it. Section 4a.1: once you have both been in a call now, leaving it, or losing your connection, for more than 30 seconds ends the call for both of you; a call now that one of you has not come into a minute after it started is over too, with nothing charged.',
};
const SAVED_CARDS_PRIVACY: DocumentVersion = {
  version: "2026-12-14",
  effectiveFrom: "2026-12-14",
  addedOn: "2026-12-14",
  draft: true,
  summary: "Sections 2 to 5: a card you type for a call is saved in your account. Stripe keeps the card; we keep its brand, last four digits, expiry month, kind and mark, and say for how long.",
};
/**
 * Anyone can connect an Instagram, TikTok or YouTube account, not only a host, and use its profile picture as
 * their photo (plans/129-customers-connect-accounts.md, the founder's words of 15 December 2026). The drafts before
 * spoke of hosts only. Named for the day it is added by UTC. A draft follows a draft: nothing was in force.
 */
const CUSTOMERS_CONNECT_PRIVACY: DocumentVersion = {
  version: "2026-12-16",
  effectiveFrom: "2026-12-16",
  addedOn: "2026-12-16",
  draft: true,
  summary:
    "Sections 2.1, 2.3, 3, 4.3, 9.1 and 12: anyone can now connect an Instagram, TikTok or YouTube account by signing in there, and use its profile picture as their photo. If you do not host, a connected account is not shown to other users. A YouTube channel's public picture is read through YouTube API Services.",
};
/**
 * Hosts see the name of a customer's connected account (plans/132-hosts-see-a-customers-accounts.md; the founder,
 * 15 December 2026: "Hosts see the name"): the hosts the person asks for a call and the hosts they follow, by the
 * rule of the photo. The draft before said such an account is shown to no other user. A draft follows a draft:
 * nothing was in force.
 */
const HOSTS_SEE_ACCOUNTS_PRIVACY: DocumentVersion = {
  version: "2026-12-17",
  effectiveFrom: "2026-12-17",
  addedOn: "2026-12-15",
  draft: true,
  summary:
    "The short version and sections 2.1, 2.3, 3 and 4.1: if you do not host, the name of a social account you connected is now shown, with a link to it, to the hosts you ask for a call and the hosts you follow. It is shown to no other user, and it stops being shown when you remove the account.",
};
/**
 * The draft of 19 December 2026 of the Privacy Policy (plans/149-tell-me-when-a-time-opens.md): what is kept when a
 * person asks to be told when a host has a time open, how long, and that the host sees numbers only. A draft follows
 * a draft, so it takes effect on the day it is added: nothing was in force.
 */
const TIME_WAITS_PRIVACY: DocumentVersion = {
  version: "2026-12-19",
  effectiveFrom: "2026-12-19",
  addedOn: "2026-12-19",
  draft: true,
  summary:
    "Sections 2.2, 3, 4.1, 7 and 9.1: if you ask to be told when a host has a time open, we keep the hours you marked for that host until you stop it, you book a call with them, or an account is closed. The host sees how many people wait for each hour, never who.",
};
/**
 * The draft of 21 December 2026 of the Privacy Policy (plans/157-next-call-first.md): the page after a call no
 * longer has "Don't follow" (the founder), so section 2.2 names "Unfollow" on the host's page as the way out of
 * the follow that a call brings. A draft follows a draft: nothing was in force.
 */
const UNFOLLOW_ON_HER_PAGE_PRIVACY: DocumentVersion = {
  version: "2026-12-21",
  effectiveFrom: "2026-12-21",
  addedOn: "2026-12-21",
  draft: true,
  summary: 'Section 2.2: a call with a host still makes you follow that host. The page after the call no longer has "Don\'t follow"; you unfollow on the host\'s page, at any time.',
};
/**
 * The draft of 22 December 2026 of the Privacy Policy (plans/161-post-results.md, part 2): a host sees how each of
 * her posts did. Section 2.2 says what is counted and that the note of a press lives 30 minutes; section 4.1 what
 * the host sees, and that she may be able to tell which post a request came from. A draft follows a draft: nothing
 * was in force.
 */
const POST_RESULTS_PRIVACY: DocumentVersion = {
  version: "2026-12-22",
  effectiveFrom: "2026-12-22",
  addedOn: "2026-12-22",
  draft: true,
  summary:
    "Sections 2.2, 3, 4.1 and 7: we count how often a host's post was seen in a home feed, how often the host's name on it was pressed, and how many requests for a call followed. The host sees these numbers for their own posts, never who it was. A note of the post you pressed last counts for 30 minutes and is deleted by our hourly clean-up.",
};
/**
 * The draft of 23 December 2026 of the Privacy Policy (plans/166-a-customers-videos-for-his-host.md, rule 14): a
 * person can choose to show the newest public videos of a connected YouTube channel to the hosts they book.
 * Section 2.1 says the choice is kept; section 4.1 what such a host is shown, that nothing of it is stored, and how
 * it stops. A draft follows a draft: nothing was in force.
 */
const CUSTOMER_VIDEOS_PRIVACY: DocumentVersion = {
  version: "2026-12-23",
  effectiveFrom: "2026-12-23",
  addedOn: "2026-12-23",
  draft: true,
  summary:
    'Sections 2.1 and 4.1: beside a connected YouTube channel you can switch on "Show my newest videos to hosts I book". A host you booked is then shown the channel\'s newest public videos. Our server holds them in its memory for a few hours at most and writes none of it to our database. It is off until you switch it on, and you can switch it off at any time.',
};
/**
 * The draft of 24 December 2026 of the Privacy Policy (plans/170-quiet-host-email.md; written on 23 December, whose
 * own name was taken): a host in the United States who has not used their account for 45 days gets one advertising
 * email about taking calls again. Section 3 names it and its legal ground; section 9.1 the link that stops such
 * emails. A draft follows a draft: nothing was in force.
 */
const QUIET_HOST_PRIVACY: DocumentVersion = {
  version: "2026-12-24",
  effectiveFrom: "2026-12-24",
  addedOn: "2026-12-23",
  draft: true,
  summary: "Sections 3 and 9.1: a host in the United States who has not used their account for 45 days gets one advertising email from us about taking calls again. Each such email has a link that stops these emails for good.",
};
/** The same change in the Terms of Service: section 14 names what a host you ask for a call sees. */
const HOSTS_SEE_ACCOUNTS_TERMS: DocumentVersion = {
  version: "2026-12-17",
  effectiveFrom: "2026-12-17",
  addedOn: "2026-12-15",
  draft: true,
  summary: "Section 14: a host you ask for a call now also sees the social accounts you connected. The Privacy Policy says who else does (hosts you follow) and how to stop it (remove the account).",
};
/** And in the Host Agreement: what a host sees of a customer and of a follower, and that it is no way to write to them. */
const HOSTS_SEE_ACCOUNTS_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-17",
  effectiveFrom: "2026-12-17",
  addedOn: "2026-12-15",
  draft: true,
  summary:
    "Sections 12.5, 15.1 and 15.2: for a person who asks you for a call, and for a follower, you now also see the social accounts they connected. You may not use an account to write to them outside Connect unless they clearly asked you to.",
};
const TIP_FEE_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-15",
  effectiveFrom: "2026-12-15",
  addedOn: "2026-12-11",
  draft: true,
  summary:
    "The short version and sections 6.3 and 21.4: a tip's payment fee now comes out of the tip instead of being added for the customer. At 2.9% plus 30 cents you receive US $4.55 of a US $5.00 tip; if section 21 applies to you, the fee is your country's rate (section 21.4).",
};

/**
 * The word "self-employed" (the founder's decision of 9 December 2026: "make it explicit"). The drafts before said
 * "You work for yourself" and "an independent provider of your own service", and named self-employment only for
 * taxes. Named for, and taking effect on, the day after the Host Agreement's last one. A draft follows a draft:
 * nothing was in force.
 */
const SELF_EMPLOYED_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-14",
  effectiveFrom: "2026-12-14",
  addedOn: "2026-12-09",
  draft: true,
  summary:
    "The short version and section 3.1 now say in so many words that you host as a self-employed person, not as our employee or worker, and that this agreement gives you no right to a minimum wage or overtime pay from us. New sections 3.8 and 3.9: your price is what your customer pays, not a wage from us; and your own duties as a self-employed person.",
};

/**
 * Whether a host offers calls as a business or as a private person is no longer said on her page: it is said where
 * a call with her is asked for, closed under "Full details" (the founder's decision of 13 December 2026: nobody
 * should have to read it; docs/for-the-lawyer.md, section 74). Section 22.7 of the Terms said "we show it on their
 * page" and now says where it is shown. Named for the day it was added by UTC, the clock these days are counted in.
 * A draft follows a draft: nothing was in force.
 */
const SELLER_UNDER_DETAILS_TERMS: DocumentVersion = {
  version: "2026-12-14",
  effectiveFrom: "2026-12-14",
  addedOn: "2026-12-14",
  draft: true,
  summary: "Section 22.7: whether a host offers calls as a business or as a private person is now shown where you ask that host for a call, under \"Full details\", when the host has told us which. It was shown on the host's page.",
};

/**
 * The Terms after "Reserve" and the shorter host page (plans/120-reserve-and-a-shorter-booking-step.md): a host's page lists her
 * social accounts without the words "account confirmed", and the button over a request says "Reserve".
 */
const RESERVE_TERMS: DocumentVersion = {
  version: "2026-12-15",
  effectiveFrom: "2026-12-15",
  addedOn: "2026-12-14",
  draft: true,
  summary: "Section 4.5: what a social account on a host's page means holds whether or not the words \"account confirmed\" stand beside it. Section 5.5: where a host has to accept, \"Reserve\" opens the page on which you ask; the request is sent once \"Request to book\" is pressed and, for a paid call, the card is saved; nothing is booked until the host accepts.",
};

/**
 * A known card is spared the bank's first question near minute 12 of a call now (plans/152-one-payment-for-a-call-now.md,
 * part 3; the founder, 20 December 2026): its first part is 75 minutes. Named for, and taking effect on, the day
 * it was added. A draft follows a draft: nothing was in force.
 */
const KNOWN_CARD_PAYMENT_TERMS: DocumentVersion = {
  version: "2026-12-20",
  effectiveFrom: "2026-12-20",
  addedOn: "2026-12-20",
  draft: true,
  summary:
    "Sections 2.2 and 4a.5: in a call now, a card that is known has a first part of 75 minutes in place of 15, so your bank is first asked shortly before the first 75 minutes are over, and a shorter call is one payment after the call. A card is known when it has been charged for earlier calls now at least as much as those 75 minutes cost, and nothing of the card or of you was ever owed or disputed, and no earlier call now is still waiting to be charged.",
};
/** The same in the Host Agreement: what she can lose in one call is now an hour and a quarter, also with a card that then cannot pay at all. */
const KNOWN_CARD_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-20",
  effectiveFrom: "2026-12-20",
  addedOn: "2026-12-20",
  draft: true,
  summary:
    "Sections 6.2 and 8.7: in a call now, a customer's card that has already paid for calls now at least as much as 75 minutes cost at your price, with nothing ever owed or disputed, is first asked for money shortly before the first 75 minutes are over, not the first 15. A call of up to 75 minutes with such a card is one charge. If that first check fails, the unpaid part is those 75 minutes, so the most one failed check can leave unpaid is an hour and a quarter, where it was an hour.",
};

/**
 * A host who is away is paused (plans/155-away-pause-invitation-and-note.md; the founder, 20 December 2026): 14 days
 * without opening Connect while requests of three different customers ran out. Her booked calls stay booked, and she
 * always starts again herself. A draft follows a draft: nothing was in force.
 */
const AWAY_PAUSE_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-21",
  effectiveFrom: "2026-12-21",
  addedOn: "2026-12-21",
  draft: true,
  summary:
    "New section 17.2b: the Service also stops your hosting by itself when you have not opened Connect for 14 days and requests for a call from three different customers ran out without your answer in that time. Nobody can book you or ask you until you start again yourself, which you always can; calls that are already booked stay booked. Section 10.7a (your members' unused time is paid back to them) applies to this stop as well.",
};

/**
 * The drafts of 25 December 2026 of the Payment Terms and the Host Agreement
 * (plans/179-someone-else-took-my-call-without-staff.md, part 1): when a customer reports that someone else took the
 * host's call, the Service decides the charge by itself, by how long the two were in the call together. Until now
 * both documents said that a person at Connect decides. A draft follows a draft: nothing was in force.
 */
const STAND_IN_MONEY_PAYMENT_TERMS: DocumentVersion = {
  version: "2026-12-25",
  effectiveFrom: "2026-12-25",
  addedOn: "2026-12-25",
  draft: true,
  summary:
    "Section 8.6: a report that someone else took the host's call can be made for 24 hours after the call. The Service then decides the charge by itself, from the complete record of the call, with no person taking part: together for 3 minutes or less, you are not charged; together for longer, the call is charged as usual. If the record never becomes complete, what waits is let go and money already taken stays taken. A person finishes a refund the Service cannot make by itself. You can write to us if you think the decision is wrong.",
};
/**
 * The drafts of 26 December 2026 of the Face Check Notice and the Identity Check Notice
 * (plans/179-someone-else-took-my-call-without-staff.md, part 2): a host is asked for ONE face check, before her
 * next call, and a pass closes the report by itself; until now both said "before each call, until our staff have
 * looked". And a host is asked to do the identity check again when Stripe no longer has the picture of her face.
 * The versions before these were online as drafts, so these are new files. A draft follows a draft: nothing was
 * in force. (The Host Agreement's draft of 25 December was never online and says the same, corrected in place.)
 */
const ONE_FACE_CHECK_NOTICE: DocumentVersion = {
  version: "2026-12-26",
  effectiveFrom: "2026-12-26",
  addedOn: "2026-12-26",
  draft: true,
  summary:
    "Section 1: you are asked for one face check, before the next call you enter, and no longer before each call until our staff have looked. If another customer tells us the same within your next 10 calls or within 90 days, whichever ends first, you are put on hold: nobody can book you until you pass a face check, which you can start yourself; your booked calls and your members stay. Section 6: a pass closes the report by itself and says nothing about the call that was reported; a booked call that is cancelled after three failed tries counts as a missed call; and if Stripe no longer has the picture from your identity check, you are asked to do the identity check again.",
};
const ONE_FACE_CHECK_ID_NOTICE: DocumentVersion = {
  version: "2026-12-26",
  effectiveFrom: "2026-12-26",
  addedOn: "2026-12-26",
  draft: true,
  summary:
    "Section 3a: a host about whom a report that someone else took a call is open is asked for one face check, before the next call, and a pass closes the report. If Stripe no longer has the picture of the host's face, the host is asked to do the identity check again. A second customer's report puts the host on hold until the host passes a face check.",
};
/**
 * The drafts of 26 December 2026 of the Terms of Service and the Privacy Policy
 * (plans/179-someone-else-took-my-call-without-staff.md, part 3): a second customer's report no longer pauses the
 * host's account. It puts her on hold, which cancels nothing and ends when she passes a face check. Both also say
 * now what parts 1 and 2 built: the Service decides the charge, one face check, and the identity check again when
 * Stripe has no picture. The versions before these were online as drafts, so these are new files. A draft follows
 * a draft: nothing was in force, and nobody is emailed. (The Face Check Notice's and the Identity Check Notice's
 * drafts of 26 December and the Host Agreement's of 25 December were never online, and say it corrected in place.)
 */
const HOLD_TERMS: DocumentVersion = {
  version: "2026-12-26",
  effectiveFrom: "2026-12-26",
  addedOn: "2026-12-26",
  draft: true,
  summary:
    "Section 9.3a: when a customer reports that someone else took a host's call, the Service decides what that call is charged, asks the host for one face check before the host's next call, and closes the report when the host passes. A second customer's report within the host's next 10 calls or within 90 days, whichever ends first, no longer pauses the host's account: the host is put on hold, so that nobody can book the host until the host passes a face check, and calls already booked and memberships stay as they are.",
};
const HOLD_PRIVACY: DocumentVersion = {
  version: "2026-12-26",
  effectiveFrom: "2026-12-26",
  addedOn: "2026-12-26",
  draft: true,
  summary:
    "Sections 4.2, 4.3, 7 and \"Steps the Service takes by itself\": a host about whom a customer reported that someone else took a call is asked for one face check before the next call, and no longer before each call until our staff have looked; a pass closes the report. A second customer's report puts the host on hold until the host passes a face check, in place of pausing the account. We keep one line for each face check, and whether a host is on hold.",
};
const STAND_IN_MONEY_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-25",
  effectiveFrom: "2026-12-25",
  addedOn: "2026-12-25",
  draft: true,
  summary:
    "Sections 7.4 and 8.3: when a customer reports that someone else took your call, the Service decides by itself, from the complete record of the call, with no person taking part: if the two of you were in the call together for 3 minutes or less, the customer is not charged and you earn nothing from that call; together for longer, the call is paid as any other. A person finishes a refund the Service cannot make by itself, and your share of that call waits until then. Section 2.7: you are asked for one face check before your next call, and a pass closes the report; a second customer's report within your next 10 calls or within 90 days, whichever ends first, puts you on hold, which cancels nothing and ends when you pass a face check; section 17.2a: a booked call the Service cancelled because you did not pass the face check counts as missed. You can write to us if you think the decision is wrong.",
};
/**
 * The draft of 26 December 2026 of the Host Agreement (plans/181-steps-on-their-own-pages.md, part 2): no box is
 * ticked for it any more (the founder, 26 December 2026). She accepts by pressing the form's button, beside the one
 * line that names and links the agreement. The version before said "by ticking its box" and was online as a draft,
 * so this is a new file. A draft follows a draft: nothing was in force, and nobody is emailed.
 */
const NO_TICK_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-26",
  effectiveFrom: "2026-12-26",
  addedOn: "2026-12-26",
  draft: true,
  summary:
    "Section 1.3: you accept this agreement when you apply to host by pressing the button on the form, beside the line that names and links the agreement. A box is no longer ticked for it, except where our phone app still shows one.",
};
/**
 * The drafts of 28 December 2026 of the Payment Terms and the Host Agreement (plans/182-a-hosts-own-currency.md,
 * part 14): what holds when a host's prices are in the currency of her own country, which the founder's switch
 * still keeps closed. Until now both documents said that every price, charge, refund and fee is in US dollars,
 * that Stripe's 2% for an exchange is in the fee of a host of section 21, that a collection costs 25 cents, that a
 * member resumes "at the price you had", and that a tip's fee is one rate whatever the card. Every changed sentence
 * is true with the switch closed and with it open, and means for a price in US dollars what it meant. The one
 * change for a US-dollar tip (no more than 1.5% of it on top with a card from outside the United States) is in
 * before the founder's other switch, `tipCardFee`, is opened. The versions before these were online as drafts, so
 * these are new files. Named for the day they were added by UTC. A draft follows a draft: nothing was in force,
 * and nobody is emailed.
 *
 * The Host Agreement's draft was corrected in place the same day, before it was ever online (the founder, 28
 * December 2026): section 7.1 no longer limits a host to one collection in any 24 hours.
 *
 * The Host Agreement of this day also names the 25 cents of a collection the "payout fee" (the founder, 28 December
 * 2026: "collection charge" sounds like collecting a debt). This draft had not been online yet (the live site
 * ended at the drafts of 26 December), so it was corrected in place. The drafts before keep the old name, and so do
 * the notes on them in this file.
 */
const OWN_CURRENCY_PAYMENT_TERMS: DocumentVersion = {
  version: "2026-12-28",
  effectiveFrom: "2026-12-28",
  addedOn: "2026-12-28",
  draft: true,
  summary:
    "New section 1.3a, and section 1.3: where we let a host set prices in the currency of the host's own country (the Australian dollar, for a host in Australia), you are charged and refunded in the currency you were shown when you agreed, and a rough figure in another currency beside a price is an estimate only. New section 10.13: a membership is not renewed in another currency; you join again at the new price. Section 11.5: a tip's payment fee can be up to 1.5% of the tip more when your card was issued outside the United States, and for a tip in the host's own currency it is set by the card you pay with.",
};
const OWN_CURRENCY_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-28",
  effectiveFrom: "2026-12-28",
  addedOn: "2026-12-28",
  draft: true,
  summary:
    "New section 21.8b, to which sections 6.1, 7.5, 21.2 to 21.5, 21.8a and 21.9 now point: where we let you set your prices in the currency of your own country (the Australian dollar, for a host in Australia), you are paid in it with nothing exchanged, the payment processing fee is Stripe's price without its 2% for an exchange, and a collection costs 0.25% plus 25 Australian cents in place of 25 cents. Throughout, what the drafts before called the \"collection charge\" is called the \"payout fee\"; nothing about it changed but its name. New section 10.8: a membership is not renewed in another currency. Sections 6.3 and 21.4: a tip's payment fee can be up to 1.5% of the tip more when the customer's card was issued outside the United States. Section 7.1: you can collect whenever more than 25 cents is ready, no longer only once in any 24 hours; each collection carries the payout fee.",
};
/**
 * The draft of 29 December 2026 of the Host Agreement: a host does not choose the currency of her prices (the
 * founder, 28 December 2026: "do native currency only", "No switch at all"; plans/182-a-hosts-own-currency.md, "No
 * choice of a currency"). Section 21.8b of the draft before said "You have the choice only while…" and was online,
 * so this is a new file; only that section's first paragraph differs. A draft follows a draft: nothing was in
 * force, and nobody is emailed.
 */
const NO_CURRENCY_CHOICE_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-29",
  effectiveFrom: "2026-12-29",
  addedOn: "2026-12-29",
  draft: true,
  summary:
    "Section 21.8b: you do not choose the currency of your prices. They are in the currency of your own country where we had opened it for your country when you made your host profile (today only the Australian dollar, for a host in Australia), and in US dollars otherwise. The currency stays as it is unless you change your country. The version before said you could choose until your first request.",
};
/**
 * The drafts of 30 December 2026 of the Host Agreement and the Payment Terms: every host country's own currency
 * (the founder, 28 December 2026: "build it for all the countries"; plans/189-every-host-countrys-own-currency.md).
 * Every host outside the United States and Hungary is now paid in her own name, which is what lets a payment be in
 * her own currency, so section 21 of the Host Agreement is for every country but those two and names every
 * country's fee, and the amounts of both documents are given for every currency. Both drafts before were online,
 * so these are new files, named for the first day that was not taken. A draft follows a draft: nothing was in
 * force, and nobody is emailed.
 */
const EVERY_CURRENCY_PAYMENT_TERMS: DocumentVersion = {
  version: "2026-12-30",
  effectiveFrom: "2026-12-30",
  addedOn: "2026-12-30",
  draft: true,
  summary:
    "Section 1.1a: only for a host in the United States or Hungary is the payment made in Connect's name; for a host in any other country it is made in the host's own name. Section 1.3a: a host's prices can be in the currency of any country where a host can be based, except the Japanese yen and the Hungarian forint, and the smallest charge and the amounts of a tip are given for each currency. Section 11.5: the fee of a tip in euros is given as an example beside the Australian one.",
};
const EVERY_CURRENCY_HOST_AGREEMENT: DocumentVersion = {
  version: "2026-12-30",
  effectiveFrom: "2026-12-30",
  addedOn: "2026-12-30",
  draft: true,
  summary:
    "Section 21 is now for every host outside the United States and Hungary, not for six countries only: the customer's card is charged in your own name, and your earnings wait in your own Stripe account. Section 21.3 lists the fee for a price in US dollars for every country. Section 21.8b: your prices are in the currency of your own country in every country of section 21 but Japan; it lists each country's payment processing fee and payout fee in that currency, and the amounts of this agreement in each currency; if you change your country, you set your new price in the currency of the new country, and between two countries with the same currency your prices stay. Sections 3.8, 10.8, 21.5 and 21.9 follow. New section 2.1b: by accepting this agreement you also agree to the Identity Check Notice, for each identity check you start as a host. No line about the notice stands beside the buttons that start a check any more, unless the notice has changed since you accepted this agreement, and Stripe asks you again on its own page before it takes any picture. Section 6.1: you set your price per hour; a quarter of it is your price for each 15 minutes, a price per hour that cannot be divided by four to the cent is taken as the nearest one that can, and the highest top price for one host is given per hour (US $10,000.00). Section 10.1: your member price is set per hour in the same way.",
};
/**
 * The Identity Check Notice is accepted with the Host Agreement (the founder, 29 December 2026: "take them off";
 * plans/176-two-steps-to-start.md, "The notice's line leaves the host's buttons"). The small line "By continuing
 * you agree to the Identity Check Notice." stood under every button of hers that starts an ID check. Now the Host
 * Agreement's new section 2.1b names the notice, and accepting the agreement accepts the notice too. That section
 * was added in place to the draft of 30 December, which had never been online. The notice and the Privacy Policy
 * said the notice is linked beside every such button, and both had been online: new files, drafts of 30 December.
 * A draft follows a draft: nothing was in force, and nobody is emailed.
 */
const WITH_HOST_AGREEMENT_ID_NOTICE: DocumentVersion = {
  version: "2026-12-30",
  effectiveFrom: "2026-12-30",
  addedOn: "2026-12-30",
  draft: true,
  summary:
    "The opening and section 6: a host now agrees to this notice by accepting the Host Agreement (its section 2.1b), for each identity check started as a host; anyone else agrees, as before, by pressing a button that starts a check, beside which the notice is linked. You agree to a version of the notice once, and to a changed notice before your next check. Stripe asks again on its own page before it takes any picture. Section 1: for a new check the notice is linked beside the button only if you have not agreed to the version then in effect.",
};
const WITH_HOST_AGREEMENT_PRIVACY: DocumentVersion = {
  version: "2026-12-30",
  effectiveFrom: "2026-12-30",
  addedOn: "2026-12-30",
  draft: true,
  summary:
    "Section 3, the table's line for the identity check: a host gives the consent to it by accepting the Host Agreement, whose section 2.1b names the Identity Check Notice; anyone else, and a host after the notice has changed, gives it by pressing a button beside which the notice is linked or named. Nothing else changes.",
};
/**
 * The first Host Agreement whose text names the Identity Check Notice (section 2.1b). Accepting an earlier one says
 * nothing about the notice, so no line for the notice is written with it (src/legal/accept.ts, `hostingLines`).
 */
export const HOST_AGREEMENT_NAMES_NOTICE_FROM = "2026-12-30";
/**
 * The second legal review, of 23 December 2026 (docs/legal/lawyer-review-2026-12-23/): every point of
 * docs/for-the-lawyer.md was researched again at the source (the laws, the regulators, the courts, and how
 * comparable companies word the same things), and seven documents were brought up to what the app does today and
 * made firmer. The Face Check Notice needed no change. A draft follows a draft, so each takes effect on the day it
 * is named for: nothing was in force. The Privacy Policy's is named for 25 December, because 23 and 24 December
 * were taken.
 */
const SECOND_REVIEW: Record<Exclude<DocumentName, "face-check-notice">, string> = {
  "terms-of-service":
    'We corrected sentences that no longer matched the app: how you accept (section 1.4), what a connected social account means (4.5), ending a call (7.5), reporting and blocking (9.1, 9.2) and which emails we send (15.2). We added what newer features need: a call now that starts with your camera on (7.1a), calendar entries (7.7), a host\'s notes and invitations (7a.1a), videos played by YouTube\'s player (13.2a), "Notify me" (15.4a), and a list of the main steps the Service takes by itself (9.3a). We also changed the rules on disputes and liability: the arbitration costs and the rule for many claims (20.3, 20.7, 20.8, 20.11), the time limit for claims (21.3), and the limits of our liability (16, 17, 19.2, 25.12). The app may be shown under another name than "Connect" (1.1). We also added what happens in cases the Terms did not cover: someone else gets into your account or you lose your sign-in (3.2 to 3.3a), the Service is interrupted while a time limit runs (4.10), what we may do when we look into an account, answer a court or the police, or act on a report that turns out wrong (9.3b to 9.7), the Service or a part of it stops (24.2a), a user dies (24.4), a screen shows a plain mistake (25.16), and you bring us into your dispute with another user (19.4). The Terms now also apply to people who look at the website without an account (1.4a), section 8.2 also forbids payments that are not real and trading or threatening with ratings and reports, and recording a call stays forbidden also when the other person agrees (7.2). There is one limit of liability for all claims together, and it also protects the people and companies behind Connect (17.8). Money that is owed, to you or to us, is no longer under the one-year time limit (21.3). We no longer send an email about a coming change to these documents: a notice stands on the document\'s page at least 30 days before, and you are asked to accept the new version the next time you open the Service (15.1, 23.2 and 25.8). A change to the arbitration section can be rejected within 30 days after you accept the version that contains it (20.10).',
  "payment-terms":
    'We added what your card statement shows, how a booked call can be moved, what happens to your calls and your membership when a host is stopped from taking calls, and how a refund is paid when it cannot reach your card (sections 1.1a, 6.3a, 6.6, 9.6 and 10.11a). We brought the text up to date with how calls work today: a paid call now never has a fixed length, "End call now" ends a booked call at once with no second question, a call\'s price is rounded to the nearest cent, and a tip can be from US $2 to US $500 (sections 1.4, 3.2, 4, 4a, 6.1, 8 and 11.5). For memberships we added a host\'s offer of more or less time, the last minutes of a month paid partly by card, and the price you get when you resume (sections 10.7, 10.8 and 10.12). Section 12 now says more about the 14-day right for a call now, for a host who is a private person and for a membership. We also added what happens when money you owe cannot be taken from your card, when a charge or a refund went wrong, and when a bank decides a dispute for you although the charge was right: the amount stays owed (sections 4.4a, 9.6a, 9.7 and 14.1). Every time limit is counted by the Service\'s own clock (section 14.4), we may set limits on payments and have no duty to watch what you spend (section 1.7), and a change of these terms applies to the later months of a membership or a monthly contribution (section 15).',
  "community-rules":
    'Three sentences that sounded like a promise of safety now only describe the rules (the opening, rule 10 and the paragraph on reports). The rules now name posts and the videos Connect shows from your own accounts: rule 12 covers those videos, and a new rule 12a covers posts. "If someone breaks the rules" now says that the button in a call now reads "End call", and what to do where there is no "Report" link. "What we do about it" says how we tell a person which rule it is about. Recording a call or taking pictures of it is not allowed even when the other person agrees, and what you write to each other is private like what is said on a call. New in the rules: no asking for loans or gifts outside Connect, no prize draws, no passing on secrets that are not yours, no untrue statements that harm someone\'s name, and respect for the people who work for Connect. A report is not a way to get help in an emergency.',
  "host-agreement":
    'This version says more about how you are paid and what can be taken back: the fee now has two named parts, the "fee for hosting" and the "payment processing fee", with the same rates as before (sections 6 and 21), and sections 2.3, 8, 9.4 and 21.8 say what we may do in your Stripe account. It adds rules for things the Service now does: your videos and posts, your introduction video, and your page being handed to search engines and AI services (section 13), moving a booked call, invitations and notes, and calls now (section 4), offers of more or less member time (section 10). It also says more about what you may do with what you see of customers and followers (section 15), about being self-employed (section 3), about tax a law makes us collect (section 16.2a), and about accepting a new version with one button (sections 1.3 and 19.2). It now also says what happens to your money in unusual cases: when a bank or Stripe holds it, when a payment is never taken or turns out not to be real, when a court or another person claims it, and when you owe money back (sections 5.4a, 5.5a, 7.3, 7.4a, 9.3 to 9.4b). It adds rules on your name and handle (2.4b), on people who help you with your page (15.2c), on how we may use your name and photo to make you known (13.2), and on payment taken outside Connect (14.4, 14.5). If you live in the United States you have 30 days from first accepting this agreement to opt out of arbitration for hosting (19.1). A change of this agreement leaves the price, the cancelling rule and the refund rules of an earlier call as they were; everything else follows the new version (19.2). We no longer send an email about a coming change to this agreement or to our fees: a notice stands on this agreement\'s page at least 30 days before (6.7 and 19.2). People can ask you for a call once your calendar is set up; to accept a paid one you also need a payout account that Stripe has approved (2.1).',
  "privacy-policy":
    'We have brought this policy up to date with what the Service does today. It now describes YouTube\'s player and what Google learns from it (new section 4.5 and section 12), the calendar files in our emails and the "Add to calendar" button (sections 2.2 and 4.1), a host\'s notes, reminders and "Follow up" (section 6), and what a host sees about the people they talked with (section 4.1). What a host sees of their own numbers there now covers the last 30 days; it was 28, and we keep the numbers behind it no longer than before. A change to this policy that matters to you is told by a notice on the Service, no longer by email (section 13). It says more plainly that your information is kept in the United States (section 5), who else may receive a record (section 4.4), and that you can object and complain to us (sections 9.2 and 9.3). Nothing in it asks for your agreement: it is a notice. It also says what happens to information in rarer cases: a request from a court or an authority, a request from someone who is not the account\'s owner, a person who has no account (section 9.2a), a child, and a sale of the Service. It says more exactly what we cannot delete or hand over, that our staff may read a conversation without a report where a court orders it or to protect a person from serious harm, and that private things you choose to write are stored and shown like your other words. It names three more uses: fixing faults, counting in a way that names nobody, and collecting money that is owed.',
  "copyright-policy":
    "This policy now covers videos that Connect shows from a person's own YouTube channel: the opening, section 1 (what a notice must name), section 2 (on a complete notice we take our link off Connect; the video itself stays at the network) and section 4 (such a notice counts like any other toward closing an account). Section 6 adds a second way to ask us to look again, and says where a host reads the reasons for a text post we took down. Only a notice sent to our copyright agent counts as a copyright notice, and we may pass a notice or a complaint on to the person it is about. Closing an account for repeated copying follows the person. The policy says how we handle notices and is not a promise to act in a particular way or by a particular time; the steps European law sets are in section 6.",
  "identity-check-notice":
    "Section 7 now says that, when you ask for deletion or withdraw your consent, we may also have to keep the scrambled mark of your ID in the cases section 5 names. It says that the mark rests on our legitimate interest in one ID being linked to one account, not on your consent, and that you can object. We may ask for the check again, and a false or borrowed document can close the account. Section 4 now says that Stripe is also responsible in its own right for what it collects, as the Privacy Policy says. An account that we closed keeps the mark of its ID (section 5). Section 3a says more exactly which pictures pass through our server during a face check. The notice is now linked beside every button that starts a check, and no box is ticked any more: by pressing the button you agree to the notice and promise that the check is your own (the opening and section 6).",
};
// The Privacy Policy's version of this review (2026-12-25) was corrected in place on 24 December 2026: "the last 30
// days" where it said 28, with the graph (plans/161-post-results.md, "30 days in place of 28"). It had never been
// online, so nobody had been shown it. The same day, and for the same reason in place, the Terms of Service and the
// Host Agreement of this review (2026-12-23) and that Privacy Policy stopped promising an email about a coming
// change (plans/46-agreements-live.md, "No email about a coming version").
const secondReview = (name: keyof typeof SECOND_REVIEW, version = "2026-12-23"): DocumentVersion => ({ version, effectiveFrom: version, addedOn: "2026-12-23", draft: true, summary: SECOND_REVIEW[name] });

/**
 * The drafts of 31 December 2026: the points added to docs/for-the-lawyer.md since the review of 23 December 2026
 * (sections 119 to 149) were read against the newest drafts. Most of them had been written into the documents by
 * the change that raised them. These five drafts add what was still missing; section 150 of that file lists every
 * sentence and says which choices were the builder's. The drafts before had been merged, so these are new files,
 * named for the first day that was not taken. A draft follows a draft: nothing was in force, and nobody is emailed.
 */
const THIRD_REVIEW = {
  "terms-of-service":
    'Section 7.5: in a booked call "End call now" ends it for both only while the other person is in the room or has been in it since the booked start; otherwise you can only leave. Section 7a.1a: a host may add a few words of their own to an invitation to a membership, to its pause and to its end. Section 9.3a: a report that someone else took a call is counted apart, and a member\'s month is not started when the host\'s calendar has no room. Section 20.10 says which arbitration section holds if you reject a change. Section 23.2: a call that is running when a new version starts, and how a new Copyright Policy is announced.',
  "payment-terms":
    'Section 1.3a: a host does not choose the currency of their prices, and the rough figure in another currency is worked out from the European Central Bank\'s reference rates. Section 1.4: one price may be shown per call, by the minute or by the hour. Section 10: the join page shows the main rules in short and these terms hold the rest (10.2); what "70% off" means (10.8); the message about an ended membership (10.10); and a new section 10.11b on a month that does not start because the host\'s calendar has no room. Section 12.2: how to use the 14 days for a call where the law gives them.',
  "community-rules":
    'The rules also hold for the few words sent with a request, an answer, an invitation, or the pause or end of a membership, and the page says how to report them. In a booked call "End call now" ends it for both only while the other person is in the room or has been in it since the booked start.',
  "host-agreement":
    'Section 2.4a: what the form\'s answers "As an individual" and "As a business" mean, and that the answer and a business\'s own details are yours to give. Section 6.4: the payout fee is a fixed fee of ours for each collection, however often you collect (7.1). Section 10.7: the few words you may send a member or an invited person are your own. Section 13.8: a page set to "Unlisted". Smaller additions in sections 2.2, 2.4b, 6.6, 7.2, 17.2a, 21.8 and 21.8b.',
  "privacy-policy":
    'Section 2.2: our staff may write notes about an account, and you can ask for a copy; for a host, whether a notice about an automatic refund was shown on the home page; a guess of your country to show a rough figure in your own currency, which is not stored. Section 2.3: the few words a host sends with a membership. Section 3: the check whether a host\'s calendar has room for a member\'s month is made without a person. Section 4.2: who our staff are. Section 4.4: a page set to "Unlisted". Section 7: how long the notes are kept. Added on 1 January 2027, before this draft was shown to anyone: for a host, when the choice "Only people who have confirmed their ID" was offered after two blocks or reports (sections 2.2 and 7); and in sections 2.3 and 3, that we read but do not keep Stripe\'s reason for an identity check that did not pass, that a check Stripe will not run because of a person\'s age is kept as that one fact, and that the Service starts no further check after three tries. Also corrected on 1 January 2027, before this draft was shown to anyone (sections 2.1, 2.3, 3 and 4.1): the newest public videos of a connected YouTube channel are shown to the hosts you book from the moment you connect the channel, until you switch that off with "Show my YouTube videos"; before, this was off until you switched it on.',
} as const;
const thirdReview = (name: keyof typeof THIRD_REVIEW): DocumentVersion => ({ version: "2026-12-31", effectiveFrom: "2026-12-31", addedOn: "2026-12-31", draft: true, summary: THIRD_REVIEW[name] });

/**
 * The identity check's new rules (plans/200-confirm-id-where-you-book.md; docs/for-the-lawyer.md, section 151): a
 * try is a check Stripe ran, three tries, Stripe's reason for a "no" is read and not kept, and a check Stripe will
 * not run because of a person's age is kept as that one fact. The notice of 30 December had been online, so this is
 * a new file, named for the day it was added. A draft follows a draft: nothing was in force, and nobody is emailed.
 * The same day the Privacy Policy's draft of 31 December, which had never been online, got the same points in place
 * (its summary says so). Section 156 of docs/for-the-lawyer.md lists every sentence.
 *
 * The same day, before this draft was shown to anyone, its section 7 stopped saying "we will tell you whether
 * another way to confirm who you are is available": the founder decided that there is none (section 156, part E).
 */
const TRIES_AND_AGE_ID_NOTICE: DocumentVersion = {
  version: "2027-01-01",
  effectiveFrom: "2027-01-01",
  addedOn: "2027-01-01",
  draft: true,
  summary:
    "Section 1: you have three tries, and a try is a check that Stripe ran and answered; opening Stripe's page and leaving it uses none, nor does a check whose ID number we could not read or one our staff set aside. Stripe checks nobody who is younger than the age at which a person becomes an adult where they live, and the Service then starts no further check. Section 3: where a check did not pass, Stripe tells us its reason; we read it to tell you what to do and do not keep it, except the one fact that Stripe would not check a person because of their age. If Stripe gives us a date of birth for such a check we use it for the same age check, and an identity check pauses an account only when a full date of birth shows that the person is under 18. Section 7: what to do when your tries are used up or Stripe will not check your ID; and Connect offers no other way to confirm who you are than this check.",
};

export const DOCUMENTS: Record<DocumentName, { title: string; path: string; versions: DocumentVersion[] }> = {
  "terms-of-service": {
    title: "Terms of Service",
    path: "/terms",
    versions: [
      ...second(`Section 7.2: ${ONE_PICTURE} Not for a report about someone under 18 or about nudity or sexual content. Only our staff see it, and it is deleted 30 days after the report is closed.`),
      review(REVIEW["terms-of-service"]),
      sixMonths("Section 7.2: a picture sent to us with a report is now deleted 6 months after the report is closed. It was 30 days."),
      OPEN_CASE_TERMS,
      ID_BEFORE_CALL_TERMS,
      PAY_AFTER_TERMS,
      SELLER_UNDER_DETAILS_TERMS,
      RESERVE_TERMS,
      HOSTS_SEE_ACCOUNTS_TERMS,
      secondReview("terms-of-service"),
      HOLD_TERMS,
      thirdReview("terms-of-service"),
    ],
  },
  "payment-terms": { title: "Payment Terms", path: "/payment-terms", versions: [...first(), review(REVIEW["payment-terms"]), PAY_AFTER_PAYMENT_TERMS, TIP_FEE_PAYMENT_TERMS, SAVED_CARDS_PAYMENT_TERMS, BLOCK_CANCELS_PAYMENT_TERMS, CALL_NOW_CARD_PAYMENT_TERMS, KNOWN_CARD_PAYMENT_TERMS, secondReview("payment-terms"), STAND_IN_MONEY_PAYMENT_TERMS, OWN_CURRENCY_PAYMENT_TERMS, EVERY_CURRENCY_PAYMENT_TERMS, thirdReview("payment-terms")] },
  "community-rules": { title: "Community Rules", path: "/rules", versions: [...second(`Rule 7: ${ONE_PICTURE}`), review(REVIEW["community-rules"]), secondReview("community-rules"), thirdReview("community-rules")] },
  "host-agreement": { title: "Host Agreement", path: "/host-agreement", versions: [...second(`Section 4.8: ${ONE_PICTURE} A customer may send us such a picture of a call with you.`), review(REVIEW["host-agreement"]), SILENT_HOST_AGREEMENT, SILENT_HOST_CHARGE, CLOSED_ACCOUNT_CHARGE, ID_BEFORE_CALL_HOST_AGREEMENT, OWN_COUNTRY_CHANGE, SIX_COUNTRIES_HOST_AGREEMENT, PAY_AFTER_HOST_AGREEMENT, FOLLOWERS_HOST_AGREEMENT, MISSED_CALLS_HOST_AGREEMENT, FOLLOWER_HOST_PAGE_HOST_AGREEMENT, SELF_EMPLOYED_HOST_AGREEMENT, TIP_FEE_HOST_AGREEMENT, HOSTS_SEE_ACCOUNTS_HOST_AGREEMENT, KNOWN_CARD_HOST_AGREEMENT, AWAY_PAUSE_HOST_AGREEMENT, secondReview("host-agreement"), STAND_IN_MONEY_HOST_AGREEMENT, NO_TICK_HOST_AGREEMENT, OWN_CURRENCY_HOST_AGREEMENT, NO_CURRENCY_CHOICE_HOST_AGREEMENT, EVERY_CURRENCY_HOST_AGREEMENT, thirdReview("host-agreement")] },
  "privacy-policy": { title: "Privacy Policy", path: "/privacy", versions: [...third("A picture you add to a report: what it is, that only our staff see it, and that it is deleted 30 days after the report is closed. And that our staff may look at a host's ID picture at Stripe when a customer reports that someone else took that host's call.", "Section 4.2 and \"Face data\": a host about whom a report that someone else took a call is open is asked for a face check before each call. Amazon Web Services does it for us, with the host's consent, and nothing of it is kept but one line for each check. Section 4.3 names Amazon Web Services."), VISITS_DRAFT, review(REVIEW["privacy-policy"]), sixMonths("A picture you add to a report is now deleted 6 months after the report is closed. It was 30 days (the short version at the top, and section 7)."), SILENT_HOST_PRIVACY, OPEN_CASE_PRIVACY, ONE_ID_PRIVACY, PAY_AFTER_PRIVACY, FOLLOWERS_PRIVACY, FOLLOWER_HOST_PAGE_PRIVACY, FACEBOOK_SIGN_IN_PRIVACY, EMAIL_THROUGH_AMAZON_PRIVACY, SAVED_CARDS_PRIVACY, CUSTOMERS_CONNECT_PRIVACY, HOSTS_SEE_ACCOUNTS_PRIVACY, TIME_WAITS_PRIVACY, UNFOLLOW_ON_HER_PAGE_PRIVACY, POST_RESULTS_PRIVACY, CUSTOMER_VIDEOS_PRIVACY, QUIET_HOST_PRIVACY, secondReview("privacy-policy", "2026-12-25"), HOLD_PRIVACY, WITH_HOST_AGREEMENT_PRIVACY, thirdReview("privacy-policy")] },
  "copyright-policy": { title: "Copyright and Content Complaints Policy", path: "/copyright", versions: [...first(), review(REVIEW["copyright-policy"]), secondReview("copyright-policy")] },
  "identity-check-notice": { title: "Identity Check Notice", path: "/identity-notice", versions: [...third("Section 3: our staff may look at a host's ID pictures at Stripe when a customer reports that someone else took a call of that host. Section 6: before the check you tick a box that you are doing it yourself, with your own ID.", "New section 3a: the face check before a call, for a host about whom a report that someone else took a call is open. Amazon Web Services does it for us; nothing of it is kept but one line for each check. Section 5: our rule for destroying face data."), review(REVIEW["identity-check-notice"]), ID_BEFORE_CALL_NOTICE, ONE_ID_NOTICE, secondReview("identity-check-notice"), ONE_FACE_CHECK_ID_NOTICE, WITH_HOST_AGREEMENT_ID_NOTICE, TRIES_AND_AGE_ID_NOTICE] },
  /** The short notice beside the box that is ticked before a face check (plans/62-stand-in-hosts.md, part 4, decision 34). The consent is a line for this document. */
  "face-check-notice": { title: "Face Check Notice", path: "/face-check-notice", versions: [{ version: "2026-11-30", effectiveFrom: "2026-11-30", addedOn: "2026-11-30", draft: true, summary: "" }, review(REVIEW["face-check-notice"]), ONE_FACE_CHECK_NOTICE] },
};

export function isDocumentName(name: string): name is DocumentName {
  return (DOCUMENT_NAMES as readonly string[]).includes(name);
}

/** The start of a version's day, as a moment. */
export const dayOf = (day: string): Date => new Date(`${day}T00:00:00.000Z`);

/** The versions of a document, oldest first. */
export function versionsOf(name: DocumentName): DocumentVersion[] {
  return [...DOCUMENTS[name].versions].sort((a, b) => dayOf(a.effectiveFrom).getTime() - dayOf(b.effectiveFrom).getTime());
}

export function findVersion(name: DocumentName, version: string): DocumentVersion | null {
  return DOCUMENTS[name].versions.find((v) => v.version === version) ?? null;
}

/** The version in effect at this moment: the newest whose day has come. */
export function currentVersion(name: DocumentName, now: Date): DocumentVersion {
  const due = versionsOf(name).filter((v) => dayOf(v.effectiveFrom).getTime() <= now.getTime());
  // Every document's first version is in effect from the day the document exists.
  return due[due.length - 1] ?? versionsOf(name)[0];
}

/** The next version whose day has not come, or null. */
export function comingVersion(name: DocumentName, now: Date): DocumentVersion | null {
  return comingVersions(name, now)[0] ?? null;
}

/**
 * Every version whose day has not come, the nearest first. The document's page announces each of them: it is the
 * only announcement there is (nobody is emailed), so a second change planned behind the first is said from the
 * day it is added, not only once the first has taken effect.
 */
export function comingVersions(name: DocumentName, now: Date): DocumentVersion[] {
  return versionsOf(name).filter((v) => dayOf(v.effectiveFrom).getTime() > now.getTime());
}

/** The three documents everyone accepts when finishing sign-up. Their versions make up the stamp on a person's line. */
export const GENERAL_DOCUMENTS = ["terms-of-service", "payment-terms", "community-rules"] as const satisfies readonly DocumentName[];
/** What a host accepts on top. */
export const HOSTING_DOCUMENTS = ["host-agreement"] as const satisfies readonly DocumentName[];

export type Occasion = "sign_up" | "hosting";
export type AgreementToAccept = { name: DocumentName; title: string; version: string; draft: boolean; /** The address of exactly this version. */ href: string };

/** The address of one version of a document, so that a link beside a button leads to the text that button accepts. */
export function versionHref(name: DocumentName, version: string): string {
  return `${DOCUMENTS[name].path}?version=${encodeURIComponent(version)}`;
}

/**
 * Which documents, in which versions, a person is asked to accept at this moment. The website
 * and the phone app both ask this one function, so they can never ask for different things.
 */
export function agreementsToAccept(occasion: Occasion, now: Date): AgreementToAccept[] {
  const names: readonly DocumentName[] = occasion === "sign_up" ? GENERAL_DOCUMENTS : HOSTING_DOCUMENTS;
  return names.map((name) => {
    const v = currentVersion(name, now);
    return { name, title: DOCUMENTS[name].title, version: v.version, draft: v.draft, href: versionHref(name, v.version) };
  });
}

/**
 * The short stamp kept on a person's own line (`user.termsVersion`): the versions of the three
 * general documents they hold. The gate compares it with this, as it compared a constant before.
 * Only these three are in it: a new Host Agreement or privacy policy sends nobody back to the
 * welcome step.
 */
export function generalStamp(now: Date): string {
  return GENERAL_DOCUMENTS.map((name) => `${name}@${currentVersion(name, now).version}`).join("|");
}
