"use server";

import { redirect } from "next/navigation";
import { addSupport, removeSupport, TeamError } from "@/lib/admin/team";
import { withNotice } from "@/lib/notice";
import { requireMaster } from "@/lib/session";

/** The two steps of the page "Team" (plans/178-admin-for-a-support-team.md, part 3). Each asks for a master's login first. */

function back(text: string): never {
  redirect(withNotice("/admin/team", text));
}

function problem(error: unknown): string {
  if (error instanceof TeamError) return error.message;
  console.error("[admin] team step failed", error);
  return "Something went wrong. Nothing was changed. Please try again.";
}

export async function addSupportAction(formData: FormData) {
  const master = await requireMaster();
  let notice: string;
  try {
    const { name } = await addSupport({ masterId: master.id, email: String(formData.get("email") ?? "") });
    notice = `${name} is a support person now.`;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

export async function removeSupportAction(formData: FormData) {
  const master = await requireMaster();
  let notice: string;
  try {
    const { name } = await removeSupport({ masterId: master.id, userId: String(formData.get("userId") ?? "") });
    notice = `${name} is off the team and logged out everywhere.`;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}
