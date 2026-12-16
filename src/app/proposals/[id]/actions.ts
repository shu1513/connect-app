"use server";

import { redirect } from "next/navigation";
import { CalendarError } from "@/lib/booking/calendar";
import { endProposal, messagesPathOf, proposalPath } from "@/lib/booking/proposals";
import { PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { withNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";

/**
 * A proposal ends without a time chosen (plans/131-propose-all-free-times.md): "None of these work" from the one
 * who would choose, or "Take back" from the one who sent it. Who may do which is decided where it is done.
 */
async function end(formData: FormData, how: "none" | "taken_back", done: string) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  // Pressed inside the message on the Messages page: back to that message, which then says how it stands itself.
  const onMessages = formData.get("on") === "messages";
  let notice: string | null;
  try {
    await endProposal({ proposalId: id, personId: user.id, how, now: new Date() });
    notice = onMessages ? null : done;
  } catch (error) {
    if (!(error instanceof CalendarError)) console.error("[proposals] ending a proposal failed", error);
    notice = error instanceof CalendarError ? error.message : "Something went wrong. Nothing was changed. Please try again.";
  }
  const back = onMessages ? messagesPathOf(id) : proposalPath(id);
  // (On the Messages page the address ends with the message's own place, so the page opens at it.)
  // A notice there is signed for this proposal's message, and is shown in no other.
  const place = onMessages ? `#proposal-${id}` : "";
  redirect(`${notice === null ? back : withNotice(back, notice, place)}${place}`);
}

export async function noneOfTheseAction(formData: FormData) {
  await end(formData, "none", PROPOSAL_WORDS.noneDone);
}

export async function takeBackProposalAction(formData: FormData) {
  await end(formData, "taken_back", PROPOSAL_WORDS.takenBackDone);
}
