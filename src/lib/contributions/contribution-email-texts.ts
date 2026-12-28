/**
 * The emails about a contribution and about a tip, put together from their sentences in the RECEIVER's language
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5i). The sentences are in
 * ./contribution-email-words.ts; who receives an email, and in which language, is read in ./emails.ts.
 *
 * Each function here writes one email: its subject and its text. A text is the greeting, the paragraphs and the
 * last lines, with an empty line between them; a paragraph is one or more whole sentences, one after the other as
 * the receiver's language writes that. In English every email is to the letter what ./emails.ts wrote before
 * there were languages (./emails.test.ts holds each of them).
 *
 * What is put INTO a sentence follows that sentence: a moment, the name of a page or a button, and the stand-in
 * for a project without a name are written in the receiver's language once the sentence is translated, and in
 * English while it still waits, so that no sentence is half one language and half another.
 *
 * The functions read nothing from the database. (The file a moment is written in opens it, so a test of this file
 * stands in for "@/db".)
 */
import { ACCOUNT_WEB_WORDS } from "@/lib/account/account-web-words";
import type { EmailFrame } from "@/lib/email-frame-words";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { insideSaid, sentenceLanguage } from "@/lib/home/day-names";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import type { Language } from "@/lib/home/languages";
import { gapIn } from "@/lib/home/row-gap";
import { say } from "@/lib/home/say";
import { momentInSentence } from "@/lib/moment-written";
import { CONTRIBUTION_EMAIL as PLAIN, CONTRIBUTION_EMAIL_TERMS as TERMS, type ContributionEmailTerms, type ContributionEmailWords } from "./contribution-email-words";
import { CONTRIBUTION_WORDS, type ContributionWords } from "./contribution-words";
import type { TIP_TERMS_WORDS } from "./tip-terms-words";
import { agreementBoxQuoted, type ContributionTermsSaid } from "./wording";

const money = moneyText;

/**
 * The words of these emails in one receiver's language: the two areas of their own, the frame every email shares,
 * and the sentences that stand once, in another area (`shared`; `contributionEmailSaid` in ./emails.ts says which
 * area each is from).
 */
export type ContributionEmailSaid = {
  own: ContributionEmailWords;
  terms: ContributionEmailTerms;
  /** "Hi Sam," and the last lines (the area "email-frame"). */
  frame: Pick<EmailFrame, "hi" | "footer">;
  shared: {
    /** How two sentences follow one another in one paragraph. */
    row: string;
    /** The names an email points to: the account page, its list of contributions, and the button that stops one. */
    account: string;
    projects: string;
    stop: string;
    /** "No further month is held or taken." */
    noFurtherMonth: string;
    /** Why a contribution or a payment ended, where the contribution's own page says the same. */
    why: Pick<ContributionWords["why"], "cancelled" | "stopped" | "holdLost" | "givenUp" | "neverAgain" | "dispute" | "other">;
    /** "A payment fee of {fee} comes out of it, and {host} receives {reaches}.": one of the terms a tip is agreed with. */
    feeOut: (typeof TIP_TERMS_WORDS)["feeOut"];
    /** "Nothing was charged.": what became of a payment, as a membership's receipt says it. */
    nothingCharged: string;
  };
  /** What a person agreed to before they contributed: today's box is quoted from it. */
  box: ContributionTermsSaid;
  language: Language;
};

/** An email as it is written to the outbox. */
export type Mail = { subject: string; text: string };

/** Who an email is for: their name for the greeting, and the time zone a moment is written in. */
type Receiver = { name: string; timeZone: string | null };

