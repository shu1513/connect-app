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
11. *(Dropped, 15 December 2026.)* The first plan had "at most 3 proposals per person for one
    call". The reviewer called it more than is needed, and it is: a request can be answered
    with a proposal only once, and for a booked call rule 10 already allows one open proposal
    at a time.
12. **Everyone is told once per step**, by email and on the phone: a proposal came; a time was
    chosen (both, with the old and the new time); "None of these work"; the time to answer ran
    out.
13. **A call that moved is the same call.** Same page, same room, same note from Sam, same
    price, same cancelling rule. Reminders go by the new time.
14. **A proposal itself never ends a booked call.** A call still ends the usual ways while a
    proposal is open: "Cancel this call", and a card that failed and was not fixed in time.
15. **Maya's cancel box gets a second way out.** Today it has "Cancel the call" and "Keep it"
    (plan 130). It gets "Propose another time" between the two, on every booked call of hers,
    not only a member's. *(Built narrower, 15 December 2026: see "Part 2 as built". The button
    "Propose another time" stands right above "Cancel this call" for everyone, and the warning
    box that already exists for a member's call has it between its two buttons. No new box was
    made for every other call.)*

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
- When Sam picks one of Maya's times after a request, the call is booked afresh at Maya's
  price of that day, with the card saved in Sam's account, exactly as today's one proposed
  time is. (The first plan said the request would keep its price and card. See "Part 1 as
  built" for why not.)
- A proposal with no extra times is allowed. The time Sam first asked for is never offered
  back to him.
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

**Part 1: a host's answer to a request, website. Built (see "Part 1 as built" below).**
- Two small tables: one line per proposal (who, for which request, how long the call is, the
  time limit, how it ended), and one line per extra time.
- Maya's screen: a week of her calendar with her open hours in green, which cannot be changed
  there, and dragging (a tap on a phone) for the extra times. It replaces the one-time calendar
  of plan 102.
- Sam's screen: the booking calendar of plan 122 with the extra times added, and "None of these work".
- The old one-time step stays untouched for phone apps built before this.

**Part 2: moving a booked call, website. Built (see "Part 2 as built" below).** The reviewer's
read of this plan (below) changed this part most. What it had to do:
- "Propose another time" on the call's page for both, and in the host's cancel box
  (`src/app/calls/[id]/cancel-button.tsx`).
- Sam's marking screen and Maya's choosing screen.
- The move itself, in one step, with the locks taken in the order the rest of the app takes
  them (calendars, the member's month, the call, its payment, its request). Everything is
  looked at again under the locks: the call's time, the proposal, the state of the money. A
  move is refused while a payment step has an unknown outcome.
- What moves with the call: the call's start and end; the request's own copy of the time; the
  payment's own copy of the time (without it a moved call would count as "nobody came" and the
  room would stay shut); and both people's lines in the table that stops two calls at one time,
  each with its break. Requests that now clash with the new time end, as when a call is booked.
- The hold. Kept only if the new start is within the usual 2 days and the hold really lasts at
  least 2 days past the new start. Otherwise it is let go by a step of its own, "let go because
  the call moved", which puts the payment back to "nothing held yet" so the usual helper can
  hold again 2 days before the new start. (Today's "let go" closes a payment for good and allows
  no second hold; using it would leave the moved call unpaid.) A hold is never stretched.
- A card that already failed must be fixed before the call can be moved. For a call moved close
  to its start, the time Sam has to fix a card counts from the moment the time was chosen.
- Reminders and card messages are keyed by call and kind today, so one sent for the old time
  would block the one for the new time. Their keys get the new time in them.
- A member's call: only inside the same month, its minutes already set aside stay as they are.
  The member's own booking rule cannot be reused as it is (it would see the call itself as
  "busy" and the month as used up); only its month-end comparison is.
- The waiting room, on the website and in the apps, assumes a call's end only moves later. It
  has to load again when the booked time changes.

**Part 3: the phone apps.** The same screens. In the apps a calendar is tapped, not dragged, and
shows three days, as every calendar there does. Built: see "Part 3 as built" below.

## Part 1 as built (15 December 2026)

**How choosing books the call.** When Sam presses a time, the server makes that one start "a
time Maya keeps for Sam" (plan 56) in the same locked step, and from there everything is the
tried path of a kept time: the box that names the time, the price and the card, the hold, the
call. So nothing new had to be written for money in this part. Two things follow, and both
differ from the first plan:

