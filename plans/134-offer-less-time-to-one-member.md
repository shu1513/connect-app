# Plan 134: A host offers less time to a member who has more than her membership's time

Part 1 (the rules and the website) and part 2 (the phone apps) are built, 15 December 2026. A
phone gets the new button with the next app build. It builds on plan 133 ("Offer more time").

## For the founder: what this is

Maya is a host. Her membership is 2 hours a month. Sam is her member, and with plan 133 he
accepted 4 hours a month: $120.00 at his price of $7.50 per 15 minutes. His month runs from 14
January to 14 February. Now Maya is busier and wants some of that time back.

**Today.** Maya has no button for that. She can offer a member less time only in the box that
comes up when she cuts her weekly hours and her members no longer fit. Otherwise she can only
pause Sam.

**With this plan.**

1. **Maya offers.** Maya opens her members, finds Sam and presses "Offer less time". The list
   holds 3 hours 30 minutes, 3 hours, 2 hours 30 minutes and 2 hours, each with its monthly
   amount. It never goes under 2 hours, because that is what her membership is. She picks
   "2 hours, $60.00 a month" and reads: "If they say no, or do not answer before their month
   ends, they are paused when it ends." She presses "Yes, offer".
2. **Sam is asked.** Sam gets an email and sees the box he would also see after a cut in hours:

   > **Maya offers you less time**
   > 2 hours a month for $60.00, instead of 4 hours for $120.00, from your next month. This
   > month does not change.
   > With "No thanks" or no answer before Feb 14, 2027, your membership pauses after this
   > month.
   > You can resume later at the regular 2 hours a month, if there is room.

   with "Accept 2 hours a month" and "No thanks". (This is the shorter wording the founder
   asked for after seeing the first picture, below.)
3. **Sam accepts.** Nothing is charged or given back that day. He keeps his 4 hours until 14
   February. From then on his months have 2 hours and cost $60.00.
4. **Sam says "No thanks", or does not answer.** He keeps the month he paid for and is paused
   when it ends on 14 February. He can resume later, with Maya's membership as it is then.
5. **Maya changes her mind.** While Sam has not answered she can cancel the offer and keep him
   at 4 hours (if her hours still have room), or cancel it and pause him after this month.
   These two buttons exist today.

A member who has only her membership's time (2 hours), or less, gets no such button. For them
nothing changes: less time is offered only when a cut in hours forces it.

## What the founder said (15 December 2026)

"after a customer is offered long hours, in the future maybe the host can reduce this time as
well for this same customer. how about the minimum time is the normal hours amount of the
regular membership? what do you think?" Fable said yes and named the three points below. The
founder: "go ahead with the plan flow".

**After the first pictures (15 December 2026).** On Sam's box: "this again is a lot of text
and not worded in the most clear way", and "do you really need to say the exact time of 12:28
AM when he would start the new pay? that is weird". So the box is three short sentences
under its title, and the pages write the day without the hour, on the website and in the
phone apps. Fable gave the box for MORE time (plan 133) the same wording, so the two read
alike; the founder did not ask for that one. The emails still give the hour, because the
answer must arrive before that moment. The founder also asked whether the host knows that a
"no" pauses the member: yes, the sentence stands with her list and "Yes, offer".

Then the founder gave the sentence about the pause: "With "No thanks" or no answer before Jan
16th, your membership pauses after this month. You can restart it at the regular membership
hour of 2 hours per month." It is in the box as said, with two changes of Fable's: "resume"
for "restart" (the button a paused member has is "Resume membership"), and "if there is
room" at the end, because resuming is refused while the host's hours are full. The "regular"
time is her membership's time on the day the box is shown.

**The price on resuming (the founder, 15 December 2026).** The founder asked: "if the
customer restarts it, he gets the same old membership price yes? even if the host may
increased her price". Until then he did not: since plan 55 a member who resumes gets the
host's membership as it is on that day, her price included; only a pause caused by a paused
account kept the member's own price. So a host could offer less time, wait for the "no",
raise her price, and the member could only come back at the new price. Fable said so and
recommended the old price; the founder: "Yes, keep old price".

