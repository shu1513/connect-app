# Plan 171, part 6: Arabic from the right

Written on 25 December 2026, against main after part 5 (pull requests 674 to 676). The main plan is
`../171-the-app-in-your-language.md`; the rules of parts 1 to 5 hold here too and are not repeated.

## What the founder will see after this part

Nothing new today: Arabic stays closed, like every language. Once he opens Arabic, Noor (who reads Arabic)
sees every screen of the website and of both phone apps laid out from the right: what stands on the left
for Maya stands on the right for her, a calendar's week starts on the right, a "back" arrow points the
other way. A sentence that still waits in English (most of them, until he says "translate") reads
correctly inside that mirrored screen: its full stop stays at its end, and a name, a price or a time put
into an Arabic sentence is not torn apart.

Part 1 already turns a whole page (`dir` on the website's `<html>`, one `direction` on the apps' root).
This part does the rest.

## The count (today's code)

- **Website:** about 230 lines in 65 files name "left" or "right" in their look (188 margins and paddings,
  35 placed things, 8 corners, borders and slides), 80 of them on the founder's own pages. 11 lines in the
  one style sheet. Nine pieces work out a place from a pointer's x (the hours grid, the calls calendar,
  the week pickers, the time strips, the graphs).
- **Apps:** about 120 lines in 40 files (74 placed things, 19 borders, the rest slides and sideways lists).
  Six pieces work out a place from a finger's x (the hours grid, the home calendar, the week pieces).
- **Words:** 1,431 places fill a sentence's blanks through one function (`say`); every sentence is handed
  out by one function (`translated`). So the two rules about mixed lines are each built once.
- **Emails** are plain text: a mail program lays an Arabic email out from the right by itself. Nothing to
  build there.

## The rules

1. **"Start" and "end", never "left" and "right".** On the website the look's words become the ones that
   follow the page's direction (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `rounded-s-`,
   `border-s-`); in the apps `start`, `end`, `marginStart`, `borderStartWidth` and their like. English and
   the 23 other languages look exactly as today.
2. **What does not turn**, and why, each written where it stands:
   - a thing placed in the middle (`left-1/2` with its half-step back): the middle is the middle;
   - the stage of a call (the other person's picture, one's own small picture, the buttons on the
     picture): it is a picture, not a text; the chat beside it turns;
   - graphs with time along the bottom (results of posts, followers, requests): they keep running from
     left to right, as Arabic money pages draw them, inside a box that says so; their headings and numbers
     turn. A calendar is not a graph: its days run from the right. (My choice; the walk in part 7 can
     reopen it.)
   - the founder's own pages (`/admin`): English, so they stay laid out from the left whatever language
     his account has;
   - a page whose text is English on purpose (the legal pages until the lawyer has read a translation):
     its text block is marked as English from the left, so that its full stops and numbers stand right;
   - a video, a photo, a logo, a clock's digits, a phone number, a card number field.
3. **Arrows follow the reading.** A "back" arrow or a "next" arrow that is a drawn sign points the other
   way in Arabic ("‹" becomes "›"; an icon is flipped). A sign that means "play", a tick, a clock, a search
   glass and a share sign do not turn.
