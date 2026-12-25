/**
 * What "Insights" and the lines about visits to her page say about a host's members
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4d): the area "insights-members". Everything
 * else of "Insights" is the area "insights" (src/lib/home/insights-words.ts).
 *
 * An area of its own, which only the server says: the phone apps do not carry it, and are sent these lines only
 * while memberships are on for the apps.
 *
 * `{count}` and `{members}`: how many members; `#` writes the number the reader's way. `{amount}`: a number of
 * members, an amount of money or a length of time, already written.
 *
 * Sentences only. Imports nothing. The functions that pick and fill one are in ./words.ts and
 * src/lib/visits/rules.ts.
 */
export const INSIGHTS_MEMBERS_WORDS = {
  /** On the line over the graph, after what she talked and earned (the founder's wording, 23 December 2026): "12 members". The number stands out. */
  members: "<b>{amount}</b> {count, plural, one {member} other {members}}",
  /** After it: what her members pay for a month, added up: "$300.00 a month". */
  aMonth: "<b>{amount}</b> a month",
  /** What the "i" at the end of that line opens, for a host with members: her calls with members count too. */
  aboutTalked: "Talked: {amount} in your calls, members' calls included.",
  /** The same about what her members pay for a month. */
  aboutAMonth: "A month: your {count, plural, one {member pays} other {# members pay}} {amount} each month, before fees.",
  // The two lines about visits to her page (the area "insights" has them without her members), for a host who
  // offers a membership or has had a new member: the same line, with how many new members at its end.
  /** "Last 7 days: 42 visits to your page · 3 call requests · 1 new member". */
  visitsLast: "Last {days, plural, one {# day} other {# days}}: {visits, plural, one {# visit} other {# visits}} to your page · {requests, plural, one {# call request} other {# call requests}} · {members, plural, one {# new member} other {# new members}}",
  /** "The 7 days before: 35 visits · 2 call requests · 0 new members". */
  visitsBefore: "The {days, plural, one {# day} other {# days}} before: {visits, plural, one {# visit} other {# visits}} · {requests, plural, one {# call request} other {# call requests}} · {members, plural, one {# new member} other {# new members}}",
} as const;
export type InsightsMembersWords = typeof INSIGHTS_MEMBERS_WORDS;
