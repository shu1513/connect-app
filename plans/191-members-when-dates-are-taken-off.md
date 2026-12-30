# Plan 191: her members, when she takes dates off

**The problem (found in the abuse review, 29 December 2026).** Maya sells memberships. Then she takes every date
off for three months (plan 190 lets her do that on her calendar). Her usual week still stands on paper, and the app
counts room for members only from the usual week. So every member's month renews and is charged, although nothing
can be booked, and the unused time becomes her money.

**The founder (29 December 2026), in his words:**

- "so members would be automatically paused yes? but are members notified about the pause? and in this case,
  memberships don't resume automatically right? members can choose to resume. once the host's available hours are
  back yes? (and the members get a notification for that on both their home screen and email?)"
- "for hosts, before she modifies and reduces her time slot to the point of losing members, shouldn't we warn her
  that if you reduce these hours, then your members would be paused, and then ask her which … member she would like
  to pause and she can attache the pause with a message or reduce the numbers of hours for that month for those
  members?"
- "so the host is the one that chooses which member to pause yes? but before choosing which member to pause,
  shouldn't the host have the option to increase her availability in other time slots?"
- "I think the host should be explicitly told on screen that she can add hours (and how many hours) elsewhere first
  before proceeding with the cut of the hours and pausing of members."
- '"Add 2 more hours to keep all 5 members" when? add 2 more hours this week? this month? when?'
- His wording for the warning: "If you cut these hours, you would not have enough hours to keep all your members.
  Add 2 more hours between January 10 and February 9 to keep Sam's membership."
- "do the plan flow for this and then the build flow after to build it. give me the pictures after it's all done."

Astra (GPT-6.3 Astra, high) was asked about the idea before this plan. Its points that are taken: one count of the
hours that are really there, used at Save, at renewal, at joining and at resuming; a holiday in July must not stop a
renewal in February; her choice is looked at again when the month really ends; "Back to calendar" keeps what she
painted; reducing one month's hours is left out. Astra then read this plan before the build: what changed after its
thirteen points is marked "(after Astra)", and the three points that were not taken stand at the end.

**What this fixes, said honestly (after Astra).** It protects a month **at its start**: no new month is charged
when her calendar has no room for it. A month that has already started is not touched, as the rulebook says. So
Maya can still let a month start and take its dates off the next day. Closing that needs a money rule (paying back
the unused part), which waits for the founder's word: see "What is not built".

## The rules, with one example

Maya is open every Friday from 3:00 PM to 5:00 PM. That is 2 hours a week, 8 hours in four weeks. She has two
members: Mia with 6 hours a month (a member since October) and Sam with 2 hours a month (a member since December).
Together 8 hours: she is full.

Sam's month ends on January 10. His next month would run from January 10 to February 9. Mia's month ends on
January 20.

### Rule 1: a month is only charged when the hours are really there (part 1)

Today the app asks: "do her members fit in her usual week, times four?" New: for the month that is about to start
it also counts **the hours that really stand on her calendar on the dates of that month**, date by date: a date with
its own hours counts with those (a date taken off counts nothing), every other date counts with her usual week.
The month is counted from the minute it starts to the minute it ends (after Astra): hours of its first day that had
already passed when it started count nothing.

The room for that month is the smaller of the two numbers. So:

- With no date changed, nothing changes for anybody: a month always has at least four weeks.
- Hours she adds on single dates make up for dates she took off. They never make room for more members than her
  usual week carries.

Maya takes Friday, January 15 off. Sam's next month (January 10 to February 9) has the Fridays January 15, 22, 29
and February 5. Without the 15th that is 6 hours, not 8. Mia (the longer-standing member) keeps her 6 hours; Sam's
2 hours no longer fit. On January 10 Sam's month is not charged and his membership is paused "because the host's
hours no longer have room for it" (as built since 29 December: "Paused because of Maya Chen's availability."). He gets the email and the line on his membership page that exist today. Maya
gets today's email too.

Mia's next month runs from January 20 to February 19: January 15 is not in it. Nothing happens to her.

The same count is used wherever a month starts:

1. at a renewal (when the old month ends, and again when the bank's hold arrives, for the month as it starts at
   the bank's own time);
2. when a paused member presses "Resume" (room is counted for a month that starts now);
3. when an invited person presses "Join" (the same; after Astra, already at the button and not only at the bank's
   hold), with the sentence a resuming is refused with.

**A holiday in July does not touch February.** Only the month a date falls in is counted. Maya enters two weeks off
in July now: every month until June renews as always.

Who gives way when the hours of a month are short is what it is today: the longest-standing members who fit keep
their place (and, with part 2, the members she chose give way first).

### Rule 2: she is warned before she saves, and told how many hours to add (part 2)

Maya paints January 15 away and presses "Save changes". Nothing is saved yet. In the place of the calendar she sees
the step "Fewer hours: what happens to my members" (the step that exists today for a cut of her usual week), with
this, in the founder's words:

> If you cut these hours, you would not have enough hours to keep all your members.
>
> Add 2 more hours between January 10 and February 9 to keep Sam's membership.

One "Add …" line for each member who would be paused, each with that member's own month. The number is what
makes everyone fit in that month who wants it (after Astra: so adding it really keeps Sam, and costs nobody else
their place). Then:

- **"Back to calendar"**: nothing is saved, and everything she painted is still there. She adds two hours on
  another date in that month and presses "Save changes" again: the step does not come, nobody is paused.
- Under it the members whose months fall where the hours are short, each with **"Keep"** or **"Pause on
  January 10"** (the day that member's month ends). The newest members start on "Pause". She can change which. The
  members she keeps must fit.
- One field, **"Message"**: what the paused members are sent with the pause. She may leave it empty.
- **"Save the new hours and these choices"**.

Nothing is sent to anybody at Save. Her choice is kept with the membership ("gives way first") together with her
message. It counts from that moment, at every member's renewal (after Astra): if she keeps Sam and chooses Mia,
Mia already stands behind Sam when Sam's month ends on January 10, although Mia's own month ends only on the 20th.
When the chosen member's month ends, the count of rule 1 runs with the hours as they are then:

- still short: the member is paused, and the email and the membership page carry her message: 'Maya wrote: "…"' (as built since 29 December: 'Maya Chen's message: "…"').
  The message stays with that pause (also when a "Resume" is started and not finished), and is gone with the next
  pause that is not one she chose him for;
- she has added the hours meanwhile: the month renews, and her choice and message are dropped.

The step looks at every coming month that her calendar's dates touch, not only the next one. Maya enters two weeks
off in July on January 3: the step comes at once and names July's months ("Add 4 more hours between July 10 and
August 9 to keep Sam's membership"). Her choice then waits until July.

When does the step come? When, after this Save, a member would be paused who would not have been paused before it,
or would be paused earlier than before it (after Astra). A Save that only moves hours, adds hours, or takes off a
date that no member's month needs, shows nothing. Choices she made in an earlier step stay as they are and are not
asked again; the walk stops for a member at the first month they would be paused in.

A cut of her **usual week** keeps today's step exactly as it is (keep, offer less time, pause after this month).
If one Save does both, today's step comes first, then this one.

### Rule 3: the member is told when there is room again (part 3)

Memberships never resume by themselves. Sam was paused on January 10. On January 16 Maya's calendar has room for
his 2 hours again in a month that would start that day. Then:

- on his Home screen a row stands: **"Maya Chen has room for your membership again"** with the button
  **"Resume"**, which opens his membership page with her, where "Resume membership" is, with the price and the
  agreement as today. The row has an "×". It stands only while there is room;
- he gets **one email** with the same sentence and a link to that page. One email for each pause, never a second.

Resuming is refused, as today, when there is no room at that moment ("The host's hours have no room for another
member at the moment. Please try again later."), now counted with rule 1.

## Whose decisions these are

**The founder's:** members are paused automatically and told; they never resume by themselves; the member is told
on Home and by email when there is room again; she is warned before she saves; the screen tells her that she can
add hours, how many, and between which dates, before she goes on; she chooses who is paused; she can add a
message; the two sentences of the warning.

**Mine (to tell him):**

1. The room of a month is the smaller of "usual week times four" and "the hours on the dates of that month". So
   extra hours on single dates never make room for more members.
2. The month's dates are whole dates in her time zone, from the day the month starts to the day before it ends.
3. Inviting still counts her usual week only (the box "Add time, then invite" counts in weekly hours). The check
   with dates comes when the invited person joins.
4. Her choice is "gives way first", looked at again when the month ends. Nothing is sent at Save.
5. Only members whose own months fall where hours are short can be chosen.
6. One message for everyone paused in this step, at most 300 characters.
7. The words "Back to calendar", "Pause on January 10", "Message", 'Maya wrote: "…"', and the Home row and email
   sentence "Maya Chen has room for your membership again".
8. When room comes back, every paused member whose time fits is told; the first to resume gets the room.
9. The "room again" email is sent from the start. It is a notice about the member's own membership, not an
   advertisement, so it does not wait for a postal address as the "a time opens" email does. A point for the lawyer.

## How it is built

**Part 1 (server only; no screen changes).**

- `src/lib/membership/month-room.ts` (new, pure): `monthSpan(startsAt, timeZone)` (the date and minute the month
  starts and ends at; the end is `monthEnd`), `minutesInMonth(weekly, dayHours, span)`, and `monthDates` (the two
  dates a screen names).
- `room.ts`: `hostMinutesForMonth(reader, hostId, startsAt)` = the smaller of `hostMinutes` and the minutes in that
  month. `keepsPlace` and a new `roomLeftForMonth` use it; `roomLeft`, `mostTimeFor`, `workOutCut` stay on the
  usual week.
- Callers: `close.ts` (`whyNoRenewal`), `charge.ts` (`whyNotAccept`, both branches, at the hold's own time),
  `join.ts` (`resume` and `join`).
- Tests for the pure count and for a renewal, a resuming and a joining with dates taken off; a check script on a
  private database that walks Maya, Mia and Sam through January.

**Part 2 (website and phone apps).**

- Database: `memberships.give_way_from` (the end of the month her choice was made for: a renewal on or after it
  drops the choice) and `give_way_note`.
- `coming-pauses.ts` (as built; its own file): `comingPauses(...)` (pure): walks every member's coming months in the order of their dates, up
  to the last date with its own hours, with the one rule of rule 1; answers who would be paused, on which day, and
  how many minutes are missing in which month. `placesKept` gets the order "members she chose give way last in
  line".
- `saveHours`: after the set is applied (inside the step, so nothing stays), compares the coming pauses before and
  after. A new one, and no choices sent: nothing is saved and the answer is the new step. With choices: every
  member the walk still pauses must be one she set to "Pause"; then the set, the marks and the message are saved
  together. A caller that does not know the step (an older app) saves as today; rule 1 still decides.
  (After Astra:) the check runs also when her usual week is no shorter; the step has a mark of its own, of what it
  was worked out from, and with a stale mark nothing is saved; "Add time, then invite" only adds hours and can never
  start the step.
- The step is sent as finished words (as `cutAnswer` does today), to the website's calendar and to the apps.
- The pause email and the member's page say her message, for a pause for "no room" only.
- As built: her choice is used up when the member is paused (a new pause clears it), and dropped together with
  the message when the bank accepts a month on or after `give_way_from` (not when the renewal is written: a card
  that fails first gives the member no place back). The message stays through the pause it was written for, and a
  "Resume" that was not finished leaves it; the membership page says it.
- As built, after Astra read the code: `give_way_from` is the very day the step named ("Pause on January 10"), and
  the look-ahead uses a choice up at a renewal that goes through, as a real renewal does, so she is asked again
  about a later month that is short. The hours to add count all her members (adding them keeps the named member
  whoever else keeps theirs). A member she had chosen before keeps what she wrote to them then. "Add time, then
  invite" looks at dates taken off too and refuses with its one sentence; it cannot show the step.
- Changed the same evening, after the founder saw the pictures (29 December 2026, his words: 'should we do like
  "Add 2 more hours.. OR: Choose members to pause.." and shouldn't the message box be in for each member if the
  radio button "pause" is selected?'):
  - the heading above her members reads **"Or choose members to pause"** (after an "Add …" line; with none, "My
    members" as before, since there is nothing it would be the other way to);
  - the message field stands **inside the box of each member whose choice is "Pause"**, and goes when she picks
    "Keep" (what she typed is still there if she picks "Pause" again). Each paused member has their own message:
    choices travel as `{ mark, members: [{ membershipId, choice, note? }] }`, and what is written for a member she
    keeps is not stored. A member she chose before has what she wrote then in their field (`wrote`); saved with
    the field emptied, that message is gone.
  - the row and the email of rule 3 read **"Maya Chen has new openings. Resume your membership while they are
    still available."** (subject "Maya Chen has new openings"). His words were "just created more openings … while
    the openings are still available". Mine are "has new openings": room also comes back when another member
    leaves, without her doing anything, and the row can stand for days, so "just created" would not always be true.
- The paused member's own page, after he saw it (29 December 2026, his words: 'something like "Paused because of
  {host name}'s availability." then {host name}'s message: "I am away...". remove all those "You can book Maya like
  any other customer"'): the page says **"Paused because of Maya Chen's availability."** and under it **'Maya
  Chen's message: "…"'**. The two sentences after the reason ("It costs nothing and gives no member time. You can
  still book Maya Chen like any customer.") are gone from the page of every paused membership, whatever paused it;
  a pause that waits for something still says so ("You can resume once that pause is over; we write to you then.").
  The pause email says the same reason and the same message line; to her it says "Sam Lee's membership with you is
  paused because of your availability." The grey paragraph about what resuming gives is, by his words of the same
  evening, one sentence: "When you resume, you get your membership at the price you had." (for a pause that keeps
  nothing of theirs: "When you resume, you get Maya Chen's membership as it is on that day."). Not changed: the
  email's own explaining sentences.
- Not taken from that read: an older open page that saves over newer hours (any Save of the calendar does; her
  choices still fit what is saved); her choice for a later month staying through a pause of the account; a row put
  away on a phone that stays open across a resume and a new pause.
- As built: the members she chooses among are the ones whose own coming month is short. A member whose own next
  month has all its hours is not offered (pausing her would not make the short month longer).
- As built: the apps say `datesStep: true` with a Save when they know the step, and send her choices as
  `datesCut`; the website's Save always knows it. The step travels in the shape of today's step, with
  `kind: "dates"` and `message` (the field's name and its 300 letters).

**Part 3 (website and phone apps).**

- Database: `memberships.room_back_told_at`, `room_back_closed_at` (as built: both emptied by a new pause; after
  Astra, not when a "Resume" that was not finished falls back to the pause, or he would get a second email).
- One reading, "could this member resume now" (`couldResume` in `join.ts`, used from `room-back.ts`): what `resume` itself checks (the membership is open, the person may
  agree, today's terms, room for a month that starts now). The Home row and the helper both use it (after Astra).
- Home (the shared gathering the apps use too): the row for each membership paused for "no room" where resuming
  is open and the member's time fits now.
- The helper (`membership/jobs.ts`): for memberships paused for "no room" and not yet told, the same check under
  her calendar's lock, then the email (and the phone notification that goes with an email) and the mark in one step.

Each part: tests, the real check on a private database, a look in a real browser (and on the phone for parts 2
and 3), Astra's review of the code, a pull request with CodeRabbit, the module record, the lawyer file.

## What is not built, and why

- **Reducing a member's hours for one month** (the founder's "or reduce the numbers of hours for that month").
  It changes a price the member agreed to and needs the member's yes; Astra and I advised leaving it out at first,
  and the founder did not insist. For a cut of her usual week the offer of less time exists already.
- **Paying back the unused part of a month that is already paid**, when she takes dates off in it. Today a month
  that has started is never touched, and time she cancels on a booked call is paid back. Astra advised paying the
  unused part back at the month's end. That is a money rule: it waits for the founder's word.
- **Telling a member ahead** that his membership will pause on January 10. Until that day it is not sure (she may
  add the hours), and the founder wants few emails.
- **A line for the host after she saved**, saying who pauses when. She is told in the step, before she goes on.
- **Inviting with dates counted** (my choice 3 above).
- **The reminder a few days before a month ends** still says a renewal is coming; it has never looked at room,
  also not for her usual week. When the month ends, the pause email says what happened.
- **Astra's three points that were not taken.** (a) Checking that at least one call can really be booked in the
  month (her shortest call fits, nobody else has booked the hour): the room rule has never looked at single calls,
  and counts hours. (b) A payment that replaces a bank hold that was lost: it stands for a month that had already
  started, which is never touched. (c) Switching a stopped renewal back on, taking back an offer of less time and
  accepting more time still count her usual week: if a month's dates are then short, rule 1 decides at the renewal.
- **Translations** of the new sentences: only when the founder says "translate".
- **Phone apps that are already installed** do not know the new step: they save without it and rule 1 decides.
  A "before launch" note, there are no real users yet.

## For the lawyer

One new section in `docs/for-the-lawyer.md`, with the part that makes each point true: a month is not charged when
her calendar has no room for it; the host's own message is sent to a member with a pause; the "room again" email
is sent as a notice about the member's own membership.
