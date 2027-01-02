import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  bigserial,
  boolean,
  check,
  customType,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  real,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** Raw bytes, as the database keeps them. Used for the pictures of a diary (plans/24) and for hosts' photos (plans/29). */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

// ---------------------------------------------------------------------------
// Login tables. The shape is dictated by the Better Auth library.
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  // The fields below are ours, not the login library's. They are written only by
  // our own server code, never taken from what a browser sends.
  /**
   * The name the person signed up with (typed on the form, or given by Google or Facebook), kept from the moment
   * they first change `name` above, which is their display name: the one name the app shows
   * (plans/204-one-display-name.md). Empty while the two are still the same: read it through `signupNameOf`, and
   * change `name` only through `setDisplayNameIn` (src/lib/account/display-name.ts), which fills this. Never shown
   * to other people and never sent to the phone apps: it is for staff and for records outside the app (Stripe, a
   * bank's dispute, the yearly statement).
   */
  signupName: text("signup_name"),
  /** The person's time zone, for example "America/New_York". */
  timeZone: text("time_zone"),
  /**
   * The person's language, as one of our codes ("de", "pt-BR"; src/lib/home/languages.ts): the one they chose, or else
   * the one their phone or browser last told the sign-in kit. Empty until either is known. Emails and phone
   * notifications to them are written in it while the founder has that language open
   * (plans/171-the-app-in-your-language.md).
   */
  language: text("language"),
  /** They picked `language` themselves, on their account page or with the small link while signed out. It is then never written over by what a phone or browser says. */
  languageChosen: boolean("language_chosen").notNull().default(false),
  /** When they ticked "I am 18 or older". */
  adultConfirmedAt: timestamp("adult_confirmed_at", { withTimezone: true }),
  /** When they accepted the terms, and which version. */
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
  termsVersion: text("terms_version"),
  /** Set when the founder closes the account. A closed account cannot log in. */
  closedAt: timestamp("closed_at", { withTimezone: true }),
  /** Why the founder closed it, as the person was told by email (plans/46, decision 11). Empty for an account closed before that. */
  closedReason: text("closed_reason"),
  /**
   * Set, together with closedAt, when the person deleted the account themselves (plans/45-phone-apps/19). It never
   * comes off: the founder's "Open again" refuses an account that has it.
   */
  deletedByOwnerAt: timestamp("deleted_by_owner_at", { withTimezone: true }),
  /**
   * For an account its owner deleted (plans/45-phone-apps/19c): when the helper's first round removed their details.
   * From then on only what a case that is still open needs is kept (their name and address among it).
   */
  wipedAt: timestamp("wiped_at", { withTimezone: true }),
  /** When nothing was kept for a case any more and Stripe had confirmed: the name and the address went then, and the last email was written. */
  wipeFinishedAt: timestamp("wipe_finished_at", { withTimezone: true }),
  /** Set when the founder pauses the account: it can log in and look, but not book, host or join calls. */
  pausedAt: timestamp("paused_at", { withTimezone: true }),
  pausedReason: text("paused_reason"),
  /**
   * When a pause of this account was last lifted (plans/52, decision 8). A person looked at the account then, so
   * reports made before this moment, and ratings of calls that ended before it, no longer count toward a pause
   * the app makes by itself. Null: no pause was ever lifted.
   */
  autoPauseFrom: timestamp("auto_pause_from", { withTimezone: true }),
  /**
   * When this person was warned by email that their ratings as a host are low (plans/52, decision 6a). The app pauses an
   * account for its ratings only some days after this. Emptied when a pause is lifted: a fresh start gets a new warning.
   */
  ratingWarnedAt: timestamp("rating_warned_at", { withTimezone: true }),
  /** The same for their ratings as a customer: each role has its own warning, and a pause for one role never rests on the other's. */
  customerRatingWarnedAt: timestamp("customer_rating_warned_at", { withTimezone: true }),
  /** Kept by the login library: whether this person logs in with a second step (admins must). */
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  /** Reminder emails before calls (and, on phones, reminders about requests too: plans/140). Emails about things that happened are always sent. */
  reminderEmails: boolean("reminder_emails").notNull().default(true),
  /**
   * "Email me calendar invitations for my calls" (plans/145-calls-in-your-own-calendar, part 1): while on, this
   * person's emails about a booked call carry a small calendar file, so the call is in the calendar they already
   * use. On for everybody from the first day (the founder, 17 December 2026). Off: no email carries a file, and
   * the two short emails that are only there to carry one are not written for this person.
   */
  calendarEmails: boolean("calendar_emails").notNull().default(true),
  /**
   * Emails about hosts this person follows (plans/31). On to begin with, and still nothing is sent without a yes
   * for that host (follows.tellOnline, tellPosts). The stop link in those emails switches this off.
   */
  followEmails: boolean("follow_emails").notNull().default(true),
  /**
   * Advertising emails from Connect itself (plans/170-quiet-host-email.md): today the one email to a host who has
   * gone quiet. On to begin with. The stop link in such an email switches it off, and so does marking one as spam;
   * nothing switches it on again.
   */
  marketingEmails: boolean("marketing_emails").notNull().default(true),
  /**
   * "Tell me about new messages on my phone" (plans/45-phone-apps/17b-messages-between-two-people.md,
   * decision 19): the person's own switch for the phone alert about a new message from a host or a
   * customer. On to begin with. It stops that one alert and nothing else.
   */
  messageAlerts: boolean("message_alerts").notNull().default(true),
  /** The secret in this person's unsubscribe link. Only ever switches emails off: reminders, those about hosts they follow, or advertising emails. */
  unsubscribeToken: text("unsubscribe_token").unique(),
  /**
   * For a person who hosts: when they last gave a sign of life (signed in or used a sign-in that is still valid,
   * joined a call, pressed "Collect earnings"). Kept for as long as the account exists: the sign-in records
   * themselves are deleted a year after they ran out (plans/79-silent-host-is-sent-her-earnings.md, decision 6).
   * Empty for a person without a host profile: no such date is kept for someone who only books calls. Nothing
   * Connect does moves it. Written only by `noteHostActive` (src/lib/profiles/last-active.ts).
   */
  hostLastActiveAt: timestamp("host_last_active_at", { withTimezone: true }),
});

/** The login library's own table for the second login step (authenticator app and backup codes). */
export const twoFactor = pgTable("two_factor", {
  id: text("id").primaryKey(),
  secret: text("secret").notNull(),
  backupCodes: text("backup_codes").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  verified: boolean("verified").notNull().default(true),
  failedVerificationCount: integer("failed_verification_count").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** The login library's own counter for slowing down repeated attempts. */
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// ---------------------------------------------------------------------------
// Emails. Every email the app sends is written here first. While developing,
// nothing is really sent: this table is the "sent emails" page.
// ---------------------------------------------------------------------------

export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    to: text("to").notNull(),
    /** confirm, reset or notice. Each kind has its own hourly or daily allowance per address. */
    kind: text("kind").notNull().default("confirm"),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    /** For emails about an event (a booking was accepted): one key per event, so it is written only once. */
    dedupeKey: text("dedupe_key").unique(),
    /** Extra headers for the sending service, as JSON (the one-click unsubscribe headers on reminders). */
    headers: text("headers"),
    /**
     * The calendar file that goes with this email, whole, as it is handed to the sending service (plans/145, part 1):
     * an invitation for a booked or moved call, or the cancellation of one. Written with the email, in the step of
     * the event itself. Empty for every other email, and emptied with the email's text when an old email is emptied.
     */
    calendarFile: text("calendar_file"),
    /**
     * What this email says, as facts and not as words: one short line of JSON (plans/171, part 5, piece 5a). Only the
     * reminder before a membership month ends has it today: its kind, its amounts and minutes, its offer, why the
     * membership is paused (as a name), and whether it said that unused time goes back
     * (src/lib/notifications/membership-reminder-facts.ts). When the email's turn to be sent comes, the facts of that
     * moment are worked out the same way and compared with these, whatever language the email was written in. It is
     * never sent out. Empty for every other email, for one written before this column was there, and emptied with
     * the email's text when an old email is emptied.
     */
    facts: text("facts"),
    /** queued, sending, sent or failed. */
    status: text("status").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(0),
    /** When the sending service was first asked. A try older than a day whose answer was lost is never repeated blindly. */
    firstTriedAt: timestamp("first_tried_at", { withTimezone: true }),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
    /** While a helper is sending it, nobody else touches it until this passes. */
    leaseUntil: timestamp("lease_until", { withTimezone: true }),
    /** After this, an unsent email is no longer worth sending (a reminder for a call that has passed). */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    /**
     * The sending service reported that THIS email bounced (any kind of bounce), after it had accepted it. A notice
     * whose sending starts a count of days (a take-back's) does not count as arrived once this is set. It names
     * nobody, so it stays when an old email is emptied.
     */
    bouncedAt: timestamp("bounced_at", { withTimezone: true }),
    /**
     * The sending service reported that THIS email was delivered to the receiving side. Neither this nor `bouncedAt`
     * is ever emptied again: whatever order the service's reports arrive in, an email counts as having arrived only
     * when it was reported delivered and never reported bounced.
     */
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    providerId: text("provider_id"),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("email_outbox_to_idx").on(t.to, t.createdAt),
    index("email_outbox_due_idx").on(t.status, t.nextAttemptAt),
    // A report from the sending service names the email by the service's own number.
    index("email_outbox_provider_idx").on(t.providerId),
  ],
);

/**
 * A phone app that allowed notifications (plans/45-phone-apps/12-notifications.md): one row for
 * each installation, for the sign-in it was registered in. A row ends when that sign-in ends on
 * the phone (signing out, another person signing in there) or when the outside service reports
 * the address dead. Before anything is sent, the sign-in itself must still stand: a password
 * that was reset or a sign-in that ran out ends the alerts without the phone having to say so.
 */
export const appPhones = pgTable(
  "app_phones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The sign-in (the login tool's own session) this phone was registered in. Not a reference: a sign-in that is gone must leave the row readable. */
    sessionId: text("session_id").notNull(),
    /** The phone's notification address at the outside service. Unique among the rows that are open. */
    address: text("address").notNull(),
    /** "ios" or "android". */
    platform: text("platform").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    seenAt: timestamp("seen_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    /** signed_out, another_person, registered_again or dead_address. */
    endedHow: text("ended_how"),
  },
  (t) => [uniqueIndex("app_phones_open_address_uq").on(t.address).where(sql`${t.endedAt} is null`), index("app_phones_user_idx").on(t.userId)],
);
export type AppPhone = typeof appPhones.$inferSelect;

/**
 * Notifications waiting to be handed to the outside service, and what became of each: one row for
 * each event, for each phone, for each alert (an instant request's second alert is a row of its
 * own). Written in the same database step as the event, beside its email. No words are kept: each
 * kind's words are fixed (src/lib/notifications/phone-words.ts), and name nobody and nothing.
 */
