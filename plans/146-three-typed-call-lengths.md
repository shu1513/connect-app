# Plan 146: a host offers up to three call lengths, and types them

The founder, 18 December 2026, after looking at pictures of how lengths worked: "the host offers 3
types of call lengths that customers can choose. one long list of 72 lengths is stupid", "I think
hand type the call length is better. with the up and down arrow (the standard one)", "with the
default of 15 minutes, 30 minutes, 1 hours already pre-selected with prices next to them so hosts
can see", "the host can offer up to 3 but doesn't have to be 3", and about a price of "Free":
"there is no free calls here. remember we have the minimum price."

## How it was

Maya is a host. On "Available hours", under "Your choices", she picked a "Shortest call" and a
"Longest call", each from one list of 72 entries (5 minutes to 6 hours, in steps of 5 minutes).
The app then offered every step of 5 minutes between the two. Ben, her customer, got all of them:
with the starting choice of 15 minutes to 1 hour that was a drop-down list of 10 lengths
("20 minutes, $33.33", "25 minutes, $41.67", …); with 5 minutes to 3 hours it was 36.

## How it is now

### Maya's side

Under "Your choices" the part is headed "Call lengths", with "Minutes" and "Price" written once
above the rows. Each length is one row:

- a number box for the minutes, the standard one with the small up and down arrows;
- from 1 hour on, the length in words under the box ("2 hours 15 minutes"), so she can check what
  she typed;
- the price of a call of that length at her price, on the right ("$225.00"). It follows as she
  types. A number that is not a length shows no price;
- a small × that takes the row away. The last row has no ×.

Under the rows stands "Add length" while she has fewer than three rows. It adds an empty box and
puts the cursor in it.

A new host starts with three rows: 15, 30 and 60.

The grey paragraph about steps of 5 minutes and Stripe's 30 cents is gone from this part.

### Ben's side

On Maya's page, under "Call length", Ben sees one row per length, shortest first, the length on
the left and its price on the right: "15 minutes … $25.00", "30 minutes … $50.00", "1 hour …
$100.00". He presses one; its row is marked and the calendar shows the times for it. The one
marked when the page opens is the one closest to 30 minutes, as before.

If Maya offers one length there is nothing to choose: Ben reads that length and its price as
plain words, with no button.

Where Ben books a call at a time there is no drop-down list of lengths any more, on the website
or in the apps. (Two small lists stay as they are, each now with at most three entries: the one
Maya herself uses to keep a time for one person, and the one for a "call now" with a chosen
length, which only a host with free calls from before 19 November 2026 still shows.)

A member's own calendar on her page ("mlength") gets the same rows, without a price, since a
member books with membership time.

### The rules

1. A host offers one, two or three lengths. Never none, never four.
2. A length is a whole number of minutes from 5 to 360 (6 hours). Odd lengths are allowed: 16
   minutes, 135 minutes.
3. The arrows move by 1 minute.
4. The same length twice counts once.
5. A row left empty is not a length; it is dropped when she saves. With every row empty nothing
   is saved: "Offer at least one call length."
6. A number outside 5 to 360, or not a whole number, is refused and nothing is saved: "A call
   length is from 5 to 360 minutes." On the website the browser's own number box already stops
   such a number before the form is sent, with the browser's own words.
7. After a save the rows stand shortest first. While she types they stay where they are.
8. Members' bookings, "call now", kept times and proposed times read the same lengths, as before.


### A host who has a longer list today

Nothing is changed in the database. Wherever the app reads a host's lengths (one function,
`readLengths`), a stored list of more than three is read as three: her shortest, her longest, and
the one closest to 30 minutes (the shorter one when two are equally close). A list of 15 minutes
to 1 hour reads as 15, 30 and 60. A list of 5 minutes to 3 hours reads as 5, 30 and 180. A list
of 30 minutes to 1 hour reads as 30 and 60, since the one closest to 30 is her shortest.

Her settings show those in the boxes, and her next save stores them. Until then the long list
stays in the database, read as three.

What this does to things already asked for, for a length that is no longer one of her three (say
20 minutes). All of it is what the app already does when a host changes her lengths by hand:

- A request that is already waiting for Maya's answer can still be accepted, and one in its card
  step can still finish that step: neither looks at her lengths again.
- A new request for that length is refused.
- A time Maya is keeping for one person, or has proposed, at that length can no longer be booked.
  A kept time goes on holding its place in her calendar until she removes it or it runs out.
