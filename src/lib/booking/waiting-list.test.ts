import { describe, expect, it, vi } from "vitest";

// Only the order of the list is tried here: nothing reads a database.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/people/contacts", () => ({}));
vi.mock("@/lib/profiles/photo", () => ({}));
vi.mock("@/lib/ratings/ratings", () => ({}));
vi.mock("@/lib/safety/identity", () => ({}));

import { byTime, timesAskedFor, type Waiting } from "./waiting-list";

const at = (iso: string) => new Date(iso);
const request = (id: string, startsAt: string, requestedAt: string | null) => ({ booking: { id, startsAt: at(startsAt), requestedAt: requestedAt ? at(requestedAt) : null }, customerName: id }) as unknown as Waiting[number];
const read = (waiting: Waiting) => byTime(waiting).map(([start, rows]) => `${start.slice(8, 10)}:${rows.map((row) => row.booking.id).join("")}`).join(" ");

describe("the requests a host has to answer, newest first (plans/69, choice E)", () => {
  const friday = "2026-12-04T18:30:00Z";
  const saturday = "2026-12-05T17:00:00Z";
  const sunday = "2026-12-06T17:00:00Z";

  it("the time whose latest request is the newest comes first, also when it is the latest by date", () => {
    const waiting = [request("a", friday, "2026-12-01T10:00:00Z"), request("b", saturday, "2026-12-01T11:00:00Z"), request("c", sunday, "2026-12-01T12:00:00Z")];
    expect(read(waiting)).toBe("06:c 05:b 04:a");
  });

  it("people who asked for the same time sit together, the newest of them first, and one new request moves the whole time up", () => {
    const waiting = [request("a", friday, "2026-12-01T10:00:00Z"), request("b", saturday, "2026-12-01T11:00:00Z"), request("c", friday, "2026-12-01T12:00:00Z")];
    expect(read(waiting)).toBe("04:ca 05:b");
    expect(timesAskedFor(waiting)).toBe(2);
  });

  it("requests sent in the same instant: the sooner call first; and the list handed in is left as it was", () => {
    const waiting = [request("b", saturday, "2026-12-01T10:00:00Z"), request("a", friday, "2026-12-01T10:00:00Z")];
    expect(read(waiting)).toBe("04:a 05:b");
    expect(waiting.map((row) => row.booking.id).join("")).toBe("ba");
    expect(byTime([])).toEqual([]);
  });
});
