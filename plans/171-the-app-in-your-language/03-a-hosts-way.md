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

### Pieces 3g, 3j, 3k and 3p: the ID check, the yearly statement, the host's side of a call, "Propose another time" (one change, 24 December 2026)

Built by four helpers side by side, joined by me. Nothing is translated; every language stays closed.
About 215 new sentences in 13 groups.

**3g, the ID check's pages.** The page "Confirm who I am", what is said after coming back from Stripe, the
"done" page for someone who came from an app, the box "a host needs the ID check", the apps' screen. Groups:
`id-check` (30 sentences, the apps carry it), `id-check-terms` (4), `id-check-refusals` (8),
`agreement-refusals` (1: "These documents have changed since this page was opened. Please read them
again."). "3 tries" is counted now. The refusal about changed documents knows its sentence, so the error
it is thrown with became a refusal like the others.

**3j, "My yearly statement".** The page and its downloaded file, website only (group `statement`, 41
sentences; a test holds that the apps and the door cannot reach it, because it names memberships and tips).
In the file her language writes the first line, the column headings, the month names and the row names;
the file's name, its commas, the order of its lines and columns and every amount ("1234.56") never change.
For a language other than English the file now says at its start that it is UTF-8, so a spreadsheet program
shows "März" right; the English file is the same as before to the byte.

**3k, the host's side of the screens part 2 moved.** Her view of a request, a call's page, the room, the
page after a call and her money rows in a receipt now read her language. Groups: `host-request-refusals`
(12: what "Accept" and "Decline" are refused with), `host-receipt` (19: "You earned {amount}", the fee rows,
"My share", "Payout" and its states), `host-cancel-terms` (4). Her notes shown read-only write their day
line her way. One writer of country names for every piece (`src/lib/home/country-names.ts`).

**3p, "Propose another time".** The host's form on a request, the page of one proposal, "Times I
proposed", and moving a booked call, for both readers. Groups: `proposal` (41), `move-call` (34),
`move-terms` (2), `proposal-refusals` (15), `propose-form` (6, the apps carry it). Glued pieces became whole
sentences with a place for the moment. A time-zone key inside a sentence stays as it is in English and is
the list's name in another language. The sentences of "Times I proposed" are moved, but the list they stand
on (her "Requests for calls", website and apps) still asks for them in English: that list is piece 3o.

**Where the pieces met (the join).** The call's page, the door's call answer, the request box ("Choose
this time") and the "Sent" notice after proposing on a request read 3p's words in the reader's language.
"My share" stands twice on purpose: in a receipt's rows, and as a column heading of the statement beside
the statement's own line that explains it.

**What stays English on these screens, on purpose.**

- The Identity Check Notice (the legal document) and its name.
- For the founder only: "Host's share", "Not collected yet. It waits for the host's answer to the refund
  request."
- Part 4: every receipt of a member's call and the member lines in a receipt, "Report", "Block", "Refund",
  "Message {name}", the connection check behind "Test my connection".
- Part 5: every email and notification in these files.
- Later pieces of part 3, each marked in the code: "{name} and I talked twice · Since December", "Last
  time …", "{name}'s page", "Add a note…", "My note on this call" (3t); "Accepted." and "Declined.", the
  host's note on a request, what proposing on a request is refused with, an invitation's sentences (3o);
  the box "a host needs the ID check" where the apps get it from the requests list, "Available now" and
  posts (3o, 3q, 3u); the calendar's own words on the propose screen in the apps (3m).

**Decided here (my choices).**

- The statement's file follows her language (it is her own record), but nothing a program reads does.

**For the lawyer:** points 29 (the ID check's tick and buttons), 30 (the statement), 31 (a host cancels a
member's call) and 32 (moving a call) of section 116.

**Astra's read (GPT-6.3 Astra, high, two reads, 24 December 2026).** No change to booking decisions, card
holds, charges, refunds, payouts or stored records; the ID check records exactly what it recorded; the
English statement file is the same to the byte; English reads as before everywhere but one edge (below).

Taken:

- The statement's sentence for a host who moved twice or more is made of several pieces, and each piece chose
  its language alone, so a half-translated statement could mix two languages in one sentence. The pieces are
  now written in one language: hers only when every piece is translated, else English. The same for a line
  under "What customers paid for" and the name inside it.
- What proposing times on a request is refused with (too many times, nothing the customer can choose, her
  note too long, the ID check) is now said in her language on the website and at the apps' door, as far as
  its sentence has moved. The note that is too long throws the sentence "Decline" already moved.
- "Times I proposed" in the apps draws the sentence's ending.

Not taken, and why:

- An app copy from before this change draws a moment and then a full stop, so in a language that puts words
  after the moment it would lose them. The apps are in no store, and every language is closed; no such copy
  is with anyone. English is whole in every copy.
- A moment the reader's own device writes ("Choose by 25. Dez., 23:10") follows the device at once, also
  inside a sentence that still waits. That is the groundwork's rule (part 1) and reads so on every screen of
  part 2; it shows only on the test server, where sentences wait.
- When the form of "Propose another time" for a booked call sends no name, the notice said "until they
  chooses a time" and now says "until the other person chooses a time". The form always sends the name; the
  better sentence stays.
- "Confirm who I am" stands in two older groups and is typed once in the apps' Hosting screen: folded when
  the Hosting page moves (pieces 3c to 3e).

**Checked.** Website tests 3,495, app tests 646, types and lint clean on both, the count of waiting
sentences runs. On the private test database: `statement-check`, `one-id-check`, `id-before-call-check`,
`abroad-check`, `app-calls-check`, `app-results-check`, `app-booking-check`, `app-proposals-check`,
`propose-times-check`, `app-room-check` pass. `move-call-check` fails two checks about the "Tomorrow" email
that plan 140 stopped on 16 December (the script was not brought up to date then; not this change).
`member-calls-check` and `stand-in-check` need the test accounts file, which is never linked here. Looked at
with the test server's marks, as a German host: the ID check page, the yearly statement, a booked call's
page, "Propose another time" for a call, the page after a call with its money rows, on the website; the ID
check, a booked call and the page after a call on the iPhone and on Android.

**CodeRabbit:** see the pull request; if it was at its limit, I read the whole change myself (Astra's two
reads above cover every file).

### Pieces 3c, 3d and 3e: the Hosting page (one change, 24 December 2026)

Built by three helpers side by side, joined by a fourth, looked through and corrected by me. Nothing is
translated; every language stays closed. 242 sentences in 11 groups.

**3c, the page's frame.** The three links in the head, "On this page" and its jump links, "Getting
started" with its six steps, applying to be a host, the box for a new version, the rows of the apps'
Hosting screen. Groups: `hosting` (51 sentences, the apps carry it), `host-terms` (17), `hosting-refusals`
(7). Each step of "Getting started" is one whole sentence per reading, with its number as a blank and
marks for the screen reader's words and the link.

**3d, "My host profile".** Where her page stands, her address, "Based in", every label of the profile
form, the price, hide and show, the cancelling rule, "Who can ask me for a call", and what only the apps
say. Groups: `host-profile` (49, the apps carry it), `host-profile-terms` (5), `host-profile-refusals`
(17). The checks of a price, a handle and her languages now refuse with a sentence that knows itself.

**3e, her accounts and videos.** "My social media accounts", the three sign-ins and the pages they come
back to, "Unlink" for a host and for a customer, the videos slide, the intro video, the videos on her
public page. Groups: `accounts` (32, the apps carry it), `accounts-terms` (4), `accounts-refusals` (9),
`intro` (29), `videos` (22).

**Folded at the join.** "Confirm who I am" stands once now (the booking box's). Country names have one
writer. "You do not have a host profile yet." and "Your account cannot do this at the moment." stand in
`hosting-refusals` only, "That handle is not available." in `host-profile-refusals` only, and the refusal
about changed documents is the one piece 3g made. The door's `hostingFor` takes the asker's language once.

**What stays English on these screens, on purpose.**

- The Host Agreement and every legal document, and their names inside a sentence.
- Part 4: the jump links "Membership" and "Project" and their parts, the connection check behind "Test my
  connection", the report page's words about a video.
- Later pieces of part 3, each marked in the code: her photo (3f); "Getting paid", the fee line under her
  price, "Change my country" and moving country (3h); the earnings box (3i); "Take calls again".
- The 51 names of the languages a host speaks: they stay the list's English names, as part 2 shows them on
  a host's card. The computer's own names for some of them are poor (Chinese, the two sign languages), so
  this waits for a list of our own. Open.
- For the founder only: what deciding a profile and setting a top price are refused with.
- Nobody is shown them: the six problem texts of reading a social name, and the unused sign-in-attempts
  file.

**Decided here (my choices).**

- The apps' tick for two documents and the website's are worded differently today; both stay as they are.
- "Not yet" stands twice (after a call; before creating a profile): two answers to two questions.
- A country inside "Based in: …" follows that sentence: English while it waits.

**For the lawyer:** points 33 (the Host Agreement's tick and "business or private person"), 34 (price and
cancelling rule) and 35 (the text under each "Connect my …") of section 116.

**Astra's read (GPT-6.3 Astra, high, 24 December 2026).** No English difference, no change to what is
recorded with a tick or an answer, no change to the three sign-ins, and old and new app copies each take
the other's answer. It compared the door's Hosting answer for every state of a profile, "Getting started",
applying, the profile's checks and the sign-ins against the code before.

Taken:

- The apps' one line about her profile is now sent whole by the server, so its country follows that line
  and not "Based in" (a new optional field; an app from before fills the line itself).
- The button's name inside a sentence ('Press "Connect my YouTube" once more.') follows that sentence: it
  stays English while the sentence waits.
- "Unlink" for a customer in the apps: "Not now" reads the moved sentence, and the screen reader gets one
  whole sentence ("Unlink Instagram @anna"), as a host's screen already did.

Not taken, and why:

- A wrong account number or an unknown step in the door's address answers "not found" in English: no
  screen sends either. An answer the app cannot read shows the app's English "could not reach" line in a
  few places: these move with the apps' own leftovers in part 4.
- "Not yet" and "Hide" stand twice each, on purpose (see above).

**Checked.** Website tests 3,551, app tests 652, types and lint clean on both, the count of waiting
sentences runs. On the private test database: `app-hosting-check`, `agreements-check`,
`app-intro-video-check`, `intro-video-check`, `youtube-sign-in-check`, `youtube-name-check`,
`country-change-check` pass; `accounts-check` wants the app on its usual port and was not run. Looked at
with the test server's marks, as a German host: the whole Hosting page on the website; the Hosting screen,
the profile screen and the accounts screen on the iPhone and on Android.

**CodeRabbit** read the whole change (after its hourly limit had passed) and had no point.

### Pieces 3l, 3m and 3n: "Available hours" (one change, 24 December 2026)

Built by three helpers side by side, joined by a fourth, looked through by me. Nothing is translated;
every language stays closed. About 250 sentences in 9 groups.

**3l, the page and her choices.** The frame of "Available hours", "Taken by my own bookings", "Time off",
"My choices" (time zone, call lengths, notice, how far ahead, break), what saving says and is refused
with, and what only the apps' screen says. Groups: `hours` (47 sentences, the apps carry it), `hours-terms`
(7), `hours-refusals` (40). A refusal with a day or a length in it keeps the plain thing beside the
English words and is written again in the reader's language where it is caught. The apps now carry the
group `lengths` (translated in part 2), and their own hand-written length writer is gone.

**3m, the calendar she paints on.** Blocks, both boxes, the key, the screen reader's labels, her hours
as plain lines, the numbers of waiting people, on the website and in the apps. Group: `hours-grid` (67,
the apps carry it). The glued labels became whole sentences. Days, hours, months and the week's first day
in these calendars follow the reader's language at once (they stand alone, not inside a sentence).

**3n, a time for one person, and fewer hours.** "A time for one person" on the page and in the apps;
the box "Fewer hours: what happens to my members". Groups: `kept-time` (30, the apps carry it),
`kept-time-refusals` (19), `fewer-hours` (29), `fewer-hours-terms` (11), `fewer-hours-refusals` (1). The
apps are sent the "Fewer hours" box finished, and only while memberships are fully on for them, as
before.

**The time-zone rule** (decided with piece 3a) is applied in three places: the line under her hours, the
line over the calendar, the label "Start (…)". English shows the key as today; another language gets the
list's name.

**Folded at the join.** The labels of her hours ("Add hours", "Day", "From", "To", "Members only", "Time
off", the midnight line) stand in `hours` only and the calendar reads them there. "Busy" stands in
`hours-grid` only. With that the small website-only group 3m had made was empty and is gone.

**What stays English on these screens, on purpose.**

- Later pieces of part 3, each marked in the code: the "Invite Sam" box and "Saving…" on the apps' invite
  screen, "Rating: New", "ID confirmed" and her note's heading on the kept-time card (3o); "4 people are
  waiting…" on Home and for the apps (3r).
- Part 4: the one refusal that passes on a membership's own finished sentence.
- Part 5: the messages and emails to the person a time is kept for.
- "not chosen yet" and "Done" in the apps' shared day-and-time field: no piece owned it; it moves with the
  apps' own leftovers in part 4.

**Decided here (my choices).**

- "{from} to {to}" stands twice (two times of day; two dated moments), and a few small labels ("Save",
  "Change", "Remove", "Price") stand in this page's group as well as in older ones: each screen keeps its
  own, as the pieces before did. A translator may word them differently per screen.
- Counts of one now read right ("1 minute", "1 day") where the old code could only glue a plural; none
  can occur with today's numbers.

**For the lawyer:** points 36 (what a save means for calls already booked), 37 ("Fewer hours: what
happens to my members") and 38 (three kept-time sentences that say what a press leads to) of section 116.

**Astra's read (GPT-6.3 Astra, high, 24 December 2026).** No change to what is saved, refused, charged or
told to members; the door's calendar answer in English is the same to the byte for every state, and old
and new app copies each take the other's answer; every weekday, hour and length reads as before.

Taken:

- A length inside a sentence that still waits stayed German ("…, for 30 Minuten.", "Offer less time: 1
  Stunde a month, at their price"), because the lengths were translated in part 2. The length, and the way
  names are joined, now follow the sentence they stand in, on the website and in the apps. This matters
  most for the agreed sentences, which may stay English on purpose.
- Three callers of "Propose another time" on a request still answered a moved kept-time refusal in
  English: handed to the join of pieces 3o and 3q, which holds those files.

Not taken, and why:

- A count of a thousand or more gets its comma ("1,000 people are waiting"): every counted sentence does
  since part 1.
- The apps' summary rows ("Break after each call: 5 Minuten") are a label and a value, each whole; a value
  drawn alone follows the reader at once. The same for a day's row of hours and for the line "The change
  to your usual week: …", whose parts stand in one group and are translated together.
- Short labels that also stand in older groups ("Save", "Remove", "Day", "From", "To", "← Hosting",
  "Available hours" as a link and as a title, and the "We could not tell…" sentence, which two older
  groups already repeat): each screen keeps its own, as before.
- The stand-in names inside an agreed sentence ("someone", "a member") come from the ordinary group.

**Checked.** Website tests 3,598, app tests 652, types and lint clean on both, the count of waiting
sentences runs. On the private test database: `app-calendar-check`, `hours-set-check`, `kept-time-check`,
`time-waits-check`, `available-now-in-hours-check`, `app-notices-check` pass; `kept-for-case-check` and
`short-notice-check` need the test accounts file or a seeded database and were not run. Looked at with
the test server's marks, as a German host: the whole "Available hours" page on the website, and the
screen on the iPhone and on Android.

**CodeRabbit** read the whole change (after its hourly limit had passed) and had one point, taken: a
block's label "9:00 AM – 12:00 PM" has no word in it, so a translation can be the same letters as the
English, and its hours would then have stayed English; a label drawn alone now follows the reader at
once, and a date line's day follows the language its stretches are written in.

### Pieces 3o and 3q: "Requests for calls", inviting, "Available now" (one change, 25 December 2026)

Built by two helpers side by side, joined by a third, looked through by me. Nothing is translated; every
language stays closed. 89 sentences in 7 groups.

**3o, requests and inviting.** The list "Requests for calls" on the website and in the apps (a request's
lines, "Answer by …", "Accept", "Decline", what each answers, "Times I proposed"), and inviting a person
to a call or to her hours. Groups: `host-requests` (29, the apps carry it), `host-request-terms` (3,
server only: the question before she accepts), `invite` (14, the apps carry it), `invite-refusals` (4).

**3q, "Available now".** The slide on every page, the ringing box, the "Call now" requests she answers,
the apps' screen. Groups: `available-now` (30, the apps carry it), `available-now-terms` (2, server
only), `available-now-refusals` (7).

**Folded at the join.** "no fixed length, $20.00 per 15 minutes", "15 minutes, free" and "Declined. The
customer has been told." stand in `host-requests` only; "Requests for calls" as a tab's title reads the
Hosting page's; "← Hosting" reads the statement's (so `hours` has 46 sentences now). The name of the
button "Stop hiding my profile" inside a sentence follows that sentence's language.

**Wired at the join.** What earlier pieces had left for these two: the invite box's calendar and
"Saving…", "Rating: New" and "ID confirmed" on the kept-time card, the kept-time lines the requests door
sends, three kept-time refusals of "Propose another time", and the refusal "too little time for your
members" on the people list and its two door addresses.

**What stays English on these screens, on purpose.**

- Later pieces of part 3, each marked in the code: her notes about a person, the apps' notes page and
  the note's refusal (3t); "ID confirmed", "My member" and "First call with me" where Home and the Home
  calendar show them (3r, 3s).
- Part 4: member time inside a price, "Report", "Decline and block" with its question, a membership's
  own refusal of an invitation.
- Part 5: the subjects of messages and the phone notification of a ringing request.
- In no group, on purpose: six short lines that the door still sends because an app's own check asks
  for a text in their place, and that no screen draws any more.

**Found, not changed: the word "free".** A request with price zero reads "30 minutes, free" and its
question "…, for free?". No host can set a price of zero any more, so only an old request can show it.
The founder's rule is that a call is never called free: for him to say whether these lines go.

**For the lawyer:** points 39 (the question before she accepts) and 40 (what "Available now" means for
her pay) of section 116.

**Astra's read (GPT-6.3 Astra, high, 25 December 2026).** No change to charging, booking decisions,
privacy or the ringing rules; English answers of the door match for 768 "Available now" cases, 192
request lists and 256 proposal weeks, and old and new app copies each take the other's answer; no
translation file was touched.

Taken:

- A translation that begins with the clock ("{clock} zum Antworten.") would have left the apps an empty
  text before the countdown, and both app copies then throw away the whole "Available now" answer. The cut
  now always leaves a text there, and finds a blank written with spaces.
- Inside a sentence that still waits: the names in the screen reader's line were joined with the reader's
  comma, the rating of a person with a confirmed ID was written by the other sentence's language, and the
  time zone in the proposal form's sentence was the reader's. Each now follows the sentence it stands in.
- Seven refusals of the "Available now" door, and the fallback calendar of "Propose another time" in the
  apps, were said in English although their sentences are moved: they get the asker's language now.

Not taken, and why:

- An app copy from before this change shows a requested time without "Asked for" in a language that puts
  the moment first: the apps are in no store, and no such copy exists outside this computer.
- Two refusals of "add hours and invite" on the people list (signed out, another account) stay English:
  that step is a membership's, part 4.
- A count of a thousand gets its comma ("1,000 calls before"), as every counted sentence does.

**Checked.** Website tests 3,643, app tests 652, types and lint clean on both, the count of waiting
sentences runs. On the private test database: `app-now-check`, `available-now-in-hours-check`,
`app-proposals-check`, `propose-times-check`, `app-calendar-check` pass; `app-requests-check` passes but
for one line about the website's page of a blocked request, which leads on since plan 143 (the script is
behind; this change does not touch that page); `now-check` needs a seeded database and was not run.
Looked at with the test server's marks, as a German host: "Requests for calls" on the website and on both
phones, the "Available now" screen on both phones.

**CodeRabbit** (pull request 660) was at its hourly limit twice; when it read the change (98 files) it had
no points.

### Pieces 3f, 3h and 3i: her photo, "Getting paid", "My earnings" (one change, 25 December 2026)

Built by three helpers side by side, joined by a fourth, looked through by me. Nothing is translated; every
language stays closed. 257 sentences in 13 groups.

**3f, her photo.** The photo part on the Hosting page and on the Account page (a customer's too), the
notice after each step, the upload, the return from TikTok, the apps' photo screen. Groups: `photo` (59,
the apps carry it), `photo-terms` (3), `photo-refusals` (12). The 25 outcomes of a step are whole
sentences now.

**3h, "Getting paid", her country, the fee in words.** The payout box and what Stripe's form answers,
the apps' payouts screen, changing her country and a move, the fee line and its fold under her price.
Groups: `payouts` (21, the apps carry it), `payout-refusals` (4), `country` (24, the apps carry it),
`country-terms` (5), `country-refusals` (6), `fee-terms` (26). The fee wording was glued from pieces; each
reading is one whole sentence. A percentage, a country and a currency inside a sentence follow that
sentence's language.

**3i, "My earnings".** The box on the Hosting page, the collect step, the door's earnings answer, the
apps' earnings screen. Groups, all on the server: `earnings` (20), `earnings-web` (8), `earnings-terms`
(58), `earnings-refusals` (11). The door decides by the fact where it used to compare an English sentence.

**Wired and folded at the join.** The fee lines stand inside the earnings rules through one helper, so
no caller can forget them; "Fees and how I am paid" and "How the fee is worked out" stand in `payouts`
only; four private copies of one small joiner are one (`src/lib/home/row-gap.ts`).

**What stays English on these screens, on purpose.**

- Part 4: the "owed back" list and the bank-disputes list under the earnings box, the closed-account and
  deleted-account lines, the note about projects after a move, a diary's own page.
- Part 5: the message and email after a move, the email about a payment her bank sent back.
- Founder or helper only: the refusals that go into an operation's failure note.
- Piece 3t, marked: the slide "Show my newest videos to hosts I book" inside the photo part.
- As found: "Tip for the call" and "1 tip" in the website's earnings list (the screens that invite a
  customer say "thank-you"; this list is a record).
- "My photo" stands twice on purpose: the website's heading is already translated in its own group, and
  the apps need the title before the server answers.

**For the lawyer:** points 41 (the question before a photo is checked; only the apps ask it), 42 (her
country and a move), 43 (the fee in words) and 44 ("My earnings") of section 116.

**Astra's read (GPT-6.3 Astra, high, 25 December 2026).** No change to collecting, payouts, Stripe
requests, the photo check or any refusal's decision; every decision that used to compare an English
sentence comes out the same in each case; the fee wording matches for every cent from $1 to $2,500 in
every fee schedule and all 39 countries; old and new app copies each take the other's answer.

Taken:

- The apps' question "Your new country: Deutschland." put the picker's German name into a waiting
  English sentence: the server now sends each country's name as that sentence writes it.
- "(added time)" had moved inside the call's link in the website's earnings list: it stands after the
  link again.
- The account check script still expected the account answer without its language part (part 1): brought
  up to date.

Not taken, and why:

- A new app with a server from before this change shows "Collect earnings" twice without "Are you
  sure?": the apps are in no store and are built with the server they talk to.
- A count of a thousand gets its comma, as every counted sentence does.
- A moment the browser writes inside a waiting sentence follows the browser (part 1's rule), and the
  percentage in the "Become a host" answer keeps piece 3b's noted exception.

**Checked.** Website tests 3,681, app tests 653, types and lint clean on both, the count of waiting
sentences runs. On the private test database: `app-earnings-check`, `app-hosting-check`,
`country-change-check`, `app-account-check`, `abroad-check`, `payout-came-back-check`,
`payouts-ready-check`, `statement-check` pass; `photo-check` passes but for its two lines that look at
pages on the app's usual address, which the test server does not use. Looked at with the test server's marks, as a German
host: the Hosting page's photo, "Getting paid", fee and earnings parts on the website; the earnings,
payouts and photo screens on the iPhone and on Android. "Collect earnings" was not pressed (it would
ask Stripe).

**CodeRabbit** (pull request 662, 94 files) had one point, taken: the account check script, as I had
brought it up to date, expected the "Language" part of the account answer always, but the door sends it
only while a language is open, so the script would have failed with every language closed (the founder's
setting). Its list follows the switch now, and it passes both ways.

### Pieces 3r, 3s, 3t and 3u: her half of Home, the Home calendar, her people and notes, "Insights" and posts (one change, 25 December 2026)

Built by four helpers side by side, joined by a fifth, looked through by me. Nothing is translated; every
language stays closed. 15 groups. This is the last change of part 3.

**3r, her half of Home.** The links beside "Hosting", "Requests for me" and "See all 12 requests", the
waiting row, the box "Follow up", "Haven't seen lately", reminders and the bell, the box of a host who is
not taking calls with "Take calls again". Groups: `home-host` (19, the apps carry it), `reminders` (18,
the apps carry it), `reminder-refusals` (7), `calls-pause` (13), `calls-pause-refusals` (2).

**3s, the Home calendar's host parts.** The blocks and boxes of requested and kept times, her notes for
a day, what a finished call earned, the key, the week's line, notes with a date. Groups: `host-calendar`
(36, the apps carry it), `dated-notes` (8), `dated-note-refusals` (5). "You earned $38.04" in a call's
row is written whole by the server.

**3t, her people, notes and followers.** The people list, the page about one person, "My followers" and
its graph, a customer's newest videos for his host with the slide "Show my newest videos to hosts I
book", the notes page. Groups: `people` (35, the apps carry it), `notes` (13, the apps carry it),
`notes-refusals` (4). The frame around every page hands the note sentences to the parts that run in the
browser: sentences only, nothing about a person.

**3u, "Insights", her posts and the feed.** Groups: `insights` (38), `feed` (11) and `posts` (17), all
three carried by the apps, and `posts-refusals` (9). An amount with its word
("30 minutes talked") is one whole sentence now; the door sends it beside the two halves an older app
reads.

**Wired and folded at the join.** The words of earlier pieces stand on these screens ("ID confirmed",
"My member", "First call with me", "2 calls before, the last on …", "Rating: New" from `host-requests`).
"Reminder" and "New reminder" stand in `reminders` only, "3 requests" in `host-calendar` only, and the
title "People I have talked to" is the button's own sentence in `app` (it had a fourth copy; the button
was already translated and opened a page with an English title).

**What stays English on these screens, on purpose.**

- Part 4: her members on the people list and on Insights ("1 member", "$40.00 a month", "Manage
  membership"), invitation notices, "Message" and "Write to", projects and the diary.
- Part 5: every email and notification about a reminder, a follower or a post.
- Her own words: a reminder's text, a note, a post. Never rewritten.

**For the founder to say (left as found).**

- The link "Your page" beside "Hosting" says "your"; the rule is that labels say "my".
- On Insights the line under the graph writes "1280 followers" with no comma (as before, pinned by a
  test), while a single day writes "1,200 followers".
- A length of exactly one minute now reads "1 minute" (it read "1 minutes").

**For the lawyer:** nothing in this change. No agreed wording is on these screens.

**Astra's read (GPT-6.3 Astra, high, 25 December 2026).** No change to money, permissions or stored
records; no refusal's status, code, English text or write condition changed; no founder's switch changed
its effect; nothing about a project, a diary, a contribution or a tip newly reaches the apps; the frame's
note sentences carry no person's data and change nothing about caching; 1,200 pairs of door answers and
1,728 week lines compared equal with before, none naming "$0.00".

Taken:

- A new app with a server from before showed only "$5.00" where the old app said "You earned $5.00 so
  far": the app says "so far" from its own words again while more may still be charged.
- "From the calls shown: …" around the week's line could be German around an English line: the two are
  one sentence and are written in one language.
- "Done: Check in with Sam and Priya" for a screen reader could mix languages the same way: one
  language. Her own typed words are left alone.
- A call block's spoken label could hold "30 Minuten" inside a waiting English sentence (from part 2):
  the length follows its sentence.
- The fourth copy of "People I have talked to": folded, see above.
- The "i" on Insights said "Close" in English to a screen reader, and the apps' Insights screen said the
  connection line in English: both read the translated sentence.

Not taken, and why:

- A count of a thousand gets its comma ("See all 1,234 requests"), as every counted sentence does.
- Membership wording Astra named is part 4's.

**Found while checking, and fixed.** `check-in-check` looks for "Reminder:" on a customer's pages; every
Home page now carries the calendar's empty sentence "Reminder: {mark}, {day}" for the browser. No
reminder was on those pages. Home hands the reminder sentences to a host's page only, and the script
looks for a filled sentence. `app-posts-check` did not know the new whole-sentence fields: brought up to
date.

**Checked.** Website tests 3,762, app tests 654, types and lint clean on both, the count of waiting
sentences runs. On the private test database: `app-home-check`, `check-in-check`, `check-in-app-check`,
`app-posts-check`, `call-notes-check`, `follow-up-check`, `not-lately-check`, `not-lately-app-check`,
`post-results-check`, `text-posts-check` pass. `app-people-check` passes but for two lines about emails
to followers: the script and the test server read different settings for that switch, and this change
does not touch that code. `home-check` passes after the change named below. `dated-notes-check` passes but for the line that needs the test admin's second
login step. `missed-calls-check` did not run (it needs memberships switched on and changes no switch
itself). Looked at with the test server's marks, as a German host: Home, the people list, "My
followers" and "Insights" on the website; Home, the people list and "Insights" on the iPhone and on
Android.

**CodeRabbit could not read this change** (pull request 661): 176 files, and its limit is 100 files for a
pull request since the repository's CodeRabbit subscription was cancelled. The change cannot be cut into
halves that work alone, so it was read a second time by us instead: two helpers on my own model (Fable 5.2,
high) read every changed file but the tests, one the Home and calendar half, one the people, notes,
"Insights" and posts half. Neither found a fault in what a person reads or in what the server does: every
moved sentence equal to before but the two wanted changes, refusals caught where they were, nothing new
written, nothing of a host on a customer's page, old and new app copies each taking the other's answers.

Taken from that read:

- `home-check` failed three lines that look for bare words on a customer's Home ("My member", "calls
  before", "earned"). Every page now carries the empty sentences of the calendar and of the lines about a
  customer for the browser; no customer's page holds the data. The script looks for the data now (how many
  calls, an ID confirmed, an amount earned) and passes.

Not taken, and why:

- A new app with a server from before shows "$5.00" alone for a fully charged call ("You earned" is the
  server's sentence): the apps are in no store and are built with the server they talk to.
- A few short words stand in two groups ("Remove", "Day", "Save", "Name" in `reminders`; "Show more",
  "Invited", "Member", "Keep it", "More"): single words were double between groups before, and the groups
  are read in different places.
- A stand-in name ("this customer") or a length could be translated inside a sentence that still waits,
  if one group were translated without the other: a round translates all groups together.