- The call is booked at Maya's price of that day, with the card saved in Sam's account (or a
  card he types). That is what today's one proposed time does too.
- A request gets no new state. It ends when Maya proposes, as it does today.

**What Maya sees after sending.** Her requests page lists "Times you proposed" with the day
Sam can choose until, and a page for each where she can press "Take back".

**Which times Sam can choose.** Maya's open times as her calendar has them when he looks (with
her usual shortest notice), plus every quarter of an hour inside her extra times from which the
whole call fits (from 10 minutes ahead). Left out: the time he first asked for, any time Maya
has meanwhile been booked for or keeps for someone, and any time Sam himself has a call.
Nothing is kept for Sam until he chooses; if someone else takes a time first, it is gone from
his page, and a press on an old page answers "That time is no longer open."

**Maya cannot send an empty proposal.** If she has no open time left besides the one Sam asked
for and adds nothing long enough, she reads why and the request stays as it was.

**Not built in part 1, and why.**
- *An email or phone alert when the 24 hours run out without a choice.* Sam's request has
  already ended and nothing is held, so nothing is left hanging. Maya's list simply no longer
  shows it. Part 2 needs the alert (a booked call stays as it was), and it is built there.
- *The phone apps.* They still show the old single proposed time when a host uses an app, and
  the new message opens "Creator Blvd has written to you" there. Part 3.
- *Sam marking times.* A customer proposes only for a booked call: part 2.

## The reviewer's read of this plan (Astra, 15 December 2026)

Astra read the plan against the code before anything was built. Its verdict: the idea holds,
and moving the same call (rule 13) is right; the money part of moving a booked call had real
gaps. All of those are in part 2 above. Point by point:

- *Taken, part 2:* today's "let go of a hold" closes the payment for good; the payment has its
  own copy of the call's time; races with the hold helper and with cancelling; when a hold may
  be kept; the table that stops two calls at one time; a card that already failed; reminder
  keys; a member's call; the waiting room.
- *Taken, part 1:* the time Sam asked for is never offered back; one rule for which starts can
  be chosen; a proposal needs at least one time to choose; the old app step is left alone; the
  cap of 3 proposals is dropped.
- *Not taken:* "do not use kept times for the new feature". I do use them, for one chosen
  start at the moment it is chosen, because that path already shows Sam the right time, price
  and card and is tried. Astra's worry was a kept time blocking Maya's week; that cannot
  happen, since nothing is kept until Sam presses a time.
- *For the lawyer:* a request answered with other times, added to section 79.

## The founder's look at the pictures (15 December 2026, night)

Of Sam's message: "this text in the picture is way too long. Instead, maybe just 'Maya proposes
another time for your 30 minutes call:' then the calendar of the proposed times. No stars next
to the times. I see there are stars next to the time which is confusing."

- **The message** is now one line, "Maya proposes another time for your 30-minute call", and
  under it "Choose by Wednesday, December 16 at 9:15 PM EST." with the link that opens the
  calendar. Gone from it: why Maya proposed, that the times are not kept, and that the first
  request has ended with nothing held. (The first request's own page still says it has ended;
  the box under a chosen time still says, under "Full details", that the time is not kept
  until the call is booked.)
- **The page** begins with the same line, then "Choose by …" in small grey, then the calendar.
- **No stars.** Maya's usual times and the ones she added for Sam look the same to him.
- *Mine:* the day to choose by stays, in one short line, in the message and on the page. Without
  it Sam cannot know the offer ends after 24 hours.

## The reviewer's read of part 1's code (Astra, 15 December 2026)

Astra called the design sound and found eleven points. Nine are taken, two are not.

**Taken.**
1. *A card step that is walked away from held Maya's time for a day.* Sam picks Wednesday 3 PM,
   begins typing a card and leaves. That time stayed shut for everyone until the proposal's 24
   hours were over. It is now held for the half hour a card step lasts, and Sam can choose
   again.
2. *Closing an account would have failed.* The clean-up deletes requests that never became a
   call, and a proposal pointed at such a request. A proposal now goes with its request.
3. *Maya could send times of which none could be booked* (an extra time during a call of hers,
   or only the time Sam had asked for). Sending now asks the same rule Sam's page uses, and is
   refused when it finds nothing.
