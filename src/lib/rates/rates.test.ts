import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The daily round itself, with the two things it asks stood in for: the bank (one web request) and the table of kept lists.
type Kept = { day: string; rates: Record<string, number>; source: string; fetchedAt: Date };
const kept: Kept[] = [];
vi.mock("@/db", async () => ({
  db: {
    // The newest row, as the real question asks for it.
    select: () => ({ from: () => ({ orderBy: () => ({ limit: async () => [...kept].sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 1) }) }) }),
    // A day that is there already is written no second time.
    insert: () => ({
      values: (row: Kept) => ({
        onConflictDoNothing: () => ({
          returning: async () => {
            if (kept.some((one) => one.day === row.day)) return [];
            kept.push(row);
            return [{ day: row.day }];
          },
        }),
      }),
    }),
  },
  schema: await vi.importActual("@/db/schema"),
}));

import { fetchDayRates, newestRates } from "./rates";
import { BANK_FILE } from "./sample-file";

const request = vi.fn();
/** The bank answers with this file. */
const answers = (file: string, status = 200) => request.mockImplementation(async () => new Response(file, { status }));
/** The bank's file for another day, with the US dollar's rate changed. */
const fileOf = (day: string, usd = "1.0695") => BANK_FILE.replace("2026-12-24", day).replace("rate='1.0695'", `rate='${usd}'`);
const log = vi.spyOn(console, "log").mockImplementation(() => {});

beforeEach(() => {
  kept.length = 0;
  request.mockReset();
  log.mockClear();
  vi.stubGlobal("fetch", request);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the daily round that fetches the rates (plans/182, part 13)", () => {
  const friday = new Date("2026-12-24T15:30:00Z");

  it("asks the bank once, in a plain way, and keeps the day's list", async () => {
    answers(BANK_FILE);
    expect(await fetchDayRates(friday)).toBe("stored");
    expect(request).toHaveBeenCalledTimes(1);
    const [address, how] = request.mock.calls[0] as [string, RequestInit];
    expect(address).toBe("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml");
    expect(how).toMatchObject({ cache: "no-store", redirect: "error", headers: { "user-agent": "daily-rates-reader" } });
    expect(how.method).toBeUndefined();
    expect(how.body).toBeUndefined();
    expect(how.signal).toBeInstanceOf(AbortSignal);
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatchObject({ day: "2026-12-24", source: "ecb", fetchedAt: friday });
    expect(kept[0].rates).toMatchObject({ eur: 1, usd: 1.0695, aud: 1.6412 });
    expect(await newestRates()).toMatchObject({ day: "2026-12-24", rates: kept[0].rates });
    expect(log).toHaveBeenCalledTimes(1);
  });

  it("is safe to run twice, and on a weekend the same file is known already", async () => {
    answers(BANK_FILE);
    expect(await fetchDayRates(friday)).toBe("stored");
    expect(await fetchDayRates(friday)).toBe("known");
    expect(await fetchDayRates(new Date("2026-12-26T09:00:00Z"))).toBe("known");
    expect(kept).toHaveLength(1);
    expect(log).toHaveBeenCalledTimes(3);
  });

  it("the next working day's file is a new row, and the newest row is the one read", async () => {
    answers(BANK_FILE);
    await fetchDayRates(friday);
    answers(fileOf("2026-12-28", "1.0712"));
    expect(await fetchDayRates(new Date("2026-12-28T15:30:00Z"))).toBe("stored");
    expect(kept).toHaveLength(2);
    expect(await newestRates()).toMatchObject({ day: "2026-12-28", rates: { usd: 1.0712 } });
    // An older file than the newest kept one changes nothing.
    answers(fileOf("2026-12-23", "1.0001"));
    expect(await fetchDayRates(new Date("2026-12-28T16:00:00Z"))).toBe("known");
    expect(kept).toHaveLength(2);
  });

  it("there is no list before the first round", async () => {
    expect(await newestRates()).toBeNull();
  });

  it("a rate more than a quarter from the last list's is not believed; a quarter or less is", async () => {
    answers(BANK_FILE);
    await fetchDayRates(friday);
    const monday = new Date("2026-12-28T15:30:00Z");
    for (const wrong of ["1.3400", "0.8000", "106.95"]) {
      answers(fileOf("2026-12-28", wrong));
      expect(await fetchDayRates(monday), wrong).toBe("refused");
    }
    expect(kept).toHaveLength(1);
    expect((await newestRates())?.day).toBe("2026-12-24");
    answers(fileOf("2026-12-28", "1.3300"));
    expect(await fetchDayRates(monday)).toBe("stored");
  });

  it("a last list too old to be shown is no measure: the next file is kept, so that the round never stays stuck", async () => {
    answers(BANK_FILE);
    await fetchDayRates(friday);
    answers(fileOf("2027-03-01", "1.4500"));
    expect(await fetchDayRates(new Date("2027-03-01T15:30:00Z"))).toBe("stored");
    expect((await newestRates())?.day).toBe("2027-03-01");
  });

  it("no answer, or an answer without the file, is unreachable and writes nothing", async () => {
    request.mockRejectedValue(new Error("no network"));
    expect(await fetchDayRates(friday)).toBe("unreachable");
    for (const status of [301, 404, 429, 503]) {
      answers(BANK_FILE, status);
      expect(await fetchDayRates(friday), String(status)).toBe("unreachable");
    }
    expect(kept).toHaveLength(0);
    expect(log).toHaveBeenCalledTimes(5);
  });

  it("a file that is not the bank's, or names a day that has not come, is refused and writes nothing", async () => {
    answers("<html><body>Maintenance</body></html>");
    expect(await fetchDayRates(friday)).toBe("refused");
    answers(BANK_FILE.replace("rate='173.21'", "rate='0'"));
    expect(await fetchDayRates(friday)).toBe("refused");
    answers(fileOf("2026-12-25"));
    expect(await fetchDayRates(friday)).toBe("refused");
    answers(fileOf("2099-01-01"));
    expect(await fetchDayRates(friday)).toBe("refused");
    expect(kept).toHaveLength(0);
  });

  it("a check script's stand-in is asked only for a database made for checking; otherwise nothing is asked at all", async () => {
    answers(BANK_FILE);
    vi.stubEnv("RATES_STAND_IN", "http://127.0.0.1:4599");
    vi.stubEnv("DATABASE_URL", "postgres://someone@localhost:5432/anything_check");
    expect(await fetchDayRates(friday)).toBe("stored");
    expect(request.mock.calls[0][0]).toBe("http://127.0.0.1:4599/stats/eurofxref/eurofxref-daily.xml");

    request.mockClear();
    vi.stubEnv("DATABASE_URL", "postgres://someone@localhost:5432/anything");
    expect(await fetchDayRates(friday)).toBe("unreachable");
    vi.stubEnv("DATABASE_URL", "postgres://someone@localhost:5432/anything_check");
    vi.stubEnv("RATES_STAND_IN", "https://rates.example.test");
    expect(await fetchDayRates(friday)).toBe("unreachable");
    expect(request).not.toHaveBeenCalled();
  });
});
