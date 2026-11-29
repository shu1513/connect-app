# Phone apps, part 10b: refunds after a call

**Status:** built on 28 November 2026 (see "As built" at the end). Written 20 November 2026 by the builder alone. Part of plan 45. Made
when Astra's check split the first draft of part 10. It moves money back and forth, so it is
kept small and apart. Brought up to date on 27 November 2026, after the website changed (the
list is at the end).

## For the founder: what this is

A customer asks for a refund after a call; the host answers. Your rule (plan 13): the host
decides. The app does exactly what the website does, with the same words.

## What is there today (read in the code)

`src/lib/refunds/requests.ts`, `refund-request.tsx` on the results page, and the actions in
`src/app/calls/[id]/actions.ts`:

- **Asking** (`askForRefund`): one request per call, and only for a call that can have one;
  until the time the server names (`askBy`: normally 24 hours from the call's booked start,
  sooner if a card hold would run out first; the server itself allows three minutes more
  than it shows, for a press at the last second). The customer
  picks a reason, "the connection" or "something else". For the connection they are first
  shown the record of both people's connection grades (`recordVisibleTo`, `loadSummary`) and
  send along a mark of what they saw; if the record changed meanwhile, it is shown again
  before anything is sent. For "something else" a sentence is required.
- **Answering, before the money is taken** (`answerRequest`): for each payment of the call the
  host chooses what to **charge**: in full, less (up to an amount), or nothing, with an
  optional message. "In full" means charge what the call's record supports, not "refund in
  full".
- **Answering, after the money was taken:** "no refund" (`declineRequest`), or give back an
  amount (`refundAction`, `refundPayment`), while that is still possible.
- A host can also give money back on her own, without a request.
- **What the host is shown** is only the charges still open for her answer, with the deadline;
  a charge that is being taken or looked at shows "being decided"; if nothing was charged,
  that is said. For a member's call the answer gives back membership time, or its value to
  the card, as the server works out; a month under dispute can hold the settling up.
- **Only the host of that very call decides.** On the website the founder can step in with a
  full admin sign-in, which is written into the record; and only the founder can close a
  request the host never answered (`closeRequestAction`).
- A refund asked of Stripe twice counts once (the same request number is used again), and an
  answer that is not known yet is told apart from a refusal (`OutcomeUnknownError`).
- A host cannot collect the money of a call with a request she has not answered.
- **After the host has collected a payment, she cannot give it back herself** (plan 46, part
  3, choice B): the server refuses with its own sentence. Only Connect can then refund, from
  the founder's pages on the website, and the host owes her share back (plans 46 and 50;
  what she owes is part 16b's screen). The same holds for a member's call: after
  collection only Connect gives the time back, and the money goes to the member's card.
- **A refund can be "on its way" for days, or fail at Stripe**; the helper finishes those
  later and never sends an old request again once it has stood still too long
  (`src/lib/payments/refund-tries.ts`, pull requests 113, 116 and 121). The page says what
  is true of each.

## Decisions (the builder's)

1. **The app has the customer's side and the host's side, and nothing of the founder's.** No
   address closes a request, and nobody decides in a host's place through the app: the app's
   addresses ask "is this the host of this call?" and nothing else. (A founder who hosts a
   call of their own answers it as any host does.)
