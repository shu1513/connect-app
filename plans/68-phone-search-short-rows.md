# Plan 68: the phone's search shows short rows while you type

**Status:** built on 30 November 2026 by the builder, from the founder's words of that day:
"shouldn't we make the phone show a dropdown like the website? since phone has a smaller screen".
It passed the app's type check, lint and unit tests. It has **not** been tried on a phone yet.

## For the founder

**What was wrong.** Since plan 67 the phone's search runs by itself when the typing pauses. But it
showed the big cards (photo, price, languages, accounts, the "about" text). With the keyboard open
only one or two of them fit on the screen.

**What happens now.** An example. Cory looks for Mia, whose YouTube account is @miacooks.

- Cory types "mia" and stops for a moment. Under the "Search" button a list of short rows appears.
  Each row is a host's photo and two lines: the confirmed account ("YouTube @miacooks") and below
  it the name she typed ("Mia"). These are the same two lines as the website's list. Three or four
  rows fit above the keyboard, and Cory can scroll for the rest.
- Cory taps Mia's row: her page opens.
- Cory presses "Search" (the button or the keyboard's search key) instead: the keyboard closes and
  the same hosts are shown as the full cards, as before.
- Cory types again: the cards become short rows again.

It is not a list that floats over the page, as on the website. On a phone the rows simply take the
place where the results already were, which is simpler and cannot cover the button.

**Who can be found did not change.** It is the same search with the same answer from the server.
Only the way the phone shows it changed.

**Only my choices, not asked of the founder** (the founder said: you decide):

1. **Every host the search returns is shown as a row (up to 20), not only five.** The rows sit
   where the results sit. If only five were there, it would look like "these are all", and a
   line saying "press Search for more" would be needed. Scrolling a list is what people do on a
   phone anyway. (Astra's view was five rows; I did not take it, for this reason.)
2. A row has the photo and the two lines only: no price, no rating. Those are on the cards and on
   the host's page.
3. Pressing "Search" closes the keyboard. Closing the keyboard another way (Android's back key)
   leaves the rows as they are; only "Search" makes the cards.
4. Tapping a row or a card also closes the keyboard, so that the host's page does not open with a
   keyboard over it.
5. The lines the server sends ("nobody found", "type more to see fewer") show in both views, as
   before.

## How it is built

- `mobile/src/hosts/search.tsx`: one new yes/no, "Search was pressed". Typing sets it to no, a
  press sets it to yes. The hosts found are drawn as `Row` (short) or `Card` (the card as it was,
  moved into its own piece unchanged). Nothing else changed: the same address is asked, with the
  same pause.
- Nothing changed on the server, on the website, or in the three folders the phone bundler reads.

## After Astra's review (30 November 2026)

One point, taken, a one-line change. Cory had rows for "mia", changed the text to "noah" and pressed
"Search" at once: Mia's rows became full cards under "noah" until the answer came, and stayed next
to the error if it failed. Now rows found for other words are removed when "Search" is pressed, and
the cards come with the answer. Rows found for the same words still become cards at once.

## Left open

- To be looked at on a phone at the next walk: how many rows really fit above the keyboard on a
  small phone (the long label above the box takes two lines there).
- The screen has no unit tests (the app has none for any screen), so none were added.
