import { describe, expect, it } from "vitest";
import type { Listed } from "@/lib/posts/rules";
import { CUSTOMER_VIDEOS, rowOf } from "./rules";

const video = (n: number, title: string, day: string): Listed => ({ itemKey: `video${String(n).padStart(6, "0")}`, title, publishedAt: new Date(`${day}T12:00:00.000Z`) });

describe("a customer's row of newest videos (plan 166, rules 8 and 9)", () => {
  it("is the three newest, the newest first, whatever order the list came in", () => {
    const row = rowOf([video(1, "One", "2026-12-01"), video(4, "Four", "2026-12-14"), video(2, "Two", "2026-12-05"), video(3, "Three", "2026-12-09")], new Set());
    expect(CUSTOMER_VIDEOS.shown).toBe(3);
    expect(row).toEqual([
      { key: "video000004", title: "Four", at: "2026-12-14T12:00:00.000Z" },
      { key: "video000003", title: "Three", at: "2026-12-09T12:00:00.000Z" },
      { key: "video000002", title: "Two", at: "2026-12-05T12:00:00.000Z" },
    ]);
  });

  it("leaves out a video Connect took down and one whose title the message filter refuses, before the three are counted", () => {
    const listed = [video(5, "Five", "2026-12-20"), video(4, "you slut", "2026-12-14"), video(3, "Three", "2026-12-09"), video(2, "Two", "2026-12-05"), video(1, "One", "2026-12-01")];
    expect(rowOf(listed, new Set(["video000005"])).map((one) => one.key)).toEqual(["video000003", "video000002", "video000001"]);
  });

  it("is empty for an empty list, and hands out nothing that is not a video's number", () => {
    expect(rowOf([], new Set())).toEqual([]);
    expect(rowOf([{ itemKey: "../../etc", title: "x", publishedAt: new Date("2026-12-01T00:00:00.000Z") }], new Set())).toEqual([]);
  });

  it("puts a title on one line and cuts a very long one", () => {
    const [long] = rowOf([video(1, `Sunday\n pasta ${"for forty ".repeat(40)}`, "2026-12-01")], new Set());
    expect(long.title.startsWith("Sunday pasta for forty")).toBe(true);
    expect(Array.from(long.title).length).toBe(200);
    expect(long.title.endsWith("…")).toBe(true);
  });
});