export const phoneNotices = pgTable(
  "phone_notices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phoneId: uuid("phone_id")
      .notNull()
      .references(() => appPhones.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** One of the kinds of phone-words.ts. */
    kind: text("kind").notNull(),
    /** Names the event (the email's own key where there is one). */
    eventKey: text("event_key").notNull(),
    /** 1, or 2 for an instant request's second alert. */
    alert: integer("alert").notNull().default(1),
    /** For a reminder: which of the three. */
    variant: text("variant"),
    /** What it is about (a booking's, call's, request's or membership's id): for the look before sending, and for where a touch leads. Never sent to the phone. */
    aboutId: text("about_id"),
    notBefore: timestamp("not_before", { withTimezone: true }).notNull().defaultNow(),
    /** After this it is no longer worth sending (an instant request's time to answer). */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    /** queued, sending, taken (the outside service has it), accepted (Apple or Google has it), refused, unknown (no word came back), not_wanted, expired. */
    status: text("status").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
    leaseUntil: timestamp("lease_until", { withTimezone: true }),
    /** The outside service's number for what it took, and when to ask what became of it. */
    ticketId: text("ticket_id"),
    receiptAfter: timestamp("receipt_after", { withTimezone: true }),
    takenAt: timestamp("taken_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("phone_notices_once_uq").on(t.phoneId, t.eventKey, t.alert), index("phone_notices_due_idx").on(t.status, t.nextAttemptAt), index("phone_notices_receipt_idx").on(t.status, t.receiptAfter)],
);
export type PhoneNotice = typeof phoneNotices.$inferSelect;

/**
 * One try, started in the phone app, at proving a social media account by signing in at the
 * outside company (plans/45-phone-apps/14b-outside-pages.md, decision 2). The rule it keeps: only
 * the signed-in app that started a try can attach the account that came back through that same
 * try. Nothing here is a secret by itself: the value sent to the company, the app's secret and the
 * ticket are each kept only as a fingerprint.
 */
export const appSignInAttempts = pgTable(
  "app_sign_in_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The app's own sign-in that started it (the login tool's id of it). Only that sign-in may finish. */
    sessionId: text("session_id").notNull(),
    /** tiktok or instagram. */
    network: text("network").notNull(),
    /** proof (confirm the account on the host's page) or photo (take the host's photo from it). One is never taken for the other. */
    purpose: text("purpose").notNull(),
    /** Fingerprint of the random value the outside company sends back. */
    stateHash: text("state_hash").notNull(),
    /** Fingerprint of the secret the app made and kept. */
    secretHash: text("secret_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** When the person came back from the outside company: only the first return counts. */
    returnedAt: timestamp("returned_at", { withTimezone: true }),
    /** What the company said about who signed in: [{ accountId, username }]. Noted at the return; attached to nothing by it. */
    found: jsonb("found").$type<Array<{ accountId: string; username: string }>>(),
    /** Fingerprint of the ticket handed to the phone at the return. */
    ticketHash: text("ticket_hash"),
    /** When it was used up, by attaching or by a newer try. Used once. */
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("app_sign_in_attempts_state_uq").on(t.stateHash), uniqueIndex("app_sign_in_attempts_ticket_uq").on(t.ticketHash), index("app_sign_in_attempts_user_idx").on(t.userId)],
);

/** Addresses we must not write to again: the sending service told us they bounce or complained. */
export const emailSuppressions = pgTable("email_suppressions", {
  address: text("address").primaryKey(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Host profiles. One per account. Everything else points to the account, never
// to the handle, so a handle can change without breaking anything.
// ---------------------------------------------------------------------------

export const hostProfiles = pgTable("host_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id),
  /** The short address: /@<handle>. Small letters, numbers and underscores. */
  handle: text("handle").notNull().unique(),
  /** The handle without underscores. Unique, so look-alikes cannot sit side by side. */
  handleKey: text("handle_key").notNull().unique(),
  displayName: text("display_name").notNull(),
  about: text("about").notNull().default(""),
  /** Price per 15 minutes, in the cents of `priceCurrency`. Zero means free calls. */
  pricePer15Cents: integer("price_per_15_cents").notNull(),
  /**
   * The money her price is in, as Stripe's three small letters: US dollars, or the money of her own country
   * (plans/182-a-hosts-own-currency.md, rule 1). All she sells is in it. Her top price below is in it too.
   */
  priceCurrency: text("price_currency").notNull().default("usd"),
  /**
   * The highest price this one host may set, in the cents of `priceCurrency` per 15 minutes, when the founder gave her a higher
   * one than everyone's $1,000 (plans/48). Empty for every other host. Only the founder writes it (setTopPrice
   * in profiles/profiles.ts); nothing a host sends can. Always more than $1,000 and at most $2,500.
   */
  topPricePer15Cents: integer("top_price_per_15_cents"),
  /** The host's own switch. Hidden profiles cannot be found; booked calls still happen. */
  hidden: boolean("hidden").notNull().default(false),
  /**
   * Her own choice "Unlisted" (plans/188-unlisted-page.md): her page opens for anyone who has its address, exactly
   * as a public one, but she is in no search, no suggestion and no list for search engines. It only says something
   * while `hidden` is false; the two are written together, by `setPageVisibility` alone.
   */
  unlisted: boolean("unlisted").notNull().default(false),
  /** The founder's decision: pending, approved, declined or suspended. The host cannot change it. */
  status: text("status").notNull().default("pending"),
  decidedBy: text("decided_by").references(() => user.id),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  /**
   * Why the page was declined or suspended: the rule and the facts, as the host was told by email and is shown on
   * her Hosting page (plans/46, decision 11). Empty while the page is waiting or approved.
   */
  decidedReason: text("decided_reason"),
  /**
   * Since when this host is not taking calls, because she was not there for booked calls
   * (plans/99-host-misses-calls.md). Empty for everyone else. Only her hosting of calls is paused: nobody
   * can book her or ask her, her members cannot use their time, and everything else about her account
   * is as before. Written only by missed-calls/missed-calls.ts.
   */
  callsPausedAt: timestamp("calls_paused_at", { withTimezone: true }),
  /** Who can lift that pause: "host" (she herself, after two missed calls in a row) or "admin" (she missed her next booked call after lifting it). Empty while she is not paused. */
  callsPauseLift: text("calls_pause_lift"),
  /** How many booked calls in a row she was not there for, among the calls that were judged. Back to zero when she is in the room, and at every pause. */
  missedInARow: integer("missed_in_a_row").notNull().default(0),
  /** True from the moment she lifted a pause herself until her next booked call is judged: that call decides (came: all is reset; missed: paused, and only an admin lifts it). */
  callsOnTrial: boolean("calls_on_trial").notNull().default(false),
  /** Calls that were to start before this moment are not counted: the moment her last pause was lifted. Empty for a host who was never paused this way. */
  callsCountFrom: timestamp("calls_count_from", { withTimezone: true }),
  /**
   * Why she is not taking calls: empty for missed calls (plans/99), "away" for a host who gave no sign of life for
   * 14 days while three people's requests ran out (plans/155-away-pause-invitation-and-note.md). A pause for being
   * away is always hers to lift, leaves her booked calls booked, and leaves the count of missed calls alone.
   */
  callsPauseReason: text("calls_pause_reason"),
  /**
   * From when her being away is counted (plans/155), where that is later than her last sign of life
   * (`user.hostLastActiveAt`): the moment a pause of hers was last lifted, by her or by an admin. While she is
   * paused for being away it holds the moment her absence was counted from, so her box can say how many requests
   * ran out since. Empty for a host who was never paused.
   */
  callsAwayFrom: timestamp("calls_away_from", { withTimezone: true }),
  /**
   * Whether the host offers calls as a business or as a private person: her own statement, which Connect does not
   * check (plans/46, decision 10). "business" or "private". Empty for a host who has not said yet: the app never
   * makes it up, and her page shows neither until she answers.
   */
  sellerKind: text("seller_kind"),
  /**
   * Where the host is based: one of the countries in profiles/countries.ts, as two capital letters.
   * (The database only makes sure it is never missing; that it is a country of the list is checked
   * where a host applies and where she changes it.) Said when they apply. A host changes it herself only while nothing has happened with money
   * (profiles/country-change.ts, plan 83): their payout account at Stripe is
   * opened for this country, and Stripe fixes an account's country for good. Every host from
   * before hosts abroad existed is in the United States.
   */
  country: text("country").notNull().default("US"),
  /**
   * The languages the host can hold a call in: codes from profiles/languages.ts, in that list's order
   * (plans/34-host-languages.md). The database only makes sure the list is there, empty when nothing
   * was given; that there are one to five, all from the list, is checked where a host applies or
   * saves their profile, the two places that write it. Empty for a host from before languages
   * existed, until they next save their profile.
   */
  languages: text("languages").array().notNull().default(sql`'{}'::text[]`),
  /**
   * Her introduction video (plans/136-host-intro-video.md): the number of one YouTube video, shown at the top of
   * her page. Empty: she has none. Written only by intro/intro.ts, after YouTube itself said the video belongs to
   * the channel named beside it.
   */
  introVideoKey: text("intro_video_key"),
  /**
   * The lasting number of the YouTube channel that video belongs to: her connected channel at the moment she saved
   * it. The video is shown only while her confirmed YouTube account still carries this very number, so a channel
   * she disconnected, or replaced by another, takes the video off her page in the same step.
   */
  introVideoChannel: text("intro_video_channel"),
  introVideoSetAt: timestamp("intro_video_set_at", { withTimezone: true }),
  /**
   * Since when she cannot write text posts, because two of her posts were taken down (plans/144-text-posts-by-hosts.md,
   * M7). Empty while she may post. Nothing else of hers changes with it. Writing a post asks it; the step that sets
   * it and the founder's "Let her post again" come with part 2 of that plan.
   */
  textPostsStoppedAt: timestamp("text_posts_stopped_at", { withTimezone: true }),
  /** When the host said where they are based. (The name is from the time when that could only be the United States.) */
  /**
   * A new ID check is asked of this host (plans/179, part 2, decision 8): a report "Someone else took my call"
   * about her is open, and Stripe no longer has the picture of her face from her ID check, so no face check can be
   * made. While set she can start an ID check again, with three tries counted from this moment, and cannot enter
   * her calls. Emptied when a new check passes, and when no such report is open any more.
   */
  newIdAskedAt: timestamp("new_id_asked_at", { withTimezone: true }),
  /**
   * Her new ID check passed with ANOTHER ID than her first (a renewed passport, or a first check from before IDs
   * were marked): the app cannot tell her from somebody else with their own ID (plans/86, decision 16), so staff
   * compare by eye. Until they press "I compared: it is her", no face check is made with the new picture and she
   * cannot enter her calls.
   */
  newIdByEyeAt: timestamp("new_id_by_eye_at", { withTimezone: true }),
  /**
   * On hold (plans/179, part 3, decision 13): a second customer reported "Someone else took my call" within the
   * window. While set she takes nothing NEW (no request, no booking, no "Call now", no new member, "Available
   * now" off), and nothing she has is touched: her booked calls, her members and their months stay. Emptied when
   * she passes a face check (from her own pages, or at the door of a call), when a new ID check stands for it, or
   * when staff compared by eye. Not in effect while staff's switch has the face check off (safety/hold.ts).
   */
  onHoldAt: timestamp("on_hold_at", { withTimezone: true }),
  /** When her last hold was lifted: reports from before it no longer count toward a second one (decision 15). */
  holdLiftedAt: timestamp("hold_lifted_at", { withTimezone: true }),
  usConfirmedAt: timestamp("us_confirmed_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
},
  // The same two numbers as MAX_PRICE_PER_15_CENTS and HIGHEST_TOP_PRICE_PER_15_CENTS in payments/pricing.ts (a test holds them together).
  // (Up to the highest any money allows, 40,000.00 Czech koruna: plans/189. Which amount a host's own money allows is
  // the app's rule, `priceLimitsOf`; this only keeps out a number no money could mean.)
  (t) => [check("host_profiles_top_price_range", sql`${t.topPricePer15Cents} is null or (${t.topPricePer15Cents} > 100000 and ${t.topPricePer15Cents} <= 4000000)`)],
);

/**
 * A host's social media account, proven by signing in at the network (plans/106-sign-in-only.md). Until then one
 * could also be proven with a code in the account's bio: a line from those days may still be here, confirmed.
 */
export const socialAccounts = pgTable(
  "social_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    /** instagram, tiktok or youtube. */
    network: text("network").notNull(),
    /** The account's name as the network gave it at her sign-in. */
    nameTyped: text("name_typed").notNull(),
    /** The cleaned-up name: no @, small letters. This is what is compared and shown. */
    nameKey: text("name_key").notNull(),
    /** The link to that account, built by us from the cleaned-up name. */
    url: text("url").notNull(),
    /** Left from the days of a code in the account's bio (plans/106-sign-in-only.md). Nothing reads it; a new line carries an empty text. */
    code: text("code").notNull(),
    codeExpiresAt: timestamp("code_expires_at", { withTimezone: true }).notNull(),
    /** Left from the same days: when the host said the code was in the bio. Nothing reads it; a new line leaves it empty. */
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    confirmedBy: text("confirmed_by").references(() => user.id),
    /**
     * The network's own number for the account, kept as text. Only set when the account was proven
     * by signing in at the network; empty for an account proven with a code. For TikTok it is the
     * number TikTok gives the account for our app, so it only means something with that app's keys.
     */
    providerAccountId: text("provider_account_id"),
    /**
     * The host picked this account as her heading (plans/62-stand-in-hosts.md, "Heading choice"). At most one of her
     * accounts carries the mark, and only one that was confirmed automatically. With no mark, her heading is the
     * first account that was confirmed automatically (`FIRST_PROVEN` in profiles.ts).
     */
    isHeading: boolean("is_heading").notNull().default(false),
    /**
     * Only for a YouTube channel (plans/136-host-intro-video.md, rule 12): whether its public list held at least
     * one video at the last look. A host's YouTube name is shown to other people only while this is not "no":
     * a channel opened for one unlisted intro video would lead to an empty page. Empty for a channel that has
     * not been looked at yet and was connected before this rule (its name stays), "no" from the moment a channel
     * is newly connected until a look finds a video. It never decides whether her page can be live.
     */
    hasPublicVideo: boolean("has_public_video"),
    /** When the next look at the channel's public list is due. Empty: now. */
    publicVideoLookAt: timestamp("public_video_look_at", { withTimezone: true }),
    /**
     * The person's own yes to "Show my newest videos to hosts I book" (plans/166-a-customers-videos-for-his-host.md,
     * rules 1 to 2a): the channel's lasting number the yes was given for. It counts only while it is the very
     * number in `providerAccountId`, so a channel linked in place of that one never inherits it. Empty: off.
     */
    hostVideosFor: text("host_videos_for"),
    /** When that yes was given. Empty while it is off. */
    hostVideosAt: timestamp("host_videos_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("social_accounts_user_network_uq").on(t.userId, t.network),
    // The database itself guarantees one confirmed owner per name per network.
    uniqueIndex("social_accounts_confirmed_uq").on(t.network, t.nameKey).where(sql`${t.confirmedAt} is not null`),
    // And one confirmed owner per account number, so a renamed account cannot be proven for a second host.
    uniqueIndex("social_accounts_provider_uq")
      .on(t.network, t.providerAccountId)
      .where(sql`${t.confirmedAt} is not null and ${t.providerAccountId} is not null`),
  ],
);

// ---------------------------------------------------------------------------
// Safety: blocks, reports, identity checks, the stop switches.
// ---------------------------------------------------------------------------

/** One person has cut off another. Checked wherever contact could start or continue. */
export const blocks = pgTable(
  "blocks",
  {
    blockerId: text("blocker_id")
      .notNull()
      .references(() => user.id),
    blockedId: text("blocked_id")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("blocks_pair_uq").on(t.blockerId, t.blockedId), index("blocks_blocked_idx").on(t.blockedId)],
);

/** A report about a person, made from a profile, a request or a call. */
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** A short number the reporter can quote, for example "R-1042". */
    reference: bigserial("reference", { mode: "number" }).notNull().unique(),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id),
    reportedId: text("reported_id")
      .notNull()
      .references(() => user.id),
    /** profile, booking or call. */
    context: text("context").notNull(),
    contextId: text("context_id").notNull(),
    reason: text("reason").notNull(),
    text: text("text").notNull(),
    urgent: boolean("urgent").notNull().default(false),
    /** The profile and request as they were at that moment, as text, so they can be read later even if changed. */
    snapshot: text("snapshot").notNull().default("{}"),
    /** open or closed. */
    status: text("status").notNull().default("open"),
    adminNote: text("admin_note"),
    closedBy: text("closed_by").references(() => user.id),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    /**
     * "There is a case, keep this" (plans/81-do-not-delete-yet.md, rule 2): since when staff keep this report's
     * picture for a case, and who switched it on. Both empty: there is no case. While set, the picture and the
     * emails about the report are not removed (src/lib/still-needed.ts). The reason is in the record of staff actions.
     */
    keptSince: timestamp("kept_since", { withTimezone: true }),
    keptBy: text("kept_by").references(() => user.id),
    /**
     * Only for "Someone else took my call" (plans/179-someone-else-took-my-call-without-staff.md, part 1): when the
     * app decided the money of the reported call, and how: not_charged, charged, nothing_left, with_bank (his bank
     * has disputed the charge and decides it) or by_hand (the app could not finish it: staff do, and then write
     * what stands). Both empty until then: the call's record is not final yet, or a money
     * step is still under way. Its own mark, because such a report can close before its call's record is final.
     */
    moneyDecidedAt: timestamp("money_decided_at", { withTimezone: true }),
    moneyOutcome: text("money_outcome"),
    /**
     * Only for "Someone else took my call" (plans/179, part 2): the host's own check that closed this report by
     * itself: "face" (a face check at the door of a call) or "id" (a new ID check with the same ID). Empty for
     * every other way a report closes. Such a report still counts toward the second report (decision 9): a pass
     * says nothing about the earlier call.
     */
    passedCheck: text("passed_check"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("reports_status_idx").on(t.status, t.urgent),
    index("reports_reported_idx").on(t.reportedId),
    check("reports_kept_shape", sql`(${t.keptSince} is null) = (${t.keptBy} is null)`),
    check("reports_money_shape", sql`(${t.moneyDecidedAt} is null) = (${t.moneyOutcome} is null)`),
    check("reports_money_outcome", sql`${t.moneyOutcome} in ('not_charged', 'charged', 'nothing_left', 'with_bank', 'by_hand')`),
    check("reports_passed_check", sql`${t.passedCheck} in ('face', 'id')`),
  ],
);

/**
 * An identity check at Stripe: a photo of an ID and a matching selfie. We keep
 * the outcome, "18 or older", and the name on the ID (for the founder only).
 * Never the date of birth, the ID number or any picture. Since plans/86 also a
 * scrambled mark made from the ID's number, kind and country (src/lib/safety/id-mark.ts),
 * which cannot be turned back into the number.
 */
export const identityChecks = pgTable(
  "identity_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    stripeSessionId: text("stripe_session_id").notNull().unique(),
    /**
     * started, processing, verified, failed, canceled or set_aside (staff found that someone else did a passed check:
     * plans/62-stand-in-hosts.md, decision 22). And two final answers of plans/86-one-id-one-account.md for a check
     * that Stripe passed for an adult: same_id (the ID is linked to another account; it counts as a try, and can pass
     * later when the ID is free) and unreadable (the ID's number could not be read; it does not count as a try).
     */
    status: text("status").notNull().default("started"),
    adult: boolean("adult"),
    verifiedName: text("verified_name"),
    /**
     * The mark of the ID this check showed (plans/86, decision 4): on a passed check and on one refused as "same_id".
     * Empty for a check from before, for one finished under an older notice, and once its account is deleted.
     */
    idMark: text("id_mark"),
    /** The version of the Identity Check Notice the person agreed to before this check was started (plans/46, decision 9). Empty for a check from before. */
    noticeVersion: text("notice_version"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
  },
  (t) => [index("identity_checks_user_idx").on(t.userId)],
);

/**
 * "This ID belongs to this account" (plans/86-one-id-one-account.md, decision 4): one line for each mark, which the
 * database keeps unique, so a second account can never hold the same ID. Written in the same database step as the
 * "passed" result. It outlives the check's own line: when an account is deleted while something is held against it
 * (decision 11), the line stays, alone, with `keptReason` and (for a paused account) `keptUntil`.
 */
export const idClaims = pgTable(
  "id_claims",
  {
    mark: text("mark").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Set when the account was deleted by its owner and the claim was kept: "paused", "owes" (a call that is paid for afterwards is not settled or still owed) or "report". Empty while the account exists. */
    keptReason: text("kept_reason"),
    keptAt: timestamp("kept_at", { withTimezone: true }),
    /** For "paused": 5 years after the deletion (the founder's decision of 5 December 2026). */
    keptUntil: timestamp("kept_until", { withTimezone: true }),
  },
  (t) => [
    index("id_claims_user_idx").on(t.userId),
    check("id_claims_kept_reason", sql`${t.keptReason} is null or ${t.keptReason} in ('paused', 'owes', 'report')`),
    check("id_claims_kept_shape", sql`(${t.keptReason} is null) = (${t.keptAt} is null) and (${t.keptUntil} is not null) = (${t.keptReason} is not distinct from 'paused')`),
  ],
);

/**
 * Who accepted which legal document, in which version, and when (plans/46-agreements-live.md, decision 5).
 * One line for each person, document and version, written once and not changed afterwards: pressing a button
 * twice, or accepting a new version of one document, never touches the lines that are there. The texts of the
 * versions are in src/legal. A person's own line keeps a short stamp of the three general documents
 * (`user.termsVersion`) for the gate; this table is the proof.
 */
export const agreementAcceptances = pgTable(
  "agreement_acceptances",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    /** A name from src/legal/versions.ts, for example "terms-of-service". */
    document: text("document").notNull(),
    version: text("version").notNull(),
    /** sign_up, new_version, host_application, host_new_version, identity_check or face_check. */
    occasion: text("occasion").notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("agreement_acceptances_one_uq").on(t.userId, t.document, t.version),
    check("agreement_acceptances_occasion", sql`${t.occasion} in ('sign_up', 'new_version', 'host_application', 'host_new_version', 'identity_check', 'face_check')`),
  ],
);

/** The founder's emergency switches. One row. */
export const siteSwitches = pgTable("site_switches", {
  id: integer("id").primaryKey(),
  requestsOff: boolean("requests_off").notNull().default(false),
  joiningOff: boolean("joining_off").notNull().default(false),
  /**
   * Memberships: "off", "named" (on for the hosts in membershipsHosts only) or "everyone".
   * Three words and not a yes/no with a list, so that an empty list can never mean "everyone".
   * On for everyone unless the founder says otherwise (the founder's decision, 18 November 2026).
   */
  memberships: text("memberships").notNull().default("everyone"),
  /** The account IDs of the hosts the founder named, separated by commas. Only read when memberships is "named". */
  membershipsHosts: text("memberships_hosts").notNull().default(""),
  /**
   * Projects (a host's diary and the contributions to it): "off", "named" or "everyone", read as the
   * memberships switch is. Off unless the founder says otherwise (plans/69, decision 6).
   */
  projects: text("projects").notNull().default("off"),
  /** The account IDs of the hosts the founder named for projects, separated by commas. Only read when projects is "named". */
  projectsHosts: text("projects_hosts").notNull().default(""),
  /** Tips after a call (plans/44): on for every host unless the founder switches them off. */
  tipsOff: boolean("tips_off").notNull().default(false),
  /** "Tell me when a time opens" (plans/149): on unless the founder switches it off. Off hides the link and stops the round. */
  timeWaitsOff: boolean("time_waits_off").notNull().default(false),
  /**
   * The languages the founder has opened, as our codes with commas between them ("de,ja"). A language that is not
   * here shows English to everybody but a founder's account that chose it. English is always open and never listed.
   * Born empty: nothing changes for anybody until the founder ticks a language (plans/171).
   */
  openLanguages: text("open_languages").notNull().default(""),
  /**
   * The moment the tool against known pictures of child abuse first answered correctly. From then on it
   * counts as switched on, whether or not its settings are still there (plans/24, child-safety.ts).
   */
  childCheckOnAt: timestamp("child_check_on_at", { withTimezone: true }),
  /**
   * The phone apps (plans/45-phone-apps/01-the-door.md). Each is read by the server for every request
   * of an app, so a thing that is off is refused there and not only hidden; the website does not read them.
   *
   * Memberships in the apps: "on"; "use_only" (members may spend time already paid for, and nothing in the
   * app can take a monthly payment); or "off" (only seeing and cancelling one's own). The website's own
   * memberships switch still rules first.
   *
   * Born "off" (plans/45-phone-apps/13-memberships.md, decision 7): nobody joins in an app before the
   * button "Cancel within 14 days" is in the apps too (part 13c). Only the founder moves it from there.
   */
  appMemberships: text("app_memberships").notNull().default("off"),
  /** Tips in the apps. Off until the stores' rules about a tip after a call are clear. The website's own tip switch must allow them too. */
  appTips: boolean("app_tips").notNull().default(false),
  /** "Available now" in the apps: the host's switch and the customer's button together. */
  appAvailableNow: boolean("app_available_now").notNull().default(true),
  /** The oldest version of the app still allowed to run, such as "1.2.0". Empty: every version is allowed. */
  appOldestVersion: text("app_oldest_version").notNull().default(""),
  /**
   * Messages between a host and a customer in the apps (plans/45-phone-apps/17b-messages-between-two-people.md,
   * decision 3). Born on. Off: the apps have no Messages, every address for conversations is refused
   * to them, and no phone is told about a new message. The report form still works, and the website
   * is untouched.
   */
  appConversations: boolean("app_conversations").notNull().default(true),
  /**
   * Messages between hosts and customers (plans/49-messaging.md, decision 31): the founder's
   * emergency stop. While this is true nobody can send; everyone can still read their
   * conversations and report from them. Messages are on from day one (the founder's decision):
   * part 1 of the plan was merged with this at true, and part 2 turned it to false once, in its
   * own migration. From then on only the founder moves it.
   */
  conversationsOff: boolean("conversations_off").notNull().default(false),
  /**
   * "Delete my account", on the website and in the apps (plans/45-phone-apps/19). Born off: nobody sees the
   * button, and the server refuses the press, until settling money (19b) and the wiping (19c) are built too.
   * Only the founder turns it on.
   */
  accountDeletion: boolean("account_deletion").notNull().default(false),
  /**
   * The face check before a call (plans/62-stand-in-hosts.md, part 4): staff's emergency stop. The check is ON
   * from the day it is merged (the founder's decision), so this is false unless staff set it. While it is true
   * no host is asked for a face check, and nobody is kept out of a call because of one.
   */
  faceCheckOff: boolean("face_check_off").notNull().default(false),
  /**
   * Hosts in the six countries of plans/78 (Australia, Gibraltar, Hong Kong, Japan, New Zealand, Singapore), whose
   * customers' cards are charged in the host's own name. People can apply from them from the day part 6 is merged
   * (the founder's decision of 4 December 2026), so this is false unless the founder set it. While it is true
   * nobody can apply from these countries or change to one; a host who is there already goes on as before.
   */
  sixCountriesOff: boolean("six_countries_off").notNull().default(false),
  /**
   * A price in the host's own money (plans/182-a-hosts-own-currency.md): "off" or "everyone". Born "everyone" (the
   * founder, 28 December 2026: "it shouldn't be off, it should be on by default"; until then it was born "off"):
   * someone who applies from a country with a money of its own gets that money, by itself (nobody chooses). Closing
   * it makes every new host's price a US-dollar one, and takes no host's money away: a price already in her own
   * money stays. ("named", with the list below, is from before that day and is read as "off".)
   */
  ownCurrency: text("own_currency").notNull().default("everyone"),
  /** Not read any more (28 December 2026): the hosts the founder could name for it until then. The column stays. */
  ownCurrencyHosts: text("own_currency_hosts").notNull().default(""),
  /**
   * A tip in US dollars at the exact payment processing fee of the card that pays it (plans/182, decision 12).
   * Born off: a US-dollar tip keeps one rate for every card until the founder opens this, with the agreements that
   * say so. A tip in a host's own money always goes by the card.
   */
  tipCardFee: boolean("tip_card_fee").notNull().default(false),
  /**
   * No longer read (the founder's decision of 6 December 2026): a call now of a host who charges is always paid for
   * after the call (plans/85-call-now-pay-after.md), with no switch. The column stays so that no database step is
   * needed for taking a tick box away.
   */
  callNowPayAfter: boolean("call_now_pay_after").notNull().default(false),
  /**
   * Counting visits to host pages (plans/72-page-visits.md, choice A). Born off: empty means off, and nothing is
   * counted, no signal is sent and no host sees the line. A moment means on since then. It is written only when
   * the switch goes from off to on (`setPageVisits` in safety/switches.ts): the first days' numbers start there.
   */
  pageVisitsOnAt: timestamp("page_visits_on_at", { withTimezone: true }),
  /**
   * The hidden member that is told each person's connection grade by the video service itself
   * (plans/77-bad-connection-refund.md). "off": it joins no call and the app is as it was without it.
   * "record": it joins calls and the grades are saved; nothing is decided by them. "on": a clear case of a
   * bad connection on the host's side also refunds itself. Born "on" (the founder's decision of 3 December 2026); only the founder moves it. Read and
   * set in src/lib/quality-member/switch.ts, and nowhere else.
   */
  qualityMember: text("quality_member").notNull().default("on"),
  /**
   * The networks whose videos are shown as posts (plans/103-new-videos-as-posts.md), separated by commas:
   * "youtube", later "instagram" and "tiktok". Born with "youtube" (the founder's decision of 9 December 2026):
   * a host's new YouTube videos are posts unless the founder unticks the network. Empty: nothing is read and
   * no post is shown.
   */
  postsNetworks: text("posts_networks").notNull().default("youtube"),
  /**
   * Hosts write short text posts (plans/144-text-posts-by-hosts.md, M15). Born off: nobody can write one and none is
   * shown anywhere until the founder turns it on. Switched off again, nothing is deleted. Every place that takes or
   * shows a text post asks this each time.
   */
  textPosts: boolean("text_posts").notNull().default(false),
  /**
   * Counting post results (plans/161-post-results.md, choice A). Born ON (the founder's decision of 22 December
   * 2026). Switched off: no view, press or request is counted, and no host is shown a number under a post.
   * Nothing is deleted. The chart of requests on her page needs no switch: it counts nothing new.
   */
  postResults: boolean("post_results").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Visits to a host's page (plans/72-page-visits.md).
// ---------------------------------------------------------------------------

/**
 * How many visits a host's page had on one day: host, day, number. One row per host and day, and the only
 * thing that is kept about a visit. It never says who looked. Only the host herself is shown her numbers.
 */
export const pageVisitDays = pgTable(
  "page_visit_days",
  {
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The calendar day in UTC, as "2026-12-01". */
    day: text("day").notNull(),
    visits: integer("visits").notNull(),
  },
  (t) => [primaryKey({ columns: [t.hostId, t.day] }), check("page_visit_days_day", sql`${t.day} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`)],
);

/**
 * The scrambled marks that spot a repeat: one browser opening one host's page counts once a day. A mark is made
 * from the day, the host, the internet address and the browser's name with the server's secret (`visitMark` in
 * visits/rules.ts), and nothing can be read back out of it. The row is a mark and its day, nothing else, not even
 * the host. The hourly clean-up deletes every mark from a day before today (`deleteOldVisitMarks` in retention.ts).
 */
export const pageVisitMarks = pgTable(
  "page_visit_marks",
  {
    mark: text("mark").primaryKey(),
    /** The calendar day in UTC, as "2026-12-01". */
    day: text("day").notNull(),
  },
  (t) => [index("page_visit_marks_day_idx").on(t.day)],
);

// ---------------------------------------------------------------------------
// Calendar and booking.
// ---------------------------------------------------------------------------

/** A host's calendar choices. */
export const hostCalendars = pgTable("host_calendars", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id),
  /** The time zone the weekly hours are written in, for example "America/New_York". */
  timeZone: text("time_zone").notNull(),
  /** Call lengths offered, in minutes, as a list like "15,30". */
  lengths: text("lengths").notNull().default("30"),
  /**
   * No longer read (plans/101-booking-on-short-notice.md): her shortest notice in hours, as it was until 8 December
   * 2026. Kept in the database for the code of other branches that still reads it; `noticeMinutes` is the notice.
   */
  noticeHours: integer("notice_hours").notNull().default(24),
  /** Shortest notice, in minutes: how close to its start a time can still be asked for. One of NOTICE_CHOICES_MINUTES. */
  noticeMinutes: integer("notice_minutes").notNull().default(10),
  /** How far ahead the host can be booked, in weeks. */
  horizonWeeks: integer("horizon_weeks").notNull().default(4),
  /** Break kept free after each call, in minutes. */
  breakMinutes: integer("break_minutes").notNull().default(5),
  /** "Available now": until when the host takes instant calls, and when their page last said they were there. */
  availableUntil: timestamp("available_until", { withTimezone: true }),
  availableSeenAt: timestamp("available_seen_at", { withTimezone: true }),
  /**
   * The period of "available now" that is running: a name of its own, made each time the host switches on, and
   * the place that started it, one browser tab ("web:…") or one phone ("app:…") (plans/45-phone-apps/11-available-now.md,
   * decision 2). Only that place keeps the period alive, or ends it by closing. Both empty while off. A row that
   * was "on" before these columns existed has neither: it counts as a period of the website's, kept alive by a
   * page that names no place (one loaded before the change).
   */
  availablePeriod: uuid("available_period"),
  availablePlace: text("available_place"),
  /**
   * When this "available now" is to be told to the followers who asked (plans/31): a minute after a host who
   * was off switches on. Empty while off, and once it has been told. Its value also names the announcement.
   */
  announceAt: timestamp("announce_at", { withTimezone: true }),
  /**
   * The call now she accepted last, while it has not yet made her available again (plans/151, part 6): accepting
   * switches her off, and when this call is over a place of hers that is open makes her available again. Emptied
   * by that, and by every switch of her own. (A call's id; no link to its row, which a check script may delete.)
   */
  againAfterCall: uuid("again_after_call"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  // The few calendars with an announcement waiting: what the helper asks for every few seconds.
  index("host_calendars_announce_idx").on(t.announceAt).where(sql`${t.announceAt} is not null`),
]);

/** A stretch of a weekday the host is free, in the calendar's time zone. */
export const weeklyHours = pgTable(
  "weekly_hours",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    /** 1 = Monday ... 7 = Sunday. */
    weekday: integer("weekday").notNull(),
    /** Minutes from midnight. The end may be 1440 (midnight at the end of the day). */
    startMinute: integer("start_minute").notNull(),
    endMinute: integer("end_minute").notNull(),
    /** Only the host's members can book in this stretch. It counts toward her hours like any other. */
    membersOnly: boolean("members_only").notNull().default(false),
  },
  (t) => [index("weekly_hours_host_idx").on(t.hostId)],
);

/** One block of hours on a date that has its own hours: minutes from midnight, the end at most 1440. */
export type DayBlock = { startMinute: number; endMinute: number; membersOnly: boolean };

/**
 * A date with its own hours (plans/94-available-hours-calendar.md): on this date the list stands in
 * place of the host's weekly hours, for the whole day. No row means the date follows her usual
 * week. A row with an empty list means she is closed on this date. `day` is a calendar date in her
 * calendar's time zone, as her weekly hours are clock times in it. Written only by saveHours
 * (booking/calendar.ts); read through dayBlocks (booking/slots.ts), which checks the list's shape.
 * A row is never deleted because its date has passed: for hours that never stop, an old date is
 * where the times laid out today began (slots.ts, hoursAsStretches).
 */
export const dayHours = pgTable(
  "day_hours",
  {
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    day: date("day").notNull(),
    hours: jsonb("hours").$type<DayBlock[]>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.hostId, t.day] })],
);

/**
 * A request for a call, and what became of it. Stages:
 *   card       the customer is entering a card (paid requests only)
 *   paying     made by a member as the first booking of a month: the month's money is being
 *              taken. Nothing is reserved for either person yet. Never touched by the card step.
 *   waiting    sent; the host has not answered
 *   accepted   it became a call (callId)
 *   declined | passed_over | ran_out | taken_back   it ended without a call
 *   cancelled  it was accepted and the call was later cancelled
 * The price, cancelling rule and break are fixed when the request is made.
 */
export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    lengthMinutes: integer("length_minutes").notNull(),
    breakMinutes: integer("break_minutes").notNull(),
    pricePer15Cents: integer("price_per_15_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    /** The money of this price, as Stripe's three small letters (plans/182, rule 3): fixed when it was written down. Old rows are US dollars. */
    currency: text("currency").notNull().default("usd"),
    freeCancelMinutes: integer("free_cancel_minutes").notNull(),
    /** What the customer wants to talk about. The host sees it; the founder only in a report one of the two made about the other (it is copied there). */
    note: text("note").notNull().default(""),
    /**
     * The host's own words with her "no" to this request (plans/155-away-pause-invitation-and-note.md, rule 23):
     * optional, up to 300 characters. Kept apart from Creator Blvd's message and drawn under it as hers; never in an
     * email or a phone's alert. Null when she wrote none.
     */
    hostNote: text("host_note"),
    stage: text("stage").notNull(),
    /** "customer" for a booked request; "now" for an instant call while the host is available; "admin" for a call made by a check script (once also by a test page, now removed). */
    source: text("source").notNull().default("customer"),
    /** One key per press of the button, so a double click makes one request. */
    requestKey: text("request_key").notNull().unique(),
    /** When it was sent to the host. */
    requestedAt: timestamp("requested_at", { withTimezone: true }),
    /** The host must answer before this. */
    respondBy: timestamp("respond_by", { withTimezone: true }),
    /** Paid bookings: the money must be held before this, or the booking is cancelled for free. */
    payBy: timestamp("pay_by", { withTimezone: true }),
    /** What the customer agreed to about their card, and when. */
    cardConsentVersion: text("card_consent_version"),
    cardConsentAt: timestamp("card_consent_at", { withTimezone: true }),
    stripeSetupIntentId: text("stripe_setup_intent_id"),
    /** The saved card. Removed from Stripe, and cleared here, when it is no longer needed. */
    stripePaymentMethodId: text("stripe_payment_method_id"),
    /** For a booking made as a member (source "member"): the membership month its time comes from. */
    monthId: uuid("month_id").references((): AnyPgColumn => membershipMonths.id),
    /**
     * A request for a call paid partly with member time (plans/169-member-time-and-card-for-one-call.md): the month
     * whose time goes into it, and the member's part as the customer's page showed it. The request is an ordinary
     * one in every other way: `totalCents` is the card's part, for the minutes the member's part does not cover.
     * Nothing is set aside in the month before the host's yes. All three null for every other booking.
     */
    partMonthId: uuid("part_month_id").references((): AnyPgColumn => membershipMonths.id),
    memberMinutes: integer("member_minutes"),
    memberCents: integer("member_cents"),
    /**
     * For a request for a time the host kept for this customer (plans/56): that kept time. Such a
     * request becomes a call in the step that sends it, so it never waits for an answer.
     */
    keptTimeId: uuid("kept_time_id").references((): AnyPgColumn => keptTimes.id),
    /**
     * For a call asked for "now": the period of the host's "available now" it was asked in (host_calendars.available_period).
     * The request belongs to that period at every step: it is not sent on, or accepted, into a newer one. Empty for
     * every other request, and for one asked before periods had names.
     */
    nowPeriod: uuid("now_period"),
    /**
     * A request for a call now that has no length and is paid for after the call (plans/85-call-now-pay-after.md).
     * Fixed when the request is made: a request made before the founder's switch was turned keeps the earlier rules.
     * Its `lengthMinutes` and `totalCents` only stand for the first stretch of the call; nobody is shown them as a price.
     */
    payAfter: boolean("pay_after").notNull().default(false),
    /**
     * For a "paid for afterwards" request, what Stripe says of the saved card: its kind ("credit", "debit", "prepaid"
     * or "unknown") and Stripe's mark of the card number, which is the same on every account (plan 85, decisions 9
     * and 10). Never the number. Empty for every other request.
     */
    cardFunding: text("card_funding"),
    cardFingerprint: text("card_fingerprint"),
    callId: uuid("call_id")
      .unique()
      .references(() => calls.id),
    /** When the "you have new requests" email covering this request was written. */
    hostNotifiedAt: timestamp("host_notified_at", { withTimezone: true }),
    /** The one automatic try to hold the money on the saved card. */
    holdTriedAt: timestamp("hold_tried_at", { withTimezone: true }),
    holdFailedAt: timestamp("hold_failed_at", { withTimezone: true }),
    /**
     * How many times this booking's call was moved to another time (plans/131-propose-all-free-times.md, part 2).
     * What is written once per booking is written once per time the call stands at: the one try with the saved
     * card, the emails about a card, the reminders before the call. Their once-only keys carry this number.
     */
    moves: integer("moves").notNull().default(0),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    /** How it ended, for stages that end it: who or what, in a few words. */
    endedReason: text("ended_reason"),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("bookings_host_idx").on(t.hostId, t.stage),
    index("bookings_customer_idx").on(t.customerId, t.stage),
    index("bookings_stage_idx").on(t.stage),
    // The calls now a card paid for, on any account (src/lib/booking/known-card.ts; `cardOwes` in src/lib/payments/owing.ts).
    index("bookings_card_fingerprint_idx").on(t.cardFingerprint).where(sql`${t.cardFingerprint} is not null`),
  ],
);

/**
 * A time a host keeps for one person (plans/56-a-time-for-one-person.md): an exact start and a
 * length. While it is open (not ended, and its start still to come) nobody else can ask the host
 * for anything that touches it, and that one person can book it without waiting for an answer.
 * It ends when it is booked or when the host removes it; a start that has passed ends nothing
 * here, the row is simply no longer open. Start and length never change.
 */
