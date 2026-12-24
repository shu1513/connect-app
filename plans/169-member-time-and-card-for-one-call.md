# Plan 169: the last minutes of a membership, with the rest paid by card

**Status:** a plan only, written on 23 December 2026 by Fable, from the code on `main` after pull request 598.
Nothing is built. It changes a money rule of the rulebook (`plans/19-memberships.md`), so the rulebook is changed
and checked first, as that plan says, and only then is anything built.

**NOT READY (Astra, 23 December 2026).** The section "How it is built" rests on a claim that is wrong: a call
can NOT carry a member's payment and a card payment for its booked time. See "Astra's check" at the end, and
"The ways forward", which wait for the founder.

## What the founder asked for

> "if a member only has 10 minutes left, and the minimum requirement to book the host is 15 minutes, I think the
> member should have the option to use their minutes and the difference of the minutes just pay regularly, but
> this would come in as a request."

## What happens today

Sam is a member of Emma. Emma's shortest call is 15 minutes. Sam has 10 minutes of his month left.

- On Emma's page, the box "Your membership" tells Sam: "The time you have left does not cover a call with Emma.
  You can still ask for one the ordinary way below, at the regular price."
- So Sam can only book Emma at the full regular price, and his 10 minutes expire when his month ends. Emma is
  paid for them (rulebook, "Unused time").
- His home page has no line for Emma in "Your member time": a line is drawn only when one of her lengths still
  fits (`memberTimeOf`, `src/lib/home/gather.ts`).
