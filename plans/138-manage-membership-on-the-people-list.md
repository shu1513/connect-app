# Plan 138: "Manage membership" on "People you have talked to"

The founder, 16 December 2026. On "People you have talked to" a member only has the line "A member
of yours.". Everything a host can do about that membership ("Offer more time", "Offer less time",
"Pause after this month", "End membership") is on Hosting, in "Your members". I proposed a link to
Hosting. The founder: "maybe instead of taking them to a different page, clicking on 'Manage
membership' opens a box within itself like a collapsable where you can do everything there", then
"Yes, build it".

## What a host sees

Maya opens "People you have talked to". Sam is her member. In Sam's box, under "A member of
yours.", stands "Manage membership". A tap folds a part open inside Sam's box. It holds what Sam's
row on Hosting holds, without his name (the box is his already): since when he is a member, his
time and price, the time left this month, "Offer more time", "Offer less time" where he has more
than her membership's time, "Pause after this month" and "End membership" with its question.

After a press Maya is back on "People you have talked to", at Sam's box. The sentence that says
what happened ("Offered. They were told by email. …") stands in Sam's box, and the part is open.

## Rules

1. **The same row, not a copy.** The part is drawn by the same piece as the row on Hosting, from
   the same reading (`gatherHostMembership`). The two places cannot show different buttons.
2. **Nothing new can be done.** Every button posts to the action it posts to on Hosting. Each
   action asks the library again who is signed in and whether it may be done, as before.
3. **Who has the part.** Everyone on her list of people who has a row in "Your members" on Hosting:
   a member, a paused member, someone at the card step ("is joining": only "End membership"). Not someone who is only
   invited: "Take the invitation back" is there already.
4. **Where the browser goes after a press.** A form on the people list carries the person it
   stands beside. The action sends the browser to `/contacts?at=<person>` with the signed sentence,
   and to that person's box (`#person-<person>`). `at` only chooses in which of her own boxes the
   sentence is drawn and which part is open; a value that is no person on her list is ignored and
   the sentence stands at the top, as today. A form without it goes back to Hosting, as today. The sentence is signed for
   that one box: a link cannot move it into another person's box.
5. **"Your members" on Hosting stays as it is.** It is the one place to see all members at once.
6. **A host who cannot be read as having members** (memberships never opened for her, no row) has
   no part, and the page asks nothing more of the database than today.

## Mine, not the founder's

- The line "A member of yours." stays above "Manage membership".
- The part is closed when the page opens, and open after a press in it.
- The sentence after a press stands in the person's box, not at the top of the page.
- A person who is joining has the part too (rule 3).
- The words "Manage membership" are the founder's (my first wording was "Manage their membership").

## Parts

1. **The website.** `src/app/host/membership.tsx` (the row's inside becomes a piece of its own),
   `src/app/host/membership-actions.ts` (rule 4), `src/app/contacts/page.tsx`,
   `src/lib/membership/host-page.ts` (her members by person), `src/lib/people/people-words.ts`.
   Checked by a few lines in `scripts/membership-more-time-check.ts` (a press on the people list
   comes back to the people list) and by a look in a hidden Chrome.
2. **The phone apps.** The Contacts screen gets the same part. The server sends, with each person who has a row
   in "Your members", that very row (`manage` on a person of `GET /api/app/contacts`), named as the box names
   them. The app shows "Manage membership" under the sentence about the membership; a touch opens the row inside
   the person's box, drawn by the piece the membership screen uses (`mobile/src/memberships/member-row.tsx`), and
   "Close" folds it shut. The steps go to the addresses of the membership screen, and are written once for both
   screens (`member-steps.ts`). What became of a step is said in the person's box, and the list is read again.
   The buttons are the ones the apps' switch gives her on her membership screen: "Pause" and "End membership"
   always, the offers only while memberships are fully on for the apps. A paused host reads the row without
   buttons. A phone needs a new app build to show it; an app from before it shows the list as today.

   Mine: the word "Close"; the row stands in a box of its own inside the person's box; the list of people is the
   one place where the apps are sent a membership's id beyond the membership screen, and only the host's own
   member's (the step addresses take it).

## Not built

- No "Manage membership" for a customer about a host (a member manages his own membership on its
  page, as today).
- No way to switch the membership itself on or off, or to change its price, from the people list:
  that is one setting for all members and stays on Hosting.
- No link from Hosting's row to the person's notes.
