/**
 * The shapes of what the server answers to the phone app (plans/45-phone-apps/01-the-door.md).
 *
 * This file imports nothing, on purpose: the app reads it as types only, from where it is, so
 * that an answer changed here without the app being changed fails the app's type check.
 */

/** Why the door refused. Each comes with the sentence to show, written by the server. */
export type RefusalCode =
  /** The request did not come in the app's way (no app header, or a browser's marks). */
  | "not_the_app"
  /** This copy of the app is older than the oldest one the founder still allows. */
  | "update_needed"
  /** Nobody is logged in (also the answer for a closed account, which has no login left). */
  | "not_signed_in"
  /** Logged in, but the email address is not confirmed yet. */
  | "confirm_email"
  /** Logged in, but "18 or older" and the terms are not done (or the terms changed). */
  | "welcome_needed"
  /** The account is paused: it may look, but not start or join anything. */
  | "paused"
  /** The founder has switched this off for the apps. */
  | "switched_off"
  /** The thing does not exist, or not for this person. Never says which. */
  | "not_found"
  /** What was sent cannot be used as it is; the sentence says why. */
  | "not_valid";

export type Refusal = {
  error: {
    code: RefusalCode;
    message: string;
    /**
     * A page of the website where the person can put this right, which the app opens in the phone's browser. Sent
     * with one refusal only: no entry to a call before a face check ("/face-check?call=…", plans/62-stand-in-hosts.md,
     * part 4, decision 35).
     */
    page?: string;
  };
};

/**
 * Memberships in the apps: everything; or members may spend time already paid for and nothing
 * in the app can take a monthly payment; or nothing but seeing and cancelling one's own.
 */
export type AppMemberships = "on" | "use_only" | "off";

/** What is switched on for the apps right now. A thing that is off is also refused by the server. */
export type AppSwitches = {
  memberships: AppMemberships;
  tips: boolean;
  availableNow: boolean;
  /**
   * Messages between a host and a customer (plans/45-phone-apps/17b-messages-between-two-people.md,
   * decision 3). A copy of the app that finds no such field shows no Messages.
   */
  messages: boolean;
  /** "Delete my account" (plans/45-phone-apps/19): the button is shown only while this is on. A copy of the app that finds no such field shows no button. */
  accountDeletion: boolean;
};

/** Who is logged in, as the app needs it on opening. */
export type AppPerson = {
  id: string;
  name: string;
  email: string;
  timeZone: string | null;
  /** Only a yes or no. Why an account is paused is never sent: those words are typed by a person at Connect, and the app says where to read them. */
  paused: boolean;
  /** What stands between this person and the home page; null when nothing does. */
  next: "welcome" | null;
  /** Her host profile's state, or null for someone who never applied. */
  host: { status: string; hidden: boolean } | null;
};

/** The answer of GET /api/app/start. */
export type AppStart = {
  /** True when this copy of the app is too old: show "please update" and nothing else. */
  updateNeeded: boolean;
  switches: AppSwitches;
  /**
   * The name of the button that leads to "Delete my account" (plans/45-phone-apps/19), on the Account screen
   * and on the "18 and terms" step; null while deleting is switched off. A copy of the app that finds no such
   * field shows no button.
   */
  deleteAccountLabel: string | null;
  /** null when nobody is logged in. */
  me: AppPerson | null;
  /** The version of the terms in force, so the app can say which it is showing. */
  termsVersion: string;
  /** Where to write to Connect: shown to a paused person, and wherever the app says "write to us". */
  supportEmail: string;
  /**
   * The language this answer, and every other answer to this person on this phone, is said in
   * (plans/171-the-app-in-your-language.md): their own choice, else the first language of their phone that is
   * open, else English ("en", "de", "pt-BR"…). The app says its own screens in the same one, so a screen never
   * mixes two. A server from before the plan sends none, and the app stays in English.
   */
  language?: string;
};

/** One legal document as the "18 or older and terms" step shows it. */
export type AppAgreement = { name: string; title: string; version: string; href: string };

/**
 * A version of a legal document that is announced and not yet in effect, as the "18 or older and
 * terms" step says it above its button: which document, from which day ("2027-01-12"), whether it
 * is one the step accepts (the person is asked to accept the new version on its day) or one they
 * are only told about, the fixed sentence to show, and the words and the path of the link to that
 * version on the website. Never what the version changes: that summary is written freely for each
 * version, and is on the website's page behind the link.
 */
export type AppComingAgreement = { name: string; title: string; version: string; from: string; accepted: boolean; words: string; link: string; href: string };

/**
 * The answer of GET /api/app/sign-up (plans/112-sign-up-on-one-page.md): what the sign-up form shows above and on
 * its button. The tick's words, the sentence that stands right above the documents' names and names the button,
 * the button's words, and the three general documents in the versions in effect. The app sends the tick and the
 * documents' names and versions along with the sign-up, and the server writes the acceptance when it makes the
 * account. If they are no longer the ones in effect, the account is made all the same, and the welcome step asks.
 */
export type AppSignUpStep = {
  adult: string;
  sentence: string;
  /**
   * The whole sentence above the button, in the reader's language, as the website says it: the button's words
   * and each document's name in it, the place of each document marked ("…the <first>Terms of Service</first>
   * and the <second>Payment Terms</second>."). The app draws each marked place as that document, a link to its
   * exact version. Copies of the app from before plan 171 read `sentence` instead (the sentence's English
   * beginning) and list the documents under it. Null when no sentence names that many documents.
   */
  whole?: string | null;
  button: string;
  agreements: AppAgreement[];
};

/** The answer of GET /api/app/welcome: what the "18 or older and terms" step shows. */
export type AppWelcome = {
  /** True when this person has done the step already (the app then goes on). */
  done: boolean;
  /** True when she accepted an earlier version of the terms: the step says "we have updated our terms". Only older copies of the app read it; today's app shows the words below. */
  returning: boolean;
  /**
   * The step's own words, the same as on the website's page (plans/91): its title, the sentence under it, the
   * sentence that stands right above the documents' names and names the button, and the button's words. They
   * differ for a first sign-up, for new general terms, and for a host who is only asked for a new Host Agreement.
   */
  title: string;
  words: string;
  sentence: string;
  /** The whole sentence beside the button, with each document's place marked: see `AppSignUpStep.whole`. */
  whole?: string | null;
  button: string;
  /** Whether the tick "I am 18 or older" is asked for. Not for a host who is only asked for a new Host Agreement. */
  adult: boolean;
  /**
   * The documents this step accepts when it is finished (the general documents, the Host Agreement, or both: what
   * this person owes), each in the version in effect now, with the path of that exact version on the website
   * (plans/46-agreements-live.md, decision 7). The app shows their names beside its
   * button, each opening that path, and sends their names and versions back. The server writes nothing for a
   * request that does not name them, and answers "not_valid" when they are no longer the ones in effect: the app
   * then asks for the step again.
   */
  agreements: AppAgreement[];
  /** Always empty since plan 91: nothing is announced on this screen any more. The place stays for copies of the app that are already installed, which check that it is there. */
  coming: AppComingAgreement[];
  /** Her saved time zone, if she has one. */
  timeZone: string | null;
  /** Every time zone name the server accepts. Only older copies of the app read it: they showed a list to choose from. Today's app sends the phone's own zone and asks nothing. */
  timeZones: string[];
};

/** The answer of POST /api/app/welcome. */
export type AppWelcomeDone = { done: true };

/**
 * About the customer of a call, for the host of that call only. Decided on the server; a call a
 * person booked never has one. Never the customer's email, the name on an ID, or card details.
 */
export type AppAbout = {
  /** What the customer wrote when asking for the call; empty when they wrote nothing. */
  words: string;
  /** Only a yes or no. */
  idConfirmed: boolean;
  /** The customer has an active membership with this host. */
  member: boolean;
  /** How often the two have talked before. */
  callsBefore: number;
  /** When the last of those calls started; null when there was none. */
  lastCallAt: string | null;
  /** The host's own private note about this customer, or null. */
  note: string | null;
  /**
   * "We talked 7 times" (plans/164-we-talked.md, part 4). All four are left out by a server from before it, and an
   * app from before it reads none of them (it still draws `callsBefore`, `lastCallAt` and `note`).
   * `firstCallAt`: when the first of their calls started, for "Since March". `ownPhotoId`: her own photo, to stand
   * beside the customer's. `person`: the customer's mark on her "People I have talked to", when she has a
   * screen about them; null otherwise. `latestNote`: her note of their newest call that has one, with that call's
   * start; her lasting note (`callAt` null) when no call has one; null when she has written nothing.
   */
  firstCallAt?: string | null;
  ownPhotoId?: string | null;
  person?: string | null;
  latestNote?: AppLatestNote | null;
};

/** The note a host reads beside a coming call (plans/164, rule 8). */
export type AppLatestNote = { text: string; callAt: string | null };

/**
 * One call in a host's notes about a person (plans/164, rule 11). `id`: the call, as her other screens name it.
 * `hosted`: she was its host, so it has a note (`text`, null while she has written none) and the customer's own
 * words for it (`words`). A call where she was the customer has its day only.
 */
export type AppCallNote = { id: string; at: string; hosted: boolean; words: string | null; text: string | null };

/**
 * Her notes for each call with one person, the newest call first: the answer to GET /api/app/contacts/[key]/notes.
 * `max`: the longest a note may be. `paid`: "Sam supported me with $420.00 in total" (plans/164, rule 23), the sentence as the
 * screen prints it; null while nothing was paid and while the apps' tip switch is off (a tip is part of it), and a
 * server from before it sends none.
 */
export type AppCallNotes = { calls: AppCallNote[]; max: number; paid?: string | null };

/** One call as a list or a calendar shows it: the words and numbers for the person looking, never a whole record. */
export type AppCall = {
  id: string;
  startsAt: string;
  endsAt: string;
  minutes: number;
  /** A call now that is running and has no length (plans/152, part 3): the words to show in place of the minutes. Came with that plan: a server from before it sends none. */
  noLength?: string;
  /** The other person, as this person knows them: a host by the name on their page. */
  name: string;
  /** The other person's photo, when this person is handed one. Asked for by its id (GET /api/app/photos/…). */
  photoId: string | null;
  /** The accounts they have connected, when this host is handed them: by the rule of the photo (plans/132). Missing from an older server. */
  accounts?: AppShownAccount[];
  /** This person hosts the call. */
  hosting: boolean;
  /** Whether a row says "I host this call": only in a list of both kinds (21 December 2026). A server from before sends none: the row then goes by `hosting`. */
  sayHosting?: boolean;
  /** The room is open now. */
  open: boolean;
  /** The call is over. */
  finished: boolean;
  /** What a list says about the call's money. */
  payment: string;
  /**
   * What the call earned its host: only for a finished call this person hosted, once something of it is charged.
   * `line`: the row's sentence about it, whole, in the asker's language, "You earned $38.04" (plans/171, part 3,
   * piece 3s); a server from before sends none, and the row then shows the amount alone.
   * `currency`: the money the cents are in, sent only where it is not US dollars (plans/182, part 12); cents that
   * name no money are US dollars. The app adds the line over the calendar up in each money by itself.
   */
  earned?: { text: string; cents: number; soFar: boolean; line?: string; currency?: string };
  /** For a finished call this person hosted: part of its money is not settled yet. (Read by apps from before plans/95.) */
  moneyOpen?: true;
  /** For a call this person hosts: her share of what is held or booked for it and not charged yet, "scheduled" in the line over the calendar (plans/95-calendar-week-line.md). Only there while it is more than nothing. `currency`: as for `earned`. */
  scheduled?: { cents: number; currency?: string };
  /** Only ever on a call this person hosts that is not over. */
  about?: AppAbout;
};

/**
 * The answer of GET /api/app/calls?kind=coming|past&page=1: a person's calls a page at a time.
 * "coming": every call that is not over, the soonest first (also the ones far ahead, which the
 * home page does not load). "past": the calls that are over, cancelled, or ended with a report,
 * the newest first.
 */
export type AppCalls = {
  kind: "coming" | "past";
  serverNow: string;
  title: string;
  /**
   * `status`: "Cancelled" or "Ended" for a past call; null for a coming one.
   * `ownRating` (plans/69-home-page-in-order.md, choice T): for a past call, the stars this person gave it (1 to 5), or
   * "open" while they can still rate it; null otherwise, and for a coming call. Never what the other person gave.
   */
  calls: Array<AppCall & { status: string | null; ownRating: number | "open" | null }>;
  page: number;
  /** There is a further page (later calls, or older ones). */
  more: boolean;
  /** What to say when the page holds no call. */
  empty: string | null;
};

/**
 * The answer of GET /api/app/calls/[id]: one call's page before the call, for one of its two
 * people. Reading it only reads: where a hold at Stripe stands is asked with the step "pay-check".
 */
export type AppCallPage = {
  id: string;
  role: "customer" | "host";
  title: string;
  /** "(you are the host)" */
  roleWords: string;
  startsAt: string;
  endsAt: string;
  /** How the call is paid for: "Free call", "$20.00 per 15 minutes, up to $40.00", "paid from your membership, up to $40.00". */
  paidHow: string;
  /**
   * A call now that is paid for after the call (plans/85-call-now-pay-after.md): it has no booked end, so only its
   * start is shown, under this label ("Call now"). `endsAt` is then only where the call's time stands at the moment.
   */
  noLength?: { label: string };
  /**
   * About what is owed for such a call (decision 8), one line: for the host, that the customer's payment did not go
   * through; for the customer, that what he owes is still being worked out, or that he has paid it. While he owes,
   * the step to pay it is `pay` (state "pay"), also though the call is over.
   */
  owedNote?: string;
  /** The server's clock when this was put together: what the countdown counts from. */
  serverNow: string;
  /** "blocked": nothing can be done here. Its sentence says why: the payment is no longer in place, or the call's two people may no longer act (an account closed or paused, or a block between them), and then no pay step and no way into the room is offered. */
  state: "cancelled" | "ended" | "too_early" | "pay" | "host_waits" | "blocked" | "room";
  /**
   * The state's own sentence and a smaller one under it; null where the state has its own part below ("pay", "room").
   * One exception: in "room", the customer of a call paid by card reads here what is held on the card, until the
   * booked start ("$40.00 is held on your card. You are charged after the call."; plans/63-three-small-decisions.md).
   */
  words: AppPart[] | null;
  small: string | null;
  /** The customer's confirm-and-pay step: the money is held, never taken, by it. */
  pay: { title: string; points: AppPart[][]; button: string; givenUp: string; notHeld: string; notConfirmed: string; checkAgain: string } | null;
  /** Nothing stands in the way: when the room opens, whether it is open now, and the button that leads to the call's screen once it is. Entering goes by the server's word. */
  /** (An app built before 17 December 2026 also draws a `note` under it, a line about the connection being measured. The founder took that line out; it is no longer sent.) */
  room: { opensAt: string; open: boolean; enter: string } | null;
  /** For the host: her own private note about the customer, to read while she waits. */
  about: { title: string; text: string } | null;
  /**
   * For the host while she waits (plans/164, rule 6a); left out by a server from before it. `together`: "We talked
   * 7 times", with the two photos (see AppAbout). `latestNote`: what she reads in place of `about`.
   */
  together?: { times: number; firstAt: string | null; lastAt: string | null; ownPhotoId: string | null; photoId: string | null; name: string; person: string | null } | null;
  latestNote?: (AppLatestNote & { title: string }) | null;
  /**
   * Cancelling: what it would mean right now, and the question the app asks first. `shown` goes back with the
   * press: if cancelling has turned from free to charged meanwhile, nothing is cancelled. Null when the call
   * can no longer be cancelled.
   */
  cancel: { words: string; button: string; shown: "free" | "late_charge"; yes: string; no: string } | null;
  /**
   * "Propose another time" for this booked call (plans/131-propose-all-free-times.md, parts 2 and 3). `propose`: the
   * button to the form, while the call can still be moved. `theirs`: the other person proposed times, and this one
   * chooses on the proposal's screen. `mine`: this person proposed, and the other can choose until `until`. Absent
   * from a server before this, and for a call that is over or cancelled. `mine.after`: what follows the moment
   * (plans/171, piece 3p: a language may put words there); absent from a server before it, which means a full stop.
   */
  move?: { propose: { label: string } | null; theirs: { words: string; label: string; proposal: string } | null; mine: { words: string; until: string; after?: string; label: string; proposal: string } | null };
  /**
   * "Add to calendar" for this booked call (plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a):
   * the button, which opens three choices. `google` and `outlook`: that calendar's own "new event" page with the
   * call filled in, opened in the phone's browser sheet. `file`: the person's own entry as a file, at a page of
   * this server; the address holds a key that is good for a few minutes, for this call and this person, because the
   * phone's browser has no sign-in of ours, and the screen gets a fresh one each time it asks. `notOpened`: what
   * to say when the phone opened nothing. Absent from a server before this, and for a call that has no such
   * button: one that has started or was cancelled, a "call now".
   */
  calendar?: { button: string; google: { label: string; address: string }; outlook: { label: string; address: string }; file: { label: string; page: string }; notOpened: string };
  /**
   * "In your Google Calendar.", in the button's place: for a person with a connected calendar, once this call was
   * written there (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md). Absent otherwise, and from
   * a server before this.
   */
  inCalendar?: string;
  /**
   * For a call that is over (run to its end, or ended with "End call now"): the way to the screen with "Report",
   * "Block" and "Neither" (plans/51-end-call-now.md). Null for a call that is not over, and for a cancelled one.
   */
  afterEnd: { label: string } | null;
  /** For a call that is over or was cancelled: the way to its results ("See the details"). Null for a call that is still to come or under way. */
  details: { label: string } | null;
  /** While the page can change by itself: how often the app asks again. */
  refreshSeconds: number | null;
  /** What was just done, in the answer to a step; null otherwise. */
  notice: string | null;
};

/**
 * In place of the card form, when the booking's saved card only waits for the cardholder's own approval at the bank
 * (plans/65-approve-with-the-saved-card.md): the card to approve with, as Stripe names it (never its number), and
 * the words. `words` says which card ("Visa ending 4242"); `button` approves; `otherCard` leads to the card form.
 */
export type AppApprove = { paymentMethodId: string; words: string; button: string; otherCard: string; notApproved: string; givenUp: string };

/**
 * The answer of POST /api/app/calls/[id]/pay when a card is needed: what Stripe's sheet needs to place the hold.
 * With `approve`, the saved card only needs the bank's approval: that is offered first, and the sheet on request.
 */
export type AppPayStep = { clientSecret: string; publishableKey: string; merchant: string; approve?: AppApprove };

/** A time people have asked a host for and she has not answered: when, and how many asked. Never who. */
export type AppAsk = { startsAt: string; endsAt: string; count: number };

/**
 * A request this person sent themselves that is still alive, for their calendar (plans/69-home-page-in-order.md,
 * choice F): whom they asked, by the name on her page, when, and how it stands in words. `id` opens its own screen.
 */
/**
 * `standing` (plans/171, piece 2d): how it stands, by name; the app says the sentence of that name in the
 * language in effect ("My request: waiting for the host's answer"). Null, or a name the app does not know, or
 * nothing from a server from before it: the app says `words`, the server's English words, after "My request: ".
 */
export type AppOwnAsk = { id: string; name: string; startsAt: string; endsAt: string; words: string; standing?: "card" | "waiting" | "keptCard" | null; /** For a standing without a name (a booking whose month's payment is being taken): the row's whole sentence in the asker's language, and the one a screen reader is told for its block, with blanks for the day, the time and the name (plans/171, part 4, piece 4c). An app that knows them says them in place of `words`. */ line?: string; said?: string };

/**
 * One call still to come, as a row of "Upcoming calls" on the home screen (plans/141). `minutes` is null for a call that is paid for afterwards: it has no booked end.
 * `move`: the other person proposed to move this call, and this person can still choose a time
 * (plans/143-home-rows-say-what-they-are.md, rule A): the line under the call ("Ben Ortiz asks to move this call"). The
 * line itself is the link (the founder, 17 December 2026), which opens the proposal's screen by `id`. Null without one; a server from
 * before the plan sends none.
 */
export type AppUpcomingCall = { id: string; name: string; photoId: string | null; startsAt: string; minutes: number | null; hosting: boolean; move?: { id: string; words: string } | null };

/**
 * One request this person sent that is still alive, as a row of "My requests" on the home screen (plans/141,
 * part 3). What can be done with it is in the row:
 *  - `cancel`: a request that waits for the host's answer can be cancelled, after the question in it.
 *  - `card`: a request whose card is not saved yet has the way to its card step, under this label.
 *  - `finish`: a member's booking that waits for its month's payment can be carried on, under this label; null where
 *    the apps may not take that payment, or the person is paused.
 *  - `now`: a call asked for right now. The row then shows the wait, which it reads from the request itself.
 * `line`: what is still to do, for the two rare standings; a request that waits has none.
 *
 * Since plans/143-home-rows-say-what-they-are.md (rules C1 and C2) a request that waits for a later time has
 * `pending`, the word after its date and time ("Pending"), and `open`, the words of the link that opens the request's
 * own screen ("Open"), where "Cancel request" then is. The row draws "Open" in the place of "Cancel request". Both
 * null for every other row: a call asked for right now, and a request whose details are withheld, keep "Cancel
 * request" in the row. (`cancel` is still sent with every waiting request, for an app built before the plan.)
 */
export type AppOwnRequest = {
  id: string;
  name: string;
  startsAt: string;
  line: string | null;
  now: boolean;
  cancel: { label: string; title: string; words: string; yes: string; no: string } | null;
  card: string | null;
  finish: string | null;
  pending?: string | null;
  open?: string | null;
  /** The host's photo, beside her name; null: her letter. Left out by a server from before 23 December 2026: the app then draws no picture. */
  photoId?: string | null;
};

/**
 * What waits for this person's own choice (plans/142, rule C): a top row of "My requests".
 * `kind` "proposal": times a host proposed in place of a request; the row opens the proposal's screen by `id`. "kept":
 * a time a host keeps for them; the row opens its booking screen by `handle` and `id`. Under the name: `before`, then
 * the moment `at` on the phone's clock when there is one, then `after`. `button`: the words of the way on.
 * Since plans/143 (rule C3) a proposal's `at` is the time that was asked for: "Cannot do ", that time, a full stop, and
 * "Proposed other times" as the words of its link. A proposal to move a booked call is no such row: it is on its call (`AppUpcomingCall`).
 */
export type AppWaitingChoice = { id: string; kind: "proposal" | "kept"; name: string; before: string; at: string | null; after: string; button: string; handle: string | null; /** The host's photo, as on `AppOwnRequest`. */ photoId?: string | null };

/**
 * A request of this person's that got a "no" in the last 24 hours: how it ended. `handle` is always null since
 * plans/142 (the link "Choose another time" is gone, also for apps built before, which draw it only with a handle).
 */
export type AppOwnEnded = { id: string; name: string; startsAt: string; words: string; handle: string | null; /** The host's photo, as on `AppOwnRequest`. */ photoId?: string | null };

/**
 * One line of "My member time" (plans/69, choice X): a host this person has a month with that still has time in it.
 * `left`: "45 minutes left". `until`: when the month ends. `book`: the app may offer a booking from it, as the apps'
 * switch for memberships stands (with "use only", not from a month whose money is only held).
 */
/**
 * `line`, `bookSaid` (plans/171, part 4, piece 4c): the row's sentence whole, in the asker's language, in parts ("45
 * minutes" in bold, and the day the month ends for the phone to write), and the word of its link ("Book"). An app
 * that knows them draws the row from them; `left` stays English for an app built before.
 */
export type AppMemberTime = { name: string; handle: string; left: string; until: string; book: boolean; /** The host's photo, as on `AppOwnRequest`. */ photoId?: string | null; line?: AppPart[]; bookSaid?: string };

/**
 * A request waiting for this host's answer, as the home page lists it. `callsBefore`, `lastCallAt`: how many calls the two
 * have had before and when the last one began (plans/100), 0 and null when none or when nothing may be said about the person.
 * What else she may know about the person asking is on the request's own screen.
 */
/** `line`: for a request without a length (plans/85), what stands in place of "15 minutes · $20.00". */
export type AppWaitingRequest = { id: string; startsAt: string; endsAt: string; minutes: number; price: string; name: string; respondBy: string | null; callsBefore: number; lastCallAt: string | null; line?: string };

/**
 * A host's heading wherever a customer chooses or books: `main` is the big line, the name she typed ("Mia"), and
 * `below` her confirmed account, always with its network ("YouTube @miacooks"); null when none of her accounts may
 * be shown. (Until 15 December 2026 the two were the other way round: plans/62-stand-in-hosts.md, decision 28. An
 * app from before draws whatever is sent, so it shows the name first too.)
 */
export type AppHeading = { main: string; below: string | null };

/** A suggested host, as a search result shows one. Never why they are suggested. */
export type AppSuggestedHost = {
  /** The place in today's row (1 to 6): what "seen", "opened" and "hide" name. */
  place: number;
  handle: string;
  name: string;
  heading: AppHeading;
  price: string;
  languages: string[];
  /** Already marked as seen today. */
  seen: boolean;
  rating: { average: number; count: number } | null;
  photoId: string | null;
  availableNow: boolean;
  nextOpen: string | null;
};

/**
 * A host's dated note on her calendar (plans/69-home-page-in-order.md, decision 3): its plain day ("2026-12-12", no
 * clock time, so no time zone moves it), the customer's name, and the text. Only ever sent to the host who wrote it.
 * `key`: the mark of the person it is about, as her list of people sends it; "Remove" goes to
 * POST /api/app/contacts/[key]/dated-note-remove with the note's `id`.
 */
export type AppDayNote = { id: string; day: string; name: string; text: string; key: string };

/** A time a host is keeping for one person (a proposed one included), on her own calendar: for whom, and when. */
export type AppKeptBlock = { id: string; name: string; startsAt: string; endsAt: string };

/**
 * A host's notes with a date about one customer, beside her notepad about them (plans/69-home-page-in-order.md,
 * decision 3): the words of the small form, and her notes about this person that are not
 * yet past, the earliest day first. `dayWords` is the day written out ("Sat, Dec 12, 2026"). A note is written with
 * POST …/dated-note { day: "2026-12-12", text } and removed with POST …/dated-note-remove { id }, at the address the
 * notepad beside it is saved at. Whether a day or a text is taken is the server's to say.
 */
export type AppDatedNotes = {
  title: string;
  hint: string;
  day: string;
  text: string;
  add: string;
  remove: string;
  list: Array<{ id: string; day: string; dayWords: string; text: string }>;
};

/** The answer of the steps "dated-note" and "dated-note-remove": what was done, in the website's sentence. The screen then reads its page again. */
export type AppDatedNoteDone = { said: string };

/**
 * The box of a host who is not taking calls after missed calls (plans/99-host-misses-calls.md, part 2), as the
 * website draws it on her home page and her Hosting page: every sentence is the server's, a moment is a part of
 * its own (the phone writes it in its own time). `button`: "Take calls again", or null when only Connect can lift
 * the pause. The press goes to POST /api/app/hosting/take-calls-again.
 */
export type AppCallsPause = { title: string; paragraphs: AppPart[][]; button: string | null };
/**
 * The box of a host who is on hold (plans/179, part 3): one sentence, the button's label, and the website's page of
 * the face check that lifts the hold, which the app opens.
 */
export type AppHold = { sentence: string; button: string; page: string };

/** The answer of GET /api/app/home: the home page of someone who is signed in. No diary, no project, no tip. */
/** A followed host's week bars (plans/154): what a screen reader says, and seven days, today first. */
export type AppWeek = { label: string; days: Array<{ letter: string; open: boolean }> };

