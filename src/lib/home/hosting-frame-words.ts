/**
 * The frame of "Hosting", as the website's page and the phone apps' screen say it (the area "hosting",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3c): the head of the page with its links, the list
 * "Getting started", where a profile stands, what applying answers with, and the rows of the apps' screen that
 * lead to its other screens.
 *
 * Not here: the title "Hosting" (the top bar's word, ./frame-words.ts); "Save" and "Something went wrong. …" (the
 * Following page's words, ./following-words.ts); "Confirm who I am" (a host's page, ./host-words.ts); what a host
 * AGREES to when she applies, the tick and the seller question (the area "host-terms", which only the server
 * says); the profile form, the two rules, her accounts and her photo, which move with their own pieces. The jump
 * links "Membership" and "Project" are never in this area: the phone apps carry it, and the stores do not allow
 * those words there.
 *
 * Sentences only. In this folder, importing only from it, because the phone app reads it too.
 */
import { partsOf, say } from "./say";

export const HOSTING_FRAME_WORDS = {
  // The head of the website's page.
  requests: "Requests for calls",
  hours: "Available hours (and call lengths)",
  testConnection: "Test my connection",
  /** What a screen reader calls the row of links that jump to the page's parts. */
  jumpRow: "On this page",
  jumpLead: "On this page:",
  jump: {
    profile: "Profile",
    social: "Social accounts",
    photo: "Photo",
    paid: "Getting paid",
    cancelling: "Cancelling rule",
    whoCanAsk: "Who can ask",
  },
  /**
   * Said to a paused account. The website draws the marked words as a link; the phone apps say the sentence
   * without them (`withoutStretches`), so it must read whole without what stands between the marks.
   */
  paused: "Your account is paused, so nobody can ask you for a call at the moment, whatever is set up below. <why>Why, and what to do</why>",

  // "Getting started".
  startTitle: "Getting started",
  // One sentence (the founder, 24 December 2026): the ID check's own line in the list says when it is needed.
  startIntro: "People can ask you for a call once these steps are done.",
  /**
   * The steps, each as it reads when it is done and while it is still to do. `{n}`: the step's place in the list.
   * `<sr>`: what only a screen reader is told. `<go>`: the link to where the step is done. The phone apps show a
   * tick or a ring in place of the first and buttons under the list in place of the second, and say the sentence
   * without those two stretches: it must read whole without them.
   */
  steps: {
    profile: {
      done: "<sr>Done:</sr> {n}. Fill in your profile.",
      toDo: "<sr>To do:</sr> {n}. Fill in your profile. <go>My host profile</go>",
    },
    account: {
      done: "<sr>Done:</sr> {n}. Prove one Instagram, TikTok or YouTube account.",
      toDo: "<sr>To do:</sr> {n}. Prove one Instagram, TikTok or YouTube account. <go>My social media accounts</go>",
      /** Before her profile is sent there is nowhere to go yet, and the line under it says so. */
      toDoLater: "<sr>To do:</sr> {n}. Prove one Instagram, TikTok or YouTube account.",
      later: "You can do this once your profile is sent (step 1).",
    },
    // No person approves a page (plans/62-stand-in-hosts.md, decisions 24 and 27): it goes live once one account is proven.
    approval: {
      done: "<sr>Done:</sr> {n}. Your page goes live.",
      toDo: "<sr>To do:</sr> {n}. Your page goes live.",
      notes: {
        noProfile: "This happens by itself after steps 1 and 2.",
        underage: "Your page is not shown, because your ID check gave an age under 18. Contact support if that is wrong.",
        provenPaused: "Step 2 is done. Your page goes live when your account is no longer paused.",
        proven: "Step 2 is done. If your page is not live in a few minutes, contact support.",
        notProven: "It goes live by itself once you have proven one Instagram, TikTok or YouTube account (step 2).",
        declined: "Your page was not approved. Contact support if you think this is a mistake.",
        suspended: "Your page is suspended. Contact support if you think this is a mistake.",
      },
    },
    identity: {
      done: "<sr>Done:</sr> {n}. Confirm who you are, with a photo of your ID and a selfie. You need this to accept a call.",
      toDo: "<sr>To do:</sr> {n}. Confirm who you are, with a photo of your ID and a selfie. You need this to accept a call. <go>Start the check</go>",
      note: "You can do it now, so you can accept your first request right away.",
    },
    payouts: {
      done: "<sr>Done:</sr> {n}. Set up payouts, so you can be paid for calls.",
      toDo: "<sr>To do:</sr> {n}. Set up payouts, so you can be paid for calls. <go>Getting paid</go>",
    },
    // The sentence keeps the everyday word; its link has the page's name (plans/75-easier-to-use.md, choice S).
    calendar: {
      done: "<sr>Done:</sr> {n}. Set up your calendar: your time zone, the call lengths you offer, and your hours.",
      toDo: "<sr>To do:</sr> {n}. Set up your calendar: your time zone, the call lengths you offer, and your hours. <go>Available hours</go>",
    },
  },
  /** Under the payouts step in the phone apps, whose reading does not ask Stripe afresh. */
  payoutsLastKnown: "This shows what {app} last knew about your payout account.",
  /** In the phone apps, for a step whose screen the app does not have yet. */
  onWebsite: 'This is done on {app}\'s website for now, under "Hosting".',

  // Someone who is not a host yet.
  applyIntro:
    "Fill this in to become a host. Your page goes live by itself once you have proven one Instagram, TikTok or YouTube account. Nobody at {app} has to approve it. Before you accept your first call, you confirm who you are with a photo of your ID and a selfie.",
  /**
   * Added for someone who connected an account as a customer, for their photo
   * (plans/129-customers-connect-accounts.md): until now it was shown to nobody, and a host's accounts are public.
   */
  applyConnected: "The accounts you have connected and your photo will be shown on your page.",

  // What applying, and the box of a host who still owed an answer, answer with.
  applied: "Your host profile is saved. Your page goes live by itself once you have proven one Instagram, TikTok or YouTube account.",
  /** In place of the sentence above for someone who had connected an account before: their page is live already. */
  appliedLive: "Your host profile is saved.",
  boxSaved: "Thank you. That is saved.",

  // Where a profile stands.
  pending: "Your page is not public yet. It goes live by itself once you have proven one Instagram, TikTok or YouTube account.",
  // A declined page stays declined until staff change it: an edit no longer sends it back for another look (plans/62-stand-in-hosts.md, decision 26).
  declined: "Your profile was not approved and is not public. Contact support if you think this is a mistake.",
  suspended: "Your profile has been suspended and is not public. Contact support if you think this is a mistake.",
  approvedHidden: "Your page is ready, but hidden by you. Nobody can find it.",
  /** Her page's address follows, as a link. */
  approvedPublic: "Your page is public:",
  /** On the website. `{reason}`: what a person at the company typed when the profile was declined or suspended. */
  reason: "The reason: {reason}",
  /** In the phone apps, in place of that reason (plans/45-phone-apps/14-becoming-a-host.md, decision 6a). */
  reasonElsewhere: "The reason is in the email we sent you, and on the website.",

  /** What only the phone apps' Hosting screen says: its headings, and the rows that lead to its other screens. */
  app: {
    /** The button under "Getting started" for the payouts step. */
    startPayouts: "Getting paid",
    /** The button under "Getting started" for the calendar step, and the row further down. */
    hours: "Available hours",
    profileTitle: "My host profile",
    /** Under where her profile stands: her name, her address here, her country. */
    profileLine: "{name} · My {app} address: /h/{handle} · {country}",
    changeProfile: "Change my profile",
    apply: "Apply to host",
    /** Opens the website's page "Become a host". */
    aboutHosting: "About hosting",
    noAccounts: "None yet.",
    accounts: "My accounts",
    howToConnect: "How to connect an account",
    aboutPhoto: "About my photo",
    changePhoto: "Change or remove my photo",
    choosePhoto: "Choose a photo",
    payouts: "Getting paid: my payout account",
    earnings: "My earnings",
  },
} as const;

