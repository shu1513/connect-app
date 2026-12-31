# Plan 193: everything about her membership in the row itself

Decided by the founder on 30 and 31 December 2026, over four rounds of real pictures of the Hosting page. There was
no planning round: he chose from pictures, and this file records what he chose. Astra was asked once about the
design, before any of it was built, and once about the code.

## The problem, in his words

After plan 192 the row's button "See what this changes" still led to a second page, "Offer this membership?".

> "I don't think that is the best way. because it takes the user to another page. I think the user should be able
> to do everything there, including an option to add member only time slots."

## What stands now

**One button, and no second page.**

- The row's button reads **"Offer membership"** until her membership is on ("instead of just 'Save'"), and
  **"Save"** for a later change of its price or time.
- A change that touches nobody is saved by that one press. That is every first offer, and every change that leaves
  each member and each invitation as they are.
- A change that touches somebody is shown first, in the row itself, with its numbers and "Save this change" / "Do
  not change anything": an invitation that is taken back, a member who is paused or stopped, a member whose price
  goes down for good. The server decides which of the two it is (`src/lib/membership/touches-nobody.ts`), from the
  same reading that saving checks again; the website and the phone apps ask the same rule.
- What she typed stays in the fields while the row is drawn again for a step of hers. It travels in the page's
  address; nothing is kept anywhere else, and opening such an address saves nothing.

**Members-only hours, before she offers.** "before 'Save' or 'Offer membership' for the first time, the host first
selects if she wants to add more time slots just for members only."

- The button reads **"Add members-only hours"** (his words for it, in place of "Add hours just for members").
  Beside it: "Now: 2 hours a week."
- It opens her calendar in a box over the Hosting page ("a pop up of a calendar"), titled "Members-only hours". It
  is the box that "Invite Sam" already uses: at the top of the screen, nothing greyed out, the whole screen on a
  phone. What she paints there is for members only. "Save changes" closes the box, and she is back in the row with
  her price and time still typed.
- A host who can offer a membership may save such hours before she has offered one
  (`mayPaintMemberHours`). They count toward the room an offer needs, as all her hours do.

**The price field.** "the member price should have the dollar sign or whatever currency sign … maybe next to the
box we should include the text 'per 15 minutes'". The label is "Member price"; the sign of her money stands in
front of the field ("$", "A$", "£") and "per 15 minutes" behind it. The long label with her regular price in
brackets is still what a screen reader is told.

**The time zone, over every calendar she sets hours on.** The sentence "Times are in your calendar's time zone
(America/New York)." is gone. In its place stands the list of time zones itself, showing hers ("Eastern Time (New
York, Toronto)"); a zone she picks is saved at once. No word stands over the list: "do we need the text 'Time
zone'? probably not. people know what it is." (A screen reader is still told "Calendar time zone".) This is on the
"Available hours" page too, where the list left "My choices".

Found in the real browser while building, and fixed: picking a zone used to draw the page anew, which threw away
hours she had painted and not saved yet, and put the list back to the zone before. The zone is now saved without
opening the page again.

**The help line over the calendar.** It was "Press and drag on the calendar to add hours. Press a block to change
or remove it. On a phone, tap an empty time." He found it too long: the phone part "should only appear for
phones", and the whole line "don't need to be there after an user have successfully used it once or twice".

- With a mouse: "Press and drag on the calendar to add hours. Press a block to change or remove it."
- On a screen that is touched (and in the phone apps): "Tap an empty time to add hours. Tap a block to change or
  remove it."
- Either one is shown only while she has no hours saved at all. Once she has saved hours, it is gone. This is the
  simple form of "after she has used it once": nothing new is stored about her.

**Switching off.** "I think 'Switch off membership' should be tucked away a bit and not so inviting … and maybe a
pop up box with a confirmation?"

- "Switch off membership" is a small grey word at the foot of the row, under her members. The "Switch off" beside
  "Your membership is on." is gone.
- It opens a box that says what switching off does as things stand, with its numbers. "Not now" is the button;
  "Switch off" is a small underlined word. A press within half a second of the box opening is not taken.
