# Plan 163: add time, then invite

The founder, 22 December 2026, asked what happens when a host invites a customer to her membership and her hours
have no room for one more member. Until now:

- Right after a call, the button "Invite Sam to your membership" was simply not there (plan 124, my choice). She was
  not told why.
- On her list of people the button was there, and a press answered "Your weekly hours have no room for another
  member: a member needs 2 hours a month, and 0 minutes is free. Add weekly hours first."

The founder: "maybe the offer membership button still exist but once the host clicks on it, it would have a pop up
saying to offer this membership, you need 1 more hour of available time in your week, along with the calendar so she
can mark which hour". I proposed three changes to that (the number from her own membership, the calendar starting on
"Members only", one button that saves and invites). The founder: "I like what you suggested", and asked for the same
box on the list of people, with the same line.

## What is built

Maya has 2 open hours a week, which is 8 hours a month. Her membership holds 2 hours a month. Three members and one
open invitation use all 8 hours. She has just had a call with Sam.

- **The button is always there**, right after a call and on her list of people: "Invite Sam to your membership".
  With room it invites at once, as before.
- **Without room, the press opens a box**: on the website a box over the page, in the phone apps a screen of its
  own (as "Propose another time", plan 156). Its title is "Invite Sam". One line says what is missing: "To invite
  Sam, add 30 more minutes to your week." Under it is the calendar of her hours, the one she already knows.
- **The number is hers.** Room is counted as her week times four (plan 19, row 9). A membership of 2 hours a month
  needs 30 more minutes a week. The line counts down as she marks time, and goes when it is enough.
- **What she marks starts as "Members only"**, in blue, with the calendar's own line that says so. She can change a
  block to "Everyone" in its box. Both count.
- **One button: "Save and invite Sam".** It is grey until she has marked enough. A press saves her hours and sends
  the invitation. The page then says that Sam is invited, as it always did.
- **Closing the box** saves nothing and sends nothing.

## How it is built

- `src/lib/home/invite-hours.ts`: the plain part, for the website and the apps. What a week of hours holds
  (`weekMinutes`, which `hostMinutesInFourWeeks` now is, times four), what is still missing, and the words.
- `weekNeededToInvite` (`src/lib/membership/after-call.ts`): null when one more member fits now, else what her week
  must hold in all. The page after a call and the list of people both ask it.
- `addTimeThenInvite` (`src/lib/membership/add-time-invite.ts`): her hours are saved by the step that always saves
  them, then `invite` is called, which checks everything again. Nothing new decides who may be invited.
- Website: `InviteHours` draws the box with the same `HoursGrid`; the button is a link to the same page with
  `?hours=…` in its address, and the page draws the box open.
- Apps: the screen `invite-hours`, with the apps' `HoursGrid`. It sends her hours with the existing steps
  `POST /api/app/contacts/[key]/invite` and `POST /api/app/calls/[id]/invite` (`{ hours }`). No new address.

## Which points are whose

The founder's: the button stays; a box with the calendar; the line's words; the same on the list of people.

Mine (the founder said "I like what you suggested" to the first three; the rest were not said before building):

- The number comes from her own membership and her own week.
- New time starts as "Members only".
- One button saves and invites; it is grey until there is enough.
- That button stays in sight at the bottom of the box (website) and of the screen (apps) while the calendar moves
  under it: the calendar is taller than a screen, and a button below it would be out of sight.
- In the box, the calendar's two grey lines (the time zone, how to drag) are left out. The line about what to add
  stands in their place.
- "Add hours" (typed times, for a keyboard and a screen reader) stays under the calendar, as on her hours page.
- The box does not ask before it closes. What she marked and did not save is gone.
- 3 stars or fewer still takes the button away after a call (plan 124).

## What is not built, and why

- **The two steps are not one.** Her hours are saved first, then the invitation is sent. If the invitation is
  refused after that (she invited this person 5 times in 30 days, or someone else took the room in that second),
  her new hours stay, and the box says why Sam was not invited. Joining the two would mean rewriting how hours and
  invitations are saved, for a case that needs two things to happen in the same second.
- **Taking hours away in the box.** She can move and remove blocks there as on her hours page. If that would leave
  too little time for her members, nothing is saved and one sentence says so; the step in which she chooses for
  each member is on her hours page only.
- **Only her usual week counts.** Time she adds for one date only does not count toward room (plan 19, row 9), so
  the line does not count down for it.
- **Without JavaScript** the website's box does not open. The apps and any browser with scripts work.
- **A host whose members would need more than a whole week** (168 hours) gets the old sentence and no box.
- **Phone apps installed before this change** now show the button after a call where they showed nothing, and a
  press answers with the old sentence ("… Add weekly hours first."). They have no screen for the calendar.
- **Gap 2 of the same talk**: room looks at her weekly hours only, not at what regular customers have booked. That
  is a rule change and waits for the founder.
- The box does not draw her booked calls or the people who wait for a time (plan 162), as her hours page does. It
  is about her usual week only.
- An invitation refused after her hours were saved (she invited this person three times in 30 days, say) keeps the
  hours. The website then shows the reason on the page she came from; the app shows it on the screen.
