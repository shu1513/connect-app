# Plan 121: saved cards

**Status:** the founder said "Yes, build both" on 14 December 2026 (this plan and plan 122,
booking on the calendar). It is built in rounds; "What is built, round by round" below says
what each round holds and what is left out. Astra checked the plan against the code on 14
December (see the end); every point it found is answered in the plan.

## What is built, round by round

**Round 1 (the server and the website, booked calls and kept times).** The record of saved
cards; a card typed for a call is saved; the next call uses it with nothing typed; "Change";
the page "Your cards" (list, "Use first", "Remove"); a removed or expired card is deleted at
Stripe once nothing needs it; the new wording with no tick box; new drafts of the Payment
Terms and the Privacy Policy.

Decided in this round, by me:

- **Decision 3b:** the long sentence stands under "Card terms". In view, under a new card,
  one grey line: "Your card is saved for your next calls." With a saved card there is no
  extra line. (The founder's rule: nothing is repeated, and what costs money stays in view.
  The money line above the card says what is held and charged.)
- **No "Add a card" on "Your cards".** A card is added by asking for a call ("Change", then
  "Use a new card"). A button there would need limits of its own against trying out stolen
  numbers, and nobody asked for it. So every saved card has gone through a booking's card
  step, and the rule "a call's card never becomes a membership's" holds without new code.
- **No email when a card is added or removed** (decision 8 is dropped). A card is only added
  while Sam asks for a call, and that request already emails him.
- **A bank that renews a card.** No message from Stripe is waited for. When a saved card
  looks expired, Stripe is asked once; if the bank renewed it, the new date is written down
  and the card is offered.

**Astra's review of round 1 (14 December).** No way was found to ask with a card that is not
the customer's, to delete a card a request or call still needs, or to break a hold. Taken:

- A card that has left the list is used for nothing new, also when someone hands its id to
  Stripe by hand in place of typing a card (`leftACardList`, at the card step).
- A card leaves the list for its date only on Stripe's own word. If Stripe cannot be asked
  just then, the card waits for the helper's next round.
- A paid request that names no wording version is refused, not let through.
- The message about a proposed time no longer says "card details … are removed" for a card
  that stays in the account.
- In the box: choosing another card starts a new try (a request begun with a typed card is
  not gone on with for a saved one); a failure on the way to Stripe gives the button back;
  pressing times quickly always ends with the box of the time pressed last.

Not taken: asking Stripe, at every request, whether a saved card is still there. A card only
leaves Stripe through Connect's own steps, which write it down first. If one ever did go
missing, the hold would fail and the customer would be asked for a card on the call's page,
as for any card a bank refuses.

**CodeRabbit's review of round 1 (14 December):** eleven small points, none about money going
wrong. Taken:

- A newer copy of a card only takes the older copy's place when it finds a place itself.
- A card leaves the list for its date only while it still carries the date Stripe was asked
  about (a renewal written down in the same moment stands).
- A card is marked as deleted only after Stripe has deleted it. Trying this showed that Stripe
  names no code when a card is deleted a second time; the step now asks Stripe whether the card
  still hangs on a customer, and a card that is gone already is fine.
- The helper's pass over the cards works in no fixed order and stops after 20 seconds, so a
  few cards that cannot be dealt with never keep the others, or the helper's other work, waiting.
- "Use first" is not said for a card that has expired meanwhile.
- When a request ends because Sam is already taken at that time, the card he typed is in his
  cards all the same.
- The box shows the server's "no" for the time pressed last, also when that time has just
  left the list.
- The lawyer file named the wrong section of the Privacy Policy.

Not taken, and why:

- Telling Sam "sent, but your card was not saved" when his list filled up in another window
  between opening the box and pressing the button. The box does not offer to type a card when
  the list is full; the case needs two windows at once, and the card is then simply typed again
  next time.