/**
 * One row "Sam asked for a refund · Dec 24 call" on a host's home screen (the founder, 24 December 2026): a refund
 * request she can answer right now. `lead`: the bold beginning. `callAt` and `call`: when the call began and the
 * word after its day, which the phone writes in its own time zone. `answerBy`: the words "Answer by " and the time,
 * while that time is still to come; null when there is none, or it has passed (the row stays: she can still refund
 * or say no). A touch opens the call's screen, where the request is.
 *
 * `callSaid` and `answerBy.said` (plans/171, part 4, piece 4f): the same two sentences whole, in parts, in the
 * order the reader's language puts them, with the day and the time for the phone to write. An app that knows them
 * draws the row from them; a server from before sends none.
 */
export type AppRefundRow = { callId: string; lead: string; callAt: string; call: string; callSaid?: AppPart[]; answerBy: { words: string; at: string; said?: AppPart[] } | null };

/**
 * One row "Sam requested and got an automatic refund · Dec 24 call" on a host's home screen
 * (plans/177-automatic-refund-row-and-my-calls.md, part 1): a notice, nothing waits for her. `lead`, `callAt`, `call`
 * and `callSaid` as in `AppRefundRow`; `away` is what a screen reader says for its "×". A touch opens the call's
 * screen; "×" is POST /api/app/refund-notices { away: callId }, and a look at the home screen with the rows on it is
 * POST /api/app/refund-notices { shown: [callId, …] }.
 */
export type AppRoomBackRow = { membershipId: string; said: AppPart[]; resume: string; away: string };

/**
 * "Maya Brooks personally invited you to become a member" (plans/195-invite-with-a-message.md): the newest open
 * invitation to a host's membership, as a row of the home screen until it is answered or runs out. `accept` opens
 * the screen memberships/[id]; `decline` ends the invitation (POST /api/app/memberships/[id]/decline-invitation with
 * { invite: inviteId }). `photoId`: her picture, where anyone may see it.
 */
export type AppInvitationRow = { inviteId: string; membershipId: string; /** Her page, which the row's button opens: the invitation stands there whole, with "Accept" and "Decline". */ handle: string; name: string; photoId: string | null; title: string; open: string };
export type AppAutoRefundRow = { callId: string; lead: string; callAt: string; call: string; callSaid: AppPart[]; away: string };

export type AppHome = {
  /** The server's clock when this was put together: what the countdown counts from. */
  serverNow: string;
  firstName: string;
  /**
   * "Sam requested and got an automatic refund": the requests about her own calls that the app answered by itself, as
   * notices, the newest first, under the rows of `refundRequests`. A list of its own, so that an app from before it
   * shows nothing (and never "asked for a refund" for a request that is answered). Left out by a server from before it.
   */
  autoRefunds?: AppAutoRefundRow[];
  /**
   * Null for someone with no hosting to do. `page`: her page's handle while it is open to everyone. `shareUrl`: that
   * page's full address on the web, for "Share my link" (plans/70-open-times-calendar.md, choice R); null with `page`.
   * `visits`: the lines about visits to her page, written by the server and shown as they are under "Share my link"
   * (plans/72-page-visits.md, part 2); null with `page`, and while the founder's switch for counting visits is off.
   * `followers`: "5 followers", the way to the screen "My followers" (plans/98-your-followers.md, part 2); null while
   * nobody follows her. `callsPause`: the box of a host who is not taking calls after missed calls (plans/99, part 2);
   * null for everyone else, and for a paused account (its own notice stands in its place, as on the website).
   * `accept`: the one green button for what she still needs before she can accept a call, at the top of Home over
   * her address (plans/176, part 3; the founder, 29 December 2026). Null when nothing is open, for a paused account,
   * for a page that is not showing, and while a request waits on Home (its row carries the button). A server from
   * before sends none.
   */
  hosting: { accept?: AppAcceptSetup | null; /** The box of a host who is on hold (plans/179, part 3). Null for everyone else; a server from before sends none. */ hold?: AppHold | null; page: string | null; shareUrl: string | null; visits: string[] | null; followers: string | null; /** "4 people are waiting for a time with you", the way to her hours (plans/149, part 3). Null at none; a server from before sends none. */ waiting?: string | null; /** "4 people": how `waiting` begins, drawn in bold by the app's row (24 December 2026). Null at none; a server from before sends none, and nothing is bold. */ waitingLead?: string | null; /** The same sentence in parts, the count marked for bold wherever in the sentence a language puts it (plans/171, piece 3r). An app that knows them draws these; a server from before sends none. */ waitingParts?: (string | { bold: string })[] | null; callsPause?: AppCallsPause | null; /** "Insights", the way to her numbers (plans/161-post-results.md, part 4), for a host with followers or a post people can see. Null otherwise; a server from before sends none. A copy of the app that knows it shows the lines about visits there, not on Home. */ insights?: string | null } | null;
  /** Every call the page speaks of: the soonest few that are not over, and the ones around the day in view. */
  calls: AppCall[];
  /**
   * The next call (one of `calls`), or null. `urgent`: it starts within 15 minutes or is under way, by the server's own
   * clock. Only then is its card, with the countdown, on the screen (plans/69-home-page-in-order.md, decision 1).
   */
  next: { id: string; opensAt: string; notPaid: boolean; urgent: boolean } | null;
  /** The line for someone with nothing on the page yet (no call coming, no request alive either way, nobody followed); null for everyone else. */
  noCall: string | null;
  /**
   * The calendar: whether it is shown at all, the day in view (null: today), the asked-for times, this person's own
   * requests that are still alive (all of them, on whatever day), and whether the calls were cut short. For a host
   * (plans/69-home-page-in-order.md, part 6): her dated notes of the days around the day in view, and the times she
   * is keeping for one person each that are still open, on whatever day. Both empty for everyone else.
   * `allTimeCents`: everything she has earned as a host, "All time" in the line over the calendar
   * (plans/95-calendar-week-line.md); nothing for someone who never hosted. One sum: what any part of it came from is not said.
   */
  calendar: {
    shown: boolean;
    day: string | null;
    asks: AppAsk[];
    own: AppOwnAsk[];
    notes: AppDayNote[];
    kept: AppKeptBlock[];
    cut: boolean;
    most: number;
    allTimeCents: number;
    /**
     * "All time" already written, every money's sum by itself ("$80.00 + A$40.00"): sent only for a host who earned
     * in another money than US dollars (plans/182, part 12), and said in place of `allTimeCents`, which is then her
     * US dollars alone. Left out for everyone else, and by a server from before that part.
     */
    allTimeText?: string;
    /**
     * The money of her price today, which stands first where the line over the calendar adds up two moneys. Sent
     * only where it is not US dollars: without it US dollars stand first.
     */
    currency?: string;
    /** Her reminders of the days around the day in view (plans/159, part 3). Left out by a server from before it; not read by an app from before it. */
    reminders?: AppReminder[];
    /** She can make a reminder on this calendar: a host. Left out, or false, for everybody else. */
    remind?: boolean;
  };
  /**
   * "Upcoming calls": the next few calls of this person, soonest first, each with the way to its page (plans/141).
   * `more`: the line under them when there are more than are listed. A server from before the plan sends none.
   */
  upcoming?: { title: string; open: string; hosting: string; more: string | null; calls: AppUpcomingCall[] };
  /**
   * "My requests": the requests this person sent that are still alive, by the time asked for, and then the ones
   * that got a "no" in the last 24 hours (plans/141). A server from before the plan sends none. (Not named
   * `requests`: an older list of that name was taken out of this answer, and apps built before it went still know it.)
   */
  ownRequests?: { title: string; rows: AppOwnRequest[]; ended: AppOwnEnded[]; chooseAnother: string; /** The top rows (plans/142): what waits for this person's own choice. */ choices?: AppWaitingChoice[] };
  /**
   * "Jordan Lee set aside Dec 29, 4:00 PM just for you" (the founder, 24 December 2026): each time a host keeps for
   * this person, as a row of its own near the top, the way to that time's booking screen (`handle` and `id`). The
   * sentence is `name`, `before`, the moment `at` in the phone's own time, `after`. The same times are still among
   * `ownRequests.choices` (kind "kept"), for an app built before that day; an app of today draws each time it finds
   * here only here. A server from before sends none.
   *
   * `said` (plans/171, part 2, piece 2c): the same sentence whole, in parts, in the order the reader's language puts
   * them: her name in bold, and the moment for the phone to write. An app that knows it draws the row from it.
   */
  setAside?: Array<{ id: string; handle: string; name: string; before: string; at: string; after: string; said?: AppPart[] }>;
  /**
   * "Maya Chen has new openings" (plans/191-members-when-dates-are-taken-off.md, rule 3): his
   * memberships paused because the host's hours had no room, that could be resumed this minute. `said`: the
   * sentence in parts, her name in bold. `resume`: the button, which opens the membership's screen. `away`: what a
   * screen reader says of the "×". Only where the apps may resume a membership; a server from before sends none.
   */
  roomBack?: AppRoomBackRow[];
  /** Their newest open invitation to a host's membership (plans/195-invite-with-a-message.md): the row under the card of a call that is about to start. Only where the apps may show an invitation; a server from before sends none. */
  invitation?: AppInvitationRow | null;
  /**
   * Requests waiting for this person's answer as a host. Since plans/143-home-rows-say-what-they-are.md (rule B):
   * `groups`, the first few times asked for exactly as her list of requests has them (`AppRequests`), each request
   * with Accept, Decline and "Propose another time"; and `all`, the words of the link to the whole list ("See all 8
   * requests") when there are more times than these, null otherwise. `shown` is what an app built before the plan
   * draws. `choices` is empty since the plan: times a customer proposed for a booked call are on that call (rule A).
   */
  toAnswer: { count: number; times: number; shown: AppWaitingRequest[]; choices?: AppWaitingChoice[]; groups?: AppRequests["groups"]; all?: string | null };
  /** "My member time": one line for each host. Empty while memberships are off for the apps. */
  memberTime: AppMemberTime[];
  /** The heading of that box, in the asker's language (plans/171, part 4, piece 4c). Sent with the lines; an app built before it has its own. */
  memberTimeTitle?: string;
  /** `week` (plans/154): the seven days from today for a host who is not available now and has a time to book in them; null otherwise. A server from before the plan sends none. */
  followed: { total: number; hosts: Array<{ name: string; handle: string | null; available: boolean; photoId: string | null; week?: AppWeek | null }> };
  /** Null for a paused person. `made`: whether today's have been made (if not, the app asks for that once the page is up). */
  suggested: { day: string; made: boolean; shownFirst: number; why: string; hosts: AppSuggestedHost[] } | null;
  /**
   * For a host, while a bank dispute waits for her choice: the one line that says so, with the moment her time ends,
   * and the dispute's number to open its screen. With two such disputes it is the one whose time ends first. Null
   * otherwise. Only ever about a call's payment or a membership's month.
   */
  dispute: { id: string; words: AppPart[] } | null;
  /** "New from my hosts" (plans/103, part 3). Null while there is nothing to show; a server from before it sends none. */
  feed?: AppFeed | null;
  /** The line a host writes a post in, over the feed (plans/144, part 4). Only sent to a copy that knows text posts; null for anyone who may not post right now. */
  write?: AppWriteBox | null;
  /** The last line of the page. */
  /** Her reminders to check in whose day has come, the oldest first (plans/158-check-in.md, part 2): the yellow rows on top. Left out by a server from before it. */
  checkIns?: AppCheckInDue[];
  /**
   * Her reminders whose day has come, whole, the oldest first (plans/159, part 3): every one, also the ones
   * `checkIns` carries. An app that knows this list draws it in place of `checkIns`; an app from before it reads
   * only `checkIns`, which holds just the reminders it can show (one person, no words).
   */
  reminders?: AppReminder[];
  /**
   * "Maya Chen is available now" (plans/160-available-now-in-my-hours.md, part 2): the hosts he pressed "Notify me"
   * for who are available now inside the hours he marked, and whom he could call. Green rows on top; a touch opens
   * her page. Empty while "available now" is off for the apps. Left out by a server from before it.
   * `hide`: what the row's "×" is called (the founder, 24 December 2026). Left out when there is nothing to put
   * away, and by a server from before the "×": the app then draws none.
   */
  nowForYou?: Array<{ name: string; handle: string; photoId: string | null; words: string; hide?: string }>;
  /**
   * "Sam asked for a refund": the refund requests about her own calls that she can answer right now, in the screen's
   * order, right under "Requests for me". Empty for nearly everyone. Sent whatever her page's state (not inside
   * `hosting`: a past call's request can be all she has left to host). Left out by a server from before the rows.
   */
  refundRequests?: AppRefundRow[];
  /**
   * "Haven't called lately" (plans/158-check-in.md, part 4): up to three of her past customers, in the row's order.
   * Null when nobody is on it, and while the apps' messages are switched off (a touch opens the conversation). Left
   * out by a server from before it.
   */
  /**
   * "Follow up" (plans/168-follow-up.md): up to three people a day or more after their first call with her, the
   * newest call first; drawn directly over `lately`, in the same boxes. Null when nobody is on it,
   * and while the apps' messages are switched off. Left out by a server from before it.
   */
  followUp?: { title: string; button: string; people: AppFollowUp[] } | null;
  /**
   * "Follow up" as ONE box (the founder, 23 December 2026): sent whenever `followUp` or `lately` holds someone. An
   * app that knows it draws the people of `followUp`, then the ones of `lately`, in one box under this title, with
   * a small "i" that says `about.lines`; each person keeps their own line and their own "×". An app from before it
   * draws the two boxes as before. Null when nobody is on either; left out by a server from before it.
   * `about.lead`: a line that leads in ("Suggested people to follow up with:"); with it the lines are short points.
   */
  followUpRow?: { title: string; about: { label: string; lead?: string; lines: string[] } } | null;
  lately?: { title: string; /** "Message", drawn as a small button in each person's box; a server of before it sends none. */ button?: string; people: AppNotLately[] } | null;
  takeCalls: boolean;
  /** How often the app asks again while the page is in front. */
  refreshSeconds: number;
};

/** One host in a list of search results. Everyone listed has a page that anyone may open. */
export type AppFoundHost = {
  handle: string;
  name: string;
  heading: AppHeading;
  /**
   * Her two lines in the short rows while someone types: what the typed words found leads. That is one of her
   * accounts ("YouTube @miacooks") with her name below, or her name as in `heading`. A server from before 15
   * December 2026 sends none, and the rows show `heading`.
   */
  matched?: AppHeading;
  about: string;
  price: string;
  languages: string[];
  socials: Array<{ label: string; name: string }>;
  rating: { average: number; count: number } | null;
  photoId: string | null;
};

/**
 * A host in "Hosts to explore" (plans/75-easier-to-use.md, part 7): the short form of a found host's card,
 * without her languages, her social accounts and her about text, plus whether she is available right now.
 */
export type AppExploreHost = {
  handle: string;
  name: string;
  heading: AppHeading;
  price: string;
  rating: { average: number; count: number } | null;
  photoId: string | null;
  availableNow: boolean;
};

/** The answer of GET /api/app/search?q=…. */
export type AppSearch = {
  /** What was searched for, as the server read it. */
  typed: string;
  /** False when too little was typed to search: then `hint` says how much is needed. */
  searched: boolean;
  hint: string | null;
  hosts: AppFoundHost[];
  /** Set when there may be more than are shown: the line asking to type more. */
  more: string | null;
  /**
   * "Hosts to explore": only in the answer to a search with nothing typed; null there when no host fits. An answer
   * to a typed search has no such field, and neither has any answer of a server from before plan 75.
   */
  explore?: { title: string; /** What a card says of a host who is available right now. */ available: string; hosts: AppExploreHost[] } | null;
};

/** A length a call can have, with its words for a list to choose from: "30 minutes, $40.00". */
/**
 * One length a call can have. `words` is the finished line ("30 minutes, $50.00"). `length` and `price` are its two
 * parts, for a row with the price on the right (plans/146-three-typed-call-lengths.md); `price` is null where none is
 * said (a member's own calendar), and a server from before 18 December 2026 sends neither.
 */
// (`shown`: the price with a rough figure in the reader's own money behind it, "A$80.00 (about US$52)", sent only
// where there is one (plans/182, part 13). The row shows it in place of `price`; `price` stays the bare amount.)
export type AppLength = { minutes: number; words: string; length?: string; price?: string | null; shown?: string };

/**
 * A host's introduction video on her page in the app (plans/136-host-intro-video.md, part 3): one YouTube video of
 * her own channel, right under her photo, name and accounts. It starts by itself, without sound; when it ends, the
 * player is taken away and the picture stands there again. Every sentence is the server's.
 */
export type AppIntroVideo = {
  /** YouTube's own number of the video: eleven letters. The app builds YouTube's player from it and from nothing else. */
  videoKey: string;
  /** The path of the video's still picture at Connect's own server: always `/@<handle>/intro-picture?v=<videoKey>`. */
  picture: string;
  /** What the play button says to a screen reader. */
  play: string;
  /** Only on her own page: what she reads when YouTube says the video cannot be played. Null for everyone else, for whom the box simply goes. */
  cannotPlay: string | null;
};

/**
 * The part "My intro video" on a host's accounts screen (plans/136-host-intro-video.md, part 3). The link is
 * pasted in the app; connecting a YouTube channel is done on the website, as for every account.
 */
export type AppHostingIntro = {
  title: string;
  about: string;
  /** The box to paste a link into, with its button. Null while a video cannot be saved: `note` says why. */
  form: { label: string; hint: string; button: string; most: number } | null;
  /** In place of the form: connect a YouTube channel first, or not open yet. Null where there is a form. */
  note: string | null;
  /** While a video is set: the sentence that says so, and the button that removes it. */
  set: { words: string; remove: string } | null;
};

/**
 * "Add my intro video", opened in place on her own page (the founder, 29 December 2026), as on the website: what
 * the part "My intro video" of her accounts screen holds for a host with no video. `form`: the box to paste a link
 * into, with "Save"; null for a host who must connect a YouTube channel first, which is done on the website, and
 * `note` then says so. `cancel`: the word of the button that shuts the part.
 */
export type AppIntroInPlace = { form: AppHostingIntro["form"]; note: string | null; cancel: string };

/**
 * The answer of GET /api/app/hosts/[handle]: a host's page for the person looking at it. No
 * project, no diary, no contribution. The host's account id is never in it.
 */
export type AppHostPage = {
  handle: string;
  name: string;
  /** For an app installed before 15 December 2026 only: her confirmed account as the big line and where it leads, her typed name below. `url` is null when no account is shown. */
  heading: AppHeading & { url: string | null };
  about: string;
  photoId: string | null;
  languages: string[];
  rating: { average: number; count: number } | null;
  /** Her confirmed social media accounts. Empty on a page that is not open to everyone. */
  socials: Array<{ label: string; name: string; url: string }>;
  /** This is the viewer's own page. */
  own: boolean;
  /**
   * "We talked 7 times" for a viewer who has talked with her (plans/164, part 5): how often, since when, when last,
   * and the viewer's own photo for the corner of hers. Null for anyone else; a server from before it sends none.
   */
  together?: { times: number; firstAt: string; lastAt: string; ownPhotoId: string | null } | null;
  /** Her new videos as posts (plans/103, part 3). Null while there are none; a server from before it sends none. */
  videos?: AppVideos | null;
  /** Her videos and text posts in one list (plans/144, part 4), read in place of `videos`. Only sent to a copy that knows text posts; null while there is nothing to show. */
  posts?: AppPosts | null;
  /** Her introduction video (plans/136-host-intro-video.md, part 3). Null while she has none or it may not be shown; a server from before it sends none. */
  intro?: AppIntroVideo | null;
  /** "Add my intro video": the words of a link in the video's place, for her alone on her own page while she has none. Null for everyone else; a server from before it sends none. */
  addIntro?: string | null;
  /** What a press on that link opens right there (the founder, 29 December 2026). Sent with `addIntro`, null without it. A server from before sends none: the link then opens her accounts screen, where the part is. */
  addIntroPart?: AppIntroInPlace | null;
  /** The link to the report form ("Report this page"), for someone signed in looking at another person's page; null otherwise. */
  report: string | null;
  /**
   * Blocking her from her page (plans/120, decision 29): the link's words and the question to ask first. For someone
   * signed in looking at another person's page who has not blocked her; null otherwise. A server from before sends none.
   */
  block?: { label: string; sure: string; yes: string; no: string } | null;
  /** Her page's address on the web, for sharing: only for a page anyone may open. */
  shareUrl: string | null;
  /**
   * "Tell me when a time opens" (plans/149-tell-me-when-a-time-opens.md, part 3): shown under her calendar when this
   * is there. `length`: the call length the hours are saved for. `mine`: the hours this viewer has marked for her, on
   * the clock of `timeZone`, or null. Null on her own page, for someone who blocked her, when she cannot be asked at
   * all, and while the founder's switch is off. A server from before sends none. Saved by POST
   * /api/app/hosts/[handle]/wait, stopped by POST /api/app/hosts/[handle]/wait/stop.
   */
  wait?: { length: number; mine: { id: string; marks: number[]; timeZone: string } | null } | null;
  /**
   * Whether the app sends its small signal "this page was opened" (POST /api/app/hosts/[handle]/visit), once for each
   * opening (plans/72-page-visits.md, part 2): only while the founder's switch for counting visits is on, the page is
   * open to all, and it is not the viewer's own page.
   */
  tellVisit: boolean;
  /** The viewer's own following, or null when no Follow button is shown: on her own page, and for someone not signed in (who was sent "visitor" until 18 December 2026). */
  follow: "following" | "ended" | "none" | null;
  /** "Message", beside "Follow": for someone who has talked with her as her customer, while the apps have messages (plans/157, part 3). */
  message?: string | null;
  price: string;
  /** Always null since 13 December 2026: her page no longer says whether she is a business or a private person (the booking summary does, under "Full details"). Kept because an app built before reads the page only when this part is there. */
  seller: string | null;
  /** What the call is, and until when it can be cancelled for free. */
  callWords: string;
  /** She only takes calls from people who have confirmed their ID. `confirmId`: this viewer has not, and is offered the check. */
  verifiedOnly: boolean;
  confirmId: boolean;
  /**
   * She can take a call right away: the lengths to choose from, and how soon she answers. Null when she
   * cannot. `freshSeconds`: for how long this may be shown without asking again; after that it is not known.
   * `payAfter`: such a call has no length and is paid for after the call (plans/85-call-now-pay-after.md). `lengths`
   * is then empty: the box says these words and this price, and has this one button.
   */
  now: { lengths: AppLength[]; answerMinutes: number; paid: boolean; freshSeconds: number; payAfter?: { words: string; price: string; button: string } } | null;
  /**
   * Asking for a call at a time: the heading, why nothing can be asked (or null), the lengths, the one chosen,
   * and its open times. `titleNotNow` is the heading for when "available now" is no longer believed.
   */
  ask: { title: string; titleNotNow: string; closed: string | null; /** Under `closed`, to a member of hers whose paid month runs while she is not taking calls (plans/155, rule 6a): when what he has not used goes back to his card. Null for anyone else; a server from before this sends nothing. */ closedMember?: AppPart[] | null; words: string | null; lengths: AppLength[]; chosen: number | null; starts: string[]; noTimes: string | null; /** "You can ask Hana for a time until 10 minutes before it starts.", or null when nothing can be asked (plans/101). */ askUntil?: string | null };
  /**
   * The times this host keeps for the person looking that can be booked right now
   * (plans/45-phone-apps/15b-a-time-kept-for-one-person.md, decision 2). Null when there is none. Each is booked
   * on the booking screen, opened with its id. `until`: for a time she proposed in place of a request
   * (plans/69-home-page-in-order.md, decision 4), the sentence that says until when it is kept; null for any other.
   */
  kept: { title: string; words: string; book: string; list: Array<{ id: string; startsAt: string; length: string; /** The length in minutes, for the end time. A server from before sends none. */ minutes?: number; until: AppPart[] | null }> } | null;
  /**
   * Everything about a membership with her, for this viewer. Null when there is nothing to show, or
   * when memberships are switched off for the apps (the page then reads as to someone who is no member).
   */
  membership: {
    /** The viewer's own membership with her: what the app asks its screen by (GET /api/app/memberships/[id]). */
    id: string;
    /** What the app calls it: "Membership: monthly talk time with Maya". */
    title: string;
    /** The words of the way to the membership's own screen. */
    open: string;
    /** She has invited this viewer: until when the invitation is open. */
    invitedUntil: string | null;
    /** With `invitedUntil` (plans/171, part 4, piece 4c): the invitation's heading, and the sentence under it in parts, with the moment it is open until for the phone to write. An app that knows it draws the invitation's card from it. */
    invite?: {
      title: string;
      words: AppPart[];
      /**
       * The card as the website's page draws it (plans/195-invite-with-a-message.md): what the host wrote with the
       * invitation (signed with her name), and its two buttons. "Accept" opens the membership's own screen; "Decline"
       * ends the invitation: POST /api/app/memberships/[id]/decline-invitation with `inviteId`. Left out by an older
       * server, and while the invitation cannot be read whole: the card then keeps its one button, `open`.
       */
      message?: { words: string; from: string } | null;
      inviteId?: string;
      accept?: string;
      decline?: string;
    };
    /** A membership that is not (or not yet) running, in words. */
    state: { status: "joining" | "unpaid" | "paused"; words: string } | null;
    /** A running membership: the time left, and the times that can be booked with it. */
    member: {
      /** `left`, `price`: English pieces ("45 minutes left", "$10.00 per 15 minutes") that an app built before plans/171, piece 4c, puts its own English words around. An app since then draws `line`. */
      left: string;
      until: string;
      price: string;
      /** The time left, until when, and the price, as one whole sentence in the asker's language, in parts: the time in bold, the moment for the phone to write (piece 4c). */
      line?: AppPart[];
      /** Set while this month's money is only held on the card. */
      held: string | null;
      /** The time left does not cover a call. */
      tooLittle: boolean;
      /** What the app says then, where no call with the rest by card is offered; that no time is open for the chosen length; what a marked time on the member's calendar is; and what a screen reader is told for "Reserve" there (piece 4c). */
      tooLittleWords?: string;
      noTimes?: string;
      membersOnly?: string;
      reserveSaid?: string;
      /** Then her shortest call with that time and the rest by card (plans/169): the line that says both parts, and her open times that end inside the paid month. */
      part?: { words: string; minutes: number; starts: string[] } | null;
      /** Whether times can be booked with this month from the app. False where the apps may not take the month's payment and it is only held so far. */
      canBook: boolean;
      lengths: AppLength[];
      chosen: number | null;
      times: Array<{ startsAt: string; membersOnly: boolean }>;
    } | null;
  } | null;
};

/**
 * A piece of a sentence: plain words, words to stress, or an exact moment, which the phone writes in its own time zone.
 * The screens about a host's money (her earnings, a take-back, a bank dispute) are sent no moments: the server writes
 * each time out for the time zone saved on her account, so that a screen has one zone (plans/58-one-time-zone-on-a-screen.md).
 *
 * `written`: the language of the sentence a moment stands in, only where the sentence itself names it: the line about a
 * bank dispute on the home screen (plans/171, piece 4h). The phone then writes the moment in that language, in its own
 * time zone. Everywhere else it is left out, and the phone writes the moment its own way.
 */
export type AppPart = string | { bold: string } | { time: string; written?: string };

/**
 * For a host who has not passed the identity check yet (plans/82-id-check-before-the-first-call.md, part 2): the
 * line that stands where a button would be, or beside something drawn greyed out, and the words of the button to
 * the app's own "Verify who I am" screen. `button` is null once she has used every try: the line then says
 * to write to us. The server refuses the press anyway; this says so before it.
 */
export type AppIdNeeded = { line: string; button: string | null };
/**
 * What stands in the place of the form for a request while the person must confirm their ID first
 * (plans/200-confirm-id-where-you-book.md, rules 5 and 9), as the website's box: no title.
 *
 *  - "start": `rule` (the host's own rule, "Maya only takes calls from people who have confirmed their ID."; null
 *    where the check is asked for another reason) and `what` ("To confirm who you are … follow
 *    <stripe>Stripe</stripe>'s identity confirmation steps.", the marked word opens Stripe's own page about its
 *    check) in one paragraph, then the button, which starts a check (POST /api/app/identity/start, with `agree`'s
 *    notice unless `agreed`) and opens Stripe's page, then `agree.line` unless `agreed`.
 *  - "checking": Stripe is looking at their check. Only `verifying` and `how`; the app reads the summary again
 *    every few seconds, and after three minutes says `long` and stops asking.
 *  - "see": there is something to read first (why the last check did not go through, the tries left): `rule`, or
 *    `what` where there is none, and the button, which opens the app's own "Verify who I am" screen.
 */
