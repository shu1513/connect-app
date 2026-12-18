import { afterEach, describe, expect, it } from "vitest";
import { calendarKeySecret, lockKey, unlockKey } from "./key-lock";

const SECRET = "a-secret-of-at-least-thirty-two-characters";
const KEY = "1//0g-lasting-key-from-google_AbC";

describe("locking a calendar's lasting key", () => {
  it("gives the key back with the same secret", () => {
    expect(unlockKey(lockKey(KEY, SECRET), SECRET)).toBe(KEY);
  });

  it("is three parts, and the key is nowhere in them", () => {
    const locked = lockKey(KEY, SECRET);
    expect(locked.split(".")).toHaveLength(3);
    expect(locked).not.toContain(KEY);
    expect(Buffer.from(locked.split(".")[2], "base64url").toString("utf8")).not.toContain(KEY);
  });

  it("uses a fresh start value each time, so the same key never locks to the same text", () => {
    expect(lockKey(KEY, SECRET)).not.toBe(lockKey(KEY, SECRET));
  });

  it("cannot be read with another secret", () => {
    expect(unlockKey(lockKey(KEY, SECRET), `${SECRET}x`)).toBeNull();
  });

  it("cannot be read once any part was changed", () => {
    const [start, mark, body] = lockKey(KEY, SECRET).split(".");
    const flipped = (part: string) => (part.startsWith("A") ? `B${part.slice(1)}` : `A${part.slice(1)}`);
    expect(unlockKey([flipped(start), mark, body].join("."), SECRET)).toBeNull();
    expect(unlockKey([start, flipped(mark), body].join("."), SECRET)).toBeNull();
    expect(unlockKey([start, mark, flipped(body)].join("."), SECRET)).toBeNull();
  });

  it("answers null, and never throws, for a text that is no locked key", () => {
    for (const text of ["", "plain", "a.b", "a.b.c.d", KEY]) expect(unlockKey(text, SECRET)).toBeNull();
  });
});

describe("the secret", () => {
  const before = process.env.CALENDAR_KEY_SECRET;
  afterEach(() => {
    if (before === undefined) delete process.env.CALENDAR_KEY_SECRET;
    else process.env.CALENDAR_KEY_SECRET = before;
  });

  it("is there only when it is set and long enough", () => {
    delete process.env.CALENDAR_KEY_SECRET;
    expect(calendarKeySecret()).toBeNull();
    process.env.CALENDAR_KEY_SECRET = "short";
    expect(calendarKeySecret()).toBeNull();
    process.env.CALENDAR_KEY_SECRET = `  ${SECRET}  `;
    expect(calendarKeySecret()).toBe(SECRET);
  });
});
