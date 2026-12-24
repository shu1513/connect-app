# Plan 169: the last minutes of a membership, with the rest paid by card

**Status:** a plan, second version, written on 23 December 2026 by Fable from the code on `main` after pull
request 599. It changes a money rule of the rulebook (`plans/19-memberships.md`), so the rulebook is changed in
this same change. Astra checked both twice; its second check ended "ready after these changes", and those ten
changes are worked in. **Built on 23 December 2026, in four pieces:** this plan and the rulebook (pull request
600), the money rules (601), the website's pages (602) and the phone apps (piece 4, the section "The phone apps,
as built"). Not yet online: the live site needs its deploy.

The first version of this plan said that the pieces existed. Astra's check showed they did not (its twelve
findings are answered one by one near the end). The founder then chose, of three ways forward, the one that keeps
both of his points: **"A, as I said it"** (23 December 2026).

## What the founder asked for

> "if a member only has 10 minutes left, and the minimum requirement to book the host is 15 minutes, I think the
> member should have the option to use their minutes and the difference of the minutes just pay regularly, but
> this would come in as a request."

## What happens today

Sam is a member of Emma. Emma's shortest call is 15 minutes. Sam has 10 minutes of his month left. Emma's page
tells him: "The time you have left does not cover a call with Emma. You can still ask for one the ordinary way
below, at the regular price." His 10 minutes expire when his month ends, and Emma is paid for them. His home page
has no line for Emma in "Your member time".

## The rules, with Sam and Emma

Emma's regular price is $20.00 for 15 minutes. Sam's member price is $15.00 for 15 minutes, so his 10 minutes are
$10.00 of his month.

1. **The offer.** While Sam's time covers none of Emma's lengths, his box on her page offers her shortest call:
   "15 minutes: your 10 member minutes + $6.67". The missing 5 minutes cost her regular price: 5 minutes of $20.00 for
   15 minutes is $6.67.
2. **It is a request.** Sam picks a time, confirms a card for the $6.67 as for any request (a card he keeps in
   his account needs no form), and it goes to Emma. She accepts, declines or proposes other times, as always.
3. **Which times.** Emma's general hours, with her usual notice, like every request. Not her hours for members
   only: the rulebook keeps those for a booking that member time pays in full. And the call must end before
   Sam's month ends.
4. **Emma's yes.** Sam's 10 minutes are set aside in his month in that step. The $6.67 is held on his card before
   the call and taken after it, by the rules of every card booking ("held", never "paid", before the call).
5. **No, no answer, or Sam takes the request back.** Nothing is used and nothing is held. His minutes were never
   touched: they are only set aside at her yes.
6. **One such request at a time.** While one waits, Sam cannot send a second one.
7. **If his minutes are gone at her yes** (he used them otherwise, his month ended, his membership stopped, his
   month is frozen by a bank dispute), Emma reads "This request can no longer be accepted" and the request ends.
   If MORE time has come back to him meanwhile, the request still stands as he sent it.
8. **Cancelling** follows Emma's cancelling rule, as for every call. In time, by Sam: his minutes come back to his
   month and the hold is let go. Late, by Sam, with his card held: his minutes are used and the $6.67 is charged.
   (Late, while his card is not held yet: free, as for every card booking today, and his minutes come back.) By Emma, always
   free: the hold is let go, and his minutes come back as time "because of the host" (paid back to his card when
   the month ends, if he does not use them, as for every member call she cancels).
9. **The card cannot be held in time.** As for every card booking: one reminder, and at the time to pay by the
   call is cancelled. His minutes then come back to his month as his own, not as "because of the host": it was
   his card. The same for a call that ended without his card ever being held (he pressed "End call now" on a
   call that was not paid for): nobody could enter it, it costs nothing, and his minutes come back as his own.
10. **Emma comes late, or not at all.** Only her time in the room counts, as always. The card's 5 minutes are the
    first 5 of the call and the member's 10 minutes are the last 10. So if she is 5 minutes late, Sam's card is
    charged nothing and his 10 minutes are used. Each part follows the rule it follows today.
