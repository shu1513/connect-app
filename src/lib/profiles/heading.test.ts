import { describe, expect, it } from "vitest";
import { connectAddress, headingChoice, headingInOneLine, hostHeading } from "./heading";
import { APP_NAME } from "@/lib/home/app-name";

describe("a host's heading (plans/62-stand-in-hosts.md, decision 28)", () => {
  it("the confirmed account is the big line, and the typed name sits below it", () => {
    expect(hostHeading("Mia", { label: "YouTube", name: "miacooks" })).toEqual({ main: "YouTube @miacooks", below: "Mia" });
  });
  it("two hosts who typed the same name are told apart by it", () => {
    const one = hostHeading("Mia", { label: "YouTube", name: "miacooks" });
    const other = hostHeading("Mia", { label: "Instagram", name: "mia.sings" });
    expect(one.below).toBe(other.below);
    expect(one.main).not.toBe(other.main);
  });
  it("with no account to show (a page hidden from the public, opened by a member), the typed name stands alone", () => {
    expect(hostHeading("Mia", null)).toEqual({ main: "Mia", below: null });
    expect(hostHeading("Mia", undefined)).toEqual({ main: "Mia", below: null });
  });
  it("in one line, for a page's title", () => {
    expect(headingInOneLine({ main: "YouTube @miacooks", below: "Mia" })).toBe("YouTube @miacooks (Mia)");
    expect(headingInOneLine({ main: "Mia", below: null })).toBe("Mia");
  });
  it("a host is told her Connect handle as an address, never as \"@handle\"", () => {
    expect(connectAddress("mia_cooks")).toBe(`Your ${APP_NAME} address: /h/mia_cooks`);
    expect(connectAddress("mia_cooks")).not.toContain("@");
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
