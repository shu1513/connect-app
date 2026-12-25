import { BAR, barHeight, barParts, endSide, GRAPH, graphBoxes, graphPoints, homeNumbersKind, isInsights, sentenceOf, sentenceWords } from "./insights-rules";

const days = (numbers: number[]) => numbers.map((followers, at) => ({ label: `Dec ${at + 1}`, followers }));
const insights = {
  title: "Insights",
  followers: { title: "Followers · last 30 days", days: days([5, 5, 6]), line: "6 followers", said: "Followers, last 30 days: from 5 on Dec 1 to 6 on Dec 3.", none: null },
  share: { label: "Share my link", url: "https://connect.example/h/ada" },
  visits: null,
  requests: { title: "Requests · last 30 days", days: [{ label: "Dec 1", requests: 0, posts: 1 }, { label: "Dec 2", requests: 2, posts: 0 }], total: "2 requests", dot: "Post", said: "Last 30 days: 2 requests." },
  posts: [{ words: "My new video", day: "Dec 1", line: "320 views · 32 opened your page (10%) · 3 requests" }, { words: "Hello", day: "Dec 2", line: null }],
  noPosts: null,
};

describe("the answer \"Insights\"", () => {
  it("is taken as the server sends it: with a graph, and for a host nobody follows", () => {
    expect(isInsights(insights)).toBe(true);
    expect(isInsights({ ...insights, followers: { title: "Followers · last 30 days", days: null, line: null, said: null, none: "Nobody follows you yet." }, share: null, visits: ["Last 7 days: 42 visits to your page"], posts: [], noPosts: "No posts yet." })).toBe(true);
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
      { ...insights, share: { label: "Share my link", url: "javascript:alert(1)" } },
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

describe("part 5: the one graph, the two orders and her home screen's part", () => {
  const day = (label: string, followers: number | null, requests = 0, fromPosts = 0) => ({ label, followers, requests, fromPosts, crowded: false, prices: 0 });
  const graph = {
    title: "Last 30 days",
    days: [day("Dec 1", 5), day("Dec 2", 6, 3, 2), { ...day("Dec 3", 6, 1), prices: 1 }],
    prices: [{ line: "Dec 3 · $50.00 → $60.00 for 30 minutes", said: "Dec 3: your price changed from $50.00 to $60.00 for 30 minutes" }],
    followers: "6 followers",
    requests: "4 requests",
    fromPosts: "2 from posts",
    fromNow: null,
    said: "Followers, last 30 days: from 5 on Dec 1 to 6 on Dec 3. Requests, last 30 days: 4, 2 from posts.",
  };
  const post = { words: "My new video", day: "Dec 1", requests: "3 requests · 2 from new people", views: "320 views · 32 opened your page (10%)" };
  const orders = { most: { label: "Most requests", posts: [post] }, newest: { label: "Newest", posts: [post, { words: "Hello", day: "Dec 2", requests: null, views: null }] } };
  const home = { link: "Insights", posts: [post] };
  const whole = { ...insights, graph, orders, home };

  it("is taken whole, with a graph or with nothing to draw; and an answer from before part 5 is still taken", () => {
    expect(isInsights(whole)).toBe(true);
    expect(isInsights({ ...whole, graph: null, orders: { most: null, newest: orders.newest }, home: { link: null, posts: [] } })).toBe(true);
    // Requests and nobody following: bars without a line, and no sentence about followers.
    expect(isInsights({ ...whole, graph: { ...graph, days: [day("Dec 1", null), day("Dec 2", null, 2)], followers: null } })).toBe(true);
    expect(isInsights(insights)).toBe(true);
  });

  it("takes the line over the graph (part 6): both parts, one, none, or left out by an earlier server", () => {
    const talked = { amount: "9 hours 30 minutes", word: "talked" };
    const earned = { amount: "$412.50", word: "earned" };
    for (const totals of [[talked, earned], [earned], []]) expect(isInsights({ ...whole, graph: { ...graph, totals } })).toBe(true);
    expect(isInsights({ ...whole, graph })).toBe(true);
    for (const totals of [null, "9 hours", [null], [{ amount: "", word: "talked" }], [{ amount: "$412.50" }], [{ amount: 41250, word: "earned" }]]) expect(isInsights({ ...whole, graph: { ...graph, totals } })).toBe(false);
  });
  it("a part of that line as one sentence (plans/171, piece 3u): drawn in the order its language puts it; without one, the amount and its word as before", () => {
    // A server of today sends the sentence with each part; the answer is taken with it and without it.
    expect(isInsights({ ...whole, graph: { ...graph, totals: [{ amount: "$412.50", word: "earned", said: ["Verdient: ", { bold: "$412.50" }] }] } })).toBe(true);
    expect(sentenceOf([{ bold: "9 hours 30 minutes" }, " talked"])).toEqual([{ bold: "9 hours 30 minutes" }, " talked"]);
    // A made-up German puts the word first: the app draws it as it came.
    expect(sentenceOf(["Verdient: ", { bold: "$412.50" }])).toEqual(["Verdient: ", { bold: "$412.50" }]);
    expect(sentenceWords(["Verdient: ", { bold: "$412.50" }])).toBe("Verdient: $412.50");
    expect(sentenceWords([{ bold: "9 hours 30 minutes" }, " talked"])).toBe("9 hours 30 minutes talked");
    // None sent (a server from before), or something the screen cannot draw: the screen falls back to the amount and its word.
    for (const none of [undefined, null, [], "9 hours", [{ time: "2026-12-01T10:00:00.000Z" }], [5]]) expect(sentenceOf(none)).toBeNull();
  });
  it("takes the \"i\" at the end of that line: its name and its lines, null, or left out", () => {
    const about = { label: "About these numbers", lines: ["Talked: 30 minutes in your calls."] };
    for (const one of [about, null]) expect(isInsights({ ...whole, graph: { ...graph, about: one } })).toBe(true);
    for (const one of ["About", { label: "About these numbers" }, { label: "", lines: ["x"] }, { label: "About these numbers", lines: [] }, { label: "About these numbers", lines: [""] }]) expect(isInsights({ ...whole, graph: { ...graph, about: one } })).toBe(false);
  });
  it("takes the line alone, with nothing to draw (a host who earned, or has members, with neither a follower nor a request)", () => {
    const empty = { ...graph, followers: null, requests: null, fromPosts: null, fromNow: null, prices: [], days: graph.days.map((day) => ({ ...day, followers: null, requests: 0, fromPosts: 0, crowded: false, prices: 0 })) };
    expect(isInsights({ ...whole, graph: { ...empty, totals: [{ amount: "12", word: "members" }, { amount: "$480.00", word: "a month" }] } })).toBe(true);
    expect(isInsights({ ...whole, graph: { ...empty, totals: [] } })).toBe(false);
    expect(isInsights({ ...whole, graph: empty })).toBe(false);
  });

  it("takes \"People I talked with\" (part 7): the list, null with nobody, or left out by an earlier server", () => {
    const row = { key: "k1", name: "Ana Ruiz", photoId: "p1", member: "Member", earned: "$283.50", talked: "2 hours", calls: "6 calls" };
    const other = { key: null, name: "Ben Carter", member: null, earned: null, talked: "3 hours 40 minutes", calls: "4 calls" };
    const customers = { title: "People I talked with", orders: { earned: "Most earned", time: "Most time talked" }, words: { earned: "earned", talked: "talked" }, rows: [row, other], byTime: [1, 0], shown: 5, showAll: null };
    for (const one of [customers, { ...customers, showAll: "Show all 2", shown: 1 }, { ...customers, rows: [{ ...row, talked: null, calls: null }], byTime: [0] }, null]) expect(isInsights({ ...whole, customers: one })).toBe(true);
    expect(isInsights({ ...insights, customers })).toBe(true);
    const wrong: unknown[] = [
      "Ana",
      { ...customers, rows: [] , byTime: [] },
      { ...customers, title: "" },
      { ...customers, orders: { earned: "Most earned" } },
      { ...customers, words: { earned: "earned" } },
      // A row with nothing to say, without a name, or with a number in place of words.
      { ...customers, rows: [{ ...row, earned: null, talked: null }, other] },
      { ...customers, rows: [{ ...row, name: "" }, other] },
      { ...customers, rows: [{ ...row, earned: 28350 }, other] },
      { ...customers, rows: [{ ...row, key: "" }, other] },
      // A picture is a name of one, null, or left out by an earlier server: never a number or an empty word.
      { ...customers, rows: [{ ...row, photoId: 7 }, other] },
      { ...customers, rows: [{ ...row, photoId: "" }, other] },
      // The other order names every row once.
      { ...customers, byTime: [0] },
      { ...customers, byTime: [0, 0] },
      { ...customers, byTime: [0, 2] },
      { ...customers, shown: 0 },
      { ...customers, showAll: "" },
    ];
    for (const one of wrong) expect([JSON.stringify(one), isInsights({ ...whole, customers: one })]).toEqual([JSON.stringify(one), false]);
  });

  it("is not taken half, or with numbers the drawing cannot show", () => {
    const wrong: unknown[] = [
      { ...insights, graph },
      { ...insights, orders, home },
      { ...whole, home: undefined },
      { ...whole, graph: { ...graph, days: [] } },
      { ...whole, graph: { ...graph, days: [day("Dec 1", 5), day("Dec 2", null, 3)] } },
      { ...whole, graph: { ...graph, days: [day("Dec 1", 5, 1, 2)] } },
      { ...whole, graph: { ...graph, days: [day("Dec 1", null), day("Dec 2", null)], followers: null } },
      { ...whole, graph: { ...graph, days: [{ label: "Dec 1", followers: 5, requests: 1, fromPosts: 0 }] } },
      { ...whole, graph: { ...graph, followers: null } },
      { ...whole, graph: { ...graph, days: [day("Dec 1", null, 2)] } },
      { ...whole, graph: { ...graph, requests: "" } },
      { ...whole, graph: { ...graph, prices: [{ line: "Dec 3 · $50.00 → $60.00 for 30 minutes" }] } },
      { ...whole, orders: { most: null } },
      { ...whole, orders: { ...orders, most: { label: "", posts: [] } } },
      { ...whole, orders: { ...orders, newest: { label: "Newest", posts: [{ words: "Hello", day: "Dec 2", line: null }] } } },
      { ...whole, home: { link: "", posts: [] } },
      { ...whole, home: { link: "Insights", posts: [{ words: "Hello" }] } },
    ];
    expect(wrong.filter((one) => isInsights(one)).map((one) => JSON.stringify(one))).toEqual([]);
  });

  it("a bar in two colours: the part from posts from the bottom, each colour with a request at least one point", () => {
    expect(barParts(0, 0, 10)).toEqual({ whole: 0, warm: 0 });
    expect(barParts(10, 0, 10)).toEqual({ whole: BAR, warm: 0 });
    expect(barParts(10, 10, 10)).toEqual({ whole: BAR, warm: BAR });
    expect(barParts(10, 5, 10)).toEqual({ whole: BAR, warm: BAR / 2 });
    // A low bar: one of its four points for the one request from a post, never all of them.
    expect(barParts(1, 0, 100)).toEqual({ whole: 4, warm: 0 });
    expect(barParts(100, 1, 100)).toEqual({ whole: BAR, warm: 1 });
    expect(barParts(100, 99, 100)).toEqual({ whole: BAR, warm: BAR - 1 });
  });

  it("her home screen: only her button while no answer is there, the new part for a new server, the old links for an old one or after a failed reading", () => {
    expect(homeNumbersKind(null, false)).toBe("waiting");
    expect(homeNumbersKind(whole as never, false)).toBe("new");
    expect(homeNumbersKind({ ...whole, graph: null } as never, true)).toBe("new");
    expect(homeNumbersKind(insights as never, false)).toBe("old");
    expect(homeNumbersKind(null, true)).toBe("old");
  });
});
