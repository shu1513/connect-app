import { describe, expect, it } from "vitest";
import { connectAddress, headingInOneLine, hostHeading } from "./heading";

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
    expect(connectAddress("mia_cooks")).toBe("Your Connect address: /h/mia_cooks");
    expect(connectAddress("mia_cooks")).not.toContain("@");
  });
});