/** What every email here is put together with. */
function pen(said: ContributionEmailSaid) {
  const { own, language } = said;
  const gap = gapIn(said.shared.row);
  return {
    /** The sentences of one paragraph, one after the other. */
    row: (...sentences: string[]): string => sentences.join(gap),
    /** The whole text: the greeting, the paragraphs, the last lines. */
    text: (to: Receiver, paragraphs: string[]): string => `${[said.frame.hi(to.name), ...paragraphs, said.frame.footer()].join("\n\n")}\n`,
    /** A project's name inside one sentence, or its stand-in in that sentence's language. `sentence`: as the receiver's words have it; `english`: the same entry of the English object. */
    project: (name: string | null, sentence: string, english: string): string => name ?? (sentenceLanguage(sentence, english, language) === language ? own.theirProject : PLAIN.theirProject),
    /** The name of a page or a button inside one sentence, in that sentence's language. */
    label: (inWords: string, inEnglish: string, sentence: string, english: string): string => insideSaid({ said: inWords, english: inEnglish }, sentence, english, language),
    /** A moment inside one sentence: in the receiver's time zone, in that sentence's language. */
    when: (to: Receiver, moment: Date, sentence: string, english: string): string => momentInSentence(to, moment, sentence, english, language),
  };
}

/**
 * A monthly contribution has begun: the box the person ticked, what a contribution is, and how to stop.
 *
 * `box`: the amount and the version of the wording they agreed to (./wording.ts says in which language an older
 * version is quoted).
 */
export function agreedEmail(said: ContributionEmailSaid, given: { giver: Receiver; hostName: string; projectName: string | null; amountCents: number; box: { amountCents: number; version: string | undefined }; url: string }): Mail {
  const { own, terms, shared, language } = said;
  const { row, text, project, label } = pen(said);
  const host = given.hostName;
  return {
    subject: say(terms.agreedSubject, { host, amount: money(given.amountCents) }, language),
    text: text(given.giver, [
      own.ticked,
      say(own.boxQuoted, { box: agreementBoxQuoted(given.box.amountCents, given.box.version, said.box) }, language),
      say(terms.supports, { host, project: project(given.projectName, terms.supports, TERMS.supports) }, language),
      terms.noReward,
      terms.beforeEachMonth,
      row(
        say(
          terms.toStop,
          {
            account: label(shared.account, FRAME_WORDS.account, terms.toStop, TERMS.toStop),
            projects: label(shared.projects, ACCOUNT_WEB_WORDS.projectsTitle, terms.toStop, TERMS.toStop),
            stop: label(shared.stop, CONTRIBUTION_WORDS.stop, terms.toStop, TERMS.toStop),
          },
          language,
        ),
        terms.atOnce,
        say(own.orLink, { url: given.url }, language),
      ),
    ]),
  };
}

/**
 * A hold is in place: the amount, the moment the money is taken, and the link to cancel before then. The receipt.
 *
 * `kind`: "tip" for a tip (`tipCents`: what the host receives of it; the rest is the payment fee), "monthly" for a
 * month's payment, anything else for a contribution made once.
 *
 * `currency`, here and below: the money of a TIP, which is the money of its call (plans/182, part 8): "A$5.00".
 * Left out, US dollars. A contribution to a project is always written in US dollars, whatever is handed in.
 */
export function holdEmail(said: ContributionEmailSaid, given: { kind: string; giver: Receiver; hostName: string; projectName: string | null; amountCents: number; tipCents: number; currency?: string; takeAt: Date; url: string }): Mail {
  const { own, terms, shared, language } = said;
  const { row, text, project, when } = pen(said);
  const host = given.hostName;
  const currency = given.kind === "tip" ? given.currency : undefined;
  const amount = money(given.amountCents, currency);
  const takenOn = say(terms.takenOn, { when: when(given.giver, given.takeAt, terms.takenOn, TERMS.takenOn) }, language);
  const givingBack = say(terms.givingBack, { host }, language);
  const receipt = row(terms.receipt, terms.noOtherEmail);
  if (given.kind === "tip") {
    return {
      subject: say(own.tipHoldSubject, { host, amount }, language),
      text: text(given.giver, [
        row(say(terms.tipHeld, { amount, app: APP_NAME, host }, language), say(shared.feeOut, { fee: money(given.amountCents - given.tipCents, currency), host, reaches: money(given.tipCents, currency) }, language)),
        row(takenOn, say(terms.tipCancelUntil, { url: given.url }, language)),
        row(givingBack, terms.tipIs),
        receipt,
      ]),
    };
  }
  const held = given.kind === "monthly" ? "heldMonthly" : "heldOnce";
  return {
    subject: say(own.holdSubject, { host, amount }, language),
    text: text(given.giver, [
      say(terms[held], { amount, host, project: project(given.projectName, terms[held], TERMS[held]), app: APP_NAME }, language),
      row(takenOn, say(terms.cancelUntil, { url: given.url }, language)),
      row(givingBack, terms.contributionIs),
      receipt,
    ]),
  };
}