- A member with very little time left may find that none of the three lengths fits it, where one
  of the old steps did.
- Booked calls are not touched.

The app has no real hosts yet, so nobody is waiting.

## The phone apps

The same on both sides.

- **Her settings.** Three rows as on the website. A phone has no standard number box with arrows,
  so the box opens the number keyboard and has no arrows. The price beside a row is worked out in
  the app from her price per 15 minutes, which the server now sends with the screen, by the same
  rounding as the server's (`bookedTotalCents`: to the nearest cent, a half goes up). A number
  that is refused is refused by the server, in the server's words, like every other choice on
  that screen.
- **Ben's side.** The rows with the price on the right, and plain words for a single length. The
  server sends each length's words and its price as two more fields beside the finished sentence
  it sent before.
- **An app that is already installed** keeps working. The server still sends what that app
  reads: the two labels, the list of choices, her shortest and her longest (the ends of her three,
  and the list also names her own lengths, so an odd one such as 16 minutes can be shown). When
  such an app saves "shortest" and "longest": if they are still the ends of what she has, her
  lengths are left as they are; if she changed one, her lengths become those two ends and the
  length closest to 30 minutes between them, by the same rule as above. For Ben such an app shows
  the three lengths as its buttons, as it showed six before.

## Whose choice each point is

The founder's: at most three and fewer allowed; typed in the standard number box with arrows;
15, 30 and 60 to start with; the price beside each length; no long list for the customer; no
"Free" anywhere new.

Agreed with the founder in the drawing they tried: any whole minute; a row per length for the
customer with the price on the right; × and "Add length".

Taken from Astra's design (asked for by the founder): "Minutes" and "Price" above the rows; rows
that stay still while she types and are sorted after a save; plain words for a single length;
a longer list read as shortest, closest to 30, longest; deleting the grey paragraph.

