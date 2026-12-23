import { describe, expect, it } from "vitest";
import type { Listed } from "@/lib/posts/rules";
import { CUSTOMER_VIDEOS, readAsk, readMark, readPlace, rowMark, rowOf } from "./rules";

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

describe("what a row and a picture are asked for with (plan 166, rules 13a and 13b)", () => {
  const ask = (query: string) => readAsk(new URLSearchParams(query));
  const CALL = "2146bd85-0b2b-4b11-b211-a03980ea2a6f";

  it("takes one call or one person, of the shape Connect gives them", () => {
    expect(ask(`call=${CALL}`)).toEqual({ call: CALL });
    expect(ask("person=fYPswxVKagp69R0MYJXJuYjL7tTyMnMT")).toEqual({ person: "fYPswxVKagp69R0MYJXJuYjL7tTyMnMT" });
    expect(ask("person=cv-12ab-sam")).toEqual({ person: "cv-12ab-sam" });
  });

  it("takes nothing else: none, both, one of them twice, or anything that is not such a number", () => {
    for (const not of ["", `call=${CALL}&person=sam`, `call=${CALL}&call=${CALL}`, "person=a&person=b", "call=nope", "call=", "person=", "person=%00", "person=a%20b", "person=../x", `person=${"a".repeat(101)}`, "channel=UCaaaaaaaaaaaaaaaaaaaaaa"]) expect(ask(not)).toBeNull();
  });

  it("a picture is asked for by its place in the row, 0 to 2, and by nothing else", () => {
    const place = (query: string) => readPlace(new URLSearchParams(query));
    expect([place("n=0"), place("n=1"), place("n=2")]).toEqual([0, 1, 2]);
    for (const not of ["", "n=3", "n=-1", "n=1.5", "n=01", "n=", "n=1&n=2", "video=dQw4w9WgXcQ"]) expect(place(not)).toBeNull();
  });

  it("a row's mark changes when a video leaves or the order changes, and names no video", () => {
    const video = (key: string) => ({ key, title: "A title", at: "2026-12-20T10:00:00.000Z" });
    const row = [video("aaaaaaaaaaa"), video("bbbbbbbbbbb"), video("ccccccccccc")];
    expect(rowMark(row)).toMatch(/^[0-9a-f]{12}$/);
    expect(rowMark(row)).toBe(rowMark(row.map((one) => ({ ...one, title: "Another title" }))));
    expect(rowMark(row.slice(1))).not.toBe(rowMark(row));
    expect(rowMark([row[1], row[0], row[2]])).not.toBe(rowMark(row));
    expect(rowMark(row)).not.toContain("aaaa");
    const mark = (query: string) => readMark(new URLSearchParams(query));
    expect(mark(`v=${rowMark(row)}`)).toBe(rowMark(row));
    for (const not of ["", "v=", "v=abc", "v=ABCDEF012345", `v=${rowMark(row)}&v=${rowMark(row)}`, "v=0123456789abcdef"]) expect(mark(not)).toBeNull();
  });
});