- **The box stands in the middle of the screen**, with the page greyed out. He chose it from two pictures ("I like
  Picture B"); I had advised the small box at the word. With "Unlink" (plan 192) this is the second and last
  exception to the rule of no centre pop-ups (plan 172).

## The phone apps

- The Membership screen's button reads "Offer membership" or "Save". The app asks the server what the change would
  do; where the server answers that it touches nobody (`atOnce`), the app saves it at once. Why a change cannot be
  saved, or that nothing changes, is said on the same screen.
- The price field has "Member price" over it, the money's sign in it and "per 15 minutes" under it.
- "Add members-only hours" opens her calendar screen, as before, now also before she has offered a membership (the
  app asks for the calendar with `members=1`, and the server then sends the tick "Members only").
- "Switch off membership" is a small word at the foot of the screen. It asks first, in the app's own question box,
  with the server's sentences; its "yes" sends what the question came with.
- The calendar screen shows her time zone right over the calendar, as a link that opens the list; a zone she picks
  is saved at once. The sentence about the time zone is gone, and the help line shows only while she has no hours.
- An app from before this, on the new server, still works: its button leads to the screen of points, and its small
  "Switch off" too. It shows "Add members-only hours" only to a host who has a membership, as before. The new app
  on an older server leads to the screen of points too; there, picking a time zone over the calendar is refused.

## Astra's check of the code

Astra read the finished change (read-only) and raised nine points. Seven were right and are fixed (two of them
are one point here, number 4):

1. **An app from before this would have saved members-only hours as hours for everyone**, for a host who has not
   offered yet: that app shows the button, but asks for her calendar the old way and gets no "Members only". The
   button for such a host is now sent under a name of its own (`memberHoursBefore`), which an older app does not read.
2. **After a save that failed in the "Members-only hours" box, what she painted next was for everyone.** It now
   stays for members until a save goes through (website and app).
3. **A tab left open while someone else signed in in the same browser** could save the typed membership to that
   other account in one press. The form now names whose page it is, as Save on the calendar does.
4. **"1e1" typed as a price was read as 11.** What is not plain digits is now no price at all. A price that is not
   in whole cents ("7.509") is never saved in one press: she is shown what it would be saved as (website and app).
5. **An offer of more time made in another tab** was not part of what she confirms, so an older "Switch off"
   question could take it back unseen. It is part of the mark now.
6. **Picking a time zone in the app sent all her other choices with it**, as the phone last read them, and so could
   undo a change made on the website since. The zone is now saved by a step of its own (`…/calendar/zone`).

Left as they are, and why:

- **A time zone change that moves "today"** (a host with hours on today's date, who paints and then picks a zone
  where it is already tomorrow) still throws away what she painted and did not save. It needs a date of her own for
  that very day and a zone on the other side of midnight; she paints it again.
- **A host whose only hours are members-only hours** has a public page that shows her call lengths and "no open
  times", where a host with no hours at all reads as not taking calls. That was already so for a host with a
  membership; nobody but a member can book such hours. Changing it touches the rule every booking reads, so it is
  not part of this change.

## CodeRabbit's reading

Nine small points; seven fixed. The Enter key in the price field opened the calendar in place of offering (a
form's first button is the one Enter presses): it offers now. A time zone that is refused, or that never arrives,
is said under the list and moves nothing else, so painted hours and the typed price stay. A price cleared or not
plain digits is no longer swapped for the saved one. In the app, the fields are not typed in while her offer is
being sent, and the screen of points is not opened over wherever she has gone meanwhile. The two points about a
time zone change that moves "today" are the one left above.

## How it is built

- The row: `src/app/host/membership.tsx`, its steps in `src/app/host/membership-actions.ts`
  (`proposeMembershipAction`, `openMemberHoursAction`), the row's address in `src/lib/membership/row-address.ts`,
  the rule in `src/lib/membership/touches-nobody.ts`, the question box in `src/app/host/switch-off-button.tsx`.
- The page `src/app/host/membership/page.tsx` is removed.
- The time zone list: `src/components/calendar-zone.tsx`, saved by `saveZoneAction` in
  `src/app/host/calendar/actions.ts`. The help line: `src/components/hours-grid.tsx`, with its two sentences in
  `src/lib/home/hours-grid-words.ts`.
- Members-only hours before an offer: `mayPaintMemberHours` in `src/lib/booking/calendar.ts`, asked where hours are
  saved (website and app door), and `memberHours` in `src/lib/membership/host-page.ts`.
- For the apps: `src/lib/app-door/host-membership.ts` (`button`, `price.short` / `sign` / `per`, `switchOffAsk`,
  `atOnce`, `memberHoursBefore`), the step `zone` in `src/app/api/app/hosting/calendar/[step]/route.ts`, `src/lib/app-door/calendar.ts` (`forMembers`), `mobile/src/app/host-membership/index.tsx`,
  `mobile/src/app/hosting/calendar.tsx`, `mobile/src/hosting/hours-grid.tsx`.

## What is not built, and why

- **In the phone apps, a change that touches somebody still opens the screen of its points** ("Save this change").
  It is the app's way of asking a long question with numbers, and it is rare. On the website it is in the row.
- **In the phone apps the question before "Switch off" is the app's own box** at what was pressed. The box in the
  middle of the screen is the website's, as with "Unlink".
- **The hours screen of `/start`** keeps its own time zone list with the words "My time zone" over it (plan 181).
- **A second button "Offer and add members-only hours"** (Astra's idea) was left out: the order he asked for, hours
  first and then "Offer membership", needs no second button.
- **Counting how often she has used the calendar** was left out. "No hours saved yet" answers the same question
  without storing anything.
- **The new sentences are English only** until the next round of translating (plan 171).

## "Create membership", and what members get (31 December 2026)

The founder, while looking at pictures of a new host being shown memberships after her first call (that idea is
not built; see the memory of that day), about the row's own words:

- **The button reads "Create membership" the first time**, "instead of 'Offer membership'" (`formCreate`). Mine:
  "the first time" is a host with no membership at all; for one she has and that is not on (she switched it off)
  the button still reads "Offer membership", because there is nothing to create; "Save" while it is on.
- **The line under the two fields says what members get too**: "Members pay $100.00 a month and get 1 hour of
  talk time with me." (his sentence; it was "Members pay $100.00 a month."). Where her member price is lower than
  her regular price, the second sentence follows as before: "Your regular price for 1 hour is $100.00."
- **The phone apps:** the button's word and the two sentences are sent by the server, so the app says them too.
  The app fills the line itself while she types, and only an app built from this change hands in the time: an
  older build would show "{time}" as written. No app is in a store yet, so nothing is kept for older builds
  (a "before launch" note).
- Not changed, and asked of him: the question before an invitation still says "My members pay … and **have** …
  of talk time with me." (plan 195), and the second sentence of the line still says "**Your** regular price".
- English only until the next round of translating.