- Counting a card that looks expired as taking a place, so the list can never reach six. It
  can only reach six if a bank renews an old card right after a new one was added. Six cards
  harm nobody.

**Astra's review of round 2, the phone apps (14 December):** three points, all about what the
box does after a card fails. All taken:

- A request that was begun on one price is not gone on with after Maya changed her price or
  her rule: what the box shows then is for a new request. (The website's box got the same guard.)
- The box only stays for another try when the server itself said that the request still waits
  for its card. When the server could not be asked, the card may be saved all the same, so the
  request's own screen takes over and no second card is typed.
- When Stripe cannot be set up for the card field, the box says so and offers "Try again".

**CodeRabbit's review of round 2 (15 December):** two small points, both taken.

- A note changed after a refused card: the next press used to go on with the request that was
  begun, and Maya would have read the old note. A changed note now makes a new request, in the
  apps and on the website.
- In the apps a screen reader said "undefined is under the times" after a time was touched. It
  now says "The request is under the times."

**Left for the next rounds, and why:**

- **A call now with a saved card** (decisions 13 and 14). It needs the bank check in the
  background and wording of its own. Until then "Call now" keeps its page and its tick box,
  and the card typed there is kept for that call only, as its words say.
- **A card that could not be held** (point 8): the call's page still asks for a card to be
  typed. That card is kept for that call only, as its words say.

**Round 2, the phone apps (14 December).** Built: the box on the host's screen with the saved
cards or Stripe's card field and no tick box, one press for a saved card, the screen "Your
cards" under "Account", and three addresses for the apps (`GET /api/app/cards`,
`POST /api/app/cards/[id]/first` and `…/remove`). The app's request carries `savedCardId`.
The details are in `plans/122-book-on-the-calendar.md`, part 2.

## For the founder: what this is

Today Sam types his card for every call he asks for. Connect keeps that card for the one call
and deletes it when the call is over.

With this plan the card Sam types is **kept in his account**. The next time he asks for a call
he types nothing: the page shows "Visa ending 4242" and he presses "Request to book". He has a
page "Your cards" where he can add a card, remove one, and choose which is used first.

There is **no tick box**, as at Amazon. One sentence above the button says what pressing it
allows.

### What Sam sees

**1. His first paid call.** The booking step ("Call with Maya") has no tick box any more. He
presses "Continue to card details" and comes to the card page:

> **Your card**
> Nothing is charged now.
>
> [ the card field ]
>
> By pressing "Request to book" you allow Creator Blvd to save this card for your future calls
> and to charge up to $50.00 after the call. You can remove the card at any time in Your cards.
>
> ▸ Card terms
>
> [ Request to book ]

**2. Every call after that.** There is no card page. The booking step shows his card and the
sentence, and the one button sends the request:

> Visa ending 4242 · Change
>
> By pressing "Request to book" you allow Creator Blvd to charge your Visa ending 4242 up to
> $50.00 after the call.
>
> ▸ Card terms
>
> [ Request to book ]

**3. "Change".** A short list opens in place: his other saved cards, and "Use a new card". A
new card is typed on the card page as in point 1, and is saved too.

**4. "Your cards", in his account.**

> **Your cards**
> Visa ending 4242 · expires 08/29 · used first · Remove
> Mastercard ending 5454 · expires 01/28 · Use first · Remove
> [ Add a card ]

**5. Removing a card always works.** The card leaves the list at once and is never used for a
new call. If a request or a booked call still depends on it, Sam is told so: "This card is
still used for your call with Maya on Dec 15. It is deleted after that call." It is deleted at
Stripe as soon as nothing needs it. (Amazon refuses to remove such a card. This is kinder, and
it is what Connect already does with a card today.)

**6. A call now** uses the card that is used first, without a card page. In place of its long
tick box it gets a sentence of its own above the button: "By pressing "Call now" you allow
Creator Blvd to charge your Visa ending 4242 $1.33 a minute for the time you are both in the
call." The rest is under "Card terms". A prepaid card cannot pay for a call now (that rule
exists today); the page says so before he asks, and offers his other cards or a new one.

