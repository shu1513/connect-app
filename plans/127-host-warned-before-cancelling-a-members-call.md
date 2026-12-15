# Plan 127: The host is told what cancelling a member's call means for her

## For the founder: what this is

Sam is a member of Maya's. He pays $60.00 a month for 2 hours, and has booked 30 minutes
($15.00) for Thursday. Maya wants to cancel that call.

**Before.** Maya read one line above the button "Cancel this call": "Cancelling now is free.
The membership time booked for this call is given back." Nothing told her that she may not be
paid for that time. On the website one press cancelled the call.

**Now.**

1. **Maya is told first.** When she presses "Cancel this call", a box comes up over the page:

   > Sam gets this time back. If Sam has time left when the month ends on Wednesday, January 14,
   > up to $15.00 goes back to Sam's card, and you are not paid for it.

   with two buttons, "Cancel the call" and "Keep it". Nothing is cancelled until she presses
   "Cancel the call". In the phone apps the same sentence stands above the button and in the
   question the app already asks.
2. **Sam's refund says why.** When the month ends and the $15.00 goes back to Sam's card, his
   page and his email now say: "Refunded because Maya cancelled the booking."

Nothing about the money changes. Only what the two of them are told.

## What the founder said (15 December 2026)

- "so does the host know about this? maybe before the host cancel's a member's reservation we
  tell the host with a pop up?"
- "Yes, the warning" (to: a confirm step before a host cancels a member's call).
- "instead of marked 'came back because of the host', maybe marked 'refunded because Maya
  canceled the booking'"

## How the money works (unchanged, written out because the sentence depends on it)

Sam's $60.00 was taken from his card at the start of the month. When Maya cancels, the $15.00
is free again in Sam's month, and the month remembers that it came back because of her. When
Sam books again, his other time is used first and this $15.00 last. So at the month's end:

- Sam used everything: nothing goes back, Maya is paid for all of it.
- Sam has time left: of what is left, up to $15.00 goes back to his card. Only the rest expires
  and is paid to Maya.

That is why the sentence says "if Sam has time left" and "up to $15.00", and not "if Sam does
not book again": Sam can book the 30 minutes again and still get $15.00 back, if he leaves 30
other minutes unused.

Stripe asks nothing extra for sending a refund, but keeps the card fee it took when Sam paid
(about 2.9%, so about 44 cents on $15.00). Connect carries that, as the rulebook (plan 19)
already says.

## Which points are whose

The founder's: the host is told before she cancels, in a pop-up; the refund's words for the
member.

Mine:

- The sentence itself. "Up to" and "has time left" are there because of the rule above.
- The box comes only for a host cancelling a member's call. Every other "Cancel this call" on
  the website stays one press, with its line above the button, as before.
- On the website the host no longer has the line above the button: the box says it, once.
- The day is written in the host's own time zone, without the hour.
- When Sam can no longer book from that month at all (rare: the membership has stopped but the
  call is still there for a moment), the money goes straight to his card, and the sentence is
  "$15.00 goes back to Sam's card, and you are not paid for it."
- A month frozen by a bank dispute keeps its own sentence, as before.
- "Refunded because Maya cancelled the booking." is said only when the app is sure: every
  amount that came back because of Maya in that month came from a call she cancelled herself.
  If anything else is part of it (she was not in the room for all of a call, she gave time back
  afterwards, Connect cancelled a call), the older sentence stays: "Time the host cancelled or
  was not there for, and that was not used again by the end of the month."
- The app writes "cancelled", as everywhere else; the founder wrote "canceled".

## Not built

- **"Propose another time" for a member's booked call.** A member's booking is fixed at once,
  so Maya can only cancel. Letting her propose a new time needs rules of its own (what if Sam
  says no, or does not answer; whose cancellation it then is). Put to the founder; a plan of
  its own if wanted.
- **The phone apps without the sentence twice.** The apps show what cancelling means above the
  button and again in their question, for every call, as they did before. Changing that needs a
  new app build; the sentence is right in both places meanwhile.
- **Who carries Stripe's kept fee on such a refund.** Connect, as before. Not asked to change.

## Where it is in the code

- `src/lib/call-page/words.ts`: `hostCancelMemberWords`.
- `src/lib/call-page/gather.ts`: `hostMemberCancel` (the amount, and the day the member's month
  ends while he can still book from it).
- `src/app/calls/[id]/cancel-button.tsx`: the button and its box.
- `src/lib/app-door/calls.ts`: the same sentence for the phone apps.
- `src/lib/membership/rules.ts` (`onlyHostCancels`, `monthEndReason`) and `months.ts`
  (`closeAtEnd`): the refund's words at the month's end.
