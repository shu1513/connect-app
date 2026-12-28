/**
 * The real screens shown on "Become a host" (plans/108-become-a-host-page.md, "The pictures"): each one a part of a
 * real page of Connect at a phone's width, with the made-up people of the page's story. The files are in
 * public/creators and are made by one command, `npx tsx scripts/become-a-host-pictures.ts`, which also prints
 * the sizes written here. When a pictured screen or a money rule changes, run it again in the same change.
 *
 * `alt` is what a person hears who has the screen read aloud, so it says what the picture shows, with its amounts.
 *
 * The days are not the pictures' own (the founder, 25 December 2026): the page writes over them
 * (src/app/creators/picture-dates.tsx). On her calendar, the month and the three days: the reader's today and
 * the two days after it, so `alt` names no day of the week. On Sam's request, its two times: the day after tomorrow
 * at 10:00 AM and "Answer by" tomorrow, in the reader's own time zone, whatever time the saved picture holds. After
 * a new picture of either, look at the page: the words must still stand exactly over the picture's.
 *
 * Sam's request shows the best rating there is, "★ 5.0 from 8 ratings" (the founder, 28 December 2026, in place of
 * "Rating: New"): the command gives him eight made-up hosts' five stars.
 *
 * Her earnings end under the button "Collect earnings" (the founder, 26 December 2026): the paragraph that stood
 * under it was cut out of the saved picture by hand, with the box's lower edge moved up. The command above was not
 * changed for it, so after a new picture of her earnings, cut whatever stands under the button out again.
 */
export type BecomeShot = { file: string; width: number; height: number; alt: string };

export const BECOME_SHOTS = {
  week: { file: "week.png", width: 750, height: 1078, alt: "Maya's calendar from 9 AM to 5 PM on three days, beginning today. The first day is open for calls from 2:00 PM to 4:00 PM, in green. The second is not open. The third is open from 10:00 AM to 1:00 PM." },
  request: { file: "request.png", width: 750, height: 519, alt: "A request from Sam, rated 5.0 from 8 ratings, for a call the day after tomorrow at 10:00 AM: 60 minutes, $100.00, to answer by tomorrow, with the buttons Accept, Decline and Propose another time." },
  earnings: { file: "earnings.png", width: 750, height: 469, alt: "Maya's earnings after the call: ready to collect, $94.80 from 1 call. Less the 25-cent collection charge, $94.55 will be sent to her payout account. Under it the button Collect earnings." },
} as const satisfies Record<string, BecomeShot>;

/**
 * The picture of a call (the founder's, 12 December 2026): not a screen of Connect and not made by the script above,
 * so the script never writes or removes it. A copy 750 pixels wide of the picture the founder supplied.
 */
export const BECOME_CALL_PICTURE = { file: "call.webp", width: 750, height: 750 } as const;
