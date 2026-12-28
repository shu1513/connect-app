import { describe, expect, it, vi } from "vitest";

// The switch's reading, with the founder's switches stood in for.
const switches = vi.fn();
vi.mock("@/db", () => ({ db: {} }));
vi.mock("@/lib/safety/switches", () => ({ switches: (reader: unknown) => switches(reader) }));

import { roughFigureOn } from "./switch";

describe("whether the rough figure is shown (plans/182, part 13): one switch for the whole plan", () => {
  it("is off while the founder has not opened another money, as today", async () => {
    switches.mockResolvedValue({ ownCurrency: "off", tipCardFee: true });
    expect(await roughFigureOn()).toBe(false);
  });

  it("is on once another money is open, for named hosts or for everyone, and asks through the reader it was given", async () => {
    switches.mockResolvedValue({ ownCurrency: "everyone" });
    const reader = { select: vi.fn() };
    expect(await roughFigureOn(reader as never)).toBe(true);
    expect(switches).toHaveBeenLastCalledWith(reader);
    switches.mockResolvedValue({ ownCurrency: "named" });
    expect(await roughFigureOn()).toBe(true);
  });
});
