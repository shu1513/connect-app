import { isCustomerVideos, rowAddress, slideAddress, slideBody } from "./customer-videos-rules";

const video = { key: "dQw4w9WgXcQ", title: "My week in Lisbon", at: "2026-12-20T10:00:00.000Z", picture: "/9j/4AAQ" };

describe("a customer's newest videos, as the app reads them", () => {
  it("takes an empty row, and a row under its heading", () => {
    expect(isCustomerVideos({ title: "", videos: [] })).toBe(true);
    expect(isCustomerVideos({ title: "Sam's newest videos", videos: [video, { ...video, picture: null }] })).toBe(true);
  });

  it("takes nothing that is not whole", () => {
    expect(isCustomerVideos(null)).toBe(false);
    expect(isCustomerVideos({ videos: [] })).toBe(false);
    expect(isCustomerVideos({ title: "", videos: [video] })).toBe(false);
    expect(isCustomerVideos({ title: "Sam's newest videos", videos: [{ ...video, key: "" }] })).toBe(false);
    expect(isCustomerVideos({ title: "Sam's newest videos", videos: [{ ...video, at: "soon" }] })).toBe(false);
    expect(isCustomerVideos({ title: "Sam's newest videos", videos: [{ ...video, picture: 7 }] })).toBe(false);
    expect(isCustomerVideos({ title: "Sam's newest videos", videos: "none" })).toBe(false);
  });

  it("asks by a call's number or a person's mark, and sends the slide with the channel it was shown for", () => {
    expect(rowAddress({ call: "c1" })).toBe("/api/app/customer-videos?call=c1");
    expect(rowAddress({ contact: "a b" })).toBe("/api/app/customer-videos?contact=a%20b");
    expect(slideAddress("id/1")).toBe("/api/app/account/accounts/id%2F1/host-videos");
    expect(slideBody({ channel: "UC123" }, true)).toEqual({ on: true, channel: "UC123" });
  });
});
