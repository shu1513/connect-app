import { describe, expect, it } from "vitest";
import { ADMIN_MENU } from "./menu";
import { toDoRows, type ToDoCounts } from "./to-do";

const nothing: ToDoCounts = { calls: 0, firstBy: null, requests: 0, reports: 0, urgentReports: 0, posts: 0, disputes: 0, memberships: 0, photos: 0, kept: 0 };

describe('the rows of "To do"', () => {
  it("has no row when nothing waits", () => {
    expect(toDoRows(nothing)).toEqual([]);
  });

  it("leaves out every row with a count of zero, and keeps the plan's order", () => {
    const rows = toDoRows({ ...nothing, kept: 4, requests: 2, photos: 1 });
    expect(rows.map((row) => [row.label, row.count])).toEqual([
      ["Refund requests waiting", 2],
      ["Photos to report", 1],
      ["Kept for a case", 4],
    ]);
  });

  it("has all eight rows when each has something", () => {
    const rows = toDoRows({ calls: 3, firstBy: new Date("2026-12-26T19:00:00Z"), requests: 2, reports: 5, urgentReports: 1, posts: 1, disputes: 1, memberships: 2, photos: 1, kept: 4 });
    expect(rows.map((row) => row.label)).toEqual(["Calls waiting for a decision", "Refund requests waiting", "Open reports", "Posts waiting", "Bank disputes waiting for us", "Memberships to look at", "Photos to report", "Kept for a case"]);
  });

  it("says when the first call must be decided by, and how many reports are urgent", () => {
    const firstBy = new Date("2026-12-26T19:00:00Z");
    const rows = toDoRows({ ...nothing, calls: 3, firstBy, reports: 5, urgentReports: 1 });
    expect(rows[0]).toMatchObject({ key: "calls", count: 3, firstBy });
    expect(rows[1]).toMatchObject({ key: "reports", count: 5, note: "1 urgent" });
  });

  it("says nothing more on a row of reports with none urgent", () => {
    expect(toDoRows({ ...nothing, reports: 2 })[0].note).toBeUndefined();
  });

  it("leads every row to a page of the menu", () => {
    const pages = ADMIN_MENU.map((line) => line.href);
    for (const row of toDoRows({ calls: 1, firstBy: null, requests: 1, reports: 1, urgentReports: 0, posts: 1, disputes: 1, memberships: 1, photos: 1, kept: 1 })) expect(pages).toContain(row.href.split("#")[0]);
  });
});
