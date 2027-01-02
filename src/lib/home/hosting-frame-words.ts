/**
 * The frame of "Hosting", as the website's page and the phone apps' screen say it (the area "hosting",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3c): the head of the page with its links, the list
 * "Getting started", what applying answers with, and the rows of the apps' screen that lead to its other screens.
 *
 * Not here: the title "Hosting" (the top bar's word, ./frame-words.ts); "Save" and "Something went wrong. …" (the
 * Following page's words, ./following-words.ts); "Verify who I am" (the request box's word, ./booking-words.ts);
 * what a host AGREES to when she applies, the tick and the seller question (the area "host-terms", which only the
 * server says); "My host profile" with where a profile stands, its form and the two rules (the area
 * "host-profile", ./host-profile-words.ts); her accounts (the area "accounts", ./accounts-words.ts); her photo,
 * which moves with its own piece. "Membership" and "Project" are never in this area: the phone
 * apps carry it, and the stores do not allow those words there.
 *
 * Sentences only. In this folder, importing only from it, because the phone app reads it too.
 */
import { partsOf, say } from "./say";

export const HOSTING_FRAME_WORDS = {
  // The head of the website's page.
  requests: "Requests for calls",
  hours: "Available hours (and call lengths)",
  testConnection: "Test my connection",
  /**
   * The name of the row "Earnings" on the website's Hosting page: her payout account and her earnings. It was
   * "Getting paid" until 1 January 2027, when the founder chose the word Uber, Lyft and Airbnb use. (It is kept
   * under `jump` from the row of links "On this page:" that jumped to the page's parts and is gone: the founder,
   * 25 December 2026.) The apps have two screens for the two things: `app.payouts` and `app.earnings`.
   */
  jump: {
    paid: "Earnings",
  },
  /**
   * Said to a paused account. The website draws the marked words as a link; the phone apps say the sentence
   * without them (`withoutStretches`), so it must read whole without what stands between the marks.
   */
  paused: "Your account is paused, so nobody can ask you for a call at the moment, whatever is set up below. <why>Why, and what to do</why>",

  // "Getting started": two lines (plans/176-two-steps-to-start.md; the founder, 25 December 2026: "there are too many steps").
  // (No sentence above the two: "You need step 2 to accept a call." read "as if you don't need step 1"; the founder,
  // 25 December 2026.)
  startTitle: "Getting started",
  /**
   * The two steps, each as it reads when it is done and while it is still to do. `{n}`: the step's place in the
   * list. `<sr>`: what only a screen reader is told; the phone apps show a tick or a ring in its place and say the
   * sentence without that stretch, so it must read whole without it.
   *
   * What is still missing in step 1 has a link each under the line, and the links' words are the names those
   * places already have ("My host profile", her accounts' title, "Available hours"): a sentence stands once.
   */
  steps: {
    page: {
      done: "<sr>Done:</sr> {n}. Set up your page: your profile, your price, your hours, and one Instagram, TikTok or YouTube account.",
      toDo: "<sr>To do:</sr> {n}. Set up your page: your profile, your price, your hours, and one Instagram, TikTok or YouTube account.",
      // No person approves a page (plans/62-stand-in-hosts.md, decisions 24 and 27): it goes live once her profile is
      // sent and one account is proven. Under the line only while something keeps her page from showing.
      notes: {
        underage: "Your page is not shown, because your ID check gave an age under 18. Contact support if that is wrong.",
        paused: "Your page goes live when your account is no longer paused.",
        notLive: "If your page is not live in a few minutes, contact support.",
        declined: "Your page was not approved. Contact support if you think this is a mistake.",
        suspended: "Your page is suspended. Contact support if you think this is a mistake.",
      },
    },
    accept: {
      done: "<sr>Done:</sr> {n}. Confirm who you are and set up how you get paid with Stripe.",
      toDo: "<sr>To do:</sr> {n}. Confirm who you are and set up how you get paid with Stripe.",
      // A host whose price is zero (none can be set today, a few old test hosts have one) needs no payout account.
      idOnlyDone: "<sr>Done:</sr> {n}. Confirm who you are.",
      idOnlyToDo: "<sr>To do:</sr> {n}. Confirm who you are.",
    },
  },
  /**
   * The three large steps of starting out (plans/180-three-large-steps.md; the names are the founder's,
   * 26 December 2026): on "Create my account" for someone who pressed "Start" on "Become a host", and in "Getting
   * started" on the Hosting page, where they stand in the place of the two sentences above. The first step's name
   * is the sign-up page's title, "Create my account" (the area "sign-in"); a host who needs no payout account
   * reads "Verify who I am" as her third (the ID page's name, the area "booking"): a sentence stands once.
   */
  three: {
    page: "Set up my profile",
    accept: "Verify who I am and set up payouts",
    /** A step as it is read. `{step}`: its name. `<sr>`: what only a screen reader is told, in place of the tick or the ring. */
    done: "<sr>Done:</sr> {step}",
    toDo: "<sr>To do:</sr> {step}",
  },
  /**
   * The small screens of `/start` (plans/181-steps-on-their-own-pages.md): steps 2 and 3 on pages of their own. The
   * names of the screens, and what is theirs alone. "Set up my profile" and the third step's name are the steps'
   * own (above); "Continue" is the sign-in pages' word, "Back" the phone apps': a sentence stands once.
   */
  screens: {
    price: "My price",
    address: "My page's address",
    /** The heading says whose it is, and one short line under it says what it is for. Both are the founder's own words (28 December 2026). */
    account: "Connect and verify my accounts",
    accountWhy: "So your followers know it's really you.",
    /**
     * The screen that ends step 2 (the founder, 27 December 2026): her page's address, to look at and to share right
     * there. Since 28 December 2026 it does not say "live" (the founder: "not a good way of saying it"), and the
     * address itself is the link to her page, in place of a button "Look at my page".
     */
    live: "My page is ready:",
    /** Beside her photo on "Connect and verify my accounts", once she has an account (the founder, same day). */
    changePhoto: "Change photo",
    hours: "My available hours",
    zone: "My time zone",
    /** Under the one button of step 3: she can do it later, and is taken to her Hosting page. */
    later: "Do this later",
  },
  /**
   * The one button for the ID check and the payout set-up together (plans/176, part 3): Stripe's ID check opens at
   * once, and Stripe's payout form after it. When one of the two is done already the button does only the other,
   * and reads as that one's own button does ("Verify who I am", the page's name, the area "booking"; "Set up payouts", the
   * area "payouts").
   */
  startBoth: "Confirm my ID and set up payouts",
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

  /**
   * What only the phone apps' Hosting screen says: the rows that lead to its other screens. (The card "My host
   * profile" is the area "host-profile", the card of her accounts the area "accounts".)
   */
  app: {
    /** The button under "Getting started" for the calendar step, and the row further down. */
    hours: "Available hours",
    apply: "Apply to host",
    /** Opens the website's page "Become a host". */
    aboutHosting: "About hosting",
    aboutPhoto: "About my photo",
    changePhoto: "Change or remove my photo",
    choosePhoto: "Choose a photo",
    /** The row that leads to her payout account, and that screen's heading ("Getting paid: my payout account" until 1 January 2027). */
    payouts: "My payout account",
    /** Her earnings: the apps' row and screen, and the name emails and sentences send her to. On the website it is the row's own name (`jump.paid`): the box inside has no heading. A translation gives both keys the same word. */
    earnings: "Earnings",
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
  /** Any hours, also hours for members only. */
  hasHours: boolean;
};

export type StartKey = "page" | "accept";
/** What step 1 still lacks, in the order the links stand. Her accounts and her hours come after her profile: before it there is nowhere to go for them. */
export type StartMissing = "profile" | "account" | "calendar";
/** Which of the two things of step 2 are still open. */
export type StartOpen = { identity: boolean; payouts: boolean };

/** One step as planned: whether it is done, its two readings as they stand in the words object, and the line under it. */
export type PlannedStep = { key: StartKey; done: boolean; sentences: { done: string; toDo: string }; note?: string; missing?: StartMissing[]; open?: StartOpen };

/**
 * "Getting started": what a new host does, in two steps (plans/176-two-steps-to-start.md, part 1).
 *
 * Step 1 is her page: her profile (with her price), one proven account, and hours. Her page goes live by itself
 * once her profile is sent and one account is proven (plans/62-stand-in-hosts.md, decisions 24 and 27), also before
 * she has hours; from then on people can ask her for any time she opens. Step 2 is what she needs to ACCEPT: the
 * identity check (plans/82-id-check-before-the-first-call.md) and, for a host who charges, a payout account Stripe
 * has approved. People can ask her before step 2 (plans/176, part 2).
 */
export function startPlan(facts: StartFacts, steps: StepWords): PlannedStep[] {
  const has = facts.status !== null;
  const notes = steps.page.notes;
  // Only while something keeps her page from showing, and never about what the links under the line already say.
  const note =
    // (Someone with no profile whose ID check gave an age under 18 cannot make one: the line says why nothing leads on.)
    facts.status === null
      ? facts.underage
        ? notes.underage
        : undefined
      : facts.status === "pending"
      ? facts.underage
        ? notes.underage
        : facts.proven
          ? facts.paused
            ? notes.paused
            : notes.notLive
          : undefined
      : facts.status === "declined"
        ? notes.declined
        : facts.status === "suspended"
          ? notes.suspended
          : undefined;
  const missing: StartMissing[] = !has ? ["profile"] : [...(facts.hasHours ? [] : ["calendar" as const]), ...(facts.proven ? [] : ["account" as const])];
  const paid = needsPayouts(facts);
  const open: StartOpen = { identity: !facts.identityPassed, payouts: paid && !facts.payoutsReady };
  return [
    { key: "page", done: missing.length === 0, sentences: steps.page, missing, ...(note === undefined ? {} : { note }) },
    { key: "accept", done: !open.identity && !open.payouts, sentences: paid ? steps.accept : { done: steps.accept.idOnlyDone, toDo: steps.accept.idOnlyToDo }, open },
  ];
}

/**
 * Whether she needs a payout account. Someone with no profile yet has no price yet, and will have one (no price of
 * zero can be set): the step then names both the ID check and the payouts.
 */
export const needsPayouts = (facts: Pick<StartFacts, "status" | "paid">): boolean => facts.paid || facts.status === null;

/**
 * The three large steps of starting out (plans/180-three-large-steps.md): "Create my account", then the two steps
 * of `startPlan`. "done": finished. "now": the one she is on, which is the first that is not finished. "later":
 * one to come.
 *
 * `plan`: the two steps as planned; null for someone who is still making her account (the sign-up form, "Check
 * your email", the welcome step). Anyone with a plan has an account, so the first step is finished.
 */
export type ThreeKey = "account" | StartKey;
export type ThreeState = "done" | "now" | "later";
export type ThreeStep = { key: ThreeKey; state: ThreeState };
export function threeSteps(plan: ReadonlyArray<{ key: StartKey; done: boolean }> | null): ThreeStep[] {
  if (plan === null) return [{ key: "account", state: "now" }, { key: "page", state: "later" }, { key: "accept", state: "later" }];
  const on = plan.find((step) => !step.done)?.key;
  return [{ key: "account", state: "done" }, ...plan.map((step): ThreeStep => ({ key: step.key, state: step.done ? "done" : step.key === on ? "now" : "later" }))];
}

/** One of the three as it is read: `said` is its name in the sentence of its state, the marks left in for whoever draws it. */
export type ThreeReading = ThreeStep & { said: string };
export function threeReadings(steps: readonly ThreeStep[], names: Record<ThreeKey, string>, sentences: { done: string; toDo: string }, language: string): ThreeReading[] {
  return steps.map((step) => ({ ...step, said: say(step.state === "done" ? sentences.done : sentences.toDo, { step: names[step.key] }, language) }));
}

/**
 * Whether the list is still shown: until both steps are done and her page is showing. While her page is kept from
 * showing (not approved yet, declined, suspended) the list stays, with the sentence that says why.
 */
export function startShown(facts: StartFacts, plan: ReadonlyArray<{ done: boolean }>): boolean {
  return !(plan.every((step) => step.done) && facts.status === "approved");
}

/**
 * Which button stands under step 2, and wherever she cannot accept yet (plans/176, part 3): "both" starts the ID
 * check and leads on to the payout form, "identity" and "payouts" do the one that is left. Null when no button
 * helps: nothing is open, or only an ID check that is already under way or has no tries left (the line that says
 * so stands there instead, `idNeededWith` in src/lib/safety/identity-words.ts).
 *
 * `idStand`: where she stands with the check ("to_do": none started, or the last one did not go through).
 */
export type StartButton = "both" | "identity" | "payouts";
export function startButtonFor(idStand: "passed" | "pending" | "age_refused" | "no_tries" | "to_do", payoutsOpen: boolean): StartButton | null {
  if (idStand === "to_do") return payoutsOpen ? "both" : "identity";
  return payoutsOpen ? "payouts" : null;
}

/** One step as it is read: `said` is the whole sentence of its reading, counted, with its marks left in for whoever draws it. */
export type StartReading = { key: StartKey; done: boolean; said: string; note?: string; missing?: StartMissing[]; open?: StartOpen };

/** The list as it is read, in the reader's language: each step's own reading, counted from 1. */
export function startReadings(facts: StartFacts, steps: StepWords, language: string): StartReading[] {
  return startPlan(facts, steps).map(({ sentences, ...step }, index) => ({ ...step, said: say(step.done ? sentences.done : sentences.toDo, { n: index + 1 }, language) }));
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

/** A step's reading as the phone apps say it, after their tick or ring: "2. Confirm who you are and set up how you get paid with Stripe." */
export const startLine = (said: string): string => withoutStretches(said, ["sr"]);
