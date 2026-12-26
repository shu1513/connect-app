"use server";

import { redirect } from "next/navigation";
import { errorSummary } from "@/lib/email";
import { withNotice } from "@/lib/notice";
import { viewerLanguage } from "@/lib/language";
import { enterWithoutFaceCheck, FaceCheckError } from "@/lib/safety/face-check";
import { faceCheckPage, HOLD_CHECK_PAGE, NO_CALL } from "@/lib/safety/face-words";
import { faceRefusalSaid } from "@/lib/safety/said";
import { requireActiveUser } from "@/lib/session";
import { words } from "@/words/areas";

/**
 * "I do not agree: enter without the face check" (plans/62-stand-in-hosts.md, part 4; the founder's decision for
 * hosts in the EU and the UK). The server decides whether this host may say no: the button alone does nothing.
 *
 * What it refuses with travels in the address as a finished sentence, said here in the reader's language
 * (plans/171, part 4, piece 4g).
 */
export async function enterWithout(formData: FormData) {
  const user = await requireActiveUser();
  const callId = String(formData.get("call") ?? "").toLowerCase();
  // (No call: "I do not agree: compare by eye", from the check a host on hold starts from her own pages. plans/179, part 3.)
  if (callId !== NO_CALL && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(callId)) redirect("/");
  const page = callId === NO_CALL ? HOLD_CHECK_PAGE : faceCheckPage(callId);
  try {
    await enterWithoutFaceCheck({ userId: user.id, callId, now: new Date() });
  } catch (error) {
    if (!(error instanceof FaceCheckError)) console.error(`[face check] entering without a check failed (${errorSummary(error)})`);
    const language = await viewerLanguage();
    redirect(withNotice(page, error instanceof FaceCheckError ? faceRefusalSaid(error, language) : words(language, "face-check-refusals").couldNot));
  }
  redirect(page);
}
