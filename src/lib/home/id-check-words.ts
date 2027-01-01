/**
 * The sentences of the identity check ("Verify who I am"): its own page on the website and its screen in the
 * phone apps, the two pages Stripe sends a person back to, and the line a host reads where a button would be
 * until she has passed (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3g; the area "id-check").
 *
 * A host and a customer read the same sentences, each in their own language: a host must pass before her first
 * call, a customer when a host only takes calls from people who have.
 *
 * Not here, on purpose:
 *  - "Verify who I am", the page's name and the words of every way to it: the request box already says it
 *    (`BOOKING_WORDS.confirmId.button`, the area "booking"), and a sentence stands once.
 *  - "My account" (the area "frame") and the apps' "Continue" (the area "sign-in"): the same.
 *  - What a person agrees to before a check is started (the sentence above the button, the box that is ticked,
 *    the button itself): the area "id-check-terms", src/lib/safety/identity-words.ts.
 *  - What the server refuses with: the area "id-check-refusals", in that file too.
 *  - The Identity Check Notice, its name and its text: a legal document, English for good.
 *  - The emails about the check: part 5 of the plan.
 *
 * `{app}`: the app's name. `{tries}`: how many checks a person may start, which the sentence counts itself.
 * `{left}`: how many of them are left. `{notice}`: the notice's own name.
 *
 * Sentences only. The functions that pick and fill one are in src/lib/safety/identity-words.ts.
 *
 * In this folder, importing nothing, because the phone app reads it too (mobile/metro.config.js).
 */
export const ID_CHECK_WORDS = {
  // The page "Verify who I am", on the website and (sent by the server) in the phone apps.
  passed: "Done. Your identity is confirmed.",
  /**
   * Why, and what she does next (the founder, 25 December 2026, in his words but for "you" in the place of his
   * "I": most people do not know what Stripe is, so the sentence says what it is here). The marked word opens Stripe's own page about its ID check
   * (`STRIPE_ID_HELP`).
   */
  what: "To confirm who you are and that you are 18 or older, follow <stripe>Stripe</stripe>'s identity confirmation steps.",
  /** In the phone apps, which ask again by themselves. (The website has its waiting screen: `verifying`.) */
  pending: "Your last check is still being looked at. This usually takes a minute or two.",
  /**
   * While Stripe is looking at a check (the founder, 31 December 2026; plans/200-confirm-id-where-you-book.md,
   * decision 6): the two lines of the waiting screen, and of the box on a host's page. Nothing to press: the
   * screen moves on by itself.
   */
  verifying: "Stripe is verifying…",
  verifyingHow: "This may take 1 to 2 minutes.",
  /** In their place once the screen has asked for three minutes and stops asking. */
  verifyingLong: "This is taking longer than usual. You can come back later.",
  /**
   * In green above the form for a request, for someone who has just come back from the check and passed (decision
   * 5; his was "My identity is confirmed."; a sentence keeps "you").
   */
  confirmed: "Your identity is confirmed.",
  /**
   * Why the last check did not go through, where Stripe says so and the person can do something about it (decision
   * 7, rule 3), each in the place of `backNotThrough`.
   */
  why: {
    expired: "Your ID has expired. Please use one that is still valid.",
    selfie: "Your selfie did not match the photo on your ID. Please try again.",
    kind: "This ID cannot be checked. Please use a passport, a driving licence or an ID card.",
  },
  noTries: "You have used all {tries, plural, one {# try} other {# tries}}. Please write to us.",
  /**
   * In its place for someone Stripe will not check because of their age (plans/200-confirm-id-where-you-book.md,
   * rule 4; the founder, 31 December 2026). Stripe checks nobody under the age of majority where they live, which
   * is 19 or 21 in some places: so the sentence does not say "under 18".
   */
  ageRefused: "Stripe cannot check your ID. Please write to us.",
  /** Over the notice while it is a draft: its own name, and that it is one. */
  noticeDraft: "{notice} (draft, not in force yet)",
  /** The link beside the notice's name. */
  noticeOpen: "open it on its own page",
  /** Beside the button: "2 of 3 tries left". */
  tries: "{left} of {tries, plural, one {# try} other {# tries}} left",
  small: "Hosts you ask for a call can see that your ID is confirmed. They never see your ID, your photos or the name on it.",
  /** A check could not be started, for a reason that is not the person's to read. */
  notStarted: "The check could not be started. Please try again.",

  // One ID, one account (plans/86-one-id-one-account.md): what the page says about a check that was refused for its ID.
  /** The ID is linked to another account that can still be used (decision 6). No account and no address is shown. */
  sameId: "This ID is already linked to another {app} account. One person can have one account. We have sent an email to that account's address, so you can find it. If you cannot use that account, write to us.",
  /** The same, when the other account is closed or deleted: there is nobody to email and nothing to sign in to. */
  sameIdGone: "This ID cannot be used for a new {app} account. If you think this is a mistake, write to us.",
  /** The ID's number could not be read (decision 17). */
  unreadable: "We could not read the number on this ID. Please try again, or use another ID (a passport, a driving licence or an ID card). This did not use up one of your tries.",

  // What only the website's page says: the way back to the page the person came from.
  // ("Continue where I was" stood here until plans/200: someone who has passed is sent back at once.)
  backWhere: "Back to where I was",

  // Back from Stripe's pages, on the website: what the page "Verify who I am" then says at its top.
  // ("Thank you. Your identity is confirmed." travelled in the address until plans/200: the page says `passed` by itself.)
  /** Under the page's title while the newest check Stripe ran did not go through, when Stripe gives no reason to say (`why`). */
  backNotThrough: "The check did not go through. You can try again.",
  backNotRead: "We could not read the result from Stripe just now. Please reload this page in a minute.",

  // Back from Stripe's pages for someone who did the check from the phone app: one page of the website, in the phone's browser.
  done: {
    /** The name on the browser's tab. */
    tab: "Back to {app}",
    title: "Thank you",
    words: "Return to the {app} app to see where your check stands. You can close this page.",
    button: "Return to the {app} app",
  },

  // For a host who has not passed yet (plans/82-id-check-before-the-first-call.md): the line where a button would be,
  // or beside something greyed out. The way to the check beside it reads "Verify who I am" (see above).
  needed: {
    /** In the place of the Accept button. */
    toAccept: "Confirm who you are to accept this request.",
    /** Under a switch or a form that is greyed out. */
    toUse: "Confirm who you are to use this.",
    /** Stripe is still looking at her check. (One she opened and did not send in is not said: the button stands there again, plans/200.) */
    pending: "Your ID check is not finished yet.",
    noTries: "You have used all {tries, plural, one {# try} other {# tries}} of the ID check. Please write to us.",
    /** The check's own page says where it stands, and lets her start again if she left it unfinished. */
    buttonPending: "See where my check stands",
  },

  // What only the phone apps say, on their own screen for the check.
  app: {
    /** The button was pressed with the box above it not ticked. */
    tickFirst: "Please tick the box first.",
    notOpened: "The page for the check could not be opened on this phone. Please try again.",
  },
} as const;

export type IdCheckWords = typeof ID_CHECK_WORDS;

/**
 * Stripe's own page for people who are asked to confirm their ID ("Stripe Identity FAQ", read on 25 December
 * 2026): what the word "Stripe" opens on "Verify who I am". Fixed here, so that the phone apps open this address
 * and no address a server sends.
 */
export const STRIPE_ID_HELP = "https://support.stripe.com/questions/stripe-identity-faq";