**7. A time Maya keeps for Sam:** one button, "Book the call", in place of "Save card and book
the call".

**8. If a card cannot be held** (no money, blocked, expired), Sam gets the email of today. The
call's page then offers his other saved cards and "Use a new card". A new card typed there is
saved to his cards as well, with the same sentence. (Only for a call asked for after this
change. For an older call the card typed there is kept for that call only, as he was told.)

**9. An expired card** is shown as "expired" and is not offered for a call.

**10. Email.** Sam gets a short email when a card is added to his account and when one is
removed. So a person who got into his account cannot add or swap a card unnoticed.

**11. If something changed while he was looking.** Sam's request always uses exactly the card
the page showed him. If that card was removed or expired in the meantime (in another window,
say), nothing is sent and he reads: "That card is no longer in your account. Choose another."

The phone apps show the same, in a second part.

## The founder's words (14 December 2026)

- "I do want an option (which is checked automatically) to save the customer's credit card so
  he doesn't have to enter his credit card information each time he books a call, also he can
  switch or remove credit cards on file."
- After a look at how Amazon does it: "if amazon doesn't have the tick box, can we also not use
  it? would it be ok with Stripe if we do that?"
- "yes, write the plan."

## Decisions

The founder's:

1. A card is kept on file for the next calls.
2. Sam can switch and remove cards.
3. No tick box.

3a. **The card page says little (the founder, 14 December, on seeing the samples).** Its
    first line, "Almost there: enter your card to send the request.", is removed altogether
    (built at once, plans/120, decision 21). The sentence "If Maya accepts the call, $50.00 is
    held…" is not said again there: it stood on the page before.
3b. **Open, asked by the founder the same day:** whether the long sentence 'By pressing
    "Request to book" you allow…' can move under "Card terms", and whether "Nothing is charged
    now." can go as well. My answer: the long sentence can move, and one short grey line
    should stay in view, "Nothing is charged now. Your card is saved for your next calls.",
    because pressing "Request to book" does not tell a person that his card is kept, and with
    no tick box that line is what shows he was told. The founder has not chosen. Until then
    the picture of point 1 above is the older one.

Mine, and the founder has not confirmed them:

4. **Up to 5 cards** in one account.
5. **The card saved last is the one used first**, until Sam chooses another.
6. **The same card typed twice is kept once** (Stripe gives every card a mark; the number never
   reaches Connect).
7. **Removing always works** (point 5 above), in place of Amazon's refusal.
8. **An email when a card is added or removed** (point 10).
9. **An expired card is deleted by itself** once nothing depends on it.
10. **A card is kept until Sam removes it, it expires, or his account is closed.** No other
    time limit. (A question for the lawyer, below.)
11. **Only calls use saved cards** in this plan: a booked call, a call now, a kept time, more
    time during a call, and a failed card put right. Memberships, contributions and tips keep
    their own card forms (see "Not in this plan").
12. **The words.** The two sentences above the button, in points 1 and 2, and the one for a
    call now in point 6. The line "Your card is kept by Stripe for this booking only" goes,
    because it would be untrue. The emails that say "your card details have been removed"
    (a request that was declined, not answered, or passed over) say only "Nothing was
    charged." for a request made after this change.
13. **A call now has no tick box either.** Its tick box of today is long, because the amount
    is open: the call has no fixed length. Without a box the sentence names the price by the
    minute, and "Card terms" holds the rest. The lawyer is asked about this one in particular.
14. **A call now still checks the card when Sam asks** (the founder's decision 3 in plan 85:
    "his card is checked"). With a saved card Stripe is asked again in the background whether
    the card is good, and Sam types nothing. If the bank says no, or wants Sam to approve
    something, he reads "This card could not be checked. Choose another card." The founder
    may drop this check; then a card that died since it was saved is only noticed during the
    call.
