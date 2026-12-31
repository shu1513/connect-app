# Plan 198: a new host sees and sets her call lengths on "My price"

The founder, 31 December 2026, looking at the five screens of step 2: "should we add call length at the bottom?
so the 3 lengths of calls customer can choose to reserve?" Until now a new host was never asked. She silently got
15, 30 and 60 minutes, and could change them later on her hours page. Maya types $80 per hour, and customers could
then reserve a 15-minute call for $20 that she never knowingly offered.

## What the founder decided, from pictures

- **Where:** on "My price", not under the calendar of "My available hours" (my view and Astra's, each formed
  separately; he took it). The rows show a price beside each length, so they belong next to the price she types.
- **Opened from the start**, with 15, 30 and 60 filled in. He was shown a folded line first and said: "I don't know
  about if starting out already folded and preselected is good. how about starting out opened".
- **Astra's layout** ("I like Astra's version too"): the rows stand right under "$1.33 per minute", and the fee
  sentence comes after them. Narrow boxes, a plain × with no circle, "+ Add call length" as underlined words.
- **No "1 hour" under the 60 row** ("I don't think you need the '1 hour' text at the bottom").
- **The button reads "Add call length"** (his question; "Add length" before). "Call lengths I offer" stays.

## What is built

### The website's "My price" (`/start`, second part of the one profile form)

From top to bottom: her country, "Price per hour, in US dollars" with its box, "$1.33 per minute", then

    Call lengths I offer
    [15] minutes      $20.00   ×
    [30] minutes      $40.00   ×
    [60] minutes      $80.00   ×

then the fee sentence, "How do you offer paid calls?", the Host Agreement line and "Continue". No fold, no border,
no sentence. A price beside a row follows both what she types in the price box and the minutes of the row. While
the price box is empty or its red line shows, the rows show no price.

A press on × takes the row away at once and "+ Add call length" appears under the rows. The last row has no ×: she
offers at least one length. "+ Add call length" adds an empty box with the cursor in it.

**Saving.** The rows are fields of the same form (`length`, one per row), so "Continue" sends them with the rest:

Her profile and her lengths are written in one database step: both are saved, or neither
(`createHostProfile` and `updateHostProfile` take what else is to be written in their step; `saveCallLengthsIn`
writes her lengths there). The lengths are checked by the same rule as on her hours page (one to three, 5 to 360
minutes, whole numbers, the same number twice counts once; an empty box is no length). Her calendar is made for it
if it is not there, and nothing else of it is touched (a change of her notice or her break made elsewhere at the
same moment is not put back). A refused length brings her back to "My price" with the hours page's own sentence,
and no profile is made. A form refused for any other reason (a taken address, no language) writes no lengths.

Why one step (Astra's two checks, 31 December 2026): written after her profile, a failure in between would have
left her profile with 15, 30 and 60 while she believed hers were saved; written before it, a refused profile left
lengths behind that the form did not show, and two presses at the same moment could mix them up.

A form that sends no `length` field at all (a page that was open while this went live) changes nothing: she gets
15, 30 and 60 as before. A host who comes back to "My price" with "Back" sees the lengths she saved, and "Continue"
saves her changes the same way (`saveFromStart`). A refused length always brings her back to "My price", never to
the first part.

**What the browser tab keeps.** The form already keeps what she typed in the tab until her profile is made, so a
refused form or a reload does not empty it. Her rows are kept with it: without that, a form refused for another
reason would come back with 15, 30 and 60 in place of what she had typed.

### The rows themselves (one piece, used on "My price" and on her hours page)

`src/components/call-lengths-field.tsx` gets the look the founder chose, in both places: boxes as wide as three
digits with the number in the middle, a plain × (still 44 by 44 to press), 6 pixels between rows, and
"+ Add call length" as underlined words. The length in words under a box ("2 hours 15 minutes" for 135) stays only
for more than 60 minutes: nobody needs "1 hour" under 60.

### The phone apps

The apps' form for applying to host (`mobile/src/app/hosting/profile.tsx`) is the same step as the website's two
parts. It gets the same rows under the price and its per-minute line, before the fee sentence, with 15, 30 and 60
filled in.

- The server's answer for the form carries the rows for someone who is applying (`lengths`: the label, the word
  "minutes", the words of the two buttons, the limits, 15, 30 and 60). An app installed before this does not read
  it and shows no rows; a server from before this sends none and the new app shows no rows.
- The app sends her lengths with the form as the boxes show them (`lengths: [15, 30, 60]`), and an empty list when
  she cleared them all, which is refused. `POST /api/app/hosting/apply` writes them in the same step as her
  profile, as the website does, and says a refused length with the hours screen's own sentence. An app from before
  sends none, and she gets 15, 30 and 60.
- The rows are the hours screen's own (`LengthRows`), moved to a file both screens use. There too the × loses its
  line, and the length in words stays only over 60 minutes. "+ Add call length" comes from the server's words.

## Words

- `addLength`: "Add length" becomes "Add call length" (website and apps, they share the word).
- Nothing else is new: "Call lengths I offer", "minutes" and the refusals are the hours page's own.
- The other 24 languages show the English "Add call length" until the next translation round (the founder's rule:
  a round starts when he says "translate").

## What is not built, and why (kept up to date)

- **Notice, break and how far ahead** stay on the hours page only. He asked for the call lengths.
- **A sentence that explains the rows.** None: his standing rule.
- **Nothing for the lawyer:** no agreed sentence, price rule or legal page changes.
- **A browser with scripts switched off** can change the numbers in the boxes but cannot add or take away a row:
  "+ Add call length" and the × need the page's script, as they always did on her hours page. Before launch this
  is not worth a second, script-less form.
- **A very low price with a very short call** (Astra's check of the plan): at $4 per hour a 5-minute call costs
  33 cents, less than the 50 cents a card payment must be, so nobody could book it. This was already so on her
  hours page and is not new here. Not built: it needs the founder's word on what she should be told (a red line
  under that length, or a higher lowest length). Before launch.
- **A form left open while she changed her lengths elsewhere** (Astra's check of the code): a host who opens "My
  price" with "Back", changes her lengths on her hours page in another tab, and then presses "Continue" on the old
  form gets the old form's lengths. Every field of an old form behaves so (her price too). Not built.
- **`scripts/booking-check.ts` was not run:** it needs a host with finished Stripe payouts in the database, which
  the private check database of this build did not have. The saving of her choices it covers is also walked by
  `scripts/app-calendar-check.ts`, which was run.

## How it is checked

- Automatic tests: the lengths read from a form, the words, the apps' form body.
- `scripts/two-steps-check.ts` (walks `/start`): the rows stand on "My price" between the per-minute line and the fee
  sentence; a form with no lengths leaves 15, 30, 60; typed lengths are saved; a wrong length is refused and no
  profile is made; "Back" shows the saved lengths and saves a change.
- `scripts/app-hosting-check.ts`: the same for the apps' answer and `apply`.
- The older scripts around these rows (`hosting-browser-check`, `app-calendar-check`, `journey-check`) are run
  again.
- Pictures of the real screens for the founder, website and iPhone.
