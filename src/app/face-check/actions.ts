"use server";

import { redirect } from "next/navigation";
import { errorSummary } from "@/lib/email";
import { withNotice } from "@/lib/notice";
import { enterWithoutFaceCheck, FaceCheckError } from "@/lib/safety/face-check";
import { FACE_WORDS, faceCheckPage } from "@/lib/safety/face-words";
import { requireActiveUser } from "@/lib/session";

/**
 * "I do not agree: enter without the face check" (plans/62-stand-in-hosts.md, part 4; the founder's decision for
 * hosts in the EU and the UK). The server decides whether this host may say no: the button alone does nothing.
 */
export async function enterWithout(formData: FormData) {
  const user = await requireActiveUser();
  const callId = String(formData.get("call") ?? "").toLowerCase();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(callId)) redirect("/");
  try {
    await enterWithoutFaceCheck({ userId: user.id, callId, now: new Date() });
  } catch (error) {
    if (!(error instanceof FaceCheckError)) console.error(`[face check] entering without a check failed (${errorSummary(error)})`);
    redirect(withNotice(faceCheckPage(callId), error instanceof FaceCheckError ? error.message : FACE_WORDS.couldNot));
  }
  redirect(faceCheckPage(callId));
}