export type AppIdBox = {
  stand: "start" | "checking" | "see";
  rule: string | null;
  what: string;
  button: string;
  /** Only with "start": the notice a press agrees to, and its one small line. */
  agree: { line: string; name: string; version: string; href: string } | null;
  /** The person has agreed to that notice already: no line is drawn and a press names no notice. */
  agreed?: true;
  verifying: string;
  how: string;
  long: string;
};
/**
 * The one button for what a host still needs before she can accept a call (plans/176-two-steps-to-start.md,
 * part 3): under step 2 of "Getting started", and in the place of Accept on a request she cannot accept yet.
 * `does`: "both" starts Stripe's ID check and leads on to Stripe's payout form, "identity" and "payouts" do the one
 * that is left. `agree`: under a button that starts an ID check, the one small line ("By continuing you agree to
 * the <notice>Identity Check Notice</notice>.", the marked words open `href`), and the notice the press agrees to,
 * which goes back with the press (POST /api/app/identity/start { agreements: [{ name, version }] }).
 */
export type AppAcceptSetup = {
  does: "both" | "identity" | "payouts";
  button: string;
  agree: { line: string; name: string; version: string; href: string } | null;
  /**
   * She has agreed to the notice already (a host does with the Host Agreement): the app draws no small line under
   * the button, and its press names no notice. `agree` is still sent for a copy of the app from before this field,
   * which draws the line and names the version it drew.
   */
  agreed?: true;
};
/** One of the two steps of "Getting started" (plans/176, part 1). `missing`: what step 1 still lacks, each by the screen it is done on. */
export type AppStartStep = { key: "page" | "accept"; done: boolean; line: string; note: string | null; missing: Array<"profile" | "accounts" | "calendar"> };
/**
 * One of the three large steps of starting out (plans/180-three-large-steps.md): "Create my account", then the two
 * steps above under the names the founder gave them. "done": finished (a tick in a green circle, and a green line
 * to the next). "now": the one she is on (its number in a green circle, its name bold). "later": one to come.
 * `says`: what a screen reader is told for the step ("Done: Create my account").
 */
export type AppBigStep = { key: "account" | "page" | "accept"; state: "done" | "now" | "later"; name: string; says: string };

/**
 * How a host answers a request that waits for her: the two buttons, and the question the app asks
 * before it accepts (a touch by mistake would make a commitment). "now": a call asked for right
 * away, which is answered where such calls arrive, not with these buttons; `elsewhere` says where.
 * `accept` is null when accepting is not offered and declining still is: for a host whose own
 * account is paused, on a booked request's own page (for a call asked for "now" such a host
 * gets no answer at all); and for a host who has not passed the identity check, who gets
 * `idNeeded` in its place, and no `propose` either.
 */
export type AppAnswer = {
  kind: "booked" | "now";
  accept: string | null;
  decline: string;
  sure: AppPart[];
  yes: string;
  no: string;
  elsewhere: string | null;
  /**
   * "Propose another time" (plans/69-home-page-in-order.md, decision 4): the words of the button and of its small
   * form. `start` is the field's label, which names her calendar's time zone; `zone` is that time zone, and goes
   * back with the day and time she chose (POST /api/app/bookings/[id]/propose { start: "2026-12-05T17:00", zone }).
   * Null for a call asked for "now"; and, on a request's own screen, for a host whose account is paused. (The list of
   * requests sends it to her as it sends Accept, and as the website's list does: a press is refused in the server's sentence.)
   */
  propose: { label: string; start: string; zone: string; send: string; hint: string } | null;
  /** The field for her own words with a "no" or with times she proposes (plans/155, part 4): sent as `note` with "decline" and "propose-times". Null for a call asked for right now; absent from a server before it. */
  note?: AppNoteField | null;
  /** The box "Decline" opens before anything is declined (the founder, 21 December 2026). Absent from a server before it: the app then declines on the press. */
  declineSure?: AppDeclineSure;
  /** In the place of Accept, for a host who has not passed the identity check; null otherwise. */
  idNeeded: AppIdNeeded | null;
  /**
   * In the place of Accept and of "Propose another time" on a request she cannot accept yet, when a button helps
   * (plans/176, parts 2 and 3): "Confirm my ID and set up payouts", or the one that is left. An app that knows it
   * draws it and neither Accept nor `idNeeded`'s button; `accept` and `idNeeded` are still sent as before, for a
   * copy from before then (a press there is refused in the server's sentence). Null or absent otherwise.
   */
  setup?: AppAcceptSetup | null;
  /**
   * In the place of Accept on a request whose time a call of hers has taken (plans/135-a-clashing-request-stays.md):
   * "You are no longer free at this time." `accept` is then null; declining and another time are offered as always.
   * Not sent by a server from before 16 December 2026.
   */
  taken?: string | null;
};

/**
 * The calendar on which a host chooses the time she proposes in place of one request
 * (plans/102-propose-on-a-calendar.md, part 2). The app asks for it when she opens "Propose another time"
 * (POST /api/app/bookings/[id]/propose-week), and only the host of that request is answered: the customer can read
 * their own request, and is never sent her calendar. `week` is the calendar of "A time for one person"
 * (`AppCalendar["kept"]["week"]`): what she is taken for, without names, the first and the last start, and its words.
 */
export type AppProposeWeek = {
  week: NonNullable<AppCalendar["kept"]["week"]>;
  /** How long a call the person asked for, in minutes and in words: the block is that long, and she cannot change it. */
  minutes: number;
  lengthWords: string;
  /** The moment this request asked for: the calendar opens on its day. */
  askedFor: string;
  /** The times of every request that still waits for her answer, this one included: outlines, which stand in the way of nothing. */
  asked: Array<{ startsAt: string; endsAt: string }>;
  /** What the outlines are, for the key under the calendar. */
  askedKey: string;
  /**
   * The form with every time that works (plans/131, part 3): her open hours, which are part of what she sends, and
   * what she can add. An app that knows it shows this form and sends POST /api/app/bookings/[id]/propose-times;
   * absent where she has no open calendar to show, and from a server before it (the one-time form is then used).
   */
  times?: AppProposeTimes;
  /**
   * What the app's own screen of "Propose another time" shows around the calendar (plans/156-propose-in-its-own-box.md):
   * its title, the words before the time that was asked for, and whether this is an invitation (the request has
   * ended) and so goes to the step "invite". `one`: the words of the one-time form, which stands where `times` is
   * missing; null for an invitation, which has no such form. `note`: the field for her own words, which is simply
   * there (no link to unfold). Absent from a server before the screen. `askedAfter`: what follows the time that
   * was asked for, in a language that puts the moment first (plans/171, piece 3o); absent from a server before it.
   */
  screen?: { title: string; asked: string; askedAfter?: string; invite: boolean; one: { start: string; zone: string; send: string; hint: string } | null; note: { label: string; max: number } };
};

/**
 * The calendar on which a person marks times for "Propose another time" in the app (plans/131, part 3): three days
 * across, tapped. `open` is drawn green: for a host her own open hours, which are part of every proposal she sends;
 * for a customer the host's open hours, as a hint for where the two may meet. `taken` is what the person is taken
 * for. Nothing can be marked before `earliest` or after `latest`. Every moment is an instant; the days and hours
 * are read on the clock of `timeZone`, which goes back with the times that are sent.
 */
export type AppProposeTimes = {
  timeZone: string;
  /** Today's date on that clock ("2026-12-16"). */
  today: string;
  /** How long the call is: a marked time is at least this long. */
  minutes: number;
  /** The moment the calendar opens on: the time that was asked for, or the call's time as it is now. */
  opensOn: string;
  taken: Array<{ startsAt: string; endsAt: string }>;
  open: Array<{ startsAt: string; endsAt: string }>;
  earliest: string;
  latest: string;
  words: {
    /** The plain name of the calendar's time zone ("Pacific Time (Los Angeles)"), beside the month (plans/156). Absent from a server before it: the app then writes the zone's own name. */
    zone?: string;
    /** What is green, and on which clock the times are. Only apps installed before 21 December 2026 show it: the time zone beside the month and the key say it now. */
    included: string;
    /** How to mark: a tap marks an hour. Shown by those older apps only. */
    how: string;
    /** The key, over the calendar: two short names ("My open hours", "Extra time for Maya"). */
    keyOpen: string;
    keyExtra: string;
    /** Under the calendar while nothing is marked: how a time is added ("Tap the calendar to add extra time."). */
    noExtra: string;
    remove: string;
    /** Said before sending: what sending does. */
    hint: string;
    /** A tap, or a typed time, where nothing long enough can be marked. */
    tooShort: string;
    /** Only for apps installed before 16 December 2026, which show a typed way to add a time (a day, a start and an end) and refuse a page without these words. Later apps do not read it. */
    typed: { legend: string; day: string; from: string; to: string; add: string };
    send: string;
  };
};

/**
 * The form of "Propose another time" for a booked call (GET /api/app/calls/[id]/move; plans/131, part 3), for
 * either of the call's two people. `refused`: why this call cannot be moved (any more), with no calendar. The times
 * go to POST /api/app/calls/[id]/move as { zone, stretches: [{ start: "2026-12-18T18:00", end: "2026-12-18T20:00" }] },
 * each read on the clock of `times.timeZone`, which is sent back as `zone`.
 */
export type AppMoveForm = {
  title: string;
  /** "The call is now at " and the call's time. `after`: what follows the time (plans/171, piece 3p: a language may put words there); absent from a server before it, which means a full stop. */
  nowAt: { words: string; startsAt: string; minutes: number; after?: string };
  /** "Sam can choose until " and that moment, then `after` (a full stop where it is absent). Null when refused. */
  until: { words: string; at: string; after?: string } | null;
  refused: string | null;
  times: AppProposeTimes | null;
  back: string;
};
/** (The sentence for "sent" names the other person, so the server says it.) */
/** The times were sent: the proposal's own screen follows, with this sentence. */
export type AppMoveSent = { proposal: string; notice: string };

/**
 * One proposal of other times (GET /api/app/proposals/[id]; plans/131, part 3), for the one who chooses and for the
 * one who sent it. It answers a request (a chosen time is then booked like any call: the app opens the booking box
 * with `book`) or would move a booked call (`move`: one line and one button; POST /api/app/proposals/[id]/choose
 * { start }). "None of these work" is POST .../none, "Take back" is POST .../take-back. Each answers with the
 * proposal as it stands afterwards.
 */
export type AppProposal = {
  id: string;
  about: "request" | "call";
  role: "sender" | "chooser";
  state: "open" | "chosen" | "none" | "taken_back" | "ran_out" | "replaced";
  title: string;
  minutes: number;
  /** The sentences above the times, in order. A line with `at` has that moment written after its words (a call's time with its end when `minutes` is given), then `after`. */
  lines: AppTimedLine[];
  /** Every start that can be chosen now, in order. Empty for the sender, and once it is over. */
  starts: string[];
  /** What is said in place of the times when there are none to choose. */
  noStarts: string | null;
  /** A booked call: the box under a chosen time. `line`, the chosen time, then `after` (a full stop where it is absent: a server before plans/171, piece 3p), then `same`. */
  move: { line: string; after?: string; same: string; button: string } | null;
  /** A request: the host whose booking box takes the chosen time. */
  book: { handle: string } | null;
  /** Her own words with these times, for the person who chooses (plans/155, part 4). Absent when she wrote none, and from a server before it. */
  note?: AppHostNote;
  none: { button: string } | null;
  takeBack: { button: string } | null;
  /** Where it leads from here: the call, the request that became a call, or the host's page. */
  link: { label: string; call?: string; booking?: string; handle?: string } | null;
  notice: string | null;
};
export type AppTimedLine = { words: string; at?: string; minutes?: number; after?: string };

/**
 * The answer of GET /api/app/hosts/[handle]/book: what a customer reads before asking a host for
 * a call at a time. Every word and number is the server's; the app adds nothing up.
 *
 * GET /api/app/hosts/[handle]/now answers with the same four outcomes for a call right now
 * (plans/45-phone-apps/11-available-now.md, decision 7), the last of them as kind "now": such a
 * call has no time yet, no note, and no cancelling rule of the host's.
 */
export type AppBookSummary =
  /** The time cannot be asked for (any more). */
  | { kind: "gone"; title: string; button: string }
  /** The person is looking at their own page. */
  | { kind: "own"; title: string; words: string }
  /** The identity check comes first. `id`: the box an app since plans/200 draws; the other words are for a copy from before, which opens its ID screen. */
  | { kind: "confirm_id"; title: string; words: string; small: string; button: string; id?: AppIdBox }
  /** A time the host keeps for this person, who is already taken then by a request or call of their own: said, with a way to those, and nothing to send. */
  | { kind: "taken"; title: string; words: string; button: string }
  | {
      kind: "ok";
      /**
       * "Your identity is confirmed." (plans/200, rule 6): for a person who has passed the check this host asks
       * for. The app draws it in green above the form, and only when this same screen showed the ID box just before.
       * Not sent by a server from before plans/200.
       */
      confirmed?: string | null;
      /** For a time the host keeps for this person: its id, which goes back with the request. Null for any other time. */
      kept: string | null;
      /** A proposal of other times this start was chosen out of (plans/131): it goes back with the request as `proposal`, and the call is booked at once. */
      proposal?: string | null;
      /** A call with the member's time left and the rest by card (plans/169): both parts, which go back with the request as `part`. `price` then says both. */
      part?: { memberMinutes: number; cardCents: number } | null;
      /** The host's heading. Its account line stands under the title, so that two hosts with the same typed name can be told apart at the last step. */
      heading: AppHeading;
      title: string;
      startsAt: string;
      minutes: number;
      /** The start in the host's own time zone, in words. */
      hostTime: string;
      price: string;
      /** What is being asked for: a private one-on-one video call, and until when it can be cancelled for free. */
      what: string;
      pointsTitle: string;
      /** Whether the host offers calls as a business or as a private person, by her own statement; null when she has not said. */
      seller: string | null;
      points: AppPart[][];
      /** Which of the points are in view from the start, as places in `points`, in rising order; the others are folded under "Full details". */
      inView: number[];
      /** The note to the host: its label, and the most it can hold. */
      note: { label: string; max: number };
      /** For a paid call: the whole wording of the box that must be ticked before anything is sent, in one piece. Null for a free call. */
      cardTerms: string | null;
      /** The same wording in two parts (since 14 December 2026): the sentences beside the box, and the rest under a line that opens it. Not sent by a server from before; null for a free call. */
      cardTermsFold?: { beside: string; title: string; more: string } | null;
      /** Which wording that is; handed back with the request. Null for a free call. */
      cardTermsVersion: string | null;
      /**
       * The card on the same screen as the request, with no box to tick (plans/121-saved-cards.md,
       * plans/122-book-on-the-calendar.md). An app that knows it shows no box: pressing the button under these words
       * is the yes, and it sends `cardTerms: true` with the wording's version. Null for a free call; not sent by a
       * server from before.
       */
      card?: AppBookCard | null;
      /** That the host sees the person's ID is confirmed; null when it is not. */
      idLine: string | null;
      button: string;
      /** Makes a request sent twice count once. The app keeps the first one it was given for as long as the screen stands. */
      requestKey: string;
      /** The price and the cancelling rule this summary showed, handed back as they are when the request is sent. `currency`: the money of that price (plans/182, part 5); a server from before it sends none. */
      seen: { price: number; freeCancel: number; currency?: string };
    }
  /** A call right now, with a host who is available now: what the "ok" summary has, without a time, a note or a cancelling rule. */
  | {
      kind: "now";
      /** "Your identity is confirmed.", as in the "ok" summary. */
      confirmed?: string | null;
      heading: AppHeading;
      title: string;
      minutes: number;
      /** A call with a length: that length in words, in the asker's language ("30 minutes"). Not sent by a server from before plans/171, piece 2j. */
      length?: string;
      /**
       * A call without a length that is paid for after the call (plans/85-call-now-pay-after.md): no length is
       * shown and none is sent with the request. `minutes` then only stands for the call's first part. `price` is
       * the price by the minute.
       */
      payAfter?: true;
      price: string;
      what: string;
      pointsTitle: string;
      seller: string | null;
      points: AppPart[][];
      cardTerms: string | null;
      cardTermsVersion: string | null;
      /**
       * The box on the host's own screen (plans/151-call-now-starts-at-accept.md, part 5b), for a call that is paid
       * for afterwards: the card right there, with no box to tick and no screen of its own, as for a booked call
       * (`card` above). `nothing` is the one line under the price; `button` the box's button; `version` the wording
       * a press in the box agrees to, which goes back as `cardTermsVersion` with `cardTerms: true` (and
       * `savedCardId` for a saved card). An app that knows the box uses it and shows no tick box. Not sent by a
       * server from before. Null when the box cannot be used: every place for a card is taken and none of the
       * person's cards can pay for a call now (the screen with the tick box then takes the card for this call only).
       */
      box?: { card: AppBookCard; nothing: string; button: string; version: string } | null;
      idLine: string | null;
      button: string;
      requestKey: string;
      /** The price this summary showed, handed back as it is when the request is sent. `currency`: the money of that price (plans/182, part 5); a server from before it sends none. */
      seen: { price: number; currency?: string };
    };

/** The card part of a request (see `AppBookSummary`, kind "ok"): the person's saved cards, or the field for a new one. */
export type AppBookCard = {
  title: string;
  /** Stripe's public key: the app sets Stripe up with it before it shows the card field. */
  publishableKey: string;
  /** The cards that can be used, the one a new call uses on top. `terms` is what stands under "Card terms" when this card is chosen. */
  saved: Array<{ id: string; label: string; terms: string }>;
  /** Said in place of the card field when the person's list is full: no new card is typed then. Null otherwise. */
  full: string | null;
  change: string;
  useNew: string;
  /** The one grey line under a card typed now. */
  savedLine: string;
  termsTitle: string;
  /** What stands under "Card terms" for a card typed now. */
  termsNew: string;
  /** What to say when the card could not be saved, and the request is still not sent. */
  notSaved: string;
};

/**
 * The answer of GET /api/app/cards, and of POST /api/app/cards/[id]/first and …/remove (then with `said`):
 * "My cards" (plans/121-saved-cards.md). Never more of a card than Stripe's own words for it.
 */
export type AppCards = {
  title: string;
  /** One line above the list; the other when there is no card. */
  intro: string;
  none: string;
  cards: Array<{
    id: string;
    label: string;
    /** "expires 08/29", or "expired 08/25". */
    line: string;
    expired: boolean;
    /** The card a new call uses: it carries `usedFirst`, and no button "Use first". */
    first: boolean;
    /**
     * What a screen reader says for this card's two buttons, each one whole sentence in the asker's language: "Use
     * first: Visa ending 4242" (plans/171, piece 2h). Left out by a server from before that piece: the app then puts
     * the button's word and the card's name together itself, as it did.
     */
    says?: { useFirst: string; remove: string };
  }>;
  usedFirst: string;
  useFirst: string;
  remove: string;
  /** What a press was answered with. */
  said?: string;
};

/** The answer of POST /api/app/hosts/[handle]/book: the request that was made, to open its screen. */
/**
 * `approve`: only for a call now that was asked for with a saved card whose bank wants its customer to approve it
 * (plans/151, part 5b). The app shows the bank's own step with Stripe's kit, then asks
 * `/api/app/bookings/<id>/card-saved`, and the request is sent. Until then the host has not been asked.
 */
export type AppBookSent = { id: string; approve?: { clientSecret: string; publishableKey: string } };

/**
 * The answer of GET /api/app/bookings/[id]: one request for a call, for the customer who made it
 * or the host it was sent to. What only one of the two may see is filled only for that one.
 */
export type AppBooking = {
  id: string;
  /** Which of the request's two people is reading it. */
  role: "customer" | "host";
  title: string;
  /** The host's page, to look for another time. */
  hostHandle: string | null;
  /**
   * For the customer: the host's name and picture, shown under the title as the way to her page (plans/120,
   * decision 28). Null for the host, and when there is no page or name to show.
   */
  hostCard: { name: string; photoId: string | null } | null;
  stage: string;
  /** Where the request stands, in one sentence; and, for one that ended unsent, why. */
  stageWords: string;
  reason: string | null;
  startsAt: string;
  minutes: number;
  /** A call now that has no length (plans/85-call-now-pay-after.md): the words that stand in place of the minutes, "no fixed length". */
  noLength?: string;
  price: { label: string; words: string };
  /** While it waits for the host: by when the answer comes, with its label ("You will hear by", "Answer by"). */
  hearBy: { label: string; at: string } | null;
  /**
   * At the card step: the words about the card and by when it must be entered, and what to say when the
   * card sheet was closed and the request is still not sent (closed without a card, a card that was not
   * saved, a card not confirmed yet). Null at every other stage.
   */
  card: { title: string; words: string; button: string; /** Stripe's public key: the app sets Stripe up with it before it shows the card field (plans/120, decision 25). */ publishableKey: string; deadline: AppPart[]; givenUp: string; notSaved: string; notConfirmed: string; checkAgain: string; /** The host's heading, shown above the card's words; null when her page shows no account. */ heading: AppHeading | null } | null;
  /**
   * For the customer of a call asked for "now" that waits for its answer: the countdown. `now` is the server's own
   * clock at the moment of answering and `by` the moment the host's time is up: the app counts from the one to the
   * other, and never asks the phone's clock what time it is. The clock ("1:05") stands between `before` and
   * `after`; `up` is said once the time is over. When the request is accepted while this stands, the app opens
   * the call's page by itself. Null for every other request.
   */
  countdown: { now: string; by: string; title: string; before: string; after: string; up: string; words: string } | null;
  /** Under a request that waits for the host's answer. */
  waitingWords: string | null;
  /** The label of the button that takes the request back; null when it cannot be taken back. */
  takeBack: string | null;
  /** What the app asks before it takes the request back: the words, and the two answers. */
  takeBackSure: { words: string; yes: string; no: string } | null;
  /** The call, once there is one. */
  call: { id: string } | null;
  /** "Write to Maya", for an accepted request that became a call, while messages are on for the apps: the app names the call (`call.id`) to POST /api/app/conversations. Null otherwise. */
  write: string | null;
  /**
   * Only for the host: what she may know about the person asking, her own note, and how she answers.
   * While the request's two people may no longer act (an account closed or paused, or a block between
   * them), nothing is filled, not even the name: the page then says "This request is no longer available.",
   * for either of the two, with no step and with "Report" and "Block" under labels that name nobody.
   */
  host: {
    customerName: string;
    photoId: string | null;
    /** The accounts they have connected, when this host is handed them: by the rule of the photo (plans/132). Missing from an older server. */
    accounts?: AppShownAccount[];
    known: boolean;
    rating: { average: number; count: number } | null;
    /** What to say when there is no rating to show; null when nothing may be said about them. */
    ratingWords: string | null;
    /** Only a yes or no. */
    idConfirmed: boolean;
    /** What they wrote when asking, with its label; null when they wrote nothing, or it may not be shown. */
    words: { label: string; text: string } | null;
    /** Her private notepad about this customer; null when she may not keep one about them. */
    note: { title: string; hint: string; text: string | null; max: number; save: string; notSaved: string } | null;
    /** Accepting and declining; null once the request no longer waits. */
    answer: AppAnswer | null;
  } | null;
  /** Blocking the other person, for either of the two, once the request was sent: the button, and the question to ask first. */
  /** The link to the report form ("Report Maya"), once the request was sent or became a call; null for one that never reached the host. */
  report: string | null;
  block: { label: string; sure: string; yes: string; no: string } | null;
  /**
   * For the member whose booking waits for its month's payment (the first booking of a month takes the month's
   * money first): what that means, and the button that carries on from wherever it stopped
   * (POST /api/app/bookings/[id]/finish). Null at every other stage, for the host, and where the apps may not
   * take a month's money.
   */
  finish: { words: string; button: string } | null;
  /** While the request can still change by itself: how often the app asks again. */
  refreshSeconds: number | null;
  /** What was just done, in the answer to a step ("Your request was taken back…"); null otherwise. */
  /** For the customer of a request that its host answered with other times (plans/131): the way to choose one, while that is open. */
  chooseTime?: { proposal: string; words: string; label: string } | null;
  /**
   * For the customer of a request that waits for the host's answer for a later time: what its screen shows under the
   * time and the price when it was opened by "Open" on the home screen (plans/143-home-rows-say-what-they-are.md,
   * rule C1). `pending`: "Pending". `cancel`: "Cancel request", with the home screen's own question, which names the
   * host and says that cancelling is free (the step is POST /api/app/bookings/[id]/take-back). Null for every other
   * request, for the host, for a call asked for right now, and while the details are withheld.
   */
  opened?: { pending: string; cancel: { label: string; title: string; words: string; yes: string; no: string } } | null;
  notice: string | null;
};

/** The answer of POST /api/app/bookings/[id]/note: the host's note as it is now stored (null: there is none), and "Saved." */
export type AppNoteSaved = { text: string | null; words: string };

/** The answer of POST /api/app/hosts/[handle]/block: what to say. */
export type AppBlockDone = { words: string };

/** The answer of POST /api/app/bookings/[id]/card: what Stripe's card sheet needs. Nothing is held or charged by it. */
export type AppCardStep = { clientSecret: string; publishableKey: string; merchant: string };

/** The answer of GET /api/app/identity: where the signed-in person's identity check stands. */
/**
 * A legal document's text in pieces, exactly as the website's own reader gives them
 * (src/legal/parse.ts; written out here because this file imports nothing). The app draws them
 * as the website does: headings, paragraphs, lists, tables, set-off blocks and lines; inside
 * them plain words, bold, links (`outside`: an address outside Connect; otherwise a path of the
 * website) and blanks that are not filled in yet.
 */
export type AppLegalInline = { t: "text"; v: string } | { t: "bold"; c: AppLegalInline[] } | { t: "link"; href: string; outside: boolean; c: AppLegalInline[] } | { t: "blank"; v: string };
export type AppLegalBlock =
  | { t: "heading"; level: 1 | 2 | 3; c: AppLegalInline[]; plain: string }
  | { t: "paragraph"; c: AppLegalInline[] }
  | { t: "list"; ordered: boolean; start: number; items: AppLegalInline[][] }
  | { t: "table"; head: AppLegalInline[][]; rows: AppLegalInline[][][] }
  | { t: "quote"; lines: AppLegalInline[][] }
  | { t: "line" };

/**
 * The Identity Check Notice in effect, shown in full above the button that starts a check
 * (plans/46-agreements-live.md, decision 9): pressing the button is the person's agreement to it.
 * `href`: the path of exactly this version on the website; `agree`: the sentence above the
 * button. The app sends `name` and `version` back when it starts a check; the server writes the
 * agreement down first and starts nothing for a version that is no longer the one in effect.
 */
export type AppIdentityNotice = { name: string; version: string; title: string; href: string; open: string; blocks: AppLegalBlock[]; agree: string };

