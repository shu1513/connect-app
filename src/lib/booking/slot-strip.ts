/**
 * The small strip of a host's day beside a request (src/components/slot-strip.tsx): how much of her day it shows,
 * an hour before the time asked for and two hours from it (more for a longer call), on so many pixels.
 *
 * In a file of its own, with nothing of the browser in it: the list of requests is drawn on the server and reads
 * these numbers too, to know which of her calls to look up.
 */
export const SLOT_STRIP = { beforeMinutes: 60, afterMinutes: 120, height: 150 } as const;
