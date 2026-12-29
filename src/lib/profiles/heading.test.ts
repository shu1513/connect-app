import { describe, expect, it } from "vitest";
import { accountFirstHeading, connectAddress, headingChoice, headingInOneLine, hostHeading, typedHeading } from "./heading";
import { APP_NAME } from "@/lib/home/app-name";

describe("a host's heading: her name first (the founder, 15 December 2026)", () => {
  it("the typed name is the big line, and the confirmed account sits below it, with its network", () => {
    expect(hostHeading("Mia", { label: "YouTube", name: "miacooks" })).toEqual({ main: "Mia", below: "YouTube @miacooks" });
  });
  it("two hosts who typed the same name are told apart by the account below it (plans/62-stand-in-hosts.md, decision 28)", () => {
    const one = hostHeading("Mia", { label: "YouTube", name: "miacooks" });
    const other = hostHeading("Mia", { label: "Instagram", name: "mia.sings" });
    expect(one.main).toBe(other.main);
    expect(one.below).not.toBe(other.below);
  });
  it("with no account to show (a page hidden from the public, opened by a member), the typed name stands alone", () => {
    expect(hostHeading("Mia", null)).toEqual({ main: "Mia", below: null });
    expect(hostHeading("Mia", undefined)).toEqual({ main: "Mia", below: null });
  });
  it("in one line, for a page's title", () => {
    expect(headingInOneLine(hostHeading("Mia", { label: "YouTube", name: "miacooks" }))).toBe("Mia (YouTube @miacooks)");
    expect(headingInOneLine({ main: "Mia", below: null })).toBe("Mia");
  });
  it("the other way round only for a host's page in an app from before: there the big line is a link to the account", () => {
    expect(accountFirstHeading("Mia", { label: "YouTube", name: "miacooks" })).toEqual({ main: "YouTube @miacooks", below: "Mia" });
    expect(accountFirstHeading("Mia", null)).toEqual({ main: "Mia", below: null });
  });
  it("a host is told her Connect handle as an address, never as a bare \"@handle\"", () => {
    expect(connectAddress("mia_cooks")).toBe(`My ${APP_NAME} address: /@mia_cooks`);
    expect(connectAddress("mia_cooks")).not.toMatch(/(^|[^\/])@/);
  });
});

describe("a host's two lines in the list under the search box (the founder, 15 December 2026)", () => {
  const youtube = { label: "YouTube", name: "mayacooks" };
  const instagram = { label: "Instagram", name: "maya.at.home" };
  it("a typed handle leads with that account and its network, her name below it", () => {
    expect(typedHeading("Maya", [youtube], "@mayacooks")).toEqual({ main: "YouTube @mayacooks", below: "Maya" });
    expect(typedHeading("Maya", [youtube], "mayaco")).toEqual({ main: "YouTube @mayacooks", below: "Maya" });
  });
  it("a typed name leads with her name, her first account below it", () => {
    expect(typedHeading("Maya", [youtube, instagram], "Maya")).toEqual({ main: "Maya", below: "YouTube @mayacooks" });
    expect(typedHeading("Maya", [youtube, instagram], "may")).toEqual({ main: "Maya", below: "YouTube @mayacooks" });
  });
  it("the account that was found leads, also when it is not her first one", () => {
    expect(typedHeading("Maya", [youtube, instagram], "@maya.at")).toEqual({ main: "Instagram @maya.at.home", below: "Maya" });
    expect(typedHeading("Maya", [youtube, instagram], "home")).toEqual({ main: "Instagram @maya.at.home", below: "Maya" });
  });
  it("an account is never written without its network", () => {
    for (const typed of ["@mayacooks", "mayacooks", "Maya", "@maya", "cooks", "home"]) {
      const lines = typedHeading("Maya", [youtube, instagram], typed);
      for (const line of [lines.main, lines.below]) expect(line === "Maya" || /^(YouTube|Instagram) @/.test(line ?? ""), `${typed}: ${line}`).toBe(true);
    }
  });
  it("with no account to show, or found by her Connect handle alone, her name leads", () => {
    expect(typedHeading("Maya", [], "@maya")).toEqual({ main: "Maya", below: null });
    expect(typedHeading("Maya", [youtube], "@maya-k")).toEqual({ main: "Maya", below: "YouTube @mayacooks" });
  });
});

describe("which account a host can pick as her heading (plans/62-stand-in-hosts.md, \"Heading choice\")", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 10, n));
  const youtube = { id: "a-youtube", confirmedAt: day(1), confirmedBy: null, isHeading: false };
  const tiktok = { id: "b-tiktok", confirmedAt: day(5), confirmedBy: null, isHeading: false };
  const instagram = { id: "c-instagram", confirmedAt: day(9), confirmedBy: null, isHeading: false };
  /** Confirmed by a person at Connect, and before every other one: an extra. */
  const x = { id: "d-x", confirmedAt: day(0), confirmedBy: "staff-1", isHeading: false };
  const waiting = { id: "e-waiting", confirmedAt: null, confirmedBy: null, isHeading: false };

  it("with one account that counts there is nothing to choose, however many extras and waiting ones she has", () => {
    expect(headingChoice([])).toBeNull();
    expect(headingChoice([youtube])).toBeNull();
    expect(headingChoice([youtube, x, waiting])).toBeNull();
  });
  it("with two or more, the one proven first is the heading, and each other one can be picked", () => {
    expect(headingChoice([instagram, tiktok, youtube])).toEqual({ current: "a-youtube", others: ["b-tiktok", "c-instagram"] });
  });
  it("the one she picked is the heading, and the one proven first can be picked back", () => {
    expect(headingChoice([youtube, { ...tiktok, isHeading: true }, instagram])).toEqual({ current: "b-tiktok", others: ["a-youtube", "c-instagram"] });
  });
  it("an X account, or any a person at Connect confirmed, is never the heading and cannot be picked", () => {
    expect(headingChoice([x, youtube, tiktok])).toEqual({ current: "a-youtube", others: ["b-tiktok"] });
    // Even a mark that should never be there does not make it the heading.
    expect(headingChoice([{ ...x, isHeading: true }, youtube, tiktok])).toEqual({ current: "a-youtube", others: ["b-tiktok"] });
  });
  it("an account that is not confirmed cannot be picked", () => {
    expect(headingChoice([youtube, tiktok, waiting])?.others).toEqual(["b-tiktok"]);
  });
});
