"use server";

import { redirect } from "next/navigation";
import { CalendarError } from "@/lib/booking/calendar";
import { proposeForCall } from "@/lib/booking/move-call";
import { MOVE_WORDS } from "@/lib/booking/proposal-words";
import { isUuid } from "@/lib/booking/rules";
import { withNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";

function problem(error: unknown): string {
  if (error instanceof CalendarError) return error.message;
  console.error("[move] proposing another time for a call failed", error);
  return MOVE_WORDS.notSent;
}

/** The page of the proposal that was just sent, with the sentence that says so. Its sender sees how it stands there, and can take it back. */
function sentTo(proposalId: string, otherName: string): string {
  return withNotice(`/proposals/${proposalId}`, MOVE_WORDS.sent(otherName));
}

/**
 * "Propose another time" for a booked call (plans/131-propose-all-free-times.md, part 2), sent by the page's script:
 * `stretches` are the times as they were marked, read on the clock of `zone`. Sent: the person is led to the
 * proposal's own page. Refused: the sentence comes back, and what was marked stays.
 */
export async function proposeForCallNow(sent: { id: string; zone: string; otherName: string; stretches: Array<{ start: string; end: string }> }): Promise<{ refused: string }> {
  const id = String(sent?.id ?? "");
  const user = await requireUser(isUuid(id) ? `/calls/${id}/move` : "/");
  let proposalId: string;
  try {
    proposalId = (await proposeForCall({ callId: id, personId: user.id, stretches: Array.isArray(sent?.stretches) ? sent.stretches : [], zone: String(sent?.zone ?? ""), now: new Date() })).id;
  } catch (error) {
    // His time zone changed in another tab: the page is loaded again on the new clock, so the next try can work.
    if (error instanceof CalendarError && error.message === MOVE_WORDS.zoneChanged) redirect(withNotice(`/calls/${id}/move`, error.message));
    return { refused: problem(error) };
  }
  redirect(sentTo(proposalId, String(sent?.otherName ?? "they").slice(0, 80)));
}

/** The same form without the page's script: it can mark nothing. A host's open hours are her proposal; a customer is told to mark a time. */
export async function proposeForCallAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) redirect("/");
  const user = await requireUser(`/calls/${id}/move`);
  let proposalId: string;
  try {
    proposalId = (await proposeForCall({ callId: id, personId: user.id, stretches: [], zone: String(formData.get("zone") ?? ""), now: new Date() })).id;
  } catch (error) {
    redirect(withNotice(`/calls/${id}/move`, problem(error)));
  }
  redirect(sentTo(proposalId, String(formData.get("other") ?? "they").slice(0, 80)));
}
