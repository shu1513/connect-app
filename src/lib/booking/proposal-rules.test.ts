import { describe, expect, it } from "vitest";
import { earliestProposedStart, insideStretches, mayProposeForCall, proposalAnswerBy, startsInside, tidyStretches } from "./proposal-rules";

const at = (iso: string) => new Date(iso);

describe("how long the other person has to choose (plans/131)", () => {
  it("24 hours for a request", () => {
    expect(proposalAnswerBy({ now: at("2027-01-04T10:00:00Z") })).toEqual(at("2027-01-05T10:00:00Z"));
  });

  it("24 hours for a booked call that is far away", () => {
    expect(proposalAnswerBy({ now: at("2027-01-04T10:00:00Z"), callStartsAt: at("2027-01-08T15:00:00Z") })).toEqual(at("2027-01-05T10:00:00Z"));
  });

  it("never later than 1 hour before a booked call", () => {
    expect(proposalAnswerBy({ now: at("2027-01-04T10:00:00Z"), callStartsAt: at("2027-01-04T15:00:00Z") })).toEqual(at("2027-01-04T14:00:00Z"));
  });
});

describe("until when a proposal for a booked call can be sent", () => {
  const callStartsAt = at("2027-01-04T15:00:00Z");
  it("2 hours before the start is still in time", () => {
    expect(mayProposeForCall({ now: at("2027-01-04T13:00:00Z"), callStartsAt })).toBe(true);
  });
  it("a minute later is not", () => {
    expect(mayProposeForCall({ now: at("2027-01-04T13:01:00Z"), callStartsAt })).toBe(false);
  });
});

describe("the earliest start that can be chosen", () => {
  it("10 minutes from now, on the next quarter of an hour", () => {
    expect(earliestProposedStart(at("2027-01-04T10:02:00Z"))).toEqual(at("2027-01-04T10:15:00Z"));
    expect(earliestProposedStart(at("2027-01-04T10:06:00Z"))).toEqual(at("2027-01-04T10:30:00Z"));
    expect(earliestProposedStart(at("2027-01-04T10:05:00Z"))).toEqual(at("2027-01-04T10:15:00Z"));
  });
});

describe("the stretches as they are stored", () => {
  const limits = { lengthMinutes: 30, earliest: at("2027-01-04T10:15:00Z"), latest: at("2027-02-01T00:00:00Z") };

  it("stretches that touch or overlap become one, in order of time", () => {
    const tidy = tidyStretches(
      [
        { startsAt: at("2027-01-06T14:00:00Z"), endsAt: at("2027-01-06T15:00:00Z") },
        { startsAt: at("2027-01-05T09:00:00Z"), endsAt: at("2027-01-05T10:00:00Z") },
        { startsAt: at("2027-01-05T10:00:00Z"), endsAt: at("2027-01-05T11:30:00Z") },
      ],
      limits,
    );
    expect(tidy).toEqual([
      { startsAt: at("2027-01-05T09:00:00Z"), endsAt: at("2027-01-05T11:30:00Z") },
      { startsAt: at("2027-01-06T14:00:00Z"), endsAt: at("2027-01-06T15:00:00Z") },
    ]);
  });

  it("what is already too soon is cut off, and what is then too short for the call is left out", () => {
    const tidy = tidyStretches(
      [
        { startsAt: at("2027-01-04T09:00:00Z"), endsAt: at("2027-01-04T11:00:00Z") },
        { startsAt: at("2027-01-04T09:00:00Z"), endsAt: at("2027-01-04T10:30:00Z") },
        { startsAt: at("2027-01-07T09:00:00Z"), endsAt: at("2027-01-07T09:20:00Z") },
      ],
      limits,
    );
    expect(tidy).toEqual([{ startsAt: at("2027-01-04T10:15:00Z"), endsAt: at("2027-01-04T11:00:00Z") }]);
  });

  it("a stretch begins on the next whole quarter of an hour; its end stays where she put it", () => {
    const tidy = tidyStretches([{ startsAt: at("2027-01-05T09:07:00Z"), endsAt: at("2027-01-05T10:22:00Z") }], limits);
    expect(tidy).toEqual([{ startsAt: at("2027-01-05T09:15:00Z"), endsAt: at("2027-01-05T10:22:00Z") }]);
  });

  it("a call of 65 minutes fits a stretch of 65 minutes, and not one a minute shorter", () => {
    const long = { ...limits, lengthMinutes: 65 };
    const fits = tidyStretches([{ startsAt: at("2027-01-05T10:00:00Z"), endsAt: at("2027-01-05T11:05:00Z") }], long);
    expect(fits).toEqual([{ startsAt: at("2027-01-05T10:00:00Z"), endsAt: at("2027-01-05T11:05:00Z") }]);
    expect(startsInside(fits, 65, at("2027-01-01T00:00:00Z"))).toEqual([at("2027-01-05T10:00:00Z")]);
    expect(tidyStretches([{ startsAt: at("2027-01-05T10:00:00Z"), endsAt: at("2027-01-05T11:04:00Z") }], long)).toEqual([]);
  });

  it("an end typed as 11:40 offers no call that would run past it", () => {
    const tidy = tidyStretches([{ startsAt: at("2027-01-05T10:00:00Z"), endsAt: at("2027-01-05T11:40:00Z") }], limits);
    const starts = startsInside(tidy, limits.lengthMinutes, at("2027-01-01T00:00:00Z"));
    expect(starts.every((start) => start.getTime() + limits.lengthMinutes * 60_000 <= at("2027-01-05T11:40:00Z").getTime())).toBe(true);
    expect(insideStretches(at("2027-01-05T11:15:00Z"), 30, tidy)).toBe(false);
    expect(insideStretches(at("2027-01-05T11:00:00Z"), 30, tidy)).toBe(true);
  });

  it("a stretch that is not a time, or runs backwards, is left out", () => {
    expect(tidyStretches([{ startsAt: at("nonsense"), endsAt: at("2027-01-05T10:00:00Z") }, { startsAt: at("2027-01-05T11:00:00Z"), endsAt: at("2027-01-05T10:00:00Z") }], limits)).toEqual([]);
  });
});