export type HostingFrameWords = typeof HOSTING_FRAME_WORDS;
type StepWords = HostingFrameWords["steps"];

/** What "Getting started" is worked out from. All of it is already stored. */
export type StartFacts = {
  /** null: no profile yet. */
  status: string | null;
  identityPassed: boolean;
  /**
   * One account is confirmed: an Instagram, TikTok or YouTube account, by signing in there (`countsForLive` in profiles.ts).
   */
  proven: boolean;
  /** Her account is paused: the one thing besides the proven account that keeps a page from going live. */
  paused?: boolean;
  /** Her ID check gave an age under 18 and she has not passed one: her page is not shown. */
  underage?: boolean;
  /** Her price is above zero, so she needs a payout account. */
  paid: boolean;
  payoutsReady: boolean;
  hasHours: boolean;
};

export type StartKey = "profile" | "identity" | "account" | "approval" | "payouts" | "calendar";

/** One step as planned: whether it is done, its two readings as they stand in the words object, and the line under it. */
export type PlannedStep = { key: StartKey; done: boolean; sentences: { done: string; toDo: string }; note?: string };

/**
 * "Getting started": what a new host has to do before her first call, in order.
 *
 * No person approves a page (plans/62-stand-in-hosts.md, decisions 24 and 27): it goes live once one account is
 * proven, and the third line says so. Its key stays "approval", which the phone app already knows. The identity
 * check comes after that (plans/82-id-check-before-the-first-call.md): her page may be live and people may ask
 * her before it, and she needs it to accept a call.
 */
