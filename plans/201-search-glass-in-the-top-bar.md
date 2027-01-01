# Plan 201: search is a magnifying glass in the top bar

Decided by the founder on 31 December 2026, over several rounds of real pictures of a draft. This file records
what he chose, what is the builder's, and what is not built.

## The problem, in his words

> "I feel that 'Find a host' takes up an entire heading, which in itself is just a search bar. I wonder if that
> whole thing can be removed. the user has the search bar in their home page right? or maybe we can use a
> magnifying glass sign somewhere (doesn't have to be this way)."

The link cannot simply go. The home page shows its large search box only to someone with no call coming, nobody
followed and no request (plans/69, choice C). For everyone else the top bar is the only way to search from any
page.

## What he chose

1. **A magnifying glass in the top bar, in place of the words "Find a host"**, for a signed-in person. He saw it
   in pictures on the right of the bar, before "Hello, Adrian", and on a phone beside "Menu".
2. **A small search box that opens near the glass**, not a whole page: "I wonder if the search bar should appear
   smaller and near the magnifying glass." He saw it in pictures and went on from there.
3. **No glass on a page that already has the large search box.** The draft first put the cursor into the large
   box there; he found that "a bit awkward" and agreed to "simply not show the glass on a page that already has
   the big box". Those pages are the search page, and the home page whenever it shows the large box: for someone
   new, and for someone whose requests have all ended and who follows nobody.
4. The home page of someone new stays as it is: the large box alone (pull requests 367 and 379).

## What a person sees

Adrian Cole is signed in. He follows nobody yet and is reading his Following page.

1. The top bar reads: Creator Blvd, Home, Following, Hosting, Messages, My account, then a magnifying glass, then
   "Sign out". On the home page "Hello, Adrian" stands between the glass and "Sign out".
2. He presses the glass. A small search box opens just under the bar, at its right end below the glass, with the
   cursor in it and the grey words "Search creator by name or @handle". The page behind does not move. There is
   no heading and no button.
3. He types "may". Maya Chen drops down under the box, as she does on the search page today. A press on her opens
   her page.
4. Or he presses Enter. The search page opens with the full results, as today.
5. Escape, a press anywhere else on the page, or a second press on the glass closes the box. So does moving to
   another page.

On a phone the glass stands beside "Menu", always in view (today "Find a host" is folded inside "Menu"). A press
opens the box as one line as wide as the screen, under everything else in the bar. It moves the page down a
little, so it covers nothing.

On the search page, and on the home page while it shows the large box, the bar has no glass. Someone who follows
a host, or has a call or a request, has the glass on the home page like on any other.

## What is the builder's (he has seen it in pictures, not decided it point by point)

- The glass is on the right, before the greeting. Astra would have put it where "Find a host" stood, between
  "Home" and "Following"; the builder chose the right because one picture in a row of words looks odd.
- On a computer the box hangs over the page under the whole bar, 340 pixels wide, at the bar's far end. It is
  tied to the bar and not to the glass, for two reasons Astra gave: a host's bar has a second line, "Available
  now", which a box hanging from the glass would cover; and on a narrow computer screen the links wrap, the glass
  can stand anywhere, and a box hanging from it could run off the screen.
- On a phone the box is a line of the bar.
- The small box has no "Search" button: Enter searches. It holds the same words as the large box (the screen
  reader's label and the grey hint), so nothing new is translated.
- The first Escape closes the list of hosts, the next one the box; the glass then has the keyboard again. Tab in
  the box closes it and moves on, so the box never stays open behind the keyboard.
- The glass comes after the links in the page, where it is drawn on a computer, so the keyboard and a screen
  reader reach it in that order. (On a phone the styles put it before "Menu".)
- A press elsewhere closes the box when the press is over, not when it begins. On a phone closing moves the page
  up, and that must not happen between a finger going down on a link and coming up.
- A screen reader hears the glass as "Find a host", the search page's own name, and whether its box is open.
- A press with Command, Control or Shift held opens the search page in a new tab or window, as for any link.
- With scripts switched off the glass is a plain link to the search page.
- The glass is taken away by the styles alone (`:has`), on any page whose main part holds the search form, so the
  bar needs to know nothing about the page under it.

## What does not change

- **A visitor who is not signed in** keeps the words "Find a host" in the bar on a computer, and nothing on a
  phone, as today. Those words tell a newcomer what the site is for. He has not been asked about this.
- **The phone apps** already have a place "Search" at the bottom with a magnifying glass. Nothing is built there.
- The search page, its results and the list that drops down while typing. The page does not put the cursor into
  its box by itself (an early draft did): a screen reader would skip the heading, and a phone would raise its
  keyboard unasked.
- "Find a host" on an empty Following page and in an empty week of the home calendar.

## Not built, and why

- **A search box that is always open in the bar.** It would take more room than the words it replaces.
- **A browser too old for `:has`** (before 2023) shows the glass on the pages with the large box too, and a
  press there opens the small box above the large one. Nothing is broken by it, and no such browser is common, so
  no second mechanism is built for it.
- **On an iPhone, a press on an empty part of the page may not close the box**: its browser reports no click
  there. The box is a line of the bar there and covers nothing; the glass, Escape and any link close it.

## How it is checked

`scripts/phone-size-check.ts`, which already walks the top bar on a phone and on a computer, is changed with the
bar and gets new lines:

- on a phone the closed bar is the site's name, the glass and "Menu"; the glass is at least 44 by 44 pixels; the
  menu's links no longer hold "Find a host"; the same three fit on one line on a phone 360 pixels wide, and the
  open box's hint is not cut there;
- a press on the glass opens the box under the bar with the cursor in it, as wide as the screen and not wider;
  typing shows a host; Escape closes the list and then the box, and the glass has the keyboard again;
- searching works from the box: a press on the host in the list opens her page, Enter alone opens the full
  results, and Arrow Down then Enter opens the host;
- a real tap (finger down, then up) on a link under the open box on a phone leads to that link's page;
- the search page, and the home page of someone it shows the large box to, have no glass, and "Menu" still
  stands at the far end there; once she follows a host, her home page has the glass;
- with scripts switched off the glass leads to the search page;
- on a computer the glass stands between "My account" and "Sign out", and the keyboard reaches it in that order;
  its box opens under the bar without moving the page, and Tab closes it;
- a host with "Available now" in her bar: the box opens under that line and covers none of it;
- at 640 and 700 pixels wide, where the bar's links wrap, the open box is wholly on the screen;
- in Arabic, written from the right, the glass and its box stand at the left end, on the screen.

The builder also looks at real pictures on a computer and a phone before the pull request, as shown to the
founder.

## Astra's read of this plan (31 December 2026)

The founder asked for it before building. Astra (gpt-6.3-astra) called the plan sound and gave eight points.

Taken:

1. A box hanging from the glass would cover a host's "Available now" line: the box is under the whole bar.
2. Where the links wrap, such a box could run off the screen: the same change, and a check at 640 and 700 pixels.
3. The glass stood before "Home" in reading order but after "My account" on screen: it is moved in the page. Tab
   out of the box left it hanging open: Tab closes it.
4. The checks stopped at a host appearing: they now follow the press, Enter, and Arrow Down with Enter.
5. Closing on a press going down would move the page under a finger on a phone: the box closes when the press is
   over, and a real tap is checked.
6. A check at 360 pixels wide.
7. The home page shows the large box to more people than "someone new": the wording above is put right, and the
   opposite case (she follows a host: the glass is there) is checked.
8. The search page no longer puts the cursor into its box by itself. It was outside what the founder asked for.

Nothing was left out.

## Astra's read of the code (31 December 2026)

Four points; three taken, one left.

1. Taken. On a page that asks before it is left with something unsaved (the hours calendar, a person's notes), a
   press on the glass asked "Leave this page without saving?", because the glass is a link. The glass leads nowhere,
   so it is marked `data-stays` and those two pages do not ask for it. `scripts/hosting-browser-check.ts` checks it.
2. Left (small). On a phone the glass stands before "Menu" on the screen but after it for a keyboard or a screen
   reader. Both are reached, a phone is rarely used with a keyboard, and putting the glass before the links in the
   page would undo the keyboard order on a computer (point 2 of the read above).
3. Taken. The check of the keyboard order on a computer now presses the Tab key itself.
4. Taken. The check "a press on her in the list opens her page" now presses as a mouse does, down and then up.

## CodeRabbit's read (31 December 2026)

Two points, both taken.

1. A host picked from the small box leads to her page without a link, so the hours calendar and a person's notes
   did not ask "Leave this page without saving?" although what was painted or typed would be lost. The lines of the
   list are now marked like "Sign out" (`data-leaves`), and Enter on a marked line presses it, so both ways ask.
   `scripts/hosting-browser-check.ts` checks both.
2. In `scripts/phone-size-check.ts` the follow made for one check is now removed even when that check stops halfway.
