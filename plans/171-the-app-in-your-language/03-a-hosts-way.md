# Plan 171, part 3: a host's way

Written on 24 December 2026, against main after pull request 655 (part 2 is whole). The count this plan
stands on is beside it: `03-a-hosts-way-inventory.md` (about 1,800 sentences, 21 pieces). The main plan is
`../171-the-app-in-your-language.md`; the rules of part 2 (`02-a-customers-way.md`, "The rules this part is
built by") hold here too and are not repeated.

## What the founder will see after this part

Maya is a host and set German. **After part 3 she still reads English on every screen**, because a new or
changed English sentence stays English until the founder says "translate" (his rule of 24 December 2026).
Part 3 makes a host's screens ABLE to be said in a language: "Become a host", "Share my link", the Hosting
page (applying, her profile and price, her accounts, her photo, getting paid, changing her country), the ID
check's pages, "My earnings" and the yearly statement, "Available hours" with the calendar she paints on,
a time kept for one person, "Requests for calls" and her answer, "Propose another time" and moving a call,
"Available now" from her side, her half of Home and of its calendar, the people she talked to with her
notes, her followers, "Insights", and posts. And the host's reading of the screens part 2 moved (a
request's page, a call's page, the room, her money rows in a receipt), which was left in English with a mark
in 105 places.

Every language stays closed. When the founder says "translate", one round fills part 2 and part 3 together.

## Rules that are new in this part (my choices, each can be changed in one place)

1. **Hours, days and months are written by the date helper**, never by hand. A host reads many more of them
   than a customer ("9:00 AM", "Monday", "2 more hours and 30 minutes"). Piece 3a makes the helpers; no later
   piece types a month's name.
2. **A host's refusals know their sentence**, as a customer's do since piece 2a: the eight kinds of error a
   host's steps throw become refusals in areas ending "-refusals". The door decides what to show an app by
   which refusal it is, never by searching English text.
3. **What a host agrees to goes into "-terms" areas**, so a round of translating can leave it out until the
   lawyer has answered: the tick for the Host Agreement and the seller question (`host-terms`), the ID
   check's two sentences (`id-check-terms`), the photo check's consent (`photo-terms`), the fee wording she
   applies under (`fee-terms`), collecting earnings with its 25-cent charge (`earnings-terms`). No recorded
   version changes. Each is a lawyer point in the same change.
4. **Words the phone stores do not allow stay out of the apps by AREA**: "Membership", "Project", "Tips",
   "member months" on Hosting, in the earnings list, the yearly statement and "Insights" go into areas only
   the website reads. The apps keep saying "other earnings" as today.
5. **Membership words that stand inside a part 3 screen move with that screen** (the "Fewer hours" box,
   "Member" on the people list, the pause box after two missed calls, earnings lines about members): a list
   cannot be half translated. Memberships' own pages stay part 4.
6. **Emails and written messages inside these files stay as they are** (about 60 sentences), with a mark
   "part 5". Text the code stores or compares (a note's day line, a stored reason) stays English in the
   database and is looked up when shown.
7. **The founder's own pages and what only he reads stay English for good.**

## The pieces, in order

- **3a. What the others stand on** (about 45 sentences; first, alone): refusals with a name for a host's
  eight kinds of error; hours, days and months through the date helper; time-zone names where a key shows;
  a list helper ("A, B and C"); stand-in names; a note's stored day line.
- **3k. The host's side of part 2's shared screens** (about 45 new, 250 switched; second): a request's page,
  a call's page, the room, her rows in a receipt.
- **Alone, any time after 3a:** 3b "Become a host" and "Share my link" (75); 3g the ID check's pages (50);
  3j the yearly statement, website only (55); 3p "Propose another time", proposals, moving a call (120).
- **Join A1 (one pull request):** 3c Hosting's frame, getting started, applying (100); 3d her profile, price,
  cancelling rule, who can ask (115); 3e her accounts, intro video, videos as posts (125).
- **Join A2, after A1:** 3f her photo (100); 3h getting paid and changing her country, with the fee wording
  (135); 3i "My earnings" and collecting (100).
- **Join B:** 3l "Available hours" with its refusals (135); 3m the hours calendar and the people waiting
  (90); 3n a kept time and "Fewer hours" (80).
- **Join C:** 3o "Requests for calls" and inviting after a call (105); 3q "Available now", her side (85).
- **Join D:** 3r her half of Home (85); 3s the Home calendar's host parts (70); 3t her people, notes,
  followers (75); 3u "Insights", posts and the feed (110).

A1, B, C and D share no files, so they are built at the same time once 3a and 3k are in. Each pull request
gets the usual flow: tests, the real check scripts on the private database, a look with the marks on the
website and both phones, Astra's read, the fixes worth taking, CodeRabbit (or my own second read at its
limit), merge when green.

## What only the founder can decide (asked when a piece reaches it)

- Whether what a host agrees to (rule 3) may be shown translated before the lawyer has read it. It is the
  same question as the card wording of part 2, and one answer can cover both. Not blocking the build: the
  "-terms" areas let a round leave them out.

## What stays English after this part, on purpose

- All of it in every language, until "translate".
- Part 4: memberships' own pages, messages, the tip's own pages, projects, refunds and her answer to one,
  bank disputes, reports and blocks, a paused account, money owed, deleting an account, the connection
  check.
- Part 5: every email, phone notification and calendar file.
- For good: the founder's pages, the legal documents and the Identity Check Notice, the link preview of
  "Become a host", Stripe's own texts, what people wrote themselves.

