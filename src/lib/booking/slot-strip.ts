/**
 * The small week beside a request (src/components/slot-strip.tsx): how many days either side of the time asked
 * for the server looks up, the hours it shows at least, its height in pixels, and how many people who asked for
 * one time are drawn side by side at most.
 *
 * Eight days either side: whatever the viewer's time zone and first day of the week, the week that holds the time
 * lies within them. Seven would be an hour short in the week the clocks go back, which lasts 169 hours.
 *
 * `most` is how many of her calls the server reads for the small weeks of one list. With more than that (never,
 * in practice) no small week is drawn: a week with a call left out would say a time is free when it is not.
 *
 * In a file of its own, with nothing of the browser in it: the list of requests is drawn on the server and reads
 * these numbers too, to know which of her calls to look up.
 */
export const SLOT_STRIP = { daysAround: 8, fromHour: 9, toHour: 21, height: 120, slivers: 4, most: 1000 } as const;
