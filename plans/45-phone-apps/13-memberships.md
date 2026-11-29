# Phone apps, part 13: memberships, the member's side

**Status:** built on 28 and 29 November 2026 (decisions 1 to 11; "As built" and "On the
phones" are at the end). The apps' switch for memberships is born "off" and stays off: part 13c
is the next pull request. Written 20 November 2026 by the builder alone. Part of plan 45. Astra
checked the first draft ("not ready"); it was split in two (this part and 13b, the host's
side) and every point is worked in (the list is at the end). Brought up to date on 27 November
2026, after the website changed (that list is at the end too).

**This is the part to watch for the 4.9%.** Read "Keeping the 4.9%" below first.

## For the founder: what this is

A customer joins a host's membership (a fixed amount every month that is talk time with her),
pays, books as a member with no waiting, and manages it. All behind a switch for the apps
with three positions.

## Keeping the 4.9%, said plainly

- A single one-to-one call is clearly allowed outside the stores' payment. A membership is
  less clear. The talk time is the same kind of thing; but **member-only times and instant
  booking** could be read by a store as features that are bought, and then its own payment
  would be asked for.
- **Hiding the Join button does not settle that.** If a store sees those two benefits as
  bought features, it can object to them being used in the app at all, wherever they were
  paid for. So plan 39's first fallback (join on the website, use in the app) works only if
  that store accepts it. This plan no longer promises that it will.
- **Nothing here risks the 4.9% itself:** if a store objects, memberships leave the apps (the
  switch) and stay on the website. What is at risk is a refused or delayed review.
- **So, before the apps are first sent to the stores, the founder chooses** the switch's
  position, knowing this: *off* is the position with nothing to dispute; *on* is what plan 39
  chose, described openly as prepaid one-to-one talk time. One setting covers both stores;
  if they differ, the stricter one is used. Whatever a switch can turn on is described in
  what is sent to the reviewers, and they are given an account in which they can see it
  (part 20).

## What is there today (read in the code)

- **Three things can stop memberships, and they are different:** the founder's switch per
  host (`membershipsOnFor`), the host's own offer being on or off, and (new) the apps' switch.
  With either of the first two off, a month that was paid can still be used; nothing new
  starts and nothing renews.
- **Joining** (`src/app/h/[handle]/membership/`): by the host's invitation (`invitationFor`;
  an invitation runs out; the invited person can look at her times first,
  `openTimesForInvited`); the offer (`offerOfHost`); the agreement's sentences and box, with a
  wording version (`agreementSentences`, `agreementBox`); `join`; paying on Stripe's form
  (`secretToPay`), where the money of the first month is at first only held; `resume`;
  `payNow`; carrying on with a payment that was begun.
- **A membership's page** (`src/app/memberships/[id]/`, 514 lines on 27 November): the month,
  the time left,
  each month's receipt and money given back, paused and why, a month that is held and until
  when it can be cancelled free, cancel at the month's end or now (`cancelAction`,
  `cancelNowAction`), keep (`keepAction`), a changed offer (`acceptOfferAction`,
  `declineOfferAction`), the pay page for a month that failed.
