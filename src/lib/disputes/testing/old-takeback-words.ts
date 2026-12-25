/**
 * ONLY FOR TESTS (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5g). Nothing of the website, of
 * the always-on helper or of the phone apps' door reads this file.
 *
 * This is src/lib/disputes/takeback-words.ts as it was before what a HOST is told became whole sentences of the areas
 * "takeback-email" and "takeback-email-terms": the functions that put each message together from pieces of English. It
 * is kept so that the tests can hold, for every branch, that the whole sentences come out to the letter as the same
 * English (../takeback-words.test.ts). It is never changed with the words: when a sentence's English is changed on
 * purpose, the test that compares the two is changed with it.
 *
 * Below this line the file is as it was, but for where its imports point.
 */
/**
 * What people are told about a share that is taken back after a lost dispute
 * (plans/47-bank-disputes.md, decision 10 and part 3). Plain functions, so every sentence is tested.
 *
 * The rule for these: never more than is known. The app ASKS Stripe to take the amount back out of
 * the transfer that carried it. Whether Stripe does, and where Stripe then gets the money from (the
 * host's Stripe balance, later earnings, in some countries their bank account), is Stripe's.
 */
import type { Told } from "../words";
import { APP_NAME } from "@/lib/home/app-name";

export type DebtFacts = {
  /** What the disputed payment was, worded for this reader. */
  what: string;
  /** What is taken back, written out: "$12.38". */
  amount: string;
  /** What had been sent to the host for it. */
  sent: string;
  /**
   * For a lost dispute on a share that had refunds after it was sent: what those refunds had already taken off her
   * share, and what was left of it for this take-back to start from. Absent when there was no such refund.
   */
  afterRefunds?: { took: string; left: string } | null;
  /**
   * Part of what was first owed has already been taken by a reversal a person at Connect made at Stripe: what was
   * first owed, and that part. `amount` is then what is still owed. Absent when nothing was.
   */
  byHand?: { assessed: string; taken: string } | null;
  /** The bank disputed only a part of the charge: that part, and what was left of the charge. Null when it was all of it. */
  part: { disputed: string; of: string } | null;
  /** Less than that part is asked for, and why: no more is owed than the bank took back ("bank"), or no more can be taken out of the transfer ("transfer"). */
  capped: "bank" | "transfer" | null;
  /**
   * From when it is taken, written for this reader. Null while that day is not known yet: it is 14 days after the
   * notice email was really sent, and the notice itself is written before that moment (plans/46-part-3, decision 6).
   */
  dueOn: string | null;
  hostName: string;
  customerName: string;
  supportEmail: string;
  /**
   * Only for a take-back that comes from a refund Connect gave after the host had collected (plans/46-part-3-money-owed.md):
   * what was given back to the customer, her share of the payment before and after it, the reason the founder gave,
   * and whether less than the difference is asked for because no more is left of what was sent.
   */
  refund?: { refunded: string; shareBefore: string; shareAfter: string; reason: string; cutShort: boolean };
};

const alreadyByHand = (facts: DebtFacts): string => (facts.byHand ? ` Of that, ${facts.byHand.taken} has already been taken from your Stripe balance by a person at ${APP_NAME}, so ${facts.amount} is still owed.` : "");

const how = (facts: DebtFacts): string => {
  // What was really sent is always named as that. Where refunds had already taken part of it, that is said, and the
  // sum starts from what was left: the same money is never asked for twice.
  const lead = facts.afterRefunds ? `You were sent ${facts.sent} for this payment. Refunds given after that had already taken ${facts.afterRefunds.took} off your share, which left ${facts.afterRefunds.left}. ` : "";
  const of = facts.afterRefunds ? `the ${facts.afterRefunds.left} that was left of your share` : `the ${facts.sent} you were sent`;
  // What the sum comes to is what was first owed. Where a person at Connect has already taken part of it at Stripe,
  // that is said after the sum, with what is still owed.
  const owed = facts.byHand?.assessed ?? facts.amount;
  const sum = facts.part
    ? `${lead}The bank took back ${facts.part.disputed} of the ${facts.part.of} that was left of the charge, so the same part of ${of} is owed, rounded down to the cent: ${owed}.`
    : facts.afterRefunds
      ? `${lead}The bank took back all that was left of the payment, so ${owed} is owed.`
      : `You were sent ${facts.sent} for this payment, and the bank took the whole payment back, so ${owed} is owed.`;
  return sum + (facts.capped === "bank" ? " (It is less than that: no more is owed than the bank took back.)" : facts.capped === "transfer" ? " (It is less than that: no more than this can be taken out of that transfer.)" : "") + alreadyByHand(facts);
};

/**
 * What happened, for the host: the dispute is lost, and she had already collected her share. The opening of the
 * notice, and of the phone app's screen for such a take-back (plans/45-phone-apps/16b-money-owed-back.md).
 */
export const lostWords = (customerName: string, what: string): string =>
  `The dispute ${customerName}'s bank had opened over ${what} is lost: the bank decided for the customer and took the money back from ${APP_NAME}. You had already collected your share of that payment.`;