/** A monthly payment did not go through, or the bank wants the contributor to confirm it. `giveUpAt`: when the contribution is stopped if no payment is in place. */
export function paymentFailedEmail(said: ContributionEmailSaid, given: { giver: Receiver; hostName: string; amountCents: number; needsAction: boolean; giveUpAt: Date; url: string }): Mail {
  const { own, terms, language } = said;
  const { row, text, when } = pen(said);
  const host = given.hostName;
  const amount = money(given.amountCents);
  const stoppedIfNot = say(terms.stoppedIfNot, { when: when(given.giver, given.giveUpAt, terms.stoppedIfNot, TERMS.stoppedIfNot) }, language);
  return {
    subject: say(given.needsAction ? own.confirmSubject : own.failedSubject, { host }, language),
    text: text(given.giver, [
      row(say(given.needsAction ? own.bankConfirm : own.notHeld, { amount, host }, language), terms.nothingChargedYet),
      say(own.payHere, { url: given.url }, language),
      // The bank's own question is not tried again by us: only a card that could not be held is.
      row(...(given.needsAction ? [] : [terms.tryAgain]), stoppedIfNot, terms.nothingOwed),
    ]),
  };
}

/**
 * Why a held payment was let go, in words for its contributor, by the word the database keeps for it (`how`, which
 * stays as it is kept: the sentence is looked up here).
 */
export function whyLetGo(said: ContributionEmailSaid, how: string | null, hostName: string, tip = false): string {
  const { own, shared, language } = said;
  switch (how) {
    case "cancelled":
    case "stopped":
      return shared.why.cancelled;
    case "host_let_go":
      return say(own.whyHostLetGo, { host: hostName }, language);
    case "project_ended":
      return say(own.whyProjectEnded, { host: hostName }, language);
    case "hold_lost":
      return shared.why.holdLost;
    case "not_taken_in_time":
    case "no_hold_end":
      return own.whyNotInTime;
    case "saved_card":
      return say(own.whySavedCard, { app: APP_NAME }, language);
    case "switch":
      return tip ? own.whyTipsPaused : own.whyContributionsPaused;
    case "account_paused":
      return own.whyAccountPaused;
    default:
      return own.whyNoLonger;
  }
}

/**
 * A hold that was in place is gone: "nothing was charged", and why.
 *
 * `goesOn`: what became of a monthly contribution that is still running: it waits for a paused account
 * ("paused"), or its next payment is on its usual day ("usual"); null for anything else, which gets no such line.
 */
export function nothingChargedEmail(said: ContributionEmailSaid, given: { tip: boolean; giver: Receiver; hostName: string; amountCents: number; currency?: string; endedHow: string | null; goesOn: "paused" | "usual" | null; url: string }): Mail {
  const { own, terms, shared, language } = said;
  const { row, text } = pen(said);
  const host = given.hostName;
  const amount = money(given.amountCents, given.tip ? given.currency : undefined);
  const why = whyLetGo(said, given.endedHow, host, given.tip);
  if (given.tip) {
    return {
      subject: say(terms.tipNothingChargedSubject, { host }, language),
      text: text(given.giver, [row(say(terms.tipLetGo, { amount, host }, language), shared.nothingCharged, why), terms.bankMayShow]),
    };
  }
  const stopHere = say(own.stopHere, { url: given.url }, language);
  return {
    subject: say(terms.nothingChargedSubject, { amount, host }, language),
    text: text(given.giver, [
      row(say(terms.letGo, { amount, host }, language), shared.nothingCharged, why),
      terms.bankMayShow,
      ...(given.goesOn === "paused" ? [row(terms.pausedNotEnded, stopHere)] : given.goesOn === "usual" ? [row(terms.goesOn, stopHere)] : []),
    ]),
  };
}