2. **Addresses, on the same functions:** what the refund box shows for this person; the
   connection record for a customer about to ask; ask; answer before the money is taken;
   decline or give back after; **and a host giving money back on her own, with no request**
   (the same function the website's button uses, with the same limits).
3. **The two moments keep their own words, from the server.** Before the money is taken the
   host is asked what to charge; after, what to give back. The app never shows one with the
   other's wording, since that could turn "charge in full" into the opposite. Every state
   listed above under "What the host is shown" has its screen, with the website's sentence.
3a. **After collection the host's side shows the server's sentence and no button.** The app
   asks the server what this host can still do with each payment and never offers "give
   back" by itself; a press that arrives after a collection is refused by the same function
   as on the website. No address of the app refunds as Connect, and none sets the mark
   "after collection" (`afterCollection` in `giveTimeBack`, `src/lib/membership/give-back.ts`).
4. **Every answer about money asks once more** with the amount, in the website's sentence. A
   refund's outcome that is not known yet is shown as exactly that, with "look again"; the
   app never says "refunded" on its own, and a retry uses the same request number.
5. **The connection record is shown to the customer before asking,** and shown again if it
   changed, as on the website. The host sees it only where the reason is the connection.
6. **A payment is always checked to belong to this call** before anything is done with it, as
   the website's actions do.

## How it is tried

- Check script: asking inside and after `askBy`; both reasons; the record changed between
  showing and sending; answering in full, less and nothing before the money is taken;
  declining and giving back after; a host giving money back with no request at all, and
  more than was charged (refused); a second request for the same call; a member's call; a
  charge still being taken; nothing charged; a host of another call, the customer, and a
  founder who is not this call's host trying to decide through the app (all refused); no
  closing address exists; the same refund sent twice; a payment of another call; a host who
  has collected tries to give back through the app, for an ordinary call and for a member's
  call (both refused, nothing written, no debt made).
- `refunds-check` and `payments-check` unchanged and green.
- On the Android test phone, with Stripe's test mode and pictures: a refund from asking to
  the money coming back, both reasons, both moments, and a declined one.

## Keeping the 4.9%

Refunds give money back for a one-to-one call. Nothing is sold.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. `src/lib/refunds/requests.ts`
changed by one comment only. What changed in this plan:

1. *After collection only Connect refunds, and the host then owes her share* (plans 46 and
   50). "What is there today", decision 3a, the check script.
2. *A refund that is on its way or failed* is said as that. "What is there today"; decision 4
   already shows an unknown outcome as unknown.

This plan is read against the code once more on the day it is built.

## As built (28 November 2026)

**Who built it.** A second Claude, started from the terminal on the founder's credits with a
written brief, wrote the first version in one run (31 minutes); the builder of this plan read
its money code line by line against the website's code before it, ran the check scripts and
walked the phones.

**What was built,** decision by decision:

- *1:* the app's reading (`src/lib/app-door/refund.ts`) always reads a call as "not the
  founder", and every step decides `as: "host"`, never with an admin sign-in. No address closes
  a request.
- *2:* six addresses under `/api/app/calls/[id]/refund`: the box; the connection record for a
  customer about to ask; ask (`askForRefund`); answer before the money is taken
  (`answerRequest`); "no refund" after (`declineRequest`); and give back, with or without a
  request. The last one calls `giveMoneyBack` (`src/lib/refunds/give-back.ts`), into which the
  website's own refund step moved whole, with its checks in the same order; the website's
  action now calls it too.
- *3:* each payment in the host's answer says which moment it is in and carries only that
  moment's form: what to CHARGE before the money is taken, what to GIVE BACK after. The app's
  own check of the answer refuses one that carries both.
- *3a:* after collection the payment carries the server's sentence and no form.
- *4:* a money step sent without "sure" changes nothing and answers with the question to ask,
  the amount in it as the server read it; sent again with "sure" it is carried out. The
  number of a give-back's form comes from the server and is kept until there is a clear answer,
  so that a second try is counted once.
- *5:* the connection record is worded once for the website and the app, and comes to the
  customer with the mark of exactly that record, which goes back with the request.
- *6:* "this payment belongs to this call, and this person is its host" is asked inside the
  one shared step.

**The website's box** (`refund-request.tsx`), the give-back form on each receipt, a refund's
message line and the notices of the three actions now draw from one reading
(`src/lib/call-page/refund.ts`) and one words file (`refund-words.ts`). The founder's own
lines and the close button stay on the page as they were.

**Different from the plan, or the builder's own reading:**

- *The questions before a money step are new sentences* ("Refund $4.00 to the customer? A
  refund cannot be taken back afterwards."): the website asks nothing once more, so there was
  no sentence of its to use.
- *All three money steps ask the server for their question first,* because a typed amount
  cannot be in a sentence that was sent beforehand.
- *After collection the app shows the sentence the money step would refuse with;* the website
  shows no sentence there, only no form.
- *In place of words a person at Connect typed* the app says "The reason is on the Connect
  website, on this call's results page." (Part 10 had planned "... in the email we sent you":
  only a customer is sent one, and a host reads this sentence too.)
- *The connection record says "browser"* ("as Cory's own browser reported it") in the app too:
  it is the website's sentence, word for word. A person who was in the call on a phone reads
  it as well; put right for both the day somebody minds.
- *"Not known yet"* (the outcome cannot be read, or a refund is written down without Stripe's
  number) is answered like a server that was not reached; the app shows the sentence it was
  sent beforehand, with "Look again".

**Checks.** `app-refunds-check` is new (about 45 checks, with real holds, a real charge and a
real refund in Stripe's test mode) and passed on its first run; `refunds-check`,
`app-results-check`, `payments-check` and `member-calls-check` pass. Lint, the type check and
the unit tests pass for the website and the app.

## On the phones (28 November 2026)

Calls made for the walk between the two test people, each with a real hold in Stripe's test
mode, ended and attended in full.

**Android test phone, as the customer:** "Ask for a refund ... until Nov 29, 8:43 PM. Hana Host
decides. One request per call."; "The connection was bad" showed the call's connection record
first, then "Your request was sent. The host has been told and decides."; on a second call
"Something else" without a sentence was refused with "Please write a sentence about what went
wrong.", and with one it was sent and stood as "You asked for a refund on ...".

**As the host** (two calls made with the two test people's roles swapped, so that the phone's
person is their host): a waiting request with its three choices; "Charge less: at most" with 5
typed; the question "Send this answer? The call itself: charge at most $5.00. An answer cannot
be changed afterwards."; after "Send answer" the request stood as answered and the payment as
"Charged $5.00 of $13.33, lowered by the host." (taken at Stripe's test mode). On a call whose
money had been taken: "Refund to the customer (US dollars, up to $13.33)", 4 typed, "Refund
$4.00 to the customer? A refund cannot be taken back afterwards.", then "The refund of $4.00
was sent to the customer." and the form said "up to $9.33" (the refund is in Stripe's test
mode with its number).

**iPhone simulator, as the customer:** the request that was sent, with its connection record.

Not seen on a phone: "no refund" after the money was taken; a member's call; a collected
payment; "not known yet" (the check script plays the first three; the last needs Stripe to
time out). One thing of the test phone, not of the app: Android's own "Try out your stylus"
sheet opened over a text field once and took the typing; it is switched off on the test phone.


## Astra's look at the code (28 November 2026): "not ready", six and seven points

Astra found the host's say over her own call intact through the app (only the call's customer
can ask or read the record, only its host can decide, a founder who is not the host is a
stranger, payment ownership, collection, disputes and frozen months all still decided by the
money functions), and no change to the website's refund step or its box.

Taken, both on the app's screen:

- *After all of a payment was given back, its notice vanished with its form:* the host got no
  "The refund of $9.33 was sent to the customer.", and an outcome that was not known could
  lose its sentence the same way. What was last said about a payment now stays on the screen
  when its card is gone. Tried on the Android phone with the rest of a payment.
- *A second try after a lost answer could be sent with a changed amount under the first try's
  number,* so the question named $6 and the answer was about the earlier $4. A give-back that
  was sent and not clearly answered now goes again exactly as it was sent (number, amount,
  message), whatever was typed meanwhile, and the question names that amount.

Not taken, with the reason:

- *Leaving the results after a lost answer and coming back gives a new form, so the same
  amount could be given back twice.* The website does the same: a form's number is made when
  the form is drawn. The sentence shown first says "Look at the payment before you try again:
  it may have gone through", and the receipt on the same screen lists every refund.
- *A charge taken while the host's question is open is left out of her answer;* *the form
  offers the whole amount while an earlier refund is still on its way* (the money step then
  refuses with its own sentence); *a receipt says "sent" for a refund that Stripe later
  reported as failed, until that is settled.* All three are the website's own behaviour,
  unchanged by this part and the same on its page.
- *Seven smaller points,* most about the check script (stronger lines, cleaning up at Stripe).

## CodeRabbit (29 November 2026): five remarks, three taken

- *Taken, on the app's screen:* a form that got a clear answer is used up, so that a screen
  that could not be read again afterwards cannot send a second amount under the same number;
  and what was said about a give-back with no clear answer stays on the screen when the host
  tries again and then answers the question with "no".
- *Taken, in part 15b's plan:* a link opens "that very kept time" only for someone who is
  signed in; someone who signs in first lands on the host's page (the two sentences disagreed).
- *Not taken:* the founder's record noting the amount of a refund that was refused before it
  began, and the sentence "The money has not been taken yet" over a request's open charges.
  Both are the website's own step and sentence, moved as they were.