/** To the host, when the take-back is written down: which payment, why, how much and how it is worked out, and their 14 days. */
export function owedWords(facts: DebtFacts): Told {
  return {
    subject: `${APP_NAME} will ask Stripe to take back ${facts.amount}: a bank dispute was lost`,
    text:
      `${lostWords(facts.customerName, facts.what)}\n\n` +
      `${how(facts)} The bank's own fees are not charged to you.\n\n` +
      `${facts.dueOn ? `From ${facts.dueOn}` : "From 14 days after this message reached you by email"}, ${APP_NAME} will ask Stripe to take ${facts.amount} back from your Stripe balance. Until then nothing is taken. "My earnings" on your Hosting page shows the day.\n\n` +
      `If you think this is wrong, say so before that day: press "I think this is wrong" on this dispute's page in the app (it is linked from this message and from "My earnings"). From the moment you press it, nothing is taken until a person at ${APP_NAME} has looked at it and answered you.\n\n` +
      `You can also write to us at ${facts.supportEmail}. An email does not stop the taking by itself: it stops only when a person at ${APP_NAME} has put a hold on it, which can take a working day or longer. If the day is near, use the button.`,
  };
}

/** To the founder, at the same moment: what the app will do, and that it can be called off until then. */
export function owedWordsForFounder(facts: DebtFacts): Told {
  return {
    subject: `A host owes ${facts.amount} back after a lost dispute: ${facts.hostName}`,
    text:
      `The dispute over ${facts.what} is lost, and ${facts.hostName} had already collected their share (${facts.sent}).\n\n` +
      `The app has told the host that ${facts.amount} is owed${facts.part ? ` (the bank took back ${facts.part.disputed} of ${facts.part.of})` : ""}, and ${facts.dueOn ? `from ${facts.dueOn}` : "from 14 days after that notice arrived by email"} it asks Stripe to take that amount back out of the transfer.\n\n` +
      `Nothing is needed from you. The host can object with a button; you are then told, and nothing is taken until you have decided. If the host objects by email instead, press "Hold it: the host objected" on the dispute's page at once: an email alone stops nothing. You can also cancel the take-back on the dispute's page until the app starts it.`,
  };
}

/** To the host, when Stripe has done it. */
/**
 * For a host who is paid in the host's own name (plans/78, part 3b): the dispute was lost before the host had
 * collected, so the host's part was still in the host's own Stripe account and was taken out of it at once.
 */
export function takenAtOnceWords(facts: DebtFacts): Told {
  return {
    subject: `${APP_NAME} has taken back ${facts.amount}`,
    text:
      `Stripe has taken ${facts.amount} back out of your Stripe account, for ${facts.what}: the dispute ${facts.customerName}'s bank had opened over it was lost, and the bank gave the money back to ${facts.customerName}.\n\n` +
      `You had not collected your share of this payment yet, so it was still in your Stripe account. It had not gone to your bank, and nothing is taken from your bank.\n\n` +
      `Nothing more is owed for this. If you think this is wrong, write to us at ${facts.supportEmail}.`,
  };
}

export function takenAtOnceWordsForFounder(facts: DebtFacts): Told {
  return {
    subject: `Taken back at once after a lost dispute: ${facts.amount} from ${facts.hostName}`,
    text:
      `The dispute over ${facts.what} was lost before ${facts.hostName} had collected the share. ${facts.hostName} is paid in the host's own name, so the share was in the host's own Stripe account: ` +
      `the app has taken ${facts.amount} back out of it at once, without the notice and the 14 days (those are for money that already went to a host's bank). ${facts.hostName} was told.\n\n` +
      `There is nothing for you to do.`,
  };
}

export function takenWords(facts: DebtFacts): Told {
  return {
    subject: `${APP_NAME} has taken back ${facts.amount}`,
    text:
      `Stripe has taken ${facts.amount} back from your Stripe balance, for ${facts.what}: the dispute ${facts.customerName}'s bank had opened over it was lost, and you had already collected your share.\n\n` +
      `Nothing more is owed for this take-back. If you think this is wrong, write to us at ${facts.supportEmail}.`,
  };
}

/** To the host, when a take-back is called off: by the founder, or because the bank decided the other way after all. */
export function cancelledWords(facts: DebtFacts, why: "founder" | "won"): Told {
  return {
    subject: `Nothing is taken back after all: ${facts.amount}`,
    text:
      `We had written that ${APP_NAME} would take ${facts.amount} back for ${facts.what}. That is called off: ` +
      (why === "won" ? "the bank looked at the dispute again and let the payment stand." : `${APP_NAME} looked at it and decided not to take it.`) +
      ` Nothing is taken for this take-back.`,
  };
}

/** To the founder, when Stripe has refused for 30 days. It keeps being tried. */
export function refusedWords(facts: DebtFacts, lastRefusal: string | null): Told {
  return {
    subject: `A take-back has been refused for 30 days: ${facts.hostName}, ${facts.amount}`,
    text:
      `For 30 days Stripe has refused to take ${facts.amount} back from ${facts.hostName} (for ${facts.what}, after a lost dispute).` +
      (lastRefusal ? ` What Stripe last said: ${lastRefusal}` : "") +
      `\n\nThe app keeps trying once a day. If the money is not to be taken, cancel the take-back on the dispute's page; otherwise this one may need you to settle it with the host.`,
  };
}

/**
 * A share was taken back (or the host paid it back herself, `how` "paid"), and then the bank decided the other way.
 * The app does not give it back by itself. `facts.amount` is what she really paid back, whichever way.
 */