4. *Sam was shown a time that ends right when another call of his begins.* Booking it was
   refused, because he keeps 2 minutes free after every call. Such a time is no longer shown.
5. *Maya's time zone could change between opening the form and sending.* It is compared again
   at the last moment.
6. *The box told Sam "This time is kept for you. Nobody else can ask Maya for it."* Not true
   until he books. It now reads "This time is not kept for you yet. Until your call is booked,
   someone else may take it."
7. *The form did not say which time zone its hours are in.* It now does.
8. *Someone who cannot see the calendar, or uses only a keyboard, could add no extra time.*
   Under the calendar a time can now be typed (day, from, to, "Add").
9. *"None of these work" did not reach Maya's phone.* It does now.

**Not taken, and why.**
- *A press that arrives in the last second of the 24 hours can still book if the server is busy
  for a few seconds.* True, and harmless: Sam pressed in time, and Maya had offered the time.
- *The night the clocks change.* If Maya marks 2:00 to 2:30 AM on the one night in March when
  that half hour does not exist, it becomes 3:00 to 3:30 AM. A host adding a call in the middle
  of that one night is too rare to build for.

## The second reviewer's read of part 1's code (CodeRabbit, 15 December 2026)

Seven points, all taken, each with a line in the unit tests or in the real check.

1. *The end of an added time was rounded down to a quarter of an hour.* A call can be 65
   minutes long. Maya taps 10:00 and gets 10:00 to 11:05; rounded to 11:00, it no longer held
   the call and was dropped. Now only the beginning moves to a quarter of an hour (a call
   starts on one); the end stays where she put it.
2. *A typed end was rounded up.* "10:00 to 11:40" became 11:45, so Sam could have chosen a call
   that ran past what Maya typed. A typed time is now kept to the minute.
3. *A time marked too soon, or past the last day she can be booked, looked added and was then
   quietly left out.* The form now cuts a new time to what can really be chosen, and if nothing
   long enough is left it is not added and she reads why.
4. *A time chosen close to now stayed on hold for the full half hour of the card step,* even
   after its start could no longer be booked. The hold now also ends at that moment.
5. *"None of these work" or "Take back" in the last minute of the 24 hours might never have
   been sent,* because the email and the phone notice stopped being worth sending when the
   proposal ended. They are now worth sending for a day from the answer.
6. *The green hours on Maya's form showed her time off as open.* They now leave it out, as a
   proposal does.
7. *The real check left its Stripe test customers behind if a story stopped half way.* It now
   looks them up when it tidies up.

After these: one look in the browser. "10:00 to 11:40" was added as typed and stored to the
minute; a time already past and one shorter than the call were refused with a sentence; a drag
with the mouse still added two hours.

## The times inside the message (the founder, 15 December 2026, night; built)

