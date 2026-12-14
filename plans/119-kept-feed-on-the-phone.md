# Plan 119: The phone keeps the last feed, and shows it at once

## For the founder: what this is

Sam opens the app at 9 in the morning and sees new videos from Maya and Ava under "New from
your hosts". He closes the app.

At 3 in the afternoon he opens it again. Before this change the screen showed a turning wheel
while the app asked the server three questions, one after the other. After this change:

- The app shows the list from 9 o'clock **at once**, under "Hello, Sam".
- In the background it asks the server as before.
- When the new answer is in (about a second later), the home page appears as always, with
  Maya's newest video on top.

The 9 o'clock list is **only to look at**. Nothing on it can be pressed, no video plays, and
nobody is marked "Available now". It can be scrolled. It is there so the screen is not empty.

If the server cannot be reached, the app says so as before. The old list is not left standing
as if it were today's.

This is in the phone apps only. The website has no such wait to bridge: its page arrives whole.

## What the founder said (13 December 2026)

- The founder asked whether the feed is prepared ahead of time, "like Facebook or Instagram
  where we prefeed the customer's home page with news before they open their app (not for
  customers who haven't been active for a long time)".
- The builder measured: the server builds a feed in about 8 thousandths of a second (25 for
  someone who follows 500 hosts, with 5,000 hosts and 75,000 posts in a test database). A trip
  to the live site and back takes about a quarter of a second. So preparing feeds on the server
  would save almost nothing; what a person feels is the trips.
- The builder proposed that the phone keeps the last feed and shows it at once, and named the
  catch (below). The founder: "Yes, build it".

## The catch

For the moment before the new answer is in, Sam looks at the morning's list. If Ava hid a
video at noon, or Sam blocked Ava on the website at noon, Ava's card can still show for about
a second. Then the new answer takes it away. It cannot be pressed in that second.

If Sam blocks Ava **in the app**, the kept list is deleted at that moment, so on the same
phone this does not happen. (One rare way is left: Sam presses "Block", is back on Home within
the half second the block takes, and closes the app within the next minute.)

## What is there today (read in the code)

- When the app opens, it shows "Opening Creator Blvd…" and asks the server, in a row: is the
  sign-in still good (`renewSignIn`), who is signed in and what may they do (`/api/app/start`,
  `mobile/src/lib/opening.tsx`), and then the home page (`/api/app/home`,
  `mobile/src/home/use-home.ts`). The feed is part of the home answer.
- An app that was only in the background still has its home page in memory. The wait is only
  there when the app starts fresh.
- Until now the app wrote nothing of a person's pages to the phone's storage (plan 45, part 04,
  choice 5, about photos). The sign-in, and two small notes, are kept on the phone.

## What is built

1. **What is kept.** After every home answer the app writes one small file: the first cards of
   the feed (at most ten), the words around them, the person's first name for the greeting,
   whose feed it is, and when it was kept. Left out: who is available now, and the list of
   further posts. No photo and no video is in the file; those are asked for afresh.
   (`mobile/src/lib/kept-feed-rules.ts`, `mobile/src/lib/kept-feed.ts`)
2. **Where.** In the app's own folder for things that may be thrown away. The phone does not
   put that folder into its backups, and may empty it when it runs out of room.
3. **When it is shown.** While the app's first question is on its way (in place of the turning
   wheel), and on Home until the first home answer is in. In one run of the app it is never
   shown again after that. (`mobile/src/app/_layout.tsx`, `mobile/src/app/(tabs)/index.tsx`)
4. **To look at only.** The kept cards take no touch and are hidden from a screen reader.
   (`KeptFeedCards` in `mobile/src/posts/home-feed.tsx`)
5. **Whose it is.** The file names its person. On Home it is shown only to that person. It is
   deleted when they sign out, when the server says someone else or nobody is signed in, when
   the server refuses them the home page, when a home answer holds no feed, and whenever a
   block is sent from this phone.
6. **How old.** A kept feed is shown for 7 days at most. Someone who has not opened the app for
   longer gets the turning wheel, as before. While the feed does not change, the file is still
   written again once an hour, so its age counts from the person's last visit.