- **Booking as a member** (`bookAsMember` in `src/lib/membership/book.ts`; `bookMember` is the
  website's form step): confirmed at once, from the month's time, with member-only times,
  with a once-only key. **If the month's money is still only held, the first booking takes
  it.** A payment can go through and the time be gone meanwhile; the page says so and offers
  another time. `continueMemberAction` carries on where a booking stopped. **A member's
  booking now carries the version of the words its page showed** (`wordsVersion`; plan 51):
  the page shows what ending the call himself costs (`MEMBER_END_NOW_RULE` in
  `src/lib/booking/rules.ts`), and a booking that comes without the current version is
  refused with "the words changed", so nobody books under words they did not see.
- **Cancelling a new membership within 14 days** (plan 46, part 3c): the member's own button,
  `ownFourteenDays` and `cancelWithin14Days` in `src/lib/membership/fourteen-days.ts`. The
  sentence ticked before joining (wording version "2026-11-26") promises that button "on
  your membership's page". The app's side of it is part 13c.
- **Paused with an account** (plans 53 and 55): when the member's or the host's account is
  paused, a membership in which there is a member (running, waiting for a payment, or in
  the middle of resuming) is paused, not ended (`ACCOUNT_PAUSE`). An invitation nobody had
  accepted ends, as before. A membership that was already paused for another reason stays
  as it was, with its own reason. At the pause, coming member calls are cancelled at no
  charge and the unused time of the paid month is paid back to the card: **no minutes are
  carried over.** The page says "the membership was paused with one of the two accounts",
  never which one. When the pause is lifted, the member is sent the way to resume, but only
  once both accounts are open again. Resuming is its own step and can be unavailable (the
  tidying-up of the old month is not finished, or the host has no offer that can be taken).
  It starts a **new month**: with the minutes a month they had before, and the lower of
  their old price and the host's price on that day (`resumeTerms` in
  `src/lib/membership/rules.ts`). The resume page sends the price and time it showed, and
  the step refuses if those are no longer what the member would get. Only a pause *with an
  account* keeps the old terms; after any other pause resuming means the host's membership
  as it is that day.
- **A customer with a bank dispute** cannot join, resume, take a host's new offer or switch
  renewal back on (`whyNoNewPayment`, plan 47). Booking from a month they have is not
  stopped by that rule. **A separate rule** freezes a month that a bank is itself looking at
  (nothing of that month can be changed while it is); the two are different checks with
  different sentences, and the app shows whichever the server sends. What a host is told
  when her member is the one who is stopped stays neutral, as on the website.
- **Time given back after the host collected** (plan 50, part 2) goes to the member's card,
  not back into the month, and the month's page shows each such line as "is being paid back
  to your card" or "paid back to your card". Behind those two sentences a pay-back can be
  owed and not yet sent, on its way, paid, or stuck (it failed at Stripe, a bank dispute
  froze it, or a person at Connect has to look): `src/lib/membership/payback.ts`.

## Decisions (the builder's)

1. **The apps' switch has three positions, and each is defined by what the server refuses,**
   not by what the app hides:
   - **on:** everything below.
   - **on, but nothing is bought in the app:** refused to the app, on every address: joining,
     paying or paying again for a month, resuming, carrying on with a card step, switching
     renewal back on, accepting any new terms that are paid for, cheaper ones that charge
     later included, **and a member's booking that would take a held month's money.**
     Allowed: seeing the membership, booking from time that is already paid, and cancelling.
     No invitation and no offer is shown, and nothing says where to join. **This position is
     only used when the stores have accepted it.**
   - **Turning the switch does not reach a card sheet that is already open on someone's
     phone:** Stripe would still take that payment. So turning the switch to a stricter
     position happens in this order: **from the first moment, the server refuses every new
     membership payment asked for by an app** (so none can slip in while the rest is done);
     then it ends every membership payment that an app had begun and not finished, and
     settles any that was already sent; only then does the new position count as in force.
   - **off:** no membership address answers the app, except the two below.
2. **A member can always cancel, and always see what they are paying for, in any position:**
   their own membership, with months that are held or not paid yet, and both ways of
   cancelling that apply. A person whose membership renews must never be left without the
   way to stop it because a switch was turned. Their calls already booked stay in their
   calls.
3. **The agreement a customer accepts is the server's text, word for word,** with its wording
   version, ticked before paying. The app holds no copy.
4. **Paying a month** uses Stripe's sheet for phones on the payment the server already makes,
   with part 06's settings.
5. **What it is called in the app:** "Membership: monthly talk time with *Name*". The app adds
   no benefit and no wording the website does not have.
6. **Every state the website shows is shown,** with its sentence: invited, the invitation run
   out, joining, payment begun and not finished, not paid, paused and why, a held month and
   its deadline, time left, not enough time left, the payment went through but the time is
   gone.
7. **Nobody joins in an app before part 13c's button is there.** The sentence ticked before
   joining promises it. So part 13c is built in the same pull request as this part, or in
   the next one, and the apps' switch for memberships stays "off" until both are merged
   (part 13c, decision 1).