15. **The moment of agreement.** Today the tick is recorded when the booking step is sent.
    With no tick, the agreement is the press on "Request to book": on the card page for a
    first card, on the booking step for a saved card. That moment and the wording version are
    recorded there.

## What the rules of Stripe ask, and how this plan meets them

Read on Stripe's own pages (docs.stripe.com/payments/save-and-reuse, "Compliance", and
/payments/save-customer-payment-methods, last section):

- Stripe asks that we say how the card is saved and used. Here that is the sentence above the
  button, "Card terms", and the Payment Terms.
- Stripe asks that the customer agrees. A tick box is Stripe's example; a sentence on our own
  page is named as another way. Here it is the press on "Request to book" under that sentence.
- For a charge while he is away, Stripe asks that he agrees to it and is told when it comes and
  how the amount is set. Here: "…to charge up to $50.00 after the call", with the rest under
  "Card terms" and in the Payment Terms.
- Stripe asks that we keep a record of his agreement. Here: the version of the wording and the
  moment, saved with every request.

Stripe leaves the law and the card companies' rules to us. Visa's rule, as payment companies
describe it, is the same idea: agreement before a card is stored, and being told how it is
used. Its own rulebook was not read.

## What stays as it is

- The card number never reaches Connect. It is typed into Stripe's form and stays at Stripe.
  Connect keeps the card's brand, its last 4 digits, its expiry month, its kind (credit, debit,
  prepaid) and Stripe's mark for it.
- When money is held (48 hours before the call, or immediately if the call is sooner), what is
  charged after the call, the fee, cancelling, refunds, disputes: unchanged.
- If Sam's bank wants him to approve a hold himself, the call's page says "Approve with your
  bank", as today (plan 65).
- **A request made before this change keeps its promise.** Its card was saved under the words
  "the card is removed once the call is over", and it is removed then, as today. It does not
  appear in "Your cards".
- When an account is closed, every card of it is deleted at Stripe. (When this plan was written
  that was true only for an account its owner deleted, 29 days later. Since 15 December 2026 the
  helper's pass over saved cards does it for every closed account, also one closed by staff: the
  cards leave the list at its next round, and each is deleted at Stripe once no request or call
  names it.)

## What can go wrong, said plainly

- **Someone gets into Sam's account.** Today that person would still need Sam's card. With a
  saved card they can ask for a call on it. What stands against it: a request for a booked
  call sends Sam an email at once; adding or removing a card sends one too; the money is only
  held, and is charged after a call that took place; and Sam can dispute a charge with his
  bank. Connect carries the cost of such a dispute as with any other (plan 47). A call now
  sends Sam no email when it is asked for (only the host gets one today), so there the guard
  is weaker. Not changed in this plan.
- **Sam forgets that his card is saved.** The sentence says so at the moment he saves it, and
  "Your cards" is one press from his account page.
- **The United Kingdom and Europe.** The rules on permission are stricter there, and a ticked
  box or a sentence may not be enough. The lawyer is asked (below). The plan keeps the
  decision "is this card saved?" in one place, so that a tick box for those countries can be
  added later without rebuilding.
- **The 14-day right to cancel (United Kingdom and Europe).** Today's tick box also carries
  "I ask for the call as booked and know that the right ends once the call has taken place".
  Without a tick box that sentence moves under "Card terms". Whether that is enough is a
  question for the lawyer.

## What gets built

### Part 1: the server and the website

**The record.** A new table `saved_cards`: whose card, Stripe's id of it, brand, last 4 digits,
expiry, kind, Stripe's mark, whether it is used first, which wording it was saved under and
when, when Sam removed it, and when it was deleted at Stripe. One migration.

**Saving.** The card step works as today (Stripe's "SetupIntent" for the person's Stripe
customer, which exists). When the card is saved, a row is written. Stripe is told that Sam
agreed to see this card again (`allow_redisplay: "always"`, the way Stripe's page names for an
agreement collected outside its own tick box).

