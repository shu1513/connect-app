# Plan 143: a block follows the cancelling rule, and asks first

The founder, 17 December 2026, after asking what a block ends: "I think we should do the fair
thing here so customer can't avoid the late charge by blocking. of course if host blocks, then no
cancellations fees." And about the website's "Block" buttons, which blocked at one click: "safer
to do the pop-up and the text there in the pop up, in case someone accidentally click it", and
"for permanent things such as blocking, we should have 'confirm' or 'cancel' right?"

## What a block ended before, and still ends

Ana is a host, Ben is her customer and her member. Whoever of the two blocks the other:

1. Ben's membership with Ana ends at once and for good. The time he paid for this month and has
   not used is paid back to his card.
2. Every request between them that is still waiting ends quietly.
3. Every booked call between them that is still to come is cancelled.
4. A monthly contribution between them ends.
5. Neither can ask the other for a call or write to the other. The blocked person is told that
   those things ended, never that there was a block.

None of that changed.

## What changed: what the cancelled calls cost

Before, every call a block cancelled was free for the customer, whoever blocked. So Ben could
block Ana one hour before a call and pay nothing, where cancelling it by hand would have cost him
the full booked price.

Now:

1. **Ben blocks Ana.** Each call Ben booked with Ana is cancelled as if Ben had pressed "Cancel
   this call" himself at that moment. Inside the call's free time he pays nothing. Past it he
   pays the full booked price, and Ana is paid as for any late cancellation. For a call booked
   with membership time, all the time booked for it is used. Ana's page says "cancelled by the
   customer", as for a cancellation by hand.
2. **Ana blocks Ben.** Ben pays nothing, however late. As before.
3. **Ben reports Ana.** A report also blocks. Its cancellations stay free, however late. (My
   choice, not the founder's words: a person who reports someone for bad behaviour should not be
   charged for the calls that end with it. Our team reads every report, and a report that is
   not true breaks the Terms. If people use "Report" to get round the charge, this is the line
   to change: `afterReport` in `src/lib/safety/blocks.ts`.)
4. **A call that still stands after Ben's block** (the block could not cancel it just then) and
   that Ben then cancels by hand costs him the same as in point 1. Before, a block between the
   two made such a cancellation free. Once Ana has blocked Ben too, it is free.

After the block Ben reads what it did, for example: "Blocked. You will have no more calls with
each other, and any requests or future calls between you have ended. One call was cancelled
after its free cancellation time, so it is charged in full."

## What changed: the question before a block

**The sentence.** A host who blocks a customer reads what she read before: "Ben can no longer ask
you for calls or write to you. Your other calls with Ben that are still to come are cancelled at
no charge, and any membership or monthly contribution between you ends. Ben is told that those
have ended, never that you blocked them."

A customer who blocks a host now reads: "You will have no more calls with Ana, and Ana can no
longer write to you. Your calls with Ana that are still to come are cancelled as if you had
cancelled them yourself: one you can no longer cancel for free is charged in full. Any
membership or monthly contribution between you ends. Ana is told that those have ended, never
that you blocked them."

(The phone apps' sentence names no contribution, and a membership only while memberships are on
for the apps, as before.)

**The website.** Every "Block" button now opens a box first: the title "Block Ana?", the
sentence above, and the two buttons "Block" and "Not now". This is so on a host's page, in a
conversation, on a call's page, and on the page after "End call now" (where the sentence also
still stands under the button, as it does in the apps). The box is built like the one before a
membership is ended: the Escape key blocks nobody, and its "Block" does nothing for the first
half second, so a double click is not a yes.

**The phone apps.** They always asked first. Two screens asked with a shorter sentence that did
not name the membership: a host's page and a request's page. Both now ask with the full
sentence. The app itself did not change: it shows the sentence the server sends.

## The Payment Terms

A new draft, 17 December 2026: section 6.1a says that blocking a host cancels the customer's
calls with that host as his own cancellations, and section 6.3 names a report and the host's
block among the cancellations that cost him nothing.

## Not built, and why

1. **The box does not name the real calls or the amount** ("your call on Friday at 3 PM costs
   $50.00"). It says the rule in general words, and the sentence after the block says what was
   really charged. Naming them would need one more look into the database on every host page,
   conversation and call page. Worth doing if people are surprised by a charge.
2. **A member's call that the block itself could not cancel** is cancelled a moment later by the
   clean-up of the ended membership, and that is free. So is any call cancelled that way after a
   failure. This only happens when something else went wrong first.
3. **No guard like "you were shown free, it now costs".** When a call is cancelled by hand and
   its free time ran out while the page stood open, nothing is cancelled and the person is asked
   again. A block always goes through: it is a safety step, and its sentence already says that a
   late call is charged.
4. **Closing one's own account** still cancels every call for free. A customer could get round
   the late charge that way, at the price of his account.
5. **"Block this person" on a report's receipt** has no box: the report has blocked already, and
   the button only tries the cancelling again.

## How it is built

- `src/lib/safety/blocks.ts`: a call the blocker booked as its customer is cancelled with
  `by: "customer"`, every other call with `by: "admin"` as before; `afterReport` keeps a report's
  block free. The block answers with how many calls were charged late.
- `src/lib/payments/cancel.ts` (`cancelOutcomeFor`): "the two may no longer act" made every
  cancellation free. The customer's own block is now left out of that question
  (`ownBlocksAside` in `src/lib/safety/may-act.ts`).
- `src/lib/call-page/end-words.ts` (`blockWhat`) and `src/lib/safety/block-words.ts` (`after`,
  `title`): the sentences.
- `src/components/block-sure.tsx`: the website's box. `src/components/block-button.tsx` and the
  page after "End call now" use it.
- Checked with real test payments: `scripts/safety-check.ts`, part 4b (a card call), and
  `scripts/member-calls-check.ts`, journey 11 (a member's call).