8. **Paused with an account is one more state, with the server's sentences.** Resuming after
   it shows the terms the server gives (`resumeTerms`), and the app sends back the price and
   the time it showed, as the website's page does. The app works out no price. In the middle
   position of the switch resuming is refused like every payment (decision 1).
9. **A member's booking sends the version of the words the server gave with the booking
   screen,** and shows the server's sentence about "End call now" with them. The app holds
   no copy of the words and no version of its own; "the words changed" is shown with the
   new words to be read and pressed again.
10. **A refusal because of a bank dispute** is the sentence the server sends the apps (part
    09a, decision 5: it names email and the website, not "your messages"), shown as it
    comes, on every step that would start something new to pay.
11. **Money on its way back to the card** is shown line by line with the state the server
    gives it: owed, on its way, paid back, or waiting for a person at Connect. The app never
    says "paid back" for anything the server has not called paid, and adds nothing up. (If
    the website's page has no sentence yet for a pay-back that is stuck, one is written for
    both when this part is built.)
12. **"Book a time" from a conversation** (part 17b, decision 13) leads a member to this
    part's booking by the very rule this part's own booking screen uses, whichever way he
    comes: fully on, everything; in the middle position, a booking from time that is
    already paid, and not one that would take a held month's money (decision 1); off,
    nothing. So a member of a host whose page is hidden, who has no other way to her, keeps
    his way in the middle position. Where that rule gives him nothing, the conversation
    keeps what part 17b gives it: the ordinary booking button, or its sentence for a closed
    conversation. It is built with whichever of the two parts comes second (part 17b,
    decision 20).

## How it is tried

- `membership-check`, `membership-journey-check`, `member-calls-check` unchanged and green.
- Check script for the app's addresses: join by invitation, pay, book as a member (also the
  booking that takes a held month), cancel both ways, keep, a changed offer accepted and
  declined; a member's booking without the words' version, and with an old one (both
  refused, nothing written); a membership paused with the member's account and one paused
  with the host's (the same sentence for both), resuming refused while the pause lasts,
  then resuming with the old time and the lower price, and refused when the app sends terms
  that are no longer true; joining and resuming refused for a customer with an open bank
  dispute. **Then every address again in each position of the apps' switch,** with the
  founder's per-host switch and the host's offer switch on and off: exactly what is answered
  and what is refused, and that cancelling and seeing always work.
- On the Android test phone, with Stripe's test cards and pictures: joining and paying; a
  member booking; the membership's page in each state; each position of the switch.

## Astra's check (20 November 2026): "not ready", now worked in

1. *Hiding Join does not protect anything by itself,* and the middle position was promised
   too firmly. "Keeping the 4.9%"; decision 1.
2. *There were payment paths left open in the middle position:* a member's booking that takes
   a held month, resuming, paying again, the card step, renewal, a costlier offer. Decision 1
   lists and refuses them.
3. *A member must always be able to cancel.* Decision 2.
4. *Three different switches were treated as one.* "What is there today".
5. *Missing states and steps:* invitations running out and their preview, receipts and money
   given back, the held month's deadline, a payment that succeeds when the time is gone.
   Decision 6.
6. *Too big for one part.* The host's side is part 13b.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. What changed in this plan:

1. *The 14-day button exists and is promised before joining* (plan 46, part 3c). "What is
   there today"; decision 7 ties this part to part 13c.
2. *A paused account pauses its memberships, and the member comes back with the old time and
   price* (plans 53 and 55). "What is there today", decision 8, the check script.
3. *A member's booking records the words it showed* (plan 51). Decision 9.
4. *A customer with a bank dispute cannot start a membership payment* (plan 47). Decision 10.
5. *Time given back after collection goes to the card* (plan 50, part 2). Decision 11.
6. *Messages* (part 17b) have a way to book. Decision 12.

This plan is read against the code once more on the day it is built.

## Astra's check of this update (27 November 2026): "not ready", worked in

1. *"Every membership is paused and the member comes back as before" was too broad.* "What is
   there today" now says it state by state: which memberships pause, that no minutes carry
   over, when the way to resume is sent, when resuming is not possible, and that it is a new
   month.
