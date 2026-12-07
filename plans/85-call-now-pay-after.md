# Plan 85: a call now has no length, and is paid for afterwards

**Status:** built. All four parts are merged (6 December 2026), and since that day there is no
switch: the founder decided that a call now of a host who charges is always paid for afterwards
(see "No switch any more" at the end). Wherever this plan says "the switch", read it as history.

*How it began:* written 5 December 2026, from the founder's decisions of that day.
Astra checked the plan against the code the same day; what changed is in "Astra's check of the
plan" at the end. After that the founder set when the bank is asked (decision 6) and who pays
the fixed card fee (decision 18), said yes to decision 10, asked for the reason beside the
countdown (decision 7), and said that a customer need not pass the ID check before a first call
now.

**Plan 84 must be merged first** (`plans/84-available-now-slide.md`, pull request 271, which
made "Available now" a slide and waits for the founder's word). This plan counts on its rules:
the slide with no time, the 15-minute wait after an unanswered request, a call starting slides
her off.

## For the founder: what this is

Today Ben, a customer, sees that Anna is "Available now" and picks a length from Anna's own
list (15 minutes, 30 minutes, …). When Anna accepts, the full price of that length is reserved
on Ben's card before the call starts. Afterwards he is charged for the minutes both were there.

After this plan Ben picks nothing. He presses "Call now", Anna accepts, and they talk until one
of them hangs up. Ben pays by the minute, after the call. Nothing is reserved on his card
beforehand.

That is simpler for Ben. The price of it is a risk for Anna: if Ben's card refuses the charge
afterwards, Anna is not paid for that call. The founder decided that the host carries this
risk, that hosts are told so plainly beforehand, and chose three guards that keep the risk
small (decisions 5 to 9).

## The founder's words (5 December 2026)

- "I thought that the customer just request a call with the online now hosts without having to
  make a set time such as 15 minutes or 30 minutes, and the customer just get charged by the
  minute."
- "this shortest or longest call length don't apply to the 'online now' it only applies to the
  booked ones"
- On a $0 check of the card when Ben asks, with nothing reserved: "yes on this."
- "at the end of the call, we calculate the total charge and charge that to the customer, if
  the customer's card can't be charged, then we inform the customer and pause his account so he
  can't do this to other hosts."
- Asked whether he wanted the three guards (paused until he pays; a charge along the way on
  long calls; no prepaid cards): "all three guards".
- "Who loses the money when the card fails? the host, and we should be clear with host about
  that upfront. including if that happens, we pause the customer's account"
- On the slide going off before a booked call: "so we will end the 'online now' status
  automatically for a host 10 minutes before her booked call then?" and "she can't slide it on
  10 minutes before a booked call yes? that seems reasonable yes?"
- "how about the automatic end call 2 minutes before her booked call and the count down of that
  2 minutes?" and, on the line that is on screen for the whole call with a countdown for the
  last 2 minutes: "I like [this] idea."
- On when the bank is asked, after the plan was written: "instead of each 30 minutes we charge,
  how about only the first 15 minutes, this way we essentially just find out/probe if the
  customer has the money". The builder answered that one check leaves a long call open (a card
  with a little money passes it) and proposed a check every hour after it. The founder:
  "15-minute check plus one every hour."
- "regarding the 30 cents, hosts pay for that and we need to be upfront with the hosts about
  those for the 'online now' calls"

## Decisions

Each one says whose it is. "The builder's" means: chosen by the builder to make the founder's
rule work, and open to change.

### What Ben sees and pays