7. **If the phone cannot read or write the file**, nothing is kept and the app opens as before.
8. One new package, `expo-file-system`. It is Expo's own and was already inside every build of
   the apps (Expo itself needs it), so the test builds on the phones did not have to be made
   again.

## Which points are the builder's (not confirmed by the founder)

- 7 days. (The founder said only: not for people who have not been active for a long time. One
  day would miss someone who opens the app every morning a few minutes later than the day
  before.)
- The kept feed cannot be pressed.
- It is shown already before the server has said who is signed in. So someone whose sign-in
  has ended since (signed out everywhere, account closed) sees their own old list for about a
  second before the sign-in screen. Without this, two of the three waits would stay.
- The words over it: "Opening Creator Blvd…", then "One moment…".
- Nobody is marked "Available now" on a kept card.
- Only the feed is kept. Calls, requests, the calendar and money are never kept: an old "next
  call" would be worse than a short wait.

## What is not built, and why (kept up to date)

- **The Privacy Policy does not say it yet.** Section 12 says the apps keep the sign-in on the
  phone. It does not name the kept feed. A new sentence means a new version of the policy; that
  waits for the lawyer's answer (docs/for-the-lawyer.md, section 73).
- **Asking the three opening questions at the same time** instead of in a row. It would shorten
  the wait for everyone, also on a first visit, with nothing kept on the phone. It touches the
  sign-in order, so it is a change of its own. Not asked for.
- **The website.** Nothing to do: see above.

## How it was checked

- **Tests.** The plain rules have their own tests (`mobile/src/lib/kept-feed-rules.test.ts`):
  what is kept, what is left out, 7 days, a copy that is not whole. All 31 test files of the
  app pass; the type check and the lint are clean.
- **On the iPhone simulator**, against a private test database, with a test customer who
  follows six hosts:
  - After the home page loaded, the file was on the phone (6 KB, ten cards, no list of hosts,
    nobody available).
  - The test website was paused and the app closed and opened: "Hello, Cory", "Opening Creator
    Blvd…" and the ten kept cards were on the screen. The page scrolled. A press on "Book a
    call" did nothing.
  - The website ran again: the home page took its place.
  - "Sign out": the file was gone.
  - The sign-in was ended on the server and the app opened: the kept feed, then the first
    screen, and the file was gone.
  The first four were done again after the changes from Astra's review.
- **On the Android test phone**, before the changes from Astra's review: the file was written,
  the kept feed showed with the website paused and did not take a press, and the home page
  took its place when the website ran again.
- **Not tried:** a real phone. A block sent from the phone (it calls the same function as
  "Sign out"). The Android phone after the review changes (they are the same code on both).

## What Astra found (GPT-6.3 Astra, one round, 13 December 2026)

Seven points. Taken:

1. A home answer that was asked for just before a block could arrive after it and write the
   blocked host back into the file. Now an answer asked for before the feed was forgotten is
   not kept; the next one is.
2. If the phone could not delete the file, the old copy stayed. Now the file is emptied
   instead when deleting fails.
3. "Decline and block" on a call request forgot the feed only after the server's answer. Now
   before, as the other block buttons do.
4. At "Sign out" the feed was forgotten after the phone had noted the sign-out. Now first.
5. The file also held the page names of every host in the whole feed, more than the ten cards
   need. Now left out.

Not taken, and why:

- A late refusal from the home page of the person signed in before can delete the next
  person's kept feed. The only loss is that they see the turning wheel once.
- The 7 days are looked at once in a run of the app. To matter, the app would have to stay
  open for days without ever reaching the server.

No second round with Astra: the changes are a few lines each.

## What CodeRabbit found (13 December 2026)

Two points, both marked minor. Neither is taken.

- If the phone can neither delete nor empty the file at sign-out, the old copy is still there
  at the next opening; keep a second mark somewhere else for that. Not taken: a phone that can
  do neither in the app's own folder could not be trusted to keep the mark either, and the
  copy is taken away as soon as the server has answered.
- A home answer asked for after "Block" was pressed, but before the server had finished the
  block, is still kept. Not taken: it is the rare way named under "The catch"; what would show
  is one card that cannot be pressed, for about a second, on the phone of the person who
  blocked.