export const keptTimes = pgTable(
  "kept_times",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    lengthMinutes: integer("length_minutes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    /** How it ended: "booked" or "removed". */
    endedHow: text("ended_how"),
    /**
     * Only for a time a host proposed in place of a waiting request (plans/69-home-page-in-order.md, decision 4): the
     * moment from which it is no longer open. A kept time with an expiry is a proposal; an ordinary one has none.
     * Nothing ends here when it passes: the row is simply no longer open, as one whose start has passed.
     */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    /**
     * Only for a time the person chose out of the times a host proposed (plans/131-propose-all-free-times.md): that
     * proposal. The row is made at the moment of choosing and is booked in the same step, or stands at its card
     * step; choosing another time removes it. When it is booked, the proposal has been answered.
     */
    proposalId: uuid("proposal_id").references((): AnyPgColumn => timeProposals.id, { onDelete: "set null" }),
  },
  (t) => [index("kept_times_host_idx").on(t.hostId), index("kept_times_customer_idx").on(t.customerId)],
);

/**
 * "Propose another time" with every time that works (plans/131-propose-all-free-times.md): one person offers
 * times, the other chooses one. A host's proposal always holds her open hours as her calendar has them when the
 * other person looks; the rows of `time_proposal_stretches` are the extra times she added. It is open while it has
 * not ended and its time to answer has not passed. Nothing is kept free for it: a time is taken only by choosing it.
 */
export const timeProposals = pgTable(
  "time_proposals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    /** Who offers the times: "host" or "customer". The other one chooses. */
    proposedBy: text("proposed_by").notNull(),
    /**
     * The waiting request this proposal answers (it ended in the step that made the proposal). When that request is
     * deleted with a closed account (profiles/wiping.ts), the proposal goes with it; a kept time it made forgets it.
     */
    bookingId: uuid("booking_id").references((): AnyPgColumn => bookings.id, { onDelete: "cascade" }),
    /** The booked call this proposal would move. Exactly one of the two is set. */
    callId: uuid("call_id").references((): AnyPgColumn => calls.id),
    /** How long the call is. It never changes with a proposal. */
    lengthMinutes: integer("length_minutes").notNull(),
    /** Until when the other person can choose. */
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    /**
     * How it ended: "chosen", "none" (none of the times work), "taken_back", "replaced" (the same person sent a newer
     * one, or the call moved by another proposal) or "ran_out". A proposal for a request whose time ran out has no end
     * written; one for a booked call gets "ran_out" when the one who sent it is told.
     */
    endedHow: text("ended_how"),
    /** For a booked call that was moved by this proposal: the start it had, and the start that was chosen. The record of the move. */
    movedFrom: timestamp("moved_from", { withTimezone: true }),
    movedTo: timestamp("moved_to", { withTimezone: true }),
    /**
     * An invitation (plans/155-away-pause-invitation-and-note.md, rule 13): times a host offers a person whose
     * request to her ended without a call, from her side. `bookingId` is then that ended request, which this
     * proposal did not end and does not change. One per person and request (rule 15).
     */
    invitation: boolean("invitation").notNull().default(false),
    /**
     * The host's own words with the times she proposes for a request, or with an invitation (plans/155, rule 23):
     * optional, up to 300 characters. Kept apart from Creator Blvd's message and drawn under it as hers; never in an
     * email or a phone's alert. Null when she wrote none, and always for a proposal about a booked call.
     */
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("time_proposals_host_idx").on(t.hostId), index("time_proposals_customer_idx").on(t.customerId), index("time_proposals_call_idx").on(t.callId)],
);

/** One stretch of time a proposal offers: a start may be chosen anywhere in it where the whole call fits. */
export const timeProposalStretches = pgTable(
  "time_proposal_stretches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    proposalId: uuid("proposal_id")
      .notNull()
      .references(() => timeProposals.id, { onDelete: "cascade" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("time_proposal_stretches_proposal_idx").on(t.proposalId)],
);

/**
 * Once-only keys of requests the phone app was told "no request was made" for
 * (plans/45-phone-apps/06-asking-for-a-call.md). A sending with such a key makes nothing, however
 * late it arrives: what the app was told stays true. A row is only ever added.
 */
export const spentRequestKeys = pgTable(
  "spent_request_keys",
  {
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    requestKey: text("request_key").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.customerId, t.requestKey] })],
);

/**
 * "This person is taken for this stretch of time." A customer has one for each
 * request they are waiting on or call they have; a host has one for each call
 * they accepted (the call plus the break after it).
 *
 * The database refuses two overlapping entries for the same person. That rule
 * is not visible here: it is an exclusion constraint added by hand in the
 * migration, because this library cannot describe one.
 */
export const busyEntries = pgTable(
  "busy_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("busy_entries_booking_user_uq").on(t.bookingId, t.userId)],
);

// ---------------------------------------------------------------------------
// Calls. Host and customer are roles on the call, not on the account.
// All times are stored in UTC.
// ---------------------------------------------------------------------------

export const calls = pgTable(
  "calls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    /** Start of the booked window. Only time from here counts. */
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    /** End of the booked window. Time after this does not count. */
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    /** The room's name at the video service. Unique per call, never reused. */
    roomName: text("room_name").notNull().unique(),
    /** Set once the room has been confirmed empty after closing time. */
    closedAt: timestamp("closed_at", { withTimezone: true }),
    /**
     * Set when one of the two ended the call for both with the call's red button: when, and who (their
     * account id). Every reader takes this as "the call is over from this moment".
     */
    safetyEndedAt: timestamp("safety_ended_at", { withTimezone: true }),
    safetyEndedBy: text("safety_ended_by"),
    /**
     * The role of the person who pressed "End call now" (plans/51-end-call-now.md): "host", "customer", or
     * "customer_untold" (the customer pressed, and the rule "you pay for your whole booked time" does not hold
     * for him: his booking was made under words that did not say it. Such a call is charged by the host's
     * time, as he was told).
     * Empty on a call that carries the mark above without it: that one was ended with the earlier button,
     * "End call and report", and keeps that button's rules (its money waits for the founder's review).
     */
    endedNowBy: text("ended_now_by"),
    /**
     * The customer pressed "End call now" before the booked start at a moment when cancelling was free for a reason
     * the clock does not know: the host was not taking calls (plans/155, rule 9a), her page was suspended, or the two
     * could no longer act. Written with the press, by the rule "Cancel" uses (`cancelOutcomeFor`), because the
     * confirmation promised what cancelling would cost at that moment; she may take calls again before the money is settled.
     */
    endedNowFree: boolean("ended_now_free"),
    /**
     * The mark of a customer's report after his own "End call now", as plan 51 wrote it until 28 November 2026:
     * when it was taken, and what it did to the charge: "minutes" (lowered to the time the call lasted, and
     * counted by the guard of that time), "minutes_uncounted" (lowered, not counted) or "whole" (not lowered).
     * Nothing writes it any more: a report is about safety, not about money (plans/57). It is still read, so
     * that a call that carries it keeps its amount and its sentences (payments/owed.ts, call-page/end-words.ts).
     */
    endReportAt: timestamp("end_report_at", { withTimezone: true }),
    endReportEffect: text("end_report_effect"),
    /** Price in cents per 15 minutes. Zero means a free call with no payment. */
    pricePer15Cents: integer("price_per_15_cents").notNull().default(0),
    /** The money of this price, as Stripe's three small letters (plans/182, rule 3): fixed when it was written down. Old rows are US dollars. */
    currency: text("currency").notNull().default("usd"),
    /** What time is paid for: "host" (the host's time in the room, booked calls) or "together" (time both were in, instant calls). Fixed at creation. */
    billing: text("billing").notNull().default("host"),
    /**
     * A call now that has no length and is paid for after the call (plans/85-call-now-pay-after.md). Fixed at
     * creation. Nothing is held on the customer's card before such a call: everything that asks "is the money held?"
     * before a call lets it be.
     */
    payAfter: boolean("pay_after").notNull().default(false),
    /**
     * For a "paid for afterwards" call: why it will get no more time although nothing booked is near. "bank_no": the
     * bank was asked during the call and did not say yes in time (plan 85, decisions 6 and 7). Empty while the call
     * can still be given its next stretch. (An end that is fixed by the next booked thing, or by the longest call, is
     * not written down: it is read from the calendars each time.)
     */
    payAfterStop: text("pay_after_stop"),
    /** The host's cancelling rule when the call was created: minutes before the start that cancelling is free. */
    freeCancelMinutes: integer("free_cancel_minutes").notNull().default(0),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    /** "host" or "customer". */
    cancelledBy: text("cancelled_by"),
    /** True when the customer cancelled after the free period, so the booked price is charged. */
    cancelledLate: boolean("cancelled_late").notNull().default(false),
    /**
     * When it was decided whether the customer follows the host after this call (plans/30), whatever
     * the decision. Empty until then. Decided once: a call is never looked at again.
     */
    followCheckedAt: timestamp("follow_checked_at", { withTimezone: true }),
    /**
     * When it was judged whether the host was there for this call (plans/99-host-misses-calls.md), whatever
     * the judgement. Empty until then. Judged once: a call is never looked at again.
     */
    missCheckedAt: timestamp("miss_checked_at", { withTimezone: true }),
    /**
     * The judgement: true when the other person was in the room and the host was there for zero seconds,
     * false when the host was in the room at all, empty when the call counts neither way (cancelled, both
     * missed, the record not complete, a call from "Available now") or was not judged yet.
     */
    hostMissed: boolean("host_missed"),
    /**
     * When the customer of this call blocked its host while it was under way (src/lib/safety/blocks.ts). From
     * that moment she cannot enter its room, so a call she then has no time in counts neither way
     * (plans/99-host-misses-calls.md, the section of 29 December 2026). Kept when he unblocks her: she may have
     * tried to come in meanwhile. Empty for every other call.
     */
    hostKeptOutAt: timestamp("host_kept_out_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("calls_host_idx").on(t.hostId),
    index("calls_customer_idx").on(t.customerId),
    // The few calls whose room is closed and that were not judged yet (plans/99): what the helper asks for each round.
    index("calls_miss_due_idx").on(t.startsAt).where(sql`${t.missCheckedAt} is null and ${t.closedAt} is not null`),
    // The few calls whose room is closed and whose follow has not been decided yet: what the helper asks for each round.
    index("calls_follow_due_idx").on(t.endsAt).where(sql`${t.followCheckedAt} is null and ${t.closedAt} is not null`),
    check("calls_ended_now_by", sql`${t.endedNowBy} is null or (${t.endedNowBy} in ('host', 'customer', 'customer_untold') and ${t.safetyEndedAt} is not null and ${t.safetyEndedBy} is not null)`),
    check(
      "calls_end_report",
      sql`(${t.endReportEffect} is null and ${t.endReportAt} is null)
        or (${t.endReportEffect} is not null and ${t.endReportEffect} in ('minutes', 'minutes_uncounted', 'whole') and ${t.endReportAt} is not null and ${t.endedNowBy} is not null and ${t.endedNowBy} = 'customer')`,
    ),
  ],
);

/**
 * One request for more time during a call: the customer asks, the host answers.
 * Where it stands:
 *   open      asked; for a paid call the host sees it once its money is held
 *   accepted  the host said yes and the call's end moved to newEndsAt
 *   declined | ran_out | failed   it ended without adding time
 * A request changes state only with its call locked, and a request that has
 * ended can never become accepted. A paid request has a payment of its own
 * (payments.extensionId), which only an accepted request can ever be charged on.
 */
export const callExtensions = pgTable(
  "call_extensions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    callId: uuid("call_id")
      .notNull()
      .references(() => calls.id),
    minutes: integer("minutes").notNull(),
    /**
     * "asked": more time the customer asked for and the host answered. "stretch": the next stretch of a call that is
     * paid for afterwards (plans/85-call-now-pay-after.md), which the app gives by itself when the bank has said yes
     * to the stretch before it. A stretch is written down as accepted, and is never shown as a request.
     * "member_part": the member's minutes of a call paid partly with member time (plans/169), the last minutes of
     * the booked call. Written down as accepted in the step of the host's yes, and never shown as a request either.
     */
    kind: text("kind").notNull().default("asked"),
    /** The call's end when the request was made. Accepting needs it to be unchanged. */
    oldEndsAt: timestamp("old_ends_at", { withTimezone: true }).notNull(),
    newEndsAt: timestamp("new_ends_at", { withTimezone: true }).notNull(),
    /** The price of the extra minutes, at the call's own price. Zero for a free call. */
    priceCents: integer("price_cents").notNull(),
    /** The money of this price, as Stripe's three small letters (plans/182, rule 3): fixed when it was written down. Old rows are US dollars. */
    currency: text("currency").notNull().default("usd"),
    /** open, accepted, declined, ran_out or failed. */
    status: text("status").notNull().default("open"),
    /** How the added time is paid: by "card", or from the member's "membership" time. Once set it never changes. */
    paidFrom: text("paid_from").notNull().default("card"),
    /** How it ended when it was not accepted, in a few words. */
    endedReason: text("ended_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (t) => [
    index("call_extensions_call_idx").on(t.callId),
    // One open request per call at a time.
    uniqueIndex("call_extensions_one_open_uq").on(t.callId).where(sql`${t.status} = 'open'`),
  ],
);

// ---------------------------------------------------------------------------
// After a call: ratings, and a host's private notes about a customer.
// ---------------------------------------------------------------------------

/**
 * One person's rating of the other after a call. Nobody is ever shown the
 * rating one particular person gave them; only averages are shown (see
 * src/lib/ratings/rules.ts for when a rating counts and what an average shows).
 */
export const ratings = pgTable(
  "ratings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    callId: uuid("call_id")
      .notNull()
      .references(() => calls.id),
    /** Who gave it. */
    raterId: text("rater_id")
      .notNull()
      .references(() => user.id),
    /** Who received it, and in which role on that call: "host" or "customer". */
    ratedId: text("rated_id")
      .notNull()
      .references(() => user.id),
    ratedAs: text("rated_as").notNull(),
    /** 1 to 5. */
    stars: integer("stars").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // One rating per person per call. The database guarantees it; the first one stands.
    uniqueIndex("ratings_call_rater_uq").on(t.callId, t.raterId),
    index("ratings_rated_idx").on(t.ratedId, t.ratedAs),
    check("ratings_stars_range", sql`${t.stars} between 1 and 5`),
    check("ratings_rated_as", sql`${t.ratedAs} in ('host', 'customer')`),
  ],
);

/** A host's private note about one customer. Only that host can ever read it. */
export const hostNotes = pgTable(
  "host_notes",
  {
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    text: text("text").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.hostId, t.customerId] })],
);

/**
 * A host's note about one customer with a day on it (plans/69-home-page-in-order.md, decision 3): "Sam has an exam
 * on 12 Dec, wish him luck". It shows on her calendar that day and only she ever sees it. The day is a plain calendar
 * day, with no clock time, so no time zone can move it. Who may keep one about whom is the notepad's own check
 * (src/lib/people/dated-notes.ts).
 */
/**
 * A host's own note about one call she hosted (plans/164-we-talked.md, rules 11 to 15): what the two talked about.
 * Only she ever reads it. One row for a host and a call; a note she emptied has no row. Her lasting note about the
 * person stays in `host_notes`. Who may write and read one: src/lib/people/call-notes.ts.
 */
export const hostCallNotes = pgTable(
  "host_call_notes",
  {
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    callId: uuid("call_id")
      .notNull()
      .references(() => calls.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.hostId, t.callId] }), index("host_call_notes_call_idx").on(t.callId)],
);

export const hostDatedNotes = pgTable(
  "host_dated_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    /** "2026-12-12". */
    day: text("day").notNull(),
    text: text("text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("host_dated_notes_host_day_idx").on(t.hostId, t.day), index("host_dated_notes_customer_idx").on(t.customerId)],
);

/**
 * A host's reminder (plans/158-check-in.md, plans/159-reminders-on-the-calendar.md). From its day on her home page
 * has a yellow row for it until she presses "Done". It has a day, words of her own (`text`, empty for none) and the
 * people it is about (`check_in_people`: none, one or several). The bell in a person's box makes one with that
 * person and no words; her calendar makes any. Only she ever sees it. The day is a plain calendar day: the day
 * where she was when she set it. Each setting gets a new `id`, which "Done" and "Remove" name, so a page left open
 * cannot take away a later one. Who may keep one about whom is the notepad's own check
 * (src/lib/people/check-ins.ts).
 *
 * `customer_id` is the old place of the one person (plan 158). Since plan 159 part 1 nothing here reads or writes
 * it; it stays, no longer required, with its "one for each pair" index, so that code of before that part, still
 * running while a new version goes out, keeps working. A later part drops it.
 */
export const checkIns = pgTable(
  "check_ins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    /** Old, unused: see above. */
    customerId: text("customer_id").references(() => user.id),
    /** "2026-12-28". */
    dueDay: text("due_day").notNull(),
    /** Her own words, "Send the recipe". Empty: none (then it reads "Check in with …"). */
    text: text("text").notNull().default(""),
    /** When the helper wrote this setting's phone notification (plan 158 part 2): once for each setting, whether or not she has a phone. */
    toldAt: timestamp("told_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("check_ins_pair_uq").on(t.hostId, t.customerId), index("check_ins_customer_idx").on(t.customerId), check("check_ins_two_people", sql`${t.hostId} <> ${t.customerId}`)],
);

/** The people a reminder is about (plans/159-reminders-on-the-calendar.md): none, one or several. Gone with their reminder. */
export const checkInPeople = pgTable(
  "check_in_people",
  {
    checkInId: uuid("check_in_id")
      .notNull()
      .references(() => checkIns.id, { onDelete: "cascade" }),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
  },
  (t) => [primaryKey({ columns: [t.checkInId, t.customerId] }), index("check_in_people_customer_idx").on(t.customerId)],
);

/**
 * "×" on the row "Haven't called lately" (plans/158-check-in.md, rule 5): a host took this past customer off that
 * row. He stays off until he has had another call with her: the row compares `hiddenAt` with his last call. One row
 * for each pair, written afresh at a new press. Only she ever sees its effect; deleted with either account.
 */
export const notLatelyHidden = pgTable(
  "not_lately_hidden",
  {
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.hostId, t.customerId] }), index("not_lately_hidden_customer_idx").on(t.customerId), check("not_lately_hidden_two_people", sql`${t.hostId} <> ${t.customerId}`)],
);

/**
 * "×" on the row "Follow up" (plans/168-follow-up.md): a host took this person off that row. The row is only ever
 * about his first call with her, so he does not come back onto it. A table of its own, not `notLatelyHidden`: a
 * press here must not keep him off "Haven't seen lately" weeks later. One row for each pair. Only she ever sees
 * its effect; deleted with either account.
 */
export const followUpHidden = pgTable(
  "follow_up_hidden",
  {
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.hostId, t.customerId] }), index("follow_up_hidden_customer_idx").on(t.customerId), check("follow_up_hidden_two_people", sql`${t.hostId} <> ${t.customerId}`)],
);

/**
 * One person follows a host (plans/30). One line per pair, for good: unfollowing fills
 * `unfollowedAt`, following again empties it. A line that is ended also means "never follow this
 * host for me by yourself": the automatic follow after a call only ever writes a new line.
 * Only the follower ever sees their lines. The host is told nothing, not even a number.
 */