**The same card typed twice.** Stripe makes a new copy every time a card is typed, with the
same mark (the mark stands for the card's number). If a card with that mark is already in
Sam's list, the copy typed now takes its place in the list: it is the newer one, and may carry
a new expiry date after his bank renewed the card. The older copy is treated like a card Sam
removed: nothing new uses it, and it is deleted once no request or call depends on it. So the
list shows the card once, and a copy that a call still needs is never deleted.

**Using.** Asking for a call with a saved card skips the card stage: the request is sent at
once (a kept time is booked at once). The booking names the card as it does today
(`stripe_payment_method_id`), so everything after that point (the hold, more time, the charge,
the "Approve with your bank" step) runs on the code of today.

The request carries the id of the card the page showed. Under the lock that every step on a
card takes today (`lockCard`), the server looks once more: the card must be Sam's, in his list
and not expired. Otherwise nothing is made (point 11). Removing a card takes the same lock, so
one of the two always comes first and the other sees the result.

**What the card step did besides asking for a card, and where it goes.** With a saved card
there is no card step, so each of its jobs is named here:

- The limits of today stay as they are, each for its own kind: 20 paid requests a day for
  booked calls, 10 tries a day for a call now, and 5 open card steps (only steps that wait for
  a card). A request with a saved card counts like one with a typed card. For a call now, a
  try whose bank check failed (decision 14) counts as a try.
- Every rule of asking (the time is still open, not too close, neither person paused or
  blocked) is checked in the one step that makes the request, under the locks of today. There
  is no second moment 30 minutes later.
- The agreement is recorded in that step (decision 15).

**A call now.** The card step of today does four things for a call now, and all four stay:
it writes the card's kind and mark on the booking, it refuses a prepaid card and a card whose
kind or mark Stripe cannot tell, it refuses a card that still owes for such a call on any
account, and it lets the same check run again when the host accepts. With a saved card these
run at the moment of asking, from what Stripe answers to the bank check of decision 14 (the
card as Stripe knows it at that moment, not the saved row: a bank can replace a card, and its
mark with it). They are written on the booking in the same columns (`card_funding`,
`card_fingerprint`), so the check at the host's yes works unchanged.

A call now has its own wording version (`PAY_AFTER_CARD_VERSION`), and it gets a new one too.

**Never deleting a card that is in use.** The helper that deletes a booking's card after the
call (`removeSavedCards`) leaves a card alone while it is in Sam's list. A card Sam removed,
and a card that has expired, is deleted at the moment the rule of today would delete a
booking's card, and only when no other request or call names it (`bookingMayRemoveCard`, as
today). For a call now that rule is: the card stays until the bank has been asked for every
part of the call; after that it may go even if money is still owed, and its mark stays with
the payment so that the card is known again (plan 85). That is kept exactly.

A card that was added on "Your cards" and never used has no booking, so the helper of today
would never find it. It gets a second pass over the saved cards themselves: removed or
expired, not yet deleted, named by no booking.

**A card belongs to calls only.** The rule of today, that a card of a booking never becomes a
membership's or a contribution's card, is checked through the bookings' own record
(`booking_cards`). A saved card may have no booking yet, so the three places that take a card
for a membership, a contribution or a tip also refuse every card in `saved_cards`.

**The wording version.** A new version of the card wording (`CARD_CONSENT_VERSION`), with the
two sentences and "Card terms". Two rules of today read lists of versions, and the new version
goes into both, or hosts would lose money: `WHOLE_BOOKING_SAID` (what "End call now" costs)
and `CARD_KEPT_FOR_THE_CALL` (the card is not deleted right after the hold, so more time can
be added). A third, new list names the versions under which a card stays in the account.
Requests made under an older version are treated as they were told, also when a card is typed
in again for them (point 8).