Built the same day. A member whose pause came from an offer of less time (his "No thanks",
or no answer) resumes with her membership's time of that day, at the lower of two prices:
the one he had, and her member price of that day. Example: Sam had $7.50 per 15 minutes and
is paused. Maya raises her member price to $9.00. Sam resumes with 2 hours at $7.50, which
is $60.00 a month, not $72.00. The rule is one more case in `resumeTerms`
(`src/lib/membership/rules.ts`); the resume page and the resuming step both use it, and the
page says "You come back with Maya's membership time of today, at the price you had (or at
Maya's member price of today, if that is lower). A new month starts today." His own page
while he is paused, and the email about the pause, say the same. This holds for an offer of
less time from a cut in hours too: it is the same offer.

**Every pause the member did not cause (the founder, 15 December 2026).** The first build
left a way around: Maya pauses Sam herself ("Pause after this month"), raises her price, and
Sam can only come back at the new price. Fable said so and recommended keeping his price
there too; the founder: "Yes, keep it there too".

Built the same day. The rule now goes by who caused the pause. After a pause the member did
not cause, they resume with her membership's time of that day, at the lower of their own
price and her member price of that day. These pauses are:

- her offer of less time was not taken (as above);
- she paused them ("Pause after this month", or "Take it back and pause them after this
  month", or a pause at once of a member whose month had not started);
- she switched her membership off;
- her hours had no room left for them at a renewal;
- memberships were not being renewed (the founder's own switch).

The founder's yes was for a pause the host makes herself. Counting the last three with it is
Fable's reading: the second and third follow from the host's own acts and would be the same
way around for all her members at once; the last is nobody's choice but Connect's, and it
makes the rule one sentence: "you keep your price after every pause you did not cause."

After a pause the member caused, nothing changes: they cancelled, or their payment, their
bank's hold or their card step did not go through. They get her membership as it is that
day, her price included. Whether these should keep the price too is asked of the founder.

After a pause with an account, or while the host was not taking calls, nothing changes
either (plan 55): the time they had, at the lower of the two prices.

Example: Cleo and Dan both pay $9.00 per 15 minutes. Maya pauses Cleo; Dan cancels his own
membership. Maya raises her member price to $10.00. Cleo resumes at $9.00, $72.00 a month
for 2 hours. Dan resumes at $10.00, $80.00 a month.

Not built: nothing tells Maya, where she pauses a member or raises her price, that a paused
member comes back at the price they had. Her pages say only "they can resume when there is
room". The Host Agreement does not say it either (lawyer's file, section 84).

## Three questions only the founder can answer

The plan assumes yes to each, as Fable recommended.

1. **"No thanks" or no answer pauses Sam when his month ends.** That is what an offer of less
   time does today. Otherwise Maya could never get her extra time back. The other way would be
   that nothing changes when Sam says no; then her only way out is to pause him herself.
2. **The lowest time is her membership's time as it is on that day.** If Maya later changes
   her membership from 2 hours to 3, the lowest she can offer Sam is 3 hours.
3. **The box for a cut in hours stays as it is.** There she can still offer less than her
   membership's time, down to 30 minutes, because her hours really do not hold everyone.

## The rules

**Who can be offered less time with the button.** A member whose month has started and has not
ended, whose own time is more than her membership's time, and who would get a next month: her
membership is on, neither of them has stopped his renewal, and there is no payment problem, no
bank dispute and no "Cancel within 14 days" on record for his month. The same list as for
"Offer more time", with the one difference that his time must be above her membership's.
Sam must also be free to agree to a new amount at all (`mustBeFreeToAgree`): if he has a bank
dispute anywhere on Connect he could not accept, so Maya is not let send an offer whose only
end would be his pause.

**How much.** Less than the time his next month would have and at least her membership's time,
in steps of 30 minutes, and never under her shortest call. At his own price per 15 minutes,
which does not change.

**It is the offer of less time that exists today.** The same record, the same email with its
link, the same box on Sam's page, the same notice on his phone and the same reminder email
(the home page has no notice for an offer today, and gets none), the same agreement when he
accepts, the same pause when he says no or his month ends without an answer,
and the same two buttons for Maya to cancel it. Only where it starts is new. So everything
that closes or keeps such an offer today (Sam cancels, Maya pauses or ends him, she switches
her membership off, a new month is written) works the same.

**The sentences no longer say why.** Today Sam's box begins "Maya is cutting their hours."
and his email "Maya is cutting the hours.", and both end "The smaller time stays, also if
Maya adds hours again later." With the button that is not true. The opening sentence is
removed and the last one becomes "The smaller time stays.", in both cases, so one offer of
less time reads the same wherever it came from. The phone apps show the same sentences from
the server. The email's subject stays "Maya
offers you less time instead of a pause": that is true in both cases.

**One offer at a time.** "Offer less time" is refused while Maya's offer of more time to Sam
is open ("You offered this member more time. Cancel that offer first."), and the other way
round, as plan 133 built it.

**Maya is asked once before she sends it.** A "No thanks" pauses Sam and Maya cannot undo it.
So her button opens the list and the sentence about the pause, and only "Yes, offer" sends it.

**Room.** Offering less needs no room. Nothing in the counts changes. For next months Sam
counts with the smaller time while the offer is open, as today. For a new invitation his
bigger time still counts until the month that has it is over, so the freed time cannot be
promised to someone new at once. If Maya cancels the offer with "keep them at their time",
the existing check for room decides.

**Accepting asks once more whether the time can be used.** If Maya made her shortest call
longer than the offered time after offering, Sam's "Accept" is refused, as for more time.
Today's offer of less time does not ask this again; it will, for both.

**If the bank drops the hold.** In the first days of a month the amount is only held. If the
bank lets the hold go while an offer of less time is open and unanswered, Sam is paused at
once and his card is not tried again. That is today's rule for an offer of less time (plan
19), and it stays the same for the button: there is one kind of offer. It is rare. If he had
already accepted, the month that replaces the lost one keeps the bigger time it was written
with.

**If Maya lowers her price while an offer is open.** Sam's price goes down with it, as
always. The email about the lower price says today "you need do nothing". With an open offer
that is wrong: he must still answer or he is paused. The email will say so.

**After Sam accepted.** His time is 2 hours like any member's. If he wants more again, Maya
can offer more time (plan 133).

## Which points are whose

The founder's: a host can reduce the time of a member who got more; the lowest time is her
regular membership's time.

Fable's, recommended and assumed: the three questions above. Fable's own: it reuses today's
offer of less time instead of a second kind; the sentence "is cutting their hours" goes for
both; Maya confirms once; no limit on how often she may offer; the offer does not change the
member's price.

## Not built, and why

- **Reducing without asking Sam.** A smaller time is a change of what he agreed to, so he is
  asked, as today.
- **A limit on how often Maya may offer more and then less.** Not counted today for either
  offer. If hosts use it to push members around, a limit can be added.
- **Less than her membership's time with the button.** That stays in the box for a cut in
  hours.
- **A word to Sam about why.** Maya can write him a message.

## How it is built

No new field in the database and no migration.

### Part 1: the rules and the website

- `src/lib/membership/ending.ts`: `offerLessTime({ membershipId, hostId, minutes, now })`,
  beside `offerMoreTime` and with its locks and refusals, and `mustBeFreeToAgree`. It asks
  `lessTimeProblem` in `rules.ts` (which gets the lowest time as one more input; left out, it
  is 30 minutes as today, for the cut in hours) and writes the same fields as the "less" choice of
  a cut does (`offerId`, `offerMonthId`, `offeredMinutes`, `offeredAt`), then
  `queueLessTimeOfferEmail`.
- `acceptLessTime` asks the shortest-call rule again.
- `src/lib/membership/host-steps.ts`: the shared step that the website's action calls, and
  later the phone apps' address.
- `src/lib/membership/host-page.ts`: each member row gets `lessTimes` (the times that can be
  offered with their monthly amounts, or null where the button is not shown). The fixture in
  `src/lib/app-door/host-membership.test.ts` gets it too.
- `src/app/host/membership.tsx` and its actions: the button, the list, the sentence and "Yes,
  offer". Words in `host-words.ts`.
- `member-words.ts` and `emails.ts`: the two sentences about a cut are changed as said above
  (and `member-words.test.ts`, which quotes them). The email about a lowered price says that
  an open offer still needs an answer.
- Plan 19 is changed where it says less time is offered only with a cut (its rule and its
  example).
- The real check: new points in `scripts/membership-more-time-check.ts` (offer less after an
  accepted more; the lowest time; refusals; accept; "No thanks" pauses; no answer pauses).

Built as planned. Two small things were added while building: offering less also clears an
offer of more time that ran out and was still written on the member's record (the database
allows only one of the two at a time), and her list starts on the smallest step down (3 hours
30 minutes for a member with 4 hours), so a careless press takes away the least.