export function leftoverWords(role: "host" | "founder", facts: DebtFacts, how: "taken" | "paid" = "taken"): Told {
  return role === "host"
    ? {
        subject: `A bank dispute was decided for you after all: ${facts.amount}`,
        text:
          `${how === "taken" ? `${APP_NAME} had taken ${facts.amount} back from you` : `You had paid ${facts.amount} back to ${APP_NAME}`} for ${facts.what}, after the bank decided for the customer. The bank has now looked at it again and let the payment stand.\n\n` +
          `A person at ${APP_NAME} will look at this and give the ${facts.amount} back to you. You do not need to do anything; if you hear nothing within a few days, write to us at ${facts.supportEmail}.`,
      }
    : {
        subject: `To settle by hand: ${facts.amount} ${how === "taken" ? "was taken back from" : "was paid back by"} ${facts.hostName}, and the dispute is now won`,
        text:
          `${how === "taken" ? `The app took ${facts.amount} back from ${facts.hostName}` : `${facts.hostName} paid ${facts.amount} back`} for ${facts.what} after the dispute was lost. The bank has now decided the other way.\n\n` +
          `The app does not give the amount back by itself. This one needs you: send ${facts.amount} to the host in Stripe. The host has been told that a person will do that.`,
      };
}

/** To the host, right after "I think this is wrong": it is with a person now, and nothing is taken meanwhile. */
export function objectedWords(facts: DebtFacts): Told {
  return {
    subject: `We have your objection: ${facts.amount} is not taken for now`,
    text:
      `You told us that taking ${facts.amount} back for ${facts.what} is wrong. A person at ${APP_NAME} will read what you wrote and answer you.\n\n` +
      `Until you have that answer, nothing is taken for this take-back.`,
  };
}

/** To the founder, at the same moment: the host's own words, and the two things the founder can do. */
export function objectedWordsForFounder(facts: DebtFacts, objection: string): Told {
  return {
    subject: `A host objects to a take-back: ${facts.hostName}, ${facts.amount}`,
    text:
      `${facts.hostName} says that taking ${facts.amount} back for ${facts.what} is wrong. Nothing is taken until you have decided.\n\n` +
      `What the host wrote:\n${objection}\n\n` +
      `On its page (linked below) you can call the take-back off, or answer the host in writing and have it taken after all.`,
  };
}

/** To the host, when the founder has answered the objection and it is taken after all: the answer in full, and from when. */
export function answeredWords(facts: DebtFacts, answer: string): Told {
  return {
    subject: `Our answer to your objection: ${facts.amount} is taken back after all`,
    text:
      `We have looked at what you wrote about the ${facts.amount} for ${facts.what}. Our answer:\n\n${answer}\n\n` +
      `So ${APP_NAME} will ask Stripe to take ${facts.amount} back from your Stripe balance after all: not before 3 days after this message reached you by email, and not before the day the first notice named. "My earnings" shows the day.\n\n` +
      `If you still think this is wrong, write to us at ${facts.supportEmail}.`,
  };
}

/**
 * To the founder: the notice (or the answer to an objection) is not confirmed as having reached the host, so the
 * take-back has no due day. It may have failed or bounced, or the sending service may simply never have said that it
 * was delivered; `why` says which. So it never says that the email did not arrive, only that its arrival is not shown.
 */
export function notDeliveredWords(facts: DebtFacts, which: "notice" | "answer", why: string): Told {
  return {
    subject: `A take-back is waiting: its ${which} is not confirmed as delivered to ${facts.hostName}`,
    text:
      `The ${which === "notice" ? "notice about" : "answer to the objection against"} taking ${facts.amount} back from ${facts.hostName} (for ${facts.what}) is not confirmed as delivered by email: ${why}\n\n` +
      `The days before it is taken count from that email arriving, so nothing is taken while this is so. The message is on the host's Messages page in the app. On its page (linked below) you can send it again (after the host has corrected their address, say), or call the take-back off.`,
  };
}

/**
 * The notice once more, when the founder sends it again because the first did not arrive. For a take-back that only
 * has its notice it is the notice itself, with a line saying why it comes again. For one whose objection was already
 * answered it does not point to the button (there is none any more): it repeats the answer and says where to write.
 */
export function noticeAgainWords(facts: DebtFacts, answer: string | null): Told {
  // (The first one may have arrived all the same: what is known is only that its arrival was never confirmed.)
  const why = "We are sending this again because we could not confirm that our first message about it reached you by email.";
  const first = facts.refund ? refundOwedWords(facts) : owedWords(facts);
  if (answer === null) return { subject: first.subject, text: `${why}\n\n${first.text}` };
  return {
    subject: first.subject,
    text:
      `${why}\n\n` +
      (facts.refund
        ? `${refundStory(facts)}\n\n${refundHow(facts)}\n\n`
        : `${lostWords(facts.customerName, facts.what)}\n\n` + `${how(facts)} The bank's own fees are not charged to you.\n\n`) +
      `You told us this is wrong, and we answered:\n\n${answer}\n\n` +
      `So ${APP_NAME} will ask Stripe to take ${facts.amount} back from your Stripe balance: not before 14 days after this message reached you by email. "My earnings" on your Hosting page shows the day.\n\n` +
      `If you still think this is wrong, write to us at ${facts.supportEmail}.`,
  };
}

// ---------------------------------------------------------------------------
// A take-back that comes from a refund Connect gave after the host had collected
// (plans/46-part-3-money-owed.md). The same rule: never more than is known.
// ---------------------------------------------------------------------------