export const follows = pgTable(
  "follows",
  {
    followerId: text("follower_id")
      .notNull()
      .references(() => user.id),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    /** How it began: "self" (the button) or "call" (by itself after a call). */
    how: text("how").notNull(),
    /** The call an automatic follow came from. */
    callId: uuid("call_id").references(() => calls.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Set while the follow is ended: by "Unfollow", by "Don't follow" after a call, or because the follower blocked the host. */
    unfollowedAt: timestamp("unfollowed_at", { withTimezone: true }),
    /** The follower's yes to emails about this host (plans/31). Both off to begin with, and off again after an unfollow. */
    tellOnline: boolean("tell_online").notNull().default(false),
    tellPosts: boolean("tell_posts").notNull().default(false),
    /** The hours for "available now" emails, in minutes of the day in the follower's own time zone. Both empty: any time. */
    hoursFrom: integer("hours_from"),
    hoursTo: integer("hours_to"),
    /** When the last email of each kind about this host was written, for "at most one in 20 hours". */
    toldOnlineAt: timestamp("told_online_at", { withTimezone: true }),
    toldPostAt: timestamp("told_post_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.followerId, t.hostId] }),
    // A host's followers who are to be told: what an announcement reads.
    index("follows_host_idx").on(t.hostId).where(sql`${t.unfollowedAt} is null`),
    check("follows_hours", sql`(${t.hoursFrom} is null) = (${t.hoursTo} is null)`),
    check("follows_how", sql`${t.how} in ('self', 'call')`),
    check("follows_not_self", sql`${t.followerId} <> ${t.hostId}`),
  ],
);

/**
 * "Tell me when a time opens" (plans/149-tell-me-when-a-time-opens.md): a customer waits for a time with a
 * host inside the hours of the week he marked. One row for each pair. The row is deleted when it ends (he books
 * a call with her, he stops it, either account is closed): nothing is kept afterwards.
 */
export const timeWaits = pgTable(
  "time_waits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The hours of the week he marked, each as weekday (1 Monday to 7 Sunday) minus one, times 24, plus the hour: 0 to 167. On his own clock (`timeZone`). */
    hours: jsonb("hours").$type<number[]>().notNull(),
    /** The time zone his marks are in: the one her page showed him when he saved. */
    timeZone: text("time_zone").notNull(),
    /** The call length chosen on her page when he saved. A time counts for him only if a call of this length fits. */
    lengthMinutes: integer("length_minutes").notNull(),
    /** The start times he already knows about, as moments in milliseconds: open when he saved, or named in a message. */
    knownStarts: jsonb("known_starts").$type<number[]>().notNull().default([]),
    /** How far her calendar reached at the last look: a time beyond it has only come into view since. */
    lookedUntil: timestamp("looked_until", { withTimezone: true }).notNull(),
    /** When he was last told. At most one message about one host in 24 hours. */
    toldAt: timestamp("told_at", { withTimezone: true }),
    /** The times the last message named, for the look before it is sent: one of them must still be open for him. */
    toldStarts: jsonb("told_starts").$type<number[]>().notNull().default([]),
    /** Whether the last message named a time only a member could book: such a message goes to a member only. */
    toldMembersOnly: boolean("told_members_only").notNull().default(false),
    /**
     * The stretch of her "Available now" (`host_calendars.available_period`) whose row on his home page he put away
     * with its "×" (plans/160-available-now-in-my-hours.md, rule 5). When she switches on again that is another
     * stretch, and the row is back. Null: he put none away.
     */
    nowHiddenPeriod: uuid("now_hidden_period"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("time_waits_pair").on(t.customerId, t.hostId),
    // Everyone who waits for one host: what the round and her numbers read.
    index("time_waits_host_idx").on(t.hostId),
    check("time_waits_not_self", sql`${t.customerId} <> ${t.hostId}`),
    check("time_waits_length", sql`${t.lengthMinutes} > 0`),
  ],
);

// ---------------------------------------------------------------------------
// Attendance log. One row per message from the video service, saved exactly
// as received. Rows are never edited.
// ---------------------------------------------------------------------------

export const attendanceEvents = pgTable(
  "attendance_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    provider: text("provider").notNull(),
    /** The video service's own ID for this message. Used to ignore repeats. */
    providerEventId: text("provider_event_id").notNull(),
    callId: uuid("call_id")
      .notNull()
      .references(() => calls.id),
    /** The video service's event name, e.g. "participant_joined". */
    type: text("type").notNull(),
    roomSessionId: text("room_session_id"),
    /** Who the message is about. We issue entry passes with identity = account ID. */
    participantIdentity: text("participant_identity"),
    /** One connection of one person. A rejoin gets a new one. */
    participantSessionId: text("participant_session_id"),
    /** The video service's time on the message. This is what we count with. */
    providerTime: timestamp("provider_time", { withTimezone: true }).notNull(),
    /** When our server received it. Never used for counting. */
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
    /** The message body, character for character as it arrived. */
    payload: text("payload").notNull(),
  },
  (t) => [
    uniqueIndex("attendance_events_provider_event_uq").on(t.provider, t.providerEventId),
    index("attendance_events_call_idx").on(t.callId),
  ],
);

// ---------------------------------------------------------------------------
// Payments. All money is in whole cents.
// ---------------------------------------------------------------------------

/** A customer's ID at Stripe. We never store card numbers. */
export const stripeCustomers = pgTable("stripe_customers", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id),
  stripeCustomerId: text("stripe_customer_id").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** A host's payout account at Stripe, and their own settings. */
export const hostSettings = pgTable("host_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id),
  stripeAccountId: text("stripe_account_id").unique(),
  /** Whether Stripe says this account can receive money. Refreshed from Stripe, never assumed. */
  payoutsReady: boolean("payouts_ready").notNull().default(false),
  payoutsCheckedAt: timestamp("payouts_checked_at", { withTimezone: true }),
  /** When she last worked on her payout setup (pressed "Set up payouts" or "Continue payout setup"). The helper asks Stripe often while this is fresh (plans/175). */
  payoutSetupAt: timestamp("payout_setup_at", { withTimezone: true }),
  /** When the account linked to her was first found ready, on a screen of hers or by the helper (plans/175). Written once for an account: her one email hangs on it. */
  payoutsReadyFirstAt: timestamp("payouts_ready_first_at", { withTimezone: true }),
  /** The host's cancelling rule: minutes before the start that cancelling is free. */
  freeCancelMinutes: integer("free_cancel_minutes").notNull().default(0),
  /** The host's own switch: only people who have passed the identity check can send a new request. */
  verifiedOnly: boolean("verified_only").notNull().default(false),
  /**
   * The one time a host is shown the switch above where she is, and not only on her Hosting page
   * (plans/203-after-a-bad-call.md, part B): the customer whose block or report made it two of her last five calls,
   * and when. Written once and never again; the person's number is taken away when she switches it on, the moment
   * stays. Only that person's number, and no tie to their row: nothing is read
   * from it but "is this the page of that person", and an account that is deleted must not be held by it.
   */
  idOfferAbout: text("id_offer_about"),
  idOfferAt: timestamp("id_offer_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Every change of the country on a host's profile (plans/83-a-host-changes-her-country.md). Rows are only added.
 *
 * Stripe fixes the country of a payout account for good, so a change of country leaves the account she had behind.
 * Part 1 of the plan (the wrong pick): the change is made while nothing has happened with money, and the account,
 * which was never used, is closed at Stripe. How many rows a host has is also the number in the label under which
 * her next payout account is opened (host-account.ts), so that Stripe never hands back an account that was closed.
 */
export const hostCountryChanges = pgTable(
  "host_country_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    fromCountry: text("from_country").notNull(),
    toCountry: text("to_country").notNull(),
    /** The payout account she had for the old country; empty when she had not started payout setup. */
    fromAccountId: text("from_account_id"),
    /** When Stripe said that account is closed. Empty while it is still to close (the helper tries again), or when she had none. */
    fromAccountClosedAt: timestamp("from_account_closed_at", { withTimezone: true }),
    /**
     * Part 2 of the plan (a host who moves): the account she had was used, so it is kept open and never closed by
     * the app. Money that was sent to it can only be taken back out of it (a refund or a lost bank dispute after
     * she collected), and its bank still receives what was on its way.
     */
    fromAccountKept: boolean("from_account_kept").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("host_country_changes_user_idx").on(t.userId)],
);

/**
 * A host's move to another country while she has customers and money (plans/83-a-host-changes-her-country.md,
 * part 2). Tom in London moves to Berlin: the row is written when he starts, a second payout account is opened for
 * Germany, and until Stripe says that account is ready nothing about him changes. Then the app switches in one
 * step (profiles/move.ts) and writes a row into `host_country_changes`. A host has one move under way at most.
 */
export const hostMoves = pgTable(
  "host_moves",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    fromCountry: text("from_country").notNull(),
    toCountry: text("to_country").notNull(),
    /** The payout account opened at Stripe for the new country. Empty until Stripe has opened it. */
    accountId: text("account_id"),
    /**
     * Her new price per 15 minutes in US dollars, in cents, typed when she started the move (plans/182, part 11):
     * only for a move into a country that cannot be paid in the money of her price. The switch writes it with the
     * country. Empty when her price stays as it is.
     */
    pricePer15Cents: integer("price_per_15_cents"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** How it ended: "switched" (she is in the new country now) or "cancelled". Empty while it is under way. */
    outcome: text("outcome"),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    /** For a cancelled move: when Stripe said the new account, which was never used, is closed. */
    accountClosedAt: timestamp("account_closed_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("host_moves_one_open_uq").on(t.userId).where(sql`${t.endedAt} is null`), index("host_moves_user_idx").on(t.userId)],
);

/** People allowed to use the admin page. */
export const admins = pgTable("admins", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id),
  /** When this admin set up their second login step. Only logins made after this count as admin logins. */
  securedAt: timestamp("secured_at", { withTimezone: true }),
  /**
   * "master" or "support" (plans/178-admin-for-a-support-team.md, part 3; src/lib/admin/levels.ts). A master may do
   * everything. A support person may do everything but a short list. Every admin there was before this column is a
   * master; a support person is added on the page "Team", and a second master only by hand, here.
   */
  role: text("role").notNull().default("master"),
});

/** Every action an admin takes, written down. Rows are only ever added. */
export const adminActions = pgTable(
  "admin_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminId: text("admin_id")
      .notNull()
      .references(() => user.id),
    /** What was done, in a few words, for example "profile approved" or "account paused". */
    action: text("action").notNull(),
    /** Whom it was done to, when it was done to a person. */
    targetUserId: text("target_user_id").references(() => user.id),
    /** What it was done to otherwise (a payment, a report, a social account). */
    targetId: text("target_id"),
    detail: text("detail").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("admin_actions_target_idx").on(t.targetUserId), index("admin_actions_time_idx").on(t.createdAt)],
);

/**
 * What staff wrote down about a person, for each other (plans/178-admin-for-a-support-team.md, part 4). A note is
 * only ever added: no step of the app changes or removes one, and the person never sees them. Its number comes
 * from the form it was written in, so the same press sent twice writes one note.
 */
export const adminNotes = pgTable(
  "admin_notes",
  {
    id: uuid("id").primaryKey(),
    /** Whom the note is about. */
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Who wrote it. */
    adminId: text("admin_id")
      .notNull()
      .references(() => user.id),
    text: text("text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("admin_notes_person_idx").on(t.userId, t.createdAt)],
);

/**
 * One record per paid call (the call's own payment), and one more for each
 * paid request for more time on that call. Every payment is held, charged,
 * refunded and paid out on its own, for its own stretch of the call.
 *
 * Code that means "the payment of this call" must say "extensionId is null"
 * (see ownPaymentOn in src/lib/payments/own.ts). The database refuses a second
 * own payment for a call.
 *
 * Every payment has a kind:
 *   card            a payment with its own hold and charge at Stripe (every payment before memberships)
 *   member_call     a part of a membership's month, set aside for one call, then used or given back
 *   member_expired  the part of a month that expired unused; it has no call
 * A payment that is not "card" never has a PaymentIntent of its own and must never reach the code
 * that holds, charges or refunds a card (see cardPayment in src/lib/payments/own.ts).
 */
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The call this payment is for. A "member_expired" payment, a "member_month" payment and a "contribution" share have none. */
    callId: uuid("call_id").references(() => calls.id),
    /**
     * card, member_call, member_expired, member_month or contribution. "member_month" is the one payment of a month
     * that was charged in the host's own name (plans/78-six-more-host-countries/05-memberships.md): the month's whole
     * money is the host's one earning, and the month's member calls carry no money of their own.
     */
    kind: text("kind").notNull().default("card"),
    /** For a "contribution" share: the contribution's payment the money came from, which owns everything at Stripe. */
    contributionPaymentId: uuid("contribution_payment_id").references((): AnyPgColumn => contributionPayments.id),
    /** The membership month this money belongs to. Null for a card payment. */
    monthId: uuid("month_id").references((): AnyPgColumn => membershipMonths.id),
    /** For a member_call payment: how much of the amount set aside was money that had come back because of the host. */
    hostCausedCents: integer("host_caused_cents").notNull().default(0),
    /** Null for the call's own payment. Otherwise the request for more time this payment is for. */
    extensionId: uuid("extension_id")
      .unique()
      .references(() => callExtensions.id),
    /** The stretch of the call this payment pays for. Only time that counted inside it is charged. */
    coversFrom: timestamp("covers_from", { withTimezone: true }).notNull(),
    coversUntil: timestamp("covers_until", { withTimezone: true }).notNull(),

    // Terms fixed when the call was created. Later changes to settings never reprice it.
    currency: text("currency").notNull().default("usd"),
    pricePer15Cents: integer("price_per_15_cents").notNull(),
    bookedCents: integer("booked_cents").notNull(),
    feePercentBps: integer("fee_percent_bps").notNull(),
    feeFixedCents: integer("fee_fixed_cents").notNull(),
    feeForeignCardBps: integer("fee_foreign_card_bps").notNull(),
    /**
     * The way this payment is made, fixed like its terms (plans/78, piece 2a; src/lib/payments/pay-way.ts): the
     * host's country when the customer's card is charged in the host's name, and nothing for Connect's own way.
     * It also says whose cards are "from home" for the fee: that country's, or the United States'.
     */
    sellerCountry: text("seller_country"),
    /**
     * The host's own Stripe account this payment is made into, written with `sellerCountry` (plan 83, part 3,
     * piece 3a): a payment keeps the account it was made for, also after the host has moved to another country
     * and another account is linked to her. Nothing for Connect's own way.
     */
    sellerAccountId: text("seller_account_id"),
    /** In place of `feeForeignCardBps` for a card from the European Economic Area (a host in Gibraltar); nothing where there is no such rate. */
    feeNearCardBps: integer("fee_near_card_bps"),
    /**
     * What arrived in the host's own Stripe account for a payment made in the host's name (plans/78, piece 2c;
     * src/lib/payments/host-side.ts), in the host's own money and its smallest unit (cents; whole yen). Read from
     * Stripe after the taking, so empty until then, and always empty for Connect's own way.
     * `hostArrivedAmount` is the whole payment as it arrived; `hostNetAmount` is what is the host's of it after the fee.
     * `hostExchangeRate` is how much of the host's money one US dollar became (1.5187 Australian dollars; 160.836 yen).
     */
    hostCurrency: text("host_currency"),
    hostArrivedAmount: integer("host_arrived_amount"),
    hostNetAmount: integer("host_net_amount"),
    hostExchangeRate: text("host_exchange_rate"),
    /**
     * From when Stripe counts this payment's money as available in the host's Stripe account, so that it can be
     * paid to the host's bank (plans/78, piece 2d): Stripe's own date, read with the amounts above. Empty until then.
     */
    hostAvailableAt: timestamp("host_available_at", { withTimezone: true }),
    /**
     * For a payment made in the host's name that was refunded (plans/78, piece 2c): the total of `refundedCents`
     * up to which the host's own Stripe account has been set right: the fee given back to the cent, and
     * `hostNetAmount` written anew. Less than `refundedCents` (or empty) means the helper still has that to do.
     */
    hostSideRefundedCents: integer("host_side_refunded_cents"),

    /** A payment of a call that is paid for after the call (plans/85-call-now-pay-after.md): the bank is asked during or after the call, never before it. Fixed at creation. */
    payAfter: boolean("pay_after").notNull().default(false),
    /**
     * Only for such a payment that is still waiting: the bank was asked for it and said no, and the call's record says
     * something is owed for its time. From this moment the customer owes it (plan 85, decision 8). The helper leaves
     * it alone; it is paid by hand.
     */
    unpaidAt: timestamp("unpaid_at", { withTimezone: true }),

    /** awaiting_payment, held, charged or closed_uncharged. */
    status: text("status").notNull().default("awaiting_payment"),
    /** Blocks the automatic charge until the founder decides. */
    needsReview: boolean("needs_review").notNull().default(false),
    reviewReason: text("review_reason"),
    /** Set if the attendance record changed after the charge. The charge itself is never changed. */
    flaggedAfterCharge: boolean("flagged_after_charge").notNull().default(false),

    stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
    stripeChargeId: text("stripe_charge_id"),
    heldAt: timestamp("held_at", { withTimezone: true }),
    holdExpiresAt: timestamp("hold_expires_at", { withTimezone: true }),
    /** Two-letter country of the card, from Stripe. Decides the foreign-card fee. */
    cardCountry: text("card_country"),

    // The time totals the charge was worked out from, frozen at that moment.
    frozenHostSeconds: integer("frozen_host_seconds"),
    frozenCustomerSeconds: integer("frozen_customer_seconds"),
    frozenTogetherSeconds: integer("frozen_together_seconds"),
    /** The last attendance message that was known when the charge was worked out. Later ones mean the record changed. */
    pricedThroughEventId: bigint("priced_through_event_id", { mode: "number" }),

    chargedCents: integer("charged_cents"),
    /** attendance, late_cancel or admin. */
    chargeReason: text("charge_reason"),
    chargedAt: timestamp("charged_at", { withTimezone: true }),
    /** The split at the moment of the charge. */
    originalFeeCents: integer("original_fee_cents"),
    originalHostShareCents: integer("original_host_share_cents"),
    /** Total successfully refunded so far. */
    refundedCents: integer("refunded_cents").notNull().default(0),
    /**
     * Set when the charge was lowered, or dropped, by an answer to a refund request before the money
     * was taken: what the call's record gave at that moment, and who lowered it ("host" or "admin").
     */
    recordCents: integer("record_cents"),
    loweredBy: text("lowered_by"),
    /** True while the customer's bank is disputing the charge. Blocks refunds and the host's payout. */
    disputeOpen: boolean("dispute_open").notNull().default(false),

    /** not_due, due, sent or not_owed. */
    transferStatus: text("transfer_status").notNull().default("not_due"),
    /**
     * From when the host can collect this share. Set when the charge is recorded. It can move later (the
     * 30 days of a contribution), and for a contribution's share it can move sooner when the founder
     * releases it.
     */
    transferDueAt: timestamp("transfer_due_at", { withTimezone: true }),
    /** What was actually sent to the host for this call. */
    transferCents: integer("transfer_cents"),
    /** The 25-cent payout fee, if this share was the one that carried it. */
    payoutFeeCents: integer("payout_fee_cents"),
    /**
     * The part of this share that went to a refund the host gave after she had been paid for another call
     * (plans/210-a-hosts-refund-after-she-was-paid.md): kept by Connect when the share was sent, as the payout fee
     * is. It counts as sent to her. Written in the step that marks the share as sent, and only then.
     */
    refundCarriedCents: integer("refund_carried_cents").notNull().default(0),
    stripeTransferId: text("stripe_transfer_id"),
    transferredAt: timestamp("transferred_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("payments_status_idx").on(t.status),
    index("payments_transfer_idx").on(t.transferStatus),
    index("payments_call_idx").on(t.callId),
    index("payments_month_idx").on(t.monthId),
    // One own payment per call.
    uniqueIndex("payments_own_call_uq").on(t.callId).where(sql`${t.extensionId} is null`),
    // One "expired time" payment per month.
    uniqueIndex("payments_expired_month_uq").on(t.monthId).where(sql`${t.kind} = 'member_expired'`),
    // One payment of its own per month that was charged in the host's name.
    uniqueIndex("payments_own_month_uq").on(t.monthId).where(sql`${t.kind} = 'member_month'`),
    // One share line at most for each contribution's payment.
    uniqueIndex("payments_contribution_payment_uq").on(t.contributionPaymentId).where(sql`${t.contributionPaymentId} is not null`),
    check(
      "payments_kind_shape",
      sql`(${t.kind} = 'card' and ${t.callId} is not null and ${t.monthId} is null and ${t.contributionPaymentId} is null)
        or (${t.kind} = 'member_call' and ${t.callId} is not null and ${t.monthId} is not null and ${t.contributionPaymentId} is null)
        or (${t.kind} = 'member_expired' and ${t.callId} is null and ${t.monthId} is not null and ${t.contributionPaymentId} is null)
        or (${t.kind} = 'member_month' and ${t.callId} is null and ${t.monthId} is not null and ${t.contributionPaymentId} is null and ${t.extensionId} is null
          and ${t.sellerCountry} is not null and ${t.status} = 'charged' and ${t.chargedCents} is not null and ${t.chargedCents} = ${t.bookedCents}
          and ${t.originalFeeCents} is not null and ${t.originalHostShareCents} is not null and ${t.originalFeeCents} + ${t.originalHostShareCents} = ${t.chargedCents})
        or (${t.kind} = 'contribution' and ${t.callId} is null and ${t.monthId} is null and ${t.extensionId} is null and ${t.contributionPaymentId} is not null
          and ${t.stripePaymentIntentId} is null and ${t.pricePer15Cents} = 0 and ${t.coversFrom} = ${t.coversUntil}
          and ${t.status} = 'charged' and ${t.chargedCents} is not null and ${t.chargedCents} = ${t.bookedCents} and ${t.chargedAt} is not null
          and ${t.coversFrom} = ${t.chargedAt} and ${t.originalFeeCents} is not null and ${t.originalHostShareCents} is not null
          and ${t.originalFeeCents} + ${t.originalHostShareCents} = ${t.chargedCents} and ${t.stripeChargeId} is not null)`,
    ),
    check("payments_host_caused_range", sql`${t.hostCausedCents} >= 0`),
  ],
);

/** Each refund is its own record. */
export const refunds = pgTable(
  "refunds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id),
    amountCents: integer("amount_cents").notNull(),
    /** Who decided it. Empty when the app decided it by itself, by a rule (plans/179, part 1: a reported call the two were in together for 3 minutes or less). */
    decidedBy: text("decided_by").references(() => user.id),
    /** host or admin. (What the app decides by itself is written as admin, with nobody in `decidedBy`.) */
    decidedAs: text("decided_as").notNull(),
    reason: text("reason"),
    /** in_progress, done or failed. */
    status: text("status").notNull().default("in_progress"),
    stripeRefundId: text("stripe_refund_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    /**
     * Asked for after the host's share had been sent (plans/46-part-3-money-owed.md): the customer is paid back from
     * Connect's own money, and the host owes what her share shrank by.
     */
    afterCollection: boolean("after_collection").notNull().default(false),
    /** For such a refund, written when Stripe confirms it: her share and Connect's fee before and after, so its notice can always be shown again exactly. */
    shareBeforeCents: integer("share_before_cents"),
    shareAfterCents: integer("share_after_cents"),
    feeBeforeCents: integer("fee_before_cents"),
    feeAfterCents: integer("fee_after_cents"),
    /** What her share lost to this refund (before less after). Read from here, never from a take-back's row, whatever became of that row. */
    hostOwesCents: integer("host_owes_cents").notNull().default(0),
    /**
     * Its place among this payment's refunds given after the sending: 1, 2, 3, in the order Stripe's confirmations
     * were written down. Given with the payment held, so the order of two refunds never rests on a clock.
     */
    afterCollectionNo: integer("after_collection_no"),
    /** The helper has looked at this refund and written its take-back, or found nothing to take back. Emptied when room comes free on the share. */
    debtLookedAt: timestamp("debt_looked_at", { withTimezone: true }),
    /** What Stripe said when it refused or failed this refund, for the founder's page. */
    failure: text("failure"),
    /** Stripe first confirmed this refund and later said it failed after all: when the app undid its record of it. */
    failedLateAt: timestamp("failed_late_at", { withTimezone: true }),
    /** Stripe says it failed after all, and the app could not undo its record at that moment (money was moving on the payment): the helper does it as soon as it can. */
    undoPendingAt: timestamp("undo_pending_at", { withTimezone: true }),
    /** This refund, given before the host collected, failed after all: the part of her share it had kept from being sent, which she and the founder were told is owed to her. */
    underpaidCents: integer("underpaid_cents").notNull().default(0),
    /**
     * Given by the host herself after she had been paid for this call, out of her earnings that were not sent yet
     * (plans/210-a-hosts-refund-after-she-was-paid.md). Always with `afterCollection`. What her share lost is set
     * aside in `earnings_set_asides` and taken by her next payments: it is not a take-back (no row in `host_debts`,
     * no notice, no 14 days, no reversal at Stripe).
     */
    fromEarnings: boolean("from_earnings").notNull().default(false),
    /**
     * Set on the line a contribution's or tip's SHARE gets when the founder's refund of it, given after the host had
     * collected, is confirmed (plans/50-part-1-gifts-owed-back.md): the contribution's own refund line it stands for.
     * That line is written as done at once, and the take-back for it is worked out from it as for a call's refund.
     */
    contributionRefundId: uuid("contribution_refund_id").references((): AnyPgColumn => contributionRefunds.id),
  },
  (t) => [uniqueIndex("refunds_contribution_refund_idx").on(t.contributionRefundId).where(sql`${t.contributionRefundId} is not null`), index("refunds_payment_idx").on(t.paymentId), index("refunds_debt_look_idx").on(t.finishedAt).where(sql`${t.afterCollection} and ${t.debtLookedAt} is null`)],
);

/**
 * What we are about to ask Stripe to do, written down before we ask.
 * The label is unique, and Stripe refuses to repeat an action under the same label.
 */
export const moneyOperations = pgTable(
  "money_operations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The owner is a payment, a membership month or a contribution's payment: exactly one of the three. */
    paymentId: uuid("payment_id").references(() => payments.id),
    monthId: uuid("month_id").references((): AnyPgColumn => membershipMonths.id),
    contributionPaymentId: uuid("contribution_payment_id").references((): AnyPgColumn => contributionPayments.id),
    /** hold, capture, release, refund or transfer. */
    kind: text("kind").notNull(),
    /** The fixed label for this action. Sent to Stripe as the idempotency key. */
    label: text("label").notNull().unique(),
    /** The exact parameters, so a retry sends the same request. */
    params: text("params").notNull(),
    /** started, succeeded or failed. A "started" row means the outcome is not known yet. */
    status: text("status").notNull().default("started"),
    stripeId: text("stripe_id"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    index("money_operations_payment_idx").on(t.paymentId),
    index("money_operations_month_idx").on(t.monthId),
    index("money_operations_status_idx").on(t.status),
    index("money_operations_contribution_payment_idx").on(t.contributionPaymentId),
    check("money_operations_one_owner", sql`num_nonnulls(${t.paymentId}, ${t.monthId}, ${t.contributionPaymentId}) = 1`),
    // One action in flight per owner. The code checks it under the owner's lock; this is the database's own word.
    uniqueIndex("money_operations_payment_started_uq").on(t.paymentId).where(sql`${t.status} = 'started' and ${t.paymentId} is not null`),
    uniqueIndex("money_operations_month_started_uq").on(t.monthId).where(sql`${t.status} = 'started' and ${t.monthId} is not null`),
    uniqueIndex("money_operations_contribution_payment_started_uq").on(t.contributionPaymentId).where(sql`${t.status} = 'started' and ${t.contributionPaymentId} is not null`),
  ],
);

/**
 * History only. While hosts were paid on a weekly payday, the 25-cent payout fee
 * was taken once per host per payday, and this row was what "once" meant.
 * Nothing reads or writes it any more: the charge is recorded per collection.
 */
export const payoutFees = pgTable(
  "payout_fees",
  {
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    /** The weekly payday the share was due on (not the day it happened to be sent). */
    payday: timestamp("payday", { withTimezone: true }).notNull(),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id),
  },
  (t) => [uniqueIndex("payout_fees_host_payday_uq").on(t.hostId, t.payday)],
);

/**
 * One accepted press of "Collect earnings". It is written, together with every
 * transfer it will make, in one locked step before Stripe is asked anything.
 */
export const collections = pgTable(
  "collections",
  {
    /** Made when the button is shown, so the same press arriving twice is one collection. */
    id: uuid("id").primaryKey(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    /** Who pressed: the host, or the founder for a host who can no longer log in. Nobody when the helper started it. */
    startedBy: text("started_by").references(() => user.id),
    /**
     * Who started it: the host with her button, the founder for a closed account, or the helper for a host who
     * deleted her account or has given no sign of life for 90 days (plans/79-silent-host-is-sent-her-earnings.md;
     * before 30 November 2026, for one who had not collected for 12 months). Worked out by the database itself
     * from who pressed, so it is right for every row there is, and for one written by a server that still runs
     * the code from before this column.
     */
    startedAs: text("started_as", { enum: ["host", "founder", "helper"] })
      .notNull()
      .generatedAlwaysAs(sql`case when started_by is null then 'helper' when started_by = host_id then 'host' else 'founder' end`),
    /** The moment the collection was accepted, read with the host's row locked. */
    acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull(),
    /**
     * Only for a collection of a host who is paid in the host's own name (plans/78, piece 2d): the one payment
     * Stripe made from the host's own Stripe account to the host's bank, and its amount in the host's own money
     * (smallest unit). Empty until Stripe has accepted that payment, and always empty for Connect's own way.
     */
    stripePayoutId: text("stripe_payout_id"),
    ownAmount: integer("own_amount"),
    ownCurrency: text("own_currency"),
    /** What the payout fee came to in the host's own money (smallest unit), once it was taken there. */
    ownFeeAmount: integer("own_fee_amount"),
    /**
     * How much of these earnings, in the host's own money, did not go to the bank because it filled what was missing
     * in the host's own Stripe account after a take-back (plans/78, part 3a; own-account-collect.ts). Mostly 0.
     */
    ownKeptAmount: integer("own_kept_amount"),
    /**
     * What became of that payment to the bank (plans/78, piece 3c; own-account-came-back.ts). The helper asks
     * Stripe once a day (`ownLookedAt`) until ten days after the first look that found it paid (`ownArrivedAt`).
     * While a payment is known to have come back from the bank and no new one is on its way, `ownCameBackAt` says
     * since when and `ownCameBackWhy` holds Stripe's word for the reason. `ownTries` counts the tries to pay it
     * again, also those Stripe said no to.
     */
    ownLookedAt: timestamp("own_looked_at", { withTimezone: true }),
    ownArrivedAt: timestamp("own_arrived_at", { withTimezone: true }),
    ownCameBackAt: timestamp("own_came_back_at", { withTimezone: true }),
    ownCameBackWhy: text("own_came_back_why"),
    ownTries: integer("own_tries").notNull().default(0),
    /**
     * While somebody is paying this collection from the host's own Stripe account: until when it is theirs alone
     * (own-account-collect.ts). Empty, or in the past, means nobody is at it.
     */
    ownSendingUntil: timestamp("own_sending_until", { withTimezone: true }),
  },
  (t) => [index("collections_host_idx").on(t.hostId, t.acceptedAt)],
);

/**
 * The helper's tries to send a host her earnings without being asked: a host who deleted her account
 * (plans/45-phone-apps/19b-settling-money.md), or one with an open account who has given no sign of life for 90
 * days (plans/79-silent-host-is-sent-her-earnings.md). Older lines can be tries for a host who had not collected
 * for 12 months: that was switched off on 30 November 2026. A try is written down, under the host's lock, before Stripe is
 * asked anything: so two helpers at once make one try, and a try that is run again is the same try. A try that
 * makes a collection makes it under this line's own id.
 *
 * What came of it (outcome):
 *   (empty)    not known yet: the helper runs it again
 *   collected  a collection was accepted (what was really sent is on the collection's own lines)
 *   nothing    no collection was accepted; `reason` says why. The next try is a day later (30 days for a silent host).
 */
export const uncollectedTries = pgTable(
  "uncollected_tries",
  {
    /** Also the id of the collection this try makes, if it makes one. */
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    /** When the try was written down. The next try of this host is at least a day after it. */
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull(),
    /** Since when she had not collected, as it stood when the try was written down. */
    uncollectedSince: timestamp("uncollected_since", { withTimezone: true }).notNull(),
    outcome: text("outcome", { enum: ["collected", "nothing"] }),
    /** Why nothing was collected, in words. */
    reason: text("reason"),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    /** When the host was told what was sent. Only a try that made a collection is told. */
    toldAt: timestamp("told_at", { withTimezone: true }),
    /**
     * For a try of the weekly payment (plans/209-paid-automatically-every-week.md): the calendar date of the Tuesday it
     * belongs to, in her time zone at that moment ("2027-01-12"). A date, not a moment, so a changed time zone cannot
     * make a second week out of the same Tuesday. Empty for every other kind of try.
     */
    weekOf: date("week_of"),
    /**
     * How a weekly try's week ended, when it ended in one of two ways that the look every ten minutes must know.
     * "empty": nothing of hers could be collected for that Tuesday (nothing ready, everything held, a small
     * amount, she owes money), so the week is over, and a hold that ends on Wednesday starts no Wednesday payment.
     * "refused": its collection was accepted and Stripe then refused all of it, so it is not that week's payment,
     * and the week's payment can still be made.
     */
    weekEnded: text("week_ended", { enum: ["empty", "refused"] }),
  },
  (t) => [
    index("uncollected_tries_host_idx").on(t.hostId, t.claimedAt),
    // One weekly payment for one Tuesday, whatever else goes wrong.
    uniqueIndex("uncollected_tries_week_idx").on(t.hostId, t.weekOf).where(sql`${t.outcome} = 'collected' and ${t.weekOf} is not null and ${t.weekEnded} is null`),
    // Her tries of one week, for the look every ten minutes.
    index("uncollected_tries_host_week_idx").on(t.hostId, t.weekOf).where(sql`${t.weekOf} is not null`),
    // One try of a host at a time.
    uniqueIndex("uncollected_tries_open_idx").on(t.hostId).where(sql`${t.outcome} is null`),
    // The ones the helper still has to tell the host about.
    index("uncollected_tries_untold_idx").on(t.claimedAt).where(sql`${t.outcome} = 'collected' and ${t.toldAt} is null`),
    check("uncollected_tries_outcome", sql`${t.outcome} is null or ${t.outcome} in ('collected', 'nothing')`),
    check("uncollected_tries_week_ended", sql`${t.weekEnded} is null or (${t.weekOf} is not null and ((${t.weekEnded} = 'empty' and ${t.outcome} = 'nothing') or (${t.weekEnded} = 'refused' and ${t.outcome} = 'collected')))`),
  ],
);

/**
 * A payment from a host's Stripe payout account to her bank that the bank sent back
 * (plans/79-silent-host-is-sent-her-earnings.md, part 4). For a host whose earnings Connect transfers to her
 * payout account: Stripe then pays her bank on its own schedule, and the app does not see that payment. (For a
 * host who is paid in her own name the app makes the payment itself and watches it on the collection:
 * own-account-came-back.ts.) One line for each such payment, written once, when Stripe says it failed. The money
 * is then in her Stripe account again, not at Connect: nothing in the books of her shares changes. She is told
 * once, and the founder's list shows the line.
 */
export const payoutReturns = pgTable(
  "payout_returns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    /** Stripe's number of the payment to the bank ("po_..."). One line for each. */
    stripePayoutId: text("stripe_payout_id").notNull().unique(),
    /** In the smallest unit of `currency`, as Stripe gives it. */
    amount: integer("amount").notNull(),
    currency: text("currency").notNull(),
    /** Stripe's code for why the bank sent it back ("no_account", "account_closed", ...), when it gives one. */
    failureCode: text("failure_code"),
    /** When the app learned of it. */
    seenAt: timestamp("seen_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("payout_returns_host_idx").on(t.hostId, t.seenAt)],
);

/**
 * The shares one collection took. Each has its transfer written down as a
 * money action; that action's outcome is the outcome of the share.
 */
export const collectionItems = pgTable(
  "collection_items",
  {
    collectionId: uuid("collection_id")
      .notNull()
      .references(() => collections.id),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id),
    operationId: uuid("operation_id")
      .notNull()
      .unique()
      .references(() => moneyOperations.id),
    /** What is sent to the host for this share. */
    amountCents: integer("amount_cents").notNull(),
    /** The payout fee taken from this share: all of it for one share of the collection, 0 for the others. */
    payoutFeeCents: integer("payout_fee_cents").notNull(),
    /** The part of this share that goes to a refund the host gave after she had been paid (plans/210): see `set_aside_takes`. */
    refundCarriedCents: integer("refund_carried_cents").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.collectionId, t.paymentId] }), index("collection_items_payment_idx").on(t.paymentId)],
);