11. **More time during such a call** is paid by card at Emma's regular price, with the card of the booking: the
    call is a regular-price call that Sam's last member minutes went into.
12. **Such a call cannot be moved to another time.** Either of them cancels it and Sam asks again.
13. **Small amounts.** The offer is not made when either part is under 50 cents, and not when his rest is less
    than one whole minute. A few cents of his month that buy no whole minute stay where they are and expire with
    the month, as today.
14. **A month whose first payment is still only held** (its first 72 hours) makes no such offer.
15. **His home page** shows the line "Emma · 10 minutes left until Jan 14" with "Book", because there is now
    something he can do with it. Emma's row for the request and every page that shows its price say both parts:
    "15 min · 10 min member time + $6.67".
16. **The phone apps** do the same. Where an app may not take a payment, the offer is not shown, as for every
    booking with a card.
17. **No new email.** The emails a request and a call send today say both parts where they say a price.
18. **His membership ends before such a call** (Emma ends it, one of them blocks the other, an account is paused
    or closed, he cancels within 14 days): the call is cancelled with his other member calls, at no charge, and
    the hold is let go. One exception, as for every call of his (plans/143): when Sam himself blocks Emma, the
    call is his own cancellation, with rule 8.
19. **After the call both parts are decided at the same moment,** the card's: the day his card is charged is
    the day his minutes count as used, and the page after the call shows that one day.

## Which points are whose

The founder's: a member whose time is shorter than the host's shortest call can use it and pay the difference
(rule 1); "pay regularly", which I read as the regular price and the regular way a card is held and charged
(rules 1 and 4); it comes in as a request (rule 2).

