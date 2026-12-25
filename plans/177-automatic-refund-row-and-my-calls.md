# Plan 177: a home row for an automatic refund, and "My calls"

**The founder, 25 December 2026**, after reading what a host is told when the app refunds a call by itself: "I feel
that the host should see this on her home screen somehow? just as a notice. maybe where the host normally see refunds,
she would see a row that leads to the page of this call or its refund status/reason?" Then: "this reminds me how uber
has "rides" where the driver and passenger can see the list of rides. should we have a "calls" where the host or/and
customers can see a list of past calls?", with "a back button so the host can go back". And: "instead of "Past calls",
how about just "My calls"". Told that such a list exists already and holds only calls that are over, he asked for
this plan: "The home row and "My calls" with coming calls on top, in one plan".

**A plan only. Nothing is built yet.** Maya is the host and Sam the customer.

## Today

- **An automatic refund.** Sam asks for a refund for a "Connection issue", and "Call connection" clearly shows that
  Maya's connection was bad. The app answers by itself: the call is not charged (plans/77-bad-connection-refund.md).
  Maya gets one email and one notification on her phone, and the reason stands on that call's page. Her home page
  shows nothing. A row "Sam asked for a refund" is there only while a request waits for HER answer.
- **The list of calls.** On the website it is "Past calls", a link at the bottom of Home, for hosts and customers:
  the calls that are over, the newest first, each with its day, the other person, a status such as "Full refund",
  the reader's own rating, and "Details", which opens the call's page. Coming calls are not on it. In the phone apps
  the same place is the tab "Calls", and it already has both: "Coming calls" on top, "Past calls" under them.
- **The way back.** The link at the top of a call's page reads "← My calls" today and leads to Home.

## Part 1: the row "Sam got an automatic refund"

