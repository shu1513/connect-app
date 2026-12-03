"use server";

import { redirect } from "next/navigation";
import { withNotice } from "@/lib/notice";
import { setQualityMember } from "@/lib/quality-member/switch";
import { recordAdminAction } from "@/lib/safety/audit";
import { requireAdmin } from "@/lib/session";

/** The switch of the hidden member (plans/77-bad-connection-refund.md): "off", or "record". Anything else that is sent counts as "off". */
export async function qualityMemberSwitchAction(formData: FormData) {
  const admin = await requireAdmin();
  const position = formData.get("position") === "record" ? "record" : "off";
  await setQualityMember(position);
  await recordAdminAction({ adminId: admin.id, action: "connection record switch set", detail: position === "record" ? "record only" : "off" });
  redirect(
    withNotice(
      "/admin/connection",
      position === "record"
        ? "Record only: the hidden member joins calls and the grades are saved. Nothing is decided by them."
        : "Off: the hidden member joins no call and leaves the ones it is in. The grades saved so far are kept for their 60 days.",
    ),
  );
}
