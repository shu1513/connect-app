"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readMarks } from "@/lib/home/wait-hours";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { safeNext } from "@/lib/safe-next";
import { requireActiveUser, requireUser } from "@/lib/session";
import { tidyHandle } from "@/lib/profiles/handles";
import { hideAvailableNow, saveWait, stopWait, WaitError } from "@/lib/waits/waits";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/** Back on a host's page, the page opens where the link stands. (The address carries the notice, so the place is added after it.) */
const place = (back: string) => (back.startsWith("/h/") ? "#wait" : "");

/**
 * "Tell me when a time opens" (plans/149-tell-me-when-a-time-opens.md): saves the hours a person marked on a host's
 * page, new or changed. Who asks comes from the login, never from the form; which host, from the page's handle.
 *
 * What it has to say travels to the next page in its address, already in the reader's language (plans/171, piece 2f):
 * a refusal with a number in it cannot be said again from its finished English.
 */
export async function saveWaitAction(formData: FormData) {
  const user = await requireActiveUser();
  const back = safeNext(formData.get("back"));
  const marks = readMarks(String(formData.get("marks") ?? ""));
  const language = await viewerLanguage();
  let notice: string = words(language, "notify").nowSaved;
  if (!marks) notice = words(language, "notify-refusals").noMarks;
  else {
    try {
      const waitId = String(formData.get("waitId") ?? "");
      const saved = await saveWait({ customerId: user.id, handle: String(formData.get("handle") ?? ""), marks, timeZone: String(formData.get("timeZone") ?? ""), lengthMinutes: Number(formData.get("length")), now: new Date(), waitId: /^[0-9a-f-]{36}$/.test(waitId) ? waitId : null });
      // The hours he was changing are gone by now: he booked a call with her, or stopped it in another tab.
      if (!saved) notice = words(language, "notify-refusals").notNow;
    } catch (error) {
      if (!(error instanceof WaitError)) console.error(`[time waits] could not save (${error instanceof Error ? error.name : "unknown error"})`);
      notice = error instanceof WaitError ? refusalSaid(error, language) : words(language, "notify").wentWrong;
    }
  }
  redirect(`${withNotice(back, notice)}${place(back)}`);
}

/** Stops it. Anyone may stop their own, also with a paused account. */
export async function stopWaitAction(formData: FormData) {
  const user = await requireUser();
  const back = safeNext(formData.get("back"));
  const said = words(await viewerLanguage(), "notify");
  let notice: string = said.nowStopped;
  try {
    await stopWait({ customerId: user.id, hostId: String(formData.get("hostId") ?? "") });
  } catch (error) {
    console.error(`[time waits] could not stop (${error instanceof Error ? error.name : "unknown error"})`);
    notice = said.wentWrong;
  }
  redirect(`${withNotice(back, notice)}${place(back)}`);
}

/**
 * "×" on the row "Maya Chen is available now" on his home page (plans/160, rule 5; the founder, 24 December 2026): the
 * row is put away until she switches on again. He stays on his home page. Whose row comes from the login.
 */
export async function hideAvailableNowAction(formData: FormData) {
  const user = await requireUser();
  await hideAvailableNow(user.id, tidyHandle(String(formData.get("handle") ?? "")));
  revalidatePath("/");
}