/** What happened, for the host: Connect gave the customer money back for a payment she had already collected, and why. */
const refundStory = (facts: DebtFacts): string =>
  `${APP_NAME} has given ${facts.customerName} ${facts.refund!.refunded} back for ${facts.what}. You had already collected your share of that payment, so the money came from ${APP_NAME}.\n\n` +
  `Why ${APP_NAME} decided this refund: ${facts.refund!.reason}`;

/** How the amount is worked out, with the numbers that were used. */
const refundHow = (facts: DebtFacts): string =>
  `Your share of that payment was ${facts.refund!.shareBefore} before this refund and is ${facts.refund!.shareAfter} after it. ` +
  (facts.refund!.cutShort
    ? `That difference is more than is left of the ${facts.sent} that was really sent to you for this payment, so what you owe back is less than the difference: ${facts.byHand?.assessed ?? facts.amount}.`
    : `The difference is what you owe back: ${facts.byHand?.assessed ?? facts.amount}.`) +
  alreadyByHand(facts);

/** To the host, when the take-back is written down and the app will take it: what, why, how much, the 14 days, and how to object. */
export function refundOwedWords(facts: DebtFacts): Told {
  return {
    subject: `${APP_NAME} will ask Stripe to take back ${facts.amount}: a payment you had collected was refunded`,
    text:
      `${refundStory(facts)}\n\n${refundHow(facts)}\n\n` +
      `${facts.dueOn ? `From ${facts.dueOn}` : "From 14 days after this message reached you by email"}, ${APP_NAME} will ask Stripe to take ${facts.amount} back from your Stripe balance. Until then nothing is taken. "My earnings" on your Hosting page shows the day.\n\n` +
      `If you think this is wrong, say so before that day: press "I think this is wrong" on this take-back's page in the app (it is linked from this message and from "My earnings"). From the moment you press it, nothing is taken until a person at ${APP_NAME} has looked at it and answered you.\n\n` +
      `You can also write to us at ${facts.supportEmail}. An email does not stop the taking by itself: it stops only when a person at ${APP_NAME} has put a hold on it, which can take a working day or longer. If the day is near, use the button.`,
  };
}

/** To the founder, at the same moment. */
export function refundOwedWordsForFounder(facts: DebtFacts): Told {
  return {
    subject: `A host owes ${facts.amount} back after your refund: ${facts.hostName}`,
    text:
      `You refunded ${facts.refund!.refunded} for ${facts.what} after ${facts.hostName} had collected their share. The customer was paid from ${APP_NAME}'s money.\n\n` +
      `The app has told the host that ${facts.amount} is owed (their share was ${facts.refund!.shareBefore} and is ${facts.refund!.shareAfter}), and ${facts.dueOn ? `from ${facts.dueOn}` : "from 14 days after that notice arrived by email"} it asks Stripe to take that amount back out of the transfer.\n\n` +
      `Nothing is needed from you. The host can object with a button; you are then told, and nothing is taken until you have decided. If the host objects by email instead, press "Hold it: the host objected" on the take-back's page at once: an email alone stops nothing. You can also call the take-back off there, or record that it was settled outside the app.`,
  };
}

/**
 * To the host, when the take-back is written down and the app will NOT take it by itself: the Host Agreement was not
 * in force for that payment (plans/46-part-3-money-owed.md, decision 7). Nothing is promised about a date or a taking.
 */
export function refundWaitingWords(facts: DebtFacts): Told {
  return {
    subject: `You owe ${APP_NAME} ${facts.amount}: a payment you had collected was refunded`,
    text:
      `${refundStory(facts)}\n\n${refundHow(facts)}\n\n` +
      `${APP_NAME} does not take this amount by itself. A person at ${APP_NAME} will write to you about how it is settled. Until then nothing is taken.\n\n` +
      `If you think this is wrong, write to us at ${facts.supportEmail}.`,
  };
}

/** To the founder, at the same moment: this one is theirs to settle. */
export function refundWaitingWordsForFounder(facts: DebtFacts): Told {
  return {
    subject: `To settle with a host: ${facts.hostName} owes ${facts.amount} after your refund`,
    text:
      `You refunded ${facts.refund!.refunded} for ${facts.what} after ${facts.hostName} had collected their share. The customer was paid from ${APP_NAME}'s money, and the host owes ${facts.amount} (their share was ${facts.refund!.shareBefore} and is ${facts.refund!.shareAfter}).\n\n` +
      `The app does not take this one by itself: it takes money back only where the host had accepted a published Host Agreement before the customer's payment was held, and that cannot be shown for this payment. The host has been told that they owe it and that a person at ${APP_NAME} will write to them.\n\n` +
      `Settle it with the host, and then, on the take-back's page, record what they paid back ("Settled outside the app") or call it off.`,
  };
}

/** To the host, when Stripe has done it. */
export function refundTakenWords(facts: DebtFacts): Told {
  return {
    subject: `${APP_NAME} has taken back ${facts.amount}`,
    text:
      `Stripe has taken ${facts.amount} back from your Stripe balance, for ${facts.what}: ${APP_NAME} had refunded ${facts.customerName} after you had collected your share.\n\n` +
      `Nothing more is owed for this take-back. If you think this is wrong, write to us at ${facts.supportEmail}.`,
  };
}

