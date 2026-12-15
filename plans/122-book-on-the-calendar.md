# Plan 122: book right on the host's calendar

**Status:** the founder said "Yes, build both" on 14 December 2026 (this plan and plan 121,
saved cards). Part 1 is the website, part 2 the phone apps.

## The founder's words (14 December 2026)

"I am thinking that the call request doesn't need its own screen, for website or the app, how
about it is on the calendar screen of the host, so as the customer picks the host's
availability slot, he can just book right there without going to a different screen."

And, on the tick box of the booking step: "remember we decided not to have that tick box and
just automatically save their card?"

## What Sam sees

Sam opens Maya's page, picks a length, a day and a time. **A box opens right under the times**,
on the same page:

> **Request a call with Maya**
> Nothing is charged now. If Maya accepts the call, $50.00 is held on your card 48 hours before
> the call starts. You will be charged after the call.
> ▸ Full details
> Message to Maya [ a small field ]
> **Your card** [ the card field ]            (his first paid call)
> Your card is saved for your next calls.
> ▸ Card terms
> [ Request to book ]

From his second call on, the card field is replaced by one line, "Visa ending 4242 · Change",
and nothing is typed (plan 121). One press on "Request to book" sends the request. He then
lands on the request's own page ("Sent. Waiting for the host's answer.", "Cancel request").

There is no "Reserve" button, no "Call with Maya" page and no card page in between.

## Decisions

The founder's:

1. Booking happens on the host's calendar screen, with no screen of its own.
2. No tick box; the card is saved automatically (plan 121).

Mine, not confirmed:

3. **No "Reserve" button.** Picking a time opens the box; the request is only sent by
   "Request to book". Picking another time changes the box.
4. **The box does not repeat the time and the price.** The chosen time is blue right above it
   and the price stands in the money line.
5. **The request's own page stays** for after sending (status, "Cancel request"), and for a
   request whose card could not be saved (it then shows the card field, as before).
6. **Someone not signed in** who picks a time reads "Log in or sign up to request this call" in
   the box, and comes back to the same time afterwards.
7. **A time Maya keeps for Sam** keeps its own page (it is reached from a link, not from the
   calendar), with the same box on it.
8. **Unchanged in this plan:** a member's calendar (it books at once on its own page), and
   "Call now" (its own page and tick box, until plan 121 reaches it).
9. **An old link** to the booking step (`/h/maya/book?length=30&start=…`) opens Maya's page
   with that time chosen.
10. **The identity check** ("One thing first") is shown inside the box when it is needed.

11. **Stripe's own line stays** under a card that is typed ("By providing your card
    information, you allow … to charge your card for future payments…"). It can be switched
    off. It is left on because the box has no tick box, and a line in view that speaks of
    later charges helps there (the lawyer file, section 76, question 10).
12. **The card's fields stand open** in the box: number, expiry, security code and postal code
    on one screen, with nothing to press first.
13. **A request whose card was not finished** (the bank refused it, the window was closed)
    keeps its own page, with the card field, as before. A second press on the box's button finds
    that request and makes no other. Choosing another card in the box is a new try: the saved
    card then sends a request of its own, and the unfinished one ends by itself.
14. **Someone signed in who has new terms to accept first** sees one link in the box, "Accept
    the updated terms to request this call". It leads to that one screen and back to the same
    time on Maya's calendar.
15. **Pressing several times quickly** always ends with the box of the time pressed last.

Points 13 to 15 came out of Astra's review and the try in a browser (see also the review notes
in `plans/121-saved-cards.md`).

## What gets built

**Part 1, the website.** The time picker opens a box for the chosen time. The server draws the
box for the time in the page's address, with the rules of today (`gatherBookPage`). A new card
is typed into Stripe's field inside the box; one press makes the request, saves the card and
sends the request. `/h/[handle]/book` stays for a kept time and a member's booking.

**Part 2, the phone apps.** The same box under the times on the host's screen
(`mobile/src/hosts/request-box.tsx`), with the server's words. What is different on a phone:

- The card is typed into Stripe's own one-line field (number, expiry, security code and postal
  code side by side), as on a request's screen since plan 120. Stripe's line about future
  payments is not part of that field; the app shows the grey line and "Card terms".
- When Sam is not signed in, a button "Log in or sign up to request this call" stands in the
  box's place and brings him back to Maya's page.
- When the bank refuses the card, the box stays with Stripe's sentence, and the next press goes
  on with the same request. Anything else that becomes of a request is said on its own screen.
- A time Maya keeps for Sam, and a time opened from a link, have a screen of their own with the
  same box, which there also names Maya, the time and the price. No tick box there either.
- "Your cards" is a screen of its own, reached from "Account" (`mobile/src/app/cards.tsx`).
- The saved cards are chosen with the app's square boxes, one at a time. (Mine: the app has no
  round ones, and the list of hours on "Hosts you follow" works the same way.)
- The server's answer names the button "Request to book" for every copy of the app. A copy
  installed before this change still shows its tick box, now with the sentence that the card is
  saved, and still works.


## Not built, and why

- In the phone apps, an answer of an older server (one without the card part) leads to the old
  screen with the tick box. That only happens if an app is ever newer than the server.
- Walked on the Android test phone after the merge (14 December, once the disk had room): a time
  touched, the box under it, a saved card, a new card typed and sent, a declined card (the box
  stays), the request's own screen with its card field, "Your cards". One fault found and mended:
  choosing "Use a new card" threw the screen to the very top of Maya's page, because Stripe's card
  field on Android takes the focus the moment it appears. A page now keeps its place while such a
  piece appears (`KeepsPlace` in `mobile/src/ui/pieces.tsx`, around both card fields). The iPhone
  never jumped.
- A member's booking and "Call now" on the calendar: each has rules of its own (a member's call
  is booked at once; a call now has no length). They follow once this is in use.