After part 1 the founder looked at the Messages page: "instead of having a link of 'Open' in the
messages (also remove the grey text 'What Creator Blvd has written to you. Each message is also
emailed to you.'), the message instead has the whole 'Maya proposes another time for your
30-minute call' along with the calendar and everything ... so no extra clicking or extra screen
jump." Then: "yes build the calendar inside messages now. make it user-friendly. see if Astra
can also independently make it user-friendly. you are the final judge."

What is built:

- The message that tells Sam about Maya's proposal holds the times itself: "Choose by" and the
  day, her calendar, the box that books the chosen time, and "None of these work". No "Open".
- Once it is over, the message is one line: "You booked Dec 16, 9:00 AM – 9:30 AM EST." with a
  link "See your call"; or "You said none of these times work. Nothing was booked."; or that
  Maya took the times back; or that the time to choose has passed.
- The grey line under the page's title is gone.
- On a phone the box stands under the times, below the edge of the screen. After a press on a
  time the page moves just far enough to show the box, with the chosen time still in view. (The
  same now happens on a host's own page: it is the same calendar.)
- "None of these work" pressed inside the message comes back to that message.
- Looking at the picture of the box, the founder took two more things out ("I think we can
  remove those parts too"): its title "What happens when you book this time" and the sentence
  "Your call is booked as soon as your card is saved. Maya has already said yes to this time,
  so there is no waiting for an answer." For a time out of a proposal the box now begins with
  the money line. The sentence is still there under "Full details". A time a host keeps for
  one person (plan 56) is unchanged.

- Then, on the next picture, the founder asked: "how about remove all of that and instead of
  'Book this call' button, we have 'Choose new time' something like that" (the picture showed
  the money line, "Full details", "Message to Maya", "Your card", "Card terms" and the line
  about the ID). Built: the button reads "Choose this time"; "Message to Maya" and the ID line
  are gone for a time out of a proposal. **Not built, and why:** the amount, the card and the
  two folds stay. The press allows a hold and a charge on his card; if he never sees the amount
  and the card at that moment, a bank dispute is hard to win and the law in the United Kingdom
  and Europe may not accept the press as his agreement. It is question 6 (b) in section 79 of
  the lawyer's file; with a yes there the box can shrink to the button alone when the price,
  the card and the terms are the same as on his first request.

Astra was asked for its own design before it saw mine. The two agreed on nearly everything. From
Astra's I took: the shorter sentences for a proposal that is over ("You booked …", "You said
none of these times work"), a link to Maya's page when none of her times is free any more, and
bringing the box into view. Not taken: a line with the call's time at the top of the box (the
chosen time is in view right above it) and an outline around the chosen time.

Mine, not asked for by the founder:

- The email's link still opens the proposal's own page, not the Messages page. One press either
  way; the own page also works when the message is older than the 50 the Messages page shows,
  and it is where someone lands after logging in. (Astra recommended the same.)
- The proposal's own page stays, for that link and for the host.
- With two open proposals on the page, pressing a time in one clears the time chosen in the
  other.

Not built: the phone apps (part 3 of this plan; the apps have no Messages page yet, plan 45
part 17b).

Astra then read the code and found six points, all taken: a notice is signed for one proposal's
message, so it cannot show beside another; "See your call" leads only to the request that
became the call; a calendar forgets its chosen time when the address no longer names one (after
"Messages" in the menu it waited for ever under "One moment…", and with two proposals it now
needs no rebuilding); a host who cannot be booked at all reads "Maya is not taking calls right
now." with no link to a page that is gone; and someone who must log in first comes back to the
proposal and the time.

CodeRabbit then read it: seven points. Taken: only a real proposal id is signed into a notice or
put into an address; a proposal that cannot be read takes only its own calendar away, and the
rest of the Messages page still opens; someone whose session ended presses "None of these work",
logs in and comes back to the proposal; a press on the time that is already chosen brings its
box back into view; the sentence "That time is no longer open" is brought into view like a box;
and a time pressed a second time asks again when its box has not come. Not taken, and why:
showing a proposal whose message is no longer among the latest 50 (that needs 50 newer messages
from the app within the 24 hours; the email's link still opens it); and one shared memory of the
last press for all calendars on the page (two open proposals and two presses within a second:
the first calendar then says "One moment…" until its time is pressed again, which now works).

## Part 2 as built (15 December 2026)

Maya is a host, Sam her customer, and they have a call booked for Thursday at 9:00 AM.

**What each of them sees.**

- On the call's page both have a button, **"Propose another time"**, right above "Cancel this
  call". It is there until 2 hours before the call.
- Maya's form is the one from part 1: her week, her open hours in green (always part of what
  she offers), and extra times she adds for Sam only. Above it: "The call is now at Thursday
  9:00 AM. It stays there until Sam chooses one of your times."
- Sam's form is the same calendar on his own clock. Green shows when Maya is usually open, as
  a hint; grey is where he is taken himself; he marks when he is free and must mark at least
  one time.
- The other person gets a message with the times inside it, as in part 1. Above the times:
  "Your call is now at … It stays there unless you choose another time." Under a pressed time
  there is one line, "The call moves to Friday 6:00 PM – 6:30 PM. Everything else stays the
  same.", and the button **"Choose this time"**. No card step and no terms again: it is the
  same call.
- After the press the call has moved. Both get one message: "Your call with Maya moved to
  Friday, December 18 at 6:00 PM", with the old time under it.
- "None of these work", "Take back" and nobody answering in time all leave the call exactly
  where it was, and the message says so: "Your call stays as it is."
- A call page that is left open looks once a minute whether the call moved, and loads again.

**The money, as built.** One number decides: does the hold last until 2 days after the new
start?

- Nothing held yet: nothing happens on Sam's card. The $50.00 is held 2 days before the new
  time.
- Held, and it lasts long enough: the same hold is kept.
- Held, and it does not: the old hold is let go at once and the payment goes back to "nothing
  held yet". 2 days before the new time Sam's saved card is held again by the usual helper.
  Sam's message says: "Your bank may show the earlier $50.00 as pending for a few days. It
  will not be charged. $50.00 is held again 2 days before the new time."
- If letting go does not get an answer from Stripe, the move still stands and the helper
  finishes the letting go a minute later.
- A move is refused, with a sentence and nothing changed, while a step about the call's money
  has no answer yet, and while a card that failed has not been confirmed ("Confirm your card
  for this call first. Then you can move it.").
- A member's call keeps the time set aside in its month and can only move inside that month.
- The time Sam has to confirm a card counts again from the moment the new time was chosen.
- "Tomorrow: your call" and the messages about a card are sent again for the new time.

**Where the build differs from the plan above.**

- *When a hold is kept.* The plan said "only if the new start is within the usual 2 days and
  the hold lasts 2 days past the new start". Built with the second half only. The first half
  added nothing a bank cares about and would have let go holds that were good.
- *Reminders and card messages.* The plan said their keys "get the new time in them". Built
  with the number of moves in them instead (a new column on the booking), which is shorter and
  cannot repeat.
- *The cancel box (rule 15).* See the note under rule 15.
- *A proposal that newer times replaced* reads "These times can no longer be chosen." It does
  not say "your call stays as it is", because the call may have moved by the other proposal.

**Not built, and why.**

- *Maya choosing from Sam's times on a drawing of her own week.* She gets the same list of
  times Sam gets (the days in a month, the starts of a day). It already leaves out every time
  she is taken, with her break. A second kind of screen for one case was not worth it.
- *A warning box before cancelling for every call.* Only a member's call has one (plan 130).
  The button beside "Cancel this call" does the same job with less.
- *Sam's own times shown back to him* on the page of the proposal he sent. It says until when
  Maya can choose and has "Take back", as part 1's does for Maya.
- *The phone apps.* Part 3, built since (see "Part 3 as built").

**Tried.** `scripts/move-call-check.ts`, twelve stories on a private test database with
Stripe's test side: a free call moved by the host's proposal; a customer's proposal, replaced,
"none", taken back, run out, and closed when the call is cancelled; a break that was made
shorter since the booking; the limits of 2 hours and 1 hour; a paid call not held yet (with a
helper whose look is from before the move, and the unpaid cut-off); held and kept; held, let
go and held again 2 days before the new time; a card form left open; a letting go that the
helper finishes; a failed card; reminders for the new time; a member's call inside its month.
All pass. Part 1's check passes. In a hidden Chrome at a phone's width and at a computer's
width the whole story was played with the real buttons, with pictures for the founder.

**The reviewer's read of part 2's code (Astra, 15 December 2026).** Twelve points. Ten were
taken, all about two things happening in the same moment:

1. *An old answer from Stripe.* A look at Stripe that began before the move could write "held"
   for the hold that was just let go. Now refused: a hold that was let go is never written
   down as held again.
2. *A helper with an old look.* The helper that holds money 2 days before a call could read
   the call, then the call moves far ahead, and then it holds the money by the old time. Its
   claim now names the time it read; a moved call is looked at afresh.
3. *Letting go names its hold.* The step that lets a hold go now writes down which hold, so a
   late repeat can never cancel a newer one.
4. *Letting go is never given up.* The helper keeps trying whatever Stripe answers, because
   the call has already moved.
5. *The unpaid cut-off.* A call that moves in the very moment the helper cancels it as unpaid
   now stands: the cut-off is read again, as it is at that moment.
6. *A break made shorter since the booking.* The call keeps the break it was booked with, and
   her usual times are now offered by that break too.
7. *A reminder written for the old time* and not sent yet is no longer sent after a move.
8. *The check before a card email goes out* ("is the money held by now?") did not know the
   moved call's emails. It does now.
10. *Cancelling a call* now closes the times proposed for it, so nobody can answer "None of
    these work" about a call that is gone.
11. *A member's usual times* are worked out the way his booking page works them out.

Two were not taken. Point 9: after a far move, a card typed by hand that later fails and is
replaced by another typed card can stay saved at Stripe after the call. It needs two failed
cards with a far move between them, nothing is charged on it, and the clean-up of cards also
decides which cards stay in a customer's account (plan 121), so it was left alone. Point 12:
the clock is read before the step waits for its turn, so a press seconds before a limit can
count a few seconds after it. Nothing depends on those seconds.

**CodeRabbit's read (pull request 424, 16 December 2026).** Eight line points and five wider
ones. Taken:

- A card form Sam starts in the very moment the call moves: the hold it makes is now cancelled
  and he is asked to start again, so a hold can never be placed by the old time.
- A hold that works, and the call moves in the same moment: the helper no longer writes "the
  card failed" for the new time.
- The card reminder, the phone's "your card needs your attention", and an "is booked for"
  email that had not gone out yet: none of them is sent about a time the call no longer has.
- A member whose host has hidden her page now sees her open hours in green on the form.
- A time that was taken while Sam looked at it now says "That time is no longer free" with no
  button under it.
- A time zone changed in another tab: the form loads again on the new clock.

Not taken, with the reason:

- *An old helper beside the new website.* The helper is a program of its own at Render. If
  only the website is deployed, the old helper does not know a moved call. So both are
  deployed one right after the other: the website first (it changes the database), then the
  helper. Written into the record.
- *Bookings from before the card terms of November 2026* (their saved card is removed early):
  only test bookings are that old.
- *The move fails after an unfinished card form was cancelled:* Sam opens the card form again;
  nothing was held.
- *A hold that Stripe says was already charged when it is let go:* the app does not charge a
  call before it happens. If it ever does, the letting go stays open and the helper's log
  says so every pass, for a person to look at.

Also found while reading for the review: a card form that Sam has open and has not finished,
when the call moves more than 2 days ahead, is now cancelled at Stripe, so the open page
cannot place a hold that would run out before the call.

## Part 3 as built (15 December 2026)

Maya is a host, Sam her customer. Everything parts 1 and 2 do on the website, the iPhone and
Android apps now do too.

**What each of them sees in the app.**

- *Maya answers a request.* On "Requests for calls" she presses "Propose another time" and gets
  a calendar of three days: her open hours in green, and a tap adds an hour for Sam only. Two
  taps next to each other become one block. Under the calendar each added time is one line
  ("Sat, Dec 19, 7:00 PM to 9:00 PM") with "Remove" beside it, then "Send to Sam".
- *Sam chooses.* His ended request says "The host proposed another time." with one button,
  "Choose a time". It opens the app's own booking calendar: a month, the days with times in
  green, a day's times under it. He taps a time and the booking box opens right under it with
  one button, "Choose this time". No message field and no ID line, as on the website.
- *A booked call.* Both have "Propose another time" on the call's screen, above "Cancel this
  call". Sam's form is the same three-day calendar with Maya's open hours as a green hint. The
  other person sees "Sam proposes another time for this call." and "Choose a time" on the
  call's screen, picks a time on the calendar, reads "The call moves to … Everything else
  stays the same." and presses "Choose this time".
- *The sender.* "Times you proposed" on the requests screen, and a screen for each proposal
  that says until when the other can choose, with "Take back".
- *Notifications.* The four phone notices about a proposal now open the proposal's screen in
  the app (before, they opened the request or the call).

**The founder's points while looking at the pictures (15 December 2026).**

- The calendar's key had "You are taken" and "Too soon, or too far ahead". He asked whether
  they are needed, and said "You are taken" sounds weird. Both are gone from this form's key,
  in the apps and on the website: grey explains itself. The two older calendars that still
  have such a key (keeping a time for someone) now say "Busy".
- The two paragraphs under "Requests for calls" ("Requests wait for your answer…" and "A
  request for a call right now…") were too many words. Both are gone, on the website and in
  the apps.
- Sam's screen first showed the proposed times as a long list of buttons. The founder expected
  a calendar, and he was right: it is the booking calendar now.

**Which points are mine (Fable's), not the founder's.**

- A tap marks the whole hour it lands in: a tap anywhere between 6 and 7 PM marks 6:00 to
  7:00 PM (or the call's length, if that is longer). A finger cannot drag out a stretch as a
  mouse can, and cannot aim at a quarter of an hour.
- The typed way to add a time (day, from, to) is folded behind a link, "Or type a time to
  add". It is there for people who cannot use the calendar by touch.
  **Removed on 16 December 2026 (the founder), on the website and in the apps:** it repeated
  the calendar above it and confused people. It was first put behind a link on the website
  too (pull request 451), then taken out altogether the same day (pull request 452). The
  server still sends the words of the typed way, because apps installed before the change
  show it and refuse a page without them. What the removal leaves out (the second and
  third were CodeRabbit's points on pull request 452, both right, and told to the founder):
  - Someone who cannot see the calendar, or uses only a keyboard or a screen reader, can no
    longer add a time. A host can still send the proposal, which always offers her open
    hours.
  - A customer who asks to move a booked call must mark at least one time. Such a customer
    who cannot use the calendar can therefore not propose a new time for a booked call at
    all.
  - On a phone (the apps, and the website on a touch screen) a tap marks a whole hour, so a
    time such as 6:15 to 6:45 PM can no longer be given there. On a computer a drag with the
    mouse still marks quarters of an hour.
- A proposal has its own screen in the app. On the website the chooser sees the times inside
  the message; the apps do not show Creator Blvd's own messages (the founder's rule of
  20 November 2026), so a screen takes the message's place.
- The key keeps two entries: "Your open hours" and "Added for this person".

**What is not built, and why.**

- *The times inside the message, in the apps.* The apps do not show Creator Blvd's own
  messages at all. The notification, the request, the call's screen and "Times you proposed"
  all lead to the proposal's screen instead.
- *Dragging on the calendar.* The plan says tapped. Neighbouring taps join, which gives the
  same result.
- *A separate "book" screen for a proposed time.* The booking box under the chosen time does
  it; a second screen would only repeat the time.

**Tried.**

- `scripts/app-proposals-check.ts` (new): the whole walk as the phone asks it, against a
  running website on a private test database: Maya proposes, Sam reads the proposal and books
  a proposed time; a booked call is moved by Sam's proposal; "None of these work"; "Take back";
  a stranger is refused.
- `scripts/propose-times-check.ts` and `scripts/move-call-check.ts` have app stories now;
  `scripts/app-sweep-check.ts` reads the two new screens with everything else the app reads
  (it also got its missing example for "Your cards"); `scripts/app-requests-check.ts`.
- Unit tests on both sides, and the Android bundle built, which proves the app imports nothing
  it cannot reach.
- A walk on the iPhone simulator of every step above, with a free host. Not walked: the
  Android test phone, and a paid host on the phone (the card step is the booking box's own,
  unchanged, and the money rules are checked by the scripts with Stripe's test side).

## The reviewer's read of part 3's code (Astra, 15 December 2026)

One read, six points. Four were real and are fixed:

- *A wrong sentence under "Full details".* For a time out of a proposal the app's booking box
  said that nobody else can take the time. That is true of a kept time, not of a proposed one:
  until Sam books, someone else may take it. The app now says what the website says.
- *A typed time off the quarter of an hour.* Maya types 10:05 to 10:35 for a 30-minute call.
  The form showed it as added, but a call starts on a quarter of an hour, so the server read
  10:15 to 10:35, too short, and Sam never got it. The form now moves the start to 10:15
  itself and says the time is too short. (The website's typed fields have the same rule now.)
- *A sentence carried in a link.* After sending, "Sent. …" travelled to the next screen inside
  its link. A link can be written by anyone, so a made-up sentence could have stood in the app
  as if the app had said it. The sentence is now handed on in the app's memory for a few
  seconds, never in a link.
- *A late answer changing the screen.* Sam sends, goes back and opens another screen before
  the answer arrives; the answer then replaced the screen he was on. It now only does so while
  the form is still in front. And a pull to read again clears the last press's sentence.

Not taken, with the reason:

- *"A tap at 6:40 should mark 6:30 to 7:30."* On the phone a tap marks the whole hour it lands
  in, on purpose: a finger cannot aim at a quarter of an hour, and the block and the line under
  the calendar show Maya exactly what she marked before she sends. My brief to the reviewer
  described it wrongly; the plan's words above are corrected.
- *After a refused choice, the old times stay if the phone is offline.* Every screen of the app
  keeps its last reading with "could not reach" above it, and the server decides again at the
  next press.

The reviewer found nothing in who may read or act on a proposal, the booking and moving checks,
price, length, the card step, midnight, or what the app is allowed to import.

**The second reviewer (CodeRabbit).** It had used up its free reviews for the hour when the
pull request was opened, so it did not read part 3. In its place I (Fable) read the three new
server addresses again line by line: each asks the same functions as the website's own steps,
and a person who is not one of the two gets "not found". Nothing more was found.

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
