import { describe, expect, it } from "vitest";
import { beyondKept, POSTS, stateFor } from "./rules";
import { readListAnswer } from "./youtube";

// A made-up channel and made-up videos, in the shape of YouTube's public list of a channel's newest videos.
const CHANNEL = "UCaaaaaaaaaaaaaaaaaaaaaa";
const OTHER = "UCbbbbbbbbbbbbbbbbbbbbbb";
const entry = (id: string, title: string, owner = CHANNEL, at = "2026-12-08T17:00:28+00:00") =>
  `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><yt:channelId>${owner}</yt:channelId><title>${title}</title><published>${at}</published><media:group><media:title>${title}</media:title></media:group></entry>`;
const feed = (...entries: string[]) => `<?xml version="1.0" encoding="UTF-8"?><feed xmlns:yt="x" xmlns:media="y"><yt:channelId>${CHANNEL.slice(2)}</yt:channelId><title>The channel</title>${entries.join("")}</feed>`;

describe("YouTube's list of a channel's newest videos", () => {
  it("gives each video's number, title and day", () => {
    const read = readListAnswer(200, feed(entry("aaaaaaaaaa1", "First &amp; best"), entry("aaaaaaaaaa2", "Second", CHANNEL, "2026-12-07T10:00:00+00:00")), CHANNEL);
    expect(read).toEqual({
      kind: "listed",
      videos: [
        { itemKey: "aaaaaaaaaa1", title: "First & best", publishedAt: new Date("2026-12-08T17:00:28Z") },
        { itemKey: "aaaaaaaaaa2", title: "Second", publishedAt: new Date("2026-12-07T10:00:00Z") },
      ],
    });
  });
  it("reads letters written by their number, and reads nothing twice", () => {
    const read = readListAnswer(200, feed(entry("aaaaaaaaaa1", "It&#39;s &#x41; &amp;lt;b&amp;gt; &#38;amp; &#0;&#xD800;&#99999999;")), CHANNEL);
    expect(read.kind === "listed" && read.videos[0].title).toBe("It's A &lt;b&gt; &amp; &#99999999;");
  });
  it("reads a title whose tag carries a note of its own, and one wrapped as plain text", () => {
    const noted = readListAnswer(200, feed(entry("aaaaaaaaaa1", "x").replace("<title>x</title>", '<title type="text">Anna &amp; Ben</title>')), CHANNEL);
    const wrapped = readListAnswer(200, feed(entry("aaaaaaaaaa1", "x").replace("<title>x</title>", "<title><![CDATA[Anna & <Ben>]]></title>")), CHANNEL);
    expect(noted.kind === "listed" && noted.videos[0].title).toBe("Anna & Ben");
    expect(wrapped.kind === "listed" && wrapped.videos[0].title).toBe("Anna & <Ben>");
  });
  it("leaves out another channel's video, a number of the wrong shape, and a video named twice", () => {
    const read = readListAnswer(200, feed(entry("aaaaaaaaaa1", "Mine"), entry("bbbbbbbbbb1", "Not mine", OTHER), entry("too short", "Odd"), entry("aaaaaaaaaa1", "Mine again")), CHANNEL);
    expect(read.kind === "listed" && read.videos.map((video) => video.itemKey)).toEqual(["aaaaaaaaaa1"]);
  });
  it("is not used at all when one of her own videos has a title or a day that cannot be read: a list without that video would say it is gone", () => {
    expect(readListAnswer(200, feed(entry("aaaaaaaaaa1", "Mine"), entry("aaaaaaaaaa3", "No day", CHANNEL, "never")), CHANNEL).kind).toBe("unavailable");
    expect(readListAnswer(200, feed(entry("aaaaaaaaaa1", "Mine"), entry("aaaaaaaaaa4", "x").replace("<title>x</title>", "")), CHANNEL).kind).toBe("unavailable");
    expect(readListAnswer(200, feed(entry("aaaaaaaaaa4", "x").replace("<title>x</title>", "<title><b>bold</b></title>")), CHANNEL).kind).toBe("unavailable");
  });
  it("is not used when it names another channel, or is no list at all", () => {
    expect(readListAnswer(200, feed(entry("aaaaaaaaaa1", "Mine")), OTHER).kind).toBe("unavailable");
    expect(readListAnswer(200, "<html>Sorry</html>", CHANNEL).kind).toBe("unavailable");
    expect(readListAnswer(200, feed(), "not a channel").kind).toBe("unavailable");
  });
  it("tells apart: no such channel, asked too often, anything else", () => {
    expect(readListAnswer(404, "", CHANNEL).kind).toBe("no_account");
    expect(readListAnswer(429, "", CHANNEL).kind).toBe("too_often");
    expect(readListAnswer(500, "", CHANNEL).kind).toBe("unavailable");
  });
  it("an empty list is a list", () => {
    expect(readListAnswer(200, feed(), CHANNEL)).toEqual({ kind: "listed", videos: [] });
  });
});

describe("where a listed video stands", () => {
  it("is shown, unless its title holds a refused word", () => {
    expect(stateFor("A walk in the park", () => false)).toBe("shown");
    expect(stateFor("A walk in the park", () => true)).toBe("held");
  });
});

describe("the posts that leave when a source holds more than it may keep", () => {
  const at = (hoursAgo: number) => new Date(Date.UTC(2026, 11, 8, 12) - hoursAgo * 3_600_000);
  it("are the oldest", () => {
    const posts = Array.from({ length: POSTS.keptPerSource + 2 }, (_, n) => ({ id: `p${String(n).padStart(2, "0")}`, publishedAt: at(n) }));
    expect(beyondKept(posts).sort()).toEqual(["p15", "p16"]);
  });
  it("are first the ones whose video has left her list, however new", () => {
    // Fifteen posts. She made the second newest private (it waits out its hours) and published a new one: sixteen.
    const posts = Array.from({ length: POSTS.keptPerSource + 1 }, (_, n) => ({ id: `p${String(n).padStart(2, "0")}`, publishedAt: at(n) }));
    expect(beyondKept(posts, (post) => post.id !== "p01")).toEqual(["p01"]);
  });
});

