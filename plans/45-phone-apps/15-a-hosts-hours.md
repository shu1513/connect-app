# Phone apps, part 15: a host's hours and rules

**Status:** a plan only. Written 20 November 2026 by the builder alone. Part of plan 45. Astra
checked it once ("ready with changes"); its points are worked in (the list is at the end).
Read again against the code on 27 November 2026, after pull request 123. One line of
`src/lib/booking/calendar.ts` changed, and it needs nothing from this part: when a host cuts
her hours, a membership that was paused or ended in the same moment (one of the two accounts
was paused, plans 52 and 53) is left exactly as it is. The app shows the choices the server
sends for each member, as decision 4 already says. It is read once more on the day it is
built.

## For the founder: what this is

The host's calendar settings from the app: the hours she is open each week, time off, the
shortest and longest call, the break after a call, how much notice she needs, how far ahead
people can book, her time zone, and which hours are for members only.

## What is there today (read in the code)

`src/app/host/calendar/` and `src/lib/booking/calendar.ts`, `rules.ts`:

- **Choices** (`saveChoices`): the shortest and the longest call (5 minutes to 6 hours, in
  5-minute steps, plan 15), the break after a call (her choice, never less than 2 minutes,
  plan 42), the notice, how far ahead, the time zone.
- **Weekly hours** (`addHours`, `editHours`, `removeHours`): per weekday, from and to, in her
  zone; a stretch past midnight is entered on two days; hours can be for members only.
- **Time off** (`addOff`, `removeOff`): from a date and time to a date and time, so it can be
  part of a day.
- **A list of the time her own bookings as a customer take** (`ownBookingsTakingTime`), with
  links.
- **Cutting hours that members rely on** (`cut/page.tsx`, `previewWeeklyHoursChange`,
  `saveCutAction`, `src/lib/membership/room.ts`): calls already booked stand. What the page
  shows is what the cut does to members' room and to invitations that would be withdrawn,
  and it asks her to choose for each member: keep, pause, or make a smaller offer. The form
  carries a mark of what was shown; if the picture has changed since, or a needed choice is
  missing, nothing is saved and it is shown again. A cut that touches nobody saves directly.

## Decisions (the builder's)

1. **The same functions, the same steps.** A cut that touches members shows the website's
   preview from the server, takes her choices, and sends them with the preview's mark; if the
   mark is stale the app shows the new preview and asks again. Nothing new is invented.