4. **A place worked out from x** (a drag over the hours grid, a tap on a calendar's day, a slide) is
   worked out from the start side, so that a drag over Tuesday marks Tuesday in Arabic too. Each such
   piece gets a test with the grid turned.
5. **A sentence that waits in English on an Arabic screen** is handed out inside two unseen signs that say
   "this runs from the left" (U+2066 … U+2069). Without them "Nothing booked this week." would show its
   full stop at the wrong end. Built once, where every sentence is handed out. The signs are inside the
   text, so they also go into a copied sentence; they are not letters and no program shows them.
6. **What is put into an Arabic sentence** (a name, a price, a time, a handle) is put between two unseen
   signs that keep it together (U+2068 … U+2069), so that "$50.00" or "Olive Stone (@olive)" cannot be
   torn apart or pull the words around it out of order. Built once, in `say`. A web address is left
   without them: a program that turns addresses into links must not take a sign into the address.
7. **What a person typed** (a message, a note, a reason, an "about" text, a name alone on a line) is laid
   out by its own first letter (`dir="auto"` on the website; the phones do this by themselves), in every
   language: Noor's Arabic message reads from the right on Maya's English screen too.
8. **Digits follow the device.** A day or a number written for the language "Arabic" is written by the
   device's own writer of dates and numbers. Today's browsers and phones write 0 to 9 for Arabic, as
   the prices do ("$50.00"); an older one (Android 14, for example) writes ٠ to ٩, which is correct
   Arabic too. Naming 0 to 9 in every place that writes a date (more than a hundred) is not built: the
   person who checks the Arabic says in part 7 whether it is wanted. A phone whose own language is
   Arabic goes on writing days its own way, as part 1 decided for every language.
9. **The five tabs on the iPhone** kept their order in part 1's trial; they turn like Android's.
10. No sentence changes, none is added, nothing is translated. No lawyer point: this part changes where
    things stand, not what they say.

## The pieces

- **6a, the ground** (rules 5, 6 and 8): `src/lib/home/translated.ts`, `say.ts`, `languages.ts`, their
  callers and tests.
- **6b, the website's pages** (`src/app`, the style sheet): rules 1, 2, 3, 7; the founder's pages and the
  English-on-purpose pages marked.
- **6c, the website's pieces** (`src/components`): rules 1 to 4 and 7, with the nine pieces that work
  from x.
- **6d, the apps' screens** (`mobile/src/app`, `ui`, `lib`, `room`, `results`, `requests`, `posts`):
  rules 1 to 3 and 9.
- **6e, the apps' calendars and graphs** (`mobile/src/hosting`, `home`, `hosts`): rules 1 to 4.

Then the join, Astra's read, two pull requests (website, apps), and the look in Arabic on the website,
the iPhone simulator and the Android test phone, with Arabic opened in the private test database only.

## Not in this part

- Whether a longer or shorter Arabic line still fits its button: the walk (part 7).
- An Arabic name for the app in the phone's own lists, the phone's own questions in Arabic: part 7's app
  version.
- A phone's own pieces we do not draw (the date wheel, the keyboard, Stripe's card form, the video
  service's own boxes): they follow the phone's language, not the app's. Written here so that the walk
  does not count them as faults.

## As built

**What turned.** About 150 files. On the website the look's words are "start" and "end" (`ms-`, `pe-`,
`text-start`, `border-s`, `end-2`), which are the same sizes as before for a reader from the left. In the
apps the styles are `start`/`end`/`marginStart`/…, under the one `direction` on the root. Rules for places
worked out in numbers live in `src/components/from-start.ts`, `mobile/src/lib/turn-rules.ts` and
`mobile/src/lib/direction-rules.ts`, each with its tests. The five tabs get their direction from the
language in effect (`unstable_nativeProps={{ direction }}`), on both phones.

**What stays "left" and "right" on purpose**, each with a note where it stands:

- The picture of a call (website: the stage in `globals.css` and `call-stage.tsx`; apps: `room/in-call.tsx`,
  `room-rules.ts`): its corners, the small own picture, the drag. Sentences on it read from the right.
- Graphs over time (Insights, followers, requests): inside a box that names "from the left".
- The "play" triangle on a video; a thing placed in the middle; the two overlapping circles on a call's
  page; stripes.
- The founder's pages under `/admin` (`src/app/admin/layout.tsx`), the eight legal pages
  (`src/legal/document-page.tsx`, apps: `ui/legal-text.tsx`), the kept record of a case, the founder's view
  of a debt, a dispute and a call's results: English, from the left, marked `dir="ltr" lang="en"`.
- Fields whose content is always from the left: email, password, code, price, amount, minutes, handle,
  web address.
- In the apps `left`/`right` stay physical (`I18nManager.swapLeftAndRightInRTL(false)`); every place that
  keeps one stands in a box that names its own direction.