2. *Two sentences were not enough for money on its way back.* Decision 11: four states.
3. *The refusal for a bank dispute, and the two different rules behind "a bank is involved".*
   "What is there today"; decision 10.
4. *Booking as a member from a conversation was promised without its conditions.* Decision
   12.

## Astra's second check (27 November 2026), worked in

1. *A member in the middle position could lose his only way to book from a conversation.*
   Decision 12 now uses this part's own rule from either way in.

## As built (28 and 29 November 2026)

The first version was written by a second Claude from a brief, on the founder's API credits; the
plan's builder read it, ran the check scripts and walked it on both phones.

**Changed from the plan, on purpose:**

- **Part 13c is the next pull request,** not this one. So the apps' switch is born "off" (the
  column's default, the answer when no row exists, and migration 0074, which also sets an
  existing row to "off" once). Nothing in the code turns it on; the founder does, after 13c.
- **Decision 12** ("Book a time" from a conversation) waits for part 17b. **Part 13b** is the
  host's side.

**Decision by decision:**

1. **The switch.** One rule, `mayInApp(position, step)` in `src/lib/app-door/rules.ts`, is
   asked by every membership address before anything is read or done, and by what the app is
   shown. On: everything. "Use only": seeing, cancelling, booking from time that is paid,
   "No thanks" to an offer. Off: seeing and cancelling. A turn to a stricter position is
   `turnAppMemberships` (`src/lib/membership/app-switch.ts`), called by the founder's form:
   the new position is saved first, so every address refuses from that moment; then each
   payment an app had begun is looked at (a month handed to a phone's card sheet is marked,
   `membership_months.app_started_at`, in one step with a look at the switch under its row's
   lock): Stripe is asked, what was already sent is recorded, and a first month's card step
   that is still open is ended with nothing charged. The founder is told the counts.
   **Not ended, on purpose:** a member paying again for a month that did not go through. A
   month has one payment at Stripe for good, so cancelling it would pause that member's
   membership for no fault of theirs. It is counted and said to the founder.
2. **Seeing and cancelling in every position:** the list (`GET /api/app/memberships`, with a
   button "Your memberships" on the Account tab), one membership, and the steps `cancel` and
   `cancel-now`.
