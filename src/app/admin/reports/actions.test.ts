import { beforeEach, describe, expect, it, vi } from "vitest";

// The two switches of plans/182-a-hosts-own-currency.md on the founder's settings page (part 14). The steps
// themselves, with everything they ask stood in for: who is logged in, the hosts' handles, the switches, the record.
vi.mock("server-only", () => ({}));
const requireMaster = vi.fn();
// (`requireAdmin` lets a support member in: were a step to ask it in place of `requireMaster`, the first test below fails.)
vi.mock("@/lib/session", () => ({ requireMaster: () => requireMaster(), requireAdmin: async () => ({ id: "support-1" }) }));
const setSwitches = vi.fn();
vi.mock("@/lib/safety/switches", () => ({ setSwitches: (values: unknown) => setSwitches(values), setPageVisits: vi.fn() }));
const recordAdminAction = vi.fn();
vi.mock("@/lib/safety/audit", () => ({ recordAdminAction: (entry: unknown) => recordAdminAction(entry) }));
/** The hosts the database finds for the handles that were typed. */
const hosts = vi.fn();
vi.mock("@/db", async () => ({ db: { select: () => ({ from: () => ({ where: () => hosts() }) }) }, schema: await vi.importActual("@/db/schema") }));
// A step ends by sending the browser back to "Settings" with its answer: here that is thrown, as the real one throws, and read.
class Sent extends Error {}
vi.mock("next/navigation", () => ({
  redirect: (address: string) => {
    throw new Sent(address);
  },
}));
vi.mock("@/lib/notice", () => ({ withNotice: (path: string, text: string) => `${path} | ${text}` }));
// The rest of the file's steps are not these tests' business: what they are made of is not loaded.
vi.mock("@/lib/admin/own", () => ({}));
vi.mock("@/lib/email", () => ({}));
vi.mock("@/lib/safety/kept-messages", () => ({}));
vi.mock("@/lib/safety/reports", () => ({ ReportError: class extends Error {} }));
vi.mock("@/lib/membership/app-switch", () => ({}));
vi.mock("@/lib/posts/sources", () => ({}));
vi.mock("@/lib/posts/text", () => ({}));
vi.mock("@/lib/intro/intro", () => ({}));

import { ownCurrencySwitchAction, tipCardFeeSwitchAction } from "./actions";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};
/** What the step said back on "Settings". */
const said = async (step: Promise<void>): Promise<string> => {
  try {
    await step;
  } catch (error) {
    if (error instanceof Sent) return error.message;
    throw error;
  }
  return "nothing was said";
};

beforeEach(() => {
  requireMaster.mockReset().mockResolvedValue({ id: "a1", role: "master" });
  setSwitches.mockReset().mockResolvedValue(undefined);
  recordAdminAction.mockReset().mockResolvedValue(undefined);
  hosts.mockReset().mockResolvedValue([]);
});

