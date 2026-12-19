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

There is no drop-down list of lengths any more, on the website or in the apps.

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

What this does to things already asked for: a request, a kept time or a proposed time for a length
that is no longer one of her three (say 20 minutes) is refused when it is acted on, in the words
the app already has for a host who changed her lengths. Booked calls are not touched: a booked
call never looks at her lengths again. The app has no real hosts yet, so nobody is waiting.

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
- **"Call now" with lengths** keeps its buttons as they are; with at most three they fit.

## For the lawyer

The paragraph that told a host, where she sets her lengths, that Stripe's part of the fee includes
a fixed amount for each paid call "so on a short call at a low price it takes a larger part" is
no longer on that screen. The fixed amount is still said where she sets her price and in the
Payment Terms. Written into `docs/for-the-lawyer.md` with this change.

## The files

- `src/lib/booking/rules.ts`: `MIN_LENGTH_MINUTES`, `LENGTHS_MOST`, `isLength`, `threeLengths`,
  `readLengths` (reads at most three), `DEFAULT_LENGTHS` = 15, 30, 60. `LENGTH_CHOICES_MINUTES`,
  `LENGTH_STEP_MINUTES` and `lengthRange` go, but for what an installed app still needs.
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