export type AppIdentity = {
  passed: boolean;
  /** A check is still being looked at by Stripe. */
  pending: boolean;
  /**
   * While Stripe is looking (plans/200, rule 9): the screen shows only these, `verifying` and `how`, and after
   * three minutes `long`. Null otherwise. A copy of the app from before reads `words`, as it did.
   */
  waiting?: { verifying: string; how: string; long: string } | null;
  title: string;
  /** What to say, paragraph by paragraph. */
  words: string[];
  /**
   * The first of `words` once more, with marks: "… follow <stripe>Stripe</stripe>'s identity confirmation
   * steps." An app that knows it draws this in the place of `words[0]`, and the marked word opens
   * Stripe's own page about its ID check, at the address the app itself holds (`STRIPE_ID_HELP`). Null once passed.
   */
  whatLine?: string | null;
  /**
   * The person's newest check was refused for its ID (plans/86-one-id-one-account.md): the sentence that says why
   * ("This ID is already linked to another Connect account…", or that the ID's number could not be read). The app
   * draws it in a box above the rest. Since plans/200 also the sentence for a check that did not go through while
   * tries are left ("Your ID has expired. …", or "The check did not go through. You can try again."), as the
   * website's page says it in its red box. Null when there is nothing of the kind to say.
   */
  refused: string | null;
  /** The sentence of the box that must be ticked before a check is started ("I am doing this check myself, with my own ID."); null when none can be started. */
  own: string | null;
  /** The label of the button that starts a check; null when none can be started. */
  button: string | null;
  /** "2 of 3 tries left"; null when it does not matter, and before a first try is used. */
  tries: string | null;
  /** The notice the button agrees to; null when no check can be started. */
  notice: AppIdentityNotice | null;
  /**
   * The one small line under the button (plans/176, part 4): "By continuing you agree to the <notice>Identity
   * Check Notice</notice>." The marked words open `notice.href`. An app that knows it shows this line and neither
   * the notice in full nor the box (`own`), which are still sent for a copy from before then. Null with `notice`.
   */
  agreeLine?: string | null;
  /** The person has agreed to the notice in effect already: the app draws no small line under the button, and its press names no notice. A server from before this sends no such field. */
  agreed?: boolean;
  small: string;
};

/** The answer of POST /api/app/identity/start: Stripe's own page for the check, to open in the browser sheet. */
/** `check`: the number of the check that was started, which the app hands back when it asks for the payout form after it (plans/176, part 3). Not sent by a server from before then. */
export type AppIdentityStart = { url: string; check?: string };

/** The answer of the follow and unfollow addresses: the sentence to show, and how the following stands now. */
export type AppFollowDone = { words: string; follow: "following" | "ended" | "none" };

/**
 * One request waiting for a host's answer, with what she may know about the person asking. A
 * request whose two people may no longer act (an account closed or paused, or a block between
 * them) is not on the list at all. Should one of the two change in the instant the list is put
 * together, only the name, the time, the length and the price are filled.
 */
export type AppWaitingOne = {
  id: string;
  /** "now": a call asked for right away, which needs its answer within minutes. */
  kind: "booked" | "now";
  name: string;
  minutes: number;
  /** "$40.00", or "free". */
  price: string;
  /**
   * The whole line after the name, in place of the minutes and the price: "30 minutes, $40.00", or for a call now
   * that has no length (plans/85-call-now-pay-after.md) "no fixed length, $20.00 per 15 minutes". Since plans/171,
   * piece 3o, on every request, in the asker's language; a server before it sends it only for a call with no length.
   */
  line?: string;
  /** The money that line names, as it is written there, for the app to colour ("$40.00"); null with nothing to pay. Missing from a server before 29 December 2026. */
  amount?: string | null;
  respondBy: string | null;
  known: boolean;
  /** How other hosts have rated them; null when there are too few ratings. Only when `known`. */
  rating: { average: number; count: number } | null;
  /** What to say when there is no rating to show ("Rating: New"); null when nothing may be said about them. */
  ratingWords: string | null;
  /** Only a yes or no. */
  idConfirmed: boolean;
  /** What they wrote when asking; empty when they wrote nothing. */
  words: string;
  /** The host's own private note about them, or null. */
  note: string | null;
  photoId: string | null;
  /** The accounts they have connected, when this host is handed them: by the rule of the photo (plans/132). Missing from an older server. */
  accounts?: AppShownAccount[];
  /** How many calls the two have had before, and when the last one began (plans/100): 0 and null when none, or when nothing may be said about them. */
  callsBefore: number;
  lastCallAt: string | null;
  /** How she answers it. */
  answer: AppAnswer;
};

/**
 * A host's own words with a "no", with times she proposes, or with an invitation, as the person they were written
 * to is shown them (plans/155-away-pause-invitation-and-note.md, rules 26 and 28): one line, `Hanna wrote: "…"`,
 * and a small "Report" that opens the report form of the request (`booking`) the note belongs to.
 */
export type AppHostNote = { words: string; report: { label: string; booking: string } };

/** The field in which a host adds such a note: the button that unfolds it, the field's name, and how long the note may be. */
export type AppNoteField = { add: string; field: string; max: number };

/**
 * The box "Decline" opens on a waiting request: the question (which names the person), its two buttons, and the
 * field for her own words with the "no" (sent as `note` with "decline"): what stands above it, and how long the
 * note may be. `note` is null where a "no" carries no note (a call asked for right now).
 */
export type AppDeclineSure = { title: string; yes: string; no: string; note: { label: string; max: number } | null };

/**
 * One person on "Earlier requests" (plans/155-away-pause-invitation-and-note.md, part 3): someone whose request to
 * this host ended without a call, as the website's list shows him. `id` is that request's: the calendar is asked for
 * with it (POST /api/app/bookings/[id]/propose-week) and the invitation is sent with it (.../invite).
 */
export type AppEarlierOne = {
  id: string;
  name: string;
  minutes: number;
  /** "Asked for ", and the moment he asked for; `askedAfter`: what follows it in a language that puts the moment first (absent from a server before plans/171, piece 3o). */
  askedWords: string;
  askedAfter?: string;
  askedFor: string;
  known: boolean;
  rating: { average: number; count: number } | null;
  ratingWords: string | null;
  words: string;
  photoId: string | null;
  accounts: AppShownAccount[];
  callsBefore: number;
  lastCallAt: string | null;
  /** The field for her own words with the invitation (part 4). Absent from a server before it. */
  note?: AppNoteField;
  /** The button "Invite" and its form's words; null where the sending would refuse her (she cannot be booked today, has not passed the identity check, no longer offers that length). */
  invite: NonNullable<AppAnswer["propose"]> | null;
};

/**
 * A connected account of a customer or follower, as a host is shown it (plans/132-hosts-see-a-customers-accounts.md):
 * the network's name, the account's name, and the link to the account. `url` is null where the app is to say the
 * words without a link: in a request to call right now, wherever it is listed. Leaving the app for the account's
 * page would switch "Available now" off, and the request with it.
 */
export type AppShownAccount = { label: string; name: string; url: string | null };

/** One request for a call right now, as the host's "Available now" screen shows it (plans/45-phone-apps/11-available-now.md, decision 6). */
export type AppNowRequest = {
  id: string;
  name: string;
  photoId: string | null;
  /** The accounts they have connected, when this host is handed them: by the rule of the photo (plans/132). Missing from an older server. */
  accounts?: AppShownAccount[];
  /** "30 minutes, $40.00", or "30 minutes, free". */
  line: string;
  /** How other hosts have rated them; null when there are too few ratings. */
  rating: { average: number; count: number } | null;
  /** What to say when there is no rating to show. */
  ratingWords: string | null;
  /** Only a yes or no. */
  idConfirmed: boolean;
  /** The host's own private note about them, or null. */
  note: string | null;
  /** The moment her time to answer is up; counted down from the answer's `serverNow`. */
  respondBy: string;
  /** What the app asks before it declines and blocks. */
  blockSure: string;
};

/**
 * The answer of GET /api/app/now, and of switching on, switching off and "still here": a host's
 * "available now" as her phone shows it. Every word is the server's, and so is every clock: the
 * screen counts down from `serverNow`, never from the phone's own time.
 */
export type AppNow = {
  /** The server's own clock at the moment of answering. */
  serverNow: string;
  title: string;
  intro: string;
  /** Why she cannot switch on at all (her profile, her payout account); null when she can. The switch is then not shown. */
  cannot: string | null;
  /** For a host who has not passed the identity check: the slide is drawn greyed out, with this under it. Null otherwise. */
  idNeeded: AppIdNeeded | null;
  /** What the slide is called, for a screen reader. It is one switch, on or off, with no time to choose (plans/84-available-now-slide.md). */
  slide: string;
  /**
   * While a period runs: its name, and whether this phone started it (`mine`). Only the place that
   * started a period keeps it alive and ends it by leaving; any other place shows it and can switch it off on
   * purpose. `line` is what stands under the slide, for the one case or the other. Null while off.
   */
  on: { period: string | null; mine: boolean; heading: string; line: string } | null;
  /** For while it is off: the heading and the words. */
  off: { heading: string; words: string };
  /**
   * For a host who charges, while a call now is paid for after the call (plans/85-call-now-pay-after.md, decisions
   * 11 and 18): the sentences that always stand on this screen, so that she is told before she takes such a call.
   */
  payAfter?: string[];
  /**
   * A call now she accepted is over, and she is not yet available again (plans/151, part 6): a phone that is in
   * front asks POST /api/app/now/again. Left out otherwise.
   */
  again?: true;
  /** Said when this phone's own period has ended without her switching it off. */
  lapsed: string;
  requests: { heading: string; empty: string; list: AppNowRequest[] };
  /** The words of a waiting request: its countdown (the clock stands between the first two), and its buttons. */
  words: { answerBefore: string; answerAfter: string; timeUp: string; hint: string; accept: string; decline: string; block: string; blockYes: string; blockNo: string; blockAgain: string };
  /** What the app says when a request arrives while another screen is in front. It names nobody. */
  arrived: { title: string; words: string; open: string; later: string };
  /** How often this phone says "still here" while its own period runs, and how often the screen asks again otherwise. */
  hereSeconds: number;
  refreshSeconds: number;
};

/**
 * The answer of POST /api/app/now/accept, decline and block. `callId`: the call that accepting made, to open its
 * page. `blockAgain`: the request whose decline went through while the block did not, so the block can be tried
 * again. `now`: the screen as it stands afterwards.
 */
export type AppNowAnswered = { callId: string | null; notice: string | null; blockAgain: string | null; now: AppNow };

/**
 * The answer of POST /api/app/now/again (plans/151, part 6). `wait`: the call is still running, ask again later.
 * `now`: the screen as it stands afterwards.
 */
export type AppNowAgain = { wait: boolean; now: AppNow };

/** The answer of GET /api/app/requests: the requests a host has to answer, grouped by the time asked for, the newest request first (plans/69, choice E). */
export type AppRequests = {
  title: string;
  /** The lines under the title: none since 15 December 2026 (an app built before draws whatever comes). */
  intro: string[];
  /** What to say when nothing waits; null when something does. */
  empty: string | null;
  groups: Array<{ startsAt: string; /** "3 people asked for this time. Choose one." */ many: string | null; /** Where several people asked for one time: "propose before you accept" (plans/69, choice O3). Null otherwise. */ proposeFirst: string | null; requests: AppWaitingOne[] }>;
  /** How often the app asks again while the list is in front. */
  refreshSeconds: number;
  /** "Times I proposed" (plans/131): the proposals she sent that still wait for the person's choice. Each opens its own screen. Absent from a server before it. `after`: what follows the moment `until` (plans/171, piece 3p); absent from a server before it, which means a full stop. */
  proposed?: { title: string; rows: Array<{ id: string; words: string; until: string; after?: string; open: string }> };
  /** "Earlier requests" (plans/155, part 3): the people whose request to her ended without a call, each with "Invite". Absent when there is nobody, and from a server before it. */
  earlier?: { title: string; rows: AppEarlierOne[] };
  // (`withChoices`, the times a customer proposed for a booked call as rows on top with a title that counted them
  // (plans/142), is no longer sent: such a time is on its call, under "Upcoming calls" on the home screen (plans/143, rule A).)
};

/**
 * What the call's own screen needs before anyone enters (plans/45-phone-apps/09-the-call.md): the
 * times, the other person's name, and every sentence the screen says. Who may enter is not in it:
 * that is decided when the entry pass is asked for.
 */
export type AppRoom = {
  id: string;
  role: "customer" | "host";
  /** The other person, as this person knows them. */
  other: string;
  startsAt: string;
  /** The call's end as it is now. It moves when time is added; the screen follows it and never moves it back. */
  endsAt: string;
  opensAt: string;
  /** The server's clock when this was put together. */
  serverNow: string;
  /** Nothing stands in the way of entering once the room is open. When false, the call's own page says what does. */
  ready: boolean;
  /** For the host: her private note about the customer, to read (folded) while she waits. Never shown during the call. */
  about: { title: string; text: string } | null;
  /** From this many seconds before the end, the screen asks every `askEverySeconds` where the call stands. */
  watchSeconds: number;
  askEverySeconds: number;
  /** From this many seconds before the end, the clock counts down in the open. */
  countdownSeconds: number;
  /**
   * A call now that is paid for after the call (plans/85-call-now-pay-after.md): it has no fixed length. Its end
   * moves by itself, later or sooner, and the screen takes whatever end the server says. Outside the countdown the
   * clock says how long the call has run (`running`, "This call has run for"), and under it stands when the call
   * ends and why. `askSeconds`: how often the screen asks where the call stands for all of the call. `first`: how
   * the call stood when this was put together.
   */
  /**
   * `goneSeconds` (plans/151, part 4): a call now is over for both when one of them has been out of it for this
   * long. An app that reads it hangs up with one press on the red button, and counts the seconds down for the one
   * who stays. A server from before part 4 sends none: the app then keeps its two choices.
   */
  payAfter?: { askSeconds: number; running: string; first: AppPayAfterLine | null; goneSeconds?: number };
  /**
   * The pace of the notes about connection quality the call's screen sends in the background, as the website's
   * call screen keeps it (plans/45-phone-apps/09b-during-the-call.md, decision 3): how often "still reporting"
   * is noted, how often what was noted is sent, and the most notes in one sending.
   */
  quality: { confirmEverySeconds: number; sendEverySeconds: number; perBatch: number };
  words: {
    check: string;
    join: string;
    joining: string;
    /**
     * These three, and `payAfter.running`: the words before the clock ("Starts in"), for a copy of the app that
     * puts the two together itself. English in every language. A copy since plans/171, piece 2l, says the whole
     * clock line from its own list (the area "room") and does not read them.
     */
    startsIn: string;
    timeLeft: string;
    endsIn: string;
    ended: string;
    results: string;
    oneMoment: string;
    disconnected: string;
    takenOver: string;
    takenOverSmall: string;
    useThisPhone: string;
    endNow: string;
    /** The question before the press, with what it costs this person on this call. */
    endNowSure: string;
    /** The same question while the booked start has not come yet (the room opens a little early). */
    endNowSureEarly: string;
    endNowYes: string;
    endNowNo: string;
    ending: string;
    endFailed: string;
    tryAgain: string;
    notJoined: string;
    left: string;
    otherCameraOff: string;
    sharing: string;
    reconnecting: string;
    joinAgain: string;
    cameraWhy: string;
    microphoneWhy: string;
    cameraRefused: string;
    microphoneRefused: string;
    /** Before a call, where the microphone is refused: "Join call" waits for it (plans/153, part 3). Not sent by a server from before that part. */
    microphoneNeeded?: string;
    openSettings: string;
    allow: string;
    cameraOn: string;
    cameraOff: string;
    microphoneOn: string;
    microphoneOff: string;
    turnCamera: string;
    loudspeaker: string;
    earpiece: string;
    leave: string;
    youLeft: string;
    backToCall: string;
    /** Said for a moment when the call's end has moved later. */
    timeAdded: string;
    /** Android: the notice in the phone's top bar for as long as the person is in the call, and the sentence on why the phone is asked to allow notices. */
    noticeTitle: string;
    noticeText: string;
    noticeWhy: string;
    /** The text chat of the call: nothing of it is kept. */
    chat: string;
    chatNew: string;
    chatEmpty: string;
    chatWrite: string;
    chatSend: string;
    chatClose: string;
    chatYou: string;
    chatNotSent: string;
  };
};

/** A sentence with times of day in it: the app writes each `clock` (a moment) as a time of day in the phone's own zone, "1:58 PM". */
export type AppClockPart = string | { clock: string };

/**
 * What stands under the clock of a call that is paid for afterwards (plans/85-call-now-pay-after.md, decisions 7 and
 * 14). `line`: while the countdown does not run. `countdown`: the reason beside the countdown of the last 2 minutes;
 * null when the server knows none (the screen then shows the countdown alone and asks again).
 */
export type AppPayAfterLine = { line: AppClockPart[]; countdown: AppClockPart[] | null };

/**
 * The entry pass: what the video kit needs to enter this call's room, and the call's end and the server's clock as they are now.
 * `otherCame`: the other person is in this call (in its room right now, or in it since the booked start). "End call
 * now, for both" is offered only then, or once they come in (src/lib/safety/calls.ts).
 */
export type AppPass = { token: string; serverUrl: string; endsAt: string; serverNow: string; otherCame: boolean };

/**
 * The pass for one connection check (plans/45-phone-apps/09c-the-connection-check.md): a private
 * test room of its own, never a call's room. The pass can send into that room and cannot receive.
 * What the check finds is worked out on the phone and never sent back.
 */
export type AppConnectionPass = { token: string; serverUrl: string };

/**
 * What goes back with a press on a choice for more time, exactly as it was given: how the server said that
 * choice would be paid on a call booked with a membership. Null for any other call.
 */
export type AppMoreTimeShown = { paidFrom: "membership" } | { paidFrom: "card"; priceCents: number } | null;

/** One number of minutes that can be asked for: the words on its button, the words while the press is on its way, and what goes back with the press. */
export type AppMoreTimeChoice = { minutes: number; label: string; busy: string; shown: AppMoreTimeShown };

/**
 * More time during a call, as the call's screen shows it (plans/45-phone-apps/09b-during-the-call.md,
 * decision 4). Every sentence, every price and how each choice is paid are the server's: the app
 * shows them, and sends back what it showed.
 */
export type AppMoreTime = {
  /** Where a request stands ("Checking your card…", "Asked for 10 more minutes. Waiting for Maya."), or what became of the last one; null when there is nothing to say. */
  words: string | null;
  /**
   * For the customer, while the server's clock says asking is open and no request waits. `choices`: what can be
   * asked for, each with the words on its button, the words to show while the press is on its way, and what goes
   * back with the press. It can be empty: then `small` says why nothing can be added. Otherwise `small` says how
   * it is paid.
   *
   * `other`: a number of minutes the customer types himself ("Other" on the website). `choices` there holds every
   * whole number that can be asked for right now, each exactly as a quick choice is: the app looks the typed number
   * up, shows that entry's `label` and sends that entry. It works out no price. `range` is what it says when the
   * typed number has no entry. Null when no number can be asked for.
   */
  ask: {
    title: string;
    choices: AppMoreTimeChoice[];
    small: string;
    other: { label: string; fieldLabel: string; ask: string; range: string; choices: AppMoreTimeChoice[] } | null;
  } | null;
  /**
   * For the host, once the money for a request is ready: the request and its two buttons. `accept` is null
   * when it is too late to accept (declining still goes).
   */
  answer: { id: string; words: string; accept: string | null; decline: string } | null;
};

/** Where a call stands, asked near its end and after a lost connection. `moreTime`: null when nothing about more time is to be shown or done at this moment. */
export type AppCallLive = {
  endsAt: string;
  serverNow: string;
  cancelled: boolean;
  safetyEnded: boolean;
  moreTime: AppMoreTime | null;
  /** For a call now that is paid for afterwards, while it goes on: what stands under the clock (plans/85-call-now-pay-after.md). */
  payAfter?: AppPayAfterLine | null;
};

/** The answer of POST /api/app/calls/[id]/more-time: the request was written. "checking": the bank's answer is not known yet. Where it stands is then read with `live`. */
export type AppMoreTimeAsked = { state: "waiting" | "checking" };

/** The answer of POST /api/app/calls/[id]/more-time-answer. */
export type AppMoreTimeAnswered = { answer: "accepted" | "declined" };

/**
 * "End call now" went through: the press is saved (or the call was over already), and nobody gets a new entry pass.
 * `closed`: the video service has confirmed that both are out. The screen after it is read on its own, and says
 * "it is being closed" until that is so.
 *
 * `ended: false`: the other person is not in the call (not in its room, and not since its start), so nothing was ended and the room stays open for
 * them (src/lib/safety/calls.ts). The app is back at "Join call", as after "Step out".
 */
export type AppEnded = { ended: true; closed: boolean } | { ended: false };

/**
 * The screen after "End call now" (plans/51-end-call-now.md, decision 19): who ended the call,
 * what that means for the money, and the three choices with what each does. No account id travels:
 * "Block" names only the call, and the server works out who the other person is.
 */
export type AppEndedScreen = {
  title: string;
  lines: string[];
  what: string;
  /** `money`: for the customer of a call that is charged, that a report does not change the charge. Null for everyone else. */
  report: { label: string; what: string; money: string | null };
  /**
   * `done`: this person has blocked the other one already; `doneWords` says so and nothing more, and the button (then
   * "Block ... again") stays, because blocking again tries once more to cancel the calls still to come.
   * `sure`, `yes`, `no`: the question the app asks once more before it blocks.
   */
  block: { label: string; what: string; done: boolean; doneWords: string; sure: string; yes: string; no: string };
  neither: { label: string; what: string };
  /** That this person can rate the call on its results screen. Null when they cannot, or have rated it. */
  rate: string | null;
  /**
   * The stars on this screen itself (plans/125-stars-at-once.md): the same choices as on the results screen, sent
   * to POST /api/app/calls/[id]/rate. `soon`: they are seconds away, `words` say so, and the app reads the screen
   * again by itself. Null, or left out by a server from before it, when there are none to show.
   */
  stars?: { state: "open"; title: string; hint: string; choices: Array<{ stars: number; label: string; sure: string }>; send: string; no: string } | { state: "soon" } | null;
  /** The words of the way to the call's results, where "Neither" also leads. */
  results: string;
};

/** "Block" from that screen went through: what to say. */
export type AppBlocked = { notice: string };

/** The report form (the website's, without reports about diary posts, which the app does not have). */
/**
 * A host's new videos shown as posts (plans/103-new-videos-as-posts.md, part 3). Every sentence is the server's.
 *
 * `picture`: the path of the video's picture on Connect's own server (it hands on the network's picture and keeps
 * no copy). `player`: the network's own player, which the app loads only after a press on play. `address`: the
 * video's own page at the network. The app shows no link to it (the founder, 9 December 2026); play opens it only
 * for a player this copy of the app cannot show inside itself.
 */
export type AppVideo = { id: string; network: string; words: string; publishedAt: string; hidden: boolean; picture: string; player: string; address: string; play: string };
/** The videos on a host's page. `own`: she is looking at her own page, and has "Hide" and "Show again". `report`: the label of "Report" under a video, or null. */
export type AppVideos = { title: string; note: string; shownFirst: number; more: string; list: AppVideo[]; own: boolean; report: string | null; hide: string; showAgain: string; hiddenNote: string };
/** One card of the home feed. The host is named by her page's handle; her account id stays on the server. */
export type AppFeedCard = {
  video: AppVideo;
  host: { handle: string; name: string; photoId: string | null; price: string };
  /** The mark on a card of a host the person does not follow ("Suggested"), or null. A copy of the app from before part 7 does not know it and shows the card without the mark. */
  suggested?: string | null;
};
/**
 * The home feed, "New from my hosts". `cards`: the first ones. `rest`: the numbers of the posts that follow, in
 * their order; the app asks for them `atATime` at a time (GET /api/app/feed?ids=…) as the person nears the end.
 * `hosts`: the handles of the hosts of whom the person may see posts now; a screen that stays open drops the cards
 * of any other host. `available`: the handles of those who are available now.
 */
export type AppFeed = {
  title: string;
  note: string;
  /** Text cards only for a copy of the app that knows them (plans/144, part 4). */
  cards: Array<AppFeedCard | AppFeedTextCard>;
  rest: string[];
  atATime: number;
  hosts: string[];
  available: string[];
  report: string;
  callNow: string;
  book: string;
  loading: string;
  end: string;
  more: string;
  /** Of `hosts`, the ones who are suggested hosts (not followed) right now (part 7). A server from before part 7 does not send it. */
  suggestedHosts?: string[];
  /** Of `hosts`, the ones with a video in this feed, not text posts alone (plans/144, part 4). Sent with text posts only. */
  videoHosts?: string[];
  /** What a screen reader says for the "…" on a card (plans/144, part 4). Sent with text posts only. */
  menu?: string;
};
export type AppFeedMore = { cards: Array<AppFeedCard | AppFeedTextCard> };

/**
 * A host's short text post (plans/144-text-posts-by-hosts.md, part 4). Only sent to a copy of the app that knows
 * them (`TEXT_POSTS_FROM` in rules.ts). `takenDown` (the founder's few words) and `waiting` (hidden by reports until
 * the founder has looked) are only ever set for her own post on her own page.
 */
export type AppTextPost = {
  id: string;
  words: string;
  publishedAt: string;
  takenDown: string | null;
  waiting: boolean;
  /**
   * On a post the founder took down: the whole sentence, "Removed by Creator Blvd: advertising another service", in
   * the asker's language (plans/171, piece 3u). A server from before it sends none, and a copy of the app from
   * before it writes `AppPosts.takenDown` and then the founder's words.
   */
  takenDownSaid?: string | null;
};
/** A text post as a card of the home feed. Never a suggested host's: a suggestion shows her newest video. */
export type AppFeedTextCard = { text: AppTextPost; host: AppFeedCard["host"] };
/**
 * The line a host writes a post in ("What's new, Ana?"), on her own page and on Home. The count beside "Post" is
 * made by the app from `max`, `redFrom` and the two words ("482 left", "3 over"). On her own page the line can be
 * closed, and then has no "Post": `closed` is the sentence when two of her posts were taken down, `idNeeded` the
 * line and the way to the ID check when she has not passed it. `see`: on Home only, the way to her own page after
 * a post went through, where the post stands.
 */
export type AppWriteBox = { /** Her name and photo, beside the line. */ name: string; photoId: string | null; ask: string; post: string; max: number; redFrom: number; left: string; over: string; closed: string | null; idNeeded: AppIdNeeded | null; see: { label: string; handle: string } | null };
/** What "Post" answers: the sentence to show. A refusal comes as a refusal, with its sentence; her words stay in the line. */
export type AppPostDone = { said: string };
/**
 * A host's posts on her page, videos and text posts in one order (part 4), for a copy that knows text posts; it
 * then reads this in place of `videos`. `next`: where "Show more" goes on from, asked as `?after=`; null once her
 * first post is in the list. The list sent with `after` is the whole list down to there, not only the new ones.
 */
export type AppPosts = {
  title: string;
  /** The line about the players' cookies, for the networks of the videos in the list. Null while no video is in it. */
  note: string | null;
  list: Array<{ video: AppVideo } | { text: AppTextPost }>;
  more: string;
  next: string | null;
  own: boolean;
  /** "Report", for someone signed in who is not her; null otherwise. */
  report: string | null;
  /** What a screen reader says for the "…" on a post. */
  menu: string;
  hide: string;
  showAgain: string;
  hiddenNote: string;
  /** On a text post only she sees: hidden by reports, or taken down (the founder's words follow `takenDown`). */
  waiting: string;
  takenDown: string;
  onlyYou: string;
  /** "Delete" on her own text post, with the question asked first. Null to anyone else. */
  remove: { label: string; title: string; words: string; yes: string; no: string } | null;
  /** Where she writes. Null to anyone else. */
  write: AppWriteBox | null;
  /**
   * How each of her posts did, by the post's number: "320 views · 32 opened your page (10%) · 3 requests"
   * (plans/161-post-results.md, part 4). Only ever sent to her, on her own page, and only for a post that has a
   * line. A server from before it sends none.
   */
  results?: Record<string, string>;
};
/** The slide "Show my new YouTube videos on Connect" under a confirmed account. `failing`: the line for a channel that could not be read for days. */
export type AppVideosSlide = { label: string; on: boolean; words: string; failing: string | null };

