# Plan 131: "Propose another time" with all the times that work, also for a booked call

Status: written on 15 December 2026. The founder answered the open questions the same evening
and said: "2 hours for both is fine, build it carefully with the build flow". Being built in
three parts; what is built is noted at the end as it happens.

## For the founder: what this is

Maya is a host. Sam is a customer.

Today Maya can answer Sam's request with "Propose another time". She picks **one** time. If that
time does not suit Sam, the two start over. And once a call is booked, nobody can move it: the
only button is "Cancel this call".

With this plan:

1. **The person who cannot make it shows every time that works, and the other picks one.** One
   round, no back and forth.
2. **A booked call can be moved**, by Maya or by Sam, in the same way.

### What Maya sees

On a request, on a booked call's page, and in the box that asks before she cancels, there is a
button **"Propose another time"**. It opens her calendar.

- Her **open hours are already in**, in green. She cannot change them here. (She changes them on
  "Available hours", as today.)
- She can **drag extra times** onto the calendar, in orange. These are for Sam only, and only
  for this proposal. Nobody else sees them.
- She presses **"Send to Sam"**.

### What Sam sees

An email and a phone alert: "Maya proposed other times for your call." It opens Maya's calendar
with her open times and the extra times. He taps a start, sees "Wednesday, 2:00 PM – 2:30 PM",
and presses **"Choose this time"**. The call is fixed at once. Maya does not say yes again,
because she offered those times.

Under the calendar there is one more button: **"None of these work"**.

### When Sam is the one who cannot make it

On his booked call's page Sam presses "Propose another time". He sees Maya's calendar with her
open hours in green, and **drags the times he is free** onto it, the same way a host marks her
available hours. He presses "Send to Maya".

Maya sees Sam's times laid over her own calendar, taps a start where she is free too, and
presses "Choose this time". The call moves at once.

### How long the other person has

