# Plan 125: The stars come the moment a call ends

## For the founder: what this is

Maya (host) and Sam (customer) book a call from 3:00 to 3:30.

**Before.** The stars ("How was your call with Sam?") stayed locked until about two minutes after
the *booked* end, 3:32, even when the call was over at 3:20. They were on the page "Call results"
only, and nobody was taken there. Most people never saw them.

**Now, like after an Uber ride.**

1. **The call ends, the stars are there.** A call ends when one of the two presses "End call
   now, for both", or when the booked time runs out. At that moment each of them is shown the
   stars, without pressing anything:
   - after "End call now": on the screen "The call has ended", above "Report", "Block" and
     "Neither";
   - after the time ran out: the call screen goes on to "Call results" by itself, with the stars
     on top.
2. **Nobody has to rate.** The box is simply left alone. Nothing pops up later.
3. **Later is fine too.** For 7 days the call can still be rated from its page ("Past calls" on
   the home page leads there). A rating that was sent cannot be changed, as before.
4. **What comes next.** Sending the stars leads to "Call results". For Maya the next thing on
   that page is "Invite Sam to your membership" (plan 124), unless she gave 3 stars or fewer.

The stars need one thing first: the video service must have said that both have left the call.
That takes a second or two. For that moment nothing is shown and nothing is said; the page looks
again every two seconds by itself, and the stars appear. (At first a line stood there: "One
moment. The stars are on their way." The founder, 14 December 2026: "a stupid saying". It was
taken out.)

All of this is on the website and in the phone apps.

## What the founder said (14 December 2026)

- "I thought that after the call, right away both parties would see the star box"
- "it is just like after an uber ride, right away you get the rating box"
- "as the call ends, like when the room is finished, then the rating box thing comes out
  automatically"
- "I think the stars stay locked until about two minutes after the booked end is a terrible
  idea. because 2 minutes after the call the user is already doing other things"
- "people can also skip the rating and also rate the call later just like Uber yes?"

## Which points are whose

The founder's: the stars come by themselves the moment a call ends, for both; rating can be
skipped; it can be done later.

Mine (said to the founder while building, not answered point by point):

- After "End call now" the stars are put on top of the existing screen with "Report", "Block"
  and "Neither" (plan 51). That screen was not redesigned.
- After the time ran out, the call screen goes on to "Call results" by itself.
- "Over" means: ended for both with the button, or the booked end has passed. Two people who
  both only "step out" early have not ended the call (either can come back), so their stars
  come at the booked end.
- A call that is paid for afterwards (plan 85) stays on the call screen when its time runs out,
  as before: what it cost is still being worked out there, and the step to pay it comes there.

Mine (not said before building):

- **The tip box did not move.** A tip is offered only with the call's final record, a few
  minutes after the booked end, as before: the tip choices are shares of what the call cost,
  and that is not certain earlier. So Sam gets the stars at once and the tip box later. (I
  told the founder the tip would come right after the stars; that was wrong, and this is said in
  the report.)
- The rule that the two must have been in the call together for at least 2 minutes stays.
- The page looks again every 2 seconds for at most a minute.

## The rule, exactly

`rateState` (src/lib/ratings/rules.ts). Unchanged: never for a cancelled call, a test call, one
ended with the earlier button, or one whose record contradicts itself; too late after 7 days;
with the final record, "open" from 2 minutes together and "never" below.

New: before the record is final, the stars are "open" once the call is over (`callIsOver`) and
the record has totals, which it has only when every connection has ended, and the two were
together for at least 2 minutes. Under 2 minutes so far stays "not yet"; the final record then
says "never".

**A known limit.** A rating can now be saved a few minutes before the record is final. The
figure it goes by is the same one the final record will have, unless the video service sends a
message late that contradicts what it said. Such a call's record then "needs review", and a
rating saved for it stays. A person cannot cause this: the video service's messages are signed.
Nothing checks ratings again against the final record.

## How it is built

- `src/lib/ratings/rules.ts`, `ratings.ts`: the rule; `ratingViewOf` gives the state and `soon`
  (over, and only waiting for both to have disconnected). A tip asks with `finalOnly`.
- Website: `RateBox` (src/components/rate-box.tsx) on "Call results" and on the screen after
  "End call now"; `StarsSoon` reads the page again while the stars are seconds away; the call
  screen (call-room.tsx) goes on to "Call results" when the time has run out.
- Apps: the same stars on both screens (`mobile/src/results/stars.tsx`), sent by the server with
  the screen after "End call now" (`stars`); `useStarsSoon` reads again; the call screen goes
  on to the results.

## What Astra found (GPT-6.3 Astra)

Five points, all taken. In the app: while the stars are being sent, "Report" and "Block" wait
(the answer leads on to the results); the call screen does not go on by itself while a press of
"End call now" is on its way or has failed (the website's call screen got the same guard), nor
when it no longer knows whether the call is one that is paid for afterwards; the looks for the
stars go by the clock, so one look that does not get through does not end them. And the check
script for the call screen (scripts/app-room-check.ts) names the new field `stars`.

## Not built, and why

- **Stars for two people who both stepped out early.** See above: the call is not over.
- **The tip right after the stars.** See above. It could be offered at once for a call whose
  price is fixed; that is a change to the tip rules, to be decided by the founder.
- **A screen with only the stars and "Skip".** The stars were added to the two screens people
  already land on; nothing new had to be learned or pressed.