/**
 * The one slide "Show my YouTube videos" beside a linked account (plans/205-one-videos-slide.md; the key keeps the
 * name it had as "Show my newest videos to hosts I book", plans/166-a-customers-videos-for-his-host.md). One press
 * moves a host's new videos as posts and a person's newest videos for the hosts they book. `channel` goes back with
 * a press, so that a yes is only ever given for the channel this screen showed (plans/166, rule 2a). `words`: the
 * lines under it while it is on, one for each of the two that is on; `failing`: that her channel could not be read
 * for days. A server from before the one slide sends neither.
 */
export type AppHostVideosSlide = { label: string; on: boolean; channel: string; failing?: string | null };

/**
 * A customer's newest videos, for the host he books (plans/166, part 2): three at most, the newest first. For each,
 * its number at YouTube (the app builds the address a press opens from it), its title, when it was published, and
 * its small picture as base64 JPEG bytes, or null when there is none. `title`: "Sam's newest videos", the row's
 * heading. Whenever there is nothing to show, the row is empty and so is the heading; the answer never says why.
 */
export type AppCustomerVideos = { title: string; videos: Array<{ key: string; title: string; at: string; picture: string | null }> };

export type AppReportForm = {
  title: string;
  /** The line at the top. That the call was ended is said only when true (it really was ended with the call's button); for a customer, what a report means for the call's money comes with it, or alone. */
  stopped: string | null;
  words: string;
  /**
   * "Read the rules.": the middle part opens the website's rules page. Null for a form opened from a
   * message: that page speaks about things the apps do not have, so until the apps have a rules page
   * of their own the form names none (plans/45-phone-apps/17b-messages-between-two-people.md, Astra's point 2).
   */
  rules: { before: string; link: string; after: string } | null;
  what: string;
  choose: string;
  reasons: { key: string; label: string }[];
  more: string;
  textMax: number;
  send: string;
  danger: string;
  /**
   * One picture, chosen on the form (plans/203-after-a-bad-call.md, part C): the button's two labels, what is said
   * in red about a picture that cannot be used, the largest one in bytes, and the reasons that take no picture
   * (the button is not there while one of them is chosen). Null for a report that takes none (one about a video
   * or a text post); left out by a server from before it.
   */
  picture?: { add: string; change: string; wrongKind: string; tooLarge: string; maxBytes: number; noReasons: string[] } | null;
};

/**
 * The thank-you, with the report's number. `receipt`: only when the block that follows a report did
 * not go through cleanly (the website then shows its receipt page): the report's number, the
 * sentence above the button, and the button that blocks the person the report was about
 * (POST /api/app/report/saved/[reference]/block, which answers `AppBlocked`). Null, or missing in
 * an answer to an older copy's eyes, when all went as it should.
 */
export type AppReportSent = {
  notice: string;
  receipt: { reference: number; words: string; button: string } | null;
  /**
   * "Add a picture on the website" (plans/62-stand-in-hosts.md, part 2, decision 17): the button's label and the
   * page of the report on the website, which the app opens in the phone's browser. Null, or missing, for a report
   * that takes no picture.
   */
  /** `upload`: where the app sends the picture that was chosen on the form (plans/203, part C); `lost`: what it says when that did not get through. */
  picture: { button: string; href: string; upload?: string; lost?: string } | null;
  /** A host's ID choice, when this report made it two people (plans/203, part B): the same box as after a call. */
  idChoice?: AppIdChoice | null;
};

/** The answer of POST /api/app/report/saved/[reference]/picture: what became of the picture, and whether it was added. */
export type AppReportPicture = { said: string; added: boolean };

/**
 * One payment of a call as its results show it: the call's own, or one for time added during the
 * call. Every sentence and figure is the server's. What was given back is there as a figure, with
 * who gave it back and where it stands; never a message that went with it.
 */
export type AppReceipt = {
  title: string;
  /** What was held, charged or used, in one sentence. */
  headline: string;
  /** While the money is still to be taken: what the record gives now, and when it is taken. */
  toBe: AppPart[] | null;
  /** Smaller lines under it: that the amount comes once the record is final, or why nothing was charged. */
  small: string[];
  /**
   * The figures of a payment that was charged. For the host also Connect's fee, her share and whether
   * it was paid out; for the customer those rows are not there.
   */
  rows: Array<{ label: string; value: AppPart[] }>;
  /** A record that changed after the charge, a bank dispute, a frozen month. */
  warnings: string[];
  givenBack: string[];
};

/**
 * The answer of GET /api/app/calls/[id]/results: what the page after a call shows one of its two
 * people (plans/45-phone-apps/10-after-a-call.md). No account id travels. Nothing in it is about a
 * project, a contribution, a diary or a tip, and nothing about asking for a refund.
 */
export type AppResults = {
  id: string;
  role: "customer" | "host";
  title: string;
  /** "Call with Maya", and "(you are the host)". */
  who: string;
  roleWords: string;
  /** The booked times and the booked length, and what of it was added during the call. */
  booked: AppPart[];
  /**
   * The rating, private and final. "given": this person has rated. "open": the stars to choose from, each with the
   * question the app asks once more before it sends it (`send` is the yes, `no` the no). "not_yet": the call is not
   * over, or it is not yet known how long the two were in it together. "too_late": the days to rate it are over. "never": it cannot be rated (the two were not in
   * it together for long enough, or its record is not clear). Null for a call that was never to be rated: a
   * cancelled one, or one ended with the earlier button.
   */
  rating:
    | {
        state: "given";
        words: string;
        /**
         * The stars as shapes (plans/157-next-call-first.md): how many were given, the question over them and what
         * each star is called. `changeUntil`: until when another star can still be pressed (five minutes from the
         * first press), or null once the rating stands. Left out by a server from before it; an app from before it
         * shows `words`.
         */
        stars?: number;
        title?: string;
        labels?: string[];
        changeUntil?: string | null;
      }
    | { state: "open"; title: string; hint: string; choices: Array<{ stars: number; label: string; sure: string }>; send: string; no: string }
    | { state: "not_yet"; words: string; /** The stars are seconds away (plans/125): the app reads the screen again by itself. Left out otherwise, and by a server from before it. */ soon?: boolean }
    | { state: "too_late"; words: string }
    | { state: "never"; words: string }
    | null;
  /** For the host: her private notepad about the customer; null when she may not keep one about them. Never in a customer's answer. */
  note: { title: string; hint: string; text: string | null; max: number; save: string; notSaved: string } | null;
  /** For the host, beside the notepad: her notes with a date about the customer. Null wherever `note` is null. Drawn by an app from before plans/139 only. */
  datedNotes: AppDatedNotes | null;
  /** The call's start, with `note`: a touch on her notes writes this day as a line to type under (plans/139, rule 7). Left out by a server from before it. Read only by an app from before plans/164. */
  callAt?: string;
  /**
   * A note for each call (plans/164, rule 12); left out by a server from before it. `own`: this call's own note, saved
   * with POST /api/app/calls/[id]/call-note; null after a missed or cancelled call. `earlier`: their calls before this one.
   */
  callNotes?: { own: AppCallNote | null; earlier: AppCallNote[] };
  /**
   * With `callNotes`: the grey words in this call's own note while it is empty, "Anything that helps my future calls
   * with Sam". Left out by a server from before it: an app then says "Add a note…".
   */
  ownNoteHint?: string;
  /**
   * For the host, right after a call (plans/124-invite-after-a-call.md): inviting this customer to her membership.
   * "invite": `button` is sent to POST /api/app/calls/[id]/invite. "invited": `words` say until when the invitation
   * is open. Null, or left out by a server from before it, where nothing is shown. Never in a customer's answer.
   * `hours` (plans/163-add-time-then-invite.md): her hours have no room for one more member, so the button opens the
   * screen "Invite Sam" with the calendar of her hours, which sends { hours } to the same address.
   */
  /**
   * For a host who has no membership yet, after a good call (plans/199-first-membership-after-a-call.md): the one
   * button "Offer Sam a membership", and the heading and "Not now" of the form it opens in place. The form itself is
   * the Membership screen's, asked of its own address. Left out where there is no such box, and by an older server.
   */
  createMembership?: { button: string; title: string; notNow: string; /** Drawn above the stars, for a host who leaves her calls unrated (the founder, 31 December 2026); an app from before it draws the box under them. Sent only when true. */ above?: boolean } | null;
  invite?: { kind: "invite"; button: string; hours?: AppInviteHours | null; /** What the button asks before anything is sent (plans/195-invite-with-a-message.md). Left out by an older server, and where her offer could not be read: the button then invites at once. */ ask?: AppInviteAsk | null } | { kind: "invited"; words: AppPart[] } | null;
  /**
   * For the customer: the follow box. `handle` names the host at the addresses for following
   * (/api/app/hosts/[handle]/follow, unfollow, choices). "following": `standing` says so and `button` unfollows;
   * "to-come": the follow that comes by itself after a call is still to come, and `button` says "don't follow";
   * "offer": `button` follows. `online`: the offer to be emailed when she is available now.
   */
  follow: { handle: string; box: "following" | "to-come" | "offer"; words: string | null; standing: string | null; button: string; online: { label: string; small: string } | null } | null;
  /** A call ended with the call's red button: who ended it and when, and the rule the charge follows, as this person may read it. */
  ended: AppPart[] | null;
  /** A cancelled call: by whom and when. */
  cancelled: AppPart[] | null;
  /** For the customer, while the host's page can be opened and no block stands between the two. */
  bookAgain: { label: string; handle: string } | null;
  /**
   * "Next call with Maya Chen" (plans/157-next-call-first.md): only in an answer that was asked for with `?next=1`,
   * which the app does once, when it comes from the call screen. The host's page to open with her calendar alone,
   * the screen's title, its "Skip", and what is said on this screen once a request made there has reached her.
   * `wait`: not known yet (the call's record is a second or two away): ask again. Null: straight to this screen.
   */
  next?: { handle: string; title: string; skip: string; sent: string; /** The length that has times, where the one her page opens with has none: the ordinary one, and a member's. */ length?: number; mlength?: number } | { wait: true } | null;
  /**
   * The call this customer already has with the host, still to come (plans/157, part 3): "Your next call with
   * Maya Chen is on", the call's start for the app to write in the phone's own time, and the call to open.
   * `words`: the sentence's beginning, never empty, which an app from before plans/171 draws before the moment.
   * `parts`: the whole sentence in the asker's language, cut at the moment, with the sentence's own spaces
   * (plans/171, piece 2n): a language may put words after the moment, or none before it.
   */
  coming?: { words: string; parts?: { before: string; after: string }; at: string; call: string } | null;
  /** "Write to Maya", on the website's condition and while messages are on for the apps: the app names this call to POST /api/app/conversations. Null otherwise. */
  write: string | null;
  /** For a call that took place or was ended: the way to the screen with "Report", "Block" and "Neither". Null also when the other person's details have been removed. */
  afterEnd: { label: string } | null;
  /**
   * For the customer of a call that was paid for afterwards, while a part of it is owed (plans/85-call-now-pay-after.md,
   * decision 8): the way to the call's page, where it is paid ("Pay what I owe for this call").
   */
  payOwed?: { label: string };
  /** For a call that has no such screen (a cancelled one): the report form, and blocking the other person, with the question to ask first. Both null when the other person's details have been removed. */
  report: { label: string } | null;
  block: { label: string; sure: string; yes: string; no: string } | null;
  /** One for each payment of the call. Empty for a free call: then `free` says so. */
  receipts: AppReceipt[];
  free: string | null;
  /**
   * Where the call's record stands, for the two people (the founder, 21 December 2026): `label` and `note` only
   * while it is not final or needs review; in `totals` the time together, where no receipt already says it.
   * Nothing small under it any more.
   */
  record: { label: string | null; note: string | null; byHand: string | null; totals: Array<{ label: string; value: string }>; small: string | null };
  /** When each was connected: no longer sent (null). The founder reads it on the website. */
  periods: { title: string; none: string; groups: Array<{ title: string; stretches: AppPart[][] }> } | null;
  /**
   * The one page after a call, with less to read (plans/153-after-a-call-less-to-read.md). Left out by a server from
   * before it: the app then draws "Report" and "Block" from `afterEnd`, `report` and `block`, as it did.
   * `when`: the call's start and its length in minutes, which the app writes as it writes every call's time.
   * `money`: the one line about the money; null where there is none. `details`: the link that opens the receipts,
   * the record and the connection times; `open`: they stand open (a bank dispute, a review, a changed record).
   * `actions`: "Report" and "Block", with the question to ask before a block; null when the other person's details
   * have been removed. `front`: the two stand in front as buttons (a booked call that one of them ended with "End
   * call now"); otherwise behind the button read out as `more`.
   */
  summary?: {
    /** `noLength`: for a call now that is still running (plans/152, part 3), the words to show after the start, in place of the end `minutes` would give. */
    when: { at: string; minutes: number; noLength?: string };
    money: string | null;
    details: string;
    open: boolean;
    more: string;
    /**
     * `under`: after 1 or 2 stars, "Report" and "Block" also stand right under the stars
     * (plans/203-after-a-bad-call.md, part A); `block`: false for someone who has blocked already, who gets
     * "Report" alone there. Null, or left out by a server from before it: nothing stands under the stars.
     */
    actions: { front: boolean; report: string; block: { label: string; sure: string; yes: string; no: string }; under?: { block: boolean } | null } | null;
  };
  /**
   * A host's choice "Only people who have confirmed their ID." (plans/203, part B): the box "Who can ask me for a
   * call", with its tick and "Save", once she has blocked or reported two of the people of her last five calls, on
   * the screen of the call with the second of them. Saved at the Hosting screen's own address. Null, or left out:
   * no box.
   */
  idChoice?: AppIdChoice | null;
};

/** The box "Who can ask me for a call" outside the Hosting screen (plans/203, part B): its heading, its tick and "Save". */
export type AppIdChoice = { title: string; label: string; save: string };

/** The answer of POST /api/app/calls/[id]/rate: the rating was saved. */
export type AppRated = { notice: string };

/**
 * "Add time, then invite" (plans/163-add-time-then-invite.md): a host's hours have no room for one more member.
 * `week`: what her usual week must hold in all, in minutes, before one fits; `name`: the person, as the button names
 * them. The app shows its screen "Invite Sam" (the words are in src/lib/home/invite-hours.ts) with the calendar of
 * her hours from GET /api/app/hosting/calendar, and sends what she painted as { hours: { remove, add, dates } } to
 * the step that invites. Her hours are then saved first, by the rules of POST /api/app/hosting/calendar/set.
 */
export type AppInviteHours = { week: number; name: string };

/**
 * What "Invite Sam to my membership" asks, in place, before anything is sent (plans/195-invite-with-a-message.md):
 * its heading, what her members pay and get, the hint in the box for a few words to this person, its two buttons,
 * and the longest message in characters. The app sends what she wrote as `message` with the step "invite".
 */
export type AppInviteAsk = { title: string; what: string; hint: string; yes: string; notNow: string; max: number };

/** The answer of POST /api/app/calls/[id]/invite: the customer of the call was invited to the host's membership. */
export type AppInvitedAfterCall = { notice: string };

/**
 * The newest open invitation to a host's membership (plans/124-invite-after-a-call.md), which the app shows once in
 * a box over whatever screen is in front. It comes with the list of memberships (GET /api/app/memberships), which
 * the app asks while it is at the front. `inviteId` is what the phone remembers having shown; `membershipId` is
 * what "Accept" opens (the screen memberships/[id], with the terms and "Join").
 *
 * `message`: the few words the host sent with it and the name they are signed with, or null
 * (plans/195-invite-with-a-message.md). `decline` ends the invitation: POST /api/app/memberships/[id]/decline-invitation
 * with { invite }.
 */
export type AppInvitationPop = { inviteId: string; membershipId: string; title: string; message: { words: string; from: string } | null; words: AppPart[]; accept: string; decline: string };

/**
 * The record of a call's connection, as the website's results page shows it with a refund request
 * (plans/45-phone-apps/10b-refunds.md, decision 5; plans/173-call-connection-trusted-record.md):
 * one row for each person with about how long at each grade, as the video service told Connect's
 * own program in the call, and when each person was connected and why each connection ended.
 * Only where that program saved nothing are the rows what each person's own device reported, and
 * `source` says so. Every sentence and every length is the server's.
 */
export type AppRefundRecord = {
  title: string;
  /** What the record is and is not, in short lines: behind the small "i" beside the title. */
  about: { label: string; lines: string[] };
  /** Said when there is no report of the call at all: then there are no rows. */
  unknown: string | null;
  /** Said over the rows when they are what the two devices reported. */
  source: string | null;
  gradesTitle: string;
  columns: string[];
  /** One row for each person, by name ("Maya"), the host first; one cell for each column. Empty when there is no report. */
  rows: Array<{ label: string; cells: string[] }>;
  /** When each person was connected, the person's name first. */
  connections: AppPart[][];
};

/**
 * One payment of a call, for its host, with what she can still do with it. A payment is in one of
 * two moments, and each has its own words, which the app never mixes:
 *
 * "before": the money has not been taken. While a refund request waits for her answer she
 * chooses what to CHARGE for it (`charge`: in full, less, or nothing).
 *
 * "after": the money was taken. She can GIVE BACK all or part of it (`giveBack`) until her share
 * is sent to her; after that only `collected` is there, a sentence and no choice.
 *
 * Null: nothing is on hold and nothing was charged.
 */
export type AppRefundPayment = {
  paymentId: string;
  /** Which payment it is, as its receipt is headed. */
  title: string;
  moment: "before" | "after" | null;
  /**
   * Shown in the order `nothing`, `less`, `full`: "Full refund", "Partial refund:", "No refund" (the founder, 24 December
   * 2026). Beside `less` she types how much goes back. `lessMostCents`, `lessOver`: the most that can be, and the red
   * line for more than that; left out by a server from before them.
   */
  charge: { legend: string; full: string; less: string; lessField: string; lessHint: string; nothing: string; lessMostCents?: number; lessOver?: string } | null;
  /**
   * `label` says up to how much. `requestId` was made for this showing of the form and goes back with it: a
   * second try of the same press uses it again, so that it can only ever count once.
   */
  giveBack: { /** The one line the form is folded behind until it is pressed ("Refund", "Refund more"); none from a server before it. */ open?: string; label: string; messageLabel: string; messageMax: number; button: string; hint: string; requestId: string } | null;
  collected: string | null;
};

/**
 * The answer of GET /api/app/calls/[id]/refund: what the website's results page says about a
 * refund to one of the call's two people (plans/45-phone-apps/10b-refunds.md). No account id
 * travels. Nothing a person at Connect typed is in it: in its place a sentence says where to
 * read it.
 */
export type AppRefund = {
  id: string;
  role: "customer" | "host";
  /**
   * For the customer, while they can still ask and have not: until when, and the two reasons. A reason with
   * `record` is sent only after the customer was shown the call's connection record
   * (GET /api/app/calls/[id]/refund/record), with the mark that came with it.
   */
  ask: { title: string; intro: AppPart[]; reasons: Array<{ reason: "connection" | "other"; label: string; noteLabel: string; record: boolean }>; noteMax: number; send: string; no: string } | null;
  /** A request exists: who asked and why, the answer once there is one, and where it stands. */
  request: {
    title: string;
    asked: AppPart[];
    /** What the customer wrote. */
    note: string | null;
    decided: { head: AppPart[]; lines: string[]; small: string | null } | null;
    /**
     * Only for the call's host, on a request the app answered by itself, while her home row for it is still out
     * (plans/177, part 1): once this answer is on her screen the app sends POST /api/app/refund-notices { away }.
     * Left out otherwise, and by a server from before it.
     */
    autoNotice?: true;
    /** The host's message with her answer; for a decision by Connect, where to read the reason. */
    message: string | null;
    standing: AppPart[] | null;
    /** The connection record saved with the request: only where the reason is the connection. */
    record: AppRefundRecord | null;
    recordGone: string | null;
    /** For the host, BEFORE the money is taken: the answer for every payment that has a `charge`, sent together. */
    answer: { intro: AppPart[]; messageLabel: string; messageMax: number; send: string; small: string } | null;
    /**
     * For the host, AFTER the money was taken: the same three choices for each payment she can still give back of,
     * one message and one button (POST …/refund/answer-after). While it is here, the app shows neither `decline` nor
     * those payments' own `giveBack`; an app built before it shows those, as before. Left out by a server from before it.
     * `requestId`: made for this showing, and sent back with the answer.
     */
    after?: {
      intro: string;
      charges: Array<{ paymentId: string; legend: string; full: string; less: string; lessField: string; nothing: string; lessMostCents: number; lessOver: string; requestId: string }>;
      messageLabel: string;
      messageMax: number;
      send: string;
      small: string;
    } | null;
    /** For the host, AFTER the money was taken: "no refund". (A refund is given with a payment's `giveBack`.) */
    decline: { intro: string; messageLabel: string; messageMax: number; button: string } | null;
  } | null;
  /** For the host: every payment of the call. Empty for the customer. */
  payments: AppRefundPayment[];
  /** What was given back with a message: the line of the receipt, and the host's message to the customer. */
  givenBack: string[];
  /** Said when it cannot be told what became of a step: never as a refusal, never as done. `lookAgain` reads everything again. */
  notConfirmed: string;
  refundNotKnown: string;
  lookAgain: string;
};

/** The answer of GET /api/app/calls/[id]/refund/record: the connection record as it stands now, for a customer about to ask, and the mark of exactly this record. */
export type AppRefundLook = { record: AppRefundRecord; seen: string };

/** The answer of POST /api/app/calls/[id]/refund/ask. "changed": the record is no longer the one that was shown, and nothing was sent. */
export type AppRefundAsked = { state: "sent" | "changed"; notice: string };

/**
 * The answer of the steps about money (POST /api/app/calls/[id]/refund/answer, answer-after, decline
 * and give-back). Sent without `sure`, a step does nothing and answers with the question to ask once
 * more, in which the server names the amounts as it read them (`ask`). Sent again with
 * `sure: true`, it is carried out, and `notice` says what the record says.
 */
export type AppRefundStep = { ask: { title: string; words: string; yes: string; no: string }; notice: null } | { ask: null; notice: string };

/**
 * A question the app asks once more before it sends a step that cannot be taken back
 * (plans/45-phone-apps/13-memberships.md): its heading, what the step does in the server's own
 * sentence, and the two answers.
 */
export type AppSure = {
  title: string;
  words: AppPart[];
  yes: string;
  no: string;
  /**
   * Only on the question before "End membership" (plans/196-a-message-when-she-ends-a-membership.md): a box for a few
   * words to the member, with its hint and the longest message in characters. What she wrote goes back with the "yes"
   * as `message`. Left out by a server from before it, and on every other question.
   */
  message?: { hint: string; max: number };
};

/** The answer of GET /api/app/memberships: a person's own memberships as a member, the newest first. */
export type AppMembershipList = {
  title: string;
  /** What to say when there is none; null when there is one. */
  empty: string | null;
  memberships: Array<{ id: string; /** "Membership: monthly talk time with Maya" */ title: string; /** Where it stands, in a few words. */ standing: string }>;
  /** An open invitation to show once in a box (plans/124). Null for none; left out by a server from before it. */
  invitation?: AppInvitationPop | null;
};

/**
 * What a person agrees to before joining or resuming, every word of it the server's
 * (plans/45-phone-apps/13-memberships.md, decision 3): what the membership is, the sentences of
 * the agreement, the box to tick, and the version of that wording, which goes back with the
 * press. The app holds no copy: a press with an older version is refused, and the screen is read
 * again with the new words, to be ticked again.
 */
export type AppMembershipAgree = {
  title: string;
  lines: AppPart[][];
  /** "$60.00 a month for 2 hours of calls", and the member price beside the regular one. */
  terms: { headline: string; prices: string };
  /** The sentences of the agreement, in order. */
  sentences: string[];
  /** The words beside the box. */
  box: string;
  /** Which wording that is; handed back with the press. */
  wording: string;
  /** Makes a press sent twice count once. The app keeps the first one it was given for as long as the screen stands. */
  requestId: string;
  button: string;
  small: string;
};

/**
 * One amount that goes back to a member's card, with where it stands
 * (plans/45-phone-apps/13-memberships.md, decision 11). "paid": the bank has called it paid, and
 * nothing else is ever shown as paid. "waiting": it could not be sent yet, and a person at Connect
 * is shown it.
 */
export type AppPayBack = { state: "owed" | "on_its_way" | "paid" | "waiting"; words: AppPart[] };

/**
 * The answer of GET /api/app/memberships/[id]: one membership for its member, as the website's
 * pages show it (the membership's page, the invitation, the card step, resuming, paying a month
 * that did not go through). Every sentence and figure is the server's; the app adds nothing up.
 *
 * A step that the apps' switch does not allow is not in the answer, and is refused by the server
 * all the same. Seeing the membership and cancelling it are there in every position of the switch.
 */
export type AppMembership = {
  id: string;
  /** "Membership: monthly talk time with Maya" */
  title: string;
  /** Where it stands, for the app's own checks. Never shown. */
  status: "invited" | "joining" | "active" | "unpaid" | "paused" | "ended";
  /** The state's own sentences, in order. `alert`: something is wrong and is being looked into. `soft`: smaller. */
  lines: Array<{ words: AppPart[]; alert?: true; soft?: true }>;
  /** Booking a call with the membership: the way to the host's page, where its times are. */
  book: { label: string; handle: string } | null;
  /** For a month that has started: whether it renews, and the next payment. */
  renewal: { title: string; lines: AppPart[][] } | null;
  /** "Keep my membership", with what it does. */
  /** "Keep my membership". `amount`: what a next month would cost, in cents, as the words say it; it goes back with the press (plans/133). */
  keep: { button: string; words: AppPart[]; amount: number } | null;
  /**
   * Cancelling: at the end of the month (`atEnd`); while a month's money is only held, at once (`now`); and, for a
   * new membership in its first 14 days, at once and for good (`fourteen`,
   * plans/45-phone-apps/13c-cancelling-within-14-days.md). Each with what it does. `sure`: the question to ask
   * first; null where the step can be taken back. `month` goes back with "Cancel now" and with "Cancel within 14
   * days": each is for the month the screen showed. Whether `fourteen` is there is the server's to say each time:
   * the app counts no days.
   */
  cancel: {
    title: string;
    intro: string | null;
    atEnd: { button: string; words: AppPart[]; sure: AppSure | null } | null;
    now: { button: string; words: AppPart[]; month: string; sure: AppSure } | null;
    fourteen: { button: string; words: AppPart[]; month: string; sure: AppSure; /** A request to cancel is on record and not finished: the words then stay in view over the button (21 December 2026). Otherwise they stand in the question only. */ inView?: boolean } | null;
  } | null;
  /** A host's offer of less time. `offerId` goes back with the answer. A button the switch does not allow is null. */
  offer: { title: string; words: AppPart[]; small: string; offerId: string; accept: { button: string; sure: AppSure } | null; decline: { button: string; sure: AppSure } | null } | null;
  /**
   * A host's offer of more time (plans/133). `offerId` goes back with either answer, and `amount` (the new monthly
   * amount in cents, as the words say it) with "Accept". "Accept" asks once more; "No thanks" changes nothing and
   * asks nothing. A button the switch does not allow is null.
   */
  more: { title: string; words: AppPart[]; offerId: string; amount: number; accept: { button: string; sure: AppSure } | null; decline: { button: string } | null } | null;
  /**
   * A month that can be paid from the app: the first month's card step, or a month that did not go through.
   * `month` goes back with the press (POST …/pay). The four sentences are for after Stripe's sheet has closed.
   */
  pay: { title: string | null; lines: AppPart[][]; small: string; button: string; month: string; givenUp: string; failed: string; notConfirmed: string; checkAgain: string } | null;
  /** A payment whose time is over, while the bank is being asked what became of it: the button that asks again (POST …/pay-check). */
  check: { button: string; month: string } | null;
  /** An open invitation: what the person agrees to. `invite` goes back with "Join". (Her next open times came with it until plans/195-invite-with-a-message.md; they stand on her page.) */
  join: (AppMembershipAgree & { invite: string }) | null;
  /** A paused membership that can be resumed. The offer's version and the terms shown go back with "Resume", exactly as given. */
  resume: (AppMembershipAgree & { offerVersion: number; shown: { price: number; minutes: number } }) | null;
  /** The monthly receipts, the newest first, each with what goes back to the card. */
  receipts: { title: string; none: string | null; months: Array<{ head: AppPart[]; lines: AppPart[][]; payBacks: AppPayBack[] }> };
  /** Said when it cannot be told what became of a step: never as a refusal, never as done. `lookAgain` reads everything again. */
  notKnown: string;
  lookAgain: string;
  /** While the screen can change by itself: how often the app asks again. */
  refreshSeconds: number | null;
  /** What was just done, in the answer to a step; null otherwise. */
  notice: string | null;
};