- **24 hours**, but for a booked call **never later than 1 hour before it starts** (the
  founder's numbers).
- **No answer in time, or "None of these work": a booked call stays exactly as it was.** The
  person who proposed is told, and can keep the call or cancel it under the usual rules.
- For a **request** that was never a call: no answer in time ends it, and nothing is charged,
  as today.

## The founder's words (15 December 2026)

> shouldn't we also have the option to propose change the time for existing calls? so the
> warning for cancel can have a "propose a different time" option. […] I imagine that both the
> user and the host can propose a different time, and the other person being proposed would have
> a limited time to answer (I imagine 24 hours or 1 hour before the call)

> for the proposing a different time (including in hosts' requests) instead of picking one time,
> how about a calendar where the person enters all his available time like how people select
> their available time now. for hosts, the host's existing time is automatically available
> (unchangeable) and she can add additional time if she wants for the proposing another time.

> how would the Propose different time money/credit card hold work

## The money and the card hold

How it is today, so the rest makes sense: when Maya accepts Sam's request, nothing is taken.
The price is **held** on Sam's card **2 days before the call** (at once, if the call is nearer
than that). A hold is the bank setting the money aside; it lasts between about 4 and 7 days,
depending on the card. The money is taken only after the call.

**The short rule: the money follows the call. Moving costs nobody anything, and the price stays
the price that was booked.**

Take a call of 30 minutes for $50.00, booked for Friday at 3:00 PM.

1. **Nothing is held yet** (it is Monday). The call moves to next Tuesday. Nothing happens on
   Sam's card today. The $50.00 is held 2 days before the new time, as for any call.

2. **The $50.00 is already held** (it is Thursday), and the call moves to **Saturday**. The hold
   still lasts long enough for Saturday, so **the same hold is kept**. Sam's card shows nothing
   new.

3. **The $50.00 is already held**, and the call moves to **Wednesday next week**. The hold would
   run out before that. So **the old hold is let go at once**, and a new one is placed 2 days
   before the new time. Letting a hold go costs nothing: Stripe charges its fee only when money
   is really taken. Sam's bank may still show the old $50.00 as "pending" for a few days; the
   message to Sam says so.

4. **The new hold fails** (his card expired meanwhile). The rule of today applies: Sam is told
   at once and has 24 hours to confirm a card, never later than 1 hour before the call. If he
   does not, the call is cancelled at no cost to anyone.

5. **While a proposal waits for an answer, nothing changes.** The call stays booked for Friday
   and its hold stays where it is.

6. **The price stays $50.00**, also if Maya has changed her price since Sam booked.

7. **Sam is a member and booked from his month.** No card is involved. The same 30 minutes stay
   set aside and go with the call. The new time must be inside the same membership month,
   because that is the month the time belongs to. The calendar offers no later time.

8. **Cancelling after a move.** Maya's rule ("free until 12 hours before the start") counts from
   the **new** start.

   One thing to know: 3 hours before the call, cancelling would cost Sam the full $50.00. If he
   proposes next week instead and Maya picks a time, he can then cancel for free. That is in
   Maya's hands: she is the one who agrees to move. If she does not pick, the call stays, and
   cancelling still costs Sam the $50.00. I would leave it so.

9. **A request that is not a call yet.** Nothing is held. When Sam picks one of Maya's times it
   becomes a call for the length and the price he asked for, with the card he asked with, and
   the hold comes as in point 1.

## The rules

1. **Who can propose.** The host on a waiting request (in place of today's one time). The host
   or the customer on a booked call.
2. **Until when, for a booked call.** Until 2 hours before its start, so the other person has
   at least 1 hour to answer. Not once it has started.
3. **Not for** a call now, a request for a call now, a cancelled call, a member's call whose
   month is frozen by a bank dispute, or two people of whom one is paused, closed or blocked.
4. **What can be offered.** Times from 10 minutes ahead (the shortest notice there is) up to as
   far ahead as Maya can be booked (her own setting, 4 weeks unless she changed it). For a
   member's call, only inside the member's month.
5. **A host's open hours are always part of her proposal**, as her calendar has them on the day
   Sam looks. Her extra times are whatever she drags. She may send a proposal with no extra
   times at all.
6. **A customer's proposal is only what he drags.** It needs at least one time. He may drag
   outside Maya's open hours; she decides whether to pick there.
7. **Nothing is kept free for anyone.** Offered times stay open to other people. The calendar
   shows only what is still free when the other person looks, and the time is checked again at
   the moment of "Choose this time". (Today's one proposed time is kept for the person. With
   many times that would block Maya's whole week.)
8. **Who must be free at the chosen time.** Both. Maya: no other call, the break after it, and
   no time she keeps for someone else. Sam: no other call or request of his own.
9. **The length never changes.** Only the start.
10. **One proposal at a time for one call.** A new one replaces the old one of the same person.
    The person who sent it can take it back while nobody has chosen.
11. **At most 3 proposals per person for one call**, so nobody is written to without end.
12. **Everyone is told once per step**, by email and on the phone: a proposal came; a time was
    chosen (both, with the old and the new time); "None of these work"; the time to answer ran
    out.
13. **A call that moved is the same call.** Same page, same room, same note from Sam, same
    price, same cancelling rule. Reminders go by the new time.
14. **A booked call never ends because of a proposal.** Only "Cancel this call" cancels.
15. **Maya's cancel box gets a second way out.** Today it has "Cancel the call" and "Keep it"
    (plan 130). It gets "Propose another time" between the two, on every booked call of hers,
    not only a member's.

## Which points are whose

**The founder's:** a booked call can be moved; both sides can propose; the button also in the
cancel warning; 24 hours, or 1 hour before the call; a calendar on which the person marks all
the times they are free, like available hours; a host's open hours are in automatically and
cannot be changed there; she can add extra times; the same for a host's answer to a request; a
proposal can be sent until 2 hours before the call, by either person; a late move with the
host's yes gives up the old time at no cost; a host may offer an extra time nearer than her own
shortest notice.

**Mine, not confirmed:**

- No answer means a booked call stays as it was (rule 14).
- Nothing is kept free while a proposal is open (rule 7).
- Sam sees Maya's open hours under his own marking, so he can see where the two meet.
- Every point under "The money and the card hold". The founder asked how it would work; this
  is my answer.
- A request keeps Sam's price and card when he picks one of Maya's times. (Today a proposed
  time is booked afresh at Maya's price of that day.)
- 3 proposals per person; a proposal with no extra times is allowed.
- "Propose another time" in the cancel box for every booked call of a host.
- The button names: "Send to Sam", "Choose this time", "None of these work".

## The founder's answers (15 December 2026, evening)

1. **A customer who moves a call late, with the host's yes, can then cancel for free.** "I
   think that is reasonable. if Maya accepts to change the time, then that original call was
   automatically canceled." So the old time is given up at no cost, and the cancelling rule
   starts fresh from the new time.
2. **A host may offer an extra time nearer than her own shortest notice.** "yes that is
   reasonable".
3. **The last moment to propose: 2 hours before the call, for both.** "2 hours for both is
   fine".
4. **The old hold.** The founder did not understand the question as I had put it. It is not a
   decision but something Sam may see: after a hold is let go, some banks still show the amount
   as "pending" for a few days. The old hold is let go the moment the call moves, and Sam's
   message says: "Your bank may show the earlier $50.00 as pending for a few days. It will not
   be charged." (Mine.)
5. **A hold cannot be kept for two weeks** (the founder asked). A bank keeps a hold for about 4
   to 7 days. A held call that moves two weeks ahead has its hold let go when the other person
   picks the time, not when the proposal is sent, and for the days in between nothing is held,
   as for any call booked that far ahead.

## What gets built

Three parts, each its own pull request, each with the website and the server first.

**Part 1: a host's answer to a request, website.**
- A small table for the extra times of a proposal: whose proposal, for which request or call,
  start and end, and the proposal's time limit.
- A request gets a new state, "the host proposed other times". In that state it no longer
  counts as waiting for Maya and no longer stands in anyone's calendar. Picking a time sets its
  start and runs the step that today makes a call when a host accepts (`acceptInStep` in
  `src/lib/booking/bookings.ts`).
- Maya's screen: the calendar of "Available hours" (plan 94) with her open hours locked, and
  dragging for the extra times. It replaces the one-time calendar of plan 102
  (`src/components/propose-time.tsx`).
- Sam's screen: the booking calendar of plan 122 with the extra times added, and "None of these
  work".
- The helper that ends what was not answered in time.
- The old one-time step stays for phone apps built before this: one time is a proposal with one
  extra time.

**Part 2: moving a booked call, website.**
- "Propose another time" on the call's page for both, and in the host's cancel box
  (`src/app/calls/[id]/cancel-button.tsx`).
- Sam's marking screen and Maya's choosing screen.
- The move itself, in one step with both calendars locked: the call's start and end change, and
  with them everything that remembers the old time (the request's own copy of the time, the
  time limit for the hold, the mark that the hold was tried). The first job of this part is a
  list of every place that reads a call's start, so none is missed.
- The hold: kept if it still reaches (`holdCoversCall` in `src/lib/payments/rules.ts`), else let
  go, and placed again by the usual helper.
- A member's call: only inside the month (`memberOpenTimes` in `src/lib/membership/book.ts`
  already knows that limit).

**Part 3: the phone apps.** The same screens. In the apps a calendar is tapped, not dragged, and
shows three days, as every calendar there does.

## How it is tried

- Unit tests for the rules: time limits, what may be offered, when a hold still reaches.
- A check script on a private test database with Stripe's test side, for every numbered case of
  the money part: nothing held yet; hold kept; hold let go and placed again; the new hold
  failing; a member's call; a request that becomes a call.
- A real look in a browser at computer and phone width for both people, with pictures for the
  founder.
- The apps on the iPhone simulator and the Android test phone.

## Not in this plan, and why

- **Changing the length** while moving. The founder asked for another time, and a new length is
  a new price.
- **Moving without asking**, for example inside the first minutes after booking. Every move
  needs the other person's choice.
- **A call now.** It has no booked time to move.
- **Answering with other times** ("None of these, but these"). After "None of these work"
  either person can send a proposal of their own, which does the same.
- **A proposed time that repeats every week.**

## For the lawyer

In `docs/for-the-lawyer.md`, section 79.