/** To the host, when the founder calls it off. */
export function refundCancelledWords(facts: DebtFacts): Told {
  return {
    subject: `Nothing is owed after all: ${facts.amount}`,
    text: `We had written that you owe ${APP_NAME} ${facts.amount} for ${facts.what}, after a refund. That is called off: ${APP_NAME} looked at it and decided to carry it. Nothing is taken, and nothing is owed for it.`,
  };
}

/** To the host, when the founder records that it was settled outside the app: what was paid, and that it is over. */
export function refundSettledWords(facts: DebtFacts, repaid: string, letGo: string | null): Told {
  return {
    subject: `Settled: the ${facts.amount} you owed ${APP_NAME}`,
    text:
      `${APP_NAME} has recorded that the ${facts.amount} you owed for ${facts.what} is settled: you paid back ${repaid}${letGo ? `, and ${APP_NAME} carries the remaining ${letGo}` : ""}.\n\n` +
      `Nothing is taken from your Stripe balance for it, and nothing more is owed. If this is not right, write to us at ${facts.supportEmail}.`,
  };
}

/** To the founder, when Stripe has refused for 30 days. It keeps being tried. */
export function refundRefusedWords(facts: DebtFacts, lastRefusal: string | null): Told {
  return {
    subject: `A take-back has been refused for 30 days: ${facts.hostName}, ${facts.amount}`,
    text:
      `For 30 days Stripe has refused to take ${facts.amount} back from ${facts.hostName} (for ${facts.what}, after your refund).` +
      (lastRefusal ? ` What Stripe last said: ${lastRefusal}` : "") +
      `\n\nThe app keeps trying once a day. If the money is not to be taken, call the take-back off on its page, or settle it with the host and record that there.`,
  };
}

/** Settled outside the app: the same sentence for a take-back after a refund and after a lost dispute. */
export const settledWords = refundSettledWords;

// ---------------------------------------------------------------------------
// A reversal somebody made by hand at Stripe
// ---------------------------------------------------------------------------

/**
 * To the founder: a transfer has a reversal the app did not make, and nobody has said what it was for. The app takes
 * nothing more from that transfer by itself until the founder has said, because the same money could be taken twice.
 */
export function handHeldWordsForFounder(facts: DebtFacts, byHand: string, ended = false): Told {
  return ended
    ? {
        subject: `A reversal was made by hand at Stripe on a transfer whose take-back had ended (${facts.hostName}, ${byHand})`,
        text:
          `${byHand} of the transfer to ${facts.hostName} for ${facts.what} was reversed by hand at Stripe, not by the app. The take-back for that payment had already ended (taken, settled or called off). If the reversal was meant for it, the host has paid twice.\n\n` +
          `On the take-back's page (linked below), say what the reversal was for. If it was for this take-back, the app tells the host that the money is owed back to them, and you send it.`,
      }
    : {
        subject: `A take-back is on hold: a reversal was made by hand at Stripe (${facts.hostName}, ${facts.amount})`,
        text:
          `${byHand} of the transfer to ${facts.hostName} for ${facts.what} was reversed by hand at Stripe, not by the app. The app cannot know what that was for, so it takes nothing more from this transfer by itself: the same money could be taken twice.\n\n` +
          `On the take-back's page (linked below), say for each such reversal whether it paid this take-back or had nothing to do with it. Once every part of it is accounted for, the app takes what is then still owed (${facts.amount} today), by its usual rules.\n\n` +
          `Another time, hold the take-back on its page BEFORE you reverse anything by hand at Stripe: the app and you can otherwise take the same money in the same minute.`,
      };
}

/** To the host, when the founder records that a reversal made by hand paid (part of) the take-back. */
export function handCountedWords(facts: DebtFacts, counted: string, left: string | null): Told {
  return {
    subject: `${counted} was taken back from your Stripe balance`,
    text:
      `${counted} was taken back from your Stripe balance for ${facts.what}, by a person at ${APP_NAME}. It is counted for the money you owed back for that payment.\n\n` +
      (left ? `${left} of it is still owed.` : "Nothing more is owed for it.") +
      ` If this is not right, write to us at ${facts.supportEmail}.`,
  };
}

// ---------------------------------------------------------------------------
// A refund that Stripe first confirmed and that then failed after all
// ---------------------------------------------------------------------------

/**
 * To the host, when the refund her take-back came from did not go through after all. `paidBack` is what she had
 * already paid for it (taken by the app, by hand, or paid outside), or null when nothing was.
 */
export function refundFellAwayWords(facts: DebtFacts, paidBack: string | null): Told {
  const story = `${APP_NAME} had refunded ${facts.customerName} for ${facts.what} after you had collected your share. That refund did not go through after all: the customer's bank sent the money back.`;
  return paidBack === null
    ? {
        subject: `Nothing is owed after all: ${facts.amount}`,
        text: `${story}\n\nSo your share of that payment is whole again, and the ${facts.amount} we had written that you owe is not owed. Nothing is taken for it.`,
      }
    : {
        subject: `${APP_NAME} owes you ${paidBack} back`,
        text:
          `${story}\n\nYou had already paid ${paidBack} back for it (taken from your Stripe balance, or paid by you). That money is yours.\n\n` +
          `A person at ${APP_NAME} will look at this and give the ${paidBack} back to you. You do not need to do anything; if you hear nothing within a few days, write to us at ${facts.supportEmail}.`,
      };
}

/**
 * To the founder, always, when a refund fails after Stripe had confirmed it: the customer did not get the money, the
 * app has undone its record of the refund, and what became of the host's take-back.
 */
