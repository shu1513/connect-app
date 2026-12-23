import { describe, expect, it } from "vitest";
import { CUSTOMER_VIDEOS_WORDS, videoAddress } from "./customer-videos";

describe("a customer's newest videos: the words (plan 166)", () => {
  it("names the slide and the row", () => {
    expect(CUSTOMER_VIDEOS_WORDS.slide).toBe("Show my newest videos to hosts I book");
    expect(CUSTOMER_VIDEOS_WORDS.title("Sam")).toBe("Sam's newest videos");
  });

  it("builds a video's address from its number, and from nothing else", () => {
    expect(videoAddress("dQw4w9WgXcQ")).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    for (const not of ["", "short", "dQw4w9WgXcQ&x=1", "https://x.test/a", "../../../abc"]) expect(videoAddress(not)).toBeNull();
  });
});