/** Money was given back to the contributor's card. */
export function refundEmail(said: ContributionEmailSaid, given: { tip: boolean; giver: Receiver; hostName: string; amountCents: number; currency?: string; url: string }): Mail {
  const { own, terms, language } = said;
  const { row, text } = pen(said);
  const host = given.hostName;
  const amount = money(given.amountCents, given.tip ? given.currency : undefined);
  if (given.tip) {
    return {
      subject: say(terms.tipRefundSubject, { amount, host }, language),
      text: text(given.giver, [row(say(terms.tipPaidBack, { amount, host }, language), terms.banksShow), say(own.yourTip, { url: given.url }, language)]),
    };
  }
  return {
    subject: say(terms.refundSubject, { amount, host }, language),
    text: text(given.giver, [row(say(terms.paidBack, { amount, host }, language), terms.banksShow), say(own.yourContribution, { url: given.url }, language)]),
  };
}

/** A monthly contribution waits because one of its two accounts was paused. Never which of the two, or why. */
export function accountPausedEmail(said: ContributionEmailSaid, given: { giver: Receiver; hostName: string; projectName: string | null; amountCents: number; url: string }): Mail {
  const { own, terms, language } = said;
  const { row, text, project } = pen(said);
  const host = given.hostName;
  return {
    subject: say(own.pausedSubject, { host }, language),
    text: text(given.giver, [
      say(own.paused, { amount: money(given.amountCents), host, project: project(given.projectName, own.paused, PLAIN.paused) }, language),
      row(terms.noNewPayment, terms.heldLetGo, terms.takenBeforeStays),
      row(terms.carriesOnByItself, terms.weWrite, say(terms.stopAnyTime, { url: given.url }, language)),
    ]),
  };
}

/**
 * The pause is over: the contribution carries on by itself. `next`: the moment the next payment is held; "now"
 * when a month is due already; "waits" when the founder's switch does not cover the host at the moment.
 */
export function carriesOnEmail(said: ContributionEmailSaid, given: { giver: Receiver; hostName: string; projectName: string | null; amountCents: number; next: Date | "now" | "waits"; url: string }): Mail {
  const { own, terms, language } = said;
  const { row, text, project, when } = pen(said);
  const host = given.hostName;
  const { next } = given;
  const what = next === "waits" ? [terms.notTakenNow] : [next === "now" ? terms.heldFromToday : say(terms.heldOn, { when: when(given.giver, next, terms.heldOn, TERMS.heldOn) }, language), terms.firstOnlyHeld];
  return {
    subject: say(own.carriesOnSubject, { host }, language),
    text: text(given.giver, [
      row(say(own.wasPaused, { amount: money(given.amountCents), host, project: project(given.projectName, own.wasPaused, PLAIN.wasPaused) }, language), own.pauseOver),
      row(terms.monthsNotCharged, ...what),
      say(own.stopCarrying, { url: given.url }, language),
    ]),
  };
}

/** Why a monthly contribution ended, in words for its contributor, by the word the database keeps for it. */
export function whyEnded(said: ContributionEmailSaid, how: string, hostName: string): string {
  const { own, shared, language } = said;
  switch (how) {
    case "stopped":
      return shared.why.stopped;
    case "project_ended":
      return say(own.whyProjectEnded, { host: hostName }, language);
    case "given_up":
      return shared.why.givenUp;
    case "never_again":
      return shared.why.neverAgain;
    case "card_gone":
      return own.whyCardGone;
    case "dispute":
      return shared.why.dispute;
    default:
      return shared.why.other;
  }
}

/** A monthly contribution that had begun has ended: to its contributor, with the reason. */
export function endedEmail(said: ContributionEmailSaid, given: { giver: Receiver; hostName: string; projectName: string | null; amountCents: number; how: string }): Mail {
  const { own, terms, shared, language } = said;
  const { row, text, project } = pen(said);
  const host = given.hostName;
  return {
    subject: say(own.endedSubject, { host }, language),
    text: text(given.giver, [
      row(say(own.ended, { amount: money(given.amountCents), host, project: project(given.projectName, own.ended, PLAIN.ended) }, language), whyEnded(said, given.how, host)),
      row(shared.noFurtherMonth, terms.heldLetGoTold, terms.takenStays),
    ]),
  };
}