export function startPlan(facts: StartFacts, steps: StepWords): PlannedStep[] {
  const has = facts.status !== null;
  const notes = steps.approval.notes;
  const approvalNote = !has
    ? notes.noProfile
    : facts.status === "pending"
      ? facts.underage
        ? notes.underage
        : facts.proven
          ? facts.paused
            ? notes.provenPaused
            : notes.proven
          : notes.notProven
      : facts.status === "declined"
        ? notes.declined
        : facts.status === "suspended"
          ? notes.suspended
          : undefined;
  return [
    { key: "profile", done: has, sentences: steps.profile },
    { key: "account", done: facts.proven, ...(has ? { sentences: steps.account } : { sentences: { done: steps.account.done, toDo: steps.account.toDoLater }, note: steps.account.later }) },
    { key: "approval", done: facts.status === "approved", sentences: steps.approval, note: approvalNote },
    { key: "identity", done: facts.identityPassed, sentences: steps.identity, note: steps.identity.note },
    ...(facts.paid ? [{ key: "payouts" as const, done: facts.payoutsReady, sentences: steps.payouts }] : []),
    { key: "calendar", done: facts.hasHours, sentences: steps.calendar },
  ];
}

/** One step as it is read: `said` is the whole sentence of its reading, counted, with its marks left in for whoever draws it. */
export type StartReading = { key: StartKey; done: boolean; said: string; note?: string };

/** The list as it is read, in the reader's language: each step's own reading, counted from 1. */
export function startReadings(facts: StartFacts, steps: StepWords, language: string): StartReading[] {
  return startPlan(facts, steps).map((step, index) => ({ key: step.key, done: step.done, said: say(step.done ? step.sentences.done : step.sentences.toDo, { n: index + 1 }, language), ...(step.note === undefined ? {} : { note: step.note }) }));
}

/**
 * A sentence without the stretches a screen draws in another way: the words between the named marks are left
 * out, the other marks' words stay, and the spaces around the gaps close.
 */
export function withoutStretches(sentence: string, marks: readonly string[]): string {
  return partsOf(sentence)
    .map((part) => (typeof part === "string" ? part : marks.includes(part.mark) ? "" : part.text))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

/** A step's reading as the phone apps say it, after their tick or ring: "1. Fill in your profile." */
export const startLine = (said: string): string => withoutStretches(said, ["sr", "go"]);
