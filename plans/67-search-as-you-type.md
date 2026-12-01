# Plan 67: the search shows hosts while you type

**Status:** built on 30 November 2026 by the builder, from the founder's words of that day: "as I
type to search I didn't see the auto fill". The website's part was tried for real, against a test
database made for this and thrown away after: the lookup's answers, the block rules, and a hidden
browser typing into the box (35 points, all passed). The phone app's part passed the app's type
check, lint and unit tests, and has **not** been tried on a phone yet.

## For the founder

**What was missing.** The search had no list of suggestions. An example. Cory wants to talk to
Mia, whose YouTube account is @miacooks. He typed "mia" and nothing happened until he pressed
"Search".

**What happens now, on the website.** When Cory has typed two letters and stops for a moment, a
short list drops down under the box: up to five hosts, each with their photo, their confirmed
account ("YouTube @miacooks") and the name they typed ("Mia"). These are the same two lines a
result on the search page shows.

- Cory clicks a line, or goes down with the arrow keys and presses Enter: Mia's page opens.
- Cory presses Enter or "Search" without choosing a line: the full search page comes, as before.
- Escape, or a click somewhere else, closes the list.

This works in all three search boxes: on the search page, on the first page for a visitor, and on
the home page of someone signed in who has no calls yet.

**What happens now, in the phone apps.** The phone's search screen already shows its results right
under the box. So there is no extra list: when Cory stops typing for a moment, the same search runs
by itself and the results appear. The "Search" button still works.

**Who can be found did not change.** The list is the same search as the search page, only cut to
the first five, in the same order. A host who is hidden, paused, closed or not yet approved is not
in it. A host and a person with a block between them, in either direction, never see each other in
it. Someone who is not signed in can use it, like the search page.

**Only my choices, not asked of the founder:** five lines in the list; two letters before it
starts (the search's own rule); the short pause before it asks (a fifth of a second on the
website, a little longer in the apps); no "nobody found" line in the list (the search page says
that after Enter); on the phone, results in place and no separate list.

## How it is built

- `src/components/search-box.tsx`: the search box with its list, used by `src/app/search/page.tsx`
  and by both boxes of `src/app/page.tsx`. Without the page's script it is the plain form it was.
- `src/app/api/search/route.ts`: `GET /api/search?q=…` answers with the lines of the list. It calls
  `searchHosts` exactly as the search page does, with the same person, and takes the first
  `SEARCH.suggestions` (5) of what comes back. So every rule about who can be found stays in that
  one query, and the list is always the top of the search page. It is never kept by a cache.
- `src/lib/profiles/search.ts`: unchanged.
- `mobile/src/hosts/search.tsx`: after a pause in typing it asks `GET /api/app/search`, the address
  the "Search" button already uses. Nothing changed on the server for the apps. When the text is
  erased, the results go.

## After Astra's review (30 November 2026)

Three points, all taken, each a small change:

1. An arrow key pressed while a new list was on its way could leave a line marked that the new
   list no longer had, and Enter then failed. A new list now starts with no line marked.
2. In the apps, erasing the text left the old hosts on the screen. They are now removed, and an
   answer still on its way is ignored.
3. The list was cut to five before the final ordering, so in rare cases it could miss a host the
   search page puts near the top. The lookup now runs the whole search and takes its first five.

## Left open

- The phone app's part is to be looked at on a phone at the next walk.
- No check script was added. The existing scripts that try the search (`journey-check`,
  `home-check`, `photo-check`, `app-hosts-check`) were not run for this change.