**"Your cards".** A page under the account page: the list, "Use first", "Remove", "Add a card"
(the same card form, with the sentence "By pressing Save card you allow Creator Blvd to save
this card for your future calls. You can remove it at any time."). Adding a card counts
against the limits that exist for card steps (5 open, 20 a day), so the page cannot be used to
try out stolen card numbers.

**Kept in step with Stripe.** When Stripe tells us that a bank replaced a card (new expiry or
number), the row is updated; when a card is gone at Stripe, the row says so.

**The emails.** "A card was added to your account" and "A card was removed from your account".

**The agreements.** New drafts of the Payment Terms (section 2.2 says today "The card is
removed from Stripe once the call is over") and of the privacy notice (what is kept about a
card, why, and for how long). As with every new draft, people accept it when they next open
Connect.

**Checks.** Unit tests for the rules (which card is used first, the limit of 5, the same card
twice, removing a card in use, an expired card, a prepaid card and a call now, a request made
under the old words). A check script against Stripe's test mode: save a card, ask again with
it, remove it while a request waits, see it deleted after the call.

### Part 2: the phone apps

The same screens. The apps already open Stripe's own card sheet; with a saved card they show
"Visa ending 4242 · Change" and send the request without the sheet. "Your cards" is a screen
under Account.

### What an app built before this shows

Its booking screen has a tick box and always opens the card sheet. The server sends it the new
words for that tick box ("I allow Creator Blvd to save this card for my future calls and to
charge up to $50.00 after the call…"), so what it shows is true. The card Sam types there is
saved; a card he already has is not saved twice. He cannot choose a saved card until he has the
new app.

## Not in this plan, and why

- **Memberships, contributions and tips with a saved card.** Each has its own card form and its
  own promise today (a membership's card is charged every month). Offering "Visa ending 4242"
  there is possible later. In the phone apps contributions and tips are not offered at all.
- **Asking for the password again before a card is used.** Not built: it would undo the
  shortcut the founder asked for. The emails are the guard.
- **A tick box for the United Kingdom and Europe.** Not built unless the lawyer asks for it.
- **Apple Pay and Google Pay.** Not part of this.

## For the lawyer

`docs/for-the-lawyer.md`, section 76.

## How it is tried

With Stripe's test cards, on the website and on both phones: a first call (card typed, saved),
a second call (nothing typed), "Change", a call now with a prepaid test card saved, a card that
the bank refuses at the hold, "Approve with your bank", removing a card while a request waits,
and closing the account.

## Astra's check of the plan (14 December 2026)

Astra read the plan against the code and found ten points. All ten were real, and each is
answered above:

1. The new wording version alone would have switched off the full price for "End call now" and
   let the card be deleted right after the hold. Answer: the version joins both lists ("The
   wording version").
2. A call now has its own wording and its own bank check. Answer: decisions 13 and 14.
3. Removing a card and booking with it at the same moment. Answer: point 11 and "Using".
4. A call now with money still owed. Answer: today's rule is kept exactly ("Never deleting a
   card that is in use").
5. The card's mark must be written on the booking of a call now, not only looked at. Answer:
   "A call now".
6. A card typed in again for an older call was promised "for this call only". Answer: point 8.
7. The same card typed twice makes two copies at Stripe. Answer: "The same card typed twice".
8. A card added on "Your cards" has no booking. Answer: the second pass, and "A card belongs
   to calls only".
9. What the skipped card step did besides asking for a card. Answer: the list under "Using",
   and decision 15.
10. Emails that say "your card details have been removed", and the claim that every request
    emails Sam. Answer: decision 12, and the corrected paragraph under "What can go wrong".

**A second read** confirmed that the bank check of decision 14 works with Stripe as the code
uses it, and found four smaller points, all taken: a call now reads the card's kind and mark
from Stripe's fresh answer; a card typed again takes the older copy's place (it may be the
renewed card); tips have a card check of their own, so three places refuse a saved card; and
the daily limits of booked calls and of calls now stay separate.