describe("choosing a start inside the stretches", () => {
  const stretches = [{ startsAt: at("2027-01-05T09:00:00Z"), endsAt: at("2027-01-05T10:00:00Z") }];

  it("every quarter of an hour from which the whole call fits", () => {
    expect(startsInside(stretches, 30, at("2027-01-04T00:00:00Z"))).toEqual([at("2027-01-05T09:00:00Z"), at("2027-01-05T09:15:00Z"), at("2027-01-05T09:30:00Z")]);
  });

  it("not before the earliest start", () => {
    expect(startsInside(stretches, 30, at("2027-01-05T09:10:00Z"))).toEqual([at("2027-01-05T09:15:00Z"), at("2027-01-05T09:30:00Z")]);
  });

  it("a call must lie wholly inside one stretch, on a quarter of an hour", () => {
    expect(insideStretches(at("2027-01-05T09:30:00Z"), 30, stretches)).toBe(true);
    expect(insideStretches(at("2027-01-05T09:45:00Z"), 30, stretches)).toBe(false);
    expect(insideStretches(at("2027-01-05T09:10:00Z"), 30, stretches)).toBe(false);
    expect(insideStretches(at("2027-01-05T08:45:00Z"), 30, stretches)).toBe(false);
  });
});

describe("the invitation after a request that ended (plans/155)", () => {
  it("30 days to invite, ten open at once, and the words say the same number", async () => {
    const { INVITE } = await import("./proposal-rules");
    const { INVITE_WORDS } = await import("./proposal-words");
    expect(INVITE).toMatchObject({ withinDays: 30, openAtMost: 10 });
    expect(INVITE_WORDS.tooMany).toBe("You can have 10 invitations open at a time. Wait for an answer, or take one back.");
    expect(INVITE_WORDS.sentSubject("Hanna", 30)).toBe("Hanna invites you to a 30-minute call");
    expect(INVITE_WORDS.chooseTitle("Hanna", 30)).toBe("Hanna invites you to a 30-minute call:");
    // Nothing ends when she invites: the form's line says only how long he has.
    expect(INVITE_WORDS.hint).toBe("They have 24 hours to choose a time, and the call is then booked without another step from you.");
  });
});