/**
 * For the founder: a refund that Stripe had accepted ("pending") failed before it was ever confirmed. The app never
 * counted it as given, so nothing is undone; but the customer may have been told that it was on its way.
 */
/** For a host paid in her own name: the failed refund had taken this out of her own Stripe account, and it is still missing there. */
const fromOwnAccountWords = (hostName: string, amount: string) =>
  `\n\n${hostName} is paid in their own name. This refund had taken their part out of their own Stripe account, and Stripe did not put it back when the refund failed: the money is in ${APP_NAME}'s Stripe balance. ${amount} is missing in their account. The app does not send it by itself. This one needs you: send ${amount} to the host in Stripe. It is on the list "Owed by hand".`;

/**
 * To the founders, when a refund of a tip, a contribution or a member's time is over and never reached the card: Stripe
 * had taken it and then said it failed, or Stripe refuses it because an earlier refund of the same payment failed.
 * The app has stopped trying (docs/module-record.md, "A refund that can never be paid").
 */
export function refundStoppedWordsForFounder(input: { what: string; customerName: string; hostName: string; refunded: string; reason: string; how: "failed" | "refused"; of: "contribution" | "membership"; fromOwnAccount?: string | null }): Told {
  return {
    subject: `A refund could not be paid: ${input.customerName}, ${input.refunded}`,
    text:
      (input.how === "failed"
        ? `The refund of ${input.refunded} to ${input.customerName} for ${input.what} was taken by Stripe and then failed. What Stripe says: ${input.reason}`
        : `The refund of ${input.refunded} to ${input.customerName} for ${input.what} was refused by Stripe, because an earlier refund of the same payment had failed at the customer's bank. What Stripe says: ${input.reason}`) +
      `\n\n${input.customerName} did not get the money. After a refund has failed, Stripe says to pay the customer another way, so the app has stopped trying. ` +
      (input.of === "membership"
        ? `It still counts as owed to the member, and their page says that ${APP_NAME} will write to them. `
        : `The app never counted this refund as given: the payment and ${input.hostName}'s share are as they were. `) +
      `This one needs you: ask ${input.customerName} how they want the money, and pay it by hand. It is on the list "Owed by hand".` +
      // (plans/127-paid-by-hand.md: closing that line is what tells the membership that the member was paid.)
      (input.of === "membership" ? ` When it is paid, close the line there with "I paid it by hand": the membership then shows it as paid back, and the month can be finished.` : "") +
      (input.fromOwnAccount ? fromOwnAccountWords(input.hostName, input.fromOwnAccount) : ""),
  };
}

/**
 * In place of "pay it by hand", in the founders' emails about a failed refund, when Stripe says it failed because the
 * customer disputed the payment at their bank (its reason `charge_for_pending_refund_disputed`; the caller says so
 * with `byDispute`). The dispute then decides who gets the money, and Stripe's guide says not to pay the customer
 * another way as well (docs/module-record.md, "A refund that can never be paid").
 */
const disputeDecidesWords = (customerName: string) =>
  `Stripe says this refund failed because ${customerName} disputed the payment at their bank. The dispute now decides who gets the money. Do not pay ${customerName} another way as well: they could get the money twice.`;

export function refundNeverArrivedWordsForFounder(input: { what: string; customerName: string; refunded: string; reason: string; hostName?: string; fromOwnAccount?: string | null; byDispute?: boolean }): Told {
  return {
    subject: `A refund did not go through: ${input.customerName}, ${input.refunded}`,
    text:
      `The refund of ${input.refunded} to ${input.customerName} for ${input.what} was accepted by Stripe and then failed before it was finished. What Stripe says: ${input.reason}\n\n` +
      `The customer did not get the money. The app never counted this refund as given, so nothing else changed: the payment, the host's share and ${APP_NAME}'s fee are as they were. ` +
      `The customer may have been told by email that the money was on its way back. ` +
      (input.byDispute ? disputeDecidesWords(input.customerName) : `If they should still get it, ask them how they want it and pay it by hand: after a refund has failed, Stripe says to pay the customer another way.`) +
      (input.fromOwnAccount ? fromOwnAccountWords(input.hostName ?? "The host", input.fromOwnAccount) : ""),
  };
}

