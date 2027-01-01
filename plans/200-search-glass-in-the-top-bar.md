# Plan 200: search is a magnifying glass in the top bar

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
   the big box". Those pages are the search page and the home page of someone new.
4. The home page of someone new stays as it is: the large box alone (pull requests 367 and 379).

## What a person sees

Adrian Cole is signed in. He follows nobody yet and is reading his Following page.

1. The top bar reads: Creator Blvd, Home, Following, Hosting, Messages, My account, then a magnifying glass, then
   "Sign out". On the home page "Hello, Adrian" stands between the glass and "Sign out".
2. He presses the glass. A small search box opens right under it, with the cursor in it and the grey words
   "Search creator by name or @handle". The page behind does not move. There is no heading and no button.
3. He types "may". Maya Chen drops down under the box, as she does on the search page today. A press on her opens
   her page.
4. Or he presses Enter. The search page opens with the full results, as today.
5. Escape, a press anywhere else on the page, or a second press on the glass closes the box. So does moving to
   another page.

On a phone the glass stands beside "Menu", always in view (today "Find a host" is folded inside "Menu"). A press
opens the box as one line as wide as the screen, under everything else in the bar. It moves the page down a
little, so it covers nothing.

On the search page, and on the home page while it shows the large box, the bar has no glass.

## What is the builder's (he has seen it in pictures, not decided it point by point)

- The glass is on the right, before the greeting. Astra would have put it where "Find a host" stood, between
  "Home" and "Following"; the builder chose the right because one picture in a row of words looks odd.
- On a computer the box hangs over the page under the glass, 340 pixels wide. On a phone it is a line of the bar.
- The small box has no "Search" button: Enter searches. It holds the same words as the large box (the screen
  reader's label and the grey hint), so nothing new is translated.
- The first Escape closes the list of hosts, the next one the box; the glass then has the keyboard again.
- A screen reader hears the glass as "Find a host", the search page's own name, and whether its box is open.
- A press with Command, Control or Shift held opens the search page in a new tab or window, as for any link.
- With scripts switched off the glass is a plain link to the search page.
- The search page puts the cursor into its box when it is opened with nothing typed. People still arrive there
  from "Find a host" on an empty Following page, from an empty week of the home calendar, and with scripts off.
- The glass is taken away by the styles alone (`:has`), on any page whose main part holds the search form, so the
  bar needs to know nothing about the page under it.

## What does not change

- **A visitor who is not signed in** keeps the words "Find a host" in the bar on a computer, and nothing on a
  phone, as today. Those words tell a newcomer what the site is for. He has not been asked about this.
- **The phone apps** already have a place "Search" at the bottom with a magnifying glass. Nothing is built there.
- The search page, its results and the list that drops down while typing.
- "Find a host" on an empty Following page and in an empty week of the home calendar.

## Not built, and why

- **A search box that is always open in the bar.** It would take more room than the words it replaces.
- **A two-step Escape inside the large boxes**, or any other change to them.
- **A browser too old for `:has`** (before 2023) shows the glass on the two pages with the large box too, and a
  press there opens the small box above the large one. Nothing is broken by it, and no such browser is common, so
  no second mechanism is built for it.

## How it is checked

`scripts/phone-size-check.ts`, which already walks the top bar on a phone and on a computer, is changed with the
bar and gets new lines:

- on a phone the closed bar is the site's name, the glass and "Menu"; the glass is at least 44 by 44 pixels; the
  menu's links no longer hold "Find a host";
- a press on the glass opens the box under the bar with the cursor in it, as wide as the screen and not wider;
  typing shows a host; Escape closes the list and then the box; a press elsewhere closes it;
- the home page of someone new and the search page show no glass, and "Menu" still stands at the far end there;
- with scripts switched off the glass leads to the search page;
- on a computer the glass stands between "My account" and "Sign out", and its box opens under it without moving
  the page;
- in Arabic, written from the right, the glass and its box stand at the left end.

The builder also looks at real pictures on a computer and a phone before the pull request, as shown to the
founder.
