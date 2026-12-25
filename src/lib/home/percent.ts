/**
 * A percentage as a reader's language writes its number (plans/171-the-app-in-your-language/03-a-hosts-way.md,
 * pieces 3b and 3h): "4.9" in English, "4,9" in German. The sign "%" is the sentence's own, so that a language can
 * put it where it belongs ("4,9 %").
 *
 * The one writer of percentages: "Become a host" and the fee wording a host reads use it. In this folder,
 * importing nothing, because the phone app can read it too.
 */

/** "4.9", "2": hundredths of a percent as a percentage, without a needless ".0", as the reader's language writes a number ("4,9"). */
export function percentIn(bps: number, language: string): string {
  try {
    return new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(bps / 100);
  } catch {
    return String(bps / 100);
  }
}
