/**
 * One rounded bar that holds two words with a thin line between them: a choice of two (the founder, 23 December
 * 2026: "one button with two words with a divider | and each time you select one the other one is grey"). The
 * chosen word stands strong on the page's own colour; the other is grey on grey. On "Insights": "Most earned |
 * Most time talked" and "Most requests | Newest".
 *
 * Kept small on purpose (the founder, on the first try at 44 high: "a bit too big"): 32 high, smaller words.
 *
 * Only the looks, as class names: who presses what is each page's own (a button there, a link here), so a server
 * page can use it too.
 */
export const TWO_WORD_BAR = {
  bar: "inline-flex rounded-full border border-[#a8a29e] text-[13px]",
  /**
   * One of the two words. The page keeps every button 44 high for a finger; this one is drawn 32 high (`min-h-8!`)
   * and its empty `before:` reaches 6 over and 6 under it, so a finger still has its 44.
   */
  half: (chosen: boolean, second: boolean): string =>
    `relative inline-flex min-h-8! items-center px-3 before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] ${second ? "rounded-e-full border-s border-[#a8a29e]" : "rounded-s-full"} ${chosen ? "font-semibold text-[#1c1917]" : "bg-[#e7e5e4] text-[#57534e]"}`,
  /**
   * One word of a bar that holds more than two (the three ways a host's page can stand, plans/188-unlisted-page.md):
   * the same looks, with the line before every word but the first and the bar's round ends on the first and the last.
   */
  part: (chosen: boolean, at: number, count: number): string =>
    `relative inline-flex min-h-8! items-center px-3 before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] ${at === 0 ? "rounded-s-full" : "border-s border-[#a8a29e]"} ${at === count - 1 ? "rounded-e-full" : ""} ${chosen ? "font-semibold text-[#1c1917]" : "bg-[#e7e5e4] text-[#57534e]"}`,
} as const;
