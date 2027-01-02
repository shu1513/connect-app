/**
 * The words of the emails about a decision of the app's people on a host's page or on an account: her page goes
 * live (by itself, or by staff), staff decline or suspend it, staff take a confirmed account off, or staff close
 * the whole account. Kept apart from the sending (see emails.ts and closing.ts) so they can be read and tested on
 * their own.
 *
 * Each is written in the language of the person who RECEIVES it, never of the staff member who pressed
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5j): the sentences are the areas
 * "profile-email" and "profile-email-terms" (./email-words.ts), handed in as that person reads them
 * (`profileEmailSaid`, ./email-said.ts). Left out, they are English, to the letter as these emails always were.
 *
 * A reason is saved in English with the decision, and stays as saved: a rule's title and what staff typed. The
 * email looks the rule's title up in the receiver's language, as the page of a paused account does
 * (`pauseReasonSaid`), and writes what staff typed as typed.
 *
 * No database and no network.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { pauseReasonSaid } from "@/lib/safety/paused-words";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { ENGLISH_PROFILE_EMAIL, PROFILE_EMAIL_TERMS, type ProfileEmailSaid } from "./email-words";

type Email = { subject: string; text: string };

/** A saved reason as its receiver reads it: the rule's title in their language, what staff typed as typed. */
const reasonSaid = (said: ProfileEmailSaid, reason: string): string => pauseReasonSaid(said.paused, reason, said.language);

export function profileDecisionEmail(
  decision: "approved" | "declined" | "suspended",
  host: { name: string; handle: string; hidden?: boolean; unlisted?: boolean },
  url: string,
  /** Why the page was declined or suspended: the rule and the facts (plans/46, decision 11). The Host Agreement promises it (17.4). */
  reason: string | null = null,
  said: ProfileEmailSaid = ENGLISH_PROFILE_EMAIL,
): Email {
  const { own, terms, frame, language } = said;
  const hosting = `${url}/host`;
  const why = reason ? ["", terms.theReason, "", reasonSaid(said, reason)] : [];
  // A declined page stays declined until staff change it (plans/62-stand-in-hosts.md, decision 26): no "change it and we look again".
  const mistake = say(terms.mistakeWrite, { supportEmail: SUPPORT_EMAIL }, language);
  const written = {
    approved: {
      subject: own.approvedSubject,
      lines: [host.hidden ? own.approvedHidden : say(host.unlisted ? own.approvedUnlisted : own.approvedPublic, { url: `${url}/@${host.handle}` }, language), "", own.approvedNext, hosting],
    },
    declined: { subject: terms.declinedSubject, lines: [terms.declined, ...why, "", mistake] },
    suspended: { subject: terms.suspendedSubject, lines: [terms.suspended, ...why, "", mistake] },
  }[decision];
  return { subject: say(written.subject, { app: APP_NAME }, language), text: [frame.hi(host.name), "", ...written.lines, "", frame.footer()].join("\n") };
}

/**
 * The email when staff take a confirmed account off (plans/62-stand-in-hosts.md, part 2, decision 21). `account`:
 * the network and the account's name ("Instagram @maya"). `hidden`: it was a host's last confirmed account, so her
 * page is not shown. `hosting` false: the person has no host profile and had connected the account for their photo
 * (plans/129-customers-connect-accounts.md); their email speaks of the account and the Account page.
 */
export function accountTakenOffEmail(input: { name: string; account: string; hidden: boolean; hosting?: boolean; url: string }, said: ProfileEmailSaid = ENGLISH_PROFILE_EMAIL): Email {
  const { own, terms, frame, language } = said;
  const fills = { account: input.account, app: APP_NAME };
  if (input.hosting === false) {
    return {
      subject: say(own.takenOffAccountSubject, { app: APP_NAME }, language),
      text: [frame.hi(input.name), "", say(own.takenOffAccount, fills, language), "", own.connectAgain, `${input.url}/account`, "", own.mistakeAnswer].join("\n"),
    };
  }
  return {
    subject: say(own.takenOffProfileSubject, { app: APP_NAME }, language),
    text: [frame.hi(input.name), "", say(own.takenOffProfile, fills, language), ...(input.hidden ? ["", terms.pageNeedsAccount] : []), "", own.confirmAgain, `${input.url}/account#social`, "", own.mistakeAnswer].join("\n"),
  };
}

/**
 * The one email about an account the app's people closed. `reason`: as the founder's form wrote it down, in
 * English: a rule's title and what was typed, or that the person asked for it, and what was typed. The sentence
 * the form itself writes is looked up; what a person typed stays as typed.
 */
export function accountClosedEmail(input: { name: string; reason: string }, said: ProfileEmailSaid = ENGLISH_PROFILE_EMAIL): Email {
  const { terms, frame, language } = said;
  const asked = PROFILE_EMAIL_TERMS.closedOwnRequest;
  const reason = input.reason === asked ? terms.closedOwnRequest : input.reason.startsWith(`${asked} `) ? `${terms.closedOwnRequest}${input.reason.slice(asked.length)}` : reasonSaid(said, input.reason);
  return {
    subject: say(terms.closedSubject, { app: APP_NAME }, language),
    text: [frame.hi(input.name), say(terms.closed, { app: APP_NAME }, language), terms.theReason, reason, say(terms.mistakeWrite, { supportEmail: SUPPORT_EMAIL }, language), frame.footer()].join("\n\n"),
  };
}