**Arrows.** "‹" and "›" are drawn turned by the browser and by the phone themselves in a line written from
the right, so nothing turns them by hand (found in the look: a turn by hand flipped them back). Drawn
icons, "▸" and the "←" in front of a back link that the page writes are turned by rule. In the apps a sign
alone in a line gets one unseen sign in front (U+200F) so that its line runs from the right (`signFor`).

**Arrows that stand INSIDE a sentence stay as written**, because no sentence changes in this part. For
the next translating round, in Arabic they should point the other way: "← Home" (call-words,
request-words), "← Hosting" (statement-words), "← Other times" (booking-words), "← My account"
(cards-words), "← My project", "← {project}", the same kind in people-words, tip-page-words,
host-sentences and member-sentences; "{day} · {was} → {now} for {length}" (insights-words `priceLine`);
"{time} → {time}" (results-words `period`).

**The unseen signs (rules 5 and 6).** `fromTheLeft` (translated.ts) and `keptTogether` (say.ts); a web
address is never wrapped. A sentence cut at its marks decides by the WHOLE sentence (`sayPart`), and a
sign left over as a part of its own goes into the words beside it (`sentenceParts`). What leaves the app
as letters goes without them (`withoutSigns`): every email, and the sentence a host copies with her link.
On the website a moment the browser writes is kept together by `time { unicode-bidi: plaintext; }`; in
the apps by `momentTogether`.

**What a person typed (rule 7).** `dir="auto"` on blocks and fields, `<bdi>` where the words stand in a
row that must keep its side (a quoted note, an "about" text on a card).

**Not built, on purpose.**

- A name alone on a line is not marked (about 20 places): a name reads the same from either side unless it
  ends in a sign.
- A sentence drawn as separate boxes in a row (the countdown before a call, the two hours on Following)
  keeps the page's order of boxes while it waits in English. It reads right once it is translated.
- Digits: rule 8.
- An older copy of a phone app keeps the layout it was built with.

**Found by Astra's read and fixed** (two reads, website and apps): a price alone in the stressed part of an
Arabic sentence was not kept together; an unseen sign could stand behind a copied link or a link in an
email; a left-over sign was drawn as an empty box, and hid the stressed count from an older app; the gap
of two amount fields stood on the wrong side; two typed texts were not marked; two places in the apps
looked for a sentence's last letter and found the sign. Not taken: digits (rule 8), arrows inside
sentences (above), names alone.

**Found in the look and fixed.** "‹ ›" turned twice on the website; an Arabic day inside a waiting English
sentence out of order (website and apps); a quoted note's "?" at the wrong end; Tailwind's `rtl:` firing
inside an English block on an Arabic page (own variant in `globals.css`); two sign rules in the apps made
one.

**The three pull requests** (677 pieces, 678 pages, 679 apps). CodeRabbit read 677: one point taken (each
line of a typed note that keeps its line breaks goes by its own first letter: `[dir="auto"]` in
`globals.css`), one not (a reason on the founder's own page). It skipped 678 and 679, which stood on
another branch, so a Fable helper read each of them whole in its place. In 678 that read found two faults,
both fixed: the headings of two tables had moved to the middle for every reader ("start" on a table does
not reach its heading cells as "left" did), and the English legal notice inside the identity check and the
face check was not marked "from the left".

**Looked at in Arabic** (private test database, Arabic opened only there): website at 1100 wide (Home,
available hours, a host's page, Insights, My calls, an agreement, My account, the share box) and in
English again; the Android test phone and the iPhone simulator (Home, available hours, a host's page, the
tabs). Not looked at: a live call (the camera is blocked in the test browser), the little question box
before the phone's notification question (the phone no longer lets the app ask), Safari, phone width in
Arabic. These go to part 7's walk.

**Checks.** `tsc`, `eslint`, vitest and the apps' `tsc`, `eslint`, jest are clean. Fourteen real check
scripts that read the changed pages were run against this code: thirteen as on main. `kept-for-case-check`
and one line of `dated-notes-check` need the test admin's accounts file, which this check database does
not link. `hosting-browser-check` fails the same three lines on main (a press on a plain waiting number;
they are not this part's).