/**
 * The answer of a membership step that needs the question asked first (POST …/cancel, cancel-now,
 * cancel-14-days, accept-offer, decline-offer sent without `sure`): nothing was done.
 */
export type AppMembershipAsk = { ask: AppSure };

/**
 * The answer of POST …/join, resume and pay: what Stripe's sheet needs to hold the month's amount, and the month it is for.
 * With `approve`, the membership's saved card only needs the bank's approval: that is offered first, and the sheet
 * on request (plans/66-approve-the-membership-month.md).
 */
export type AppMembershipPay = { membershipId: string; month: string; clientSecret: string; publishableKey: string; merchant: string; approve?: AppApprove };

/**
 * The answer of GET /api/app/hosts/[handle]/member-book: what a member reads before booking a
 * call from their membership's time (plans/45-phone-apps/13-memberships.md, decision 9). The
 * words about the call's charge come with their version, which goes back with the booking: a
 * booking that comes without the version in force is refused, and the screen is read again.
 */
export type AppMemberBook =
  /** The time cannot be booked (any more), or this person has no membership time to book from. */
  | { kind: "gone"; title: string; button: string }
  /** The identity check comes first. `id`: as in `AppBookSummary`. */
  | { kind: "confirm_id"; title: string; words: string; small: string; button: string; id?: AppIdBox }
  | {
      kind: "ok";
      /** "Your identity is confirmed.", as in `AppBookSummary`. Not sent by a server from before plans/200. */
      confirmed?: string | null;
      /** The host's heading, as on the ordinary booking summary. On a page hidden from the public it is her typed name alone. */
      heading: AppHeading;
      title: string;
      startsAt: string;
      minutes: number;
      /** "a time for members only", or null. */
      membersOnly: string | null;
      /** The start in the host's own time zone, in words. */
      hostTime: string;
      paid: { label: string; words: string };
      pointsTitle: string;
      seller: string | null;
      points: AppPart[][];
      button: string;
      /** The version of the words above about the call's charge. */
      wordsVersion: string;
      /** Makes a booking sent twice count once. */
      requestKey: string;
      /** The price, the cancelling rule and the month this summary showed, handed back as they are. */
      seen: { price: number; freeCancel: number; month: string };
    };

/** The answer of POST /api/app/hosts/[handle]/member-book: the booking, to open its screen, and what to say there. */
export type AppMemberBooked = { id: string; outcome: "booked" | "paying" | "not_booked"; notice: string | null };

/**
 * What goes back with "Pause" for one member (plans/45-phone-apps/13b-a-hosts-memberships.md): the
 * month the screen showed, and which of the two things the press does ("now": a payment that is
 * still open is cancelled and the member is paused at once, which the host cannot undo;
 * "after_month": the renewal is stopped and the paid month goes on). The server compares both with
 * the membership as it stands once it holds its locks, and changes nothing if either differs.
 */
/** What a pause is for, as the row showed it: the month, what pausing does to it, and the offer of less time that is open for this member (null: none). All three go back with the press. */
export type AppHostPauseFor = { month: string; effect: "now" | "after_month"; offer: string | null };

/**
 * One member in a host's list, as the website's Hosting page shows them and no more: the name, the
 * member's own time and price, and where they stand, in the server's sentences. The row's own id
 * is the membership's; no account id and no email address is here.
 *
 * What is so is in `terms` and `lines`. What can be done is in `pause`, `undo`, `offer` and `end`,
 * each null where the row does not have that button, where the apps' switch does not allow it, and
 * for a host whose own account is paused. A fact never goes with its button: "You chose "Pause
 * after this month"." stays in `lines` where "Undo" is not offered.
 */
export type AppHostMember = {
  id: string;
  /** The member's name, or "A member" where the account gives none that can be shown. */
  name: string;
  /** The mark "Paused", or null. */
  paused: string | null;
  /** "Member since …", and the member's own time and price; null where there is neither. */
  terms: AppPart[] | null;
  lines: AppPart[][];
  /** "Pause after this month" or "Pause now". `sure`: the question to ask first; null where the pause can be undone in full. `month` and `effect` go back with the press, as they came. */
  pause: (AppHostPauseFor & { button: string; sure: AppSure | null }) | null;
  /** "Undo" of her own pause; `small` is said beside it while another stop is there too. */
  /** "Undo" of her own pause. `stopped`: the moment of that pause, which goes back with the press, so that a newer pause is never undone from a screen left open. */
  undo: { button: string; small: string | null; stopped: string } | null;
  /** The two ways of taking back an offer of less time. `offerId` goes back with either. */
  offer: { offerId: string; keep: string; pause: string } | null;
  /** "Cancel offer", for her open offer of more time (plans/133). `offerId` goes back with the press. */
  more: { offerId: string; cancel: string } | null;
  /** "Offer more time": the times her hours have room for, each with its monthly amount; `none` is said in their place where there is no room. `what` is said beside "Offer". */
  offerMore: { button: string; label: string; choices: AppNumberChoice[]; send: string; what: string; none: string | null } | null;
  /** "Offer less time", for a member who has more than her membership's time (plans/134): the smaller times, down to her membership's, each with its monthly amount. `what` says what a "no" means and is shown before "Yes, offer". */
  offerLess: { button: string; label: string; choices: AppNumberChoice[]; send: string; what: string } | null;
  /** "End membership", always with its question, which names the member. */
  end: { button: string; sure: AppSure } | null;
};

/**
 * The answer of GET /api/app/host/membership, and of every step of a host's
 * (plans/45-phone-apps/13b-a-hosts-memberships.md): how her offer stands, and her members.
 *
 * In "on" it is the website's "Membership" part of Hosting. Where the apps offer nothing ("on, but
 * nothing is bought in the app" and "off"), `lines` holds only the founder's-switch sentence, if it
 * applies, and a short sentence about how her offer stands, with no price and no time in it;
 * `change` is null; and no row has "Undo" or a way to take an offer back. That holds for every
 * answer, also the one that comes back after "Pause" or "End membership".
 */
export type AppHostMembership = {
  title: string;
  /** Memberships were never opened for this host: this sentence, and nothing else. Null otherwise. */
  closed: string | null;
  /** `contacts`: on the line that counts her open invitations, the words of the way to her list of people, where they are seen and taken back. */
  lines: Array<{ words: AppPart[]; alert?: true; soft?: true; contacts?: string }>;
  /**
   * The form that asks what a change would do: the tick, the price as it stands (as a person types
   * it, in dollars), the time as it stands and the times to choose from. What the host typed goes
   * to GET /api/app/host/membership/change as it is; the app holds no lowest price, no highest and
   * no step. Null where the website shows no form, outside "on", and for a paused host.
   */
  change: {
    /** No longer drawn (the founder, 30 December 2026: a ticked box read as "already offered"): the form's button always sends "on". Still sent, for an app from before that. */
    on: { label: string; value: boolean };
    /** "Switch off", small, under the form: only while her membership is on. Absent from a server from before it. An app since plans/193 draws `switchOffAsk` in its place. */
    switchOff?: string | null;
    /**
     * "Switch off membership", small and at the foot of the screen (plans/193: tucked away, with a question first):
     * the question, with what switching off does as things stand, and what its "yes" hands to POST …/change as it
     * came. Only while her membership is on. Absent from a server from before it: the app then draws `switchOff`.
     */
    switchOffAsk?: { button: string; sure: AppSure; save: { on: false; priceCents: number; minutes: number; mark: string } } | null;
    /**
     * `label`: the whole label, for an app from before plans/193 and for a screen reader. Since then the field is
     * drawn with `short` over it ("Member price"), `sign` in front of it (the money's sign: "$", "A$") and `per`
     * behind it ("per 15 minutes"). A server from before sends none of the three: the app then draws `label`.
     */
    price: { label: string; value: string; short?: string; sign?: string; per?: string };
    /** `words`: the time in English, whoever asks: an app from before plans/171, piece 4d puts it into its own English sentence. `said`: the same as the asker's language writes it, where that is not the English; an app since then draws it in place of `words`. */
    time: { label: string; value: number; choices: Array<{ minutes: number; words: string; said?: string }> };
    /**
     * Her regular price for 15 minutes, in cents (null: not known), for the line that says what a month costs a
     * member while she types (plans/123; `monthTotalWords` in src/lib/home/membership-total.ts). An app installed
     * before this does not read it.
     */
    regularPricePer15Cents: number | null;
    /**
     * The two sentences of that line as said to the asker (the area "membership-total"), with the asker's language,
     * for `monthTotalWords` to fill while she types. A server from before plans/171, piece 4d sends none: the app
     * then says the line in English, as it always did.
     */
    total?: { words: { membersPay: string; membersPayRegular: string }; language: string; /** The money of her price, for the amounts of that line (plans/182, part 7). A server from before sends none: US dollars. */ currency?: string };
    /** The form's one button (plans/193): "Create membership" before she has one, "Offer membership" for one that is not on, "Save" while it is on. The app asks what the change would do, and saves it at once where the answer says `atOnce`. */
    button: string;
    small: string;
  } | null;
  /**
   * The way to hours for members only (plans/123): the words of the button that opens her calendar with the box for
   * new hours open and "Members only" chosen, and how many such hours her usual week has (null: none). Null where
   * she may not keep such hours, or may not change them in the app. An app installed before this does not read it.
   */
  memberHours: { button: string; line: string | null } | null;
  /**
   * The same way, for a host who has not offered a membership yet (plans/193): she chooses her hours for members
   * first. Under a name of its own, because an app from before plan 193 asks for her calendar without `members=1`
   * and would save what she paints there as hours for everyone. Such an app does not read this.
   */
  memberHoursBefore?: { button: string; line: string | null } | null;
  /**
   * For a host who has not passed the identity check and whose membership is not on: the form of `change` is
   * drawn greyed out, with this above it. Null otherwise, and wherever `change` is null.
   */
  idNeeded: AppIdNeeded | null;
  /** Her members. `none`: "No members yet." `small`: once the sentence about what the two buttons do, now always null (the founder had it removed, 16 December 2026). `members` is null where the website shows no list. */
  members: { title: string; none: string | null; rows: AppHostMember[]; small: string | null } | null;
  /** Said when it cannot be told what became of a step: never as a refusal, never as done. `lookAgain` reads everything again. */
  notKnown: string;
  lookAgain: string;
  /** What was just done, in the answer to a step; null otherwise. */
  notice: string | null;
};

/**
 * The answer of a host's step that needs the question asked first (POST …/members/[id]/pause and
 * …/end, sent without a "yes" to exactly this question): nothing was done. For "Pause", `pause` is
 * what the question is about, and goes back with the "yes"; for "End membership" it is null.
 */
export type AppHostAsk = { ask: AppSure; pause: AppHostPauseFor | null };

/**
 * The answer of GET /api/app/host/membership/change: what a change to her membership would do,
 * before it is saved (the website's page of the same name). Asking saves nothing.
 *
 * "ok" carries what "Save this change" hands back exactly as it came (POST to the same address):
 * the values and the mark of what was shown. If anything changed since, nothing is saved.
 * `takenAs`: what the typed price was taken as, where it was not typed in whole cents.
 */
export type AppHostOfferChange = { notKnown: string; lookAgain: string } & (
  | { kind: "cannot_save"; title: string; problem: string; small: string }
  | { kind: "nothing"; title: string; words: string }
  | {
      kind: "ok";
      title: string;
      takenAs: string | null;
      points: AppPart[][];
      save: { on: boolean; priceCents: number; minutes: number; mark: string; button: string };
      back: string;
      /**
       * The change touches nobody (plans/193; src/lib/membership/touches-nobody.ts): the app saves it
       * at once, with `save` as it came, and shows no screen of points first. False, and absent from a server from
       * before it: the points are shown, with "Save this change".
       */
      atOnce?: boolean;
    }
);

/**
 * Notifications (plans/45-phone-apps/12-notifications.md). The phone registers its address and
 * keeps the registration's id; a touched notification, which carries only an id of its own, is
 * asked about, and the answer names a screen of the app that asks the server itself.
 */
export type AppPhoneRegistered = { phone: string };
export type AppPhoneEnded = { ended: true };
export type AppNoticeOpened =
  | { screen: "now" }
  | { screen: "requests" }
  | { screen: "booking"; id: string }
  | { screen: "call"; id: string }
  | { screen: "results"; id: string }
  | { screen: "membership"; id: string }
  | { screen: "wrote"; words: string }
  /** Money she owes back: the screen of that one take-back. */
  | { screen: "owed"; id: string }
  /** A bank dispute that waits for her choice: the screen of that one dispute. */
  | { screen: "dispute"; id: string }
  /** A time a host keeps for this person: the booking screen for that very kept time. */
  | { screen: "kept"; handle: string; id: string }
  /** A host's page. */
  | { screen: "host"; handle: string }
  /** A new message: the conversation's own screen, which asks the server itself. */
  | { screen: "conversation"; id: string }
  /** Times that were proposed (plans/131): the proposal's own screen, which says how it stands. */
  | { screen: "proposal"; id: string }
  /** "People I have talked to", at the person this mark stands for, with her notes about them open (plans/158, part 2). An app from before it says the notification is no longer open. */
  | { screen: "people"; key: string }
  /** The home screen: for a reminder about nobody or about several people (plans/159, part 3), whose row is there. An app from before it says the notification is no longer open. */
  | { screen: "home" };

/**
 * Hosting, from the phone app (plans/45-phone-apps/14-becoming-a-host.md): applying to host, the
 * profile, and the two rules a host sets. Built field by field from what the website's Hosting
 * page reads. Never in it: a project, earnings, a membership, and the reason a person at Connect
 * typed when a profile was declined or suspended.
 */
export type AppChoice = { value: string; label: string };
/** `where`: where a step that is still to do is done. A screen of the app, or the website while the app has no screen for it; null for a step that is Connect's own. */
/** `line`: the step's whole sentence with its place in the list, "1. Fill in your profile." (plans/171, piece 3c). `words` is the same in English without the number, for a copy of the app from before it; a server from before it sends no `line`. */
export type AppHostingStep = { key: string; done: boolean; words: string; line?: string; note: string | null; where: "profile" | "identity" | "accounts" | "payouts" | "calendar" | "website" | null };
/**
 * The line under a price field that says what a host gets of the price she typed: the sentence with its four
 * amounts left blank ({price}, {share}, {hostingFee}, {stripeFee}) and the numbers that fill them. The same shape as
 * `FeeLine` in src/lib/home/fee-line.ts, which works the amounts out on the device.
 */
export type AppFeeLine = { text: string; percentBps: number; fixedCents: number; hostingBps: number; currency: string };

/** A version of the Host Agreement that is announced and not yet in effect, in fixed words. */
export type AppHostingComing = { name: string; version: string; words: string; link: string; href: string };
export type AppHostingProfile = {
  status: string;
  /** Where the profile stands, in the server's words. */
  words: string;
  /** A fixed sentence that says where the reason can be read, when there is one. Never the reason itself. */
  reason: string | null;
  /** Her public page, when it is public. */
  page: string | null;
  /** That page's full address on the web, for "Share my link" (plans/70-open-times-calendar.md, choice R); null with `page`. */
  shareUrl: string | null;
  handle: string;
  country: string;
  /** "Lena Fischer · My Creator Blvd address: /@lena · Germany", whole (plans/171, part 3); a server from before sends none, and the app fills the line itself. */
  summary?: string;
  displayName: string;
  about: string;
  languages: string[];
  languageNames: string[];
  /**
   * The three ways her page can stand, "Public", "Unlisted" and "Hidden", as radio buttons (plans/188-unlisted-page.md):
   * `chosen` is one of the choices' values, and "Save" sends her choice to the step "visibility". A server from before 28
   * December 2026 sends none, and the app shows the one button below.
   */
  visibility?: { label: string; /** How her page stands now, in one line: "My page: Public". */ stands: string; /** The small grey word beside it, which opens the choices. */ change: string; chosen: string; choices: (AppChoice & { /** What this choice does, in one short line. */ line: string })[]; /** The button that makes her choice so. */ save: string };
  hidden: boolean;
  /** The label of the button that hides or shows the page: for a copy of the app from before `visibility`. */
  hide: string;
  /**
   * A host who may still change her country herself (plans/83-a-host-changes-her-country.md, part 1): what the
   * screen says and the countries she can choose. Null once it is fixed; `countryFixed` is said then. Both are
   * absent from a server older than this.
   */
  countryChange?: { open: string; hint: string; choose: string; button: string; sure: string; countries: AppChoice[]; /** For a country of the list, what she reads as soon as she picks it: its own fee (the six countries of plans/78) and the currency she is paid in. Absent from a server older than plan 83, part 3. */ notes?: Record<string, string>; /** The line that says what she gets of her price in the country she picks, by country, as `feeLines` of the form; `priceNow` is her price as it stands ("25.00"), for a country that asks for no new one. Both absent from a server older than 29 December 2026, whose `notes` held the fee too. */ feeLines?: Record<string, AppFeeLine>; priceNow?: string; /** Each country's name as the app's question "Your new country: {country}." writes it: English while that sentence still waits for its translation, the reader's after (plans/171, piece 3h). An app without it writes the list's own name. */ named?: Record<string, string>; /** The countries of the list that cannot be paid in the money of her price, and the label of the one field the card then shows: her price in US dollars, sent as `price` with the country (plans/182, part 11). Absent for a price in US dollars, and from a server older than this. */ price?: { countries: string[]; label: string; /** The mark inside the field, before the number: "$". Absent from a server older than 28 December 2026. */ sign?: string; /** For each country of `countries`, the label and the mark of the money that country brings ("My price for each 15 minutes, in euros", "€"): plans/189. Absent from an older server, which asks in US dollars: `label` and `sign`. */ byCountry?: Record<string, { label: string; sign: string; /** The money itself, "eur": for the lines under the field (plans/194, part 2). Absent from a server older than that. */ currency?: string }>; /** The lowest and highest price per hour by money, in whole units, for the red line under the field (plans/194, part 2). Absent from an older server. */ limits?: Record<string, { min: number; max: number }> } } | null;
  countryFixed?: string;
  /**
   * A host whose move to another country is under way (plans/83, part 2): what the screen says (`countryFixed`
   * carries the same sentence, for an app older than this), the button to Stripe's form (null for a paused
   * account), and the way to cancel with its question. Null or absent when no move is under way.
   */
  move?: { goOn: string | null; cancel: string; cancelSure: string } | null;
};
export type AppHosting = {
  /** Said to a paused account, which can read all of this and change none of it. */
  paused: string | null;
  /** The box of a host who is not taking calls after missed calls (plans/99-host-misses-calls.md, part 2); null or absent for everyone else. */
  callsPause?: AppCallsPause | null;
  /** The box of a host who is on hold (plans/179, part 3); null or absent for everyone else. */
  hold?: AppHold | null;
  /**
   * "Getting started", while a step is still to do. `two`: the list as it reads since plans/176 (two steps; her
   * page's address under step 1 once it can be shared; the one button, or the line about an ID check that is under
   * way, under step 2). `intro` and `steps` are the six steps of before, which a copy of the app from before then
   * draws; a server from before then sends no `two`. `two.intro` was one sentence above the two steps; it is gone
   * (the founder, 25 December 2026) and sent empty, for a copy of the app that still asks for a text there.
   * `three`: the three large steps (plans/180-three-large-steps.md). An app that knows them draws them, with what
   * `two` holds for the second and the third under their names; a server from before then sends none.
   */
  start: { title: string; intro: string; steps: AppHostingStep[]; onWebsite: string; three?: AppBigStep[]; two?: { intro?: string; steps: AppStartStep[]; link: string | null; accept: AppAcceptSetup | null; idNeeded: AppIdNeeded | null } } | null;
  /**
   * The Host Agreement as it is accepted today: opened on the website, and sent back with its version. For a host
   * who passed the identity check under an earlier Identity Check Notice, the notice in effect is in the list too:
   * the box's one tick accepts both.
   */
  agreements: Array<AppAgreement & { /** The words of the link that opens the document, "Read the Host Agreement" (plans/171, piece 3c). Absent from a server older than that. */ read?: string }>;
  /** Always empty since plan 91: a coming version of the Host Agreement is no longer announced on this screen. The place stays for copies of the app that are already installed. */
  coming: AppHostingComing[];
  /** A host who still owes the agreement or "business or private" is asked in a box. */
  box: { title: string; words: string } | null;
  /**
   * "Business or private": one short question and its two choices. `hint` was a sentence under them; it is sent
   * empty since 27 December 2026 and stays only because installed copies of the app ask for a text there.
   */
  seller: {
    question: string;
    choices: AppChoice[];
    hint: string;
    chosen: string | null;
    /** The small "i" beside the question: what a screen reader calls it, and the short lines it opens (one, since 28 December 2026). A server from before 27 December 2026 sends none, and no "i" is drawn. */
    about?: { label: string; lines: string[] };
  };
  profile: AppHostingProfile | null;
  /** What the forms say and allow. The app knows no limit of its own. */
  form: {
    intro: string;
    /** The English beginning of the sentence beside the tick, for a copy of the app from before plans/171, piece 3c. */
    tick: string;
    /**
     * The whole sentence beside the tick, in the asker's language, with a mark around each document's name
     * (`agreementPieces`, src/lib/home/welcome-words.ts). Null when no sentence names that many documents, and
     * absent from a server older than this: the app then puts the documents' names after `tick`, as before.
     */
    tickWhole?: string | null;
    /**
     * The one line above the button that accepts, where no box is ticked (plans/181-steps-on-their-own-pages.md,
     * part 2): the whole sentence in the asker's language, with a mark around each document's name, and
     * "{button}" where the app puts the words of its own button. An app that draws it draws no tick and sends
     * `agreed: true` with the versions it showed: pressing the button is the yes. Null when no sentence names
     * that many documents, and absent from a server older than this: the app then shows its tick, as before.
     */
    pressWhole?: string | null;
    forGood: string;
    name: { min: number; max: number; hint: string; start: string };
    /**
     * `start`: what the field of her page's address starts with, for someone who applies: an address made from her
     * name that nobody has (plans/181-steps-on-their-own-pages.md), or "" when none could be made. She can change
     * it. "" for a host; absent from a server older than this, and the field starts empty.
     */
    handle: { min: number; max: number; hint: string; start?: string };
    about: { max: number };
    countries: AppChoice[];
    /**
     * For a country whose hosts have a fee of their own (plans/78, part 6): the sentences the form shows as soon
     * as that country is picked, by the country's value. Absent from a server older than this.
     */
    countryFees?: Record<string, string>;
    /**
     * The ONE line under the price field of someone who applies, by country, for a price in US dollars: what she
     * gets of the price she typed, and the two cuts that explain it (the founder, 29 December 2026). The app fills
     * in the amounts as she types (src/lib/home/fee-line.ts) and shows nothing while the field is empty. Since
     * then `countryFees` is only the currency she is paid in. Absent from a server older than this.
     */
    feeLines?: Record<string, AppFeeLine>;
    countryHint: string;
    /**
     * The country the form shows first for someone who applies: a guess from their time zone or their network
     * (profiles/country-guess.ts), or null. And the sentence shown while that guess is still the chosen one.
     * Absent from a server older than this.
     */
    countryStart?: string | null;
    countryStartNote?: string;
    languages: AppChoice[];
    languagesMost: number;
    languagesNone: string;
    /**
     * For someone who is applying: the call lengths she offers, under her price, each with the price of such a call
     * as she types (plans/198-call-lengths-on-my-price.md). `offered`: what the boxes start with, 15, 30 and 60. The
     * rest is what her hours screen's own rows are drawn from (`AppCalendar`, `choices.lengths`). The app sends the
     * boxes back as `lengths` with the form. Absent for a host, and from a server older than this: no rows are drawn,
     * and the app sends no lengths.
     */
    lengths?: { label: string; offered: number[]; most: number; min: number; max: number; minutesLabel: string; minutesWord: string; add: string; remove: string };
    price: {
      label: string;
      /** Her price as the field starts with it. Per hour since plans/194, part 2: the label says so, and the server reads what she sends per hour. */
      start: string;
      notes: string[];
      /**
       * What stands under the field while she types (plans/194, part 2; home/price-box.ts): the four sentences, each
       * with the blank {amount}, and the lowest and highest price per hour by money, in whole units. Absent from a
       * server older than this: the label and the fee line alone.
       */
      box?: { perMinute: string; takenAs: string; atLeast: string; upTo: string };
      limits?: Record<string, { min: number; max: number }>;
      /**
       * For a host: the line under her price, which follows what she types (29 December
       * 2026). `notes` still holds it written for her saved price, for an app from before; an app that draws this
       * one leaves that note out. Null or absent: there is none (someone who applies reads `feeLines`).
       */
      line?: AppFeeLine | null;
      /**
       * The money of her price (plans/182-a-hosts-own-currency.md, part 4). She is never asked for one (the
       * founder, 28 December 2026). `currency`: the one her price is in ("usd" for someone who applies). `own`:
       * for someone who applies, the money her price gets by the country she picks; a country that is not in it
       * is US dollars. `labels`: the field's label by money. `countryFees`: under her country, the note of its own
       * money. `signs`: the mark inside the field, before the number, by money ("$", "A$"; the founder, 28
       * December 2026); absent from a server older than that, and the field has none.
       * The app sends `priceCurrency`, the money its field showed, with the price. A server from before plan 182
       * sends none of this, and an app from before it sends no money: the price is then in US dollars.
       * `choices` and `byCountry` fed a bar of two words until 28 December 2026 and are always empty now.
       */
      money?: { currency: string; choices: AppChoice[]; byCountry: Record<string, AppChoice[]>; own?: Record<string, string>; labels: Record<string, string>; countryFees: Record<string, string>; /** The line under the price field for a price in the country's own money, as `feeLines` of the form; `countryFees` is empty since then. Absent from a server older than 29 December 2026. */ feeLines?: Record<string, AppFeeLine>; signs?: Record<string, string> };
    };
  };
  rules: {
    cancel: { title: string; intro: string; choices: Array<{ minutes: number; label: string }>; chosen: number; save: string };
    /**
     * `value`: the few words on the closed row that say what is set now, "Anyone" or "ID confirmed only" (plans/183); absent from a server older than that.
     * `hint`: a grey line under the tick until 31 December 2026; always empty now, and no longer drawn.
     */
    verified: { title: string; label: string; hint?: string; on: boolean; value?: string };
  };
  /** Her social media accounts, typed by hand. Null for someone with no profile: an account belongs to one. */
  accounts: AppHostingAccounts | null;
  /** Her photo. Null for someone with no profile (a customer's own photo is the account screen's). */
  photo: AppHostingPhoto | null;
};
/**
 * A host's photo, as the app's Hosting screens show it. `id` is the photo's own, for the address
 * that hands out pictures; `from` says where it came from and when. Each button is there only
 * when the step can be taken; a locked photo has none.
 */
