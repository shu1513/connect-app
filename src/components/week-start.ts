import { weekStartFrom } from "@/lib/home/calendar";

/** The first day of the week in the browser's language (0 Sunday, 1 Monday, …); Sunday when the browser cannot say. */
export function weekStart(): number {
  try {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & { getWeekInfo?: () => { firstDay?: number }; weekInfo?: { firstDay?: number } };
    return weekStartFrom(locale.getWeekInfo?.().firstDay ?? locale.weekInfo?.firstDay);
  } catch {
    return 0;
  }
}
