import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The emails about a contribution and about a tip, to the letter and in the receiver's language
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5i). Their sentences moved out of ./emails.ts
 * into two words objects (./contribution-email-words.ts), and ./contribution-email-texts.ts puts each email
 * together:
 *
 *  1. what an English receiver is written is compared with THE CODE AS IT STOOD BEFORE THE MOVE, copied below
 *     unchanged (./emails.ts at commit 94803708), for every email, every reading of it and a spread of people,
 *     amounts, moments and time zones; and two emails are written out whole;
 *  2. a German receiver is written in German words (made up here: no language has a translation yet) while the
 *     other person of the contribution is written in English, with blanks in another order;
 *  3. the two areas are the website's alone.
 *
 * Nothing is read from a database: the step is stood in for, and what would be written to the outbox is kept.
 */
const made = vi.hoisted(() => ({
  /** What was handed to the outbox. */
  sent: [] as Array<{ to: string; key: string; subject: string; text: string }>,
  /** What the founders were told. */
  founders: [] as Array<{ key: string; subject: string; text: string }>,
  /** The languages the founder has open. */
  open: [] as string[],
  /** How often the founder's list was read. */
  listRead: 0,
  /** A German reader's translations, by area: made up in a test. */
  german: {} as Record<string, Record<string, readonly [string, string]>>,
}));

// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));
vi.mock("@/lib/email", async (actual) => ({ ...(await actual<typeof import("@/lib/email")>()), queueEmail: async (_tx: unknown, email: (typeof made.sent)[number]) => void made.sent.push(email) }));
vi.mock("@/lib/projects/picture-steps", () => ({ tellFounders: async (_tx: unknown, message: (typeof made.founders)[number]) => void made.founders.push(message) }));
vi.mock("@/lib/safety/switches", () => ({ switches: async () => (made.listRead++, { openLanguages: made.open }) }));
// German words are the made-up ones of a test, whatever the translation files hold; every other language is read as always.
vi.mock("@/lib/words", async (actual) => {
  const real = await actual<typeof import("@/lib/words")>();
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  return { ...real, wordsIn: (language: string, area: string, english: unknown) => (language === "de" ? translated(english, made.german[area] ?? {}) : real.wordsIn(language as never, area, english)) };
});

import { schema } from "@/db";
import type { Contribution } from "@/db/schema";
import { ACCOUNT_WEB_WORDS } from "@/lib/account/account-web-words";
import { whenFor } from "@/lib/booking/emails";
import { whenSaid } from "@/lib/disputes/when-said";
import { EMAIL_FRAME } from "@/lib/email-frame-words";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { CALL_NOW_WORDS } from "@/lib/home/call-now-words";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import { sentencesOf, shownWaiting, type Translations } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { MEMBER_TERMS } from "@/lib/membership/member-sentences";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { AREAS, words, type Area } from "@/words/areas";
import { CONTRIBUTION_EMAIL, CONTRIBUTION_EMAIL_TERMS } from "./contribution-email-words";
import { CONTRIBUTION_TERMS } from "./contribution-terms-words";
import { CONTRIBUTION_WORDS } from "./contribution-words";
import * as emails from "./emails";
import { TIP_TERMS_WORDS } from "./tip-terms-words";
import { agreementBox, agreementBoxQuoted, agreementBoxSaid, CONTRIBUTION_WORDING_VERSION } from "./wording";

const money = moneyText;
const P = CONTRIBUTION_EMAIL;
const T = CONTRIBUTION_EMAIL_TERMS;

type Person = { id: string; name: string; email: string; timeZone: string | null; language: string | null };
type Rows = { users: Person[]; profiles: Array<{ displayName: string }>; projects: Array<{ name: string }>; agreed: Array<{ version: string; amountCents: number }>; calls: Array<{ startsAt: Date }> };

/** The database step, stood in for: each read answers with the rows of the table it asks. */
const txOf = (rows: Rows) =>
  ({
    select: () => ({
      from: (table: unknown) => {
        const found: unknown[] = table === schema.user ? rows.users : table === schema.hostProfiles ? rows.profiles : table === schema.projects ? rows.projects : table === schema.contributionAgreements ? rows.agreed : table === schema.calls ? rows.calls : [];
        const step: Record<string, unknown> = { where: () => step, orderBy: () => step, limit: () => step, then: (done: (value: unknown[]) => unknown) => Promise.resolve(found).then(done) };
        return step;
      },
    }),
  }) as never;

const GIVER: Person = { id: "g1", name: "Sam Park", email: "sam@example.test", timeZone: "Europe/Berlin", language: null };
const HOST: Person = { id: "h1", name: "Maya Lopez", email: "maya@example.test", timeZone: "America/New_York", language: null };
const AT = new Date("2026-12-01T13:15:00Z");
const ROWS: Rows = { users: [HOST, GIVER], profiles: [{ displayName: "Maya L." }], projects: [{ name: "Album" }], agreed: [], calls: [{ startsAt: AT }] };
const contributionOf = (more: Partial<Contribution> = {}) => ({ id: "c1", hostId: "h1", contributorId: "g1", projectId: "p1", kind: "monthly", amountCents: 1000, tipCents: null, callId: null, status: "running", accountPausedAt: null, firstHoldAt: AT, ...more }) as Contribution;
const FOOTER = `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`;
const APP = "https://app.example.test";

/** What one step writes to the outbox. */
async function written(rows: Rows, step: (tx: never) => Promise<void>) {
  made.sent.length = 0;
  await step(txOf(rows));
  return made.sent.map((email) => ({ ...email }));
}

beforeEach(() => {
  made.sent.length = 0;
  made.founders.length = 0;
  made.open = [];
  made.listRead = 0;
  made.german = {};
  process.env.BETTER_AUTH_URL = `${APP}/`;
});

// ---------------------------------------------------------------------------------------------------------------
// The code as it stood before the move (./emails.ts at commit 94803708): each email's subject and text, unchanged,
// with the reads of the database taken out (`parts` is what `partsOf` gave).
// ---------------------------------------------------------------------------------------------------------------
type PartsBefore = { host: Person; giver: Person; hostName: string; projectName: string };
const footer = `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`;
const appUrl = () => APP;
const contributionPage = (contribution: Pick<Contribution, "id">) => `${appUrl()}/contributions/${contribution.id}`;

function whyLetGoBefore(how: string | null, hostName: string, tip = false): string {
  switch (how) {
    case "cancelled":
    case "stopped":
      return "You cancelled it.";
    case "host_let_go":
      return `${hostName} let it go.`;
    case "project_ended":
      return `${hostName} ended the project.`;
    case "hold_lost":
      return "Your bank let the hold go by itself.";
    case "not_taken_in_time":
    case "no_hold_end":
      return "It could not be taken in time, so it was let go.";
    case "saved_card":
      return `The card is one that is saved for something else on ${APP_NAME}, so it was not used.`;
    case "switch":
      return tip ? "Tips are paused at the moment." : "Contributions to this project are paused at the moment.";
    case "account_paused":
      return "One of the two accounts was paused.";
    default:
      return "It could no longer go ahead.";
  }
}

function whyEndedBefore(how: string, hostName: string): string {
  switch (how) {
    case "stopped":
      return "You stopped it.";
    case "project_ended":
      return `${hostName} ended the project.`;
    case "given_up":
      return "No payment could be put in place for 7 days.";
    case "never_again":
      return "Your bank told us not to try your card again.";
    case "card_gone":
      return "The card you saved for it is no longer there.";
    case "dispute":
      return "Your bank disputed one of its charges.";
    default:
      return "It can no longer go on.";
  }
}

