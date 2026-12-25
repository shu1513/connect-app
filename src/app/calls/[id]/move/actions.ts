"use server";

import { redirect } from "next/navigation";
import { CalendarError } from "@/lib/booking/calendar";
import { proposeForCall } from "@/lib/booking/move-call";
import { PROPOSAL_REFUSALS } from "@/lib/booking/proposal-refusals";
import { isUuid } from "@/lib/booking/rules";
import type { Language } from "@/lib/home/languages";
import { isRefusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { standIns } from "@/words/stand-ins";

/**
 * What a step that failed says, in the language of the one who pressed (plans/171, part 3, piece 3p): a refusal's
 * own sentence, with its number or its name, or the form's sentence for a failure nobody can name.
 */
function problem(error: unknown, language: Language): string {
  if (error instanceof CalendarError) return refusalSaid(error, language);
  console.error("[move] proposing another time for a call failed", error);
  return words(language, "proposal-refusals").notSent;
}

/**
 * The page of the proposal that was just sent, with the sentence that says so. Its sender sees how it stands there,
 * and can take it back. The sentence names the other person, so it is made here, in the sender's language, and
 * travels in the address already said.
 */
function sentTo(proposalId: string, otherName: unknown, language: Language): string {
  // The form always sends the name. Without one (a form that was changed by hand), the stand-in for the other person.
  const name = typeof otherName === "string" && otherName !== "" ? otherName.slice(0, 80) : standIns(language).other.the;
  return withNotice(`/proposals/${proposalId}`, say(words(language, "move-call").sent, { name }, language));
}

/**
 * "Propose another time" for a booked call (plans/131-propose-all-free-times.md, part 2), sent by the page's script:
 * `stretches` are the times as they were marked, read on the clock of `zone`. Sent: the person is led to the
 * proposal's own page. Refused: the sentence comes back, and what was marked stays.
 */
export async function proposeForCallNow(sent: { id: string; zone: string; otherName: string; stretches: Array<{ start: string; end: string }> }): Promise<{ refused: string }> {
  const id = String(sent?.id ?? "");
  const user = await requireUser(isUuid(id) ? `/calls/${id}/move` : "/");
  const language = await viewerLanguage();
  let proposalId: string;
  try {
    proposalId = (await proposeForCall({ callId: id, personId: user.id, stretches: Array.isArray(sent?.stretches) ? sent.stretches : [], zone: String(sent?.zone ?? ""), now: new Date() })).id;
  } catch (error) {
    // His time zone changed in another tab: the page is loaded again on the new clock, so the next try can work.
    if (error instanceof CalendarError && isRefusal(error, PROPOSAL_REFUSALS.zoneChanged)) redirect(withNotice(`/calls/${id}/move`, refusalSaid(error, language)));
    return { refused: problem(error, language) };
  }
  redirect(sentTo(proposalId, sent?.otherName, language));
}

/** The same form without the page's script: it can mark nothing. A host's open hours are her proposal; a customer is told to mark a time. */
export async function proposeForCallAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) redirect("/");
  const user = await requireUser(`/calls/${id}/move`);
  const language = await viewerLanguage();
  let proposalId: string;
  try {
    proposalId = (await proposeForCall({ callId: id, personId: user.id, stretches: [], zone: String(formData.get("zone") ?? ""), now: new Date() })).id;
  } catch (error) {
    redirect(withNotice(`/calls/${id}/move`, problem(error, language)));
  }
  redirect(sentTo(proposalId, formData.get("other"), language));
}
