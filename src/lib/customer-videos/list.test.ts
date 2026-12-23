import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ListAnswer, YouTubeReader } from "@/lib/posts/youtube";
import { forgetLists, newestOf } from "./list";
import { CUSTOMER_VIDEOS } from "./rules";

const CHANNEL = "UCaaaaaaaaaaaaaaaaaaaaaa";
const OTHER = "UCbbbbbbbbbbbbbbbbbbbbbb";
const MINUTE = 60_000;
const listed = (title: string): ListAnswer => ({ kind: "listed", videos: [{ itemKey: "video000001", title, publishedAt: new Date("2026-12-14T12:00:00.000Z") }] });

/** A pretend YouTube that counts how often it was asked. */
function pretend(answer: () => ListAnswer | Promise<ListAnswer>): YouTubeReader & { asked: string[] } {
  const asked: string[] = [];
  return { asked, list: async (key) => (asked.push(key), answer()) };
}

describe("a channel's list, asked when a host looks and remembered for a short while (plan 166, rule 12)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-23T12:00:00.000Z"));
    forgetLists();
  });
  afterEach(() => vi.useRealTimers());

  it("asks once and remembers the list for three hours, then asks again", async () => {
    let title = "First";
    const reader = pretend(() => listed(title));
    expect((await newestOf(CHANNEL, new Date(), reader))?.[0].title).toBe("First");
    title = "Second";
    vi.setSystemTime(Date.now() + (CUSTOMER_VIDEOS.rememberedMinutes - 1) * MINUTE);
    expect((await newestOf(CHANNEL, new Date(), reader))?.[0].title).toBe("First");
    expect(reader.asked).toEqual([CHANNEL]);
    vi.setSystemTime(Date.now() + 2 * MINUTE);
    expect((await newestOf(CHANNEL, new Date(), reader))?.[0].title).toBe("Second");
    expect(reader.asked).toEqual([CHANNEL, CHANNEL]);
  });

  it("remembers each channel apart, and asks for nothing that is not a channel's number", async () => {
    const reader = pretend(() => listed("Any"));
    await newestOf(CHANNEL, new Date(), reader);
    await newestOf(OTHER, new Date(), reader);
    expect(await newestOf("samcooks", new Date(), reader)).toBeNull();
    expect(reader.asked).toEqual([CHANNEL, OTHER]);
  });

  it("a channel that is gone has an empty list, remembered like any list; no answer is no list, and is not asked for again for a few minutes", async () => {
    const gone = pretend(() => ({ kind: "no_account" }));
    expect(await newestOf(CHANNEL, new Date(), gone)).toEqual([]);
    vi.setSystemTime(Date.now() + (CUSTOMER_VIDEOS.failedWaitMinutes + 1) * MINUTE);
    expect(await newestOf(CHANNEL, new Date(), gone)).toEqual([]);
    expect(gone.asked).toEqual([CHANNEL]);
    const failing = pretend(() => ({ kind: "too_often", code: 429 }));
    expect(await newestOf(OTHER, new Date(), failing)).toBeNull();
    expect(await newestOf(OTHER, new Date(), failing)).toBeNull();
    expect(failing.asked).toEqual([OTHER]);
    vi.setSystemTime(Date.now() + (CUSTOMER_VIDEOS.failedWaitMinutes + 1) * MINUTE);
    await newestOf(OTHER, new Date(), failing);
    expect(failing.asked).toEqual([OTHER, OTHER]);
  });

  it("gives up after the time limit, and still remembers the answer that comes late", async () => {
    let answer: (value: ListAnswer) => void = () => undefined;
    const slow = pretend(() => new Promise<ListAnswer>((resolve) => (answer = resolve)));
    const first = newestOf(CHANNEL, new Date(), slow);
    await vi.advanceTimersByTimeAsync(CUSTOMER_VIDEOS.withinMs + 1);
    expect(await first).toBeNull();
    answer(listed("Late"));
    await vi.advanceTimersByTimeAsync(1);
    expect((await newestOf(CHANNEL, new Date(), slow))?.[0].title).toBe("Late");
    expect(slow.asked).toEqual([CHANNEL]);
  });

  it("two who ask at once share one question, and get the same answer", async () => {
    let answer: (value: ListAnswer) => void = () => undefined;
    const slow = pretend(() => new Promise<ListAnswer>((resolve) => (answer = resolve)));
    const first = newestOf(CHANNEL, new Date(), slow);
    const second = newestOf(CHANNEL, new Date(), slow);
    answer(listed("Once"));
    expect([(await first)?.[0].title, (await second)?.[0].title]).toEqual(["Once", "Once"]);
    expect(slow.asked).toEqual([CHANNEL]);
  });

  it("a reader that throws is no list", async () => {
    const broken: YouTubeReader = { list: async () => Promise.reject(new Error("down")) };
    expect(await newestOf(CHANNEL, new Date(), broken)).toBeNull();
  });
});