const before = {
  agreement({ giver, hostName, projectName }: PartsBefore, contribution: Contribution, agreed: { version: string; amountCents: number } | undefined) {
    return {
      to: giver.email,
      key: `contribution-agreed:${contribution.id}`,
      subject: `Your monthly contribution to ${hostName}'s project: ${money(contribution.amountCents)} a month`,
      text:
        `Hi ${giver.name},\n\nYou ticked this box:\n\n"${agreementBox(agreed?.amountCents ?? contribution.amountCents, agreed?.version)}"\n\nYour contribution supports ${hostName}'s project "${projectName}".\n\n` +
        `It does not buy a call or any promised reward, and it is not a donation to a charity.\n\n` +
        `Before each month's money is taken you get an email with the exact moment, and until that moment you can cancel that month's payment and pay nothing for it.\n\n` +
        `To stop: open "My account", "Projects I support", and choose "Stop contributing". It takes effect at once. Or use this link: ${contributionPage(contribution)}\n\n${footer}\n`,
    };
  },
  hold({ giver, hostName, projectName }: PartsBefore, contribution: Contribution, payment: { id: string; amountCents: number; takeAt: Date }) {
    if (contribution.kind === "tip") {
      const tipCents = contribution.tipCents ?? payment.amountCents;
      return {
        to: giver.email,
        key: `contribution-hold:${payment.id}`,
        subject: `Your tip for ${hostName}: ${money(payment.amountCents)}`,
        text:
          `Hi ${giver.name},\n\n${money(payment.amountCents)} is held on your card, through ${APP_NAME}: a tip for ${hostName}. A payment fee of ${money(payment.amountCents - tipCents)} comes out of it, and ${hostName} receives ${money(tipCents)}.\n\n` +
          `The money is taken on ${whenFor(giver, payment.takeAt)}. Until then you can cancel it, and nothing is charged: ${contributionPage(contribution)}\n\n` +
          `After the money has been taken, giving it back is ${hostName}'s decision. A tip is a thank-you for a call that has taken place; it does not buy a call or any promised reward, and it is not a donation to a charity.\n\n` +
          `This email is your receipt. No other email is sent when the money is taken.\n\n${footer}\n`,
      };
    }
    return {
      to: giver.email,
      key: `contribution-hold:${payment.id}`,
      subject: `Your contribution to ${hostName}'s project: ${money(payment.amountCents)}`,
      text:
        `Hi ${giver.name},\n\n${money(payment.amountCents)} is held on your card for your ${contribution.kind === "monthly" ? "monthly contribution" : "contribution"} to ${hostName}'s project "${projectName}", through ${APP_NAME}.\n\n` +
        `The money is taken on ${whenFor(giver, payment.takeAt)}. Until then you can cancel this payment, and nothing is charged: ${contributionPage(contribution)}\n\n` +
        `After the money has been taken, giving it back is ${hostName}'s decision. A contribution supports the project; it does not buy a call or any promised reward, and it is not a donation to a charity.\n\n` +
        `This email is your receipt. No other email is sent when the money is taken.\n\n${footer}\n`,
    };
  },
  failed({ giver, hostName }: PartsBefore, contribution: Contribution, payment: { id: string; amountCents: number }, input: { failedTry: number; needsAction: boolean; giveUpAt: Date }) {
    return {
      to: giver.email,
      key: `contribution-failed:${payment.id}:${input.failedTry}`,
      subject: input.needsAction ? `Your bank wants you to confirm your contribution to ${hostName}'s project` : `Your monthly contribution to ${hostName}'s project did not go through`,
      text:
        `Hi ${giver.name},\n\n` +
        (input.needsAction ? `Your bank wants you to confirm this month's ${money(payment.amountCents)} for ${hostName}'s project yourself. ` : `This month's ${money(payment.amountCents)} for ${hostName}'s project could not be held on your card. `) +
        `Nothing has been charged.\n\nYou can pay here, with the same card or another: ${contributionPage(contribution)}\n\n` +
        (input.needsAction ? "" : `We also try your card again by ourselves over the next days. `) +
        `If no payment is in place by ${whenFor(giver, input.giveUpAt)}, your monthly contribution is stopped. Nothing is owed: a month that was not paid is simply not paid.\n\n${footer}\n`,
    };
  },
  nothingCharged({ giver, hostName }: PartsBefore, contribution: Contribution, payment: { id: string; amountCents: number; endedHow: string | null }) {
    const goesOn = contribution.kind === "monthly" && contribution.status === "running";
    if (contribution.kind === "tip") {
      return {
        to: giver.email,
        key: `contribution-let-go:${payment.id}`,
        subject: `Nothing was charged: your tip for ${hostName}`,
        text:
          `Hi ${giver.name},\n\nThe ${money(payment.amountCents)} that was held on your card for your tip to ${hostName} has been let go. Nothing was charged. ${whyLetGoBefore(payment.endedHow, hostName, true)}\n\n` +
          `Your bank may still show the hold for a few days before it disappears.\n\n${footer}\n`,
      };
    }
    return {
      to: giver.email,
      key: `contribution-let-go:${payment.id}`,
      subject: `Nothing was charged: your ${money(payment.amountCents)} for ${hostName}'s project`,
      text:
        `Hi ${giver.name},\n\nThe ${money(payment.amountCents)} that was held on your card for ${hostName}'s project has been let go. Nothing was charged. ${whyLetGoBefore(payment.endedHow, hostName)}\n\n` +
        `Your bank may still show the hold for a few days before it disappears.\n\n` +
        (goesOn
          ? contribution.accountPausedAt
            ? `Your monthly contribution is paused, not ended: it carries on by itself when that pause is over. You can stop it here: ${contributionPage(contribution)}\n\n`
            : `Your monthly contribution goes on: the next payment is on its usual day. You can stop it here: ${contributionPage(contribution)}\n\n`
          : "") +
        `${footer}\n`,
    };
  },
  refund({ giver, hostName }: PartsBefore, contribution: Contribution, refund: { id: string; amountCents: number }) {
    if (contribution.kind === "tip") {
      return {
        to: giver.email,
        key: `contribution-refund:${refund.id}`,
        subject: `${money(refund.amountCents)} of your tip for ${hostName} was paid back`,
        text: `Hi ${giver.name},\n\n${money(refund.amountCents)} of what you paid for your tip to ${hostName} has been paid back to your card. Banks usually show it within 5 to 10 days.\n\nYour tip: ${contributionPage(contribution)}\n\n${footer}\n`,
      };
    }
    return {
      to: giver.email,
      key: `contribution-refund:${refund.id}`,
      subject: `${money(refund.amountCents)} of your contribution to ${hostName}'s project was paid back`,
      text: `Hi ${giver.name},\n\n${money(refund.amountCents)} of your contribution to ${hostName}'s project has been paid back to your card. Banks usually show it within 5 to 10 days.\n\nYour contribution: ${contributionPage(contribution)}\n\n${footer}\n`,
    };
  },
  accountPaused({ giver, hostName, projectName }: PartsBefore, contribution: Contribution, at: Date) {
    return {
      to: giver.email,
      key: `contribution-account-paused:${contribution.id}:${at.getTime()}`,
      subject: `Your monthly contribution to ${hostName}'s project is paused`,
      text:
        `Hi ${giver.name},\n\nYour monthly contribution of ${money(contribution.amountCents)} to ${hostName}'s project "${projectName}" is paused, because one of the two accounts was paused.\n\n` +
        `No new payment is started while it is paused. A payment that was only held is let go (if one was being made at that very moment, it is let go or paid back in full). Money that was already taken before is not returned by this.\n\n` +
        `When that pause is over, your contribution carries on by itself, and the months in between are never charged. We write to you when that happens; a monthly payment is first only held and taken three days later, so there is time to stop it. You can stop it at any time, also now: ${appUrl()}/contributions/${contribution.id}\n\n${footer}\n`,
    };
  },
  carriesOn({ giver, hostName, projectName }: PartsBefore, contribution: Contribution, next: Date | "now" | "waits", at: Date) {
    const what =
      next === "waits"
        ? "Contributions to this project are not being taken at the moment for another reason, so nothing is held until that is over as well."
        : `${next === "now" ? "The next payment can be held on your card from today." : `The next payment is held on your card on ${whenFor(giver, next)}.`} It is first only held, and taken three days later: until then you can cancel it and pay nothing.`;
    return {
      to: giver.email,
      key: `contribution-carries-on:${contribution.id}:${at.getTime()}`,
      subject: `Your monthly contribution to ${hostName}'s project carries on`,
      text:
        `Hi ${giver.name},\n\nYour monthly contribution of ${money(contribution.amountCents)} to ${hostName}'s project "${projectName}" was paused because one of the two accounts was paused. That pause is over, so your contribution carries on.\n\n` +
        `The months that passed while it was paused are not charged, now or later. ${what}\n\n` +
        `If you do not want it to carry on, stop it here: ${appUrl()}/contributions/${contribution.id}\n\n${footer}\n`,
    };
  },
  ended({ giver, host, hostName, projectName }: PartsBefore, contribution: Contribution, how: string) {
    const out = [
      {
        to: giver.email,
        key: `contribution-ended:${contribution.id}`,
        subject: `Your monthly contribution to ${hostName}'s project has ended`,
        text:
          `Hi ${giver.name},\n\nYour monthly contribution of ${money(contribution.amountCents)} to ${hostName}'s project "${projectName}" has ended. ${whyEndedBefore(how, hostName)}\n\n` +
          `No further month is held or taken. A payment that was only held is let go, and you are told when that is done. Money that was already taken is not returned by this.\n\n${footer}\n`,
      },
    ];
    if (["stopped", "given_up", "never_again", "card_gone", "dispute"].includes(how)) {
      out.push({
        to: host.email,
        key: `contribution-ended-host:${contribution.id}`,
        subject: `A monthly contribution to "${projectName}" has ended`,
        text: `Hi ${host.name},\n\n${giver.name}'s monthly contribution of ${money(contribution.amountCents)} to your project "${projectName}" has ended. ${how === "stopped" ? "They stopped it." : how === "dispute" ? "Their bank disputed one of its charges." : "Its payment could not be made."}\n\nYour project: ${appUrl()}/host/project\n\n${footer}\n`,
      });
    }
    return out;
  },
  projectEnded({ giver, hostName, projectName }: PartsBefore, input: { projectId: string; contributorId: string }) {
    return {
      to: giver.email,
      key: `project-ended:${input.projectId}:${input.contributorId}`,
      subject: `${hostName}'s project "${projectName}" has ended`,
      text: `Hi ${giver.name},\n\n${hostName} has ended the project "${projectName}", which you contributed to. Its diary stays readable, marked as ended, and it takes no more contributions.\n\nNothing changes about what you paid: money that was taken stays with the project. Your contributions are on "My account", under "Projects I support": ${appUrl()}/account\n\n${footer}\n`,
    };
  },
  newContributor({ giver, host, projectName }: PartsBefore, contribution: Contribution, call: { startsAt: Date } | undefined) {
    if (contribution.kind === "tip") {
      const tipCents = contribution.tipCents ?? contribution.amountCents;
      return {
        to: host.email,
        key: `tip-new:${contribution.callId ?? contribution.id}`,
        subject: `${giver.name} sent you a tip of ${money(contribution.amountCents)}`,
        text:
          `Hi ${host.name},\n\n${giver.name} sent you a tip of ${money(contribution.amountCents)}${call ? ` for your call on ${whenFor(host, call.startsAt)}` : ""}. A payment fee of ${money(contribution.amountCents - tipCents)} comes out of it, and ${money(tipCents)} is yours once the money has been taken.\n\n` +
          `The amount is first only held on their card and normally taken three days later. Until then they, or you, can let it go. It appears with your earnings once the money has been taken.\n\n` +
          `${contribution.callId ? `The call: ${appUrl()}/calls/${contribution.callId}/results\n\n` : ""}${footer}\n`,
      };
    }
    return {
      to: host.email,
      key: `contribution-new:${contribution.id}`,
      subject: `${giver.name} contributes to "${projectName}"`,
      text:
        `Hi ${host.name},\n\n${giver.name} contributes ${money(contribution.amountCents)}${contribution.kind === "monthly" ? " every month" : ""} to your project "${projectName}".\n\n` +
        `The amount is first only held on their card and normally taken three days later. Until then they, or you, can let it go. Your share appears with your earnings once the money has been taken.\n\nYour project: ${appUrl()}/host/project\n\n${footer}\n`,
    };
  },
};