export type AppHostingPhoto = {
  title: string;
  locked: string | null;
  intro: string;
  id: string | null;
  from: AppPart[];
  /** Asked once on this phone, before a photo is first sent or taken from an account: who looks at it, and why. */
  consent: { title: string; words: string; agree: string; no: string };
  upload: { label: string; fromPictures: string; fromCamera: string } | null;
  instagram: string | null;
  /**
   * "Use my YouTube photo" and "Use my TikTok photo" (plans/129, part 2), each the button's words or null. Missing
   * from a server from before that plan; an app from before it does not look for them.
   */
  youtube?: string | null;
  tiktok?: string | null;
  remove: string | null;
  after: string | null;
  elsewhere: string[];
  /**
   * The accounts someone with no host profile has connected, each with "Unlink"
   * (plans/137-disconnect-an-account.md): the account as the website writes it ("Instagram @ben"), the button's
   * word, and the question asked before it is done ("Unlink Instagram?"). Empty for a host (hers are on her
   * accounts screen) and for a paused account. Missing from a server from before that plan.
   */
  accounts?: Array<{ id: string; name: string; disconnect: string; /** "Unlink Instagram @anna", whole, for a screen reader; a server from before sends none. */ says?: string; ask: string; /** Their slide "Show my YouTube videos" (plans/205; plans/166, part 2); absent or null where there is none. */ hostVideos?: AppHostVideosSlide | null }>;
};
/**
 * The answer to "Use my TikTok photo" from the app: TikTok's own sign-in page for the app to open, with the id of
 * the try to ask about afterwards; or one sentence when the try could not start.
 */
export type AppPhotoTikTok = { url: string; tryId: string } | { said: string };
/** What became of that try. `again`: the picture is still being fetched or checked, so the app asks once more in a moment. */
export type AppPhotoTikTokDone = { said: string; again: boolean };
/** One connected account: its name, the server's sentence about it, and the buttons there are. */
export type AppHostingAccount = {
  id: string;
  name: string;
  lines: AppPart[][];
  /** The button's word: "Unlink" (plans/137-disconnect-an-account.md; the key keeps the name installed apps know). */
  remove: string;
  /** The question asked before it is done: "Unlink Instagram?". Missing from a server from before plans/137. */
  ask?: string;
  /** What stands under the question: that people can no longer find her by this handle and, only where it is so, that her photo or her posts go with it. A server from before it sends none: the account's name stands there then. */
  askLines?: string[];
  /** The button's word as a screen reader says it, with the account: "Unlink Instagram: @anna" (plans/171, piece 3e: one whole sentence). Missing from a server from before it; the app then puts the word before the account's name itself. */
  removeSays?: string;
  /** Said under the account that is her heading now. Null for every account while fewer than two of hers count. */
  heading: string | null;
  /** The label of "Use as my heading", or null where there is no such button: an account that does not count, the heading itself, or nothing to choose. */
  asHeading: string | null;
  /** Null since the one slide (plans/205-one-videos-slide.md): it was the slide for her new videos as posts (plans/103, part 3), which `hostVideos` now moves too. The key stays for installed copies. */
  videos?: AppVideosSlide | null;
  /** The one slide "Show my YouTube videos" (plans/205; plans/166, part 2); absent or null where there is none. */
  hostVideos?: AppHostVideosSlide | null;
  /** Always sent, as null. Only for an app from before plans/106-sign-in-only.md, which refuses the whole Hosting answer without these two. */
  code?: null;
  ready?: null;
};
export type AppHostingAccounts = {
  title: string;
  intro: string;
  /**
   * An account is connected by signing in at its network (plans/106-sign-in-only.md). The website has a button for
   * that, and the app does not yet: these lines say where it is done, one for each network that can be connected.
   */
  elsewhere: string[];
  list: AppHostingAccount[];
  /** The part "My intro video" (plans/136-host-intro-video.md, part 3). A server from before it sends none. */
  introVideo?: AppHostingIntro | null;
  /** Said under the list: one account per network. Always sent; the app also takes an answer without it, from a server before plans/106. */
  hint?: string;
  /**
   * Only for an app from before plans/106-sign-in-only.md, which refuses the whole Hosting answer without it: its
   * card "add an account", filled so that it says where connecting is done and takes no name. Always sent; today's app does not read it.
   */
  add?: { network: string; networks: AppChoice[]; name: string; nameMost: number; hint: string; button: string };
};
/**
 * Whether the address typed into "Handle" on the form for a new host can still be had (the founder, 27 December
 * 2026): `stand` "free" or "taken", and `said`, the one word the app shows inside the field ("Free", "Taken"), in
 * the asker's language. Both empty when there is nothing to say: what was typed is no address yet, or the asker
 * has a profile already. A help only: applying checks the address again.
 */
export type AppAddressStand = { stand: "free" | "taken" | ""; said: string };
/** A step that was done: the sentence the website shows after the same step. The app then reads the whole answer again. */
export type AppHostingDone = {
  said: string;
  /** Only after an unlinking that took her profile photo with it: the app then opens her photo screen, as the website opens "My photo". */
  photoGone?: true;
  /**
   * Only after a step that started or goes on with a host's move to another country (plans/83, part 2): Stripe's
   * own form for her new payout account, which the app opens as it opens the payout setup. Absent otherwise, and
   * when Stripe's form could not be opened just now (`said` then tells her how to go on).
   */
  url?: string;
};

/**
 * A host's payout account at Stripe (plans/45-phone-apps/14b-outside-pages.md): where it stands,
 * in the server's sentence; a second sentence when Stripe could not be asked and what is shown is
 * only what was last known; and the one button there is, or none. Nothing about earnings.
 */
export type AppHostingPayouts = {
  title: string;
  words: string;
  lastKnown: string | null;
  paused: string | null;
  button: string | null;
  /**
   * The payout accounts a host had before she moved to another country (plans/83, part 2): they stay open, and
   * the button opens Stripe's form for that account (`POST .../payouts/start { earlier: id }`). Absent from a
   * server older than this, and empty for nearly everyone.
   */
  earlier?: { id: string; words: string; button: string }[];
};
/** Stripe's own page for the payout setup, which the app opens in the phone's browser sheet. */
/** `url` is null only for a start after an ID check (`{ check }`, plans/176, part 3) that does not lead on: the app then shows the check's own screen. */
export type AppHostingPayoutsStart = { url: string | null };

// ---------------------------------------------------------------------------
// A host's earnings (plans/45-phone-apps/16-a-hosts-earnings.md)
// ---------------------------------------------------------------------------

/**
 * One line of what is not ready yet: a call, expired member time, or everything else together as
 * "Other earnings". `callId` only on a call's line, so that the app can open that call's results.
 * `dispute` only on a call's or a month's line that a bank dispute holds back, and only when that
 * dispute is her own and one the app shows: the way to its screen (part 16c). Nothing leads
 * anywhere from "Other earnings".
 */
export type AppEarningsLine = { words: AppPart[]; callId: string | null; dispute: AppDisputeLink | null };

/**
 * One line of what is ready to collect (plans/186-collect-on-home.md, the apps): what the money is for ("Call on …"),
 * her share, and the call whose screen the line opens. No person is named, as nowhere in a host's earnings in the
 * apps. Money that is not a call's or a member's is one line together, "Other earnings", with its amount alone.
 */
export type AppReadyLine = { what: AppPart[]; share: string; callId: string | null };

/**
 * What the website's earnings box tells a host, for the app's screen "Earnings". Every amount
 * is a true total and every sentence is the server's: the app holds no rule about money.
 *
 * Either `none` (there is no box: paid calls are switched off, or no payout account was begun) or
 * `box`. `lastKnown` is said when Stripe could not be asked about the payout account just now, so
 * what is shown rests on what Connect last knew. `toPayouts` is the label of the way to the payout
 * screen: there for every host (since 1 January 2027, when sentences began to send her to "Earnings" for her
 * payout account too), and not for someone who is no host or while paid calls are switched off.
 *
 * Inside the box: `rules` (how collecting works, for a host whose payout account is ready);
 * `ready` (the one amount with what it is made of); `why` (the one reason she cannot collect
 * right now, or nothing); `collect` (only when a press would be taken: the collection's number,
 * made for this reading, the sentence with the amounts, the two buttons' words, and what to say
 * when no answer to a press comes back); `waiting` (what is not ready yet, line by line); `last`
 * (what her last collection really did); `owed` (money she owes back, or that was taken back: the
 * list of part 16b, or nothing); `disputes` (her bank disputes: the short list of part 16c, or
 * nothing); `after` (Stripe pays her bank).
 */
export type AppEarnings = {
  title: string;
  lastKnown: string | null;
  none: string | null;
  toPayouts: string | null;
  box: {
    rules: string[];
    /** The button the rules are folded behind (21 December 2026). A server from before sends none: the rules then stand open. */
    rulesFold?: string;
    ready: AppPart[];
    /**
     * For the box on her home screen and the screen of what is ready (plans/186-collect-on-home.md): the sentence of
     * `ready` cut around what the money is from ("Ready to collect: $94.50" | " (from " | "2 calls" | ")"), which is
     * the way to that screen, and the screen's lines. Left out by a server from before it: the home screen then has no box.
     */
    readyFrom?: { stressed: string; before: string; things: string; after: string };
    /**
     * The amount that is ready, as it stands in `ready` and in `readyFrom.stressed` ("$94.50"): the app draws it
     * green (the founder, 1 January 2027). Sent only while something is ready, so "$0.00" is never green. A
     * server from before sends none: nothing is green then.
     */
    readyAmount?: string;
    readyLines?: AppReadyLine[];
    why: AppPart[] | null;
    /**
     * `sure` and `yes`: the question the app asks once more after a press, and its "yes" (plans/171, piece 3i:
     * the server says them, in the asker's language). A server from before sends neither: the app then asks
     * with the button's own name alone.
     */
    /** `seen`: the figures of the sentence, which the app sends back with its press (plans/182, part 9). A server from before sends none, and an app from before sends none back. */
    collect: { id: string; words: string; button: string; no: string; notKnown: string; sure?: string; yes?: string; seen?: string } | null;
    /** `fold`: the name of the button a long list is folded behind, shut and open. A server from before sends none: the list then stands open. */
    waiting: { words: AppPart[]; lines: AppEarningsLine[]; fold?: { show: string; hide: string } } | null;
    last: AppPart[] | null;
    owed: AppOwedList | null;
    disputes: AppDisputeList | null;
    after: string;
  } | null;
  /** Where the yearly statement is: the same line for every host, whatever she earned. */
  statement: string | null;
};
/** What a press of "Collect earnings" answers when it was not refused: the sentence to show. The app then reads everything again. */
export type AppEarningsCollected = { said: string };

// ---------------------------------------------------------------------------
// Money a host owes back (plans/45-phone-apps/16b-money-owed-back.md)
// ---------------------------------------------------------------------------

/**
 * The list on the earnings screen: money she owes back, or that was taken back, about a call or a
 * member's time. Each entry is the website's sentence for it, the take-back's number to open its
 * screen, and the words of the way there. There is no count and no sum: each entry carries its
 * own amount.
 */
export type AppOwedList = { title: string; entries: Array<{ id: string; words: AppPart[]; read: string }> };

/**
 * One take-back, for its own screen: the website's paragraphs about it, in the website's order.
 * `write` is the line with Connect's support address, where the website shows it. `object` is
 * there only while the server would take an objection: the box's label, the button's words, and
 * how short and how long the text may be (the server judges it). `dispute`, for one after a lost
 * bank dispute: the way to that dispute's screen (part 16c). Never in it: what a person at
 * Connect typed, and what she wrote herself.
 */
export type AppOwed = {
  id: string;
  title: string;
  lines: AppPart[][];
  write: string | null;
  dispute: AppDisputeLink | null;
  object: { label: string; button: string; min: number; max: number } | null;
};
/** What a press of "I think this is wrong" answers when it was taken: the sentence to show. The app then reads the take-back again. */
export type AppOwedObjected = { said: string };

// ---------------------------------------------------------------------------
// Contacts and Following (plans/45-phone-apps/17-contacts-and-following.md)
// ---------------------------------------------------------------------------

/**
 * One person on "People I have talked to". `key` is a mark the server made of the asker and this
 * person together: it goes back as it came to name the person in a step, it is no account id, and
 * it is of no use to anyone else.
 *
 * `calls`: "2 calls, the last on [moment]". `page`: their host page with the link's words, only for
 * someone who was the asker's host and whose page is open now.
 *
 * The rest is only ever filled for a host, about someone who was her customer in a call that took
 * place. `membership`: how the person stands with her membership, in one sentence; with
 * `takeBack` for an open invitation she may take back (`invitation` is a mark of that very
 * invitation, and goes back with the press). `invite`: the words of the button to invite them, or
 * null. `note`: her private notepad about them, which nobody else is ever sent.
 */
export type AppContact = {
  key: string;
  name: string;
  /**
   * The person's box as of plans/139-a-persons-box-and-notes.md, part 3. All four are left out by a server from
   * before it, and an app from before it reads none of them (it still draws `calls` and `write`).
   * `photoId`, `accounts`: a customer's by the rule of the photo; someone who was the asker's host: the photo of
   * their page while it is open to everyone, and no accounts.
   */
  photoId?: string | null;
  accounts?: AppShownAccount[];
  /** "Message", in place of `write`'s "Write to Ben": the button's word, and what a screen reader hears. Null wherever `write` is null. */
  message?: { label: string; says: string } | null;
  /** "Past calls (3)" and a line for each, the newest first: its start (the phone writes the day) and its length in words. */
  pastCalls?: { label: string; lines: Array<{ at: string; length: string }> };
  /** "3 calls, the last on …": drawn by an app from before plans/139 only. */
  calls: AppPart[];
  page: { handle: string; label: string } | null;
  membership: { words: AppPart[]; takeBack: { label: string; invitation: string } | null } | null;
  /**
   * "Manage membership", for a host about someone who is her member, a paused member or joining (plans/138, part 2):
   * the member's row as her own membership screen is sent it, which the app draws inside this person's box when the
   * words are touched. Its steps go to the addresses of that screen. Null for everyone else; an older server sends none.
   */
  manage: { button: string; close: string; row: AppHostMember } | null;
  invite: string | null;
  /** With `invite`, where her hours have no room for one more member (plans/163): the button opens the screen "Invite Sam" first. Left out by an older server. */
  inviteHours?: AppInviteHours | null;
  /** With `invite` (plans/195-invite-with-a-message.md): what the button asks before anything is sent. Left out by an older server. */
  inviteAsk?: AppInviteAsk | null;
  /**
   * For a host who has no membership, beside someone who was her customer (plans/199-first-membership-after-a-call.md;
   * the founder, 31 December 2026: "Add it"): the one button "Offer Sam a membership", and the heading and "Not now"
   * of the form it opens in place, as on the screen after a call (`AppResults.createMembership`). The form itself is
   * the Membership screen's (GET /api/app/host/membership). Sent only where there is such a box; never with `invite`.
   */
  createMembership?: { button: string; title: string; notNow: string };
  /** "Write to Ben", for a host beside someone who was her customer, while messages are on: the app names this person by `key` to POST /api/app/conversations. Null otherwise. */
  write: string | null;
  note: { title: string; hint: string; text: string | null; max: number; save: string; notSaved: string } | null;
  /** Beside the notepad: her notes with a date about this person. Null wherever `note` is null. */
  datedNotes: AppDatedNotes | null;
  /** "Remind me to check in" (plans/158-check-in.md, part 2): the bell beside the pencil. Null wherever `note` is null; left out by a server from before it. */
  checkIn?: AppCheckIn | null;
  /**
   * The list as short rows and a screen about one person (plans/164, part 4); all left out by a server from before it.
   * `row`: "Talked 7 times · Member". `talked`: for "We talked 7 times · Since March" and "Last time Dec 2".
   * `memberSince`: for a member, in place of "Member" on their own screen.
   */
  row?: string;
  talked?: { times: number; firstAt: string | null; lastAt: string | null };
  /** `said`: the whole sentence in parts, its day where the mark stands (plans/171, piece 4d); an app from before it draws `label`, then the day. */
  memberSince?: { label: string; at: string; said?: AppPart[] } | null;
};

/**
 * The bell of "Remind me to check in" in a person's box. `says`: what a screen reader hears for the bell. `week`,
 * `month`: the two choices it opens. `set`: the reminder she has about this person, as "Reminder: Dec 28" with the
 * number "Remove" names; null for none. The two steps go to POST /api/app/contacts/[key]/check-in { when } and
 * /check-in-remove { id }, and answer with `AppCheckInSaved`.
 */
export type AppCheckIn = {
  says: string;
  week: string;
  month: string;
  remove: string;
  set: AppCheckInSet | null;
  /**
   * The nearest reminder of ANY kind this person is on (plans/159, part 3): also one with her words or with other
   * people, which `set` leaves out for an app from before that part. An app that knows this field draws it in place
   * of `set`; "Remove" takes only this person off it. Left out by a server from before it.
   */
  any?: AppCheckInSet | null;
};
export type AppCheckInSet = { id: string; words: string };
/** After a step with the bell: the reminder she has about that person now (after "Remove" in a box that was out of date, the newer one, which was not removed). */
export type AppCheckInSaved = { set: AppCheckInSet | null; /** As `any` of `AppCheckIn`. */ any?: AppCheckInSet | null };
/** A reminder whose day has come, on her home screen: "Check in with Sam" and "Done". `key`: the person's mark, for the People screen and for the step. */
export type AppCheckInDue = { id: string; key: string; words: string; done: string };
/**
 * One person on the row "Haven't called lately" (plans/158-check-in.md, part 4). `key`: the person's mark, as on her
 * People list; the app hands it to POST /api/app/conversations to open the conversation, and to
 * POST /api/app/contacts/[key]/not-lately-hide for the "×". `last`: "Last call Nov 2". `says` and `hide`: what a
 * screen reader hears for the person and for the "×". `label`: the person's whole box for a screen reader, as one
 * sentence ("Message Sam. Last call Nov 2"; plans/171, piece 3r); an app from before it puts `says` and `last`
 * together itself, and a server from before it sends none.
 */
export type AppNotLately = { key: string; name: string; photoId: string | null; last: string; says: string; hide: string; label?: string };
/**
 * One person on the row "Follow up" (plans/168-follow-up.md). `key`: the person's mark, which the app hands to
 * POST /api/app/conversations to open the conversation, and to POST /api/app/contacts/[key]/follow-up-hide for the
 * "×" (answered as the other row's "×" is, `AppNotLatelyHidden`). `last`: "First call Dec 21". `says` and `hide`:
 * what a screen reader hears for the person and for the "×". `label`: as for the other row.
 */
export type AppFollowUp = { key: string; name: string; photoId: string | null; last: string; says: string; hide: string; label?: string };
/** What the app is answered after "×": whether the person was taken off. The app reads its home screen again either way. */
export type AppNotLatelyHidden = { hidden: boolean };

/**
 * A reminder of her own, whole (plans/159-reminders-on-the-calendar.md, part 3): its day, her words (empty for
 * none) and the people it is about (none, one or several), each named by their mark on her list and their name.
 * Only its own host is ever sent one. What it says on a row and as a mark is put together by the app from the
 * words both sides share (src/lib/home/check-in.ts).
 *
 * The steps, all for the signed-in person as the host:
 *   GET  /api/app/reminders/people              the people a reminder of hers can be about (`AppReminderPeople`)
 *   POST /api/app/reminders/add     { day, text, people: [marks] }   answers `AppReminderDone`
 *   POST /api/app/reminders/remove  { id }                           "Remove" and "Done": answers `AppReminderDone`
 */
export type AppReminderPerson = { key: string; name: string };
export type AppReminder = { id: string; day: string; text: string; people: AppReminderPerson[] };
export type AppReminderPeople = { people: AppReminderPerson[] };
export type AppReminderDone = { done: true };

/**
 * The answer of GET /api/app/contacts, and of the steps "invite" and "take-back" (the list read
 * again, with `said`: what was just done). `none`: said when nobody is on the list.
 */
export type AppContacts = { title: string; intro: string | null; none: string | null; said: string | null; people: AppContact[]; /** The asker's own photo, to stand small on the corner of a customer's (plans/164); left out by a server from before it. */ ownPhotoId?: string | null };

/**
 * One host on "Hosts I follow". `key`: a mark, as on the list of contacts. `handle`: her page,
 * while it is open to everyone; a host whose page is not open is a name only, and `notTaking` is
 * said. `available`: "Available now" with "Call now". `nextCall`: the asker's next call with her,
 * as a sentence with its moment, and the words of the way to it. `emails`: the asker's choice for
 * "available now" about this host, with the hours as minutes of the day (null: any time); null
 * while such emails are switched off for the whole site.
 */
export type AppFollowedHost = {
  key: string;
  name: string;
  handle: string | null;
  available: boolean;
  notTaking: string | null;
  /** Her week, for one who is not available now and has a time to book in the next seven days (plans/154); a server from before sends none. */
  week?: AppWeek | null;
  nextCall: { id: string; words: AppPart[]; label: string } | null;
  emails: { title: string; tellOnline: boolean; from: number | null; to: number | null } | null;
};

/**
 * The answer of GET /api/app/following, and of the steps "unfollow" and "choices" (the list read
 * again, with `said`). `none`: said when the person follows nobody, with the words of the way to
 * the search. `emails`: what belongs to the email choices as a whole (the sentence about how many
 * emails there can be, the sentence for someone who switched them off for their own account, the
 * words of the form and the 24 hours to choose from); null while such emails are switched off for
 * the whole site, and when nobody is followed. No diary, no project, no tip.
 */
export type AppFollowing = {
  title: string;
  /** Empty since 20 December 2026: the screen has no paragraph under its title. Kept for an app from before, which reads it. */
  intro: string;
  none: { words: string; find: string } | null;
  said: string | null;
  /** How often the app asks again while the screen is in front. */
  refreshSeconds: number;
  labels: { available: string; callNow: string; unfollow: string; contacts: string };
  emails: { note: string; accountOff: string | null; online: string; between: string; and: string; anyTime: string; save: string; hours: AppNumberChoice[] } | null;
  hosts: AppFollowedHost[];
  /**
   * "Waiting for a time" (plans/149, part 3): the hosts this person asked to be told about, each with "Stop" (POST
   * /api/app/hosts/[handle]/wait/stop). Null when there is none; a server from before sends none.
   */
  waiting?: { title: string; stop: string; hosts: Array<{ handle: string; name: string }> } | null;
};

/**
 * One follower as the host herself may see them (plans/98-your-followers.md): the card is "the
 * profile". `name`: their name, or "A follower" where it may not be shown. `since`: "Follows you
 * since Dec 3, 2026", the day in the time zone saved on her account, written by the server.
 *
 * `asked` is there only for a follower who really asked her for a call: what stands beside a
 * request of theirs. `line`: "2 calls with you, the last on Dec 3, 2026", or "Has asked you for a
 * call". `member`: "My member", or null (always null while memberships are off for the apps).
 * `note`: her own private note about them, to read.
 *
 * `hostPage` (part 3): for a follower whose own host page is open to everyone, that page's handle
 * and the words of the link to it ("Also a host: Ben Talks"). An app must read an answer without
 * the piece as one with none.
 *
 * Never in it: the follower's account id or email, whom else they follow, how many hosts they
 * follow, that they are a host whose page is not open to everyone.
 */
export type AppFollower = {
  name: string;
  photoId: string | null;
  /** The accounts they have connected, when this host is handed them: by the rule of the photo (plans/132). Missing from an older server. */
  accounts?: AppShownAccount[];
  since: string;
  hostPage?: { handle: string; label: string } | null;
  asked: {
    line: string;
    rating: { average: number; count: number } | null;
    /** What to say when there is no rating to show. */
    ratingWords: string | null;
    idConfirmed: boolean;
    member: string | null;
    note: { title: string; hint: string; text: string } | null;
  } | null;
};
/**
 * "Insights", for a host (plans/161-post-results.md, part 4): what the website's page /host/insights shows her,
 * every sentence and every number the server's.
 *
 * `followers.days`: how many people followed her at the end of each of the last 30 days, the oldest first, with
 * the day as "Dec 12"; null when nobody followed her on any of them, and then `none` is said. `line`: "134
 * followers". `said`: the graph in words, for a screen reader. `share`: "Share your
 * link" right under it, with her page's full address; null while her page is not open to everyone. `visits`: the
 * lines about visits to her page (plans/72), null while their switch is off. `requests.days`: the requests sent to
 * her on the same 30 days, and how many posts she made that day; `total`: "12 requests", null while there is none;
 * `dot`: "Post", the word beside the dot's key, null while no day has a post. `posts`: her newest posts, each with
 * its first words, its day and how it did (null while there is nothing to say). Nobody is named anywhere.
 */
export type AppInsights = {
  title: string;
  followers: { title: string; days: Array<{ label: string; followers: number }> | null; line: string | null; said: string | null; none: string | null };
  share: { label: string; url: string } | null;
  visits: string[] | null;
  requests: { title: string; days: Array<{ label: string; requests: number; posts: number }>; total: string | null; dot: string | null; said: string };
  posts: Array<{ words: string; day: string; line: string | null }>;
  noPosts: string | null;
  /**
   * Part 5 (plans/161-post-results.md): the one graph, the two orders of her posts, and what her home screen
   * shows of them. All three are left out by a server from before part 5, and not read by an app from before it,
   * which goes on reading the fields above.
   *
   * `graph`: null when there is nothing to draw (no follower on any of the days and no request).
   * `orders`: her posts, each in two lines. `most` is null while no post of the graph's days has a request.
   * `home`: `link` is the word of the way to this screen ("Insights"), or null when the screen would have nothing
   * to read; `posts` are at most three posts that brought requests, the best first (none for a paused account).
   */
  graph?: AppInsightsGraph | null;
  orders?: { most: { label: string; posts: AppInsightsPost[] } | null; newest: { label: string; posts: AppInsightsPost[] } };
  home?: { link: string | null; posts: AppInsightsPost[] };
  /**
   * Part 7: "People I talked with" (first "My customers"), the people she earned from or talked with in the graph's days. `rows` come with the
   * one she earned the most from first; `byTime` is the same list by the time talked, as places in `rows`. Each
   * row: `key` opens the screen about that person (null where there is none), `member` is the word "Member" for a
   * member of hers (only while memberships are on for the apps), and "$312.40" / "4 hours 15 minutes" / "9 calls",
   * each null with nothing to say. `shown` rows stand before `showAll` ("Show all 23"), which is null when all
   * fit. Null with no such person; left out by a server from before part 7.
   */
  customers?: {
    title: string;
    orders: { earned: string; time: string };
    words: { earned: string; talked: string };
    rows: Array<{
      key: string | null;
      name: string;
      /** The picture she is handed for this person, or null (the app then shows their initials). Left out by a server from before the pictures. */
      photoId?: string | null;
      member: string | null;
      earned: string | null;
      talked: string | null;
      calls: string | null;
      /**
       * "$312.40 earned" and "4 hours 15 minutes talked" as sentences in the asker's language, the amount to stand
       * out (plans/171, piece 3u). A server from before it sends none; a copy of the app from before it writes
       * `earned` and `talked` and then the two English words of `words`.
       */
      earnedSaid?: AppPart[] | null;
      talkedSaid?: AppPart[] | null;
    }>;
    byTime: number[];
    shown: number;
    showAll: string | null;
  } | null;
};

/**
 * One of her posts with how it did, in two lines (plans/161-post-results.md, part 5): `requests` stands out ("6
 * requests · 4 from new people"), `views` is under it ("540 views · 61 opened your page (11%)"). Each is null while
 * it has nothing to say. The place in the list is a post's only name: no post number is sent.
 */
export type AppInsightsPost = { words: string; day: string; requests: string | null; views: string | null };

/**
 * The one graph of "Insights" and of a host's home screen (plans/161-post-results.md, part 5), with every number
 * and every sentence worked out by the server.
 *
 * A day: `followers` is null on every day when her followers are not drawn (nobody followed her on any of them);
 * `fromPosts` is the part of `requests` counted for a post, never more than `requests`; `crowded` says the number
 * over the bar has no room on a phone and is left out; `prices` is how many marks of a price change stand under
 * the day (0 to 2).
 *
 * Under the graph, each null or empty when there is nothing to say (never a "0"): `prices` (a line for each
 * change, "Dec 5 · $50.00 → $60.00 for 30 minutes", and the same for a screen reader), `followers` ("134
 * followers"), `requests` ("25 requests"), `fromPosts` ("14 from posts"), `fromNow` ("6
 * from Available now"). `said` is the whole drawing in one sentence for a screen reader.
 */
