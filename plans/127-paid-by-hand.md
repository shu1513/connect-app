# Plan 127: "I paid it by hand" for a member's time that could not go back to the card

## For the founder: what this is

Mia is a member of Ana (host). Her month cost $60.00. $10.00 of it is owed back to Mia, and
Mia's bank sends the refund back (her card was closed). Since the change "A refund that can
never be paid" the app stops trying, puts Mia on your list "Owed by hand" (/admin/debts) and
emails you. You ask Mia how she wants the money and send her the $10.00 by bank transfer.

**Before.** Closing Mia's line on "Owed by hand" only ticked off your to-do. The membership
itself never learned that Mia was paid. So for ever: Mia's page said "$10.00 is to be paid back
to you ... Creator Blvd will write to you", her month stayed "closed" and never became
"finished", Mia could not delete her account, a take-back from Ana that waited for this
pay-back was never taken, and if Ana is paid in her own name she could never collect that
month.

**Now.** Mia's line on "Owed by hand" has two choices, and you must pick one:

- **I paid it by hand.** The membership books the $10.00 as paid back, Mia gets an email
  ("$10.00 paid back to you ... It could not go to your card, so Creator Blvd paid it another
  way"), and her page and receipt say the same. The month is finished if nothing else is open.
- **Nothing is owed.** The membership closes the $10.00 with nothing paid. Mia gets no email.
  Her page says "$10.00 was to be paid back to you. Creator Blvd closed this on ... with nothing
  paid: it is not owed any more. If that is wrong, write to ...", and her receipt lists it as
  "Closed with nothing paid: $10.00", not as paid back. The month is finished the same way.

Either way it happens once, however often the button is pressed, and your note is kept. The
app moves no money for it. Every other line on that list (a tip's or a contribution's refund
that failed, money to send to a host) closes with a note as before; nothing changed there.

## What "Nothing is owed" does to the month's books (my choice)

A month's money is always in one of six places: free, set aside, used, expired, to be paid
back, paid back. The $10.00 sits in "to be paid back", and the month cannot finish while
anything is there. If nothing is owed to Mia after all, the money has to leave that place.

I chose: **it moves to "paid back", exactly as for a payment by hand, and only the words and
the records differ.** Reasons:

- There is no better place. It is not Ana's earning (it was time Mia could not use), so it
  must not go to "expired", which Ana collects. It is not time Mia can still book, so it is not
  "free". A seventh place for one rare case would touch every sum in the membership code.
- The usual reason nothing is owed is that Mia has the money already (the refund reached her
  after all). Then "paid back" is simply true.
- What is said is kept honest: the line is marked "not owed", the member never reads "paid
  back" for it, her receipt shows it apart, and no "paid by hand" line is written into the
  books (no money moved; your note is in the record of your actions).

One consequence to know: a take-back from the host that waited for this pay-back (time given
back after the host had collected) is then taken, as after a payment, and its notice to the
host says that Creator Blvd gave the member the money back. If that is not so and you think
the host should not pay, settle that take-back by hand on its own page.

## Bank disputes, and one case where the button says no (my choices)

- **The month's payment is disputed at Mia's bank right now**, or a message from Stripe about
  a dispute has arrived and is not handled yet. Neither choice is taken: the bank decides who
  gets the money. Close the line when the dispute is over.
- **The dispute was lost.** That month is over for good and nothing moves its money any more
  (the rule every other step keeps for such a month). Either choice then closes your to-do
  with your note and changes nothing in the month. Should the bank decide the other way
  later, the pay-back is owed again and the app opens your line again by itself, with your
  earlier note shown on it, so that nobody pays a second time.
- **Ana is paid in her own name, and Stripe refused this refund outright** (it can only happen
  to a second pay-back of the same month, after the first one failed). Then nothing was taken
  out of Ana's own Stripe account for it: the money is still with Ana. Booking it would finish
  the month and let Ana collect money that is Mia's. Both choices are refused, and the line
  stays open. See "Not built".

## What is built

- `membership_refunds.by_hand` (migration 0124): empty, "paid" or "not_owed". Only a line that
  is done, was stopped and has no Stripe refund number can carry it.
- `payBackClosedByHand` (`src/lib/membership/months.ts`): the one movement, with the month
  locked: the line is done, the money moves from "to be paid back" to "paid back", and a
  payment by hand gets a line in the books with the founder's note.
- `closeStoppedByHand` (`src/lib/membership/payback.ts`): locks the month, says no in the three
  cases above, books it, queues the member's email for a payment, and calls `finishIfSettled`.
- `closeOwedByHand` (`src/lib/disputes/owed-by-hand.ts`): for a line whose key is
  "refund_failed:pay-back:<line id>:<person id>" it needs the choice and runs the step above
  in the same database step as closing the line. Once only: a closed line changes nothing.
- The founder's list shows the two choices on such a line, and which membership and month the
  line is about ("Membership with Ana, month 2."), so that two lines of the same amount to the
  same member are not mixed up; the founder's email about a stopped pay-back says how to close
  it.
- `reopenForStoppedPayBacks`: a line closed while its month was lost to a dispute is opened
  again when the bank decides the other way (`recordMonthDispute`).
- What a bank is told in a dispute counts as "refunded to the card" only what Stripe paid to
  the card.
- The member's sentences (`MEMBER_WORDS.payBack`, `receiptPlaces`), the email, and the call's
  page ("paid back to you another way", never "to your card").
- The phone apps need no change: they are sent these sentences by the server, and the line's
  state stays "paid", one of the four the apps know.

## Not built, and why

- **Taking the money out of the own Stripe account of a host paid in her own name, for a
  pay-back Stripe refused outright.** It needs a new step that moves money at Stripe (a
  reversal on the host's account), with the same care as every other money step. That is a
  rule about a host's money, so it is the founder's to decide, and it is rare twice over: no
  host is paid in her own name on the live site yet, and it needs two pay-backs in one month
  with the first one failing at the bank. Until then such a line stays open, as before this
  plan.
- **A way to open a closed line again.** A wrong press is put right by hand: the member's page
  names the address to write to, and the note and the record of the founder's actions show
  what was pressed.
- **The founder's refund page** still says "its money was paid back to the member's card" right
  after a give-back. That sentence is written at the moment of the give-back, long before any
  of this.

## Which points are whose

The founder's (the request): the button, that it books the pay-back with the month locked and
finishes the month, the clear choice between the two, that the member's page and receipt do
not say "to your card", that tips and contributions stay as they are.

Mine: what "Nothing is owed" does to the books; what happens with a bank dispute, and the
refusal for a host paid in her own name; that the member gets an
email for a payment by hand and none for "nothing is owed"; the member's sentences; that the
receipt shows "Closed with nothing paid" apart; that a payment by hand is written into the
month's books as a refund line without a Stripe number.
