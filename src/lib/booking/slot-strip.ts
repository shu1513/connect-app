/**
 * The small week beside a request (src/components/slot-strip.tsx): how many days either side of the time asked
 * for the server looks up (whatever the viewer's time zone and first day of the week, the week that holds the time
 * lies within them), the hours it shows at least, and its height in pixels.
 *
 * In a file of its own, with nothing of the browser in it: the list of requests is drawn on the server and reads
 * these numbers too, to know which of her calls to look up.
 */
export const SLOT_STRIP = { daysAround: 7, fromHour: 9, toHour: 21, height: 120 } as const;