/**
 * Earnings of a host that are set aside for a refund she gave after she had been paid for that call
 * (plans/210-a-hosts-refund-after-she-was-paid.md). One row at most for a refund, with the refund's own id, written
 * in the step that writes the refund down, before Stripe is asked, with her collection row locked.
 *
 * Or, with `debtId`: for money she owes back for a call whose earnings had gone to such a refund (a lost bank
 * dispute, a refund by Connect). One row at most for a take-back, with the take-back's own id, written on the day
 * the take-back is due, for the part its own transfer has no room for (disputes/takeback.ts).
 *
 * Where it stands (status):
 *   set_aside   the amount is kept back from what she can collect, and her next payments take it first
 *   let_go      nothing more is kept back: Stripe clearly said no to the refund, or the take-back was called off,
 *               settled, or lost its cause
 * How much of it has been taken is not written here: it is the sum of its lines in `set_aside_takes` whose
 * transfer went through, so a transfer Stripe refuses takes nothing.
 */
export const earningsSetAsides = pgTable(
  "earnings_set_asides",
  {
    /** The refund's own id, or the take-back's (then `debtId` says so too). */
    id: uuid("id").primaryKey(),
    /** Set for a take-back's row, empty for a refund's. */
    debtId: uuid("debt_id")
      .unique()
      .references(() => hostDebts.id, { onDelete: "cascade" }),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    /** The place of her earnings it is taken from (collect-place.ts): what Connect holds for her. */
    place: text("place").notNull(),
    currency: text("currency").notNull(),
    /** What her share of the refunded call lost: the whole of it, also when that share carried the payout fee. */
    amountCents: integer("amount_cents").notNull(),
    status: text("status", { enum: ["set_aside", "let_go"] }).notNull().default("set_aside"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    letGoAt: timestamp("let_go_at", { withTimezone: true }),
  },
  (t) => [index("earnings_set_asides_host_idx").on(t.hostId, t.status), check("earnings_set_asides_amount", sql`${t.amountCents} > 0`)],
);

/**
 * What one share of one collection carries of a set-aside. Written when the collection is accepted; it counts as
 * taken once that share's transfer has gone through (or, for a share that went whole to the refund, at once), and
 * as on its way while the transfer has no answer. A transfer Stripe refused took nothing.
 */
export const setAsideTakes = pgTable(
  "set_aside_takes",
  {
    setAsideId: uuid("set_aside_id")
      .notNull()
      .references(() => earningsSetAsides.id),
    /** The share's transfer: the same action as its line in `collection_items`. */
    operationId: uuid("operation_id")
      .notNull()
      .references(() => moneyOperations.id),
    collectionId: uuid("collection_id")
      .notNull()
      .references(() => collections.id),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id),
    cents: integer("cents").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.setAsideId, t.operationId] }), index("set_aside_takes_operation_idx").on(t.operationId), index("set_aside_takes_collection_idx").on(t.collectionId), check("set_aside_takes_cents", sql`${t.cents} > 0`)],
);

/**
 * A customer's request for a refund: one per call, asked within 24 hours of
 * its start. The host answers (or the founder in the host's place).
 *
 * Where it stands (status):
 *   asked     waiting for an answer
 *   answered  answered before the money was taken; the answer for each charge is in refund_request_answers
 *   declined  the host said no after the money had been taken
 *   closed    closed by the founder
 * A refund made after the money was taken is not stored here: it is read from
 * the refund records. A request also counts as answered once a refund of that
 * call, started after the request, has gone through.
 */
export const refundRequests = pgTable(
  "refund_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    callId: uuid("call_id")
      .notNull()
      .unique()
      .references(() => calls.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    /** "connection" (the connection was bad) or "other". */
    reason: text("reason").notNull(),
    /** The customer's sentence about what went wrong. Shown to the host and the founder. */
    note: text("note").notNull().default(""),
    /**
     * The short summary of the call's quality record as it stood when the request was made (JSON).
     * For "connection" it is exactly what the customer confirmed. Kept for one year.
     */
    summary: text("summary"),
    askedAt: timestamp("asked_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("asked"),
    decidedBy: text("decided_by").references(() => user.id),
    /** "host" or "admin". */
    decidedAs: text("decided_as"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    /** The message to the customer that came with the answer. */
    message: text("message"),
    /**
     * Only on a request the app answered by itself (plans/77-bad-connection-refund.md): the record it decided
     * by and how the call ended, as JSON (src/lib/quality-member/words.ts). Such a request is "answered",
     * decided as "admin" (shown as "Connect") with no person named. What both people are told is written
     * from this, so it does not change when the grades themselves are removed after 60 days.
     */
    autoRecord: text("auto_record"),
    /**
     * The home row "Sam requested and got an automatic refund" (plans/177-automatic-refund-row-and-my-calls.md, part 1),
     * only on a request the app answered by itself: on how many looks at her home page the host has had the row (0, 1
     * or 2; it is shown twice at most), when the last of them began, and when she put it away, with its "×" or by
     * having the notice itself on her screen. `autoNoticeShown` is written as 0 with the automatic answer and is
     * empty on every other request, and on automatic answers from before this row existed: those never get a row.
     */
    autoNoticeShown: integer("auto_notice_shown"),
    autoNoticeLastShownAt: timestamp("auto_notice_last_shown_at", { withTimezone: true }),
    autoNoticePutAwayAt: timestamp("auto_notice_put_away_at", { withTimezone: true }),
    /**
     * "There is a case, keep this" (plans/81-do-not-delete-yet.md, rule 2): since when staff keep this request's
     * texts for a case, and who switched it on. Both empty: there is no case. While set, the texts and the emails
     * about the request are not removed (src/lib/still-needed.ts). The reason is in the record of staff actions.
     */
    keptSince: timestamp("kept_since", { withTimezone: true }),
    keptBy: text("kept_by").references(() => user.id),
  },
  (t) => [check("refund_requests_kept_shape", sql`(${t.keptSince} is null) = (${t.keptBy} is null)`)],
);

/** The answer for one charge of a call, given before its money was taken. The amount itself is worked out from the call's record when the money is taken. */
export const refundRequestAnswers = pgTable(
  "refund_request_answers",
  {
    requestId: uuid("request_id")
      .notNull()
      .references(() => refundRequests.id),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id),
    /** "full" (what the record gives), "less" (at most maxCents) or "nothing". */
    choice: text("choice").notNull(),
    maxCents: integer("max_cents"),
  },
  (t) => [primaryKey({ columns: [t.requestId, t.paymentId] })],
);

/**
 * What each person's browser reported about the two connections during a call:
 * the video service's own grade (excellent, good, poor, lost), noted when the
 * person joined, at every change, and about twice a minute in between.
 *
 * It is a record of what a browser said, never proof: a person can alter or
 * hold back what their own browser sends. Removed 60 days after the call.
 */
export const qualityNotes = pgTable(
  "quality_notes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    callId: uuid("call_id")
      .notNull()
      .references(() => calls.id),
    /** Whose browser sent this note. */
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id),
    /** Whose connection it is about: the host or the customer of the call, worked out on the server. */
    aboutId: text("about_id")
      .notNull()
      .references(() => user.id),
    /** excellent, good, poor, lost or unknown. */
    grade: text("grade").notNull(),
    /** One connection of the reporter to the room. A rejoin gets a new one. */
    connectionId: text("connection_id").notNull(),
    /** The note's number in order within that connection, so late or repeated notes are put right. */
    seq: integer("seq").notNull(),
    /** When the browser saw it, on the server's clock (which the call screen follows). */
    seenAt: timestamp("seen_at", { withTimezone: true }).notNull(),
    /** When it arrived here. */
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("quality_notes_once_uq").on(t.callId, t.reporterId, t.connectionId, t.seq)],
);

/**
 * The connection grades that the video service gave Connect's own server during a call
 * (plans/77-bad-connection-refund.md). They come from the hidden member of the call, never through
 * a person's browser or phone, so neither person can change them. One line each time a grade
 * changes, and again every 30 seconds while it still holds. Removed 60 days after the call, like
 * the notes above. No account id is kept here: only "host" or "customer".
 */
export const qualityMemberGrades = pgTable(
  "quality_member_grades",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    callId: uuid("call_id")
      .notNull()
      .references(() => calls.id),
    /** Whose connection it is about: "host" or "customer", worked out on the server from the call. */
    about: text("about").notNull(),
    /** excellent, good, poor or lost. */
    grade: text("grade").notNull(),
    /** The video service's finer number beside the grade (1 to 4.5). Kept to judge the rule by real calls; no rule reads it. */
    score: real("score"),
    /** One connection of the hidden member to the room. A rejoin gets a new one. */
    memberSession: text("member_session").notNull(),
    /** The line's number in order within that connection, so a line sent twice is saved once. */
    seq: integer("seq").notNull(),
    /** When the hidden member was told, or confirmed, the grade. */
    seenAt: timestamp("seen_at", { withTimezone: true }).notNull(),
    /** When it arrived here. */
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("quality_member_grades_once_uq").on(t.callId, t.about, t.memberSession, t.seq),
    check("quality_member_grades_about", sql`${t.about} in ('host', 'customer')`),
    check("quality_member_grades_grade", sql`${t.grade} in ('excellent', 'good', 'poor', 'lost')`),
  ],
);

/**
 * Connection checks. One row each time someone starts the short "test your connection" check.
 * It holds no result: the answer never leaves the person's browser. The rows exist only so that
 * tests can be limited per person, and so that the helper can close a test room left open.
 */
export const connectionTests = pgTable(
  "connection_tests",
  {
    /** The test's own number. Its room at the video service is "check-<id>"; it is never a call's room. */
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    /** Set once the helper has confirmed the test room is gone. */
    roomClosedAt: timestamp("room_closed_at", { withTimezone: true }),
  },
  (t) => [index("connection_tests_user_idx").on(t.userId, t.startedAt), index("connection_tests_open_idx").on(t.roomClosedAt, t.startedAt)],
);

/**
 * One row each time a network did not accept Connect's own key or set-up (see `network`), for the founder's
 * warning. Until plans/106-sign-in-only.md also one row each time Connect read an account's bio for a host's proof
 * code, which is where the table's name comes from; no such row is written any more.
 */
export const bioChecks = pgTable(
  "bio_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    /**
     * "tiktok", "instagram_sign_in" and "youtube_sign_in": a sign-in at that
     * network that our own keys or set-up made fail (result "refused"), and "instagram_photo": a request for
     * a host's photo that Meta refused for the same reason (plans/29). Kept here for the founder's warning.
     * "youtube_intro": a question to YouTube about a host's intro video (plans/136-host-intro-video.md): every one
     * is written here, for the ten an hour, and one our own key made fail is "refused".
     * (Older rows: "instagram" or "youtube" for a look at a bio.)
     */
    network: text("network").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    /** Empty while the check is under way. Then: found, not_found, no_account, too_often, refused or unavailable. */
    result: text("result"),
  },
  (t) => [index("bio_checks_user_idx").on(t.userId, t.startedAt), index("bio_checks_network_idx").on(t.network, t.startedAt)],
);

/**
 * A host's photo: Connect's own copy of the profile picture of a social media account the host
 * has confirmed (plans/29), or of a picture the host uploaded (plans/35). One line for each photo. A host has at most one that is not locked;
 * a new photo is a new line with a new id, so an old address stops working.
 *
 * A locked photo ("Remove and report") is kept exactly as it is and never deleted: not by the
 * host, not when its account is removed or replaced, not when the host's account is closed.
 *
 * The bytes are in this line. Every list names the columns it reads and leaves `bytes` out; only
 * `photoFor` (src/lib/profiles/photo.ts) reads them.
 */
export const hostPhotos = pgTable(
  "host_photos",
  {
    /** Used in the photo's address: /host-photos/<id>. */
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    /** Where the picture came from: instagram, tiktok, youtube (plans/129), or upload (the person's own file, plans/35). */
    network: text("network").notNull(),
    /** The account's name and the network's own number for it, as they were in the answer that gave the picture. Both empty for an upload, and only then. */
    sourceNameKey: text("source_name_key"),
    sourceAccountId: text("source_account_id"),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    byteLength: integer("byte_length").notNull(),
    /** A fingerprint of the exact bytes of Connect's copy. */
    sha256: text("sha256").notNull(),
    bytes: bytea("bytes").notNull(),
    takenAt: timestamp("taken_at", { withTimezone: true }).notNull(),
    /** The outside service whose full check passed it, and the version of the rules it was judged by. */
    checkedBy: text("checked_by").notNull(),
    rulesVersion: text("rules_version").notNull(),
    checkDetail: text("check_detail"),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lockedBy: text("locked_by").references(() => user.id),
    /** When the report to the authorities was really made, as the founder says. */
    reportMadeAt: timestamp("report_made_at", { withTimezone: true }),
    /** The host's profile and confirmed accounts as they were at the moment of locking, as text. The host can change them afterwards; this stays. */
    lockedContext: text("locked_context"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // The database itself guarantees one photo that is not locked for each host.
    uniqueIndex("host_photos_current_uq").on(t.userId).where(sql`${t.lockedAt} is null`),
    index("host_photos_user_idx").on(t.userId),
    check("host_photos_network", sql`${t.network} in ('instagram', 'tiktok', 'youtube', 'upload')`),
    check(
      "host_photos_source",
      sql`(${t.network} = 'upload' and ${t.sourceNameKey} is null and ${t.sourceAccountId} is null) or (${t.network} <> 'upload' and ${t.sourceNameKey} is not null and ${t.sourceAccountId} is not null)`,
    ),
  ],
);

/**
 * One line for each try at taking a host's photo (plans/29), an upload included (plans/35). Used for the limit of tries, for
 * "one at a time", for stopping a try that is under way, and to remember the fingerprint of a
 * copy a checking service refused. The picture of a try is never kept here.
 *
 * `result` is empty while the try runs. Then one of:
 *   shown           the photo passed and is the host's photo now
 *   not_accepted    a checking service flagged it (the fingerprint stays, so it is refused again)
 *   refused_before  the same copy as one that was refused before; no service was asked
 *   no_picture      the network showed no such account, no picture, or another account under that name
 *   not_fetched     the network or its picture server could not be asked, or did not answer usably
 *   unusable        the file was not a picture Connect can use (too small, moving, not a picture)
 *   not_checked     no checking service could answer
 *   stopped         something was decided meanwhile (removed, account changed or closed), or it never ended
 */
export const hostPhotoTries = pgTable(
  "host_photo_tries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    network: text("network").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    /** The host's confirmed entry on that network as it was when the try started. The number is empty for an entry proven with the code. Both empty for an upload, and only then. */
    entryNameKey: text("entry_name_key"),
    entryAccountId: text("entry_account_id"),
    result: text("result"),
    /** The fingerprint of Connect's copy, once one was made. */
    sha256: text("sha256"),
    /** The service that answered, and what it said, as text. */
    checkedBy: text("checked_by"),
    detail: text("detail"),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    /**
     * Only for a try whose picture comes back with a sign-in (TikTok, plans/33): the moment the host's return
     * from the network was taken up. Set once, by the one return that may continue the try; a second request
     * for the same return finds it set and does nothing.
     */
    returnedAt: timestamp("returned_at", { withTimezone: true }),
  },
  (t) => [
    index("host_photo_tries_user_idx").on(t.userId, t.startedAt),
    index("host_photo_tries_bytes_idx").on(t.userId, t.sha256),
    index("host_photo_tries_network_idx").on(t.network, t.startedAt),
    check("host_photo_tries_network", sql`${t.network} in ('instagram', 'tiktok', 'youtube', 'upload')`),
    check(
      "host_photo_tries_entry",
      sql`(${t.network} = 'upload' and ${t.entryNameKey} is null and ${t.entryAccountId} is null) or (${t.network} <> 'upload' and ${t.entryNameKey} is not null)`,
    ),
    check(
      "host_photo_tries_result",
      sql`${t.result} is null or ${t.result} in ('shown', 'not_accepted', 'refused_before', 'no_picture', 'not_fetched', 'unusable', 'not_checked', 'stopped')`,
    ),
  ],
);

/**
 * When the always-on helper last finished a round of each kind of work.
 * The health address reads this to say whether the helper is alive.
 */
export const helperBeats = pgTable("helper_beats", {
  /** "payments": one full round of the payment work. */
  name: text("name").primaryKey(),
  at: timestamp("at", { withTimezone: true }).notNull(),
});

/**
 * The euro reference rates of one day, as the European Central Bank published them
 * (plans/182-a-hosts-own-currency.md, part 13). Only the rough "about" figure beside a price in another money
 * reads them. No charge, no line of the money record, no receipt and no refund ever does (rule 7 of that plan).
 * One row a day, written by the helper (src/lib/rates/rates.ts); the newest row is the one read.
 */
export const exchangeRates = pgTable("exchange_rates", {
  /** The day the bank's file names, not the day it was fetched: on a weekend the file still names Friday. */
  day: date("day").primaryKey(),
  /** Each money's three small letters to its units for ONE euro ("usd": 1.0695), with "eur": 1 added. */
  rates: jsonb("rates").$type<Record<string, number>>().notNull(),
  /** Where the list came from: "ecb". */
  source: text("source").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
});

/** The money record. Only ever added to: a correction is a new line, never an edit. */
export const ledgerEntries = pgTable(
  "ledger_entries",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    /** The owner is a payment, a membership month or a contribution's payment: exactly one of the three. */
    paymentId: uuid("payment_id").references(() => payments.id),
    monthId: uuid("month_id").references((): AnyPgColumn => membershipMonths.id),
    contributionPaymentId: uuid("contribution_payment_id").references((): AnyPgColumn => contributionPayments.id),
    /** customer_charge, customer_refund, platform_fee, host_share, host_transfer, payout_fee, refund_carried, hold_released, connect_cost. */
    kind: text("kind").notNull(),
    /** Positive adds, negative takes away. */
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("usd"),
    stripeRef: text("stripe_ref"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ledger_entries_payment_idx").on(t.paymentId),
    index("ledger_entries_month_idx").on(t.monthId),
    index("ledger_entries_contribution_payment_idx").on(t.contributionPaymentId),
    check("ledger_entries_one_owner", sql`num_nonnulls(${t.paymentId}, ${t.monthId}, ${t.contributionPaymentId}) = 1`),
  ],
);

/**
 * Messages from Stripe, saved as received. The ID is Stripe's own, so repeats are ignored. The text (`payload`) is
 * emptied in the write that marks a message as handled: it repeats people's details, and only a message that still
 * has to be handled is ever read again (plans/45-phone-apps/19c).
 */
export const stripeEvents = pgTable("stripe_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  payload: text("payload").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  /** Null until we have finished handling it. */
  processedAt: timestamp("processed_at", { withTimezone: true }),
});

// ---------------------------------------------------------------------------
// Memberships (plans/19-memberships.md is the rulebook; plans/20 says how this part is built).
// A member pays a host a monthly amount that is talk time with that host.
// ---------------------------------------------------------------------------

/** The one membership a host offers. */
export const membershipOffers = pgTable(
  "membership_offers",
  {
    hostId: text("host_id")
      .primaryKey()
      .references(() => user.id),
    on: boolean("on").notNull().default(false),
    /** The member price in cents per 15 minutes. Never above the host's regular price. */
    pricePer15Cents: integer("price_per_15_cents").notNull(),
    /** The money of this price, as Stripe's three small letters (plans/182, rule 3): fixed when it was written down. Old rows are US dollars. */
    currency: text("currency").notNull().default("usd"),
    /** The time included each month. */
    includedMinutes: integer("included_minutes").notNull(),
    /** Goes up with every change. An invitation and an agreement say which version they were for. */
    version: integer("version").notNull().default(1),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // (The app's lowest price: `MIN_PRICE_PER_15_CENTS`, $1.00 since 11 December 2026.)
    check("membership_offers_price", sql`${t.pricePer15Cents} >= 100`),
    check("membership_offers_minutes", sql`${t.includedMinutes} between 30 and 6000 and ${t.includedMinutes} % 30 = 0`),
  ],
);

/**
 * One host and one customer. Where it stands (status):
 *   invited   the host has invited this person; nothing is paid
 *   joining   the person pressed "Join" or "Resume" and is at the card step
 *   active    a month is held or running
 *   unpaid    the month's payment failed and is being tried again; no member time
 *   paused    no month and no payment; the member can resume without a new invitation
 *   ended     over for good; coming back needs a new invitation, which makes a new row
 *
 * "The renewal is stopped" is not a status: it is memberStoppedAt (the member cancelled),
 * hostStoppedAt (the host paused them after this month) and offerStoppedAt (the host switched her
 * membership off during the month), three separate marks. The host clears only her own; the
 * member's "Keep my membership" clears the other two.
 *
 * period and currentMonthId keep old work away from a resumed membership: period goes up at every
 * joining and resuming, and only the month in currentMonthId may change the membership's state.
 * An older month still settles its own money. The one exception is a bank dispute, which ends the
 * pair's live membership whichever month it is about.
 */
export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    status: text("status").notNull(),
    period: integer("period").notNull().default(0),
    /** The one month that may change this membership's state. No foreign key: months point here already. */
    currentMonthId: uuid("current_month_id"),
    /** The first joining; a pause and "Resume" do not change it (plans/63-three-small-decisions.md). "Member since" shows it, and "who has been there longest" counts from here. */
    since: timestamp("since", { withTimezone: true }),
    /** The member's own price and time for the next month that is written down. The price only ever goes down. */
    ownPricePer15Cents: integer("own_price_per_15_cents"),
    ownMinutes: integer("own_minutes"),
    /** The agreement that applies now (membership_agreements). No foreign key: agreements point here already. */
    agreementId: uuid("agreement_id"),
    memberStoppedAt: timestamp("member_stopped_at", { withTimezone: true }),
    hostStoppedAt: timestamp("host_stopped_at", { withTimezone: true }),
    /**
     * The host switched her membership off while this member's month was running: the renewal is
     * stopped. A mark of its own, so it is never mistaken for the member's own cancelling or the
     * host's pause. Only the member takes it back ("Keep my membership", once the membership is on again).
     */
    offerStoppedAt: timestamp("offer_stopped_at", { withTimezone: true }),
    pausedAt: timestamp("paused_at", { withTimezone: true }),
    pausedReason: text("paused_reason"),
    /**
     * The host chose this member to give way first when her calendar's hours are short (plans/191, rule 2): the end
     * of the month the choice was made for. Counts at every member's renewal from the moment it is written; a
     * renewal of this member on or after it drops the choice, and so does a resuming.
     */
    giveWayFrom: timestamp("give_way_from", { withTimezone: true }),
    /** What she wrote for the member with that choice. Said with a pause for "no room", and kept while it lasts. */
    giveWayNote: text("give_way_note"),
    /**
     * A member paused because her hours had no room is told once when there is room again (plans/191, rule 3): the
     * moment the email was written, and the moment he closed the row on his home page. Both start anew with a new
     * pause; a "Resume" that was not finished leaves them as they are.
     */
    roomBackToldAt: timestamp("room_back_told_at", { withTimezone: true }),
    roomBackClosedAt: timestamp("room_back_closed_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    /** host, admin, or the account ID of whoever caused it. */
    endedBy: text("ended_by"),
    endedReason: text("ended_reason"),
    /**
     * The few words the host sent with her own "End membership" (plans/196-a-message-when-she-ends-a-membership.md;
     * src/lib/membership/end-message.ts), as the member reads them. Null when she wrote nothing, and for every other ending.
     */
    endedNote: text("ended_note"),
    /** Set once the clean-up after an ending is finished: open payment cancelled, free money owed back, upcoming member calls cancelled. */
    cleanupDoneAt: timestamp("cleanup_done_at", { withTimezone: true }),
    /**
     * The first "Cancel within 14 days" for this membership that passed every rule (membership/fourteen-days.ts),
     * written down before anything is cancelled: the moment it was asked, and the month it was for. A later press
     * for the same month counts as made in time, so a press in time that could not be finished can always be
     * finished later (by the member, by the founder, or by the helper). It is never cleared: on an ended
     * membership it says when the member asked.
     */
    fourteenAskedAt: timestamp("fourteen_asked_at", { withTimezone: true }),
    fourteenMonthId: uuid("fourteen_month_id"),
    /** Only when the founder pressed, for a request in writing: who, and the day the request reached Connect. Both empty for the member's own press. */
    fourteenAdminId: text("fourteen_admin_id"),
    fourteenRequestDay: text("fourteen_request_day"),
    // The open invitation.
    inviteId: uuid("invite_id"),
    invitedAt: timestamp("invited_at", { withTimezone: true }),
    inviteExpiresAt: timestamp("invite_expires_at", { withTimezone: true }),
    inviteOfferVersion: integer("invite_offer_version"),
    inviteMinutes: integer("invite_minutes"),
    // The open offer of less time.
    offerId: uuid("offer_id"),
    offerMonthId: uuid("offer_month_id"),
    offeredMinutes: integer("offered_minutes"),
    offeredAt: timestamp("offered_at", { withTimezone: true }),
    /**
     * The open offer of MORE time (plans/133-offer-more-time-to-one-member.md). Fields of its own on purpose: an
     * offer of less time that is not answered pauses the member, and this one changes nothing. It is open only
     * while the month it was made in is the current one and has not ended (membership/rules.ts, moreTimeOpen),
     * whatever these fields still say. The two offers are never open together.
     */
    moreOfferId: uuid("more_offer_id"),
    moreOfferMonthId: uuid("more_offer_month_id"),
    moreOfferMinutes: integer("more_offer_minutes"),
    moreOfferedAt: timestamp("more_offered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // One live membership per host and customer. A new invitation after an ending makes a new row.
    uniqueIndex("memberships_live_pair_uq").on(t.hostId, t.customerId).where(sql`${t.status} <> 'ended'`),
    index("memberships_customer_idx").on(t.customerId),
    index("memberships_host_status_idx").on(t.hostId, t.status),
    check("memberships_status", sql`${t.status} in ('invited', 'joining', 'active', 'unpaid', 'paused', 'ended')`),
    // The request on record is whole or not there: a moment with its month, and the founder's two fields together.
    check("memberships_one_offer", sql`${t.offerId} is null or ${t.moreOfferId} is null`),
    check("memberships_fourteen_request",sql`(${t.fourteenAskedAt} is null) = (${t.fourteenMonthId} is null) and (${t.fourteenAdminId} is null) = (${t.fourteenRequestDay} is null) and (${t.fourteenAdminId} is null or ${t.fourteenAskedAt} is not null)`),
  ],
);