2. **Hours are typed with the phone's time picker and shown in the host's own zone** (the one
   saved on her calendar, not the phone's), with the zone named on the screen. A stretch past
   midnight is entered as on the website.
3. **Time off** with the phone's date and time pickers, from and to.
4. **Every list of choices comes from the server,** so a later change of the allowed values
   needs no new app version.
5. **While memberships are not fully on for the apps** (part 13's switch): the app does not
   let a change of hours quietly do something to members. Members-only hours are shown but
   cannot be changed from the app, and a cut that would need a choice about a member is
   refused with "this change affects your members; it cannot be made here right now". The
   same refusal meets a cut that would withdraw an open invitation (which today needs no
   choice and would happen silently), and making hours members-only. The server decides this
   inside the saving itself, so an invitation made between the preview and the press is
   protected too. Hours that touch no member and no invitation are changed freely.

## How it is tried

- `booking-check`, `member-calls-check` and `membership-check` unchanged and green.
- Check script for the app's addresses: each save and each refusal; a cut with a stale mark;
  a cut that needs choices without them; a cut that touches nobody; a stretch past midnight;
  time off for part of a day; a zone change; decision 5 in each position of the switch.
- App tests: showing hours in a zone other than the phone's.
- On the Android test phone, with pictures: adding and removing hours; time off; the shortest
  and longest call; a cut that touches a member, with its preview and choices.

## Keeping the 4.9%

No money moves here. Decision 5 keeps the calendar from becoming a side door to membership
changes while those are out of the apps.

## Astra's check (20 November 2026): "ready with changes", worked in

1. *The preview's mark is not a ticket for having looked;* it says the picture is still the
   same. Described as it is; decision 1.
2. *The preview is about members, not about booked calls,* which stand. Corrected.
3. *Missing:* the choices per member, the shortest and longest call, the break's 2-minute
   floor, the list of her own bookings, time off for part of a day, a stretch past midnight.
   Added.
4. *With memberships out of the apps, an hours change must not touch members unseen.*
   Decision 5.

## Read against the code on the day it is built (29 November 2026)

Read against `main` after pull request 144, on top of part 14b (pull request 145). What the
day's code changes in this plan:

1. *A time kept for one person* (plan 56) now lives on the website's calendar page too. It is
   part 15b and is not in this part: the app's calendar answer has nothing of it.
2. *The apps' switch has three positions* (part 13): "on", "on, but nothing is bought in the
   app", and "off". Decision 5's "fully on" is the first one alone. It is asked of the one
   rule every membership address asks (`mayInApp`, the step "host_sell": what sets or brings
   back what members pay), not of a rule of this part's own.
3. *Decision 5 needs nothing new in the saving itself.* The website already saves a cut that
   touches nobody together with the mark of what was just worked out and "keep" for every
   member; if an invitation was made in between, the mark no longer fits and nothing is saved.
   The app's address does the same, and in the two other positions it refuses where the
   website would show the step.
4. *Decision 2, "the phone's time picker":* the app had none. The standard one for these apps
   is added (`@react-native-community/datetimepicker`, free). It is told to work in UTC and
   its hands are taken as they stand, so the phone's own time zone plays no part: what Maya
   sets is what the server reads, in her calendar's zone.
5. *Reading only reads.* The website's page makes a host's calendar row when she first opens
   it. The app's reading does not: a host who never opened her calendar is shown what it
   would start with, and the row is made by the first step that saves something.

## As built (29 November 2026)

**For the founder, in plain words.** A host can now do in the app what the website's calendar
page does: set the hours she is open each week, change or remove them, add time off, and set
her choices (time zone, shortest and longest call, notice, how far ahead, break). Every time
is in her calendar's own time zone, which the screen names; she picks times with the phone's
own time chooser.

One example of the careful part. Maya has a member, Ben, who has paid for 2 hours a month, and
she has invited Jay. She removes her Monday hours in the app. That would leave too little
room for Jay's invitation. So nothing is saved yet: the app shows her what the cut does
("1 open invitation no longer fits and is taken back: Jay") and asks what to do about Ben
(keep, offer less time, or pause). Only when she presses "Save the new hours and these
choices" is anything changed, and Ben and Jay are told by email, exactly as on the website.
While memberships are not fully switched on for the apps, the app does not do this at all: it
says "This change affects your members; it cannot be made here right now."

**What was built**

- `src/lib/booking/calendar-words.ts` (new, with a test): the sentences of the calendar page,
  of its step for a cut, and of what its forms answer. The website's actions read their
  answers from it; the pages' own sentences stay written in the pages, and the test looks for
  each one in their source.
- `src/lib/app-door/calendar.ts`, `GET /api/app/hosting/calendar` and
  `POST /api/app/hosting/calendar/{choices,hours,off,off-remove}`: the website's own
  functions, with the website's refusals.
- The app: `mobile/src/app/hosting/calendar.tsx`, `mobile/src/lib/calendar-rules.ts` (with
  tests), `mobile/src/ui/when.tsx` (the time chooser). The Hosting screen's step "Set your
  weekly hours" now leads there, and a host always has a button to it.

**The builder's choices (small):** removing a stretch asks no "are you sure?" (the website
does not either); on an iPhone the time wheels are shown in the page with "Done" under them;
a refusal in the step for a cut closes the step, and the next press shows it as things stand
then (the app never saves a change she did not press for).

**Checked:** `scripts/app-calendar-check.ts` (48 checks when first built, 55 after Astra's look), through the app's own addresses and
with a real test member (Stripe's test mode): reading without writing; each choice saved and
each refused; hours added, changed in one go, removed; midnight; a stretch past midnight;
time off for part of a day, read in her zone and not the phone's; another host's time off;
her own bookings as a customer; a paused account; a cut that touches nobody; a cut that would
take an invitation back (the step, a stale mark, a missing choice, a choice that is none);
decision 5 in the two other positions of the switch (the cut refused with and without
choices, hours for members only locked, plain hours free); saved with "less time" for the
member; nothing about a project, a contribution, a diary or a tip, and no email address or
account id in any answer. The website's own `booking-check`, `member-calls-check` and
`membership-check` unchanged and green.

**On the phones (29 November 2026).** Android test phone, as the test host: hours changed
with the phone's time chooser (09:00 to 18:00, while the phone itself is on Pacific time and
the calendar on New York time); time off added with the day and time choosers and kept by
the server as 09:00 to 12:00 New York time; the break changed and saved. As a host with a
real test member and an invitation: "Remove" on Monday showed the step for a cut with the
invitation named and the member's three choices; "Offer less time: 1 hour" was saved, the
member got the offer and the invitation was taken back. iPhone simulator: hours added with
the time wheels and removed again; a refusal shown ("The end must be later than the start.").
Everything made for the walks was removed again.

## Astra's look at the code (29 November 2026): "not ready", six points and smaller ones

Astra found decision 5 to hold for an ordinary cut, the app to have no power over members the
website does not give, and the website's own messages and steps unchanged. Its points:

1. *A change saved "as touching nobody" could take an invitation back after all (taken).*
   Maya's phone reads her week, her website adds half an hour elsewhere, and only then does
   the phone work out that removing Monday does not make her week shorter. It was then saved
   without the mark; if an invitation had been made meanwhile, it was taken back unseen. Now
   the saving itself, with her calendar held, refuses such a change when it would touch a
   member or an invitation after all (`changeWeeklyHours`, a new option `unseen` that only
   the app's address passes). The website's own way is unchanged.
2. *A paused host can read her calendar (not taken: this is meant).* A paused account reads
   and changes nothing, as on the Hosting screen and on the website. The brief's sentence
   was read the other way.
3. *Her choices for a member could still be changed on the screen after "Save" (taken).*
   While her choices are on their way, the step for a cut answers nothing, "Back" included.
4. *After a refused "Save" the step was closed, and the next "Remove" could save at once
   (taken).* If Jay declines his invitation while Maya is choosing, her save is refused
   (rightly: things changed). The app now asks the server only to LOOK (`look: true`, which
   never saves) and shows her the step again as things stand, with the refusal above it, as
   the website does. If the change no longer makes her week shorter, she is told so and is
   back on her calendar.
5. *A draft of "Your choices" could put an old value back (taken).* Maya changes only her
   break on the phone, then her time zone on the website. The phone used to send every
   setting as it first read them, the old zone too. Now only what she changed on this screen
   is kept as a draft; everything else is always what the server last said, and a save whose
   answer was lost clears the draft, so the screen shows what the server has.
6. *A host with no calendar yet could be told a wrong "free again" time (taken).* Her own
   bookings are now read with the break the screen shows.

Smaller, taken: choices for members sent with hours that are only added are refused, as on
the website; the list of choices may be as long as a host can have members; on an iPhone the
form takes the time as the wheels turn, so "Save" with the wheels still open sends what they
show. In the check script: every step refused for someone signed out; the lengths looked at
one by one; another host's real hours; the exact sentence for offering too much time; the
whole "free again" sentence; a move-and-shorten that leaves a member short with no
invitation involved, in both other positions of the switch; point 1's guard; the look-only
step; and the count that failed without a Stripe key.

**Not taken:** the time-off chooser starts on "tomorrow" by the phone's own date (she picks
the day herself); an app built before this part would not understand the new step's place
(no such app is in anyone's hands).

**Astra's second look (29 November 2026).** The guard of point 1 holds in all three positions
of the switch, every change that can shorten her week reaches the saving with a mark or the
guard, and the look-only step cannot save. Three follow-up points:

- *A look could make a calendar row for a host who has none (taken).* It no longer does.
- *If the look after a refused "Save" got no answer, the step was dropped (taken).* The step
  now stays as it was, with the refusal said. And when the look says why the step can no
  longer be shown, that reason is what she reads back on her calendar.
- *Saving "Your choices" sends all six settings (not taken).* Maya opens the phone, changes
  her time zone on the website, and then, without the phone's screen having been read again,
  saves a new break on the phone: the old zone goes back with it. The website's own form
  does exactly the same from a page that was opened earlier, and the phone reads again each
  time the screen comes to the front. Left as the website has it.

Smaller, taken: an iPhone's open wheels close when their form is emptied. `app-calendar-check`
stands at 56.

