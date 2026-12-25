import { describe, expect, it } from "vitest";
import { BOOKING_WORDS } from "./booking-words";
import { HOST_WORDS, askTitleSaid, lengthChoiceSaid, notTakingSaid } from "./host-words";
import { say } from "./say";
import { sentenceParts } from "./sentence-parts";
import { translated } from "./translated";

// Made-up translations, only to show that each language orders a sentence its own way. No translation file is read.
const GERMAN = translated(HOST_WORDS, {
  askTitle: [HOST_WORDS.askTitle, "Mit {name} ein Einzelgespräch buchen"],
  askLater: [HOST_WORDS.askLater, "Oder später um ein Gespräch bitten"],
  askOrdinary: [HOST_WORDS.askOrdinary, "Oder auf dem gewöhnlichen Weg, zum normalen Preis"],
  notTakingNow: [HOST_WORDS.notTakingNow, "Im Moment nimmt {name} keine Gespräche an."],
  notTakingYet: [HOST_WORDS.notTakingYet, "Noch nimmt {name} keine Gespräche an."],
  lengthChoice: [HOST_WORDS.lengthChoice, "{price} für {length}"],
  keptUntil: [HOST_WORDS.keptUntil, "Bis <until></until> für mich freigehalten."],
  block: [HOST_WORDS.block, "{name} blockieren"],
});

describe("what a host's page says to someone who looks at it (plans/171, piece 2e)", () => {
  it("the heading over her calendar reads in English as it always did", () => {
    expect(askTitleSaid(HOST_WORDS, false, false, "Maya", "en")).toBe("Book a one-on-one call with Maya");
    expect(askTitleSaid(HOST_WORDS, false, true, "Maya", "en")).toBe("Or ask for a call later");
    // A member's own calendar stands above it, whether or not she is available now.
    expect(askTitleSaid(HOST_WORDS, true, false, "Maya", "en")).toBe("Or ask the ordinary way, at the regular price");
    expect(askTitleSaid(HOST_WORDS, true, true, "Maya", "en")).toBe("Or ask the ordinary way, at the regular price");
  });

  it("why nothing can be asked for reads in English as it always did, and is nothing when she can be asked", () => {
    expect(notTakingSaid(HOST_WORDS, "Maya", null, 30, "en")).toBe("Maya is not taking calls at the moment.");
    expect(notTakingSaid(HOST_WORDS, "Maya", { takesRequests: true }, null, "en")).toBe("Maya is not taking calls at the moment.");
    expect(notTakingSaid(HOST_WORDS, "Maya", { takesRequests: false }, 30, "en")).toBe("Maya is not taking calls yet.");
    expect(notTakingSaid(HOST_WORDS, "Maya", { takesRequests: true }, 30, "en")).toBeNull();
  });

  it("a length with its price reads in English as it always did", () => {
    expect(lengthChoiceSaid(HOST_WORDS, "30 minutes", "$40.00", "en")).toBe("30 minutes, $40.00");
  });

  it("another language puts her name, and the price, where they belong", () => {
    expect(askTitleSaid(GERMAN, false, false, "Maya", "de")).toBe("Mit Maya ein Einzelgespräch buchen");
    expect(askTitleSaid(GERMAN, false, true, "Maya", "de")).toBe("Oder später um ein Gespräch bitten");
    expect(notTakingSaid(GERMAN, "Maya", null, 30, "de")).toBe("Im Moment nimmt Maya keine Gespräche an.");
    expect(notTakingSaid(GERMAN, "Maya", { takesRequests: false }, 30, "de")).toBe("Noch nimmt Maya keine Gespräche an.");
    expect(lengthChoiceSaid(GERMAN, "30 Minuten", "$40.00", "de")).toBe("$40.00 für 30 Minuten");
    expect(say(GERMAN.block, { name: "Maya" }, "de")).toBe("Maya blockieren");
  });

  it("the sentences with a blank read in English as the page wrote them before", () => {
    expect(say(HOST_WORDS.followHint, { name: "Maya" }, "en")).toBe("See on my home page when Maya is available now");
    expect(say(HOST_WORDS.unfollowHint, { name: "Maya" }, "en")).toBe("Stop following Maya");
    expect(say(HOST_WORDS.keptTitle, { host: "Maya" }, "en")).toBe("Maya has kept a time for you");
    expect(say(HOST_WORDS.keptWords, { host: "Maya" }, "en")).toBe("Nobody else can ask for it. When you book it, the call is fixed at once: Maya has already said yes.");
    expect(say(HOST_WORDS.verifiedOnly, { name: "Maya" }, "en")).toBe("Maya only takes calls from people who have confirmed their ID.");
    expect(say(HOST_WORDS.block, { name: "Maya" }, "en")).toBe("Block Maya");
    expect(say(HOST_WORDS.callNowLength, { choice: "30 minutes, $40.00" }, "en")).toBe("Call now: 30 minutes, $40.00");
  });

  it("until when a proposed time is kept: the words, the moment for the device to write, and the full stop", () => {
    const until = "2026-12-28T18:00:00.000Z";
    expect(sentenceParts(HOST_WORDS.keptUntil, {}, { until }, "en")).toEqual(["Kept for me until ", { time: until }, "."]);
    // In another language the moment stands where that language puts it.
    expect(sentenceParts(GERMAN.keptUntil, {}, { until }, "de")).toEqual(["Bis ", { time: until }, " für mich freigehalten."]);
  });

  it("the plain words are the ones the page and the apps showed before", () => {
    expect(HOST_WORDS).toMatchObject({
      notFound: "Not found",
      notHere: "There is no page here, or it is not open at the moment.",
      pausedHere: "Your account is paused. You can look at this page, but you cannot follow a host or ask for a call.",
      follow: "Follow",
      following: "Following",
      unfollow: "Unfollow",
      share: "Share this page",
      keptBook: "Book this time",
      availableNow: "Available now",
      nowLength: "Length",
      noTimes: "There are no open times for this length right now. Please look again later.",
      confirmLink: "Confirm mine",
      callLength: "Call length",
      notify: "Notify me when a time opens",
      report: "Report this page",
    });
  });

  it('the phone apps\' button to the ID check is the request box\'s word: "Confirm who I am" stands once', () => {
    expect(BOOKING_WORDS.confirmId.button).toBe("Confirm who I am");
    expect(HOST_WORDS).not.toHaveProperty("confirmButton");
  });

  it("never says that a call is free", () => {
    for (const sentence of Object.values(HOST_WORDS)) expect(sentence.toLowerCase()).not.toContain("free");
  });
});