/** One line per invitation sent, for the limit on inviting the same person and for the record. */
export const membershipInvitations = pgTable(
  "membership_invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    membershipId: uuid("membership_id")
      .notNull()
      .references(() => memberships.id),
    inviteId: uuid("invite_id").notNull().unique(),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull(),
    /** The few words the host sent with it, if any (plans/195-invite-with-a-message.md): at most 300 characters, through the word filter of messages. */
    message: text("message"),
    /** open, accepted, declined (by the invited person), taken_back, ran_out or replaced. */
    outcome: text("outcome").notNull().default("open"),
  },
  (t) => [index("membership_invitations_pair_idx").on(t.hostId, t.customerId, t.sentAt)],
);

/** What a member agreed to, and when. Lines are only ever added. */
export const membershipAgreements = pgTable(
  "membership_agreements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    membershipId: uuid("membership_id")
      .notNull()
      .references(() => memberships.id),
    /** Made when the form was shown, so the same press twice makes one agreement. */
    requestId: uuid("request_id").notNull().unique(),
    /** joined, resumed, less_time, more_time or price_lowered. */
    kind: text("kind").notNull(),
    offerVersion: integer("offer_version").notNull(),
    pricePer15Cents: integer("price_per_15_cents").notNull(),
    /** The money of this price, as Stripe's three small letters (plans/182, rule 3): fixed when it was written down. Old rows are US dollars. */
    currency: text("currency").notNull().default("usd"),
    minutes: integer("minutes").notNull(),
    cardWordingVersion: text("card_wording_version"),
    /** The first month this applies to. */
    firstMonthNumber: integer("first_month_number").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("membership_agreements_membership_idx").on(t.membershipId),
    check("membership_agreements_kind", sql`${t.kind} in ('joined', 'resumed', 'less_time', 'more_time', 'price_lowered')`),
  ],
);

/**
 * Every card ever saved for a membership. The card in use is the one that is not retired. A
 * retired card is detached at Stripe once nothing open needs it, and only then marked removed.
 * A card that was ever retired is never taken into use again.
 */
export const membershipCards = pgTable(
  "membership_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    membershipId: uuid("membership_id")
      .notNull()
      .references(() => memberships.id),
    stripePaymentMethodId: text("stripe_payment_method_id").notNull().unique(),
    savedAt: timestamp("saved_at", { withTimezone: true }).notNull(),
    retiredAt: timestamp("retired_at", { withTimezone: true }),
    removedAt: timestamp("removed_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("membership_cards_in_use_uq").on(t.membershipId).where(sql`${t.retiredAt} is null`)],
);

/**
 * The cards a person keeps in their account for calls (plans/121-saved-cards.md): typed once at a call's card
 * step, used again for the next calls with nothing typed. The card's number never reaches Connect: only what
 * Stripe says of it. A card the person removed (`removedAt`) is used for nothing new, and is deleted at Stripe
 * (`deletedAt`) once no request or call names it. The card used first is the one with the latest `usedFirstAt`.
 */
export const savedCards = pgTable(
  "saved_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Nothing in the app ever deletes a person; the check scripts delete their own, and these lines go with them.
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    stripePaymentMethodId: text("stripe_payment_method_id").notNull().unique(),
    brand: text("brand").notNull(),
    last4: text("last4").notNull(),
    expMonth: integer("exp_month").notNull(),
    expYear: integer("exp_year").notNull(),
    /** Credit, debit or prepaid, as Stripe says; and Stripe's mark of the card number (the same for that card everywhere). */
    funding: text("funding"),
    fingerprint: text("fingerprint"),
    /** The wording the person saw when the card was saved (`CARD_CONSENT_VERSION`). */
    consentVersion: text("consent_version").notNull(),
    savedAt: timestamp("saved_at", { withTimezone: true }).notNull(),
    usedFirstAt: timestamp("used_first_at", { withTimezone: true }).notNull(),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("saved_cards_user_idx").on(t.userId)],
);

/**
 * Every card a booking ever saved, kept after the card itself is removed. A booking forgets its
 * card when it is removed; this line stays, so a membership can always tell that a card was a
 * booking's and never take it as its own.
 */
export const bookingCards = pgTable("booking_cards", {
  stripePaymentMethodId: text("stripe_payment_method_id").primaryKey(),
  // Nothing in the app ever deletes a booking; the check scripts delete their own, and these lines go with them.
  bookingId: uuid("booking_id")
    .notNull()
    .references(() => bookings.id, { onDelete: "cascade" }),
  seenAt: timestamp("seen_at", { withTimezone: true }).notNull().defaultNow(),
  removedAt: timestamp("removed_at", { withTimezone: true }),
});

/**
 * One month of a membership, written down before its payment is tried. Where it stands (status):
 *   to_pay    written down; no hold yet (the first try, or tries after a failure)
 *   held      the hold is in place; the member has their time; no money is in any place
 *   running   the whole amount is confirmed taken; the six places are filled
 *   closed    past its end: no new bookings; calls not settled yet keep their money set aside
 *   finished  nothing set aside, nothing owed back
 *   given_up  it never became money (endedHow says why)
 *
 * The six places (free, set aside, used, expired, to be paid back, paid back) always add up to
 * totalCents for a running, closed or finished month and are all zero otherwise. The database
 * itself refuses anything else. Two places that change together change in one statement.
 */
export const membershipMonths = pgTable(
  "membership_months",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    membershipId: uuid("membership_id")
      .notNull()
      .references(() => memberships.id),
    /** The membership's period this month belongs to. */
    period: integer("period").notNull(),
    number: integer("number").notNull(),
    agreementId: uuid("agreement_id")
      .notNull()
      .references(() => membershipAgreements.id),
    /** agreement:<id>, renewal:<month id> or replacement:<month id>: makes each month exist once. */
    originKey: text("origin_key").notNull().unique(),
    pricePer15Cents: integer("price_per_15_cents").notNull(),
    includedMinutes: integer("included_minutes").notNull(),
    totalCents: integer("total_cents").notNull(),
    /** The money of this price, as Stripe's three small letters (plans/182, rule 3): fixed when it was written down. Old rows are US dollars. */
    currency: text("currency").notNull().default("usd"),
    feePercentBps: integer("fee_percent_bps").notNull(),
    feeFixedCents: integer("fee_fixed_cents").notNull(),
    feeForeignCardBps: integer("fee_foreign_card_bps").notNull(),
    /**
     * The way this month is paid, fixed when it is written down like its terms (plans/78, part 5;
     * src/lib/payments/pay-way.ts): the host's country when the member's card is charged in the host's name, and
     * nothing for Connect's own way. Such a month has one payment of its own in `payments` ("member_month").
     */
    sellerCountry: text("seller_country"),
    /** The host's own Stripe account this month is paid into, written with `sellerCountry`. As `sellerAccountId` on a call's payment. */
    sellerAccountId: text("seller_account_id"),
    /** In place of `feeForeignCardBps` for a card from the European Economic Area (a host in Gibraltar); nothing where there is no such rate. */
    feeNearCardBps: integer("fee_near_card_bps"),
    status: text("status").notNull().default("to_pay"),
    /** Written before a PaymentIntent is cancelled: cancel_now, given_up, ending, card_step, no_room, hold_lost, cancelled_at_stripe or app_switch. */
    endedHow: text("ended_how"),
    /** Set when Stripe reports something that needs the founder. Such a month gives no time and nothing is tried on it. */
    problem: text("problem"),
    /** For a month started by a person at a card form: the hold must be in place by then. */
    cardStepExpiresAt: timestamp("card_step_expires_at", { withTimezone: true }),
    /**
     * Set when this month's payment was handed to a phone app's card sheet (plans/45-phone-apps/13-memberships.md,
     * decision 1): a sheet that is open on a phone can still pay after the apps' switch was turned, so the step
     * that turns the switch to a stricter position finds the payments an app has begun by this mark.
     */
    appStartedAt: timestamp("app_started_at", { withTimezone: true }),
    /** The one claim to create this month's PaymentIntent: written once, never changed. */
    intentRequestedAt: timestamp("intent_requested_at", { withTimezone: true }),
    intentRequest: text("intent_request"),
    stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
    stripeChargeId: text("stripe_charge_id"),
    cardId: uuid("card_id").references(() => membershipCards.id),
    cardCountry: text("card_country"),
    /** The bank's own time for the hold. The month starts here. */
    authorisedAt: timestamp("authorised_at", { withTimezone: true }),
    holdExpiresAt: timestamp("hold_expires_at", { withTimezone: true }),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    /** When the held money is taken if no booking takes it sooner. */
    takeAt: timestamp("take_at", { withTimezone: true }),
    takenAt: timestamp("taken_at", { withTimezone: true }),
    /** What Stripe really took. Differs from totalCents only in the case that goes to the founder. */
    takenCents: integer("taken_cents"),
    /** Numbers the saved-card tries of this month. Goes up when a try is recorded as failed. */
    try: integer("try").notNull().default(1),
    firstFailedAt: timestamp("first_failed_at", { withTimezone: true }),
    nextTryAt: timestamp("next_try_at", { withTimezone: true }),
    giveUpAt: timestamp("give_up_at", { withTimezone: true }),
    /** The bank wants the member's own approval. */
    needsAction: boolean("needs_action").notNull().default(false),
    freeCents: integer("free_cents").notNull().default(0),
    setAsideCents: integer("set_aside_cents").notNull().default(0),
    usedCents: integer("used_cents").notNull().default(0),
    expiredCents: integer("expired_cents").notNull().default(0),
    toPayBackCents: integer("to_pay_back_cents").notNull().default(0),
    paidBackCents: integer("paid_back_cents").notNull().default(0),
    /** The part of freeCents that came back because of the host. Paid back, not expired, at the month's end. */
    hostCausedCents: integer("host_caused_cents").notNull().default(0),
    /**
     * Set when the host was paused for missed calls while this month was running
     * (plans/99-host-misses-calls.md), and kept when she takes calls again. At the month's end all of its
     * free money goes back to the member's card then; none of it runs out to the host.
     */
    hostCallsPausedAt: timestamp("host_calls_paused_at", { withTimezone: true }),
    /** The month's fixed 30 cents is placed once, on the first amount that is used or expires. */
    fixedFeePlaced: boolean("fixed_fee_placed").notNull().default(false),
    /** none, open, won or lost. Open and lost freeze the month. */
    dispute: text("dispute").notNull().default("none"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("membership_months_number_uq").on(t.membershipId, t.number),
    index("membership_months_membership_idx").on(t.membershipId),
    index("membership_months_status_idx").on(t.status),
    check("membership_months_status", sql`${t.status} in ('to_pay', 'held', 'running', 'closed', 'finished', 'given_up')`),
    check("membership_months_dispute", sql`${t.dispute} in ('none', 'open', 'won', 'lost')`),
    check("membership_months_given_up_why", sql`${t.status} <> 'given_up' or ${t.endedHow} is not null`),
    check(
      "membership_months_not_negative",
      sql`${t.freeCents} >= 0 and ${t.setAsideCents} >= 0 and ${t.usedCents} >= 0 and ${t.expiredCents} >= 0 and ${t.toPayBackCents} >= 0 and ${t.paidBackCents} >= 0 and ${t.hostCausedCents} >= 0 and ${t.totalCents} > 0`,
    ),
    check(
      "membership_months_places_add_up",
      sql`(${t.status} in ('running', 'closed', 'finished') and ${t.freeCents} + ${t.setAsideCents} + ${t.usedCents} + ${t.expiredCents} + ${t.toPayBackCents} + ${t.paidBackCents} = ${t.totalCents})
        or (${t.status} in ('to_pay', 'held', 'given_up') and ${t.freeCents} + ${t.setAsideCents} + ${t.usedCents} + ${t.expiredCents} + ${t.toPayBackCents} + ${t.paidBackCents} = 0)`,
    ),
    check("membership_months_host_caused_in_free", sql`${t.hostCausedCents} <= ${t.freeCents}`),
  ],
);

/**
 * One line per pay-back OWED to a member's card from a month. Owing happens once (sourceKey names
 * the one event that owes it); the tries to send it are money actions of the month, numbered by
 * attempt. owed: not at Stripe (never tried, or the last try failed). at_stripe: Stripe accepted
 * it and has not finished. done: the money has gone back, or the founder closed it by hand (`byHand`).
 */
export const membershipRefunds = pgTable(
  "membership_refunds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    monthId: uuid("month_id")
      .notNull()
      .references(() => membershipMonths.id),
    sourceKey: text("source_key").notNull().unique(),
    amountCents: integer("amount_cents").notNull(),
    reason: text("reason").notNull(),
    /** The call's payment it came from, if any. */
    paymentId: uuid("payment_id").references(() => payments.id),
    status: text("status").notNull().default("owed"),
    attempt: integer("attempt").notNull().default(1),
    stripeRefundId: text("stripe_refund_id"),
    lastFailedAt: timestamp("last_failed_at", { withTimezone: true }),
    /**
     * For a month charged in the host's own name (plans/78, piece 5b): Stripe took this pay-back's money out of the
     * host's own Stripe account, when it accepted a try. That happens once: a try after it never asks for it again,
     * also when the pay-back itself failed at the member's bank (the money is then with Connect).
     */
    hostSideTaken: boolean("host_side_taken").notNull().default(false),
    /**
     * When the tries ended for good: Stripe took a try and then said it failed at the member's bank, or refuses every
     * refund of the charge because an earlier one failed. The line stays "owed" (the member is still owed the money),
     * it is on the founder's list "Owed by hand", and it is never sent again.
     */
    stoppedAt: timestamp("stopped_at", { withTimezone: true }),
    /**
     * How the founder closed a line whose tries had ended for good (plans/127-paid-by-hand.md), on the list "Owed by
     * hand". paid: Connect paid the member another way. not_owed: nothing is owed after all, and nothing was paid.
     * Either way the line is "done" with no refund number of Stripe's. Empty for every line Stripe paid.
     */
    byHand: text("by_hand"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    index("membership_refunds_status_idx").on(t.status),
    index("membership_refunds_month_idx").on(t.monthId),
    check("membership_refunds_status", sql`${t.status} in ('owed', 'at_stripe', 'done')`),
    check("membership_refunds_by_hand", sql`${t.byHand} is null or (${t.byHand} in ('paid', 'not_owed') and ${t.status} = 'done' and ${t.stoppedAt} is not null and ${t.stripeRefundId} is null)`),
    check("membership_refunds_amount", sql`${t.amountCents} > 0`),
  ],
);

// ---------------------------------------------------------------------------
// Projects (plans/23): a host's one project at a time, and its diary.
// ---------------------------------------------------------------------------

/**
 * A host's project. One can be running per host; the database itself refuses a second. An ended
 * project stays, with its diary, and is still readable at its own address.
 */
export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    /** running or ended. */
    status: text("status").notNull().default("running"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    /** Who ended it: host or connect. */
    endedBy: text("ended_by"),
    /**
     * The amounts she suggests for a contribution made once, in cents, separated by commas, up to
     * three. Empty: contributions made once are not offered (plans/23, choice B).
     */
    suggestedOnce: text("suggested_once").notNull().default(""),
    /** The same for a monthly contribution. */
    suggestedMonthly: text("suggested_monthly").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("projects_one_running_uq").on(t.hostId).where(sql`${t.status} = 'running'`),
    index("projects_host_idx").on(t.hostId, t.startedAt),
    check("projects_status", sql`${t.status} in ('running', 'ended')`),
    check("projects_ended_shape", sql`(${t.status} = 'running') = (${t.endedAt} is null)`),
  ],
);

/**
 * One post of a project's diary. A post the host removed, and one the founder hid, both stay as
 * lines: a report made about a post must still find what it was about.
 */
export const projectPosts = pgTable(
  "project_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    text: text("text").notNull(),
    /** Up to three YouTube addresses, one per line, each rebuilt by us from what the host typed (see youtubeLink). */
    links: text("links").notNull().default(""),
    /** Set when the host removed it. Nobody sees it after that. */
    removedAt: timestamp("removed_at", { withTimezone: true }),
    /** Set when the founder hid it. Only the host and the founder see it, marked "Hidden by Connect". */
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    hiddenBy: text("hidden_by").references(() => user.id),
    hiddenNote: text("hidden_note"),
    /**
     * When the post was told to the followers who asked, or decided not to be (plans/31). Empty until then.
     * A post written while those emails are switched off is marked at once, so nothing about it is ever sent.
     */
    announcedAt: timestamp("announced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("project_posts_project_idx").on(t.projectId, t.createdAt),
    // The few posts that are still to be announced.
    index("project_posts_to_announce_idx").on(t.createdAt).where(sql`${t.announcedAt} is null`),
  ],
);

/**
 * A picture of a diary post (plans/24). Only Connect's own copy is ever kept: a JPEG, made again
 * from what was uploaded, with everything hidden in the file left out. Its bytes are in
 * project_picture_files, apart, so that no list can fetch them by accident.
 *
 * Where it stands (state):
 *   waiting   stored; no answer that counts yet. Only the host and the founder see it.
 *   shown     passed. `level` says how far the check went: full, or nudity_only.
 *   refused   a checker flagged it. Nobody sees it, and its bytes are deleted. The host is told
 *             it was not accepted, until she clears it away. Nothing goes to the founder.
 *   removed   removed by the host or the founder. Nobody can fetch it; its bytes are deleted at once
 *             or as soon as a check that is still out has come back. The line stays.
 *   locked    "Remove and report". Its bytes and everything about it are kept and never deleted.
 *
 * `version` goes up with every decision by the founder or the host and with every change of a
 * "suspected" mark; an everyday checker's answer is written only if it has not moved meanwhile.
 * A claim (claimId, claimedUntil) lets one check of a picture run at a time.
 */