Mine: the arrows move by 1 (Astra's too; my first draft had 5); an empty row is dropped rather
than refused; the browser's own check on the website rather than messages of our own under each
box; the number keyboard without arrows in the apps; no change to the database.

## Not built, and why

- **A price of its own for each length.** Not asked for. A call's price follows its length.
- **Boxes for hours and minutes.** One box for minutes is what the founder asked for; the words
  under the box say the hours.
- **Arrows made by hand in the apps.** A phone's number keyboard is its standard way.
- **Our own short messages under each box** ("Minimum 5 minutes", "Already added"). The
  browser's number box refuses a wrong number by itself, and the same length twice is simply
  counted once. Less to build and nothing to read.
- **Rewriting the stored lists.** Reading a long list as three does the same with no change to
  the database.
- **The two small lists that stay** (see above): a kept time's length, and a "call now" with a
  chosen length. Each has at most three entries now, and a paid "call now" has no length at all.

## For the lawyer

The paragraph that told a host, where she sets her lengths, that Stripe's part of the fee includes
a fixed amount for each paid call "so on a short call at a low price it takes a larger part" is
no longer on that screen. The fixed amount is still said where she sets her price and in the
Payment Terms. Written into `docs/for-the-lawyer.md` with this change.

## The grey sentences on the same page (added while building)

The founder, on seeing the first picture of the new settings: "we don't need to say 'Changing
this moves your future open times. Calls already booked do not move.' also we should remove
descriptions that are unnecessary or shorten the ones we absolutely must have", and "instead of
the heading 'Shortest notice', we can just use a short description as the heading and skip the
description".

So, on the host's calendar page, website and apps:

- Gone: the sentence under the time zone; the two under "Shortest notice"; the two under "Break
  after each call"; the one under "Time off"; the two under "Taken by your own bookings".
- "Shortest notice" is now "How soon before a call it can be booked" (my wording; the founder
  asked for a heading that says it).
- Under "A time for one person" five sentences became two: "Keep a time for a past customer.
  They can book it without waiting for your answer." And "There is nobody you can keep a time
  for right now." lost its second sentence.
- An installed app expects these parts, so the server sends them empty; the new app shows
  nothing for an empty one. (An installed app shows a little empty space there.)

No rule changed. The removed sentences are listed in the lawyer file.

## What Astra found in this plan

Astra (GPT-6.3 Astra, high effort) read the plan against the code before anything was built: 8
points, "Sound to build: no".

Taken: an installed app would have refused the whole calendar screen without its note under the
lengths, so the note is still sent, empty; a length too cheap for a card was no longer offered
(taken out again after the look at the code, see below); the old app's two ends are checked as lengths, so an odd end such as 16 minutes is
taken; and four places where this plan said something the code does not do (a waiting request
can still be accepted, a kept time goes on holding its place, a member with little time left,
and the two small lists that stay), which are now said as they are.

Not taken: turning those two small lists into buttons. They have at most three entries, one is
the host's own, and the other is shown for no host who charges.

## What Astra found in the code

Astra (GPT-6.3 Astra, high effort) read the finished code: 8 points, "Sound to merge: no".

Three of them (a member who could book nothing, a host at the lowest price whose every length
was too cheap and who then could not be called at all, a kept time she could choose and not
save) all came from one rule I had added after Astra's look at the plan: not offering a length
whose price is under what a card can be charged (50 cents). That rule is **taken out again**.
Such a length is shown and refused when it is booked ("This call is too short to be charged
for."), as it was before this plan. It only exists at the trial price of $1.00 for 15 minutes
(5, 6 and 7 minutes), and she sees the price beside the box.

Taken: the app sends her typed lengths without the old two ends, so a server from before
refuses the form where it would have saved the old range and said "saved"; the server refuses
"lengths" that are not a list; on the website the rows are drawn afresh when her saved lengths
change, not when anything else about her calendar changes (typing was lost when she saved her
hours in between); taking a row away in the app closes the keyboard, so the cursor cannot land
in another length's box; two checks that did not test what their sentence said.

Not taken: letting the app's box hold signs that are not digits so that the server can refuse
them. The box shows exactly what will be saved ("12.5" typed is "125" in the box as she types),
and a price stands beside it.

## What CodeRabbit found

Five points, all marked minor; none taken.

- Two are about the website being put back to the version before this one after a host has
  typed lengths: the old version does not read a length such as 16 minutes, and an old settings
  save writes the whole range again. True; going back would need her lengths looked at by hand.
  There are no real hosts yet.
- A customer who is in the card step for a kept time, at a length that an old long list had and
  the three read from it do not, at the moment this goes live: the step ends without a call.
  Nobody is in that step: the app has no real customers yet.
- An installed app and the website saving the same host's settings in the same instant: the
  older save can win. Two saves in one instant by one host, and both always could overwrite
  each other.
- On the website, lengths typed in another order and saved (60, 30, 15 where 15, 30, 60 were
  saved) stay in the typed order on the screen until the page is opened again. What is stored
  and what a customer sees are in order.

## The files

- `src/lib/booking/rules.ts`: `MIN_LENGTH_MINUTES`, `LENGTHS_MOST`, `isLength`, `threeLengths`,
  `readLengths` (reads at most three), `DEFAULT_LENGTHS` = 15, 30, 60. `LENGTH_CHOICES_MINUTES`,
  `LENGTH_STEP_MINUTES` and `lengthRange` go; an installed app's lists and its two ends are
  `OLD_LENGTH_CHOICES_MINUTES` and `lengthsFromEnds`.
- `src/lib/booking/calendar.ts`: `saveCalendarChoices` refuses a wrong length and more than three.
- `src/lib/booking/calendar-words.ts`: the new labels and the refusal; the hint goes.
- `src/app/host/calendar/page.tsx`, `actions.ts`, and a small part that runs in the browser,
  `src/components/call-lengths-field.tsx`, for the rows, the price as she types, × and "Add length".
- `src/app/h/[handle]/page.tsx`, `src/lib/profiles/host-page-words.ts`, the look in
  `globals.css`; `src/components/length-choice.tsx` is deleted.
- `src/lib/app-door/calendar.ts`, `host-page.ts`, `types.ts`: the new fields beside the old ones.
- `mobile/src/app/hosting/calendar.tsx`, `mobile/src/lib/calendar-rules.ts`,
  `mobile/src/app/h/[handle].tsx`, `mobile/src/lib/host-rules.ts`.
- Tests beside each rule; the check scripts that name the old controls (`booking-check`,
  `now-check`, `app-calendar-check`, `phone-size-check`).

## How it is checked

- Tests of the rules: what is a length, a long list read as three, the save refusing, the app's
  price by the same rounding as the server's.
- The check scripts above, on a private check database with a test website.
- By hand in a browser at a phone's width, with pictures for the founder: her settings (three
  rows, an odd length, one removed, one added), and Ben's page with three lengths and with one.
- Not checked by a machine: the apps on a real phone.
