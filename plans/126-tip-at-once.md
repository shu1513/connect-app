# Plan 126: The tip comes right after the call, with the stars

## For the founder: what this is

Maya (host) and Sam (customer) have a call booked from 3:00 to 3:30, at $60.00 for 15 minutes.

**Before.** The box "Thank Maya with a tip" opened only a few minutes after the *booked* end,
3:32, and never at all after a call that one of them ended with "End call now".

**Now, like after an Uber ride.** The call ends, and Sam's screen shows the stars with the tip
box right under them. He can rate, tip, do both or neither. Both stay open for 7 days.

- **After the time ran out:** the call screen goes on to "Call results" by itself (plan 125).
  The stars are on top, the tip box right under them.
- **After "End call now":** Sam first sees "The call has ended" with the stars and "Report",
  "Block", "Neither". Sending the stars, or "Neither", leads to "Call results", where the tip
  box is. If he reports or blocks Maya, there is no tip box.

**The amounts.** The box offers 10%, 20% and 30% of what the call cost (plan 118). Right after
a call the money is still only held and the final sum is a few minutes away, so the box goes
by what the call will most likely cost, worked out by the same sum the charge uses. Example:
both were in the call for 19 of its 30 minutes, so it will cost $76.00, and the box offers
10% ($7.60), 20% ($15.20), 30% ($22.80).

The phone apps show no tip box at all (the rule for the app stores), so nothing changes there.

## What the founder said (14 December 2026)

"it makes no sense to have tip to open a few minutes after the booked call ends. it is super
intrusive experience for the reason I gave before. so do the tip too like how Uber does it.
right after the call. can be after the stars ratings"

## Which points are whose

The founder's: the tip comes right after the call, like Uber, after the stars.

Mine:

- **The tip is also offered after "End call now".** Until now a call ended with that button
  was never asked for a tip (plan 51, decision 20, a choice of mine from the time the button
  was an emergency button). Since plan 116 it is the ordinary way to end a call, so without
  this the tip would almost never come right after a call. The cases of trouble still switch
  the tip off: a report, a block, a refund request, 3 stars or fewer.
- The tip box is on "Call results" only, not on the screen "The call has ended". That screen
  leads there with one press.
- The tip box does not wait for the stars: both are on the page together, stars first. After
  3 stars or fewer the tip box goes away, as before.
- The amounts right after a call go by the likely cost (see above) instead of the plain $5,
  $10 and $20.

## The rule, exactly

A call that can be rated can be tipped (`whyNoTip`, unchanged). What changed is when a call can
be rated (plan 125): once it is over and both have disconnected. `tipFacts` no longer asks for
the final record, and no longer refuses a call ended with "End call now". A call ended with the
earlier button ("End call and report") is never rated and so never tipped, as before.

`owedFor(..., { early: true })` (src/lib/payments/owed.ts) is the likely cost: the charge's own
sum, answered once the call is over and every connection has ended. It is used for the tip
box's amounts only. No money step passes `early`: money is taken by the final record alone.

**Known limits.** The percent shown is of the likely cost. If the video service later sends a
message that changes the record, the call may cost a little more or less than the box assumed;
the tip itself is the amount Sam picked and does not change. And a tip can now be given a few
minutes before the record is final, as a rating can (plan 125).

## What Astra found (GPT-6.3 Astra)

Two points, about the amounts only; none about money.

1. Taken: after a call that is paid for afterwards (plan 85) the likely cost came out too
   small, because its last stretch has no hold yet. For such a call no likely cost is worked
   out: its tip box offers the plain $5, $10 and $20 until the record is final.
2. Not taken: if the video service's last "left the call" message arrives in the few
   thousandths of a second between two reads of one page, the box can show the plain amounts
   once. Opening the page again shows the shares. Nothing is charged wrongly either way.

## Not built, and why

- **The tip box on the screen "The call has ended".** One press away; that screen already has
  the stars and three choices.
- **The project's box at once.** A host with a running project gets the box about the project
  instead of the tip box (plan 44, decision 3), and that box still comes with the final record.
  So for such a host Sam sees the tip box right after the call and the project's box a few
  minutes later. Not asked for; to be decided by the founder if it matters.
- **A tip box in the phone apps.** The apps show nothing about tips.
