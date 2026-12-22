import { BAR, barHeight, endSide, GRAPH, graphBoxes, graphPoints, isInsights } from "./insights-rules";

const days = (numbers: number[]) => numbers.map((followers, at) => ({ label: `Dec ${at + 1}`, followers }));
const insights = {
  title: "Insights",
  followers: { title: "Followers · last 28 days", days: days([5, 5, 6]), line: "6 followers · 1 more than 28 days ago", said: "Followers, last 28 days: from 5 on Dec 1 to 6 on Dec 3.", none: null },
  share: { label: "Share your link", url: "https://connect.example/h/ada" },
  visits: null,
  requests: { title: "Requests · last 28 days", days: [{ label: "Dec 1", requests: 0, posts: 1 }, { label: "Dec 2", requests: 2, posts: 0 }], total: "2 requests", dot: "Post", said: "Last 28 days: 2 requests." },
  posts: [{ words: "My new video", day: "Dec 1", line: "320 views · 32 opened your page (10%) · 3 requests" }, { words: "Hello", day: "Dec 2", line: null }],
  noPosts: null,
};

describe("the answer \"Insights\"", () => {
  it("is taken as the server sends it: with a graph, and for a host nobody follows", () => {
    expect(isInsights(insights)).toBe(true);
    expect(isInsights({ ...insights, followers: { title: "Followers · last 28 days", days: null, line: null, said: null, none: "Nobody follows you yet." }, share: null, visits: ["Last 7 days: 42 visits to your page"], posts: [], noPosts: "No posts yet." })).toBe(true);
  });

  it("is not taken half: a graph without its line, both a graph and \"nobody\", a list and \"no posts\" at once", () => {
    const wrong: unknown[] = [
      null,
      { ...insights, title: "" },
      { ...insights, followers: { ...insights.followers, line: null } },
      { ...insights, followers: { ...insights.followers, none: "Nobody follows you yet." } },
      { ...insights, followers: { ...insights.followers, days: [] } },
      { ...insights, followers: { ...insights.followers, days: days([5, -1]) } },
      { ...insights, followers: { ...insights.followers, days: days([5, 1.5]) } },
      { ...insights, followers: { title: "Followers", days: null, line: null, said: null, none: null } },
      { ...insights, share: { label: "Share your link", url: "javascript:alert(1)" } },
      { ...insights, share: { label: "", url: "https://connect.example/h/ada" } },
      { ...insights, visits: [42] },
      { ...insights, requests: { ...insights.requests, days: [] } },
      { ...insights, requests: { ...insights.requests, days: [{ label: "Dec 1", requests: "2", posts: 0 }] } },
      { ...insights, posts: [{ words: "Hello", day: "Dec 2" }] },
      { ...insights, noPosts: "No posts yet." },
      { ...insights, posts: [], noPosts: null },
    ];
    expect(wrong.filter((one) => isInsights(one)).map((one) => JSON.stringify(one))).toEqual([]);
  });
});

describe("the followers' line", () => {
  it("puts each day in the middle of its own column, the lowest number at the bottom and the highest at the top", () => {
    const points = graphPoints([10, 12, 11, 14], 280);
    expect(points.map((point) => point.x)).toEqual([35, 105, 175, 245]);
    expect(points[0].y).toBe(GRAPH.height - GRAPH.pad);
    expect(points[3].y).toBe(GRAPH.pad);
    expect(points[1].y).toBeCloseTo(GRAPH.pad + 28);
  });

  it("draws a number that never changed as a level line in the middle", () => {
    expect(graphPoints([50, 50, 50], 300).map((point) => point.y)).toEqual([32, 32, 32]);
  });

  it("makes one box from each day to the next, turned the way the line goes", () => {
    const points = [{ x: 0, y: 10 }, { x: 30, y: 10 }, { x: 60, y: 50 }];
    const [level, down] = graphBoxes(points);
    expect(level).toEqual({ left: -1, top: 9, width: 32, turn: 0 });
    expect(down.width).toBeCloseTo(52);
    expect(down.turn).toBeCloseTo(Math.atan2(40, 30));
    // The box's middle is the middle between the two points.
    expect(down.left + down.width / 2).toBeCloseTo(45);
    expect(down.top + GRAPH.stroke / 2).toBeCloseTo(30);
    expect(graphBoxes([{ x: 5, y: 5 }])).toEqual([]);
  });

  it("writes an end's number over the end, or under it where the line goes up beside it", () => {
    const rising = graphPoints([1, 2, 3, 4, 5, 6], 280);
    expect(endSide(rising, "first")).toBe("under");
    expect(endSide(rising, "last")).toBe("over");
    const falling = graphPoints([6, 5, 4, 3, 2, 1], 280);
    expect(endSide(falling, "first")).toBe("over");
    expect(endSide(falling, "last")).toBe("under");
    expect(endSide(graphPoints([5, 5, 5], 280), "first")).toBe("over");
  });
});

describe("a day's bar of requests", () => {
  it("is tallest on the day with the most, never too low to see, and not there without a request", () => {
    expect(barHeight(4, 4)).toBe(BAR);
    expect(barHeight(2, 4)).toBe(BAR / 2);
    expect(barHeight(1, 100)).toBe(4);
    expect(barHeight(0, 4)).toBe(0);
    expect(barHeight(0, 0)).toBe(0);
  });
});