export function refundFellAwayWordsForFounder(input: {
  what: string;
  customerName: string;
  hostName: string;
  refunded: string;
  reason: string;
  debt: { amount: string; paidBack: string | null } | null;
  /** The host collected while this refund had made her share smaller: what was therefore never sent to her. */
  underpaid?: string | null;
  /** A later refund's take-back was worked out a little too high because of this one, and was already paid: what was paid too much. */
  excess?: string | null;
  /** A host paid in her own name: what this refund took out of her own Stripe account and Stripe did not put back. */
  fromOwnAccount?: string | null;
  /** Stripe says it failed because of a bank dispute: the founders are not told to pay by hand (`disputeDecidesWords`). */
  byDispute?: boolean;
}): Told {
  return {
    subject: `A refund failed after Stripe had confirmed it: ${input.customerName}, ${input.refunded}`,
    text:
      `The refund of ${input.refunded} to ${input.customerName} for ${input.what} first went through at Stripe and then failed. What Stripe says: ${input.reason}\n\n` +
      `The customer did not get the money; it is back in ${APP_NAME}'s Stripe balance. The app has undone its record of the refund: that payment counts as refunded by ${input.refunded} less, and the host's share and ${APP_NAME}'s fee are as they were before it. The customer had been told by email that the refund was on its way. ` +
      (input.byDispute ? disputeDecidesWords(input.customerName) : `If they should still get the money, ask them how they want it and pay it by hand: after a refund has failed, Stripe says to pay the customer another way.`) +
      (input.debt === null
        ? ""
        : input.debt.paidBack === null
          ? `\n\n${input.hostName} had been told that ${input.debt.amount} is owed back for this refund. That is called off, and nothing was taken. The host has been told.`
          : `\n\n${input.hostName} had already paid ${input.debt.paidBack} back for this refund. The app does not give it back by itself. This one needs you: send ${input.debt.paidBack} to the host in Stripe. The host has been told that a person will do that.`) +
      (input.underpaid ? `\n\n${input.hostName} collected this share while the refund had made it smaller, so ${input.underpaid} of their share was never sent to them. The app does not send it by itself. This one needs you: send ${input.underpaid} to the host in Stripe. The host has been told that a person will do that.` : "") +
      (input.excess ? `\n\nWith this refund gone, a later refund of the same payment takes ${input.excess} less off the host's share than was worked out, and that take-back was already paid: send ${input.excess} more to the host in Stripe.` : "") +
      (input.fromOwnAccount ? fromOwnAccountWords(input.hostName, input.fromOwnAccount) : ""),
  };
}

/**
 * A reversal made by hand took money for a take-back that had already ended: paid (the host paid twice), or called
 * off (it was taken after Connect had said it would not be). Either way it is owed back to her. The app does not give
 * it back by itself.
 */
/**
 * What the founder reads after entering an objection that came by email (takeback.ts, holdDebt), on the take-back's
 * page and on the dispute's page alike. `false`: nothing was entered.
 */
export function heldNotice(outcome: "held" | "recorded" | "in_time" | "late" | false): string {
  if (outcome === "held") return "Held. Nothing is taken until you have decided: answer the host, or call the take-back off.";
  if (outcome === "recorded") return 'Written down. Stripe is being asked for this money right now, and nothing is sent to Stripe again. If Stripe did not take it, the take-back is held for your decision. If Stripe did, and her email had arrived before, it goes onto the list "Owed by hand".';
  if (outcome === "in_time") return 'Written down. Her email arrived before the money was taken, so this is now on the list "Owed by hand" (on the page "Money hosts owe back"): look at it, and give the money back by hand if she is right.';
  if (outcome === "late") return "Written down. Her email arrived after the money was taken, so nothing changes.";
  return "An objection cannot be entered here any more: one is on record already, or the take-back was answered, called off or settled.";
}

/**
 * For the founder: an objection was entered while Stripe's answer to a taking was still out, and the answer is that
 * the money was taken, after her email had arrived (plans/45-phone-apps/19b-settling-money.md).
 */
export function objectionInTimeWordsForFounder(facts: DebtFacts): Told {
  return {
    subject: `To look at: ${facts.amount} was taken from ${facts.hostName} after an objection made in time`,
    text:
      `You entered an objection of ${facts.hostName} to the take-back of ${facts.amount} for ${facts.what} while Stripe's answer was still missing. Stripe has answered now: the money was taken, and by Stripe's own time that was after her email had arrived.\n\n` +
      `The app gives nothing back by itself. This one needs you: read her objection, and if she is right, send the money back to the host in Stripe. It stays on the list "Owed by hand", on the page "Money hosts owe back", until you close it there with a note.`,
  };
}

export function handTwiceWords(role: "host" | "founder", facts: DebtFacts, over: string, ended: "paid" | "called_off" = "paid"): Told {
  return role === "host"
    ? {
        subject: `${APP_NAME} owes you ${over} back`,
        text:
          `${over} was taken from your Stripe balance for ${facts.what}, by a person at ${APP_NAME}, ${ended === "paid" ? "although what you owed back for that payment had already been settled" : `although ${APP_NAME} had called that take-back off`}. That money is yours.\n\n` +
          `A person at ${APP_NAME} will give the ${over} back to you. You do not need to do anything; if you hear nothing within a few days, write to us at ${facts.supportEmail}.`,
      }
    : {
        subject: ended === "paid" ? `To settle by hand: ${facts.hostName} has paid ${over} twice` : `To settle by hand: ${over} was taken from ${facts.hostName} after the take-back was called off`,
        text:
          `You recorded that a reversal made by hand at Stripe was for a take-back from ${facts.hostName} (for ${facts.what}) that had already ${ended === "paid" ? "been paid" : "been called off"}. So ${over} was taken from the host ${ended === "paid" ? "on top of it" : "although nothing was owed for it any more"}.\n\n` +
          `The app does not give the amount back by itself. This one needs you: send ${over} to the host in Stripe. The host has been told that a person will do that.`,
      };
}

/**
 * To the host, when a refund that had made her share smaller BEFORE she collected fails after all: the part of her
 * share that the refund had taken off was never sent to her. The app does not send it by itself.
 */
