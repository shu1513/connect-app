/**
 * The page "History" (plans/178-admin-for-a-support-team.md, part 3): its address, with the two choices (which
 * staff member, which person) and the page number. No database, no React.
 */

/** An account's number as the app writes it. Anything else in the address is no choice at all. */
export function isAccountId(text: string): boolean {
  return /^[A-Za-z0-9_-]{1,64}$/.test(text);
}

export function historyAddress(choice: { staff?: string; person?: string; page?: number }): string {
  const parts: string[] = [];
  if (choice.staff) parts.push(`staff=${encodeURIComponent(choice.staff)}`);
  if (choice.person) parts.push(`person=${encodeURIComponent(choice.person)}`);
  if (choice.page && choice.page > 1) parts.push(`page=${choice.page}`);
  return parts.length > 0 ? `/admin/history?${parts.join("&")}` : "/admin/history";
}