Mine, each one changeable before building: only when nothing fits and only her shortest call (1); general hours
only (3, the rulebook's own rule for a request); the minutes are set aside at her yes and not before (4, 5); one
at a time (6); what happens when the minutes are gone (7); a call that was never paid for gives the minutes
back as his own (9); the card's minutes come first (10); extra time at the regular price (11); no moving (12);
the small amounts (13); nothing while the month is only held (14); cancelled with the membership (18); one
moment for both parts (19).

## How it is built

**The shape.** Such a call is written down as what it mostly is: **an ordinary card call, for the card's
minutes, with the member's minutes added to it at the booking.**

- The call's own payment is the card payment. It covers the first 5 minutes and is booked for $6.67. So every
  step that looks at "the call's own payment" (the time to pay by, the hold, the reminder, cancelling an unpaid
  call, the pass for the room, the late-cancelling charge, the bank dispute) sees an ordinary card payment and
  needs no new rule.
- The member's part is a second payment of the kind `member_call`, set aside in the month, that covers the last
  10 minutes. It hangs on a row of added time (`call_extensions`) of a new kind, `member_part`, written as
  accepted in the step of her yes. Added time of a kind that the app writes by itself and never shows as a
  request exists already (`stretch`, plans/85).
- A call with payments of both kinds exists today too (a member's call with extra time paid by card), and every
  step after a call already goes payment by payment: what each is owed by the host's time in the room
  (`owedFor`, by the minutes each payment covers), taking the money (`settleOne`, `settleMemberOne`,
  `settleOrdinaryCharges`), a refund request's answers, the founder's review, collecting.

**What is new, and where.**

- **The rule** (`src/lib/membership/rules.ts`, plain and tested): `partCallOf({ freeCents, memberPricePer15Cents,
  regularPricePer15Cents, shortestMinutes })` gives "no" or the two parts. Member minutes: the whole minutes the
  free money pays (`minutesCovered`), which must be at least 1 and less than her shortest call. Member cents:
  `memberCallCents` for those minutes. Card minutes: the rest of her shortest call. Card cents:
  `bookedTotalCents` at the regular price. Both amounts at least 50 cents.
- **The request** (`askForCall`): the form says "with my member time". With the calendars locked the parts are
  worked out again from his month as it stands; they must be what his page showed, or nothing is made. The
  request is an ordinary one (`source` "customer") for the full length, with `total_cents` the card's part, and
  three new columns: `part_month_id`, `member_minutes`, `member_cents`. It must end before the month ends. In
  the step that sends it to her (`sendToHost`, also after a card form), another such request of his that is
  waiting refuses it.
- **Her yes** (`acceptInStep`): after the calendars, the membership and the month are locked (the order a
  member's booking uses). The month must be the one written on the request, still bookable (`canBookFrom`) with
  at least the member cents free, and the call must still end inside it; otherwise the request is ended in a
  step of its own and she reads rule 7's sentence. Then: the call for the full length; the own payment for the
  card's minutes (`createPaymentForCall`, told what it covers); the row of added time; `setAside`; the
  `member_call` payment.
- **Cancelling** (`cancelCallWith`, `settleCancelledMemberIn`, the helper's `settleCancelledCalls`): a call with
  a member's part locks its month first, and the member's part is settled in the same step as the call is
  cancelled: used after a late cancellation by the member, otherwise back; "because of the host" when she or
  Connect cancelled, his own when he cancelled in time or the call was cancelled as unpaid (rule 9).
  `settleCancelledMemberIn` today reads the call's own payment; it will read the call's member payment that is
  its own or its member's part.
  Whether it comes back as his own is read from the reason written on the booking, so a month that was frozen
  by a dispute at the time gives the same answer when the helper settles it later.
- **A call that was never paid for** (`settleMemberOne`): when the call's own card payment was closed without
  ever being held, the member's part comes back as his own. Until the card payment is decided, the member's part
  waits.
- **The membership ends** (`cancelUpcomingMemberCalls`, also for the 14 days): the calls with a member's part
  are found too, and cancelled through their own payment.
- **The hold and the room** (`enterCall`, `gatherCallPage`): the card's hold must outlast the whole booked call
  by a day, not only the card's minutes.
- **Taking the money** (`holdEndFor`, `settleOrdinaryCharges`, `timingOfCall`): on such a call the member's part
  shares the card's moment (rule 19).
- **A bank dispute** (`disputes/evidence.ts`, `proof.ts`): the bank is told the whole booking, 15 minutes, and
  that the card paid for 5 of them.
- **Added time during the call** (`src/lib/extend/extend.ts`): the member's part is left out where requests are
  counted and shown (the most per call, "the last request"), as a `stretch` is.
- **Moving** (`whyNotMovable`): refused for a call with a member's part.
- **The pages:** the offer in his box on her page with the times of rule 3; the request's row, the request's
  page, the call's page, the line of a coming call on both home pages (`paymentLine`), the receipt after the
  call, the refund form and the founder's review (which today would call the member's part "time added during
  the call", and which must know a frozen month), her earnings on the website and in the app, and the emails say
  both parts; `memberTimeOf` gives the home line also when the offer is possible. One function words the two
  parts, for the website and the apps.
- **The phone apps:** the same offer and the same words, through the app's door.

**In pieces.** (1) This plan and the rulebook. (2) The rule, the columns, the request, her yes, cancelling, the
helper, added time, moving, with a check script: the money complete, no page yet, nothing reachable. (3) The
website's pages. (4) The phone apps. Each is its own pull request, checked by Astra and CodeRabbit.

## The phone apps, as built (piece 4)

- **Her screen in the app.** The member's box shows the same line, "15 minutes: your 10 member minutes + $6.67",
  with her open times that end inside the paid month, taken from the website's own function (`gatherHostPage`).
  Where memberships are switched off for the apps, or a month cannot be booked from in the app, nothing is offered.
- **The request box** stands under the chosen time, as for any request. The server says both parts in the line
  where the price stands, and hands the app the two numbers; the app sends them back with the request
  (`part: { memberMinutes, cardCents }`), and the server refuses the request when they no longer hold.
- **A host's lists in the app** (her requests, her home page, the question before she accepts) say
  "10 min member time + $6.67". The request's own screen, the call's screen, the receipt and her earnings already
  took their words from the functions the website uses (piece 3).
- **An app installed before this change** keeps showing the old sentence ("does not cover a call"), and its
  lists show the card's part alone. Nothing breaks: the offer is simply not there until the app is updated.
- **Checked** in `scripts/app-booking-check.ts` (journey 11, through the app's own addresses) and in journey 16 of
  `scripts/member-calls-check.ts`.

## What is not built, and why

- **Her hours for members only.** The rulebook keeps them for bookings that member time pays in full.
- **Any length but her shortest.** A small rest would become a discount on every call.
- **Moving such a call.** Two payments and a month's end would have to move together; cancelling and asking
  again does the same.
- **Choosing a time she proposes, with member time.** When Emma answers with "Propose another time", the times
  she proposes are booked the ordinary way, at the regular price. Sam can send a new request with his member
  time instead.
- **Extra time during a call split between the two.** Unchanged: from the month when it covers all of it,
  otherwise by card.
- **Setting the minutes aside while the request waits.** It would be a new place for a month's money, for a wait
  of at most a day.
- **Skipping her answer.** The founder asked for a request.
- **A warning box before Emma cancels such a call** (plans/130): the box is for calls that member time pays in
  full.

## For the lawyer

A call paid partly from member time and partly by card is a new way to pay. The membership terms and the booking
words beside the card box should name it in one sentence. To be added to `docs/for-the-lawyer.md` in the change
that builds the pages.

## How it will be checked

- **The rule, in tests:** $10.00 free at $15.00 and $20.00 with a shortest call of 15 minutes gives 10 minutes +
  $6.67; a rest that covers a length gives "no"; under one minute, "no"; a part under 50 cents, "no"; $10.99
  free gives the same 10 minutes and leaves 99 cents; equal prices.
- **A check script on a check database** (`scripts/part-call-check.ts`): the request, with the wrong parts
  refused; a second request refused; her yes, the two payments with their minutes and cents, the month's free
  money down by the member cents; her no and no answer (the month untouched); the minutes gone at her yes; each
  cancellation of rule 8 and the unpaid call of rule 9; a call she attends in full, one she comes 5 minutes late
  to, one she misses; a refund request answered for each part; moving refused; extra time by card.
- **The checks that exist** still pass: the membership ones (`membership-check`, `member-calls-check`,
  `membership-journey-check`), the booking and payment ones, `home-check`, `app-home-check`.

## Astra's first check (23 December 2026) and what became of each point

The first version had the member's part as the call's own payment and the card's part beside it. Astra: "not
ready", twelve findings.

1. **One payment for a call's booked time** (`payments_own_call_uq`; `createPaymentForCall` holds the whole
   price). True. Now the own payment is the card's, for its minutes only, and the member's part is added time.
2. **The room could open without the card's money.** The room's pass reads the own payment, which is now the
   card's.
3. **Cancelling decides from one payment.** The member's part is settled in the cancelling step (see above).
4. **A failed card would give expiring time back as cash.** Rule 9: it comes back as his own.
5. **Moving breaks the coverage.** Rule 12: not moved.
6. **"All of the rest" overcharges.** Rule 13: whole minutes only; spare cents stay in the month.
7. **A late host changes Sam's bill by which minutes she missed.** Rule 10 says which part comes first, and the
   check script tries it.
8. **Several drafts; a thrown refusal ends nothing; time that comes back.** Rules 6 and 7: refused where a
   request is sent, ended in a step of its own, and a request stands as sent.
9. **Two clocks.** Rule 14 for the held month; the card follows the ordinary time to pay by.
10. **Extra time: which card, which price.** Rule 11.
11. **Refund requests, the review, disputes.** Each payment is decided as its kind is today; the card payment
    starts at the call's start, so a bank is told the right booked start.
12. **Hours for members only contradict the rulebook.** Rule 3: general hours.

## Astra's second check (23 December 2026): "ready after these changes"

Ten findings on the new shape, each read in the code and worked in above.

1. A membership that ends did not cancel such a call (`cancelUpcomingMemberCalls` looks for own member
   payments). Rule 18.
2. A call that was never paid for and was ended with "End call now" would have left the minutes set aside for
   good. Rule 9, second half.
3. A late cancellation before the card is held is free by today's rule for card bookings. Said in rule 8.
4. A frozen month, settled later, would have forgotten that the call was cancelled as unpaid. Read from the
   booking's reason.
5. The room compared the hold with the end of the card's minutes. Compared with the whole call's end.
6. The page showed the card's day for both parts while the member's part waited for its own. Rule 19.
7. The bank's evidence would have described a 5-minute booking. The whole booking is told.
8. The refund form and the founder's review would have called the member's part added time, and missed a
   frozen month. In the list of pages.
9. The home page's line of a coming call and her earnings were missing from the list of pages. Added.
10. The rulebook said two things about extra time when minutes come back before such a call. One sentence in
    the rulebook now says: by card, at the regular price.

## Astra's check of the code of piece 2 (23 December 2026)

Nine findings on the money code. Six were about the code, three about tests that could pass without the code they
test.

1. Minutes set aside in a month the bank took for good never move again, and an answered refund request then kept
   the card's part of the same call from being collected for ever. Such minutes no longer count as "on hold" there.
2. A call ended before its start while the card was still being asked about could be answered for the minutes
   alone, and the card charged in full afterwards. The answer now waits until the card step is known.
3. Her yes took the membership before the two people's rows, the other way round from the closing of an account.
   The people's rows are held first now.
4. Her yes read the clock before it waited for the month. It waits first now.
5. Rule 18 said a block is always at no charge. Sam's own block is his own cancellation (plans/143): the rule says
   so now, and the code already did.
6. Not changed: Emma ends the membership and Sam cancels late in the moment before the clean-up reaches the call.
   The clean-up runs right after the ending, and every member call has the same moment today.
7. to 9. The tests for the call that was never paid for, the month's end, moving, and the shared moment were made
   strict: each fails now when its rule is taken out.

## Astra's check of the code of piece 3, the website's pages (23 December 2026): "ready after these fixes"

Ten findings. Seven were taken, three were left.

1. The sentence above "Cancel" named the card amount alone for a late cancellation. It says both parts now.
2. The step "confirm your card" said "up to $6.67 in total". It says "by card", and names the member's minutes
   and what a late cancellation does with them.
3. With the month frozen by a bank dispute, the refund form said nothing moves until the dispute is won. The
   card's part does move. The sentence about a frozen month is said only for a call that is a member's own, as
   before. Not built: a sentence of its own for the member's part of such a call while its month is frozen.
4. The email about the host's answer to a refund request named the two parts "the call itself" and "time added
   during the call". It names each by its minutes, with the words of the refund form.
5. and 6. The founder's refund search and the list of the last payments called the member's part "more time".
   They name it.
7. The test of the month's end on her page ran after the month was put back. It runs while the month is short.
8. Left: a box under a chosen time is drawn although the member is taken at that time himself; the request is
   then refused with its sentence. Every ordinary request does the same today.
9. Left: the refund form's label for a later part of a call that is paid for afterwards. Not part of this plan.
10. Left: `src/lib/home/gather.ts` reads the offer from `src/lib/membership/`. That file is the server's, and the
    phone apps do not read it.

## Astra's check of the code of piece 4, the phone apps (23 December 2026): "ready after these fixes"

Five findings. Four were taken, one was left.

1. The app's address for a request did not ask whether memberships are switched on for the apps. It asks now, by
   the one rule the address for a member's own booking asks (`mayInApp`, "book_paid"), when the box is read and
   when the request is sent. (The automatic security check of the commit found the same.)
2. The box under her calendar did not say the two parts itself, so it could send other numbers than the line
   above the calendar showed. The box says them now, as they stand when it opens. And an answer without the two
   parts, for a time asked for with member time, is shown as a time that is gone.
3. A time pressed in the member's box and then one on her ordinary calendar left two request boxes open. Only the
   box of the time pressed last is shown.
4. Left: the way to the older screen for a server that sends no card part. A server that knows this kind of call
   always sends the card part.
5. The test of "one at a time" looked while the request stood at its card step, where it does not count yet. It
   looks once the request waits for her answer.