export function shareRestoredWords(input: { what: string; customerName: string; underpaid: string; supportEmail: string }): Told {
  return {
    subject: `${APP_NAME} owes you ${input.underpaid}`,
    text:
      `${APP_NAME} had refunded ${input.customerName} part of ${input.what} before you collected, so your share was smaller when it was sent to you. That refund did not go through after all: the customer's bank sent the money back.\n\n` +
      `So ${input.underpaid} of your share was never sent to you. A person at ${APP_NAME} will look at this and send it to you. You do not need to do anything; if you hear nothing within a few days, write to us at ${input.supportEmail}.`,
  };
}

/**
 * To the founder: a take-back is larger than what the app's own record says is left to take out of its transfer
 * (what was sent, less what was taken back, less the parts of reversals made by hand that were accounted for, less
 * what the host paid back outside the app). The app takes nothing for it, and it is the founder's to settle.
 */
export function noRoomWordsForFounder(facts: DebtFacts, room: string): Told {
  return {
    subject: `A take-back is on hold: more is owed than can still be taken (${facts.hostName}, ${facts.amount})`,
    text:
      `The app was about to ask Stripe to take ${facts.amount} back from ${facts.hostName} (for ${facts.what}). By its own record only ${room} can still be taken out of that transfer: what was sent, less what was already taken back, less what you recorded of reversals made by hand, less what the host paid back outside the app.\n\n` +
      `So nothing is taken now. The app looks again on every pass and takes it by itself as soon as it fits (if what is owed becomes less, say), so do not also collect it another way without recording that: on the take-back's page (linked below), record how it was settled, or call it off.`,
  };
}

/**
 * To the host, when an earlier refund of the same payment failed after all and a later refund's take-back comes out
 * lower for it: what was written before, and what is owed now (or that nothing is).
 */
export function loweredWords(facts: DebtFacts, was: string, now: "lower" | "nothing" | "covered"): Told {
  const why = `An earlier refund of the same payment (${facts.what}) did not go through after all: the customer's bank sent it back. With that one gone, this refund takes less off your share than we had worked out.`;
  if (now === "nothing") return { subject: `Nothing is owed after all: ${was}`, text: `We had written that you owe ${APP_NAME} ${was} back. ${why}\n\nNothing is owed for it any more, and nothing is taken.` };
  // What a person at Connect already took at Stripe covers all that is owed now: nothing more is taken.
  if (now === "covered") return { subject: `Nothing more is owed: ${was}`, text: `We had written that you owe ${APP_NAME} ${was} back. ${why}\n\nWhat has already been taken from your Stripe balance for it covers all that is owed now. Nothing more is taken.` };
  return {
    subject: `Less is owed than we wrote: ${facts.byHand?.assessed ?? facts.amount} instead of ${was}`,
    text: `We had written that you owe ${APP_NAME} ${was} back. ${why}\n\nWhat you owe for it is now ${facts.byHand?.assessed ?? facts.amount}${facts.byHand ? `, of which ${facts.byHand.taken} has already been taken` : ""}. Everything else stays as it was: the day, and how to tell us that you think it is wrong.`,
  };
}

/**
 * To the founder: Stripe's total of refunds on a charge is not the app's, so the app works out no take-back for that
 * payment until the two agree. Mostly a refund was made at Stripe itself, outside the app.
 */
export function refundTotalsWordsForFounder(input: { what: string; hostName: string; atStripe: string; inApp: string }): Told {
  return {
    subject: `Refunds at Stripe and in the app do not agree: ${input.hostName}`,
    text:
      `For ${input.what}, Stripe shows ${input.atStripe} refunded on the charge, and the app has ${input.inApp}.\n\n` +
      `Mostly that means a refund was made at Stripe itself and not through the app (the app does not know such a refund). It can also be a refund that failed at Stripe after it had gone through, which the app undoes by itself within minutes; then this settles without you.\n\n` +
      `Until the two agree, the app works out no take-back from ${input.hostName} for this payment, neither after a refund nor after a lost bank dispute, and takes nothing for one. If a refund was made at Stripe outside the app, what the host owes for it has to be settled by hand.`,
  };
}

/**
 * To the founder: a refund of a contribution or a tip failed at Stripe after it had been confirmed, and it had no
 * take-back (it was given before the host collected, or in the old way from Connect's own money).
 */
export function contributionRefundFailedWordsForFounder(input: { what: string; customerName: string; hostName: string; refunded: string; reason: string; connectsOwn: boolean; underpaid: string | null; fromOwnAccount?: string | null; byDispute?: boolean }): Told {
  return {
    subject: "A refund failed at Stripe after it was confirmed",
    text:
      `The refund of ${input.refunded} for ${input.what} did not go through after all. Stripe first confirmed it and then reported that it failed (${input.reason}): the customer's bank sent the money back. ${input.customerName} did not get the money.\n\n` +
      `The app has undone its record of it: the payment counts as refunded by that much less, and ${input.connectsOwn ? `${APP_NAME}'s cost for it is off the books` : `${input.hostName}'s share of the payment is whole again`}. ` +
      (input.byDispute
        ? `It is not sent again. ${disputeDecidesWords(input.customerName)}`
        : `It is not sent again: after a refund has failed, Stripe says to pay the customer another way. This one needs you: ask ${input.customerName} how they want the money, and pay it by hand. It is on the list "Owed by hand".`) +
      (input.underpaid ? `\n\n${input.hostName} collected their share while it was smaller: ${input.underpaid} more is theirs now. The app does not send it by itself. Send it to them in Stripe.` : "") +
      (input.fromOwnAccount ? fromOwnAccountWords(input.hostName, input.fromOwnAccount) : ""),
  };
}
