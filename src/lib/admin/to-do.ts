/**
 * The rows of "To do", the first admin page (plans/178-admin-for-a-support-team.md, part 2): one row per kind of
 * thing that waits for a person, with its count and the page that holds the list. A row with nothing is left out,
 * so with every count at zero there is no row and the page says "Nothing to do". No database.
 */

export type ToDoCounts = {
  /** Calls whose payment waits for a decision, and the first moment one must be decided by. */
  calls: number;
  firstBy: Date | null;
  requests: number;
  reports: number;
  urgentReports: number;
  posts: number;
  disputes: number;
  memberships: number;
  photos: number;
  kept: number;
};

/** `firstBy`: shown as "first by" and that moment. `note`: shown as it is. */
export type ToDoRow = { key: string; label: string; count: number; href: string; firstBy?: Date; note?: string };

export function toDoRows(counts: ToDoCounts): ToDoRow[] {
  const rows: ToDoRow[] = [
    { key: "calls", label: "Calls waiting for a decision", count: counts.calls, href: "/admin/payments#waiting", ...(counts.firstBy ? { firstBy: counts.firstBy } : {}) },
    { key: "requests", label: "Refund requests waiting", count: counts.requests, href: "/admin/reports#refund-requests" },
    { key: "reports", label: "Open reports", count: counts.reports, href: "/admin/reports#open-reports", ...(counts.urgentReports > 0 ? { note: `${counts.urgentReports} urgent` } : {}) },
    { key: "posts", label: "Posts waiting", count: counts.posts, href: "/admin/posts#text-posts" },
    { key: "disputes", label: "Bank disputes waiting for us", count: counts.disputes, href: "/admin/payments#bank-disputes" },
    { key: "memberships", label: "Memberships to look at", count: counts.memberships, href: "/admin/memberships#to-look-at" },
    { key: "photos", label: "Photos to report", count: counts.photos, href: "/admin/people#photos-to-report" },
    { key: "kept", label: "Kept for a case", count: counts.kept, href: "/admin/reports#kept-for-a-case" },
  ];
  return rows.filter((row) => row.count > 0);
}
