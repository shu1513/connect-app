# Plan 100: for a time several people asked for, her regular stands first

On 7 December 2026 the founder looked at pictures of a host's requests. Two people had asked for
the same time: Ava, whom the host had never talked with, stood above Sam, whom she had. The
founder: "when a host receives multiple requests for the same time slot I think that we should
have the existing customer, the customer the host have the most call with rank first right?"
Fable agreed, said what it would build, and the founder answered "Yes, build it".

Until now the newest request stood first inside a time (plan 69, choice E, a choice of Fable's).

## What the founder decided

1. **Inside one time several people asked for, the person the host has had the most calls with
   stands first.**
2. **Each such request says so**, with the count: "3 calls before, the last on Nov 16, 2026".
   Without it she could not see why Sam is on top.
3. **On the requests page, on the home page and in the phone apps.**

## Fable's choices (said to the founder before building; not confirmed one by one)

- **With the same number of calls, whoever asked first stands first.** Two new people, say.
  (Before, the newest stood first.)
- **Which calls count.** The count the green box of a coming call already shows ("1 call before,
  on Nov 16, 2026"): a call both really joined, that is over and was not cancelled. Calls in
  either role count, as there.
- **The same words as on the box of a call**, from the same place (`callsBeforeWords`).
- **Someone new has no line.** The founder had the request boxes made shorter on 7 December; a
  line "First call with you" on every new person's request would make them taller again and
  say little. So only a person she has talked with has the line.
- **Only the order inside a time changes.** Which time comes first is as before: the time with
  the newest request. She still accepts whoever she likes.
- **Members are not put first.** Fable left this out on purpose and told the founder so.
- **A person nothing may be shown about** (an account closed, or a block between the two, in the
  instant before their request ends) counts as new and has no line, as with their rating and note.

## How it is built

- `src/lib/booking/waiting-list.ts`: `aboutWaiting` also answers `callsBefore` and `lastCallAt`
  for each request (one more question to the database, `talkedBefore`). A new function,
  `regularsFirst`, puts the people inside each time in order from that answer. `byTime` still
  groups the requests and orders the times.
- The website's list (`src/app/host/requests/request-list.tsx`, which also draws the home page's
  list and the calendar's box) goes through `regularsFirst` and draws the line.
- The phone apps: the Requests screen and the calendar's box read `/api/app/requests`, which now
  sends the order and the two new fields (`src/lib/app-door/requests.ts`); the row draws the line
  (`mobile/src/requests/list.tsx`). The home screen's short list (`src/lib/app-door/home.ts`,
  `mobile/src/home/sections.tsx`) has the same order and the same line; it asks about the people
  of the requests it lists, from the same place as the website's list. (Astra's point: the first
  build ordered that list but did not say why.)

## What is not built, and why (kept up to date)

- **The line on the page of one single request** (the website's `/bookings/…` and the app's
  request screen). The founder asked about the lists, where requests are compared; her note is
  already on that page. Small to add if wanted.
- **Members first.** See above.
- **Not walked on a phone.** The phone apps' part is checked by its tests and its type check, and
  by the check scripts that read what the server sends an app; nobody has looked at the row on
  the iPhone simulator or the Android phone.

## How it was checked

- Unit tests: `src/lib/booking/waiting-list.test.ts` (the order), `mobile/src/lib/book-rules.test.ts`
  (what the app accepts from the server).
- Check scripts, against a private check database: `scripts/app-requests-check.ts` (a person with
  one call stands first in the app and on the website, with the line), `scripts/home-check.ts`
  (the line on the home page, only for the regular), `scripts/app-home-check.ts` (the app's home
  list in the website's order).