Not built: a separate question page before "Yes, offer". The list, the sentence about the
pause and the button "Yes, offer" open together under "Offer less time", so she reads the
sentence before she can send; a second page would only add a press.

**What Astra found in the code (GPT-6.3 Astra, high, 15 December 2026).** "Ready with
changes", four points. It found nothing wrong with the money, the room counts, who may send
an offer, or the two offers being open together.

Taken:

- The email about a lowered price promised Sam "$112.00 a month for the same 4 hours" while
  an offer of 2 hours was open. With an open offer it now says the new price per 15 minutes,
  that the offer still needs his answer, what he pays if he accepts ($56.00), and that he is
  paused if he does not.
- If Sam has a bank dispute elsewhere, Maya was told "This person's renewal cannot be switched
  back on at the moment." She now reads "Less time cannot be offered to this member at the
  moment."

Not taken, and why:

- **No shortest time to answer.** Maya can send the offer shortly before Sam's month ends,
  and he is then paused without a real chance to answer. Astra saw it as a gap of a few
  thousandths of a second; the real point is wider, and it is the same today for an offer of
  less time in a cut in hours. A rule such as "not in the last 24 hours of his month" is the
  founder's to decide. It is in the lawyer's question 1.
- **"Accept" stays on Sam's page when it would be refused.** If Maya makes her shortest call
  longer than the offered time after she offered, Sam still sees "Accept 2 hours a month",
  and pressing it tells him "This offer cannot be accepted any more." Hiding the button and
  explaining why would touch his page, the phone apps and the reminder email. It needs a host
  who offers at least her membership's time and then, within that month, sets her shortest
  call above it. Left as it is; Maya can cancel her offer.

