import { LocalTime } from "@/components/local-time";
import type { HostRequestsSaid } from "@/lib/booking/host-requests-said";
import { PROPOSAL } from "@/lib/booking/proposal-rules";
import { formSaid, type ProposalSaid } from "@/lib/booking/proposal-words";
import { APP_NAME } from "@/lib/home/app-name";
import { callsBeforeParts } from "@/lib/home/host-requests-words";
import { inviteHintSaid } from "@/lib/home/invite-words";
import { say } from "@/lib/home/say";

/**
 * What her list of requests and "Earlier requests" under it both say (plans/171, part 3, piece 3o), so the two
 * rows can never differ.
 */

/** "3 calls before, the last on Nov 16, 2026": the day is written by her own browser, wherever her language puts it. */
export function CallsBefore({ said, calls, lastCallAt }: { said: HostRequestsSaid; calls: number; lastCallAt: Date | null }) {
  return <>{callsBeforeParts(said.own, calls, lastCallAt ? lastCallAt.toISOString() : null, said.language).map((part, index) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={index} iso={part.time} dateOnly /> : part.bold))}</>;
}

/**
 * The sentences of the form of "Propose another time" on one request, as `ProposeTimes` takes them: the proposal's
 * own (the area "proposal"), and her list's (what is said when the press never arrived, the field for her own
 * words). `invite`: the form sends an invitation, so no request ends with it, and the hint says only how long the
 * person has.
 */
export function proposeFormWords(said: HostRequestsSaid, proposal: ProposalSaid, form: { name: string; zone: string; minutes: number; invite?: boolean }) {
  const { language } = said;
  const filled = formSaid(proposal, "request", form);
  return {
    included: filled.included,
    zone: filled.zone,
    keyOpen: filled.keyOpen,
    keyExtra: filled.keyExtra,
    noExtra: filled.noExtra,
    noExtraTouch: filled.noExtraTouch,
    hint: form.invite ? inviteHintSaid(said.invite, PROPOSAL.answerHours, language) : filled.hint,
    typedWrong: filled.tooShort,
    remove: filled.remove,
    send: filled.send,
    extraLine: proposal.form.extraLine,
    midnight: proposal.time.midnight,
    notSent: say(said.own.proposeNotSent, { app: APP_NAME }, language),
    noteBox: said.own.noteBox,
    noteField: said.own.noteField,
  };
}