export const projectPictures = pgTable(
  "project_pictures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => projectPosts.id),
    /** The host who uploaded it. Kept here for the count of a day's uploads. */
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    byteLength: integer("byte_length").notNull(),
    /** A fingerprint of the exact bytes of Connect's copy. */
    sha256: text("sha256").notNull(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull(),
    state: text("state").notNull().default("waiting"),
    /** full or nudity_only. Set when it is shown. */
    level: text("level"),
    /** Whose answer counts: openai, azure, sightengine, own or founder. */
    checkedBy: text("checked_by"),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    /** The version of the plan's rules the answer was judged by. */
    rulesVersion: text("rules_version"),
    /** What the checker looked at and found, as text. Also kept after the picture is removed. */
    checkDetail: text("check_detail"),
    /** Set once a checker has refused these bytes, and kept when the host clears the picture away: the same bytes are refused again. */
    refusedByChecker: boolean("refused_by_checker").notNull().default(false),
    /** The check against known pictures of child abuse: not_set_up, waiting, clear or match. */
    childCheck: text("child_check").notNull().default("not_set_up"),
    /** Two marks, kept apart: the founder's own, and one that is on while a report for "someone under 18" is open on its post. */
    suspectedByFounder: boolean("suspected_by_founder").notNull().default(false),
    suspectedByReport: boolean("suspected_by_report").notNull().default(false),
    claimId: uuid("claim_id"),
    claimedUntil: timestamp("claimed_until", { withTimezone: true }),
    version: integer("version").notNull().default(0),
    tries: integer("tries").notNull().default(0),
    nextTryAt: timestamp("next_try_at", { withTimezone: true }),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    /** host or founder. */
    removedBy: text("removed_by"),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lockedBy: text("locked_by").references(() => user.id),
    /** When the report to the authorities was really made, as the founder says. */
    reportMadeAt: timestamp("report_made_at", { withTimezone: true }),
    /** The post as it was at the moment of locking, as text. */
    lockedPost: text("locked_post"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("project_pictures_post_idx").on(t.postId, t.uploadedAt),
    index("project_pictures_host_day_idx").on(t.hostId, t.uploadedAt),
    index("project_pictures_queue_idx").on(t.state, t.nextTryAt),
    index("project_pictures_bytes_idx").on(t.hostId, t.sha256),
    check("project_pictures_state", sql`${t.state} in ('waiting', 'shown', 'refused', 'removed', 'locked')`),
    check("project_pictures_level", sql`${t.level} is null or ${t.level} in ('full', 'nudity_only')`),
    check("project_pictures_shown_has_level", sql`${t.state} <> 'shown' or ${t.level} is not null`),
    check("project_pictures_child_check", sql`${t.childCheck} in ('not_set_up', 'waiting', 'clear', 'match')`),
    check("project_pictures_locked_shape", sql`(${t.state} = 'locked') = (${t.lockedAt} is not null)`),
  ],
);

/** The bytes of a picture, and nothing else. A locked picture's bytes are never deleted. */
export const projectPictureFiles = pgTable("project_picture_files", {
  pictureId: uuid("picture_id")
    .primaryKey()
    .references(() => projectPictures.id),
  bytes: bytea("bytes").notNull(),
});

/**
 * One line for each outside checking service (openai, azure, sightengine): when it last gave a
 * complete, valid answer and with which key, until when it counts as out, and since when it has a
 * fault (a broken answer or a refused key).
 */
export const pictureCheckers = pgTable("picture_checkers", {
  service: text("service").primaryKey(),
  lastGoodAt: timestamp("last_good_at", { withTimezone: true }),
  /** A fingerprint of the key that gave that answer, so "has worked" means "with the key it has now". Never the key itself. */
  lastGoodKey: text("last_good_key"),
  outUntil: timestamp("out_until", { withTimezone: true }),
  faultSince: timestamp("fault_since", { withTimezone: true }),
  faultDetail: text("fault_detail"),
  faultToldAt: timestamp("fault_told_at", { withTimezone: true }),
});


// ---------------------------------------------------------------------------
// Contributions to a project (plans/23, plans/25)
// ---------------------------------------------------------------------------

/**
 * One person's contribution to one project: made once, or every month. The money itself is in
 * contribution_payments, one line for the payment made once and one for each month.
 *
 * A tip after a call (plans/44) is kept here too, as kind "tip": it has a call and no project,
 * and its money moves exactly as a contribution made once does.
 */
export const contributions = pgTable(
  "contributions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The project it supports. Empty for a tip. */
    projectId: uuid("project_id").references(() => projects.id),
    /** For a tip: the call it says thank you for. Empty for a contribution. */
    callId: uuid("call_id").references(() => calls.id),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    contributorId: text("contributor_id")
      .notNull()
      .references(() => user.id),
    /** once, monthly or tip. */
    kind: text("kind").notNull(),
    /** What the person pays. For a tip that is the tip itself: its payment fee comes out of it (plans/117; before, it was added on top). */
    amountCents: integer("amount_cents").notNull(),
    /** The money of this price, as Stripe's three small letters (plans/182, rule 3): fixed when it was written down. Old rows are US dollars. */
    currency: text("currency").notNull().default("usd"),
    /** For a tip: what of it reaches the host, the payment fee taken off (plans/117; before, the whole tip, with the fee on top). Empty for a contribution. */
    tipCents: integer("tip_cents"),
    /** card_step, running or ended. */
    status: text("status").notNull().default("card_step"),
    /** Made when the form was shown: the same press, sent twice, is one contribution. */
    requestKey: text("request_key").notNull().unique(),
    /** For a monthly one: the moment of the first hold. Every later month's day is counted from it. */
    firstHoldAt: timestamp("first_hold_at", { withTimezone: true }),
    /** The number of the last month whose payment was written down, so no month is ever made up for. */
    lastWrittenMonth: integer("last_written_month").notNull().default(0),
    /** The numbers of months that were skipped, as JSON. */
    skippedMonths: text("skipped_months").notNull().default("[]"),
    /** Set while the founder's switch does not cover its host (plans/25, choice 13). */
    switchOffAt: timestamp("switch_off_at", { withTimezone: true }),
    /**
     * Set while one of its two accounts is paused (plans/54): a monthly contribution that has begun waits, it does
     * not end. No month is written while this stands; when it is cleared, the months whose day passed are skipped.
     */
    accountPausedAt: timestamp("account_paused_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    /** Why it ended, for the record and the email. */
    endedHow: text("ended_how"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("contributions_project_idx").on(t.projectId),
    index("contributions_host_idx").on(t.hostId),
    index("contributions_contributor_idx").on(t.contributorId),
    // One monthly contribution that is not ended for each person and project.
    uniqueIndex("contributions_one_monthly_uq").on(t.contributorId, t.projectId).where(sql`${t.kind} = 'monthly' and ${t.status} <> 'ended'`),
    index("contributions_call_idx").on(t.callId),
    // The last net behind the code's own check (tip-start.ts): for each call at most one tip that has not ended, or that was paid.
    uniqueIndex("contributions_one_tip_uq").on(t.callId).where(sql`${t.kind} = 'tip' and (${t.status} <> 'ended' or ${t.endedHow} = 'paid')`),
    check("contributions_kind", sql`${t.kind} in ('once', 'monthly', 'tip')`),
    check("contributions_status", sql`${t.status} in ('card_step', 'running', 'ended')`),
    // A contribution is $5 or more. A tip is $2 or more as paid, and what reaches the host of it (`tip_cents`) is less:
    // the payment fee comes out of the tip (plans/117-tip-fee-out-of-the-tip.md).
    check("contributions_amount", sql`${t.amountCents} <= 10000000 and ((${t.kind} = 'tip' and ${t.amountCents} >= 200 and ${t.tipCents} >= 1 and ${t.amountCents} > ${t.tipCents}) or (${t.kind} <> 'tip' and ${t.amountCents} >= 500))`),
    // A tip has a call and a tip amount and no project; a contribution has a project and neither of the two.
    check("contributions_tip_shape", sql`(${t.kind} = 'tip') = (${t.callId} is not null) and (${t.kind} = 'tip') = (${t.tipCents} is not null) and (${t.kind} = 'tip') = (${t.projectId} is null)`),
    check("contributions_ended_shape", sql`(${t.status} = 'ended') = (${t.endedAt} is not null)`),
    check("contributions_not_own", sql`${t.hostId} <> ${t.contributorId}`),
  ],
);

/** What a contributor agreed to, written when they sent the form with the box ticked. Lines are only ever added. */
export const contributionAgreements = pgTable("contribution_agreements", {
  id: uuid("id").primaryKey().defaultRandom(),
  contributionId: uuid("contribution_id")
    .notNull()
    .references(() => contributions.id),
  /** The version of the wording they saw. */
  version: text("version").notNull(),
  kind: text("kind").notNull(),
  amountCents: integer("amount_cents").notNull(),
  /** The money of this amount, as Stripe's three small letters (plans/182, rule 3). Old rows are US dollars. */
  currency: text("currency").notNull().default("usd"),
  agreedAt: timestamp("agreed_at", { withTimezone: true }).notNull(),
});

/**
 * The card saved for a monthly contribution, as membership_cards is for a membership: one in use,
 * retired when the contribution ends, removed at Stripe when nothing needs it. The line stays
 * afterwards, so the card is always known to have been a contribution's.
 */
export const contributionCards = pgTable(
  "contribution_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contributionId: uuid("contribution_id")
      .notNull()
      .references(() => contributions.id),
    stripePaymentMethodId: text("stripe_payment_method_id").notNull().unique(),
    savedAt: timestamp("saved_at", { withTimezone: true }).notNull(),
    retiredAt: timestamp("retired_at", { withTimezone: true }),
    removedAt: timestamp("removed_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("contribution_cards_in_use_uq").on(t.contributionId).where(sql`${t.retiredAt} is null`)],
);

/**
 * One payment of a contribution: the one made once, or one month's. It owns everything at Stripe
 * (its one PaymentIntent, every action, every ledger line about the contributor's card). The
 * host's share of it is a line in `payments`, written when the money is taken.
 */
export const contributionPayments = pgTable(
  "contribution_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contributionId: uuid("contribution_id")
      .notNull()
      .references(() => contributions.id),
    /** 1 for a contribution made once; the number of the month for a monthly one. */
    number: integer("number").notNull(),
    /** Makes each payment exist once. */
    originKey: text("origin_key").notNull().unique(),
    amountCents: integer("amount_cents").notNull(),
    /** The money of this price, as Stripe's three small letters (plans/182, rule 3): fixed when it was written down. Old rows are US dollars. */
    currency: text("currency").notNull().default("usd"),
    // The fee terms as they were when the payment was written down.
    feePercentBps: integer("fee_percent_bps").notNull(),
    feeFixedCents: integer("fee_fixed_cents").notNull(),
    feeForeignCardBps: integer("fee_foreign_card_bps").notNull(),
    /** In place of `feeForeignCardBps` for a card from the European Economic Area (a tip for a host in Gibraltar, plans/182, decision 12); null where there is no such rate. */
    feeNearCardBps: integer("fee_near_card_bps"),
    /**
     * The host's country when this payment is made in the host's own name (plans/78, part 4: a tip for a host in
     * one of the six countries); null for every other payment. As `sellerCountry` on a call's payment.
     */
    sellerCountry: text("seller_country"),
    /** The host's own Stripe account this payment is made into, written with `sellerCountry`. As `sellerAccountId` on a call's payment. */
    sellerAccountId: text("seller_account_id"),

    /** The claim for its one PaymentIntent: when it was asked for, and the exact request. Never reset. */
    intentRequestedAt: timestamp("intent_requested_at", { withTimezone: true }),
    intentRequest: text("intent_request"),
    /** The moment its PaymentIntent was last asked of Stripe (the first time or again). Stripe's list showing none is believed only some minutes after it. */
    intentAskedAt: timestamp("intent_asked_at", { withTimezone: true }),
    stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
    stripeChargeId: text("stripe_charge_id"),

    /** to_pay, held, taken or given_up. */
    status: text("status").notNull().default("to_pay"),
    /** Why it was given up. Set first; from that moment nothing new is asked of Stripe for it except letting it go. */
    endedHow: text("ended_how"),

    /** The bank's own time for the hold. */
    authorisedAt: timestamp("authorised_at", { withTimezone: true }),
    /** When the hold ends, by Stripe's own answer for that card. Never a guess. */
    holdExpiresAt: timestamp("hold_expires_at", { withTimezone: true }),
    /** When the money is to be taken. */
    takeAt: timestamp("take_at", { withTimezone: true }),
    /** The last moment it may still be taken: one hour before the hold ends. */
    takeBy: timestamp("take_by", { withTimezone: true }),
    /** The moment Connect had Stripe's answer that the money was taken. Kept, never changed. */
    takenAt: timestamp("taken_at", { withTimezone: true }),
    takenCents: integer("taken_cents"),

    /** The first payment's card step ends here. */
    cardStepExpiresAt: timestamp("card_step_expires_at", { withTimezone: true }),
    // The tries with the saved card, for a monthly payment after the first.
    try: integer("try").notNull().default(1),
    firstFailedAt: timestamp("first_failed_at", { withTimezone: true }),
    nextTryAt: timestamp("next_try_at", { withTimezone: true }),
    giveUpAt: timestamp("give_up_at", { withTimezone: true }),
    /** The bank wants the contributor to confirm. */
    needsAction: boolean("needs_action").notNull().default(false),
    cardId: uuid("card_id").references(() => contributionCards.id),
    cardCountry: text("card_country"),

    /** The 30-day mark of the $1,000 rule, set while the payment is still only held. It stays. */
    thirtyDayMark: boolean("thirty_day_mark").notNull().default(false),
    /** What has been refunded to the contributor's card so far. */
    refundedCents: integer("refunded_cents").notNull().default(0),
    /** none, open, won or lost. */
    dispute: text("dispute").notNull().default("none"),
    /** Goes up each time an answer from Stripe about its disputes is recorded, so an answer that was read before another was recorded is thrown away. */
    disputeVersion: integer("dispute_version").notNull().default(0),
    /** The founder's hold on the share, or release: none, held or released, with who, when and why. */
    founderHold: text("founder_hold").notNull().default("none"),
    founderBy: text("founder_by").references(() => user.id),
    founderAt: timestamp("founder_at", { withTimezone: true }),
    founderNote: text("founder_note"),
    /** Something Stripe showed that the code does not decide. For the founder's list. */
    problem: text("problem"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("contribution_payments_number_uq").on(t.contributionId, t.number),
    index("contribution_payments_status_idx").on(t.status),
    check("contribution_payments_status", sql`${t.status} in ('to_pay', 'held', 'taken', 'given_up')`),
    check("contribution_payments_dispute", sql`${t.dispute} in ('none', 'open', 'won', 'lost')`),
    check("contribution_payments_founder_hold", sql`${t.founderHold} in ('none', 'held', 'released')`),
    check("contribution_payments_given_up_why", sql`${t.status} <> 'given_up' or ${t.endedHow} is not null`),
    check("contribution_payments_taken_shape", sql`(${t.status} = 'taken') = (${t.takenAt} is not null) and (${t.takenAt} is null) = (${t.takenCents} is null)`),
    // (From $2: a tip's payment can be smaller than a contribution's. The rule on `contributions` keeps a contribution at $5 or more.)
    check("contribution_payments_amounts", sql`${t.amountCents} between 200 and 10000000 and ${t.refundedCents} >= 0 and ${t.refundedCents} <= coalesce(${t.takenCents}, 0)`),
  ],
);

/**
 * A sum that is owed back to a contributor's card: a refund the host or the founder decided, or
 * the full refund owed when a cancellation lost the race with the taking. Writing the line is what
 * makes the money owed; sending it is the helper's work, repeated until it is done.
 */
export const contributionRefunds = pgTable(
  "contribution_refunds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contributionPaymentId: uuid("contribution_payment_id")
      .notNull()
      .references(() => contributionPayments.id),
    /** Names the one event that owes it, so it exists once. */
    sourceKey: text("source_key").notNull().unique(),
    amountCents: integer("amount_cents").notNull(),
    /** host, founder or app. */
    decidedBy: text("decided_by").notNull(),
    deciderId: text("decider_id").references(() => user.id),
    reason: text("reason").notNull(),
    /** True for a refund after the share was sent: it is Connect's own money, and the host's share is not lowered. */
    connectsOwn: boolean("connects_own").notNull().default(false),
    /**
     * Written by the founder after the host's share was sent (plans/50-part-1-gifts-owed-back.md): when Stripe confirms
     * it, the share shrinks and gets a line of its own in `refunds`, and the host owes what her share lost. Never set
     * together with `connectsOwn`, which is the way such a refund was treated before.
     */
    afterCollection: boolean("after_collection").notNull().default(false),
    /**
     * When this refund was over without reaching the card: Stripe confirmed it and said later that it failed, or took
     * it and then said it failed, or refuses every refund of the charge because an earlier one failed. Only for a line
     * that is "failed". Such a line is not tried again.
     */
    failedAt: timestamp("failed_at", { withTimezone: true }),
    /** owed, at_stripe or done. */
    status: text("status").notNull().default("owed"),
    attempt: integer("attempt").notNull().default(1),
    stripeRefundId: text("stripe_refund_id"),
    lastFailedAt: timestamp("last_failed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    index("contribution_refunds_status_idx").on(t.status),
    index("contribution_refunds_payment_idx").on(t.contributionPaymentId),
    check("contribution_refunds_status", sql`${t.status} in ('owed', 'at_stripe', 'done', 'failed')`),
    check("contribution_refunds_one_way", sql`not (${t.connectsOwn} and ${t.afterCollection})`),
    check("contribution_refunds_failed_shape", sql`(${t.status} = 'failed') = (${t.failedAt} is not null)`),
    check("contribution_refunds_amount", sql`${t.amountCents} > 0`),
    check("contribution_refunds_decided_by", sql`${t.decidedBy} in ('host', 'founder', 'app')`),
  ],
);

// ---------------------------------------------------------------------------
// Suggested hosts (plans/37-suggested-hosts.md)
// ---------------------------------------------------------------------------

/**
 * One line per person and day: that day's suggestions were made. It is written also when no host
 * fitted, so the work is done once a day and not on every look. Deleted after 90 days, and with
 * the person's account.
 */
export const suggestionDays = pgTable(
  "suggestion_days",
  {
    viewerId: text("viewer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The calendar day in UTC, as "2026-11-27". */
    day: text("day").notNull(),
    /** Which rule made them (SUGGEST.ruleVersion). */
    ruleVersion: integer("rule_version").notNull(),
    madeAt: timestamp("made_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.viewerId, t.day] }), check("suggestion_days_day", sql`${t.day} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`)],
);

/**
 * The hosts suggested to a person on a day, each in its place. A host at most once a day per
 * person. `seenAt` is set when that card first really came into view on the person's screen.
 * Only the person themselves ever reads their own lines; nothing here is shown to a host.
 */
export const suggestionShows = pgTable(
  "suggestion_shows",
  {
    viewerId: text("viewer_id").notNull(),
    day: text("day").notNull(),
    /** 1 to 6. */
    place: integer("place").notNull(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** One of the places kept for the hosts seen by the fewest people. */
    kept: boolean("kept").notNull().default(false),
    seenAt: timestamp("seen_at", { withTimezone: true }),
    /** Set when the person first opened this host's page from the row (plans/41). Interest: it keeps the host coming back. */
    openedAt: timestamp("opened_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.viewerId, t.day, t.place] }),
    // A day's hosts go when the day's line goes: after 90 days, or with the person's account.
    foreignKey({ name: "suggestion_shows_day_fk", columns: [t.viewerId, t.day], foreignColumns: [suggestionDays.viewerId, suggestionDays.day] }).onDelete("cascade"),
    uniqueIndex("suggestion_shows_host_uq").on(t.viewerId, t.day, t.hostId),
    // "Seen by the fewest different people in the last seven days" reads the seen lines of a host.
    index("suggestion_shows_seen_idx").on(t.hostId, t.seenAt).where(sql`${t.seenAt} is not null`),
    check("suggestion_shows_place", sql`${t.place} between 1 and 6`),
  ],
);

/** A person hid this host from their suggestions with the X. Kept as long as the account: it is their choice. The host is never told. */
export const suggestionHides = pgTable(
  "suggestion_hides",
  {
    viewerId: text("viewer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.viewerId, t.hostId] }), check("suggestion_hides_not_self", sql`${t.viewerId} <> ${t.hostId}`)],
);

// ---------------------------------------------------------------------------
// Messages from Connect to a person, kept in the app (plans/47-bank-disputes.md).
// ---------------------------------------------------------------------------

/**
 * A short text Connect wrote to one person, shown on their "Messages" page. Each is written in
 * the same database step as the email with the same words, under the same key (see `tell` in
 * src/lib/messages/messages.ts), so the two never differ and neither is written twice.
 */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // A person's messages go with their account's row (which the app itself never deletes: closing an account keeps it).
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    /** Where in the app the person can read more or act, such as "/disputes/du_123". Empty when there is nowhere. */
    path: text("path"),
    /** Names the event and the person, so the message is written once. The email carries the same key. */
    key: text("key").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Set once the person's Messages page has shown it. */
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [index("messages_user_idx").on(t.userId, t.createdAt), index("messages_unread_idx").on(t.userId).where(sql`${t.readAt} is null`)],
);

// ---------------------------------------------------------------------------
// Bank disputes (plans/47-bank-disputes.md).
// ---------------------------------------------------------------------------

/**
 * What the app knows about one dispute at a customer's bank. The key is Stripe's own id for it.
 *
 * It belongs to exactly one of: a call's card payment, a membership's month, a contribution's
 * payment (the three owners a money action has). This row is for the people (who is told what)
 * and, in later parts of the plan, for the answer to the bank. It is NOT what the money code looks
 * at: that stays `payments.disputeOpen` and the `dispute` fields of a month and of a
 * contribution's payment.
 *
 * `stage` is "question" (a bank's question, Stripe: an inquiry) or "chargeback". A question can
 * become a chargeback on the same dispute. `outcome` is empty while the bank has not decided:
 * "won", "lost", or "closed" (ended with no decision: a question that stayed quiet).
 *
 * The row goes when the money or the person it is about is deleted. The app never deletes those
 * (their own records forbid it); only the check scripts do, with the test data they made.
 */
export const disputes = pgTable(
  "disputes",
  {
    id: text("id").primaryKey(),
    paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "cascade" }),
    monthId: uuid("month_id").references((): AnyPgColumn => membershipMonths.id, { onDelete: "cascade" }),
    contributionPaymentId: uuid("contribution_payment_id").references((): AnyPgColumn => contributionPayments.id, { onDelete: "cascade" }),
    /** Whose money it is, and who paid. Fixed when the row is first written. */
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("usd"),
    /** The bank's reason, in Stripe's word ("fraudulent", "product_not_received", ...). */
    reason: text("reason").notNull(),
    /** A dispute about a card network's rules. Fighting one costs 500 dollars, so the app never does by itself. */
    compliance: boolean("compliance").notNull().default(false),
    /** question or chargeback. */
    stage: text("stage").notNull(),
    /** Stripe's status as last read. */
    status: text("status").notNull(),
    /** When Stripe opened it. */
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
    /** The bank's deadline for an answer, when Stripe gives one. */
    dueBy: timestamp("due_by", { withTimezone: true }),
    /** The bank takes no answer to this dispute at all (Stripe writes a deadline of zero for that). */
    noAnswer: boolean("no_answer").notNull().default(false),
    /**
     * Set when a message from Stripe about this dispute came in: the helper asks Stripe about it again within
     * the minute (and clears this), instead of the message's own handling waiting for Stripe a second time.
     */
    lookAgain: boolean("look_again").notNull().default(false),

    // ---- The answer to the bank (plans/47, part 2). Everything from here to `stageHistory` belongs to the stage
    // the dispute is in: a bank's question that becomes a chargeback begins a new stage, and these start afresh.
    /** When the app first saw this stage waiting for an answer. Empty: the stage was never seen waiting. */
    stageBeganAt: timestamp("stage_began_at", { withTimezone: true }),
    /** Until when the host can choose. Empty: nobody is asked (see `planFor` in src/lib/disputes/rules.ts). */
    askUntil: timestamp("ask_until", { withTimezone: true }),
    /** fight or give_back. Empty until chosen, or until the host's time is up. */
    choice: text("choice"),
    /** host (they pressed) or silence (their time ran out, which counts as "fight"). */
    chosenAs: text("chosen_as"),
    chosenAt: timestamp("chosen_at", { withTimezone: true }),
    /**
     * What became of the answer to the bank:
     *   none        nothing was sent, and nothing is written down to be sent
     *   sending     a request is written down (`answerKind`, `answerAttempt`, `proof`) and has no reply yet
     *   proof       the app sent its proof: Stripe's reply to that very request said so
     *   given_in    the app gave in: Stripe's reply to that very request said so
     *   not_ours    the dispute stopped waiting with no request of the app written down (answered in Stripe by a person, or by Stripe itself)
     *   unknown     a request was written down, no reply came, and the dispute stopped waiting: not known who answered
     */
    answer: text("answer").notNull().default("none"),
    /** proof or give_in: what the written-down request asks of Stripe. */
    answerKind: text("answer_kind"),
    /** The number at the end of the request's label. A new number only after the one before was settled as "not sent". */
    answerAttempt: integer("answer_attempt").notNull().default(0),
    /** When the request was written down, or last refused by Stripe with a clear "no". */
    answerStartedAt: timestamp("answer_started_at", { withTimezone: true }),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    answerError: text("answer_error"),
    /** While `sending`: the exact request, as JSON. Once answered: the evidence as Stripe's reply showed it. */
    proof: text("proof"),
    /** One line (JSON) for each stage that is over: its choice and what became of its answer. */
    stageHistory: text("stage_history").notNull().default("[]"),

    /** The customer of a lost dispute may start new payments again: the founder said so (see src/lib/disputes/paying.ts). */
    payingAllowedAt: timestamp("paying_allowed_at", { withTimezone: true }),
    payingAllowedBy: text("paying_allowed_by").references(() => user.id),
    /** won, lost or closed. Empty while it is open. */
    outcome: text("outcome"),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("disputes_payment_idx").on(t.paymentId),
    index("disputes_month_idx").on(t.monthId),
    index("disputes_contribution_payment_idx").on(t.contributionPaymentId),
    index("disputes_host_idx").on(t.hostId),
    index("disputes_customer_idx").on(t.customerId),
    // The few that have not ended: what the helper's hourly look asks about.
    index("disputes_open_idx").on(t.updatedAt).where(sql`${t.outcome} is null`),
    index("disputes_look_again_idx").on(t.updatedAt).where(sql`${t.lookAgain}`),
    check("disputes_one_owner", sql`num_nonnulls(${t.paymentId}, ${t.monthId}, ${t.contributionPaymentId}) = 1`),
    check("disputes_stage", sql`${t.stage} in ('question', 'chargeback')`),
    check("disputes_outcome", sql`${t.outcome} is null or ${t.outcome} in ('won', 'lost', 'closed')`),
    check("disputes_ended_shape", sql`(${t.outcome} is null) = (${t.endedAt} is null)`),
    check("disputes_choice", sql`${t.choice} is null or ${t.choice} in ('fight', 'give_back')`),
    check("disputes_answer", sql`${t.answer} in ('none', 'sending', 'proof', 'given_in', 'not_ours', 'unknown')`),
  ],
);

export type Message = typeof messages.$inferSelect;
export type Dispute = typeof disputes.$inferSelect;

/**
 * A share that is taken back from a host after a lost bank dispute (plans/47-bank-disputes.md,
 * part 3). The host had collected their share of a payment; the bank then took the payment back
 * from Connect. One row for a dispute and a share: the host is told, 14 days pass, and the app
 * asks Stripe to take the amount back out of the transfer that carried it.
 */
export const hostDebts = pgTable(
  "host_debts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /**
     * What it comes from: a lost bank dispute, or a refund Connect gave after the host had collected. Exactly one of
     * the two is set.
     */
    disputeId: text("dispute_id").references(() => disputes.id, { onDelete: "cascade" }),
    refundId: uuid("refund_id").references(() => refunds.id, { onDelete: "cascade" }),
    /** The share: the payment whose transfer carried the money to the host. */
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /**
     * Stripe's transfer the amount is taken back out of. Empty for a share that went whole to a refund the host gave
     * out of her earnings (plans/210): nothing was transferred for it, and all of it comes out of her next payments.
     */
    stripeTransferId: text("stripe_transfer_id"),
    /** What is (or was) taken back out of that transfer. Once the take-back is due, without `toEarnCents`. */
    amountCents: integer("amount_cents").notNull(),
    /**
     * The part that comes out of her next payments instead (plans/210, part D): moved here from `amountCents` on the
     * day the take-back is due, as far as its share had carried a refund of hers and its own transfer has no room.
     * Kept back as a row in `earnings_set_asides` with this take-back's id.
     */
    toEarnCents: integer("to_earn_cents").notNull().default(0),
    /** Of `toEarnCents`: what her payments have really paid (their transfers went through). */
    earnedCents: integer("earned_cents").notNull().default(0),
    currency: text("currency").notNull().default("usd"),
    /** What the amount was worked out from, as it was read then (JSON): what was sent, what the bank disputed of what was left of the charge, what was left of the transfer. */
    basis: text("basis").notNull().default("{}"),
    /**
     * told: the host has their notice. objected: the host said it is wrong; nothing is taken until
     * the founder has decided. answered: the founder answered the objection and it is taken after
     * all. cancelled: called off (by the founder, or because the bank decided the other way after
     * all). taking: Stripe is being asked. taken: done. nothing: looked at, and nothing is owed for
     * this share (kept so that Stripe is not asked again every pass). waiting: written down and told, and never
     * taken by the app (the Host Agreement was not in force for that payment); the founder settles it. settled:
     * the founder settled it with the host outside the app.
     */
    status: text("status").notNull().default("told"),
    toldAt: timestamp("told_at", { withTimezone: true }).notNull(),
    /**
     * From when it is taken: 14 days after the notice email was handed to the sending service
     * (plans/46-part-3-money-owed.md, decision 6). Empty until that is known, and emptied again
     * when the email turns out not to have arrived. After an answered objection: no earlier than
     * the first due day, and no earlier than 3 days after the answer was sent.
     */
    dueAt: timestamp("due_at", { withTimezone: true }),
    /** The due day the first notice gave, kept when an objection empties `dueAt`. */
    firstDueAt: timestamp("first_due_at", { withTimezone: true }),
    /** The email that carries the notice: the days count from its sending. */
    noticeEmailId: uuid("notice_email_id").references(() => emailOutbox.id, { onDelete: "set null" }),
    /** Set while the notice (or the answer) has not arrived and the founder was told so: the pages say it. Emptied when all is well again. */
    noticeProblemToldAt: timestamp("notice_problem_told_at", { withTimezone: true }),
    /** The emails the founder has been told about (their numbers, separated by spaces; "no-notice" or "no-answer" where there is no email at all): each once, however long it lasts. */
    noticeProblemsTold: text("notice_problems_told").notNull().default(""),
    /** "I think this is wrong": when, and the host's own words (or the founder's note of an objection that came by email). */
    objectedAt: timestamp("objected_at", { withTimezone: true }),
    objection: text("objection"),
    /** The founder's written answer when it is taken after all, the email that carries it, and who answered. */
    answer: text("answer"),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    answerEmailId: uuid("answer_email_id").references(() => emailOutbox.id, { onDelete: "set null" }),
    answeredBy: text("answered_by").references(() => user.id),
    stripeReversalId: text("stripe_reversal_id"),
    takenAt: timestamp("taken_at", { withTimezone: true }),
    /** The last "no" from Stripe, and when; and the first one since the last success, for telling the founder after 30 days. */
    refusal: text("refusal"),
    refusedAt: timestamp("refused_at", { withTimezone: true }),
    firstRefusedAt: timestamp("first_refused_at", { withTimezone: true }),
    founderToldAt: timestamp("founder_told_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    /** The admin who called it off. Empty when the app did (the bank decided the other way). */
    cancelledBy: text("cancelled_by").references(() => user.id),
    /** Settled outside the app: what the host paid back (the rest was let go), and the founder's note of how. */
    repaidCents: integer("repaid_cents"),
    settledNote: text("settled_note"),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    /**
     * For a refund's take-back: Stripe's time for the charge (the nearest record of the bank's hold), and the version
     * of the Host Agreement that was in force and accepted by then. Empty version: it waits for the founder.
     */
    chargeAt: timestamp("charge_at", { withTimezone: true }),
    agreementVersion: text("agreement_version"),
    /**
     * Taken, paid back or waived, and then the cause fell away (the bank decided the other way; the refund failed
     * at Stripe after all): the founder and the host were told then, once.
     */
    leftoverToldAt: timestamp("leftover_told_at", { withTimezone: true }),
    /** What the books hold as Connect's cost for this take-back (a waiver, or the part let go when it was settled). Taken off again if the cause falls away. */
    costBookedCents: integer("cost_booked_cents").notNull().default(0),
    /** Of what was owed: what a reversal the founder made by hand at Stripe covered, as the founder recorded it. `amountCents` is what is then still owed. */
    byHandCents: integer("by_hand_cents").notNull().default(0),
    /** Taken by a reversal made by hand on top of a take-back that was already paid: the host paid twice, and Connect owes this back to her. */
    overpaidCents: integer("overpaid_cents").notNull().default(0),
    /** Of what she paid for this take-back: what the founder has already been told to give back, because less turned out to be owed. Not told a second time when the whole of it falls away later. */
    excessToldCents: integer("excess_told_cents").notNull().default(0),
    /** Held because a reversal was made by hand on its transfer and nobody has said what it was for: when the founder was told. */
    handToldAt: timestamp("hand_told_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("host_debts_dispute_payment_uq").on(t.disputeId, t.paymentId),
    uniqueIndex("host_debts_refund_payment_uq").on(t.refundId, t.paymentId),
    check("host_debts_one_cause", sql`num_nonnulls(${t.disputeId}, ${t.refundId}) = 1`),
    index("host_debts_payment_idx").on(t.paymentId),
    index("host_debts_host_idx").on(t.hostId),
    index("host_debts_due_idx").on(t.dueAt).where(sql`${t.status} in ('told', 'answered')`),
    // A report about an email looks for the take-back whose notice or answer it is.
    index("host_debts_notice_email_idx").on(t.noticeEmailId),
    index("host_debts_answer_email_idx").on(t.answerEmailId),
    check("host_debts_status", sql`${t.status} in ('told', 'objected', 'answered', 'cancelled', 'taking', 'taken', 'nothing', 'waiting', 'settled')`),
    check("host_debts_amount", sql`${t.amountCents} >= 0`),
  ],
);

/**
 * Money a person at Connect has to pay somebody by hand (plans/45-phone-apps/19b-settling-money.md, the fourth
 * revision). A plain list of things to do: the app moves no money for these, works nothing out and matches nothing.
 *
 * One line is written by the step that already works the amount out and emails the founder "this one needs you", in
 * that same database step, under a key of the event, the person and the reason: so the step run twice, or two admins
 * getting two emails, still give one line. The founder closes each line with one button and a note. While a line that
 * names a person is not closed, that person's details are kept (part 19c).
 */
export const owedByHand = pgTable(
  "owed_by_hand",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Who is owed. */
    personId: text("person_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /**
     * taken_on_top: a reversal made by hand took it from a host on top of a take-back that had ended.
     * fell_away: she had paid it back for a take-back whose cause then fell away (the bank decided the other way, or
     * the refund failed after all). share_not_sent: her share of a payment that was never sent to her, because she
     * collected while a refund that later failed had made it smaller. taken_too_much: too much was taken for a later
     * refund. refund_failed: a customer's refund that failed at Stripe, and is not tried again.
     * objection_in_time: taken from a host although her objection had arrived before; to look at, and to give back if
     * she is right (the amount is what was taken, not what is owed). taken_from_own_account: a host paid in her own
     * name: a refund that then failed at the customer's bank had taken her part out of her own Stripe account, and
     * Stripe did not put it back (pricing.ts, shortInOwnAccountCents).
     */
    reason: text("reason").notNull(),
    /** The amount as the app told it to the founder, to read. Nothing is worked out from it. */
    amountCents: integer("amount_cents").notNull(),
    /**
     * The money of that amount (plans/182): a line can stand without a payment, a take-back or a refund beside
     * it, so it carries its own. Old rows are US dollars.
     */
    currency: text("currency").notNull().default("usd"),
    /** What it is about: the share's payment, and the take-back or the refund where there is one. */
    paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "cascade" }),
    debtId: uuid("debt_id").references(() => hostDebts.id, { onDelete: "cascade" }),
    refundId: uuid("refund_id").references(() => refunds.id, { onDelete: "cascade" }),
    /** The event, the person and the reason: each such amount is on the list once. */
    key: text("key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Closed by the founder: when, by whom, and the note ("paid by bank transfer on 3 December", or "nothing is owed"). */
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closedBy: text("closed_by").references(() => user.id),
    closedNote: text("closed_note"),
  },
  (t) => [
    uniqueIndex("owed_by_hand_key_uq").on(t.key),
    // The open lines of one person: what part 19c asks before it removes that person's details.
    index("owed_by_hand_open_idx").on(t.personId).where(sql`${t.closedAt} is null`),
    check("owed_by_hand_reason", sql`${t.reason} in ('taken_on_top', 'fell_away', 'share_not_sent', 'taken_too_much', 'refund_failed', 'objection_in_time', 'taken_from_own_account')`),
    check("owed_by_hand_amount", sql`${t.amountCents} >= 0`),
  ],
);

/**
 * What the founder said a reversal was for that somebody made by hand at Stripe on a host's transfer
 * (plans/46-part-3-money-owed.md). One reversal can pay several take-backs, so each line counts a part of it. While a
 * reversal has a part that no line counts, the app takes nothing more from that transfer by itself: it cannot know
 * whether that part already paid a take-back.
 */
export const handReversalCounts = pgTable(
  "hand_reversal_counts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Stripe's number of the reversal, and of the transfer it took from. */
    stripeReversalId: text("stripe_reversal_id").notNull(),
    stripeTransferId: text("stripe_transfer_id").notNull(),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),
    /**
     * paid: it paid (part of) a take-back that was open. twice: it was for a take-back that had already been paid,
     * so the host paid twice and is owed it back. other: it had nothing to do with a take-back.
     */
    kind: text("kind").notNull(),
    debtId: uuid("debt_id").references(() => hostDebts.id, { onDelete: "set null" }),
    /** The part of the reversal this line counts. */
    cents: integer("cents").notNull(),
    decidedBy: text("decided_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("hand_reversal_counts_reversal_idx").on(t.stripeReversalId),
    index("hand_reversal_counts_payment_idx").on(t.paymentId),
    check("hand_reversal_counts_kind", sql`${t.kind} in ('paid', 'twice', 'other')`),
    check("hand_reversal_counts_cents", sql`${t.cents} > 0`),
  ],
);

// ---------------------------------------------------------------------------
// Conversations between a host and a customer (plans/49-messaging.md).
//
// Not the `messages` table above: that one holds what Connect itself writes to a person.
// ---------------------------------------------------------------------------

/**
 * One conversation per pair of "this host, this customer". Two people who are each other's hosts
 * have two, one for each direction, because the rules differ by who is the host. Who is the host
 * is always read from this row, never from what a browser sends.
 *
 * The row is never deleted: it holds the customer's switch and the number of the last message, so
 * a number is never used twice, also after old messages are gone.
 */
export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id),
    /** The number of the last message ever written here. It only goes up. */
    lastNumber: integer("last_number").notNull().default(0),
    /** The highest message number each of the two has been shown, as their own browser said. Each only goes up. */
    hostShownNumber: integer("host_shown_number").notNull().default(0),
    customerShownNumber: integer("customer_shown_number").notNull().default(0),
    /** When the host last wrote. Her message gives the customer 7 days to answer (decision 7). */
    hostLastWroteAt: timestamp("host_last_wrote_at", { withTimezone: true }),
    /** When anyone last wrote: the order of the list on "Messages". */
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    /** Set while the customer has switched this host off between calls (decision 13). */
    customerMutedAt: timestamp("customer_muted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("conversations_pair_uq").on(t.hostId, t.customerId),
    index("conversations_customer_idx").on(t.customerId),
    check("conversations_two_people", sql`${t.hostId} <> ${t.customerId}`),
  ],
);

/**
 * One message of a conversation: plain text, up to 2,000 characters. Its number, not its time, is
 * what "new" is measured by; it is given under the conversation's lock. Deleted 12 months after it
 * was sent (part 2 of the plan).
 */
export const conversationMessages = pgTable(
  "conversation_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id),
    number: integer("number").notNull(),
    senderId: text("sender_id")
      .notNull()
      .references(() => user.id),
    body: text("body").notNull(),
    /** The once-only key of the press, made by the browser: the same press sent twice makes one message. */
    sendKey: text("send_key").notNull(),
    /** True when the host sent it outside a call with no message of hers in the 7 days before (decision 18). */
    woke: boolean("woke").notNull().default(false),
    /** The moment the sending step read the clock, after its locks. Never the database's own "now". */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("conversation_messages_number_uq").on(t.conversationId, t.number),
    uniqueIndex("conversation_messages_key_uq").on(t.conversationId, t.senderId, t.sendKey),
    // The limits count one person's messages over all their conversations.
    index("conversation_messages_sender_idx").on(t.senderId, t.createdAt),
    check("conversation_messages_body", sql`char_length(${t.body}) between 1 and 2000`),
    check("conversation_messages_number", sql`${t.number} > 0`),
  ],
);

/**
 * What is kept with a report that was made from a message (plans/49-messaging.md, decisions 23
 * and 24): the reported message and a fixed stretch around it, as they were at that moment.
 *
 * A table of its own, and not `reports.snapshot`, on purpose: the founder's list of reports
 * reads every open report whole, and these words must reach the founder only through the step
 * that writes the look down first (`keptMessagesFor` in src/lib/safety/kept-messages.ts). It
 * belongs to the report and is not touched when the messages themselves are deleted after 12
 * months.
 */
export const reportConversations = pgTable("report_conversations", {
  reportId: uuid("report_id")
    .primaryKey()
    .references(() => reports.id),
  conversationId: uuid("conversation_id")
    .notNull()
    .references(() => conversations.id),
  /** The number of the message the report was made from. */
  reportedNumber: integer("reported_number").notNull(),
  /** How many messages are kept here. */
  keptCount: integer("kept_count").notNull(),
  /** How many older messages that still existed were left out. */
  olderLeftOut: integer("older_left_out").notNull().default(0),
  /** The kept messages, oldest first, as text (JSON): each with its number, its writer, its time and its exact words. */
  messages: text("messages").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
/**
 * The one picture a reporter may add to a report after it is sent (plans/62-stand-in-hosts.md, part 2,
 * decisions 13 to 16): Connect's own clean copy of it, for staff only. One for each report, which is what
 * the key says. It goes with its report, and is deleted 6 months after the report is closed
 * (`deleteOldReportPictures` in src/lib/safety/report-picture.ts, run by the hourly clean-up),
 * or later while something about the same call is still open (src/lib/still-needed.ts).
 */
export const reportPictures = pgTable("report_pictures", {
  reportId: uuid("report_id")
    .primaryKey()
    .references(() => reports.id, { onDelete: "cascade" }),
  /** Who sent it: always the report's own reporter. */
  uploadedBy: text("uploaded_by")
    .notNull()
    .references(() => user.id),
  bytes: bytea("bytes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * The face check before a call (plans/62-stand-in-hosts.md, part 4): one line for each check of a host who has
 * an open report "Someone else took my call". Who, which call, how it came out, and when. Nothing else is kept:
 * no picture, no measurement of a face, no score, and not Amazon's number for the check.
 *
 *   passed   Amazon found a live person whose face matches her ID picture at Stripe: she may enter this call.
 *   failed   it did not: after a few of these she cannot enter this call.
 *   by_eye   no check by machine was made for this call: she is based in the EU or the UK and said no. She may
 *            enter, and staff were asked to compare by eye.
 *
 * The id of a line is the number its try was given when it started, so a try is counted once.
 */
export const faceChecks = pgTable(
  "face_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    /** The call the check was made for. None for a check she started from her own pages, to lift a hold (plans/179, part 3). */
    callId: uuid("call_id").references(() => calls.id, { onDelete: "cascade" }),
    outcome: text("outcome").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("face_checks_call_idx").on(t.callId, t.userId), check("face_checks_outcome", sql`${t.outcome} in ('passed', 'failed', 'by_eye')`)],
);

// ---------------------------------------------------------------------------
// A host's new videos shown as posts (plans/103-new-videos-as-posts.md).
// ---------------------------------------------------------------------------

/**
 * One line for each confirmed account whose new videos Connect shows as posts: at most one per host and network.
 * It is written in the step that proves the account (the slide is on from that moment, the founder's decision of
 * 8 December 2026), and deleted, with its posts, when the account is removed or replaced.
 *
 * `accountKey` is the network's own lasting number for the account (a YouTube channel's "UC…" number), taken from
 * the very answer that proved the account. A name can pass to another person; the number cannot. Videos are only
 * ever read by this number, and a video is only taken when the network says it belongs to it.
 * `nameKey` is the account's name at that proof: a source counts only while the host's confirmed account on that
 * network still has this name (so a source can never outlive the account it was proven for).
 */
export const postSources = pgTable(
  "post_sources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    /** youtube today; instagram and tiktok with their parts of the plan. */
    network: text("network").notNull(),
    accountKey: text("account_key").notNull(),
    nameKey: text("name_key").notNull(),
    /** The host's slide "Show my new videos on Connect". */
    isOn: boolean("is_on").notNull().default(true),
    /** Videos published after this moment are new; at the first look her newest few are taken as well. */
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    /** The last look that got an answer from the network, and when the next one is due. Empty: never looked. */
    lookedAt: timestamp("looked_at", { withTimezone: true }),
    nextLookAt: timestamp("next_look_at", { withTimezone: true }).notNull().defaultNow(),
    /** Since when every look has failed. Emptied by the first look that works. */
    failingSince: timestamp("failing_since", { withTimezone: true }),
    /**
     * YouTube's own message for a new video (part 4). When Google's hub was last asked to send this
     * channel's messages, and until when the hub said it will. Empty: never asked, or never agreed.
     */
    pushAskedAt: timestamp("push_asked_at", { withTimezone: true }),
    pushUntil: timestamp("push_until", { withTimezone: true }),
    /** Video numbers that messages named and the helper has not asked YouTube about yet. A hint, never more. */
    hinted: text("hinted").array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("post_sources_user_network_uq").on(t.userId, t.network),
    // One host per account at a network: a channel is never read for two hosts.
    uniqueIndex("post_sources_account_uq").on(t.network, t.accountKey),
    index("post_sources_due_idx").on(t.nextLookAt),
  ],
);

/**
 * One line for each video of a source. Connect keeps no video and no picture: only which video it is, its title,
 * when it was published, and where the post stands. The line goes with its source.
 *
 * `state`:
 *   shown    everyone who can see her page sees it
 *   hidden   she pressed "Hide": nobody but her sees it
 *   held     found, but not shown, because its title holds a word the message filter refuses; looked at again
 *            every time her channel's list is read
 */
export const networkPosts = pgTable(
  "network_posts",
  {
    /** Used in the post's own addresses: /posts/<id>/picture. */
    id: uuid("id").primaryKey().defaultRandom(),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => postSources.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    network: text("network").notNull(),
    /** The network's own number of the video. Its web address and its player's address are built from it. */
    itemKey: text("item_key").notNull(),
    /** The title, cut short. Shown as plain words, never as a link. */
    words: text("words").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    state: text("state").notNull().default("shown"),
    /** The last time the network confirmed this video. A line that cannot be confirmed for 30 days is deleted. */
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /**
     * Post results (plans/161-post-results.md): how often the post was on a screen in the home feed, how often her
     * name on it was pressed, how many requests for a call followed such a press within 30 minutes, and how many of
     * those came from someone who had never asked her before. Counted in the post's first 7 days. Four numbers: no
     * names and no days. Only the host herself is ever shown them.
     */
    resultViews: integer("result_views").notNull().default(0),
    resultOpens: integer("result_opens").notNull().default(0),
    resultRequests: integer("result_requests").notNull().default(0),
    resultNewRequests: integer("result_new_requests").notNull().default(0),
  },
  (t) => [
    uniqueIndex("network_posts_item_uq").on(t.network, t.itemKey),
    index("network_posts_host_idx").on(t.userId, t.publishedAt),
    index("network_posts_source_idx").on(t.sourceId),
    check("network_posts_state", sql`${t.state} in ('shown', 'hidden', 'held')`),
  ],
);

/**
 * A video that Connect itself took down (the founder's "Hide"). Only the network and the video's number are kept,
 * so that it is never taken again, whatever the host switches off and on. Deleting the line allows it again.
 */
export const postRefusals = pgTable(
  "post_refusals",
  {
    network: text("network").notNull(),
    itemKey: text("item_key").notNull(),
    /** The account ID of the person on staff who took it down. Not tied to the account: the line must outlive it. */
    by: text("by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.network, t.itemKey] })],
);

/**
 * A short text post a host wrote on her own page (plans/144-text-posts-by-hosts.md). Plain words, checked before
 * they are saved; never changed afterwards. Deleted at once when her account is closed.
 *
 * `state`:
 *   shown       everyone who can see her page sees it
 *   waiting     hidden by three reports until the founder has looked (part 2 of the plan)
 *   withdrawn   she deleted it while a report about it was open: out of sight, kept for the founder (part 2)
 *   cleared     shown, and the founder has looked at it ("Restore")
 *   taken_down  the founder took it down: only she sees it, greyed, with the founder's few words
 */
export const textPosts = pgTable(
  "text_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The host who wrote it. */
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    /** Up to 500 characters. Shown as plain words, never as a link. */
    words: text("words").notNull(),
    state: text("state").notNull().default("shown"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** The founder's last decision on this post: who, when, and at "Take down" the few words she reads. */
    decidedBy: text("decided_by").references(() => user.id),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedNote: text("decided_note"),
    /** Post results (plans/161-post-results.md): the four numbers a video has too (`networkPosts`). */
    resultViews: integer("result_views").notNull().default(0),
    resultOpens: integer("result_opens").notNull().default(0),
    resultRequests: integer("result_requests").notNull().default(0),
    resultNewRequests: integer("result_new_requests").notNull().default(0),
  },
  (t) => [index("text_posts_host_idx").on(t.userId, t.createdAt), check("text_posts_state", sql`${t.state} in ('shown', 'waiting', 'withdrawn', 'cleared', 'taken_down')`)],
);

/**
 * The last post of a host whose name a person pressed in their home feed (plans/161-post-results.md, R3): "Ben,
 * Maya, post B, 6:02 PM". One line per person and host; a new press replaces it. A request Ben sends Maya within 30
 * minutes of the press counts for that post. This is the one place where a person and a post stand together, and
 * only for that long: the helper's clean-up deletes a line once it is older than 30 minutes (src/lib/retention.ts).
 *
 * `postId` is tied to no table: the post is a video or a text post (`text`), and a note about a post that is gone
 * since simply counts for nothing.
 */
export const postPresses = pgTable(
  "post_presses",
  {
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    postId: uuid("post_id").notNull(),
    /** True for a text post, false for a video. */
    text: boolean("text").notNull(),
    pressedAt: timestamp("pressed_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.customerId, t.hostId] }), index("post_presses_pressed_idx").on(t.pressedAt)],
);

/**
 * Post results, part 5 (plans/161-post-results.md): how many of the requests sent to a host on one day came from a
 * post. "Maya, 12 December: 3." No names and no post: the graph of her requests draws that part of the day's bar in
 * a second colour. The day is a day on her own clock, kept with the time zone it was counted in: only numbers
 * counted in the zone she has now are shown. Deleted by the hourly clean-up after 35 days, and when her account is
 * closed.
 */
export const postRequestDays = pgTable(
  "post_request_days",
  {
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The calendar day on her own clock, as "2026-12-12". */
    day: text("day").notNull(),
    /** The time zone that day was counted in. */
    timeZone: text("time_zone").notNull(),
    requests: integer("requests").notNull(),
  },
  (t) => [primaryKey({ columns: [t.hostId, t.day] }), check("post_request_days_day", sql`${t.day} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`)],
);

/**
 * Each change of a host's own price (plans/161-post-results.md, part 5, F20): the moment, the price per 15 minutes
 * before and after, and the call length the words on her graph are said for ("$50.00 → $60.00 for 30 minutes").
 * Hers alone: nothing about a customer. Deleted by the hourly clean-up after 35 days, and when her account is closed.
 */
export const hostPriceChanges = pgTable(
  "host_price_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull(),
    wasPer15Cents: integer("was_per_15_cents").notNull(),
    nowPer15Cents: integer("now_per_15_cents").notNull(),
    /** The money both prices are in (plans/182). A change of the money itself is not a line here. Old rows are US dollars. */
    currency: text("currency").notNull().default("usd"),
    /** The length a customer sees chosen first on her page at that moment, in minutes. */
    lengthMinutes: integer("length_minutes").notNull(),
  },
  (t) => [index("host_price_changes_host_idx").on(t.hostId, t.changedAt)],
);

// ---------------------------------------------------------------------------
// A connected calendar (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md)
// ---------------------------------------------------------------------------

/**
 * A person's connected calendar: one row for a person who pressed "Connect Google Calendar" and allowed it on
 * Google's screen. One connection for each person. The helper's calendar round writes the person's booked calls
 * into the calendar named here, and nothing is ever read from it.
 *
 * The address of the outside account is not kept: the calendar permission does not hand it to us.
 */
export const calendarConnections = pgTable(
  "calendar_connections",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    /**
     * Which service: "google", "microsoft" (Outlook), or "apple": a subscription in Apple's Calendar (part 5 of the
     * plan), which has no calendar of ours and no key. For it `calendar_id` is the fingerprint of the secret in
     * the subscribed web address, `locked_key` is empty, and `key_used_at` is when Apple last fetched the list.
     */
    service: text("service").notNull(),
    /** The calendar we made there and write into: its number at the service. Never another calendar of the person's. */
    calendarId: text("calendar_id").notNull(),
    /**
     * The lasting key the service gave us to write later, locked: it cannot be read without a secret that is not
     * in the database (src/lib/calendar/key-lock.ts). Never logged, locked or not.
     */
    lockedKey: text("locked_key").notNull(),
    connectedAt: timestamp("connected_at", { withTimezone: true }).notNull().defaultNow(),
    /**
     * Since when the connection no longer works: the service refused the key, or our calendar is gone there.
     * Empty while it works. From this moment the person's emails carry calendar files again, and the round asks
     * the service nothing for them.
     */
    stoppedAt: timestamp("stopped_at", { withTimezone: true }),
    /**
     * When the lasting key was last used. Microsoft's key runs out when it is not used for 90 days, so the round
     * uses a key that rested for a month once (src/lib/calendar/round.ts). Empty for a connection from before this.
     */
    keyUsedAt: timestamp("key_used_at", { withTimezone: true }),
  },
  (t) => [check("calendar_connections_service", sql`${t.service} in ('google', 'microsoft', 'apple')`)],
);

/**
 * The entry we wrote into a person's connected calendar for one call: one row for each call and person. It holds
 * the entry's number at the service and the start we wrote, so the helper's round knows what to move and what to
 * remove. A row stays when the person deleted the entry at the service themselves: it is what keeps the round
 * from putting the entry back.
 */
export const calendarEntries = pgTable(
  "calendar_entries",
  {
    callId: uuid("call_id")
      .notNull()
      .references(() => calls.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The entry's number at the service. We choose it ourselves, from the call and the person. */
    entryId: text("entry_id").notNull(),
    /** The start the entry was last written with. Another start on the call means the entry is to be moved. */
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    /**
     * When the service said the entry is there. The row is written BEFORE the service is asked, with this empty:
     * an answer that got lost then leaves a row that says "asked, not known", and the round asks again (or, if
     * the call was cancelled meanwhile, takes the entry out). Without the row a lost answer would be forgotten.
     */
    writtenAt: timestamp("written_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.callId, t.userId] }), index("calendar_entries_user_idx").on(t.userId)],
);

/**
 * A try at connecting a calendar that was started in the phone app (decision 7 of the plan's overview). The
 * phone's browser sheet has no sign-in of ours, so the try itself says who it is for: the random value the service
 * hands back is looked up here by its fingerprint. A try is used once, and counts for ten minutes. `result` is
 * what the app is told when it asks what the try came to: "connected", "refused" (the person said no at the
 * service) or "failed".
 */
export const calendarConnectTries = pgTable(
  "calendar_connect_tries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Fingerprint of the random value the service sends back. The value itself is kept nowhere. */
    stateHash: text("state_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** When somebody came back from the service with the value: only the first return counts. */
    returnedAt: timestamp("returned_at", { withTimezone: true }),
    result: text("result"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("calendar_connect_tries_state_uq").on(t.stateHash), index("calendar_connect_tries_user_idx").on(t.userId)],
);
export type CalendarConnection = typeof calendarConnections.$inferSelect;
export type CalendarEntryRow = typeof calendarEntries.$inferSelect;
export type TextPost = typeof textPosts.$inferSelect;
export type PostSource = typeof postSources.$inferSelect;
export type NetworkPost = typeof networkPosts.$inferSelect;
export type ReportConversation = typeof reportConversations.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type ConversationMessage = typeof conversationMessages.$inferSelect;
export type HandReversalCount = typeof handReversalCounts.$inferSelect;
export type HostDebt = typeof hostDebts.$inferSelect;
export type OwedByHand = typeof owedByHand.$inferSelect;
export type Collection = typeof collections.$inferSelect;
export type UncollectedTry = typeof uncollectedTries.$inferSelect;
export type EarningsSetAside = typeof earningsSetAsides.$inferSelect;
export type PayoutReturn = typeof payoutReturns.$inferSelect;
export type Call = typeof calls.$inferSelect;
export type Follow = typeof follows.$inferSelect;
export type TimeWait = typeof timeWaits.$inferSelect;
export type Contribution = typeof contributions.$inferSelect;
export type ContributionPayment = typeof contributionPayments.$inferSelect;
export type ContributionRefund = typeof contributionRefunds.$inferSelect;
export type ContributionCard = typeof contributionCards.$inferSelect;
export type ProjectPicture = typeof projectPictures.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type ProjectPost = typeof projectPosts.$inferSelect;

export type Booking = typeof bookings.$inferSelect;
export type KeptTime = typeof keptTimes.$inferSelect;
export type TimeProposal = typeof timeProposals.$inferSelect;
export type HostCalendar = typeof hostCalendars.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type CallExtension = typeof callExtensions.$inferSelect;
export type Refund = typeof refunds.$inferSelect;
export type RefundRequest = typeof refundRequests.$inferSelect;
export type QualityMemberGrade = typeof qualityMemberGrades.$inferSelect;
export type MembershipOffer = typeof membershipOffers.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type MembershipMonth = typeof membershipMonths.$inferSelect;
export type MembershipRefund = typeof membershipRefunds.$inferSelect;
export type MembershipCard = typeof membershipCards.$inferSelect;
export type SavedCard = typeof savedCards.$inferSelect;
export type AttendanceEvent = typeof attendanceEvents.$inferSelect;
