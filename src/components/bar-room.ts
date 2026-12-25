/**
 * The room a calendar's two boxes (the row of day names and the window of hours under it) keep at their far side
 * for a scroll bar, so every day's name stands exactly over its day. The same in every calendar: "Available hours",
 * "My calendar", "A time for one person" and "Propose another time".
 *
 * A scroll bar that is always drawn gets its own room from the browser. One that only shows while she scrolls (a
 * Mac with a trackpad) is drawn over the page, about 17 dots wide, and takes a press of the mouse while it shows:
 * without room of its own it lay over the last day's edge, and a press there moved the calendar by a page (on
 * "Available hours" that is where the numbers of the people who wait stand). A finger cannot press a scroll bar,
 * so a phone keeps its width. The room is in fixed dots, as the bar is: one that follows the size of the text
 * would shrink under the bar for someone who set a small font in the browser.
 */
export const BAR_ROOM = "pe-1 [scrollbar-gutter:stable] [@media(pointer:fine)]:pe-[20px]";