## For the lawyer

Each "-terms" area of rule 3 gets a point in `docs/for-the-lawyer.md`, section 116, in the change that makes
it. Found by the count, to be written with piece 3f: the photo check's consent names three companies and no
version of it is recorded with the yes.

## How it is checked

As part 2: unit tests that hold English word for word (and one made-up language in another order), the older
check scripts for each screen run on the private database `influencer_app_lang_check`, the test server
"languages-check" with marks, the iPhone simulator and the Android test phone.

## As built

### Pieces 3a and 3b: the groundwork, "Become a host" and "Share my link" (one change, 24 December 2026)

Built by two helpers side by side, joined by me. Nothing is translated; every language stays closed.

**3a, what the others stand on.** No screen is finished by it. Three new groups, 18 sentences (the count
guessed 45; day, hour and month names come from the device, so they need no sentences): `time` ("midnight",
"2 more hours and 30 minutes", "8 weeks"), `lists` ("Sam, Priya and Leo"), `person` ("this customer", "The
other person", "My notes with Sam"). The apps carry all three.

- Seven more kinds of error are refusals that can know their sentence (`CalendarError`, `ProfileError`,
  `NoteError`, `ReminderError`, `PayoutSetupError`, `IdentityError`, `MissedCallsError`); with
  `BookingError` and `MoneyError` that is all a host's steps throw. None of their texts moved: each later
  piece moves its own.
- Writers for an hour ("6:30 PM", German "18:30"), a day, a month, a stretch of time and a list of names,
  for the website and the apps. Tests hold each equal to today's hand-written English over every minute of a
  day, every weekday and month, every day of four years, and lists of 0 to 8 names.
- `sentenceLanguage`: a day or an hour put INTO a sentence is written in English as long as that sentence
  still waits for its translation, so nobody reads "Montag, 09:00 to 17:00".
- A note's day line: what is stored and compared stays as it is. `noteShown` writes the day the reader's
  way where a note is only shown; never in the box she types in. Not wired into a screen yet (3k, 3t).

**3b.** The public page "Become a host" (group `become`, 43 sentences, website only) and the button "Share
my link" with its menu (group `share-link`, 13 sentences, the apps carry it). The page reads the visitor's
language as the front page does, and has the front page's small "Language" link in its foot now (it had
none, so a visitor who arrived there could not change language).

**What stays English on these screens, on purpose.**

- The card a chat app makes from the page's link and what a search engine reads.
- The sentence copied with her link ("Book a one-on-one video call with me: …"): it is sent to other
  people, so it is part 5's kind. It shows in the menu under "Copy link with a sentence" because that line
  shows exactly what is copied.
- The spoken descriptions of three of the page's four pictures: the pictures are photographs of English
  screens ("2:00 PM", "Thursday"), and a description must say what the picture shows. Not built: pictures
  of the screens in each language. That is its own piece of work (24 sets of pictures) and waits until the
  founder asks for it.
- Brand names (YouTube, Instagram, TikTok, X (Twitter), Facebook, Linktree, YouTube Studio).
- "Share my link" on the apps' "Insights" screen: the door still sends an English copy; piece 3u switches
  it to this group.

**Decided here (my choices).**

- Time-zone names. A host reads the key in a few places today ("America/Los Angeles"), where a customer on
  her page reads "Pacific Time (Los Angeles)" (plan 148). English stays as it is; a reader of another
  language gets the list's name. Making English the same in both places is a change of English and is the
  founder's to ask for.
- On "Become a host", percentages and country names follow the reader ("4,9 %", "Deutschland") even while
  the sentence around them is still English. That only shows in the time between opening a language and
  translating it, which the founder controls.
- The tab's title and the button both read the front page's "Become a host" (a sentence stands once).

**Seen, not changed** (each is in a later piece's file): the places where the door decides by a refusal's
English text (`earnings-shown.ts`, `earnings.ts` in 3i; `more-time.ts`'s membership net; the refund step in
part 4; moving a call in 3p).

**Astra's read** (GPT-6.3 Astra, high; the whole change). It compared 96 old and new readings of "Become a
host", 58 of the share menu, every minute of a day and 1,461 days, and found no change to today's English,
to how a refusal is caught, to stored text or to what the apps are sent. Taken: a row of networks ("Instagram
or YouTube") inside a sentence that still waits for its translation stays English too; a day that is none
("2026-02-29") is written as nothing; a note's day line is only recognised in the form the app writes it.
Not taken: "Share my link" on the apps' "Insights" screen (it is in piece 3u's door file, which does not
read a language yet; noted above); the tab's title of "Become a host" follows the reader, as the tab's title
of every other public page does since part 2, and a search engine that asks for no language gets English.
CodeRabbit: see the pull request (at its limit it reads nothing; my own second read is then this section).

**Checked.** Website tests 3,423 of 3,423; app tests 645 of 645; types and lint clean on both sides;
`scripts/words.ts waiting` runs (1,271 sentences wait per language). On the private database:
`share-link-check`, `link-preview-check`, `check-in-check`, `language-check`, `app-home-check`. Looked at
with the marks as a German reader: "Become a host" (every sentence marked, the countries in German), the
share menu on the Hosting page, and the button on the Hosting screen of the iPhone and of the Android phone.

**For the lawyer:** point 28 of section 116 (the page states fees and payout times to a future host before
she applies).
