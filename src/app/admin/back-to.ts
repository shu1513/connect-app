import { isAccountNumber } from "@/lib/admin/search-rules";

/**
 * Where an admin action goes back to (plans/178-admin-for-a-support-team.md, part 1). The same button stands on
 * the list it always stood on and on a person's own page: a form on a person's page names that page ("from"), and
 * the answer is shown there. So does a form on the page "Posts" whose button also stands on a report (part 2).
 * Anything else in the field, and the action goes back to its own page.
 */
export function backPath(formData: FormData, own: string): string {
  const from = String(formData.get("from") ?? "");
  if (from === "/admin/posts") return from;
  const id = from.startsWith("/admin/people/") ? from.slice("/admin/people/".length) : "";
  return id && isAccountNumber(id) ? `/admin/people/${id}` : own;
}
