# Plan 168: "Follow up" on a host's home page

## What the founder asked for (23 December 2026)

"we were exploring the idea for hosts can write a message to the customer after the call? Maybe send it 1 day
after? For people who haven't booked the host again." And, when I had proposed a note that Connect holds and
delivers a day later: "i thought we were planning to do it on the home page for the host, if a customer didn't
book the host again yet, and 24 hours has passed since their initial call, then above 'people you haven't
talked to lately', we do something like 'thank you note' remember?" Then: "Build it".

On the title: 'instead of "Say thanks" which sounds a bit patronizing as if we are telling the hosts what to do
right? how about something like "Follow up"?' So the row is called **"Follow up"**.

This is the row "Say thanks" of 22 December (shown as a drawing then; "I would skip it for now"), now wanted.

Looking at the first picture he also renamed the row under it: 'Maybe should be "Haven't seen lately"'. So
"Haven't called lately" (plan 158) is now **"Haven't seen lately"**: one word in `src/lib/home/not-lately.ts`,
for the website and the apps. Older plans and records keep the old name.

## What is built

A box "Follow up" on a host's home page, directly above "Haven't seen lately", on the website and in both
phone apps. Example: Sam had his first call with Maya on Monday at 3 PM. From Tuesday 3:30 PM (24 hours after
the call's end) Maya's home page shows Sam's picture, his name, "First call Dec 21" and a small "Message"
button. A press opens her conversation with him; she writes what she likes.

- **Who is on it:** someone whose first call with her as her customer ended at least 24 hours and less than 7
  days ago, and who has not booked her again.
- **Who leaves it:** she pressed "×"; she wrote to him after the call; he has a call coming with her, a request to her that is
  alive, a time she keeps or times proposed; or 7 days have passed since the call.
- **Never on it:** anyone "Haven't seen lately" would not suggest either (one rule for both rows, in
  `src/lib/people/suggest.ts`): a closed account, a block or a report either way, someone who switched her
  messages off or unfollowed her, a call ended with the earlier button "End call and report", a refund asked
  for or a bank dispute about that call, anyone she may not write to by the rule of messages; and nobody at
  all while her page is hidden, her account is paused or messages are switched off.
- **"×" on each person**, as on the row under it (the founder, seeing the first picture: 'add the "x" for the
  Follow up people'). It takes him off the row for good: the row is only ever about his first call. It is kept in
  a table of its own (`follow_up_hidden`), so a press here does not keep him off "Haven't seen lately" weeks
  later.
- **Up to three people**, the newest call first. When she has written to one, the next one moves up.
- **Nothing is sent by Connect:** no email, no message, no phone alert. It is a hint for her only. A customer's
  home page has none of it.

The founder's own: the row on her home page, above "Haven't seen lately"; 24 hours after the call; only for
someone who has not booked her again; the title "Follow up". He said "Build it" to my four picks: only after a
customer's first call with her (his word was "initial call"); off the row when she writes, when he books again
or after 7 days; the phone apps too. (My fourth pick, the title "Say thanks", he changed.)

Also his: the "×" on each person, and the new name of the row under it.

Mine: three people at most and the newest first; the line "First call Dec 21"; the "Message" button of the
other row; the same people left out as on "Haven't seen lately".

## Where it is

- `src/lib/home/follow-up.ts`: the numbers (24 hours, 7 days, three people) and the words.
- `src/lib/people/suggest.ts`: whom a host's home page may suggest she write to. Taken out of
  `src/lib/people/not-lately.ts`, which now asks it too.
- `src/lib/people/follow-up.ts`: who is on the row.
- `src/lib/home/gather.ts`, `src/app/page.tsx`: the website.
- `src/lib/app-door/home.ts`, `src/lib/app-door/types.ts` (`followUp`), `mobile/src/home/not-lately.tsx` (one
  drawing for both rows), `mobile/src/app/(tabs)/index.tsx`, `mobile/src/lib/home-rules.ts`: the phone apps.
- `scripts/follow-up-check.ts`: the real check.

One new table, `follow_up_hidden` (migration `drizzle/0151_follow_up_hidden.sql`): whom she took off the row.
Deleted with either account (`src/lib/profiles/wiping.ts`).

## Not built, and why

- **No note that Connect holds and sends a day later** (my first proposal). The founder wanted the hint on her
  home page; she writes herself.
- **Nothing after a customer's second or later call.** Those people are "Haven't seen lately"'s, by their own
  rhythm.
- **No email and no phone alert to the host** that someone is on the row (the founder wants as few emails as
  possible).
- **No words suggested for her message.** The title was changed so Connect does not tell her what to write.

## Astra's read of the code (23 December 2026)

"Not ready", five points; it found "Haven't seen lately" unchanged by the move of its rule into `suggest.ts`.

Taken:
1. A second call that both joined and finished early with "End call now" was neither a call that happened (not
   before its booked end) nor a call to come, so he could reappear for the rest of that booked time. Now any call
   between the two whose time is not over keeps him off, on both rows (`suggest.ts`).
2. The website's box told a screen reader only "Message Sam Rivera". Now also the day, on both rows, as the apps
   do.
3. The row read her whole call history, grouped. Now it reads the calls that ended in the row's days, and then
   only how many calls those few people have had with her.

Not taken, and why:
4. "The website exposes account ids" (the person's id in the form and on the box). Every form on a host's own
   pages names her customer that way, the row under it too; the apps' answer carries none. Changing one box would
   only make the two rows differ.
5. "Customer 41 never moves up if the newest 40 are all left out." Forty first calls inside six days, all of them
   written to or left out: a host that busy still has everyone on her People list, and each leaves the row after
   7 days anyway.

A second, short read after the "×" was added: "ready with changes". The "×" itself, the migration, the wiping and
the three points above were found right. One point, taken: reading only the row's days (point 3) had put the cut of
forty on all calls of those days, so a busy week of calls with regulars could crowd out a first call. The cut now
comes after the first calls are picked.

## CodeRabbit's review (pull request 597)

Three points.

Taken: a second booked call that he then missed was not counted as "booked again" (only calls both came to were
counted), so he came back onto the row once it was over. Now any later booked call that was not cancelled keeps
him off.

Not taken, and why:
- "An old helper could wipe an account without deleting the new table's rows, if the website is updated first."
  A "×" is only stored while both accounts are open, and an account is wiped 30 days after it is closed; the
  helper is updated minutes after the website.
- The cut of forty again (point 5 above).

## One box for both rows (23 December 2026, the founder)

Looking at the picture of her home page the founder asked: "for Follow up and Haven't seen lately, we can merge
them into just Follow up right? maybe with an 'i' with a circle popup", and then "Build it". Built on the website
and in both apps:

- **One box, "Follow up".** First the people a day after their first call (up to three), then the people of
  "Haven't seen lately" (up to three), in lines of three. Each keeps their own line ("First call Dec 22", "Last
  call Oct 22"), their own rule and their own "×" (a first-call person is gone for good, the other comes back
  after his next call). The title "Haven't seen lately" is on no screen any more. No box when nobody is on either.
- **The box of the "i" is small** (the founder, 23 December 2026, on seeing the first build, which opened a box in
  the middle of the screen and greyed out the rest: "This is extremely intrusive"; and: "we should have NO
  intrusive pop up of this center then grey out the rest anywhere in the app"). It opens right under the "i", over
  the people, with its own "×"; the rest of the screen stays as it is and can be used. Website:
  `src/components/about-pop.tsx`; apps: inside the card in `mobile/src/home/not-lately.tsx`. The other centre pop-ups
  of the app are changed in their own change, after this one.
- **The small "i"** beside the title opens two short lines: "Suggested people to follow up with:", then two short points, "First call with you in the last week" and "No call for more than 45 days, or for longer than is usual for them". The founder's own draft said
  "We found that following up ... could increase the chance of a reconnect call"; we have no numbers for that, so
  the lines say who is on the list and claim no result (mine; he said "you know a better way of saying it"). The
  second line names the regulars because their limit is their own rhythm, not 45 days (`RHYTHM`, plan 158).
  Astra's read (23 December 2026) found the first wording too simple ("a day after" is one to seven days; "in 45
  days" is 45 days or more with few calls), so each line was made true of everyone it is about.
  The line that leads in is the founder's (23 December 2026: "how about 'Suggested people to follow up:' then that
  description"); he asked whether the first point should say "yesterday", and kept "in the last week" on hearing
  that a person stays for up to seven days after the call ("is fine then"). "with" at its end and the short form
  of the two points are mine, shown to him in a picture. The apps get the line as `followUpRow.about.lead`.
- **Where:** `FOLLOW_UP_WORDS.about` and `aboutLabel` (`src/lib/home/follow-up.ts`); `src/app/page.tsx` draws the
  one box with the "i" of "Insights" (`InsightsAbout`); the apps' home answer has a new `followUpRow` (title and
  what the "i" says), and `mobile/src/home/not-lately.tsx` draws both lists in one card when it is sent. An app
  from before it, and a server from before it, show the two boxes as they were.
- **Mine:** six people at most (three of each kind, not three in all); first-call people first.
- **Checks:** `scripts/follow-up-check.ts`, `scripts/not-lately-check.ts`, `scripts/not-lately-app-check.ts`.
