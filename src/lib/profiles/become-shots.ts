/**
 * The real screens shown on "Become a host" (plans/108-become-a-host-page.md, "The pictures"): each one a part of a
 * real page of Connect at a phone's width, with the made-up people of the page's story. The files are in
 * public/become-a-host and are made by one command, `npx tsx scripts/become-a-host-pictures.ts`, which also prints
 * the sizes written here. When a pictured screen or a money rule changes, run it again in the same change.
 *
 * `alt` is what a person hears who has the screen read aloud, so it says what the picture shows, with its amounts.
 */
export type BecomeShot = { file: string; width: number; height: number; alt: string };

export const BECOME_SHOTS = {
  week: { file: "week.png", width: 750, height: 1334, alt: "Maya's calendar: three days, each open for calls from 2:00 PM to 6:00 PM." },
  request: { file: "request.png", width: 750, height: 519, alt: "A request from Sam for a call at 3:00 PM: 60 minutes, $100.00, with the buttons Accept, Decline and Propose another time." },
  earnings: { file: "earnings.png", width: 750, height: 652, alt: "Maya's earnings after the call: ready to collect, $94.80 from 1 call. Less the 25-cent collection charge, $94.55 will be sent to her payout account. Under it the button Collect earnings." },
} as const satisfies Record<string, BecomeShot>;