- The only other use of such a rest is extra time during a call that was booked from the membership, and only
  when the rest covers the whole extra time (rulebook, "The arithmetic": "One request is never split between the
  two").

## For the founder: what changes

Emma's regular price is $20.00 for 15 minutes. Sam's member price is $15.00 for 15 minutes, so his 10 minutes are
$10.00 of his month.

- **Sam's box on Emma's page offers her shortest call.** In place of today's sentence:
  "15 minutes: your 10 minutes + $6.67". He picks a time and presses "Send request".
- **It is a request.** Emma accepts or not, like any request. Skipping her answer stays what it is today: only for
  a call that member time pays in full (the founder, 17 November 2026).
- **What Sam pays.** His 10 minutes are used. The missing 5 minutes go on his card at Emma's regular price:
  5 minutes of $20.00 for 15 minutes is $6.67.
- **Emma says no, or does not answer.** Sam keeps his 10 minutes, and nothing is charged.
- **The call must end before Sam's month ends,** like every call from a membership.
- **His home page shows the line** "Emma · 10 minutes left until Jan 14" with "Book", because there is now
  something he can do with it.
- **Emma sees an ordinary request** in "Requests for you", with the two parts named: "15 min · 10 min member time
  + $6.67".
- **The phone apps** do the same.

## Which points are whose

The founder's: a member whose time is shorter than the host's shortest call can use it and pay the difference;
the difference is paid "regularly"; it comes in as a request.

Mine, not yet confirmed (each can be changed before building):

1. **Only when nothing fits.** The offer is there only while his time left covers none of her lengths. A member
   with 45 minutes left books 15, 30 or 45 minutes as today, without her answer.
2. **Only her shortest call.** With 10 minutes left he can ask for 15 minutes, not for 60. Otherwise a small rest
   would become a way to ask for any call with a discount, and the row a host reads would need explaining.
3. **The missing minutes cost the regular price,** as I read "pay regularly". (Extra time that a member adds
   during a call and pays by card costs the member price today. If the founder wants the member price here too,
   one line of this plan changes: $5.00 in place of $6.67.)
4. **All of the rest is used.** Not "5 of his 10 minutes": whatever his month has left goes into the call, and
   the card pays for the minutes it does not cover.
5. **He sees the times a member sees,** her hours "for members only" included: he is a member.
6. **One such request at a time** for one membership. His minutes are not set aside while the request waits;
   they are taken at Emma's yes. With one request at a time, two requests cannot count on the same minutes.
7. **If his minutes are gone at her yes** (the month ended, his membership was paused, or he used them as extra
   time in another call), the request ends and Emma reads that it can no longer be accepted. Nothing is charged.
8. **No offer when a part is under 50 cents.** Stripe takes no payment under 50 cents, and the rulebook does not
   use an amount under 50 cents either.

## How it is built

The pieces exist. A call can already carry two payments of two kinds: a member's call (`member_call`, from the
month's money) and extra time paid by card on that same call (`card`), each with the minutes it covers
(`covers_from`, `covers_until`) and each following the rules of its own kind (rulebook, "How it is built",
"Card payments of the same call"). This plan makes such a pair at the booking, where today it can only come
about during the call.

- **The rule** (`src/lib/membership/rules.ts`, plain and tested): from the month's free money, the member price,
  the regular price and her shortest length, either "no" or the two parts: the minutes and cents the month
  gives, and the minutes and cents the card pays (`bookedTotalCents` for the card's minutes).
- **The request** (`src/lib/booking/bookings.ts`, `askForCall`): an ordinary request (`source` "customer") that
  also names the month (`month_id`) and what the month is to give. One new column on `bookings` for the month's
  cents; one small migration. Its `totalCents` is the card's part. Its card step is the ordinary one, for the
  card's part alone.
- **Her yes** (`acceptInStep`): in the one step that makes the call, with the membership and the month locked in
  the rulebook's order, the month's part is set aside as `bookAsMember` does it (`member_call`, covering the first
  minutes of the call) and the card's payment is made as for any accepted request (covering the rest). If the
  month cannot give its part any more, the step is refused and the request ends.
- **After the call, cancelling, refunds, a host who was late:** nothing new. Each payment is treated by the
  rules of its kind, for the minutes it covers, as the two payments of a member's call with paid extra time are
  today. The fee: the month's part by the month's fee (no second 30 cents), the card's part 4.9% plus 30 cents.
- **Emma's page for a member** (`src/lib/membership/book.ts`, `src/app/h/[handle]/page.tsx`): the offer in place
  of today's sentence, with the member's times for her shortest length, ending before the month ends and
  starting no sooner than a card booking may.
- **The home page** (`memberTimeOf`): a line also when this offer is possible.
- **The lists and pages that show a request** (hers and his, the request's own page, the emails that exist): the
  two parts wherever a price is shown. No new email.
- **Phone apps:** the same offer on the host's screen and the two parts on a request, in a second pull request
  after the website's. Where the apps' switch does not let the app take a payment, the offer is not shown, as
  for every booking with a card.

## What is not built, and why

- **Extra time during a call stays unsplit.** It is paid from the month when the month covers all of it, and
  otherwise by card in full. In the last minute and a half of a call there is no room for a second sum to read.
- **Any length with a rest.** Only her shortest call (point 2).
- **Carrying minutes into the next month.** The founder decided against it (17 November 2026).
- **A shorter call than her shortest.** Her lengths are hers.
- **Setting the minutes aside while the request waits.** It would be a new place where a month's money can be,
  for a wait of at most a day (point 6).

## For the lawyer

The membership terms say how member time is used and that unused time expires. A call paid partly from member
time and partly by card is a new way to pay, and the payment terms should name it in one sentence. To be added
to `docs/for-the-lawyer.md` in the change that builds this.

## Open for the founder

- Point 3: the regular price ($6.67 in the example) or the member price ($5.00) for the missing minutes.
- Points 1, 2 and 5 to 8 stand as written unless the founder says otherwise.

## How it will be checked

- The rule, in tests: the two parts for a rest of 10 minutes, nothing when a length fits, nothing when a part is
  under 50 cents, the cents exact.
- A check script on a check database, through the real pages: Sam with 10 minutes sees the offer, sends the
  request, Emma accepts, the call has its two payments with the right minutes and cents, the month's free money
  is zero; then each ending: she declines (his minutes are still there), no answer, his cancelling, her
  cancelling, the minutes gone before her yes.
- The membership checks that exist (`membership-check`, `member-calls-check`, `membership-journey-check`,
  `home-check`, `app-home-check`) still pass.

## Astra's check (23 December 2026): not ready

Astra (GPT-6.3 Astra) read this plan against the rulebook and the code. Twelve findings; the first one, which I
then read in the code myself, takes away what "How it is built" stands on.

1. **The database allows one payment for a call's booked time.** `payments_own_call_uq` (`src/db/schema.ts`) lets
   a call have a single payment without an extension, and `createPaymentForCall` (`payments/hold.ts`) makes it for
   the whole booked time. The pair that exists today is a call's own payment plus a payment for EXTRA time (an
   extension). A booked call split into a member's part and a card's part is a new shape, not a reuse. As written,
   the card would even be held for the whole regular price.
2. **The room could open without the card's money:** the pass for the room and the call page read the call's one
   own payment (`ownPaymentOf`, `paymentBlocksJoin`, `enterCall`, `gatherCallPage`).
3. **Cancelling decides from one payment** (`cancelCallWith`, `settleCancelledMemberIn`, `settleCancelledCalls`):
   member money could stay set aside for good, or a late-cancelling charge could depend on which row was read.
4. **A card that fails** cancels the call as the app's own step (`cancelUnpaidAtCutoff`); the member's part would
   then come back as "because of the host" and be paid back to the member at Emma's cost.
5. **Moving a call** (`booking/move-call.ts`) can cross the month's end or the card's deadline and rewrites one
   payment for the whole call.
6. **"All of the rest is used" can overcharge:** $10.99 at $15.00 for 15 minutes still covers 10 minutes, so the
   card pays 5 minutes and 99 cents are paid twice; and 99 cents passes the 50-cent rule while it buys no minute.
7. **A host who comes late** is paid by the minutes she was there, per payment (`owedFor`): being there for the
   card's last minutes only would cost Sam more than being there for the member's first minutes.
8. **Points 6 and 7 leak:** several requests can stand at the card step at once, a refusal thrown at her yes is
   rolled back and ends nothing, and time that comes back while Sam waits could have paid the whole call.
9. **Two clocks:** a month whose money is only held (its first 72 hours) cannot give its part yet, and her yes
   may come five minutes before the start while a card may be held until the start.
10. **Extra time during such a call:** which card and which price (`membershipForMoreTime`, `wayFor`).
11. **Refund requests, the founder's review, disputes:** deadlines, the words that say which part is decided, and
    the booked start a bank is told (`payments/take.ts`, `refunds/requests.ts`, `disputes/evidence.ts`).
12. **Point 5 (members-only hours for a request) contradicts the rulebook,** which keeps an ordinary request to
    general hours (rows 36 to 38). It would need the founder's own word.

Astra's last line: "not ready".

## The ways forward (for the founder; nothing chosen)

- **A. As the founder said it: a request, the missing minutes at the regular price.** It needs the new shape of
  finding 1 and a rule for each of findings 2 to 11. That is a piece of the size of "member calls" (plan 21),
  with its own rounds of checking. It is the only way that keeps both of the founder's points.
- **B. A smaller way, mine, not checked by Astra: Sam buys the missing minutes into his month, in the step that
  books.** He presses "Book", his card pays the missing 5 minutes at his MEMBER price ($5.00), and the call is an
  ordinary member's call of 15 minutes with its one payment. Everything after the booking (the room, cancelling,
  moving, a late host, refunds, disputes) then works as it does today. It differs from what the founder said in
  two ways: Emma is not asked (it is a member's booking), and the price is the member price. New would be: a
  second, small payment into a month, taken in the booking step the way a held month's money is taken at the
  first booking (`paying`, plan 21), and what it means for the month's total, the fee and room.
- **C. Leave it as it is today.** A rest shorter than her shortest call expires, and the page says so.