/** The same end, to the host: one of her monthly contributors is gone. `how`: "stopped", "dispute", or a payment that could not be made. */
export function endedHostEmail(said: ContributionEmailSaid, given: { host: Receiver; giverName: string; projectName: string | null; amountCents: number; how: string; url: string }): Mail {
  const { own, language } = said;
  const { row, text, project } = pen(said);
  return {
    subject: say(own.endedHostSubject, { project: project(given.projectName, own.endedHostSubject, PLAIN.endedHostSubject) }, language),
    text: text(given.host, [
      row(
        say(own.endedHost, { giver: given.giverName, amount: money(given.amountCents), project: project(given.projectName, own.endedHost, PLAIN.endedHost) }, language),
        given.how === "stopped" ? own.theyStopped : given.how === "dispute" ? own.theirBankDisputed : own.notMade,
      ),
      say(own.yourProject, { url: given.url }, language),
    ]),
  };
}

/** A project has ended: to someone whose money it has taken. `url`: their account page. */
export function projectEndedEmail(said: ContributionEmailSaid, given: { giver: Receiver; hostName: string; projectName: string | null; url: string }): Mail {
  const { own, terms, shared, language } = said;
  const { row, text, project, label } = pen(said);
  const host = given.hostName;
  return {
    subject: say(own.projectEndedSubject, { host, project: project(given.projectName, own.projectEndedSubject, PLAIN.projectEndedSubject) }, language),
    text: text(given.giver, [
      row(say(own.projectEnded, { host, project: project(given.projectName, own.projectEnded, PLAIN.projectEnded) }, language), own.diaryStays),
      row(
        terms.nothingChanges,
        say(
          own.contributionsOn,
          {
            account: label(shared.account, FRAME_WORDS.account, own.contributionsOn, PLAIN.contributionsOn),
            projects: label(shared.projects, ACCOUNT_WEB_WORDS.projectsTitle, own.contributionsOn, PLAIN.contributionsOn),
            url: given.url,
          },
          language,
        ),
      ),
    ]),
  };
}

/**
 * The host is told that someone sent her a tip. `tipCents`: what is hers of it; the rest is the payment fee.
 * `callAt`: the start of the call it is for, when that can be read; `callUrl`: the call's results, when the tip
 * names a call.
 */
export function newTipEmail(said: ContributionEmailSaid, given: { host: Receiver; giverName: string; amountCents: number; tipCents: number; currency?: string; callAt: Date | null; callUrl: string | null }): Mail {
  const { own, terms, language } = said;
  const { row, text, when } = pen(said);
  const giver = given.giverName;
  const amount = money(given.amountCents, given.currency);
  return {
    subject: say(own.newTipSubject, { giver, amount }, language),
    text: text(given.host, [
      row(
        given.callAt ? say(own.newTipCall, { giver, amount, when: when(given.host, given.callAt, own.newTipCall, PLAIN.newTipCall) }, language) : say(own.newTip, { giver, amount }, language),
        say(terms.tipFeeYours, { fee: money(given.amountCents - given.tipCents, given.currency), share: money(given.tipCents, given.currency) }, language),
      ),
      row(terms.hostHeld, terms.hostCanLetGo, terms.tipWithEarnings),
      ...(given.callUrl ? [say(own.theCall, { url: given.callUrl }, language)] : []),
    ]),
  };
}

/** The host is told that someone started contributing to her project. `url`: her own page "My project". */
export function newContributorEmail(said: ContributionEmailSaid, given: { host: Receiver; giverName: string; projectName: string | null; amountCents: number; monthly: boolean; url: string }): Mail {
  const { own, terms, language } = said;
  const { row, text, project } = pen(said);
  const giver = given.giverName;
  const news = given.monthly ? "newMonthly" : "newOnce";
  return {
    subject: say(own.newSubject, { giver, project: project(given.projectName, own.newSubject, PLAIN.newSubject) }, language),
    text: text(given.host, [
      say(own[news], { giver, amount: money(given.amountCents), project: project(given.projectName, own[news], PLAIN[news]) }, language),
      row(terms.hostHeld, terms.hostCanLetGo, terms.shareWithEarnings),
      say(own.yourProject, { url: given.url }, language),
    ]),
  };
}