describe("the switch for a host's own currency (plans/182, part 14)", () => {
  it("is for a master alone: for anyone else nothing is read and nothing saved", async () => {
    requireMaster.mockRejectedValue(new Error("not found"));
    await expect(ownCurrencySwitchAction(form({ ownCurrency: "everyone" }))).rejects.toThrow("not found");
    await expect(tipCardFeeSwitchAction(form({ tipCardFee: "on" }))).rejects.toThrow("not found");
    expect(setSwitches).not.toHaveBeenCalled();
    expect(recordAdminAction).not.toHaveBeenCalled();
    expect(hosts).not.toHaveBeenCalled();
  });

  it("\"off\" and \"on for everyone\" are saved at once, whatever is typed in the list, and the list stays as it was", async () => {
    expect(await said(ownCurrencySwitchAction(form({ ownCurrency: "off", hosts: "nobody-of-this-name" })))).toBe("/admin/settings | A host's own currency is off.");
    expect(setSwitches).toHaveBeenLastCalledWith({ ownCurrency: "off" });
    expect(recordAdminAction).toHaveBeenLastCalledWith({ adminId: "a1", action: "own currency switch set", detail: "off" });
    expect(await said(ownCurrencySwitchAction(form({ ownCurrency: "everyone", hosts: "nobody-of-this-name" })))).toBe("/admin/settings | A host's own currency is on for everyone.");
    expect(setSwitches).toHaveBeenLastCalledWith({ ownCurrency: "everyone" });
    expect(recordAdminAction).toHaveBeenLastCalledWith({ adminId: "a1", action: "own currency switch set", detail: "on for everyone" });
    expect(hosts).not.toHaveBeenCalled();
  });

  it("anything that is not one of the three positions counts as \"off\", the safe side", async () => {
    for (const fields of [{}, { ownCurrency: "on" }, { ownCurrency: "Everyone" }, { ownCurrency: "" }]) {
      setSwitches.mockClear();
      await said(ownCurrencySwitchAction(form(fields as Record<string, string>)));
      expect(setSwitches, JSON.stringify(fields)).toHaveBeenCalledWith({ ownCurrency: "off" });
    }
  });

  it("\"named\" saves the hosts by their handle: with or without @, in any case, each once", async () => {
    hosts.mockResolvedValue([
      { userId: "h1", handle: "bella" },
      { userId: "h2", handle: "cara" },
    ]);
    expect(await said(ownCurrencySwitchAction(form({ ownCurrency: "named", hosts: "@Bella, cara  bella" })))).toBe("/admin/settings | A host's own currency is on for bella, cara.");
    expect(setSwitches).toHaveBeenCalledTimes(1);
    expect(setSwitches).toHaveBeenCalledWith({ ownCurrency: "named", ownCurrencyHosts: ["h1", "h2"] });
    expect(recordAdminAction).toHaveBeenCalledWith({ adminId: "a1", action: "own currency switch set", detail: "on for bella, cara" });
  });

  it("\"named\" with a handle no host has changes nothing, and says which", async () => {
    hosts.mockResolvedValue([{ userId: "h1", handle: "bella" }]);
    expect(await said(ownCurrencySwitchAction(form({ ownCurrency: "named", hosts: "bella, bela" })))).toBe("/admin/settings | No host has the handle bela. Nothing was changed.");
    expect(setSwitches).not.toHaveBeenCalled();
    expect(recordAdminAction).not.toHaveBeenCalled();
  });

  it("\"named\" with an empty list is on for nobody yet", async () => {
    expect(await said(ownCurrencySwitchAction(form({ ownCurrency: "named", hosts: " " })))).toBe("/admin/settings | A host's own currency is on for nobody yet.");
    expect(setSwitches).toHaveBeenCalledWith({ ownCurrency: "named", ownCurrencyHosts: [] });
    expect(hosts).not.toHaveBeenCalled();
  });
});

describe("the switch for the tip fee by the card (plans/182, part 14)", () => {
  it("saves on and off, and writes each into the record", async () => {
    expect(await said(tipCardFeeSwitchAction(form({ tipCardFee: "on" })))).toBe("/admin/settings | US-dollar tip fee by the card is on.");
    expect(setSwitches).toHaveBeenLastCalledWith({ tipCardFee: true });
    expect(recordAdminAction).toHaveBeenLastCalledWith({ adminId: "a1", action: "tip card fee switch set", detail: "on" });
    expect(await said(tipCardFeeSwitchAction(form({ tipCardFee: "off" })))).toBe("/admin/settings | US-dollar tip fee by the card is off.");
    expect(setSwitches).toHaveBeenLastCalledWith({ tipCardFee: false });
    expect(recordAdminAction).toHaveBeenLastCalledWith({ adminId: "a1", action: "tip card fee switch set", detail: "off" });
  });

  it("anything that is not \"on\" counts as off, the safe side", async () => {
    for (const fields of [{}, { tipCardFee: "yes" }, { tipCardFee: "ON" }, { tipCardFee: "" }]) {
      setSwitches.mockClear();
      await said(tipCardFeeSwitchAction(form(fields as Record<string, string>)));
      expect(setSwitches, JSON.stringify(fields)).toHaveBeenCalledWith({ tipCardFee: false });
    }
  });
});