1. **No length to choose (the founder's).** On Anna's page Ben sees "Available now", her price,
   and one button. Her shortest call, her longest call and her break are for booked calls only.

2. **The price is shown by the minute (the builder's).** Anna's price stays the one she set,
   "per 15 minutes". For a call now Ben also sees it by the minute: "$20.00 per 15 minutes
   ($1.33 a minute). You pay for the minutes you talk."

3. **When Ben asks: his card is checked, nothing is reserved (the founder's).** This is the step
   the app already has: Ben's card is saved with Stripe, which checks with his bank that the
   card is real. Nothing is reserved or charged. If Anna declines or does not answer, his card
   was never touched.

4. **When Anna accepts: nothing is reserved either (the founder's).** The call starts a minute
   later, as today.

5. **Ben is charged after the call, for the minutes both were in it (the founder's).** The
   minutes are counted the way the app counts them today, from the video service's record.
   The money is then taken the way it is for every call today: about a day later, or when a
   refund request has been answered. A report, a refund request and the automatic refund for a
   bad connection all work as they do today.

   *How (the builder's):* when the call's time is over and the record of who was there is
   complete, the app asks Ben's bank for the part of the call it has not asked about yet
   (decision 6), and for exactly the minutes they talked in it. Ben's saved card is kept until
   that has been tried. If the final count comes to less than the bank already agreed to, the
   difference is never taken; if it comes to more, only what the bank agreed to is taken.

6. **The app asks the bank after the first 15 minutes, and then every hour (the founder's
   guard).** The first check comes early, to find out whether Ben's card has money at all: most
   bad cards fail the first time. A call now gets 15 minutes to begin with. At about minute 13
   the app asks Ben's bank for those first 15 minutes. If the bank says yes, the call gets its
   next hour, until minute 75. At about minute 73 the app asks for that hour, and so on, once
   an hour. Nobody presses anything, and neither notices.

   *What the bank is asked for (the builder's, changed while building):* the plan first said
   "the minutes both were in the call so far". It is now the part of the call that is about to
   end: the first 15 minutes at about minute 13, then each hour near its end. That is the most
   the part can cost. What is TAKEN, about a day later, is still only the minutes both were in
   the call, so Ben never pays for more than he talked. Two reasons. The video service's
   messages can arrive late; counted "so far", those minutes would be missing from what the
   bank agreed to, and Anna would lose them. And it is how the app already works for a booked
   call: the bank agrees to the most, the app takes what was used. What Ben can notice: his
   bank may show the whole 15 minutes (or the whole hour) as pending for a day when he talked a
   little less. The bank is only asked while both are in the call: a call both have left gets
   no more time and nothing is asked for it then.

   *How (the builder's, changed after Astra's check):* this is a step of its own that the app
   does by itself. It is not built on "more time": that needs the host's yes, reserves money
   for time still to come, and allows five requests at most. The call is never longer than the
   bank has agreed to: the next hour is given only when the bank's yes has arrived. An
   answer that is late or unclear counts as a no. The app asks 2 minutes early so that the
   countdown of decision 7 fits before the stretch is over (built: two and a half minutes
   early, so that a yes moves the end before any countdown shows). A call shorter than about 13
   minutes has no check during the call: it is paid for afterwards, in one payment. Nor is the
   bank asked during the call when no more time can be given anyway (her next booked call is
   near, or the 6 hours are reached): that last part is asked for after the call.

7. **If the bank says no during the call (the founder's).** Both see a countdown for the 2
   minutes that are left, and the reason stands with it for the whole 2 minutes (the founder's:
   "we should have the reason for the 2 minute count down there"). Then the call ends. What
   follows is decision 8. The words *(the builder's)*:
   - Ben sees: "This call ends in 2 minutes: your card payment did not go through. You can pay
     after the call."
   - Anna sees: "This call ends in 2 minutes: the customer's payment did not go through."

   The same holds for every countdown in a call now: it never runs without its reason (a
   booked call is near, decision 14; the longest time is reached, decision 15).

8. **If the card cannot be charged: Ben is told, and his account is paused (the founder's).**
   - Ben gets an email and a notice that say what he owes and for which call, and that his
     account is paused until it is paid.
   - *What "paused" means (the builder's, changed after Astra's check):* while he owes, Ben
     cannot ask for or book any new call with any host: not a call now, not a booked call, not
     a free call, not a call from a membership. He can still sign in, see the call and pay what
     he owes, with the same card again or another one. Calls he had already booked stay: their
     money is reserved beforehand, so no host is at risk from them. His memberships run on.
   - When he pays, Anna gets her money for that call and his account opens again by itself,
     with no person at Connect involved (the founder's guard).
   - Anna is told at once that the payment for this call did not go through, that the customer
     has been paused, and that she is paid if he pays.

   This is a stop of its own, read from what he owes each time he asks. It is not the app's
   safety pause (the one for reports): that one ends his booked calls, pauses his memberships,
   blocks him from paying, and only a person at Connect can lift it.

9. **No prepaid cards for a call now (the founder's guard).** A throwaway prepaid card is the
   easy way to cheat a "pay afterwards" call. Stripe says of nearly every card whether it is
   prepaid. A prepaid card is refused at the moment Ben asks, with a sentence that says so and
   offers a booked call instead (a booked call reserves the money beforehand, so any card will
   do). *(The builder's, changed after Astra's check:)* the few cards whose kind Stripe cannot
   tell are refused the same way. Letting them through would leave a hole in the guard.

10. **A card that owes money cannot be used on another account (proposed by the builder; the
    founder said yes on 5 December 2026).** Stripe gives every card number a mark that
    is the same on every account. A card that still owes for a call now is refused for a call
    now on any account. Without this, pausing Ben's account is undone by a new email address.
    It is a useful block, not a wall: the same card inside a phone's wallet (Apple Pay, Google
    Pay) can show a different number, and so a different mark.

11. **The host carries the loss, and is told so beforehand (the founder's).** Connect does not
    pay Anna for a call whose payment failed. She is told in three places: in a sentence that
    is always on her "Available now" screen, in the Host Agreement, and in the email of
    decision 8. The sentence on her screen *(the builder's wording, made exact after Astra's
    check of part 2: she loses the part the failed check was for, not the whole call)*: "A
    call now is paid for after the call. The customer's card is checked after 15 minutes and
    then every hour. If a check fails, the call ends and you are not paid for the part of the
    call that check was for, unless the customer pays afterwards; their account is paused
    until they pay. So the most you can lose is about an hour."

### When a booked call is near

12. **"Available now" ends by itself 10 minutes before a booked call of hers, and cannot be
    slid on in those 10 minutes (the founder's).** Anna has a booked call at 2:00. At 1:50 her
    slide goes off and she is told why. If she tries to slide it on at 1:53 she is told: "You
    have a booked call at 2:00. You can be available now after it." It stays off after the
    booked call until she slides it on again (plan 84, decision 9).
    *(The builder's:)* "a booked call of hers" is anything she is taken for: a call as host, a
    call she booked herself as a customer, and a time she keeps for someone.

13. **A call now ends by itself 2 minutes before her next booked call (the founder's).** Ben
    asks at 1:40, Anna accepts, the call starts at 1:42. It ends at 1:58.
    *(The builder's:)* the same holds for Ben's own next booked call, if he has one.

14. **No surprise at the end (the founder's).** From the first second both see, on the call
    screen, "This call ends at 1:58 because Anna has another call at 2:00." For the last 2
    minutes the big countdown runs. (Today's countdown is 60 seconds; for a call now it becomes
    2 minutes.)

15. **The longest call now is 6 hours (the builder's).** That is the longest call the app
    allows anywhere. After 6 hours the call ends with the same 2-minute countdown and its
    reason: "This call ends in 2 minutes: 6 hours is the longest a call can run."

### What goes

16. **"More time" is not asked for in a call now (the builder's).** The call goes on by itself,
    so there is nothing to ask. For booked calls "more time" stays as it is.

17. **Plan 84's rule "every length of hers is offered that fits" goes (the builder's),**
    because there are no lengths. In its place: a call now can be asked for as long as her
    slide is on, which decision 12 ends 10 minutes before a booked call.

### The fixed card fee

18. **The host pays the fixed card fee on every payment of a call now, and is told so
    beforehand (the founder's).** Each time the bank is asked is a payment of its own, and
    Stripe takes a fixed amount for every payment on top of its percentage: 30 cents for a host
    in the United States, another amount in some countries (none in Japan). It comes out of the
    host's share, as it does today for "more time". A call now of up to 15 minutes is one
    payment. Up to 75 minutes it is two. Up to 2 hours and 15 minutes it is three, and one more
    for each further hour. So for a 2-hour call now Anna gets 60 cents less than for a 2-hour
    booked call.
    *Where she is told (the builder's):* on her "Available now" screen, next to the sentence of
    decision 11, with her own country's amount; and in the Host Agreement. The sentence on her screen *(the builder's
    wording)*: "A call now is paid in parts: the first 15 minutes, then each further hour. The
    card fee's fixed part, 30 cents, comes out of your share for each part."

## What stays as it is

- Two minutes to answer; the call starts a minute after she accepts; accepting slides her off.
- Silence slides her off; "Decline" does not. The 15-minute wait after a decline and after an
  unanswered request. 3 requests to one host in 24 hours, 10 a day.
- A host's price, and Connect's fee on it.
- Booked calls, in every respect: lengths, the reserve two days before, "more time".
- A call that is too short to be charged (under Stripe's smallest charge, 50 cents) costs
  nothing, as today.
- A customer with an open bank dispute cannot ask for a paid call, as today.
- Members pay for a call now by card, like everyone else. That is how it is today: a member's
  included time is for booked calls only. This plan does not change it.
- Hosts in the six countries whose customers are charged in the host's own name (plan 78): the
  same rules, through the same account as their other payments.

## What can go wrong, said plainly

- **Anna can lose up to about an hour of pay** when a card fails later in a long call (the
  time since the last "yes" from the bank, plus the 2 minutes of countdown). In the first 15
  minutes she can lose at most those 15 minutes.
- **A bank can say no to a good customer.** Some banks refuse a charge made when the customer
  is not on a payment page, or want the customer to approve it first. The app treats that as
  "the card did not work": the call ends after the countdown and Ben is paused until he pays on
  the call's page, where he can approve it. This will sometimes hit an honest customer.
- **More fixed card fees for the host.** Every call now longer than about 13 minutes has at
  least two payments, so at least one fixed fee more than a booked call of the same length
  (decision 18). The host pays it and is told beforehand.
- **A determined cheat can still come back** with a new email address and another card that is
  not prepaid, or with the same card inside a phone's wallet. A card with no money costs one
  host at most 15 minutes; a card with a little money can cost her up to about an hour. Plan 86 (one ID, one account) is what closes this properly.

## What gets built

**Part 1, the rules and the money (server).**
- A mark on the call that says "paid for afterwards". Four places in today's app expect money
  to be reserved before a call and would stop this one: `answerNow` in `src/lib/booking/now.ts`
  (it reserves right after accepting), `placeHolds` and `cancelUnpaidAtCutoff` in
  `src/lib/booking/jobs.ts`, and `paymentBlocksJoin` in `src/lib/payments/rules.ts` (no
  reserve, no joining). All four read the mark. A call accepted before the switch keeps the old
  rules.
- Asking for a call now without a length (`askNow`). The card's kind is looked at in
  `finishCardStep` in `src/lib/booking/bookings.ts`, the first moment the app knows the card:
  prepaid and unknown are refused, and so is a card that owes (decision 10).
- Accepting: the call gets its first 15 minutes, or less when a booked call of either person is
  nearer, ending 2 minutes before it. Today's checks would refuse a call that fits until 1:58
  (`sendToHost` keeps the customer's calendar free for a whole length, `acceptInStep` adds the
  host's break), so both use the 2-minute gap for a call now. At the moment she accepts, the call
  must still have 5 minutes before the next booked thing of either person (the builder's, see
  piece 1a below): a request that was sent just before the 10 minutes of decision 12 began can
  still be accepted.
- The helper's new job, a step of its own (decision 6): 2 minutes before a stretch is over, ask
  the bank for the minutes both were in the call since the last ask, counted from the video
  service's record up to that moment (today's count, `src/lib/attendance/calc.ts`, gives no
  number while someone is still connected, so it learns to count "so far"). One payment for
  each stretch; a second try uses the same payment and never makes a second one. On a
  confirmed yes the call gets its next stretch; on anything else the call ends at the end of
  the stretch it has. If Stripe did not answer, the app finds out what happened to that payment
  before Ben is ever asked to pay it again.
- After the call (decision 5): wait for the complete record after the call's real end, ask the
  bank for exactly what is not yet covered, and let the usual taking a day later take no more
  than the final count. Today `holdIntentFor` in `src/lib/payments/hold.ts` refuses a call that
  has ended, `settleOne` in `src/lib/payments/jobs.ts` closes a payment that was not reserved,
  and `settleOrdinaryCharges` in `src/lib/payments/take.ts` takes only reserved money: each
  learns the new kind of call.
- Refunds for a call with several payments. A report, a refund request and the automatic refund
  for a bad connection must reach every payment of the call. Today's automatic refund
  (`automaticAnswer` in `src/lib/quality-member/auto-answer.ts`) leaves a call alone as soon as
  one of its payments has been taken.
- The stop for a customer who owes (decision 8), built like the stop after a bank dispute
  (`whyNoNewPayment` in `src/lib/disputes/paying.ts`): read each time he asks for or books any
  call, nothing stored on the person, gone by itself when the last debt is paid. It lifts
  nothing else: a safety pause or a dispute stop he also has stays. The page to pay what is
  owed.
- "Available now" off 10 minutes before a booked call, and not on in those 10 minutes
  (`stillHere`, `setAvailableNow`, `instantOffer`).
- `scripts/now-check.ts` and a new `scripts/pay-after-check.ts`, in Stripe's test mode, with
  Stripe's test cards for "refused", "wants approval" and "prepaid".

**Part 2, the website (built, see "How part 2 is built" below).** Ben's "Call now" page without lengths and with the price by the
minute; the call screen's line and the 2-minute countdown; Anna's sentence of decision 11;
the pages and emails of decision 8. The call screen today only follows an end that moves later
(`followEnd` in `call-room.tsx`); it learns to follow an end that comes sooner, with its reason
(a booked call is near, or the payment did not go through). The same in the apps
(`mobile/app/room/[id].tsx`).

**Part 3, the phone apps (built, see "How part 3 is built" below).** The same, on both phones
(the founder's standing rule: everything is in the apps too).

**Part 4, the words (built, see "How part 4 is built" below).** The card agreement beside
Ben's tick box (today it says a fixed amount is reserved), the Payment Terms and the Host
Agreement, and the lawyer's file.

Each part is a pull request of its own, with Astra's check and CodeRabbit's, as always. Parts 1
to 3 go live together behind one switch, so that no customer meets half of it.

### How part 1 is built: three pieces (the builder's)

Part 1 is too much for one pull request. It is built in three pieces. Each sits behind the
founder's switch, which is off, so nothing changes for anyone until every part is in.

- **Piece 1a, asking and accepting (built, 5 December 2026).** The founder's switch ("A call now,
  paid for after the call", on the admin's page; off). While it is on: a call now with a host who
  charges has no length; the request, the call and its payment carry the mark "paid for
  afterwards"; a request whose card is being entered at the moment the switch is turned is not
  sent on under the other rules: it ends, and the customer asks again (a request that is
  already on her screen then keeps its rules for the 2 minutes she has to answer); nothing is held when she accepts, and the four places that expect a hold
  leave such a call alone; a prepaid card, or one whose kind Stripe cannot tell, is refused at
  the card step, and the card's kind and Stripe's mark of it are written down; "Available now"
  goes off 10 minutes before anything she is taken for and cannot be slid on then; the call ends
  2 minutes before the next thing of either person, and is not started if it could not run 5
  minutes; her break is not added after it. A host who does not charge keeps her lengths: there
  is nothing to pay for afterwards. With only this piece the switch must stay off: nothing asks
  the bank yet.
- **Piece 1b, the bank steps and the money (built, 6 December 2026).**
  - *The call's time comes in parts:* the first 15 minutes, then an hour at a time. Each part
    has a payment of its own (the later ones are written down like time added to a booked
    call, marked as a "stretch", so that everything that already handles a call with several
    payments handles these: taking the money, refund requests, the automatic refund for a bad
    connection, the host's earnings).
  - *During the call* (`src/lib/booking/pay-after.ts`, the helper's first job in every pass):
    two and a half minutes before a part is over, and only while both are in the call, the
    saved card is asked for that part, once. On the bank's yes the call's end moves, both
    people's taken time with it, and the next part gets its payment, which waits. On a no, or
    an answer that is late or unclear, the call keeps its end and "bank_no" is written on it
    (`calls.pay_after_stop`) for the screens of decision 7.
  - *After the call* (`src/lib/payments/pay-after.ts`): with the final record, a part the bank
    was never asked about is asked for now, for exactly what was talked in it. A part nobody
    talked in is closed and costs nothing. A part the bank said no to is marked as owed by the
    customer (`payments.unpaid_at`); the helper then leaves it alone until it is paid by hand,
    which is piece 1c.
  - *The saved card* is kept until the call is over and no part still waits to be asked for.
  - *"More time"* cannot be asked for in such a call, and its parts are not shown as requests.
  - *Not changed, on purpose:* the automatic refund for a bad connection. It leaves a call to
    the host as soon as one of its payments is no longer simply on hold. For a call now that
    is the case only when a part is owed after the bank's no; the host then decides, as today.
  - *When the call is over before its part is (the builder's):* such a call has no booked
    length, and its time is given up to an hour ahead. Without a rule, Anna would stay taken
    for the rest of that hour after a 20-minute call, and could not take the next caller. So
    the call's end is moved to the moment it is over, and both are free again 2 minutes later
    (the time everyone is kept free after a call):
    - at once, when one of them presses "End call now" (`endPayAfterAt` in
      `src/lib/booking/release.ts`, called from the press in `src/lib/safety/calls.ts`);
    - when both simply close the page or the app: once neither of them has been in the call
      for 2 minutes and the video service says the room is empty (`endLeftCalls` in
      `src/lib/booking/pay-after.ts`, a job of the helper). The second condition is there so
      that a message of the video service that arrives late never ends a call that is going on.
    A call only one of them has left goes on: the other may be waiting, and can end it with the
    button. A call one of them has not come to yet runs its first 15 minutes, as a call now
    does today. The room is closed and the money settled from the new end, not an hour later.
  - *No more time when it would not be allowed anyway:* if one of the two accounts is paused or
    closed, one has blocked the other, or calls are paused across Connect, the call keeps its
    end and the bank is not asked during it (the same three rules as for adding time to a
    booked call). What was used is asked for after the call.
- **Piece 1c, the customer who owes (built, 6 December 2026).**
  - *What he owes* is what the call's record gives for the part the bank said no to, not the
    whole part the bank was asked for. Ben came 3 minutes late to a 15-minute part at $20.00:
    the bank was asked for $20.00 during the call and said no; he owes $16.00
    (`markUnpaid` in `src/lib/payments/pay-after.ts`).
  - *The two emails* are queued in the same step that marks the payment as owed
    (`queueOwedEmails` in `src/lib/booking/emails.ts`): Ben is told what he owes, for which
    call, and that he cannot ask for or book a new call until it is paid; Anna is told that
    the payment did not go through, that he is stopped, and that she is paid if he pays and
    not paid if he does not. Ben's phones get the notification "Your card needs your
    attention…", the one for a card that failed before a booked call.
  - *The stop* (`whyOwes` in `src/lib/payments/owing.ts`): while he owes, a request for a
    booked call, a request for a call now and a booking from a membership are all refused,
    paid or free. It is asked in the check every request passes, when it is made and again
    when its card step is finished; in a member's booking under its locks; and once more when
    a host accepts a call now. It holds from the bank's no during a call, not only from the
    few minutes later when the call's record is final. The sentence: "You still owe for a call you had. Until it is paid, you cannot ask
    for or book a new call. You can pay on that call's page, under Calls." Nothing is stored
    on the person: it is read from his payments each time.
  - *The card on another account* (`cardOwes`): at the card step of a call now, a card whose
    mark at Stripe is the same as one that still owes ends the request, with a sentence that
    says why.
  - *Paying by hand* uses the steps a booked call's payment uses (`startPaymentFor` and
    `syncPaymentFor` in `src/lib/payments/steps.ts`, for the website and the phone apps): they
    pick the part he owes. Once his bank has said yes the payment is on hold like any other,
    the stop is gone in that same moment, and the helper takes the money and pays Anna as for
    any call.
  - *Not built in this piece, on purpose:* the screens that show all this (parts 2 and 3); an
    email to Anna at the moment he pays (her earnings show it); a stop on adding time to a
    call he had already booked (decision 8 leaves his booked calls alone).

### How part 2 is built: the website (built, 6 December 2026)

Everything here sits behind the founder's switch, which is off. With the switch off, every page
looks as it did.

- **Asking.** On Anna's page the "Available now" box has no length to choose: one sentence, the
  price ("$20.00 per 15 minutes ($1.33 a minute). You pay for the minutes you talk.") and the
  button. Ben's page before asking has no "Length" row, the points of such a call (no length,
  nothing held when he asks or when she accepts, when his bank is asked, what a no means, no
  prepaid card) and the tick box with words of its own (`payAfterCardTermsWords` in
  `src/lib/booking/now-words.ts`); the form says which words the tick was given for, so the
  website can now make such a request. The request's page and Anna's lists of waiting requests
  say "no fixed length, $20.00 per 15 minutes" where they showed minutes and a total.
- **Anna is told beforehand** (decisions 11 and 18): the two sentences are always on her
  "Available now" page while the switch is on and she charges.
- **The call screen** (`src/app/calls/[id]/call-room.tsx`). No "time left", because none is
  fixed: the clock says how long the call has run. Under it, from the first second: "This call
  ends at 1:58 because Anna has another call at 2:00" when a booked call of either lies ahead,
  and otherwise that the call has no fixed length and what is paid. For the last 2 minutes the
  big countdown runs, always with its reason under it. The screen asks the server every 15
  seconds through the call and every 2 seconds in the last minutes, and follows an end that
  moves later (the next hour) or sooner (both left) without making news of it. "More time" is
  never offered. What the screen is told is read in one place for the website and the apps
  (`payAfterLive` in `src/lib/booking/pay-after.ts`, handed out by `src/lib/call-page/live.ts`).
- **The reasons a countdown can have** *(the last three are the builder's)*: the bank's no; a
  booked call of Anna's or of Ben's, with its time; 6 hours reached; and, when the helper has
  not given the next part by the last 2 minutes: "A call gets more time only while you are both
  in it" (one of them is not in the call), "Your bank has not answered yet" (the bank's answer
  is not in), "No more time can be added to this call" (an account was paused or a block was
  set during the call; the sentence says nothing of whose).
- **What Ben owes** (decision 8). The call's page is his step to pay: "You owe $16.00 for this
  call", three points, Stripe's card form, "Pay $16.00". It is the same step a booked call's
  "confirm and pay" uses. In the minutes after the bank's no, before the amount is worked out,
  the page says so and offers nothing to pay yet. Anna's page of the call says that his payment
  did not go through, that he cannot ask for or book a new call until he pays, that she is paid
  when he does, and that Connect does not pay it in his place. Once he has paid, his page says
  so. The lists of calls say "$16.00 not paid: the card payment did not go through" for such a
  call, and "Paid for after the call" while nothing of it is held or charged.
- **The results page.** Each part of the call has a receipt of its own, named by its place
  ("Payment for the first 15 minutes", "Payment for the next 60 minutes"). A part that waits
  is "Not charged yet", never "waiting for the customer to confirm and pay"; a part that is owed
  says so to each of the two in their own words. The line about the call's time says "A call
  now, from … to …" and does not speak of minutes "added".
- *The builder's choices:* the clock counts up; the tick-box words are a first version, which
  part 4 goes through together with the agreements (their version is `PAY_AFTER_CARD_VERSION`);
  the sentence about the fixed fee names no amount, because the amount differs by her country
  (the Host Agreement names them, part 4).
- *Not built in this part, on purpose:* a banner on Ben's home page while he owes (the email,
  the notice on his phone, the line on the call in his list and the sentence when he asks all
  tell him); the same screens in the phone apps (part 3: until then an owed call is, for the
  apps, a call that has ended, and an app cannot make such a request's screens look right).
- *How it was tried:* `scripts/pay-after-check.ts` now also reads what the screens and the
  call's page are told in journeys 6, 7, 9 and 12; the pages were fetched from the local website
  as a host, a customer and a customer who owes, and their words checked; the call screen was
  looked at in a browser with the switch on (the line about a booked call, the countdown with
  "not both in it" and with the bank's no, the end).

Two small rules came out of building 1a, both the builder's:

- **The customer needs 10 free minutes too.** Ben cannot ask for a call now while something of
  his own is running or starts within 10 minutes. It is the same rule as Anna's, and without it
  the call would have to end almost as soon as it began.
- **No call shorter than 5 minutes is started.** If a booked call of hers was fixed while Ben's
  request waited, and less than 5 minutes would be left, her "Accept" is refused with a sentence
  that says why. Asked 10 minutes before, answered within 2, started a minute later and ended 2
  minutes before, a call has at least 5 minutes.

### How part 3 is built: the phone apps (built, 6 December 2026)

The apps hold no price and no rule: they show what the server tells them, sentence by
sentence. So most of this part is what the server answers the apps (`src/lib/app-door`), in
the website's own sentences, and the screens in `mobile/src/app` learn to show it.

- **Anna's page, in the app.** The box "Available now" has no lengths: the same sentence as
  on the website, the price by the minute, and one button "Call now".
- **"Ask for a call", in the app.** No "Length" row. The points, the price by the minute and
  the words beside the card box are the website's for such a call, and no length is sent.
- **Anna's "Available now" screen, her list of requests and a request's own page.** Her two
  sentences of decisions 11 and 18 always stand on the screen. A waiting request reads "no
  fixed length, $20.00 per 15 minutes", and the question before she accepts is "Accept a call
  with no fixed length on … at $20.00 per 15 minutes?".
- **The call screen.** The clock counts up ("This call has run for 12:34"). Under it stands
  when the call ends and why, from the first second if a booked call lies ahead. The countdown
  runs for the last 2 minutes, with its reason beside it. The screen asks the server every 15
  seconds for all of the call (every 2 seconds near the end) and takes whatever end the server
  says, later or sooner. The times of day in these sentences travel as moments, and the phone
  writes them in its own time zone (the server does not know a phone's time zone).
- **The call's page.** "Call now" and the start alone, in place of "Booked … to …". While Ben
  owes, the page is his step to pay, with Stripe's card sheet as for any call. Anna's page says
  that the payment did not go through. In the minutes before the amount is known, his page
  says so and asks again by itself every 15 seconds. Once paid, it says so.
- **The results.** A button "Pay what you owe for this call" leads to the call's page.
- **The notification on his phone** about what he owes was built in piece 1c (see
  "CodeRabbit's reading of piece 1c").
- *The builder's choices:*
  - While Ben owes, the app's page of the call shows the step to pay and not the two links
    "See the details" and "Report or block". Every copy of the app checks that these two come
    only with a call that reads "ended", and would refuse the whole page otherwise. The
    results are still reached from "Past calls", and both links are back once he has paid.
  - **Before the switch is turned on, the founder sets "oldest app version"** (the switch
    `appOldestVersion`) to the first version that holds this part. A copy of the app from
    before it shows the box "Available now" without a button, so nobody can ask for such a
    call from it, which is safe. But a host who accepts on an old copy would get a call
    screen that says "Time left" for the first 15 minutes only. The apps are not in the
    stores yet, so today this costs nothing.
- *Not built in this part, on purpose:* nothing new on the lists of calls (a call now that
  runs shows its start and its end as they stand, in the app as on the website).
- *How it was tried:* unit tests of the apps' rules and of the line under the clock;
  `scripts/pay-after-check.ts` now also reads what the apps are told, in journeys 2 (the
  summary, Anna's screen, her list), 6 and 9 (the call screen) and 7 (the call's page: the
  minutes before, his step to pay, her page, and after he has paid); the app's bundle was
  built (`npx expo export`), since the type check does not catch a file the bundler cannot
  reach.

### How part 4 is built: the words of the agreements (built, 6 December 2026)

A version of an agreement that has been shown is never changed; a change is a new version. So
part 4 is three new drafts, each a file of its own under `src/legal/documents`, named in
`src/legal/versions.ts` and `registry.ts`:

- **Payment Terms, draft of 6 December 2026.** A new section 4a, "A call now with no fixed
  length": what it is (until one of the two ends it, 6 hours at most, 2 minutes before a booked
  call), that nothing is held beforehand, which cards can be used (no prepaid card; a card that
  still owes is refused on every account), what Ben pays (by the time both were connected, with
  no upper amount he chose, said in bold), when his bank is asked (the first 15 minutes, then
  each hour, and once after the call for the last part), what happens when the bank says no,
  and that he cannot ask for or book a new call until he has paid. Sections 1.4, 2.2, 3.2,
  3.4, 4.2, 5 and 8.2 say where such a call differs from the others.
- **Host Agreement, draft of 10 December 2026** (its last draft took 9 December). The short
  version, a new section 4.12 (what such a call is), section 6.2 (each part is a card charge of
  its own, so the fixed part of the fee is taken for each: decision 18; the amounts for the six
  countries are in section 21.3, which points to 6.2) and a new section 8.7: Anna carries the
  risk, Connect does not pay in Ben's place (decision 11).
- **Terms of Service, draft of 8 December 2026.** One sentence of the short version: it said of
  every call that the card is held before it.
- **The words beside Ben's tick box** (`payAfterCardTermsWords`, part 2) were read against the
  new section 4a and say the same; they are unchanged, and so is their version.
- *The builder's choices:* the Host Agreement says "about an hour" as a description of how the
  Service works, not as a promise; it says that Anna accepts the risk each time she switches
  "available now" on, and that Connect is not obliged to collect what Ben owes in any other
  way. The Payment Terms give Ben a person to write to if he thinks the amount is wrong.
- **The Privacy Policy names the card's mark** (decision 10), in a draft of 8 December 2026.
  It had to wait for plan 86's draft of 7 December (pull request 281); that came onto main on
  6 December, so the sentences were written the same day, on top of it: section 2.3 (for such
  a call Stripe tells us the kind of the card and a mark of it, never the number), section 3
  (what it is used for, and that the Service does this by itself) and section 7 (kept with the
  record of that request). The questions for the lawyer are in section 48, point 7.
- *How it was tried:* the tests of the agreements (`src/legal`): every version has its text, no
  two versions of a document share a day, and the tests that name each document's newest
  version were brought up to these three. The three pages were read on the website.
- *Astra's check of the words (6 December 2026):* eight points, about sentences that were not
  exact. Taken, in the Payment Terms: the top of the document no longer says that every page
  shows "the exact amount" (for such a call it shows the price, since the amount depends on how
  long the two talk); the call ends "when the part it is in is over, about 2 minutes later",
  not "2 minutes later"; "if your bank refuses a payment", not "if a payment does not go
  through" (a hold that runs out is let go, and nothing is owed for it); where the call's
  record is incomplete, the bank is asked for the whole part and a person decides; the stop on
  new calls begins when the bank refuses and ends when the bank has agreed to his payment; a
  refund can be asked for only when at least one part was paid; a card without Stripe's mark is
  refused too. In the Host Agreement: "at most two" charges, since a part under 50 cents is
  not charged. *Not taken:* the sentence "You are charged nothing" on Anna's "Available now"
  screen. It is older than this plan and means that she pays nothing to take calls; the fee
  out of her share is said right under it and in the Host Agreement.

## CodeRabbit's reading of piece 1a (6 December 2026)

Five points. *Taken:*
- A request for a call that is paid for afterwards must name the words about the card it
  showed, and they must be the new ones. Before, a page that named none (the website, which
  gets its new page in part 2) would have been written down as agreed to words it never
  showed. Until part 2 the website cannot make such a request; the phone apps name the words.
- The phone's address answers a sending that is repeated with a request already made before
  it looks at the length, so a repeat is answered as it was made also when the switch was
  turned in between.
- The sentence here about a request sent just before the 10-minute line was wrong, and is
  corrected above.

*Not taken, and why:*
- "Save the switch and its note in the admin's record in one database step." Every switch on
  that page is saved the same way; changing one would make it the odd one out, and changing
  all of them is not this plan's.
- "A request already on her screen should end when the switch is turned off." It keeps its
  rules for the 2 minutes she has to answer. Calls that are running keep theirs for much
  longer, so ending these would stop almost nothing. The admin's page now says so.

## Astra's check of piece 1b (6 December 2026)

Nine points. *Taken:*
- Two helpers running at once could have asked the bank for the next hour right after the first
  15 minutes were held. The helper now looks at the call's end again before it asks.
- One helper could have written "the bank said no" while another was still waiting for the
  bank's yes. A try that is under way is now left alone.
- A helper that stopped between making the payment at Stripe and trying the card left a short
  call unpaid for good. The step after the call now goes on from there.
- A host could have answered a refund request in the few minutes in which the call's last part
  still waited to be asked for; that part would then have been charged in full. Her answer now
  waits until every part has been asked for ("Please answer in a few minutes").
- Two checks of the script were sharpened: a customer who comes 5 minutes late (held $20.00,
  taken $13.33), and fixed moments around the 150 seconds.

*Not taken, and why:*
- "When the call's record is incomplete, do not ask for the whole part." It stays: the bank is
  asked for the most the part can cost, as during the call, and the founder decides what is
  taken, as for any call with an incomplete record. Never more than the record gives.
- "Someone who left 5 seconds before the bank's check still counts as there." The 15 seconds
  are there for a connection that drops and comes back. If both really left, the call is ended
  2 minutes later and only the time they talked is taken.
- "Look again at who is in the call after the calendars are locked, before a left call is
  ended." Someone would have to come back, after more than 2 minutes away, in that same
  fraction of a second.

## CodeRabbit's reading of piece 1b (6 December 2026)

Ten points. *Taken:*
- When the bank's answer is not known (this helper got none in time, or another helper is
  asking at that very moment), nothing is written on the call. It keeps its end; a yes that
  still arrives in time gives it its time, and a no writes the reason. Before, a second helper
  that was only turned away could write "the bank said no" over a yes that was on its way.
- The helper looks at the call once more, just before it asks the bank: a call that was ended,
  cancelled or stopped a moment ago is not asked for, nor one whose time ran out while the
  helper was busy (that part is asked for after the call, for what was used).
- If an answer of Stripe's was lost and the record gives another amount at the repeat, the
  repeat is made as a new request for that amount, where Stripe would have refused it for good.

*Not taken, and why:*
- "A visit shorter than one second does not count as having come", and "such a visit should
  restart the 2 minutes": the call then simply runs to its end, as it did before this rule.
- "Write down why a yes that came too late gave no time": the call ends at its time, and the
  money for that part is held; no screen needs the reason.
- "Calls are paused across Connect in the same fraction of a second as time is given": one
  part more for one call, which is paid for like every part.
- "Look again at who is in the call after the calendars are locked" (Astra's point too): it
  needs someone to come back, after more than 2 minutes away, in that fraction of a second.
- "Two helpers settle the same part after the call at once while the record changes between
  them": two helpers, and a record that changes after it was final, in the same moment.

## Astra's check of piece 1c (6 December 2026)

Seven points. *Taken:*
- A request whose card form was open when the debt was written down, a kept time, and a
  member's booking that was carried on could still become a call. The stop is now asked in
  the shared check and under the member booking's locks, and a call now is looked at again
  when the host accepts.
- A card without Stripe's mark could not be told apart from one that owes: it is refused for
  a call now, like a card whose kind Stripe cannot tell.
- After he paid, his page could be told about another part of the call. It is now told about
  the payment he made, also once that is held or taken.
- The check of the host's money now also looks at her share of it.

*Not taken, and why:*
- "A record that was incomplete, then a refused card, then a late message that shows nothing
  was talked: he stays stopped for a debt of zero." Three rare things in a row. He can write
  to Connect. *(Corrected after CodeRabbit's reading: the founder's page has no button that
  closes such a payment. See "CodeRabbit's reading of piece 1c".)*
- "Journey 7 would also pass with the old rule that a call that is over cannot be paid for."
  The script's calls lie in a made-up future, and moving one into the real past would mean
  moving its whole record too.

The commit security check added one point, taken: from the bank's no during a call until the
call's record is final (a few minutes), he was not stopped yet. The stop now holds from the no.

## CodeRabbit's reading of piece 1c (6 December 2026)

Five points. *Taken:*
- The notification on Ben's phone about what he owes was written down and then never sent:
  the check before sending only knew a card that failed before a booked call. It now knows
  the debt of a call now too, stays his until the debt is paid, and leads to the call's
  page, where it is paid. Its sentence fits both: "Your card needs your attention for one of
  your calls."
- If Ben pressed "pay" in the very moment the helper wrote down what he owes, the amount
  written down and the amount made at Stripe could differ. The helper now writes nothing down
  in that moment and looks again on its next round.
- The lawyer's file said every part of a call is held in full during the call. The last part
  is not: when the call can get no more time anyway, the bank is asked once after the call,
  for the minutes used. The file now says so.
- "The two emails go out" is now "are queued": they are sent by the helper a moment later.

*Corrected, not built:*
- The plan said "the founder can close that payment" for the rare case of a debt that should
  not stand. That is not so: the founder's page lists only payments that are held, and has no
  button for a debt. **Not built, and why:** a button that lets Connect close a customer's
  debt means the host is not paid for that part either, and the founder's rule so far is that
  nothing is settled by hand. Whether such a button is wanted is the founder's to decide; it
  is on the list of questions for the founder. Until then a wrong debt can only be put right
  in the database by a developer.

## Astra's check of part 2 (6 December 2026)

Seven points. *Taken:*
- The receipt told Ben to pay on the call's page and gave him no way there. The results page
  now has a link, "Pay what you owe for this call", while a part is owed.
- "What you owe is worked out within a few minutes" stayed on his screen until he reloaded.
  The page now asks again by itself every 15 seconds while that sentence stands.
- "You have paid the $16.00" was said even when less was taken in the end. Once charged, the
  page names what was taken.
- After a reload near the end, the countdown stood for a moment without its reason. The page
  now hands the call screen how the call stands, so the line is right from the first look.
- Anna's sentence said she is "not paid for that call". When the first check went through and
  a later one failed, she is paid for the first part. The sentence now says so (decision 11).
- On her side of a request the price line said "You pay for the minutes you talk". It now
  says "The customer pays".

*Not taken, and why:*
- "Anna has 'Available now' open at the very moment the founder turns the switch on, and
  takes a request without having seen the two sentences." It can happen once, in the minute
  the switch is turned. The founder can turn it on while few hosts are on. (Taken after all,
  when CodeRabbit named it too: a host can keep that page open for hours, and the notice
  above the request is a few lines. See "CodeRabbit's reading of part 2", point 4.)

## CodeRabbit's reading of part 2 (6 December 2026)

Eight points, all marked minor. Five are taken, one is answered in part 3, two are not taken.

Taken:

1. **Anna's notice said the card is checked "after 15 minutes".** The bank is asked about two
   minutes before the first 15 minutes are over. The notice now says "shortly before the first
   15 minutes are over, and then shortly before each further hour is over."
2. **Anna's notice said "their account is paused until they pay".** Nothing is paused: he
   cannot ask for or book a new call. The notice now says that.
3. **Ben's point said "the call ends 2 minutes later".** The call ends when the part it is in
   is over, which is about two minutes after the bank's no and can be less. The point now
   says "the call ends when the part it is in is over, about 2 minutes later", as the Payment
   Terms of part 4 do.
4. **Anna had her "Available now" page open when the founder switched these calls on.** Her
   page was made before, so it had no notice, and a request for such a call still came in.
   The list of requests now shows the notice above such a request when the page itself did
   not show it.
5. **Ben stayed in the call until it ended after his bank's no, and saw only "This call has
   ended."** The step to pay came only after a reload by hand. When the room is over for a
   call that is paid for afterwards, the page is now read again once; it then shows that the
   amount is being worked out and, a little later, the step to pay.

Answered in part 3:

6. **A countdown with no reason when the screen could not reach the server.** Part 3 changes
   this for the website and the apps alike: no countdown is shown before the server has said
   why the call ends (see "Astra's check of part 3", point 2).

Not taken, and why:

7. **An older answer from joining could put the end back for a moment.** It needs Ben to join
   in the very seconds in which the call is given its next part, and the screen asks again
   15 seconds later and has the right end; at that moment the end is more than two minutes
   away, so nothing wrong is shown.
8. **Anna's page says only "This call has ended" in the minutes before the amount is written
   down.** She was told in the call why it ends, and the sentence with the amount is on her
   page of the call as soon as it is written down. A second notice for those minutes is not
   built.

## Astra's check of part 3 (6 December 2026)

Astra read part 3 and named five points. All five were taken; none needed a new rule.

1. **After a short call, Ben's page of the call stood still.** Ben talks for 8 minutes. His
   bank is asked only after the call. If it says no a few minutes later, his page still said
   "ended" until he reloaded it. Now the page of an ended call now keeps asking every 15
   seconds until his bank has answered, in the app and on the website (`settling` in
   `src/lib/call-page/gather.ts`).
2. **A countdown without its reason.** If the server's answers reached a phone late, the
   phone's own clock could begin the last 2 minutes before it knew why the call ends. Now the
   clock goes on counting up until the server has said why. The website's call screen had the
   same gap and got the same rule (`clockLine` in `mobile/src/lib/room-rules.ts`;
   `call-room.tsx`).
3. **Anna's home screen in the app** showed a waiting request as "15 minutes · $20.00", which
   is only the call's first part. It now reads "no fixed length, $20.00 per 15 minutes", as on
   her list of requests.
4. **The line under the clock was hidden in the minute before the start,** although both can
   already be in the call then. It now stands from the moment the room is entered, as on the
   website.
5. **Closing the card form while paying what he owes** said "Nothing is held", which is untrue
   when an earlier part of the call is held. It now says: "You closed the card form before the
   payment was made. The amount is still owed."

## CodeRabbit's reading of part 3 (6 December 2026)

CodeRabbit read part 3 (pull request 286) and made three points, all about the app's call
screen (`mobile/src/app/room/[id].tsx`). Two were taken, one not.

Taken:

1. **An old answer could put the end back** (its one "major" point). Three answers say when
   the call ends: the room, "where the call stands" and the entry pass. For a call that is
   paid for afterwards the end is taken as said, and the answers can arrive out of order.
   Example: Ben comes back to the screen, the app asks for the room and for where the call
   stands; meanwhile the next hour is approved. If the room's answer, asked before that,
   arrives last, his screen showed the old end, and with a dead connection for half a minute
   it would have shown the call as over. Now every answer carries the moment its question was
   put, and for such a call an answer to an older question than the one already followed is
   not used.
2. **The entry pass kept a later end for up to 15 seconds.** For such a call the pass's end
   was only followed when it was later. It is now taken as said, under the same order as
   point 1. (On the website a like point, point 7 of CodeRabbit's reading of part 2, was
   left as it is: there it needs a join in the very seconds a new part is given, and it
   corrects itself 15 seconds later. Here the fix was one line once point 1 was in.)

Not taken:

3. **For one round trip after coming back to the screen, the line under the clock can still
   give the older reason.** CodeRabbit called it "low value" itself: the next answer, asked at
   once, corrects it, and a countdown never runs without its reason anyway.

## How it is tried

- Unit tests for every rule (when the bank is asked, how far a call may run, when the slide
  goes off, who is refused).
- `scripts/pay-after-check.ts` on a private test database with Stripe's test mode: a short
  call paid after; a long call with two "yes" and then a "no"; a prepaid card; a card that
  owes, tried from a second account; paying what is owed lifts the pause and pays the host;
  a booked call 20 minutes away.
- The website in a browser and the apps on the test phones.
- Not possible on this computer: a real call's record of who was there (the video service's
  messages do not reach it), so the minutes are written by hand in the checks, as in the
  checks of today's calls.

### The walk by hand with the switch on (6 December 2026)

All four parts together, on a private test database with Stripe's test mode: the customer
on the iPhone simulator, the host on the website. The people are Anna (host), Ben and Eve
(customers).

1. Eve opens Anna's page on the phone. The box "Available now" has no length to choose, the
   price by the minute, and one button "Call now". The next screen has no "Length" row, the
   points of a call that is paid for afterwards, and its own tick-box words.
2. Eve gives Stripe's test card that can be saved and fails when it is charged. The same
   card still owed for an earlier test call of Ben's, and the request ended at once with
   "this card still owes for an earlier call now on Connect, so it cannot be used for
   another one until that is paid." (The rule of the card's mark, seen without planning it.)
3. Ben opens his call on the phone: "You owe $16.00 for this call", the three points, the
   button "Pay $16.00". He pays with a working test card: "You have paid the $16.00 you
   owed for this call. Thank you.", and the links "See the details" and "Report or block"
   are back.
4. Eve asks again; now it goes through. Anna's page shows "Look eve — no fixed length,
   $20.00 per 15 minutes" and she accepts. The phone goes to the call by itself: "The room
   is open. The call starts in 0:57."
5. In the call the phone shows "This call has run for 11:36" and the line about no fixed
   length and the price.
6. The helper asks the bank shortly before the first 15 minutes are over; the bank says no.
   Eve's phone: "This call ends at 12:43 AM: your card payment did not go through. You can
   pay after the call.", and in the last two minutes, in red, "This call ends in 1:55".
   Anna's page: "This call ends at 12:43 AM: the customer's payment did not go through."
7. After the call (13 minutes 14 seconds together) Eve's phone: "You owe $17.64 for this
   call". Anna's page: "Look eve's payment of $17.64 for this call did not go through. They
   cannot ask for or book a new call until they pay, and you are paid for it when they do.
   Connect does not pay it in their place."
8. Eve pays: "You have paid the $17.64 you owed for this call. Thank you." Anna's page has
   lost the sentence about the payment, and her results page shows the $17.64 as held on
   the customer's card.

Nothing had to be changed after the walk. Two things seen on the way, not changed:

- With the new drafts in, every signed-in person is asked once to accept the updated terms.
  That screen showed two boxes that read almost the same, "From 7 December 2026 a new
  version of the Terms of Service applies" and the same for 8 December, since two plans
  each added a draft of that document for the coming days. Before launch the lawyer's one
  version takes their place.
- The clocks could not be waited out for real: the test call was moved 12 minutes back in
  the test database (its times, the booking's, the calendar entries' and the payment's
  "covers from/until"), and the people's coming and going were written by hand.

## What is not in this plan, and why

- **One ID, one account.** The founder asked whether a passed ID check stops a second account.
  Not today: customers are only asked for an ID for a free call or by a host who wants verified
  customers, and the app keeps no ID number, birth date or picture, so it cannot tell that two
  accounts showed the same ID. The founder's answer (5 December 2026): "that is not good. we
  should have a way to make sure one ID is only linked to one account." That is decided and
  gets a plan of its own (plan 86), because it changes the ID check for everyone, hosts too,
  and what the app keeps about a person. In short: Stripe's result holds the ID's number, kind
  and country; the app would read the number once, keep only a scrambled mark made from it,
  and refuse a check whose mark another account already has. Asked of the founder on
  5 December 2026: must a customer pass the ID check before a first call now? The founder's
  answer: no. Until plan 86 is
  built, decision 10 here (the card's mark) is what keeps a paused customer from coming back.
  *Done by plan 86 itself (part 1, pull request 281, on main since 6 December 2026):* plan 86
  keeps an ID's mark on a deleted account for as long as there is a reason to (`heldAgainst`
  in `src/lib/safety/id-claims.ts`). The two reasons of this plan are in it as one question,
  `hasUnsettledPayAfter`: the customer owes for a call now, or a call now of his is not
  settled yet. Nothing is left to add here.
- **Reserving money before or during the call.** The builder proposed it twice (a reserve for
  the first 15 minutes when the host accepts; reserving ahead in steps). The founder chose
  charging afterwards with the three guards.

## Astra's check of the plan (5 December 2026)

Astra read the plan against the code and made ten points. All ten were right about the code,
and all were taken. None changes a decision of the founder's; they change how it is built, and
three choices of the builder's.

1. **Asking the bank at minute 30 is too late, and "more time" is the wrong tool.** By then the
   call's time is up and the room may already close. "More time" also needs the host's yes and
   reserves time still to come. *Taken:* a step of its own, 2 minutes before each stretch is
   over (decision 6).
2. **Thirty minutes on the clock can be fewer than thirty minutes together.** *Taken:* the
   bank is asked for the minutes both were there, and the final count decides what is taken.
3. **The step after the call does not exist yet.** Today's code waits for a planned end,
   refuses to ask the bank for an ended call, and takes only reserved money. *Taken:* written
   into part 1, with the refunds for a call that has several payments.
4. **Leaving out the reserve is not enough.** Four places would still stop a call without one.
   *Taken:* the mark on the call (part 1).
5. **The app's safety pause is the wrong pause for a debt.** It ends booked calls, pauses
   memberships, blocks paying and needs a person to lift it. *Taken:* a stop of its own on new
   calls, which lifts itself (decision 8). The builder added: calls already booked stay.
6. **The "2 minutes before a booked call" rule must reach both calendars and both screens.**
   *Taken:* parts 1 and 2.
7. **A member's included time does not pay for a call now today.** The plan had left that to be
   read later. *Taken:* said plainly in "What stays".
8. **This branch does not have plan 84 yet.** *Taken:* plan 84 comes first (the top of this
   file).
9. **The card guard promised more than it does.** A card of unknown kind got through, and the
   card's mark does not catch a phone wallet. *Taken:* unknown is refused (decision 9), and the
   mark is called what it is (decision 10).
10. **The extra fixed fees would come out of the host's share,** not Connect's, as the plan had
    said. *Taken:* corrected, and asked of the founder, who decided: the host pays, and is told
    beforehand (decision 18).

When Astra read the plan, the bank was asked every 30 minutes. The founder changed that
afterwards to a check after 15 minutes and then every hour. Astra's points 1 and 2 hold for it
in the same way.

## Astra's check of piece 1a (5 December 2026)

Astra read the code of piece 1a and made twelve points. The builder decided which to take.

*Taken (code):*
- The phone apps' sending without a length was let through to the request's key while the
  switch is off. It is refused at once again, as before.
- "Available now" could be slid on in the same moment a call was accepted. The 10-minute rule
  is now read under her calendar's lock.
- The "pay by hand" step on the call's page could still be reached for such a call. It is
  refused: there is nothing to pay before or during the call. (Paying a debt after the call
  comes with piece 1c.)
- The home page called such a call "waiting for its payment". It no longer does.

*Taken (the check script):* one clock for the journey that is answered on the real clock; the
helper's "leave this call alone" is tried with a time to pay by written in; a length that tells
rounding from cutting off; the free host's lengths; asking at the 10-minute line while her
slide is still on.

*Not taken, and why:*
- "Turning the switch should not end a request whose card is being entered." It ends, with a
  sentence, and the customer asks again. The switch is turned once, and turning it off must
  stop new calls of this kind at once.
- "Refuse her Accept inside the 10 minutes before a booked call." No rule of its own was added
  for this. What happens (corrected after CodeRabbit's reading): a request sent just before the
  10 minutes began ends when her slide goes off at the 10-minute line, like every waiting
  request of a host whose slide goes off, and Ben is told she is no longer available. Her page
  sends its sign of life every few seconds, so that is almost at once. If her "Accept" arrives
  before that, the call is started, and the 5-minute rule guards it.
- "Tell the customer on the page, before he presses, that something of his own starts within 10
  minutes." He is told the moment he presses, before he is asked for a card.

## No switch any more (6 December 2026)

The founder, on 6 December 2026: "we use the newer way. and make sure it takes effect. I don't
want me to have to need to tick the box. I don't want the old way. The app is not live yet.."

What changed:

- A call now with a host who charges is always the kind of this plan: no length, the card only
  checked when asking, nothing held when the host accepts, charged after the call for the
  minutes both were there. Nothing reads a switch for it (`payAfterFor` in
  `src/lib/booking/bookings.ts` only asks whether she charges).
- The tick box "A call now has no length and is paid for afterwards" is gone from the founder's
  page (/admin/reports), with its action.
- "Available now" goes off 10 minutes before a booked call for every host (decision 12). While
  the switch was off this rule slept.
- A host who does not charge keeps her lengths, as before: there is nothing to pay for
  afterwards. A request to her without a length is refused.

Not built, and why:

- **The older way's code is gone** (6 December 2026; the founder: "Yes, remove it"). The older
  way was a paid call now with a length: the price held when the host accepted, and 2 minutes to
  confirm a card. Removed: the try with the saved card at the moment a host accepts, the 2-minute
  time to pay by, the helper's exception that still tried a card after such a call's start, the
  one-hour pause after three refused cards in a row, the card sentence and the two money points
  a customer read before such a call, and the two emails about a hold that failed for a call
  now. The helper's steps about a price that is not held now look at booked calls only. Left
  in place, on purpose: everything a free call now needs (its lengths, its page, its emails),
  everything a booked call needs, and the columns in the database. The phone apps needed no
  change: they show what the server sends. See `docs/module-record.md`, "The older way of a paid
  call now is removed".
- **The column `call_now_pay_after`** stays in the table of switches, unread: taking a tick box
  away should not need a database step.
- **"Oldest app version" is not set by this change.** A copy of the app from before part 3 shows
  no button for such a call and a wrong clock to a host (see part 3). The apps are not in the
  stores; the founder's test phones need the current build.