1. **Where.** On Maya's home page, with the refund rows under "Requests for me", after the rows that wait for her
   answer. On the website and in both phone apps. *(The place is the founder's.)*
2. **What it says.** One line: "**Sam got an automatic refund** · Dec 24 call". It is white like the other refund
   rows, with the arrow at its end, and it has no orange "!": that mark means "this waits for you", and nothing
   waits for her here. No second line. *(Mine. Astra offered "Sam's call was automatically refunded · Dec 24"; I
   kept the shape of the row beside it, "Sam asked for a refund · Dec 24 call".)*
3. **Which calls.** A call Maya hosted whose refund request the app answered by itself. Never a request she answered,
   and never one the founder answered by hand.
4. **Where it leads.** Pressed whole, it opens that call's page right at the refund notice, where the reason and the
   record stand. *(The founder's: "leads to the page of this call or its refund status/reason".)*
5. **When it goes away.** Once Maya has opened that call's page after the decision, whichever way she got there (the
   row, the link in her email, the notification on her phone, "My calls"), on any of her devices. And 14 days after
   the decision at the latest, opened or not: that is the time the notice gives her to write to us. There is no "×".
   *(Mine; Astra would say 7 days.)*
6. **A member's call reads the same.** When Sam's call was paid with member minutes, nothing was charged and no
   member time is used; the row still says "got an automatic refund". *(Mine.)*
7. **Nothing new for Sam.** He has the answer and the reason on the call's page, in his email and on his phone
   already. No new email and no new notification for anybody.

## Part 2: "My calls"

8. **The name.** The link on Home and the page's title read "My calls" in place of "Past calls". In the phone apps
   the tab "Calls" reads "My calls" too. *(The founder's; that the tab follows is mine.)*
9. **Coming calls on top, on the website too.** The page begins with "Coming calls": every call of the reader's that
   is not over, the soonest first, also one far ahead that Home does not load. Each is drawn as Home draws a coming
   call and opens its own page. Under them stands "Past calls", the list as it is today. With no coming call, that
   first part is not drawn at all. *(The founder's: "with coming calls on top".)*
10. **A line of a past call stays as it is.** No length, no plain amount and no refund reason are added to it. The
    founder cut "Finished" and the plain "Charged $50.00" from these lines on 21 December 2026 to have less to read;
    all three stand one press away, on the call's page. *(Mine, with Astra; see "What is not built".)*
11. **The way back from a call's page.** The link at its top leads to where she came from. From Home, from an email
    or from a notification it reads "← Home" and leads Home. From the list it reads "← My calls" and leads back to
    the list. Today it says "← My calls" and leads Home, which would no longer be true. In the phone apps the
    system's own "back" already returns to where she came from. *(The founder's wish for a back button; the rule is
    mine.)*
12. **What keeps its name.** The fold-out "Past calls (3)" on the page about one person: it lists only past calls
    with that person. The heading "Past calls" inside the list. The Android notification group "My calls".

## How it is built

**Part 1.**
- One new moment on a refund request: when its host saw the app's answer. Empty until she has.
- `src/lib/refunds/requests.ts`: beside `requestsToAnswerOf`, the rows of answers she has not seen: status
  "answered", decided as Connect with no person named, the app's record saved, decided less than 14 days ago, on a
  call she hosted. Newest first, after the rows that wait for her.
- **Drawing a page never writes.** The moment is set by the browser's own small request a moment after the call's
  page is really on her screen (as today's suggestions are made, `src/components/suggestions-watch.tsx`), and in the
  apps by a step of the results screen. So a link preview in an email program, or the website loading a page ahead,
  does not count as "she opened it". Only the call's host can set it, only for a request the app answered by itself,
  and it is set once.
- `src/lib/home/refund-row.ts` and the area "refund": one new sentence, "{name} got an automatic refund", with the
  same stand-in for a name that may not be shown ("This customer").
- `src/app/page.tsx`, `src/lib/home/gather.ts`: the row on the website.
- `src/lib/app-door/home.ts`, `types.ts`, `mobile/src/home/refund-rows.tsx`: the rows travel to the apps as a list of
  their own. An app installed before this part gets a list it does not know and shows nothing; it never shows "Sam
  asked for a refund" for a call nobody asks her about.
- A check script run for real: a call the app refunds by itself, the row on her Home, gone after she opens the
  call's page, gone after 14 days, never for Sam, never for a request she answered herself.

**Part 2.**
- `src/app/calls/page.tsx`: the title, and the coming calls on top from `comingCallRows` (`src/lib/home/list-calls.ts`),
  which the phone apps already use. Each list has its own pages of 50.
- The areas "home" (`pastCalls`), "call" and "app" (`placeCalls`): the words. A new English sentence waits in English
  in the other 23 languages until the founder says "translate".
- `src/app/calls/[id]/page.tsx` and `results/page.tsx`: the link at the top, by where she came from (a mark in the
  web address of the links on the list).
- The check scripts that name "Past calls" or the old link (`home-check`, `journey-check`, `phone-size-check`,
  `app-calls-check`, `app-home-check`, `app-refunds-check`) are run and brought along.
- The agreements do not name "Past calls", so none changes. `docs/for-the-lawyer.md` gets its point in the same
  change, as always.

**Order.** Two pull requests, each with the usual flow (build, the real check, Astra, CodeRabbit, pictures for the
founder before the merge): part 2 first, since part 1's row leans on the way back; then part 1. The phone apps need
a new build for both.

## What is not built, and why (kept up to date)

- **The call's length, its amount and the refund reason on a line of the list** (the founder's first idea, after
  Uber's "rides"). Not built: the founder cut the plain amount from these lines four days earlier, and all three are
  on the call's page. Astra adds that the booked length can differ from the time the two were really connected, most
  of all on a refunded call. It needs only the founder's word to add any of them.
- **An "×" on the row.** Not built: the row leaves by itself once she has looked.
- **A row for Sam.** Not built: he is told three ways already.
- **A second place for "calls".** Not built: the list exists; it gets its new name and the coming calls.

## For the founder to say yes or no

1. The row's words: "Sam got an automatic refund · Dec 24 call".
2. The row leaves when she has opened the call's page, and after 14 days at the latest.
3. The tab in the phone apps reads "My calls" too.
