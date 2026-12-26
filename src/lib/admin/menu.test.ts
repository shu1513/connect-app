import { describe, expect, it } from "vitest";
import { ADMIN_MENU, menuFor, menuLineIsOpen } from "./menu";

const open = (path: string) => ADMIN_MENU.filter((line) => menuLineIsOpen(line, path)).map((line) => line.label);

describe("the admin menu", () => {
  it("has the pages in the plan's order, each once", () => {
    expect(ADMIN_MENU.map((line) => line.label)).toEqual(["To do", "People", "Payments", "Reports", "Posts", "Memberships", "Projects", "Emails", "History", "Money owed", "Settings", "Team"]);
    expect(new Set(ADMIN_MENU.map((line) => line.href)).size).toBe(ADMIN_MENU.length);
  });

  it("leaves the pages only a master has out of a support person's menu (part 3)", () => {
    expect(menuFor(true)).toEqual(ADMIN_MENU);
    expect(menuFor(false).map((line) => line.label)).toEqual(["To do", "People", "Payments", "Reports", "Posts", "Memberships", "Projects", "Emails", "History"]);
  });

  it("marks exactly one line for every page of its own", () => {
    for (const line of ADMIN_MENU) expect(open(line.href)).toEqual([line.label]);
  });

  it('marks "To do" on the first page only, though every address begins with it', () => {
    expect(open("/admin")).toEqual(["To do"]);
    expect(open("/admin/people")).toEqual(["People"]);
  });

  it("marks the line a page is reached from", () => {
    expect(open("/admin/people/abc123")).toEqual(["People"]);
    expect(open("/admin/requests/0b0e1c0e-0000-4000-8000-000000000000")).toEqual(["People"]);
    expect(open("/admin/refund")).toEqual(["Payments"]);
    expect(open("/admin/waiting-earnings")).toEqual(["Payments"]);
    expect(open("/admin/connection")).toEqual(["Payments"]);
  });

  it("marks nothing on a page that only begins like another", () => {
    expect(open("/admin/people-old")).toEqual([]);
    expect(open("/admin/secure")).toEqual([]);
  });
});
