import { forgetHostPage, rememberHostPage, takeHostPage, wantedHostPage } from "./after-sign-in";

const NOW = Date.parse("2026-12-18T12:00:00Z");
const LATER = "2026-12-24T23:00:00.000Z";

describe("where a visitor wanted to go on", () => {
  it("is a host's page, given once", () => {
    rememberHostPage("maya", "Maya Lopez", null, 1_000);
    expect(takeHostPage(2_000)).toEqual({ handle: "maya", chosen: null });
    expect(takeHostPage(3_000)).toBeNull();
  });
  it("is forgotten after half an hour", () => {
    rememberHostPage("maya", "Maya Lopez", null, 0);
    expect(takeHostPage(31 * 60_000)).toBeNull();
  });
  it("is never anything but a plain handle", () => {
    rememberHostPage("../bookings/1", "X", null, 0);
    expect(takeHostPage(1)).toBeNull();
    rememberHostPage("maya?x=1", "X", null, 0);
    expect(takeHostPage(1)).toBeNull();
  });
  it("comes with the time that was chosen there", () => {
    rememberHostPage("maya", "Maya Lopez", { start: LATER, minutes: 30 }, NOW);
    expect(takeHostPage(NOW + 60_000)).toEqual({ handle: "maya", chosen: { start: LATER, minutes: 30 } });
  });
  it("says whose call it is on the screens in between, without being used up", () => {
    rememberHostPage("maya", "Maya Lopez", { start: LATER, minutes: 30 }, NOW);
    expect(wantedHostPage(NOW + 1)).toEqual({ name: "Maya Lopez", chosen: { start: LATER, minutes: 30 } });
    expect(wantedHostPage(NOW + 2)).not.toBeNull();
    expect(wantedHostPage(NOW + 31 * 60_000)).toBeNull();
    expect(takeHostPage(NOW + 3)).not.toBeNull();
    expect(wantedHostPage(NOW + 4)).toBeNull();
  });
  it("is forgotten when signing in starts somewhere else", () => {
    rememberHostPage("maya", "Maya Lopez", { start: LATER, minutes: 30 }, NOW);
    forgetHostPage();
    expect(wantedHostPage(NOW + 1)).toBeNull();
    expect(takeHostPage(NOW + 1)).toBeNull();
  });
  it("comes without a time that has no length, is no moment, or has passed meanwhile", () => {
    rememberHostPage("maya", "Maya Lopez", { start: LATER, minutes: null }, NOW);
    expect(takeHostPage(NOW + 1)).toEqual({ handle: "maya", chosen: null });
    rememberHostPage("maya", "Maya Lopez", { start: "soon", minutes: 30 }, NOW);
    expect(takeHostPage(NOW + 1)).toEqual({ handle: "maya", chosen: null });
    const soon = new Date(NOW + 10 * 60_000).toISOString();
    rememberHostPage("maya", "Maya Lopez", { start: soon, minutes: 30 }, NOW);
    expect(takeHostPage(NOW + 20 * 60_000)).toEqual({ handle: "maya", chosen: null });
  });
});
