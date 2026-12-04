"use server";

import { redirect } from "next/navigation";
import { withNotice } from "@/lib/notice";
import { readPosition, setQualityMember } from "@/lib/quality-member/switch";
import { recordAdminAction } from "@/lib/safety/audit";
import { requireAdmin } from "@/lib/session";

/** The switch of the hidden member (plans/77-bad-connection-refund.md): "off", "record" or "on". Anything else that is sent counts as "off". */
export async function qualityMemberSwitchAction(formData: FormData) {
  const admin = await requireAdmin();
  const position = readPosition(formData.get("position"));
  await setQualityMember(position);
  await recordAdminAction({ adminId: admin.id, action: "connection record switch set", detail: position === "record" ? "record only" : position });
  redirect(
    withNotice(
      "/admin/connection",
      position === "on"
        ? "On: the hidden member joins calls, the grades are saved, and a refund request about the connection is answered by the app itself when the record is clear."
        : position === "record"
          ? "Record only: the hidden member joins calls and the grades are saved. Nothing is decided by them."
          : "Off: the hidden member joins no call and leaves the ones it is in. The grades saved so far are kept for their 60 days.",
    ),
  );
}
