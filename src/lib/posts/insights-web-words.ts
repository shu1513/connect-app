/**
 * What "Insights" says about tips (plans/171-the-app-in-your-language/04-everything-else.md, piece 4d): the area
 * "insights-web". Only the website's page reads the area, in the reader's language, and it is never bundled into
 * the apps. A phone store does not allow an app to name a tip, so the apps' door (src/lib/app-door/insights.ts)
 * says this line only while the founder's switch for tips in the apps is on, which is the founder's way to say a
 * tip may be named there; it then says it in English, as it did before this piece. With that switch off the door
 * names no tip.
 *
 * Sentences only. Imports nothing.
 */
export const INSIGHTS_WEB_WORDS = {
  /** What the "i" at the end of the line over the graph opens, about what she earned, while tips are switched on. `{amount}`: the money. `{days}`: the graph's days. */
  aboutEarnedTips: "Earned: {amount} received in these {days, plural, one {# day} other {# days}}, tips included, after fees.",
} as const;
export type InsightsWebWords = typeof INSIGHTS_WEB_WORDS;