3. **The agreement** comes with the screen each time (sentences, box, wording version, the
   press's key) and goes back with "Join" or "Resume". A tick counts only for exactly the
   words on the screen; when they change, the box is empty again.
4. **Paying** is `holdMonth` in `mobile/src/lib/card.ts`: part 06's sheet with the same
   settings, on the payment the server made. Whatever the sheet says, the app then asks
   `pay-check`, and the server asks Stripe.
5. **The name** in the app: "Membership: monthly talk time with *Name*".
6. **Every state** is built from one words file, `src/lib/membership/member-words.ts`, for the
   website's three membership pages, the member's booking summary and the app
   (`src/lib/app-door/membership.ts`). The website's pages were moved onto it and read word
   for word as before (`member-words.test.ts` pins the sentences;
   `membership-journey-check` reads the real pages).
7. **Born off:** see above.
8. **Paused with an account:** the same sentence for both accounts. "Resume" shows the terms
   the server gives and sends back the price and the minutes; the server refuses if they are
   no longer true.
9. **A member's booking** (`/api/app/hosts/[handle]/member-book`) sends the version of the
   words its summary showed; without it, or with an old one, the booking itself refuses. A
   booking that waits for its month's payment has "Finish booking" on its screen.
10. **A bank dispute** refuses joining, resuming, "Keep my membership" and accepting an offer
    in the apps' sentence.
11. **Money on its way back** is shown line by line with one of four states. Changed for the
    website too, as the plan asked: a pay-back that could not be sent now reads "…is to be
    paid back to your card, and could not be sent yet. We keep trying and are looking into
    it; you do not need to do anything." (it used to read "is being paid back").

**The app's addresses call the website's own functions.** The checks that sat in the website's
form functions moved into `src/lib/membership/member-steps.ts`, which both call. A step that
cannot be taken back, sent without "sure", does nothing and answers with the question to ask.
An outcome that is not known is a bare 503: the app says "could not confirm" with "Look again",
never done and never refused.

**Smaller things to know:**

- `pay-check` and "Finish booking" follow the paying rule, so both are refused outside "on".
- In "use only" a member who cancels sees no "Keep my membership" and no sentence about it in
  the app (nothing there may say where to buy). The website has the button.
- Some sentences in the app say "this page": they are the website's, word for word.
- The app's page of a host still holds part 05's own short sentences about an invitation.

**Checks.** New: `scripts/app-membership-check.ts`, 74 checks (75 after the corrections) against Stripe's test mode
(born off; joining with the agreement; the booking that takes a held month; cancelling, keep,
an offer; "Cancel now"; paused with each account and resuming; a bank dispute; every address
in the three positions with the founder's switch and the host's offer on and off; a turn of
the switch). Four older scripts were brought up to date (the source checks of
`membership-check`, the new part of a request's screen in `app-booking-check`, the switch's
new starting position in `app-hosts-check`, a file that moved in `photo-check`). All 24
scripts that touch this are green. One check of `member-calls-check` ("the same time is still
open one hour before the notice begins") failed once at about 11:20 pm and passed half an
hour later: it depends on the time of day, and was not changed by this part.

## On the phones (29 November 2026)

With the switch turned in the test database for the walk and put back to "off" afterwards.

- **Off (how it is born):** an invited person finds no membership in "Your memberships", the
  invitation's own address says "not found", and the host's page shows no invitation. A
  member still opens their membership, sees the month and the receipts and can cancel; the
  way to book is gone.
- **On, Android:** the invitation with the agreement word for word, the host's next times and
  the box. "Join" without the tick: "Please tick the box to agree before you join." Ticked:
  Stripe's sheet in test mode. Closed without paying: "You closed the card form before the
  payment was made. Nothing was held or charged.", and the screen stays at the card step.
  "Cancel at the end of the month", then "Keep my membership": each said at the top. An
  ended membership with its receipts and two lines of money on its way back.
- **On, iPhone:** paid with Stripe's test card in the sheet: at once "1 hour left this month"
  and "held on your card, not yet taken". Booked 30 minutes as a member: the summary says the
  held $20.00 "is taken now", the call is booked at once, and the membership then shows 30
  minutes left and the month paid. "Cancel now" asks once more in the server's words, then:
  paused, with the way to resume and its agreement.
- **The app closed right after the card was accepted** (played by paying at Stripe in place of
  the sheet): the screen still offers the card step; pressing it pays nothing twice, says
  "There is nothing to pay at the moment", and shows the membership running.
- **"Use only", iPhone:** the member's paid time and open times are there; cancelling works;
  no "Keep my membership".
- **Found on the phones and fixed:** what a step says appeared at the top of a long screen,
  out of sight (the screen now goes to its top); the list had "Back" under its title.
- **Not done on Android:** typing the card into Stripe's sheet. The test phone stopped
  responding twice while keys were typed into the sheet (Android's own log names Stripe's
  sheet waiting for a key, and then the phone's own system; the Mac was heavily loaded). The
  same sheet took the card on the iPhone, and on Android in parts 06 and 10b.


## Astra's look at the code (29 November 2026): "not ready", ten points and six smaller

**Taken (the corrections were made by a second Claude on the API credits, and checked here):**

1. *Turning the switch could give up a month whose hold had just been accepted* (a hold
   recorded between the look at Stripe and the ending). The ending now happens only if, under
   the month's own lock, the month is still to be paid; otherwise it is left alone and counted
   as already sent. (Astra's point 2.)
2. *"Join", then "Cancel now", then "Resume" on one open screen could not resume:* the screen
   sent the old press's key again. The key now belongs to one agreement being on the screen,
   and to joining or resuming, never both. (Point 5.)
3. *After Stripe's sheet finished and the server could not be asked, "Look again" only read
   the membership,* which can still say "card step" without Stripe being asked. It now asks
   Stripe again for that month. (Part of point 4.)
4. *"Cancel now" sent to the app's address where it does not apply* (no held month) would
   have paused a membership with an unpaid month without the question. The address now
   refuses it. (Part of point 6.)
5. *"Join" could name an invitation of another of the person's own memberships* than the one
   in the address. They must match. (A smaller point.)
6. *The check script* puts the row of switches back exactly as it was, and three labels now
   say what is tested. (Point 10 and smaller points.)

**Left as it is, with the reason:**

- *The founder's counts when Stripe cannot be reached during a turn, and the limit of 500*
  (point 1). A card step that is ended is ended in our record first; if Stripe cannot be told
  at that moment, the helper lets the hold go, as for every ended month. So "nothing is
  charged" stays true. More than 500 card steps open in the apps at one moment is not a case
  to build for.
- *A booking, "Keep my membership" or an accepted offer that was let in a moment before the
  founder saved a stricter position* (point 3). It needs the two to meet within moments, once,
  on the day the founder turns the switch; what goes through is something the member asked
  for while it was allowed.
- *"Your card could not be held" after a sheet that reported a failure* (part of point 4). It
  is said only after the server asked Stripe and the month is still to be paid.
- *"Cancel now" compares the month before it takes the lock* (part of point 6). The website
  has done the same since plan 21; not changed here.
- *A member's booking whose month was taken while the call could not be written* (point 7):
  the app opens the booking, which says the payment is being taken and has "Finish booking".
  The exact sentence the website shows once is not carried over. Rare, and one press ends it.
- *Sentences in "use only" and "off" that say how things stand* (point 8): that an offer of
  less time is open, that "Keep my membership" brings the renewal back once the host's offer
  is on again, that coming back needs a new invitation. They are the website's sentences
  about the member's own membership; none names a place to buy. If a store reads the middle
  position more strictly, they are left out then, with the store's own words in hand.
- *The receipt's total "is on its way back to your card", and one sentence for "owed" and "on
  its way"* (point 9). Both are the website's words from before this part. A pay-back that
  could not be sent has its own line, which says so.
- *Smaller:* the identity check comes before the held-month check in the booking summary;
  the script's clean-up at Stripe ignores a payment that is already cancelled; its failure
  lines print an error's own words.

**Checked again after the corrections (29 November 2026):** `app-membership-check` (now 75
checks), `app-door-check` and `membership-journey-check` green, with lint, the type check and
the unit tests. On the iPhone: resumed a paused membership (the card step paid at Stripe in
the sheet's place), "Cancel now" with its question, then "Resume" once more on the same open
screen: a new month was made and Stripe's sheet opened, where it could not before. Then the
switch was turned to "off" in the test database with that card step open: it was ended
("app_switch"), nothing charged.

## CodeRabbit's review (29 November 2026): seven remarks, all minor

**Taken (made by a second Claude on the API credits, checked here):**

1. *"Cancel now" compared the shown month before the lock* (Astra had said so too): the month
   the member was shown is now compared once the membership's lock is held, on the website
   and in the app.
2. *The founder's counts after a turn of the switch:* a month that was given up or cancelled
   is no longer counted as "already sent", and card steps beyond the batch of 500 are counted
   as left.
3. *The screen forgot the month of a finished card sheet when "Pay" was pressed again:* it is
   kept until the server has answered.
4. *The check script* makes sure the server uses its own database before it makes an account.
5. *The receipt's total said "is on its way back to your card"* for everything still to be
   paid back, also what is only owed or could not be sent yet (Astra had said so too). It now
   reads "is still to be paid back to your card", on the website and in the app; the lines
   under it say how each amount stands.

**Left as it is:** a card step ended by a turn of the switch counts as ended before Stripe has
confirmed the cancellation. It is ended in our record first, and the helper lets the hold go
if Stripe cannot be told at that moment, as for every ended month.

**Checked again after these (29 November 2026):** lint, the type check and the unit tests;
`app-membership-check` (75), `membership-journey-check` (125) and the whole of
`membership-check` (552) green; on the iPhone, joined, paid and pressed "Cancel now" with its
question: paused, nothing charged.