**What CodeRabbit found (pull request 428).** Three points. Taken: when Maya lowers her price
in the few minutes after Sam's month has ended with his offer unanswered, he gets no email
about the price (he is paused within minutes and told so then; the email would have called
the offer open). Not taken: no shortest time to answer (the same point as above, the
founder's to decide), and that Maya could make her shortest call longer in the very instant
Sam accepts (the check on accepting is for the usual order of things; two changes in the same
fraction of a second are not held apart).

### Part 2: the phone apps

Maya's member list in the apps gets the same button under the rule "host_sell" (as cancelling
such an offer today), with its own address. Sam's side exists. It needs a new app build, and
can go into the same build as plan 133's part 2.

Built on 15 December 2026. The address is `offer-less` for a host's member
(`src/app/api/app/host/membership/members/[id]/[step]/route.ts`), and it calls the step the
website's button calls. In the app Maya presses "Offer less time", sees the list (the
smallest step down is ticked), reads "If they say no, or do not answer before their month
ends, they are paused when it ends." and presses "Yes, offer". The sentence stands above the
button there, so she reads it first. With the apps' switch on "use only" the button is not
there, like "Offer more time". An app that is already on a phone does not know the new part
and shows the member without it. The real check: journey "5c" in
`scripts/app-host-membership-check.ts`.

## For the lawyer

Section 84 of `docs/for-the-lawyer.md`: a host can now ask a member to accept less time or be
paused at the month's end at any time, not only when she cuts her hours. The Payment Terms
(the passage about a host who can no longer offer the time) and the Host Agreement (the
passage about cutting hours) describe only the cut: do they need a sentence for this?

## What the automatic checks cannot test

Nothing beyond what the offer of less time already leaves open: a real month charged the
smaller amount.

## What Astra found (GPT-6.3 Astra, 15 December 2026)

"Ready with changes", ten points; the tenth says the main choice holds: today's offer of less
time works for an offer made outside a cut, with no new kind of offer, no new field and no
migration, and no way for Sam to pay for something he did not agree to or for another member
to lose a place. All nine others are taken, above:

1. Maya could send an offer to a member who cannot accept anything (a bank dispute
   elsewhere). Refused when offering.
2. Accepting did not ask the shortest-call rule again.
3. A lost hold pauses a member with an unanswered offer of less time at once. Written down.
4. The email about a lowered price told a member with an open offer to do nothing.
5. The freed time is free for next months only, not for a new invitation at once.
6. The home page has no notice for an offer. The promise is removed.
7. Two more sentences spoke of a cut ("adds hours again later").
8. The lawyer question names the passages of the Payment Terms and the Host Agreement.
9. The list of files missed two tests, the shared step and where the lowest time belongs.

One round: the points were small and each has a plain answer.