export type AppInsightsGraph = {
  title: string;
  /**
   * The line under the title, over the graph (plans/161-post-results.md, part 6): "9 hours 30 minutes talked ·
   * $412.50 earned · 12 members · $300.00 a month", each part as its amount, which stands out, and the word after
   * it. (Her members only while memberships are on for the apps.) With this line and neither a follower nor a
   * request on any day, the days draw nothing: the title and the line stand alone. A part with nothing to say
   * is not in the list, and an empty list means no line. Left out by a server from before part 6.
   *
   * `said`: the part as one sentence in the asker's language, its amount to stand out (plans/171, piece 3u). A
   * server from before it sends none; a copy of the app from before it writes `amount` and then `word`, which stay
   * English.
   */
  totals?: Array<{ amount: string; word: string; said?: AppPart[] }>;
  /**
   * The small "i" at the end of that line: `label` is what a screen reader calls it; a press shows `lines` in a
   * box under the graph's title ("Earned: $897.75 received in these 30 days, tips included, after fees."). Null with nothing to explain; left out by a server from before it.
   */
  about?: { label: string; lines: string[] } | null;
  days: Array<{ label: string; followers: number | null; requests: number; fromPosts: number; crowded: boolean; prices: number }>;
  prices: Array<{ line: string; said: string }>;
  followers: string | null;
  requests: string | null;
  fromPosts: string | null;
  fromNow: string | null;
  said: string;
};

/**
 * "My followers", for a host (plans/98-your-followers.md, part 2): one page of the list, the
 * newest first. `count`: "5 followers", or null while nobody follows her. `none`: said on the
 * first page of an empty list. `newer` and `older`: the pages beside this one, each as the number
 * to ask for and the words of its link; a page is named by its number only.
 */
export type AppFollowers = {
  title: string;
  count: string | null;
  intro: string;
  none: string | null;
  people: AppFollower[];
  page: number;
  newer: { page: number; label: string } | null;
  older: { page: number; label: string } | null;
  /** The words of the link that opens and closes her note about a follower. */
  labels: { note: string; closeNote: string };
};

// ---------------------------------------------------------------------------
// A host's bank disputes (plans/45-phone-apps/16c-a-bank-disputes-page.md)
// ---------------------------------------------------------------------------

/**
 * The way from another screen to a bank dispute's own screen: the dispute's number, and the words
 * of the way there. Only ever sent for a dispute that is the signed-in host's own and that the app
 * shows. The number is Stripe's; the app uses it as the screen's address and never shows it.
 */
export type AppDisputeLink = { id: string; read: string };

/**
 * The short list on the earnings screen: her bank disputes that have not ended, and the latest
 * few that have. Each entry is the dispute's number to open its screen, the opening sentence, the
 * amount and where it stands. There is no count and no sum.
 */
export type AppDisputeList = { title: string; entries: Array<{ id: string; about: string; amount: string; where: string; /** The amount and where it stands as one whole sentence, in her language (plans/171, piece 4h). A server from before sends none: the app then puts the two together itself. */ line?: string }> };

/**
 * One bank dispute, for its own screen: what the website's page tells the host, and nothing of
 * what it tells the founder.
 *
 * Every time in it is written out by the server, for the time zone saved on her account, like the
 * call's time in the opening sentence (plans/58-one-time-zone-on-a-screen.md).
 *
 * `about` is the opening sentence. `facts` are the four labelled lines (the amount, the bank's
 * reason, when it was opened, where it stands). `choose` is there only while the server would
 * take a choice at the moment of reading: the heading, the sentence with the moment her time
 * ends, the two choices each with its button's words and its paragraph, and the words of "not
 * now". `answered` says what was chosen and what became of the answer to the bank. `means` are the
 * paragraphs about her money; in one of them a word leads to her earnings screen (`earnings`: the
 * word, and what follows it). `write` is the line with Connect's support address. `takeBacks` is
 * there when money is taken back from her for this dispute: each entry opens part 16b's screen.
 *
 * Never in it: what was sent to the bank, the bank's deadline, the last error, the founder's own
 * mark and line for a compliance dispute, anything about the customer's right to pay, anybody's
 * account number, and no email address but Connect's support address. (The sentence the website
 * tells the host herself about a dispute over the card network's rules is one of `means`.)
 */
export type AppDispute = {
  id: string;
  title: string;
  about: string;
  facts: Array<{ label: string; words: AppPart[] }>;
  choose: { title: string; words: AppPart[]; options: Array<{ choice: "fight" | "give_back"; label: string; words: string }>; no: string } | null;
  answered: AppPart[][];
  /**
   * What the dispute means for her money, a paragraph each. `earnings`: the paragraph goes on with a word that leads to
   * her earnings screen, and with what stands after that word. `linkFirst`: a paragraph that BEGINS with that word (a
   * translation may put it first). `words` is then the whole paragraph and `earnings` is null, which a copy of the app
   * from before this draws as plain words without the link (it refuses a paragraph with nothing before the link); a copy
   * that knows `linkFirst` draws the link and what stands after it.
   */
  means: Array<{ words: string; earnings: { link: string; after: string } | null; linkFirst?: { link: string; after: string } }>;
  write: string;
  takeBacks: { title: string; words: string; entries: Array<{ id: string; amount: string; read: string }> } | null;
};
/** What a press of "Fight it" or "Give the money back" answers when it was saved: the sentence to show. The app then reads the dispute again. */
export type AppDisputeChosen = { said: string };

// ---------------------------------------------------------------------------
// A host's hours and rules (plans/45-phone-apps/15-a-hosts-hours.md)
// ---------------------------------------------------------------------------

/** One line of the short list of time zones (plans/96): the zone that is sent when it is chosen, and the words shown for it. */
export type AppZoneChoice = { zone: string; name: string };

/** One choice of a list whose values are numbers (minutes, hours, weeks). */
export type AppNumberChoice = { value: number; words: string };

/** A host's calendar: her hours and her choices. (Time off is taken on the calendar itself since plans/190: no part and no list of it is sent.) Every list of choices, and every sentence, is the server's. */
export type AppCalendar = {
  /** Said to a paused account, which can read all of this and change none of it. */
  paused: string | null;
  title: string;
  intro: string;
  hours: {
    title: string;
    /** Names the calendar's time zone: every time on this screen is in it, whatever the phone's own zone. */
    zoneWords: string;
    none: string | null;
    list: Array<{
      id: string;
      words: string;
      weekday: number;
      /** "18:00". "To" of "00:00" is midnight at the end of the day. */
      from: string;
      to: string;
      membersOnly: boolean;
      /** "Members only", for a stretch that is. */
      tag: string | null;
      /** Why this stretch cannot be changed or removed in the app as things stand, or null. */
      locked: string | null;
    }>;
    /**
     * The seven days by name, Monday first. Hours are added with a tick per day: the step takes `add.weekdays`, a list
     * of 1 (Monday) to 7, and saves all of them or none. A stretch is changed one day at a time (`add.weekday`), and one
     * day sent that way is still taken for hours that are added.
     */
    days: string[];
    labels: { day: string; from: string; to: string; add: string; change: string; save: string; remove: string };
    midnight: string;
    /** The "Members only" tick, for a host who may keep such hours and may change them in the app. */
    membersTick: { label: string; hint: string } | null;
  };
  /**
   * Her hours for the calendar she paints on (plans/94-available-hours-calendar.md, part 3): her usual week in minutes
   * of the day, the dates that have their own hours (an empty list: closed on that date).
   * Days and minutes are in the calendar's own time zone (`timeZone`), and `today` is the date there. The step `set`
   * saves what she painted, all of it or nothing. An app that was installed before this draws the list above and
   * does not read this.
   */
  grid: {
    timeZone: string;
    today: string;
    weekly: Array<{ id: string; weekday: number; startMinute: number; endMinute: number; membersOnly: boolean }>;
    dates: Array<{ day: string; hours: Array<{ startMinute: number; endMinute: number; membersOnly: boolean }> }>;
    /** Why hours for members only cannot be changed in the app as things stand, or null when they can. */
    membersLocked: string | null;
    /** How many people wait for a time in each hour of her week, by the hour's mark (plans/149, part 3; src/lib/home/wait-hours.ts). Only hours somebody marked; a server from before sends none. */
    waiting?: Record<string, number>;
    /**
     * What the numbers that stand out are worked out with (plans/162-waiting-on-her-hours.md, part 2): the server's
     * clock when it answered, how soon before its start a call can be booked, and how many weeks ahead. What she is
     * taken for is under `kept.week.taken`. A server from before sends none, and then no number stands out.
     */
    booking?: { now: string; noticeMinutes: number; horizonWeeks: number };
  };
  /** Her own bookings as a customer that take her time. */
  own: { title: string; words: string; list: Array<{ bookingId: string; words: string }> } | null;
  /**
   * A time kept for one person (plans/45-phone-apps/15b-a-time-kept-for-one-person.md): the people she can keep
   * one for, each as a choice the server made (`key` goes back as it came; it is no account id; `name` is the name
   * with the day of the last call beside it, as finished words), the lengths she offers, and the times she is keeping.
   */
  kept: {
    title: string;
    words: string;
    /** Said in place of the form when there is nobody she can keep a time for. */
    none: string | null;
    people: Array<{ key: string; name: string }>;
    labels: { person: string; start: string; length: string; keep: string; remove: string };
    lengths: AppNumberChoice[];
    lengthStart: number | null;
    listTitle: string;
    list: Array<{ id: string; words: string }>;
    /**
     * The calendar she chooses the time on (plans/97-keep-a-time-on-a-calendar.md, part 2): what she is taken for
     * from now on (the break after each call included), the first and the last minute a kept time may start at, her
     * break, today and her calendar's time zone, and the words. The hints are the server's own sentences for a time
     * that touches something taken, is too soon (null for a host who cannot be booked) or too far ahead. An older
     * server sends none of this: the app then shows its fields alone and asks for no card.
     */
    week?: {
      timeZone: string;
      today: string;
      taken: Array<{ startsAt: string; endsAt: string }>;
      earliest: string;
      latest: string;
      breakMinutes: number;
      how: string;
      keys: { taken: string; shut: string; block: string };
      hints: { taken: string; tooSoon: string | null; tooFar: string };
      /** Said in place of a card when nothing may be shown about the person chosen. */
      noCard: string;
    };
  };
  choices: {
    title: string;
    /** `common`: the short list, as finished lines (plans/96); a server from before it sends none. `zones`: every name the server accepts, for "More time zones". */
    zone: { label: string; hint: string; saved: string; zones: string[]; common?: AppZoneChoice[] };
    /**
     * Her call lengths (plans/146-three-typed-call-lengths.md): `offered` is her one to three lengths in minutes, which
     * she types; `most`, `min` and `max` are the limits, `pricePer15Cents` her price in cents (null when she has
     * none), from which the screen says the price of a call beside each length, and the four words are the screen's.
     * A server from before 18 December 2026 sends none of these, only the rest: two labels, a note, a list of
     * choices and her shortest and longest call, which an app installed before then still shows.
     */
    lengths: {
      label: string;
      offered?: number[];
      most?: number;
      min?: number;
      max?: number;
      pricePer15Cents?: number | null;
      /** The money of that price (plans/182, part 5); a server from before it sends none, and the amounts are US dollars. */
      currency?: string;
      minutesLabel?: string;
      priceLabel?: string;
      /** The word beside each box, "minutes" (plans/194, part 3); a server from before it sends none, and the two labels above are drawn as headings. */
      minutesWord?: string;
      add?: string;
      remove?: string;
      shortestLabel: string;
      longestLabel: string;
      hint: string;
      choices: AppNumberChoice[];
      shortest: number;
      longest: number;
    };
    notice: { label: string; hint: string; choices: AppNumberChoice[]; saved: number };
    horizon: { label: string; choices: AppNumberChoice[]; saved: number };
    break: { label: string; hint: string; choices: AppNumberChoice[]; saved: number };
    save: string;
  };
};

/** The step for a cut in hours that touches members: what it does, and a choice to make for each member. Nothing is saved by being shown it. */
export type AppCalendarCut = {
  title: string;
  change: string;
  lines: string[];
  /** Every member still fits: the lines say everything, and no choice is shown. Each member is sent back as kept (`suggested`). */
  plain: boolean;
  heading: string;
  intro: string;
  /** Said when no member would get a next month. */
  none: string | null;
  members: Array<{
    membershipId: string;
    words: string;
    notes: string[];
    keep: string;
    /**
     * Offering less time, where that can be offered: the smaller times, and the one the list starts on. `label` and
     * `tail` are the two halves of one sentence, before and after the list of times; either may be empty in a language
     * that puts the time first or last (plans/171, part 3, piece 3n). `named`: what a screen reader calls the list;
     * missing from an older server.
     */
    less: { label: string; tail: string; named?: string; choices: AppNumberChoice[]; start: number } | null;
    pause: string;
    suggested: "keep" | "pause";
    /** Only with `kind: "dates"`: what she wrote to this member when she chose them before. Their message field starts on it. */
    wrote?: string;
  }>;
  after: string[];
  /** What this was worked out from. Sent back with the choices: if anything changed since, nothing is saved. */
  mark: string;
  save: string;
  cancel: string;
  /**
   * The step for dates she took off (plans/191, rule 2), drawn like the step for a shorter week: `change` and
   * `lines` tell her how many hours to add between which dates, `cancel` ("Back to calendar") stands right under
   * them, `heading` reads "Or choose members to pause", each member has "Keep" and "Pause on January 10" and no
   * smaller time, and inside the box of each member whose choice is "Pause" stands a field for a message to that
   * member. Her choices go back as that step's own (`datesCut`), each paused member's with what she wrote as its
   * `note`. Missing: the step for a shorter week, as it always was.
   */
  kind?: "dates";
  /** Each member's message field: its name, and the most it takes. Only with `kind: "dates"`. */
  message?: { label: string; most: number };
};

/** What a calendar step answers: the sentence for what was done, or, for a cut that touches members, the step to show first (nothing was saved). */
export type AppCalendarDone = { said: string } | { ask: AppCalendarCut };

/**
 * The card of the person a host chose in "A time for one person" (plans/97, part 2), the answer to
 * POST /api/app/hosting/calendar/kept-about { person }: what she may see about a customer beside a request, and her
 * own note about them. `card` is null when nothing may be shown: the person is not, or no longer, one she can keep a
 * time for.
 */
export type AppKeepCard = {
  card: {
    name: string;
    photoId: string | null;
    /** The accounts they have connected, when this host is handed them: by the rule of the photo (plans/132). Missing from an older server. */
    accounts?: AppShownAccount[];
    /** "2 calls with you · last call Dec 2, 2026", the day in her calendar's time zone. */
    line: string;
    rating: { average: number; count: number } | null;
    /** What to say when there is no rating to show. */
    ratingWords: string | null;
    idConfirmed: boolean;
    note: { title: string; hint: string; text: string } | null;
  } | null;
};

// ---------------------------------------------------------------------------
// The account page (plans/45-phone-apps/18-the-account-page.md)
// ---------------------------------------------------------------------------

/**
 * The website's account page, for the app's Account screen: a person's details, photo, ratings, ID,
 * the words of the password form, reminders and calendar invitations by email, and the people they blocked. Every sentence and
 * every limit is the server's.
 *
 * Never in it: a project, a contribution, a diary or a tip (not a name, an amount, a date, a count
 * or a link), a membership (part 13 has its own list), why an account is paused, and the switch
 * for emails about hosts a person follows (it also rules emails about a diary, so it stays on the
 * website).
 *
 * `photo`: `own` is the person's photo, in the very shape of a host's photo part (so one screen
 * serves both), and `open` the words of the way to that screen while there is anything to do on it.
 * A host gets the photo part of her Hosting screens here, to the letter (the founder, 15 December
 * 2026); for anyone else `instagram` is never there. `onHosting` was the sentence a host got in
 * place of all this until then; it is always null now, and stays because the apps look for it.
 *
 * `identity`: what Connect has saved, never a fresh question to Stripe. `button` only while the ID
 * is not confirmed; it leads to the app's own ID screen.
 *
 * `blocked.list`: each person by the name this person knew them by, and the account id that
 * "Unblock" sends back, as the website's form does. No other answer of the app carries another
 * person's account id.
 */
export type AppAccount = {
  details: {
    title: string;
    /** Their own email address, and how it is changed. */
    email: string;
    name: { label: string; value: string; min: number; max: number };
    /** `saved` is null for an account with no time zone yet. `common`: the short list, as finished lines (plans/96); a server from before it sends none. `zones`: every name the server accepts, for "More time zones". */
    zone: { label: string; saved: string | null; zones: string[]; common?: AppZoneChoice[] };
    save: string;
  };
  photo: { title: string; onHosting: string | null; own: AppHostingPhoto | null; open: string | null };
  ratings: { title: string; words: string; lines: string[] };
  identity: { title: string; confirmed: boolean; words: string; button: string | null; small: string };
  /**
   * The form's words and limits, and the sentences the form itself says: a wrong current password, changed, and
   * `notKnown` for when no clear answer came back (handed over with the form, so it is the server's sentence also
   * when the server cannot be reached). The change goes to the login tool, not through the door.
   */
  password: { title: string; current: string; next: string; min: number; max: number; button: string; wrong: string; changed: string; notKnown: string };
  /**
   * `calendar`: the second switch, "Email me calendar invitations for my calls" (plans/145-calls-in-your-own-calendar,
   * part 1), saved by a step of its own. A server from before it sends none, and the app then shows no such switch.
   */
  notifications: { title: string; words: string; reminders: { label: string; also: string; on: boolean }; calendar?: { label: string; on: boolean }; save: string };
  blocked: { title: string; none: string | null; list: Array<{ id: string; name: string }>; unblock: string };
  /**
   * "My calendar" (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md): connecting a Google
   * Calendar from inside the app. `line`: "Connected to Google Calendar.", or that it is no longer connected; null
   * with nothing connected. `connect`: the words of the button that starts connecting ("Connect Google Calendar",
   * or "Connect again"); null when connected, for a paused account, and while connecting is not open for this
   * person. `unlink`: the small grey word beside a working connection and the question the app asks first; null
   * otherwise. `notOpened`: what to say when the phone could not open Google's page. Absent for a person with no
   * connection for whom connecting is not open, and from a server before this: the screen then has no such part.
   */
  yourCalendar?: {
    title: string;
    line: string | null;
    connect: string | null;
    unlink: { label: string; ask: string } | null;
    notOpened: string;
    /**
     * The same for Outlook (plans/145-calls-in-your-own-calendar/04-connect-outlook.md): the words of its button
     * ("Connect Outlook", or "Connect again"), null when no such button shows, and what to say when the phone
     * could not open Microsoft's page. Absent from a server before this. `line` and `unlink` are of whichever
     * calendar is connected: a person has one.
     */
    outlook?: { connect: string | null; notOpened: string };
    /**
     * The same for Apple's Calendar (plans/145-calls-in-your-own-calendar/05-icloud.md): "Subscribe in Apple
     * Calendar", null when no such button shows. Only an iPhone or iPad shows it. Absent from a server before this.
     */
    apple?: { connect: string | null; notOpened: string };
  };
  /**
   * The "Language" row (plans/171-the-app-in-your-language.md): its name, the language in effect under its own
   * name ("Deutsch"), and the words of the link to the screen where another is chosen. Only while there is a
   * language to choose: one is open, or this answer is not in English.
   */
  language?: { title: string; name: string; change: string };
  close: string;
};
/**
 * The answer to "Connect Google Calendar" from the app: Google's own page for the app to open in the phone's
 * browser sheet, with the id of the try, which the app asks about once the person is back.
 */
export type AppConnectCalendarStart = { url: string; tryId: string };
/** The answer to "Subscribe in Apple Calendar": the address of the person's own list, which begins with "webcal". */
export type AppSubscribeCalendarStart = { url: string };
/** What the try came to: one sentence, or none when the calendar was connected. `again`: Google is still being asked, so the app asks once more in a moment. */
export type AppConnectCalendarDone = { said: string; again: boolean };
/** A step of the Account screen that was done: the sentence the website shows after the same step. The app then reads the whole answer again. */
export type AppAccountDone = { said: string };

/**
 * The languages a person can choose from, the answer of GET /api/app/account/language
 * (plans/171-the-app-in-your-language.md): English and every language the founder has opened, each under its
 * own name ("Deutsch"), with the one in effect marked. `title`: the screen's name, in the language in effect.
 */
export type AppLanguages = { title: string; languages: Array<{ code: string; name: string; chosen: boolean }> };

/** The answer of POST /api/app/account/language: the language now in effect for this person on this phone. */
export type AppLanguageDone = { language: string };

/**
 * The screen before a person deletes their own account (plans/45-phone-apps/19-deleting-your-account.md),
 * the answer of GET /api/app/account/delete. Every sentence is the server's, and the fields are the same
 * for everyone. Nothing in it is about a debt, a bank dispute, or anything the apps do not have; a host's
 * earnings are two true totals in one sentence, and nothing says what they came from.
 *
 * `now`: what happens at the press, sentence by sentence, in order. `fourteen`: for each of the person's
 * own memberships that has something to say about "Cancel within 14 days": that membership's own words,
 * the sentence that follows them here, and the membership's number where its screen is the way on.
 * `earnings`: the one sentence for a host with earnings not yet collected, with the label of the button
 * to her earnings screen; both null otherwise. `codeLabel`: only for an account with a second sign-in
 * step, which then also sends a code. `noAnswer`: said by the app when no answer to the press came back.
 */
export type AppDeleteAccount = {
  title: string;
  lead: string;
  now: AppPart[][];
  fourteen: Array<{ words: AppPart[]; then: string; membershipId: string | null; open: string | null }>;
  earnings: string | null;
  toEarnings: string | null;
  general: string[];
  wiped: string[];
  tick: string;
  passwordLabel: string;
  codeLabel: string | null;
  button: string;
  noAnswer: string;
};
/** The press went through: the account is deleted, and this is the sentence to show on the first screens. A refusal is the door's usual one, with its sentence. */
export type AppDeleteDone = { done: true; said: string };

/**
 * Messages between a host and a customer (plans/45-phone-apps/17b-messages-between-two-people.md).
 * Every sentence is the server's, and no rule lives in the app. No answer here holds an id of a
 * person, the other person's "shown" mark, whether the other person switched this one off or
 * blocked them, the facts the rules decided by, or the rules' own name for a refusal.
 */

/** The Messages place: a person's conversations that hold a message, those with something new first; at most 200. */
export type AppConversations = {
  title: string;
  /**
   * `new`: the word "New" when the other person wrote something this person has not been shown; null otherwise. `at`: when the latest message was written.
   * Newest first (plans/202, part 2). `words`: the first words of the latest message, with "Me: " before them when this
   * person wrote it. `photoId`: the other person's photo where this person may see it. A server from before sends neither.
   */
  list: Array<{ id: string; name: string; at: string; new: string | null; words?: string; photoId?: string | null }>;
  /** Said when the list is empty. */
  none: string | null;
  /** The person's own switch, "Tell me about new messages on my phone" (POST /api/app/conversations/alerts { on }). */
  alerts: { label: string; on: boolean };
  /** How to reach Connect. */
  reach: string;
  /**
   * The entry on top, "From Creator Blvd" (plans/142, rule D): its words, and "2 new" when some are new. A server from before sends none.
   * `count`: how many are new, as a number, for the sentence a screen reader hears: the app says that number in the
   * sentence's own language (plans/171, part 4). A server from before sends none.
   *
   * Since plans/202, part 2, the app draws it as a line among the others: `name` is what the line is called (the app's
   * own name), `at` the moment of the newest message the apps may show and `words` its subject; both null while there is
   * none, and then the app draws no line. A server from before sends none of the three, and the app keeps the entry on top.
   */
  connect?: { label: string; new: string | null; count?: number; name?: string; at?: string | null; words?: string | null };
};

/**
 * In how many conversations the other person wrote something this person has not been shown: the number on the place
 * "Messages". `connect`: how many of Connect's own messages (the kinds the apps show) are new (plans/142, rule D); an
 * app that has the list "From Creator Blvd" adds it to the number, and an app built before does not know it.
 */
export type AppConversationCount = { count: number; connect?: number };

/** The screen the apps have for what a message from Connect is about. */
export type AppMessageWay = { kind: "proposal"; id: string } | { kind: "call"; id: string } | { kind: "kept"; handle: string; id: string } | { kind: "host"; handle: string };

/**
 * "From Creator Blvd": Connect's own messages to this person, newest first (GET /api/app/messages; plans/142, rule D).
 * Only the kinds that are always about a call. `new`: the word "New" on one not shown before. `open`: the button to
 * the screen for what the message is about, or null. `latest`: the line under a full list. The app reports what it
 * showed (POST /api/app/messages/shown { ids }), which answers an `AppConversationCount`.
 */
export type AppConnectMessages = {
  title: string;
  none: string | null;
  list: Array<{ id: string; subject: string; words: string; at: string; new: string | null; open: { label: string; to: AppMessageWay } | null; /** A host's own words under this message (plans/155, part 4). Absent when she wrote none, and from a server before it. */ note?: AppHostNote }>;
  latest: string | null;
};

/** One message: its number in the conversation, whether it is the reader's own, when it was written, and its words exactly as written. */
export type AppConversationMessage = { number: number; mine: boolean; at: string; words: string };

/** One conversation, for one of its two people (decision 6). */
export type AppConversation = {
  id: string;
  /** The other person as this person knows them. */
  name: string;
  /** The word above one's own message ("You"). */
  you: string;
  /** The messages on this stretch, oldest first. */
  messages: AppConversationMessage[];
  /** "Show earlier messages", with the message number to ask for (`?from=`); null when there are none earlier. */
  earlier: { label: string; from: number } | null;
  /** When this stretch stops short of the latest message: the words of the way back to the latest. */
  latest: string | null;
  /** Said when the stretch holds no message. */
  none: string | null;
  /** The box for writing, while this person may write: its label, the longest message, the button's two states, and the line beside it. */
  box: { label: string; max: number; send: string; sending: string; /** Small words under the button. Empty since 21 December 2026 (the founder took the line away); an app draws nothing for an empty one. */ line: string } | null;
  /** Why this person cannot write, when they cannot. One of `box` and `closed` is always there. */
  closed: string | null;
  /** For the customer, while the app has a way for him to book this host: the button, and her page in the app. */
  book: { label: string; handle: string } | null;
  /** For the customer only, on the website's condition: his switch for this host. `set` is the position a press puts it in, sent back as it is (POST …/mute { on }). */
  mute: { button: string; explanation: string | null; set: boolean } | null;
  /** Blocking the other person, with the question the app asks first; null when it is not offered. */
  block: { label: string; sure: string; yes: string; no: string } | null;
  /** The word beside each message of the other person that leads to the report form. */
  report: string;
  /** The stretch the app may report as shown once it has put it on a screen in front (POST …/shown { from, to }); null when there is nothing to report, or it may not. */
  shown: { from: number; to: number } | null;
  /** What the app says by itself when the server cannot be reached: beside a screen that may be old, after a send whose answer never came, and above words kept in a conversation that has closed. */
  offline: { old: string; notConfirmed: string; kept: string };
  /** How long after an answer the app asks again, while the screen and the app are in front. */
  refreshSeconds: number;
  /** What was just done, in the answer to a press; null otherwise. */
  notice: string | null;
};

/** A message went through: the key the sender's own phone just sent, and the message's number. A refusal is the door's refusal with the rules' sentence. */
export type AppMessageSent = { sent: true; key: string; number: number };

/** "Write to …" went through: the conversation to open. */
export type AppConversationOpened = { id: string };

/** POST /api/app/hosts/[handle]/wait/hide-now: the "×" on "Maya Chen is available now" was taken. The same answer whatever there was to put away. */
export type AppNowRowHidden = { done: true };