const LET_GO = ["cancelled", "stopped", "host_let_go", "project_ended", "hold_lost", "not_taken_in_time", "no_hold_end", "saved_card", "switch", "account_paused", "something else", null];
const ENDED = ["stopped", "project_ended", "given_up", "never_again", "card_gone", "dispute", "blocked", "account_closed"];

describe("an English receiver's email is to the letter what it was before the sentences moved", () => {
  it("every email, in every reading, for a spread of people, amounts, moments and time zones", async () => {
    let compared = 0;
    const same = async (label: string, rows: Rows, step: (tx: never) => Promise<void>, expected: unknown[]) => {
      expect(await written(rows, step), label).toEqual(expected);
      compared++;
    };
    const zones = ["America/Los_Angeles", "Europe/Berlin", "Asia/Kolkata", null];
    const moments = ["2026-12-01T07:15:00Z", "2026-07-04T16:00:00Z", "2027-01-01T00:00:00Z"].map((at) => new Date(at));
    // Nobody's language is open, as today: a kept language changes nothing.
    const kept = [null, "en", "de"];
    for (const [z, timeZone] of zones.entries()) {
      for (const [a, amountCents] of [200, 1050, 123456].entries()) {
        const when = moments[(z + a) % moments.length];
        // (A name with braces in it is written as it is: what fills a blank is never read again.)
        const giver: Person = { id: "g1", name: z % 2 ? "Sam Park" : "Sám O'Neil {x}", email: "sam@example.test", timeZone, language: kept[(z + a) % 3] };
        const host: Person = { id: "h1", name: "Maya Lopez", email: "maya@example.test", timeZone: zones[(z + 1) % zones.length], language: kept[a % 3] };
        for (const withProfile of [true, false]) {
          for (const withProject of [true, false]) {
            const rows: Rows = { users: [host, giver], profiles: withProfile ? [{ displayName: "Maya L." }] : [], projects: withProject ? [{ name: 'Album "One"' }] : [], agreed: [], calls: [{ startsAt: when }] };
            const parts: PartsBefore = { host, giver, hostName: withProfile ? "Maya L." : host.name, projectName: withProject ? 'Album "One"' : "their project" };
            const tag = `zone ${timeZone}, ${amountCents}, profile ${withProfile}, project ${withProject}`;
            for (const kind of ["once", "monthly", "tip"]) {
              for (const tipCents of kind === "tip" ? [null, amountCents - 36] : [null]) {
                for (const callId of kind === "tip" ? [null, "call1"] : [null]) {
                  const c = contributionOf({ kind, amountCents, tipCents, callId, projectId: withProject ? "p1" : null, firstHoldAt: when });
                  const t = `${tag}, ${kind}, tip ${tipCents}, call ${callId}`;
                  for (const version of [undefined, "2026-11-19", "2026-11-20", "2026-12-10", CONTRIBUTION_WORDING_VERSION, "never"]) {
                    const agreed = version ? { version, amountCents: amountCents + 100 } : undefined;
                    await same(`agreed ${t} ${version}`, { ...rows, agreed: agreed ? [agreed] : [] }, (tx) => emails.queueAgreementEmail(tx, c), kind === "monthly" ? [before.agreement(parts, c, agreed)] : []);
                  }
                  const payment = { id: "pay1", amountCents, takeAt: when };
                  await same(`hold ${t}`, rows, (tx) => emails.queueHoldEmail(tx, c, payment), [before.hold(parts, c, payment)]);
                  await same(`no hold ${t}`, rows, (tx) => emails.queueHoldEmail(tx, c, { ...payment, takeAt: null }), []);
                  for (const needsAction of [true, false]) {
                    const input = { failedTry: 2, needsAction, giveUpAt: when };
                    await same(`failed ${t} ${needsAction}`, rows, (tx) => emails.queuePaymentFailedEmail(tx, c, payment, input), [before.failed(parts, c, payment, input)]);
                  }
                  for (const endedHow of LET_GO) {
                    for (const [status, accountPausedAt] of [
                      ["running", null],
                      ["running", when],
                      ["ended", null],
                    ] as const) {
                      const now = { ...c, status, accountPausedAt } as Contribution;
                      const gone = { id: "pay1", amountCents, authorisedAt: when, endedHow };
                      await same(`let go ${t} ${endedHow} ${status} ${!!accountPausedAt}`, rows, (tx) => emails.queueNothingChargedEmail(tx, now, gone), [before.nothingCharged(parts, now, gone)]);
                    }
                  }
                  await same(`never held ${t}`, rows, (tx) => emails.queueNothingChargedEmail(tx, c, { id: "pay1", amountCents, authorisedAt: null, endedHow: "cancelled" }), []);
                  const refund = { id: "r1", amountCents: amountCents - 100 };
                  await same(`refund ${t}`, rows, (tx) => emails.queueRefundEmail(tx, c, refund), [before.refund(parts, c, refund)]);
                  await same(`paused ${t}`, rows, (tx) => emails.queueAccountPausedEmail(tx, c, when), [before.accountPaused(parts, c, when)]);
                  for (const next of [when, "now", "waits"] as const) await same(`carries on ${t} ${String(next)}`, rows, (tx) => emails.queueCarriesOnEmail(tx, c, next, when), [before.carriesOn(parts, c, next, when)]);
                  for (const how of ENDED) await same(`ended ${t} ${how}`, rows, (tx) => emails.queueEndedEmails(tx, c, how), kind === "monthly" ? before.ended(parts, c, how) : []);
                  await same(`ended, never held ${t}`, rows, (tx) => emails.queueEndedEmails(tx, { ...c, firstHoldAt: null } as Contribution, "stopped"), []);
                  await same(`new ${t}`, rows, (tx) => emails.queueNewContributorEmail(tx, c), [before.newContributor(parts, c, callId ? { startsAt: when } : undefined)]);
                  await same(`new, call gone ${t}`, { ...rows, calls: [] }, (tx) => emails.queueNewContributorEmail(tx, c), [before.newContributor(parts, c, undefined)]);
                }
              }
            }
            const ending = { projectId: "p1", hostId: "h1", contributorId: "g1" };
            await same(`project ended ${tag}`, rows, (tx) => emails.queueProjectEndedEmail(tx, ending), [before.projectEnded(parts, ending)]);
            // One of the two people is gone: nothing is written.
            await same(`nobody ${tag}`, { ...rows, users: [host] }, async (tx) => {
              const c = contributionOf();
              await emails.queueAgreementEmail(tx, c);
              await emails.queueHoldEmail(tx, c, { id: "pay1", amountCents, takeAt: when });
              await emails.queueRefundEmail(tx, c, { id: "r1", amountCents });
              await emails.queueEndedEmails(tx, c, "stopped");
              await emails.queueNewContributorEmail(tx, c);
              await emails.queueProjectEndedEmail(tx, ending);
            }, []);
          }
        }
      }
    }
    expect(compared).toBeGreaterThan(15_000);
    // Every language is closed: the founder's list was asked only for those who keep another language than English.
    expect(made.listRead).toBeGreaterThan(0);
  });

  it("the email that confirms a monthly contribution, written out whole", async () => {
    const [email] = await written({ ...ROWS, agreed: [{ version: "2026-11-19", amountCents: 1500 }] }, (tx) => emails.queueAgreementEmail(tx, contributionOf()));
    expect(email).toEqual({
      to: "sam@example.test",
      key: "contribution-agreed:c1",
      subject: "Your monthly contribution to Maya L.'s project: $10.00 a month",
      text:
        "Hi Sam Park,\n\nYou ticked this box:\n\n" +
        '"I agree that Connect holds $15.00 on my card today and every month, and takes it three days later each time, until I cancel."\n\n' +
        'Your contribution supports Maya L.\'s project "Album".\n\n' +
        "It does not buy a call or any promised reward, and it is not a donation to a charity.\n\n" +
        "Before each month's money is taken you get an email with the exact moment, and until that moment you can cancel that month's payment and pay nothing for it.\n\n" +
        `To stop: open "My account", "Projects I support", and choose "Stop contributing". It takes effect at once. Or use this link: ${APP}/contributions/c1\n\n` +
        `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}\n`,
    });
    // No language is open, so the founder's list is not even read for someone who keeps none.
    expect(made.listRead).toBe(0);
  });

  it("a tip's receipt and the host's \"you got a tip\", written out whole", async () => {
    const tip = contributionOf({ kind: "tip", projectId: null, amountCents: 500, tipCents: 455, callId: "call1" });
    const [receipt] = await written(ROWS, (tx) => emails.queueHoldEmail(tx, tip, { id: "pay1", amountCents: 500, takeAt: AT }));
    expect(receipt).toEqual({
      to: "sam@example.test",
      key: "contribution-hold:pay1",
      subject: "Your tip for Maya L.: $5.00",
      text:
        `Hi Sam Park,\n\n$5.00 is held on your card, through ${APP_NAME}: a tip for Maya L.. A payment fee of $0.45 comes out of it, and Maya L. receives $4.55.\n\n` +
        `The money is taken on Tuesday, December 1 at 2:15 PM GMT+1. Until then you can cancel it, and nothing is charged: ${APP}/contributions/c1\n\n` +
        "After the money has been taken, giving it back is Maya L.'s decision. A tip is a thank-you for a call that has taken place; it does not buy a call or any promised reward, and it is not a donation to a charity.\n\n" +
        `This email is your receipt. No other email is sent when the money is taken.\n\n${FOOTER}\n`,
    });
    const [news] = await written(ROWS, (tx) => emails.queueNewContributorEmail(tx, tip));
    expect(news).toEqual({
      to: "maya@example.test",
      key: "tip-new:call1",
      subject: "Sam Park sent you a tip of $5.00",
      text:
        "Hi Maya Lopez,\n\nSam Park sent you a tip of $5.00 for your call on Tuesday, December 1 at 8:15 AM EST. A payment fee of $0.45 comes out of it, and $4.55 is yours once the money has been taken.\n\n" +
        "The amount is first only held on their card and normally taken three days later. Until then they, or you, can let it go. It appears with your earnings once the money has been taken.\n\n" +
        `The call: ${APP}/calls/call1/results\n\n${FOOTER}\n`,
    });
  });

  it("a tip in Australian dollars reads \"A$\" in every amount of its four emails (plans/182, part 8)", async () => {
    const tip = contributionOf({ kind: "tip", projectId: null, amountCents: 1000, tipCents: 953, callId: "call1", currency: "aud" });
    const [receipt] = await written(ROWS, (tx) => emails.queueHoldEmail(tx, tip, { id: "pay1", amountCents: 1000, takeAt: AT }));
    expect(receipt.subject).toBe("Your tip for Maya L.: A$10.00");
    expect(receipt.text.split("\n\n")[1]).toBe(`A$10.00 is held on your card, through ${APP_NAME}: a tip for Maya L.. A payment fee of A$0.47 comes out of it, and Maya L. receives A$9.53.`);
    const [news] = await written(ROWS, (tx) => emails.queueNewContributorEmail(tx, tip));
    expect(news.subject).toBe("Sam Park sent you a tip of A$10.00");
    expect(news.text.split("\n\n")[1]).toBe("Sam Park sent you a tip of A$10.00 for your call on Tuesday, December 1 at 8:15 AM EST. A payment fee of A$0.47 comes out of it, and A$9.53 is yours once the money has been taken.");
    // (Without a call that can be read, the other sentence of the news: the same amounts.)
    const [newsNoCall] = await written({ ...ROWS, calls: [] }, (tx) => emails.queueNewContributorEmail(tx, tip));
    expect(newsNoCall.text.split("\n\n")[1]).toBe("Sam Park sent you a tip of A$10.00. A payment fee of A$0.47 comes out of it, and A$9.53 is yours once the money has been taken.");
    const [letGo] = await written(ROWS, (tx) => emails.queueNothingChargedEmail(tx, tip, { id: "pay1", amountCents: 1000, authorisedAt: AT, endedHow: "cancelled" }));
    expect(letGo.text.split("\n\n")[1]).toBe("The A$10.00 that was held on your card for your tip to Maya L. has been let go. Nothing was charged. You cancelled it.");
    const [refund] = await written(ROWS, (tx) => emails.queueRefundEmail(tx, tip, { id: "r1", amountCents: 250 }));
    expect(refund.subject).toBe("A$2.50 of your tip for Maya L. was paid back");
    expect(refund.text.split("\n\n")[1].startsWith("A$2.50 of what you paid for your tip to Maya L. has been paid back to your card.")).toBe(true);
    // Not one plain "$" is left in any of them.
    for (const email of [receipt, news, newsNoCall, letGo, refund]) expect(`${email.subject}\n${email.text}`, email.key).not.toMatch(/(^|[^A])\$/);

    // A tip in US dollars is written as it always was, whether its row names the money or not.
    for (const kind of ["tip", "once", "monthly"]) {
      const plain = contributionOf({ kind, projectId: kind === "tip" ? null : "p1", amountCents: 1000, tipCents: kind === "tip" ? 941 : null, callId: kind === "tip" ? "call1" : null });
      const steps: Array<(tx: never, c: Contribution) => Promise<void>> = [
        (tx, c) => emails.queueHoldEmail(tx, c, { id: "pay1", amountCents: 1000, takeAt: AT }),
        (tx, c) => emails.queueNewContributorEmail(tx, c),
        (tx, c) => emails.queueNothingChargedEmail(tx, c, { id: "pay1", amountCents: 1000, authorisedAt: AT, endedHow: "host_let_go" }),
        (tx, c) => emails.queueRefundEmail(tx, c, { id: "r1", amountCents: 250 }),
      ];
      for (const [place, step] of steps.entries()) {
        const before = await written(ROWS, (tx) => step(tx, plain));
        expect(before, `${kind} ${place}`).toHaveLength(1);
        expect(await written(ROWS, (tx) => step(tx, { ...plain, currency: "usd" } as Contribution)), `${kind} ${place}`).toEqual(before);
        // A contribution to a project is in US dollars, whatever its row says: its emails do not change at all.
        if (kind !== "tip") expect(await written(ROWS, (tx) => step(tx, { ...plain, currency: "aud" } as Contribution)), `${kind} ${place}`).toEqual(before);
      }
    }
  });

  it("what the founder is told about $1,000 in 30 days stays English, as it was, whatever anyone's language", async () => {
    made.open = ["de"];
    await emails.tellFounderOfLargeTotal(txOf({ ...ROWS, users: [{ ...HOST, language: "de" }, { ...GIVER, language: "de" }] }), { contributorId: "g1", hostId: "h1", counted: [{ currency: "usd", cents: 120000 }], paymentId: "pay1" });
    expect(made.founders).toEqual([
      {
        key: "contribution-1000:pay1",
        subject: "Contributions and tips over $1,000 in 30 days: Sam Park to Maya Lopez",
        text:
          "Sam Park has paid $1,200.00 to Maya Lopez in contributions and tips in the last 30 days, counting money that was taken and holds that are in place. That is over $1,000.\n\n" +
          `Each of those payments waits 30 days from its taking before the host can collect it. You can hold one back longer, or release it sooner, each with a reason: ${APP}/admin/projects\n`,
      },
    ]);
    expect(made.sent).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// A German receiver: made-up translations. Every sentence of the two areas gets one that keeps its blanks where
// they are (`de`: "DE: Nothing · is owed: …"); the ones named below put their blanks in another order.
// ---------------------------------------------------------------------------------------------------------------
/** A made-up translation of one sentence. (Not the English sentence with something around it: a "translation" that holds its whole English sentence reads as one that still waits.) */
const de = (english: string): string => `DE: ${english.replace(" ", " · ")}`;
const wrapped = (english: unknown, own: Translations = {}): Translations => ({ ...Object.fromEntries(sentencesOf(english).map((one) => [one.name, [one.english, de(one.english)] as const])), ...own });
const GERMAN: Record<string, Translations> = {
  "contribution-email": wrapped(P, {
    endedSubject: [P.endedSubject, "Beendet: dein monatlicher Beitrag zum Projekt von {host}"],
    ended: [P.ended, "Für „{project}“ von {host} endet dein monatlicher Beitrag ({amount})."],
    theirProject: [P.theirProject, "ihr Projekt"],
    boxQuoted: [P.boxQuoted, "„{box}“"],
    ticked: [P.ticked, "Dieses Kästchen hast du angekreuzt:"],
    orLink: [P.orLink, "{url} führt auch dorthin."],
    newTipCall: [P.newTipCall, "Für euer Gespräch am {when} hat {giver} dir {amount} Trinkgeld geschickt."],
    newTipSubject: [P.newTipSubject, "{amount} Trinkgeld von {giver}"],
    whyHostLetGo: [P.whyHostLetGo, "Losgelassen von {host}."],
    contributionsOn: [P.contributionsOn, "{url}: unter „{projects}“ auf „{account}“ stehen deine Beiträge."],
  }),
  "contribution-email-terms": wrapped(T, {
    agreedSubject: [T.agreedSubject, "{amount} im Monat: dein Beitrag zum Projekt von {host}"],
    toStop: [T.toStop, "Zum Beenden: „{stop}“ wählen, unter „{projects}“ auf „{account}“."],
    takenOn: [T.takenOn, "Am {when} wird das Geld eingezogen."],
    tipHeld: [T.tipHeld, "Ein Trinkgeld für {host}: {amount} sind über {app} auf deiner Karte reserviert."],
    supports: [T.supports, "„{project}“ von {host}: dafür ist dein Beitrag."],
  }),
  "email-frame": { hi: [EMAIL_FRAME.hi, "Hallo {name},"], footer: [EMAIL_FRAME.footer, "Fragen an {supportEmail} · {app}"] },
  frame: { account: [FRAME_WORDS.account, "Mein Konto"] },
  "account-web": { projectsTitle: [ACCOUNT_WEB_WORDS.projectsTitle, "Projekte, die ich unterstütze"] },
  contribution: {
    stop: [CONTRIBUTION_WORDS.stop, "Beitrag beenden"],
    noFurtherMonth: [CONTRIBUTION_WORDS.noFurtherMonth, "Kein weiterer Monat wird reserviert oder eingezogen."],
    "why.stopped": [CONTRIBUTION_WORDS.why.stopped, "Du hast ihn beendet."],
    "why.cancelled": [CONTRIBUTION_WORDS.why.cancelled, "Du hast es storniert."],
  },
  "contribution-terms": { box: [CONTRIBUTION_TERMS.box, "Ich bin einverstanden: {amount} werden heute und jeden Monat von {app} auf meiner Karte reserviert."] },
  "tip-terms": { feeOut: [TIP_TERMS_WORDS.feeOut, "{host} erhält {reaches}; {fee} Zahlungsgebühr gehen davon ab."] },
  "member-terms": { nothingCharged: [MEMBER_TERMS.nothingCharged, "Es wurde nichts abgebucht."] },
  // A language that sets no space between two sentences would write "{before}{next}"; this one sets two.
  "call-now": { row: [CALL_NOW_WORDS.row, "{before}  {next}"] },
};
const GERMAN_FOOTER = `—\nFragen an ${SUPPORT_EMAIL} · ${APP_NAME}`;
const germanGiver = { ...GIVER, language: "de" };
const germanHost = { ...HOST, language: "de" };
/** Every English sentence of the two areas that holds no blank: none of them may stand in a German email. */
const PLAIN_ENGLISH = [...sentencesOf(P), ...sentencesOf(T)].map((one) => one.english).filter((english) => !english.includes("{") && english !== P.theirProject);

describe("a German receiver is written in German words, whoever pressed and whatever the other person reads", () => {
  beforeEach(() => {
    made.open = ["de"];
    made.german = GERMAN;
  });

  it("a monthly contribution ends: the German contributor reads German, the English host English to the letter", async () => {
    const rows = { ...ROWS, users: [HOST, germanGiver] };
    const c = contributionOf();
    const [toGiver, toHost] = await written(rows, (tx) => emails.queueEndedEmails(tx, c, "stopped"));
    expect(toGiver).toEqual({
      to: "sam@example.test",
      key: "contribution-ended:c1",
      subject: "Beendet: dein monatlicher Beitrag zum Projekt von Maya L.",
      text:
        "Hallo Sam Park,\n\nFür „Album“ von Maya L. endet dein monatlicher Beitrag ($10.00).  Du hast ihn beendet.\n\n" +
        `Kein weiterer Monat wird reserviert oder eingezogen.  ${de(T.heldLetGoTold)}  ${de(T.takenStays)}\n\n${GERMAN_FOOTER}\n`,
    });
    expect(toHost).toEqual(before.ended({ host: HOST, giver: germanGiver, hostName: "Maya L.", projectName: "Album" }, c, "stopped")[1]);
    // The other way round: an English contributor, a German host.
    const [english, german] = await written({ ...ROWS, users: [germanHost, GIVER] }, (tx) => emails.queueEndedEmails(tx, c, "dispute"));
    expect(english).toEqual(before.ended({ host: germanHost, giver: GIVER, hostName: "Maya L.", projectName: "Album" }, c, "dispute")[0]);
    expect(german.to).toBe("maya@example.test");
    expect(german.subject).toBe('DE: A · monthly contribution to "Album" has ended');
    expect(german.text).toBe(`Hallo Maya Lopez,\n\nDE: Sam Park's · monthly contribution of $10.00 to your project "Album" has ended.  ${de(P.theirBankDisputed)}\n\nDE: Your · project: ${APP}/host/project\n\n${GERMAN_FOOTER}\n`);
    // The founder's list was read once for each step, not once for each person.
    expect(made.listRead).toBe(2);
  });

  it("the email that confirms a monthly contribution: today's box in German, the names of the page and the button as the German pages say them", async () => {
    const rows = { ...ROWS, users: [HOST, germanGiver], agreed: [{ version: CONTRIBUTION_WORDING_VERSION, amountCents: 1000 }] };
    const [email] = await written(rows, (tx) => emails.queueAgreementEmail(tx, contributionOf()));
    expect(email.subject).toBe("$10.00 im Monat: dein Beitrag zum Projekt von Maya L.");
    expect(email.text).toBe(
      "Hallo Sam Park,\n\nDieses Kästchen hast du angekreuzt:\n\n" +
        `„Ich bin einverstanden: $10.00 werden heute und jeden Monat von ${APP_NAME} auf meiner Karte reserviert.“\n\n` +
        "„Album“ von Maya L.: dafür ist dein Beitrag.\n\n" +
        `${de(T.noReward)}\n\n${de(T.beforeEachMonth)}\n\n` +
        `Zum Beenden: „Beitrag beenden“ wählen, unter „Projekte, die ich unterstütze“ auf „Mein Konto“.  ${de(T.atOnce)}  ${APP}/contributions/c1 führt auch dorthin.\n\n${GERMAN_FOOTER}\n`,
    );
  });

  it("an OLDER box is quoted in English as it was recorded, inside the German email", async () => {
    for (const [version, box] of [
      ["2026-11-19", "I agree that Connect holds $10.00 on my card today and every month, and takes it three days later each time, until I cancel."],
      ["2026-12-10", "I agree that Creator Blvd holds $10.00 on my card today and every month, and takes it three days later each time, or sooner if my bank shortens the hold, until I cancel."],
    ]) {
      const [email] = await written({ ...ROWS, users: [HOST, germanGiver], agreed: [{ version, amountCents: 1000 }] }, (tx) => emails.queueAgreementEmail(tx, contributionOf()));
      expect(email.text, version).toContain(`Dieses Kästchen hast du angekreuzt:\n\n„${box}“\n\n`);
      expect(email.text, version).not.toContain("Ich bin einverstanden");
    }
    const german = { terms: words("de", "contribution-terms"), language: "de" as const };
    expect(agreementBoxQuoted(1000, "2026-11-20", german)).toBe(agreementBox(1000, "2026-11-20"));
    // Today's version, no version at all and one nobody knows are today's box: in the receiver's words, and in English to the letter what the email quoted before.
    for (const version of [CONTRIBUTION_WORDING_VERSION, undefined, "never"]) {
      expect(agreementBoxQuoted(1000, version, german), String(version)).toBe(agreementBoxSaid(1000, german));
      expect(agreementBoxQuoted(1000, version), String(version)).toBe(agreementBox(1000, version));
    }
    expect(agreementBoxSaid(1000, german)).toContain("Ich bin einverstanden");
  });

  it("a moment is written in the receiver's time zone and in German: a tip's receipt, and the host's news of it", async () => {
    const tip = contributionOf({ kind: "tip", projectId: null, amountCents: 500, tipCents: 455, callId: "call1" });
    const [receipt] = await written({ ...ROWS, users: [HOST, germanGiver] }, (tx) => emails.queueHoldEmail(tx, tip, { id: "pay1", amountCents: 500, takeAt: AT }));
    const inBerlin = whenSaid({ timeZone: "Europe/Berlin" }, AT, "de");
    expect(inBerlin).toContain("Dienstag, 1. Dezember");
    expect(inBerlin).toContain("14:15");
    expect(receipt.subject).toBe("DE: Your · tip for Maya L.: $5.00");
    expect(receipt.text).toBe(
      `Hallo Sam Park,\n\nEin Trinkgeld für Maya L.: $5.00 sind über ${APP_NAME} auf deiner Karte reserviert.  Maya L. erhält $4.55; $0.45 Zahlungsgebühr gehen davon ab.\n\n` +
        `Am ${inBerlin} wird das Geld eingezogen.  DE: Until · then you can cancel it, and nothing is charged: ${APP}/contributions/c1\n\n` +
        `DE: After · the money has been taken, giving it back is Maya L.'s decision.  ${de(T.tipIs)}\n\n${de(T.receipt)}  ${de(T.noOtherEmail)}\n\n${GERMAN_FOOTER}\n`,
    );
    // The host is in New York: the same moment is 8:15 there.
    const [news] = await written({ ...ROWS, users: [germanHost, GIVER] }, (tx) => emails.queueNewContributorEmail(tx, tip));
    const inNewYork = whenSaid({ timeZone: "America/New_York" }, AT, "de");
    expect(inNewYork).toContain("08:15");
    expect(news.subject).toBe("$5.00 Trinkgeld von Sam Park");
    expect(news.text.startsWith(`Hallo Maya Lopez,\n\nFür euer Gespräch am ${inNewYork} hat Sam Park dir $5.00 Trinkgeld geschickt.  DE: A · payment fee of $0.45 comes out of it, and $4.55 is yours once the money has been taken.\n\n`)).toBe(true);
    expect(news.text.endsWith(`DE: The · call: ${APP}/calls/call1/results\n\n${GERMAN_FOOTER}\n`)).toBe(true);
  });

  it("a project without a name, and a reason that is looked up by the word the database keeps", async () => {
    const rows = { ...ROWS, users: [HOST, germanGiver], projects: [] };
    const [ended] = await written(rows, (tx) => emails.queueEndedEmails(tx, contributionOf({ projectId: null }), "project_ended"));
    expect(ended.text).toContain("Für „ihr Projekt“ von Maya L. endet dein monatlicher Beitrag ($10.00).  DE: Maya L. · ended the project.\n\n");
    const once = contributionOf({ kind: "once" });
    const [letGo] = await written(rows, (tx) => emails.queueNothingChargedEmail(tx, once, { id: "pay1", amountCents: 1000, authorisedAt: AT, endedHow: "host_let_go" }));
    expect(letGo.text).toContain("DE: The · $10.00 that was held on your card for Maya L.'s project has been let go.  Es wurde nichts abgebucht.  Losgelassen von Maya L..\n\n");
    const [cancelled] = await written(rows, (tx) => emails.queueNothingChargedEmail(tx, once, { id: "pay1", amountCents: 1000, authorisedAt: AT, endedHow: "stopped" }));
    expect(cancelled.text).toContain("Es wurde nichts abgebucht.  Du hast es storniert.\n\n");
    const [project] = await written({ ...ROWS, users: [HOST, germanGiver] }, (tx) => emails.queueProjectEndedEmail(tx, { projectId: "p1", hostId: "h1", contributorId: "g1" }));
    expect(project.text).toContain(`${de(T.nothingChanges)}  ${APP}/account: unter „Projekte, die ich unterstütze“ auf „Mein Konto“ stehen deine Beiträge.\n\n`);
  });

  /** Every email there is, in every reading, for these two people: in the order the steps write them. */
  async function everyEmail(users: Person[]) {
    const rows = { ...ROWS, users };
    const all: Array<{ to: string; key: string; subject: string; text: string }> = [];
    for (const kind of ["once", "monthly", "tip"]) {
      const c = contributionOf({ kind, callId: kind === "tip" ? "call1" : null, tipCents: kind === "tip" ? 900 : null });
      const payment = { id: "pay1", amountCents: 1000, takeAt: AT };
      all.push(...(await written(rows, (tx) => emails.queueAgreementEmail(tx, c))));
      all.push(...(await written(rows, (tx) => emails.queueHoldEmail(tx, c, payment))));
      for (const needsAction of [true, false]) all.push(...(await written(rows, (tx) => emails.queuePaymentFailedEmail(tx, c, payment, { failedTry: 1, needsAction, giveUpAt: AT }))));
      for (const endedHow of LET_GO) for (const accountPausedAt of [null, AT]) all.push(...(await written(rows, (tx) => emails.queueNothingChargedEmail(tx, { ...c, accountPausedAt } as Contribution, { id: "pay1", amountCents: 1000, authorisedAt: AT, endedHow }))));
      all.push(...(await written(rows, (tx) => emails.queueRefundEmail(tx, c, { id: "r1", amountCents: 400 }))));
      all.push(...(await written(rows, (tx) => emails.queueAccountPausedEmail(tx, c, AT))));
      for (const next of [AT, "now", "waits"] as const) all.push(...(await written(rows, (tx) => emails.queueCarriesOnEmail(tx, c, next, AT))));
      for (const how of ENDED) all.push(...(await written(rows, (tx) => emails.queueEndedEmails(tx, c, how))));
      all.push(...(await written(rows, (tx) => emails.queueNewContributorEmail(tx, c))));
    }
    all.push(...(await written(rows, (tx) => emails.queueProjectEndedEmail(tx, { projectId: "p1", hostId: "h1", contributorId: "g1" }))));
    return all;
  }

  it("every email, in every reading: the German one of the two reads German whole, the English one English to the letter", async () => {
    const english = await everyEmail([HOST, GIVER]);
    expect(english.length).toBeGreaterThan(100);
    expect(new Set(english.map((email) => email.key.split(":")[0]))).toEqual(
      new Set(["contribution-agreed", "contribution-hold", "contribution-failed", "contribution-let-go", "contribution-refund", "contribution-account-paused", "contribution-carries-on", "contribution-ended", "contribution-ended-host", "project-ended", "tip-new", "contribution-new"]),
    );
    const inGermanTime = [whenSaid({ timeZone: "Europe/Berlin" }, AT, "de"), whenSaid({ timeZone: "America/New_York" }, AT, "de")];
    let german = 0;
    for (const [users, reader] of [
      [[HOST, germanGiver], GIVER.email],
      [[germanHost, GIVER], HOST.email],
    ] as const) {
      const mixed = await everyEmail([...users]);
      expect(mixed.map((email) => [email.to, email.key])).toEqual(english.map((email) => [email.to, email.key]));
      for (const [at, email] of mixed.entries()) {
        // The other person of the contribution reads English: their email is what it is when nobody reads German.
        if (email.to !== reader) {
          expect(email, email.key).toEqual(english[at]);
          continue;
        }
        german++;
        expect(email.subject.startsWith("DE: ") || /Beendet|im Monat|Trinkgeld/.test(email.subject), email.subject).toBe(true);
        expect(email.text.startsWith("Hallo "), email.subject).toBe(true);
        expect(email.text.endsWith(`\n\n${GERMAN_FOOTER}\n`), email.subject).toBe(true);
        // Every paragraph between the greeting and the last lines is made of translated sentences only.
        for (const paragraph of email.text.split("\n\n").slice(1, -1)) {
          for (const sentence of paragraph.split("  ")) {
            expect(/^(DE: |„|Für |Am |Ein Trinkgeld|Zum Beenden|Dieses Kästchen|Losgelassen|Kein weiterer|Du hast|Es wurde nichts|Maya L\. erhält|https:)/.test(sentence) || REASONS_LEFT_ENGLISH.includes(sentence), `${email.subject}: ${sentence}`).toBe(true);
          }
        }
        for (const sentence of PLAIN_ENGLISH) expect(email.text, `${email.subject}: ${sentence}`).not.toContain(sentence);
        // A moment is written the German way, in the receiver's own time zone; none is left in the American form.
        expect(email.text, email.subject).not.toMatch(/December 1 at|\bEST\b|\d (AM|PM)\b/);
        if (english[at].text.includes("December 1 at")) expect(inGermanTime.some((moment) => email.text.includes(moment)), email.subject).toBe(true);
      }
    }
    // Nine kinds of email go to the person who gave, three to the host.
    expect(german).toBe(english.length);
  });

  it("a sentence that still waits for its translation is English whole: its moment, its page names and its project too", async () => {
    // Only the frame and the names of the pages are translated; every sentence of the two areas waits.
    made.german = { "email-frame": GERMAN["email-frame"], frame: GERMAN.frame, "account-web": GERMAN["account-web"], contribution: { stop: GERMAN.contribution.stop }, "contribution-email": { theirProject: GERMAN["contribution-email"].theirProject } };
    const rows = { ...ROWS, users: [germanHost, germanGiver], projects: [] };
    const c = contributionOf({ projectId: null });
    const parts: PartsBefore = { host: germanHost, giver: germanGiver, hostName: "Maya L.", projectName: "their project" };
    const inGerman = (email: { to: string; key: string; subject: string; text: string }) => ({ ...email, text: email.text.replace(/^Hi (.*),\n/, "Hallo $1,\n").replace(`\n${FOOTER}\n`, `\n${GERMAN_FOOTER}\n`) });
    const payment = { id: "pay1", amountCents: 1000, takeAt: AT };
    expect(await written(rows, (tx) => emails.queueAgreementEmail(tx, c))).toEqual([inGerman(before.agreement(parts, c, undefined))]);
    expect(await written(rows, (tx) => emails.queueHoldEmail(tx, c, payment))).toEqual([inGerman(before.hold(parts, c, payment))]);
    expect(await written(rows, (tx) => emails.queueEndedEmails(tx, c, "stopped"))).toEqual(before.ended(parts, c, "stopped").map(inGerman));
    expect(await written(rows, (tx) => emails.queueProjectEndedEmail(tx, { projectId: "p1", hostId: "h1", contributorId: "g1" }))).toEqual([inGerman(before.projectEnded(parts, { projectId: "p1", contributorId: "g1" }))]);
    const tip = contributionOf({ kind: "tip", projectId: null, callId: "call1", tipCents: 900 });
    expect(await written(rows, (tx) => emails.queueNewContributorEmail(tx, tip))).toEqual([inGerman(before.newContributor(parts, tip, { startsAt: AT }))]);
  });

  it("a language the founder has closed is written in English, to the letter", async () => {
    made.open = [];
    const c = contributionOf();
    expect(await written({ ...ROWS, users: [germanHost, germanGiver] }, (tx) => emails.queueEndedEmails(tx, c, "stopped"))).toEqual(before.ended({ host: germanHost, giver: germanGiver, hostName: "Maya L.", projectName: "Album" }, c, "stopped"));
  });

  it("on a test server that marks what waits, a marked sentence keeps its English moment and names", () => {
    const marked = { ...emails.contributionEmailSaid("en"), language: "de" as const };
    marked.terms = { ...marked.terms, takenOn: shownWaiting(T.takenOn) as typeof T.takenOn, toStop: shownWaiting(T.toStop) as typeof T.toStop };
    marked.shared = { ...marked.shared, account: "Mein Konto" };
    // (The writers are plain: they are handed the words and read no file.)
    return import("./contribution-email-texts").then(({ agreedEmail, holdEmail }) => {
      const hold = holdEmail(marked, { kind: "once", giver: GIVER, hostName: "Maya L.", projectName: "Album", amountCents: 1000, tipCents: 1000, takeAt: AT, url: "u" });
      expect(hold.text).toContain("‹The money is taken on Tuesday, December 1 at 2:15 PM GMT+1.›");
      const agreed = agreedEmail(marked, { giver: GIVER, hostName: "Maya L.", projectName: "Album", amountCents: 1000, box: { amountCents: 1000, version: undefined }, url: "u" });
      expect(agreed.text).toContain('‹To stop: open "My account", "Projects I support", and choose "Stop contributing".›');
    });
  });
});

/** The reasons the contribution's own page says too, which this made-up German leaves in English. */
const REASONS_LEFT_ENGLISH: string[] = [CONTRIBUTION_WORDS.why.holdLost, CONTRIBUTION_WORDS.why.givenUp, CONTRIBUTION_WORDS.why.neverAgain, CONTRIBUTION_WORDS.why.dispute, CONTRIBUTION_WORDS.why.other];

describe("the two areas of these emails (\"contribution-email\", \"contribution-email-terms\")", () => {
  const source = (file: string) => readFileSync(file, "utf8");
  const filesUnder = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? (entry.name === "node_modules" ? [] : filesUnder(path.join(folder, entry.name))) : /\.(ts|tsx)$/.test(entry.name) ? [path.join(folder, entry.name)] : []));

  it("are in the server's list, hold sentences only, and every English sentence is sound", () => {
    expect(AREAS["contribution-email"]).toBe(CONTRIBUTION_EMAIL);
    expect(AREAS["contribution-email-terms"]).toBe(CONTRIBUTION_EMAIL_TERMS);
    expect(words("en", "contribution-email")).toBe(CONTRIBUTION_EMAIL);
    expect([sentencesOf(P).length, sentencesOf(T).length]).toEqual([Object.keys(P).length, Object.keys(T).length]);
    expect([sentencesOf(P).length, sentencesOf(T).length]).toEqual([48, 52]);
    for (const { name, english } of [...sentencesOf(P), ...sentencesOf(T)]) expect(faultsOfEnglish(english), name).toEqual([]);
  });

  it("a sentence stands once: none of them repeats a sentence of another area, and what another area says is read from it", () => {
    const found: string[] = [];
    for (const area of ["contribution-email", "contribution-email-terms"] as const) {
      for (const { name, english } of sentencesOf(AREAS[area])) {
        for (const other of Object.keys(AREAS) as Area[]) {
          if (other === area) continue;
          for (const there of sentencesOf(AREAS[other])) if (there.english === english) found.push(`${area}.${name} = ${other}.${there.name}`);
        }
      }
    }
    // "Nothing has been charged." is two things: here what a failed payment's email says, there the line of a member's
    // list of receipts that is still empty, which a language may say differently. Everything else stands once.
    expect(found).toEqual(["contribution-email-terms.nothingChargedYet = member-terms.noReceipts"]);
    // What the contribution's page, a tip's terms, a membership's receipt, the account page and the top bar say already, to the letter as the emails wrote it.
    const page = AREAS.contribution;
    expect([page.why.cancelled, page.why.stopped, page.why.holdLost, page.why.givenUp, page.why.neverAgain, page.why.dispute, page.why.other]).toEqual([
      "You cancelled it.",
      "You stopped it.",
      "Your bank let the hold go by itself.",
      "No payment could be put in place for 7 days.",
      "Your bank told us not to try your card again.",
      "Your bank disputed one of its charges.",
      "It can no longer go on.",
    ]);
    expect([page.noFurtherMonth, page.stop, AREAS["tip-terms"].feeOut, AREAS["member-terms"].nothingCharged, AREAS.frame.account, AREAS["account-web"].projectsTitle, AREAS["call-now"].row]).toEqual([
      "No further month is held or taken.",
      "Stop contributing",
      "A payment fee of {fee} comes out of it, and {host} receives {reaches}.",
      "Nothing was charged.",
      "My account",
      "Projects I support",
      "{before} {next}",
    ]);
  });

  it("the phone apps carry neither area, and no file of their door, of the apps or of the folders their bundler reads touches these emails", () => {
    const list = source("mobile/src/lib/words.ts");
    const from = list.indexOf("export const APP_AREAS = {");
    const areas = [...list.slice(from, list.indexOf("} as const;", from)).matchAll(/^ {2}(?:"([a-z0-9-]+)"|([a-z][a-z0-9]*)):/gm)].map((one) => one[1] ?? one[2]);
    expect(areas.length).toBeGreaterThan(20);
    expect(areas.filter((area) => /contribution|tip|project|diary/.test(area))).toEqual([]);
    for (const file of ["mobile/src/lib/words.ts", "mobile/src/lib/bundled-words.ts"]) expect(source(file), file).not.toMatch(/contributions\/|contribution-email/);
    const files = [...filesUnder("src/lib/app-door"), ...filesUnder("src/app/api/app"), ...filesUnder("src/lib/home"), ...filesUnder("src/lib/connection"), ...filesUnder("mobile/src")];
    expect(files.length).toBeGreaterThan(300);
    for (const file of files) expect(source(file), file).not.toMatch(/contributions\/(emails|contribution-email)|["']contribution-email(-terms)?["']/);
    // The files live beside the contribution's rules, out of the bundler's reach.
    for (const file of ["contribution-email-words.ts", "contribution-email-texts.ts", "emails.ts"]) expect(readdirSync("src/lib/contributions"), file).toContain(file);
    expect(source("mobile/metro.config.js")).not.toContain("src/lib/contributions");
  });

  it("the emails file writes no sentence for a person itself, reads the receiver's language beside the time zone, and nothing waits for part 5 any more", () => {
    const file = source("src/lib/contributions/emails.ts");
    // (Its code, without the comments: they name some of the sentences.)
    const people = file
      .slice(0, file.indexOf("export async function tellFounderOfLargeTotal"))
      .split("\n")
      .filter((line) => !/^\s*(\/\*\*|\*|\/\/)/.test(line))
      .join("\n");
    for (const english of ["Hi ${", "Your monthly contribution", "Nothing was charged", "is held on your card", "paid back", "sent you a tip", "contributes", "whenFor(", "questions:"]) expect(people, english).not.toContain(english);
    expect(people).toContain("timeZone: schema.user.timeZone, language: schema.user.language");
    expect(people).toContain("receiverLanguages(tx)");
    expect(people).not.toContain("viewerLanguage");
    // Each receiver is asked for by name: the giver's emails in the giver's language, the host's in the host's.
    expect(people.split("await parts.said(giver)").length - 1).toBe(9);
    expect(people.split("await parts.said(host)").length - 1).toBe(3);
    for (const mine of ["emails.ts", "wording.ts", "contribution-email-words.ts", "contribution-email-texts.ts"]) expect(source(`src/lib/contributions/${mine}`), mine).not.toMatch(/plans\/171, part 5\./);
  });
});
