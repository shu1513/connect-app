"use server";

import { redirect } from "next/navigation";
import { CalendarError } from "@/lib/booking/calendar";
import { chooseMovedTime } from "@/lib/booking/move-call";
import { endProposal, messagesPathOf, proposalPath } from "@/lib/booking/proposals";
import { proposalSaid } from "@/lib/booking/proposal-said";
import { endedSaid } from "@/lib/booking/proposal-words";
import { isUuid } from "@/lib/booking/rules";
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * What a step that failed says, in the language of the one who pressed (plans/171, part 3, piece 3p): a refusal's
 * own sentence, or the request's sentence for a failure nobody can name. It travels to the next page in its
 * address, already said: a refusal can hold a number or a name, which cannot be said again from finished English.
 */
function problem(error: unknown, language: Language): string {
  return error instanceof CalendarError ? refusalSaid(error, language) : words(language, "request-refusals").wentWrong;
}

/**
 * A proposal ends without a time chosen (plans/131-propose-all-free-times.md): "None of these work" from the one
 * who would choose, or "Take back" from the one who sent it. Who may do which is decided where it is done.
 */
async function end(formData: FormData, how: "none" | "taken_back") {
  const id = String(formData.get("id") ?? "");
  // Only a real id goes any further: it becomes part of an address, and of what a notice is signed for.
  if (!isUuid(id)) redirect("/messages");
  // Pressed inside the message on the Messages page: back to that message, which then says how it stands itself.
  const onMessages = formData.get("on") === "messages";
  const back = onMessages ? messagesPathOf(id) : proposalPath(id);
  // Someone whose session ended while the page stood open logs in and comes back to this proposal.
  const user = await requireUser(back);
  const language = await viewerLanguage();
  let notice: string | null;
  try {
    const { about } = await endProposal({ proposalId: id, personId: user.id, how, now: new Date() });
    // (A booked call stays as it is, and the sentence says so; a request that was answered with other times is over.)
    notice = onMessages ? null : endedSaid(proposalSaid(language), about, how);
  } catch (error) {
    if (!(error instanceof CalendarError)) console.error("[proposals] ending a proposal failed", error);
    notice = problem(error, language);
  }
  // (On the Messages page the address ends with the message's own place, so the page opens at it.)
  // A notice there is signed for this proposal's message, and is shown in no other.
  const place = onMessages ? `#proposal-${id}` : "";
  redirect(`${notice === null ? back : withNotice(back, notice, place)}${place}`);
}

export async function noneOfTheseAction(formData: FormData) {
  await end(formData, "none");
}

export async function takeBackProposalAction(formData: FormData) {
  await end(formData, "taken_back");
}

/**
 * The one who was asked chooses a start for a booked call, and the call moves (part 2; `chooseMovedTime` decides
 * everything). Moved: back to where the button was, which now says where the call is. Refused: the same place, with
 * the sentence, and the chosen time taken out of the address so that the calendar is free to choose again.
 */
export async function chooseMovedTimeAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) redirect("/messages");
  const onMessages = formData.get("on") === "messages";
  const back = onMessages ? messagesPathOf(id) : proposalPath(id);
  const user = await requireUser(back);
  const place = onMessages ? `#proposal-${id}` : "";
  const language = await viewerLanguage();
  try {
    await chooseMovedTime({ proposalId: id, personId: user.id, startsAt: new Date(String(formData.get("start") ?? "")), now: new Date() });
  } catch (error) {
    if (!(error instanceof CalendarError)) console.error("[move] choosing another time for a call failed", error);
    redirect(`${withNotice(back, problem(error, language), place)}${place}`);
  }
  redirect(`${back}${place}`);
}
