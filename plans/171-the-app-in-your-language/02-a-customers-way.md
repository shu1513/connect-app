# Plan 171, part 2: a customer's way

**Status:** a plan, written on 24 December 2026 by Fable from the code on `main` after piece 1d. The count of
what is there stands in `02-a-customers-way-inventory.md` beside this file (about 1,700 sentences in about
260 files, screen by screen). Each piece below is read against the day's code again before it is built, and
what it built is written under "As built" at the end.

## What the founder will see after this part

Kenji (who set Japanese) opens the app. **After part 2 he still reads English on every screen of a customer's
way**, because the founder ruled on 24 December 2026 that a new or changed English sentence stays English
until he says "translate". Part 2 makes every one of those screens ABLE to be said in a language: the top
bar and the tabs, the front page, search, Home, a host's page, booking, the request's page, "Call now", the
call's page, the waiting room and the call room, more time, the end of a call, the stars, the receipt, the
tip box, following and "Notify me".

When the founder says "translate", one round fills all of it in the 24 languages, and Kenji then reads
Japanese from the front page to the receipt. Nothing is seen before that, and every language stays closed.

## The rules this part is built by (my choices, each can be changed in one place)

1. **English stays word for word.** Every screen reads in English exactly as before. A sentence that was
   glued from pieces becomes one sentence with blanks; where the gluing made two readings, each reading
   becomes its own sentence.
2. **A file of sentences that a customer and a host both read changes its shape once, for both.** The host's
   screens that read it go on saying English (`"en"`) until part 3 switches them. A page two people share
   (the request's page, the call, the receipt) moves whole.
3. **A refusal carries the name of its sentence.** About 200 refusals are thrown deep in the server's code as
   finished English ("This time is no longer open."), where nobody knows who reads. They keep their English
   text, for logs and for every check script, and gain the name of their sentence and its values. The page
   or the apps' door that catches one says it in the reader's language. The five places that compare a
   refusal's English text compare its name from then on. (The other way, handing the language down into
   every function, would change some hundred signatures.)
4. **A reason that is stored in the database stays English in the database.** The page that shows it looks
   it up in a small table "stored reason, sentence" and says the sentence; a reason the table does not know
   is shown as it was stored.
5. **Nothing a phone store forbids may slip in through a translation.** Sentences about projects, diaries
   and tips go into areas only the website reads, as `account-web` in part 1. The one place where an English
   word decides what an app may show (`src/lib/app-door/more-time.ts`, "membership") decides by the
   refusal's name instead. The founder's sweep of the apps' answers also runs as a phone set to another
   language.
6. **A way to see a moved screen without translating.** Because nothing is translated in this part, a test
   server can be started with one setting (`WORDS_MARKED=1`, refused outside a test database) that writes
   every sentence that has no translation between two marks, "‹Home›", for a reader whose language is not
   English. A screen is finished when nothing on it stands outside the marks except what this plan leaves
   English on purpose. `scripts/language-check.ts` asks each moved screen that way, as a browser and as a
   phone, and the look on the phones uses it too. The setting changes nothing for a real reader.
7. **Dates and clock times follow the language in effect, not the device.** The website's parts that write a
   date themselves take the page's language; the apps get the same helper (they have none today). Money
   stays "$50.00" in every language (the founder, plan 27).

## The pieces, in order

Sixteen pieces, each one pull request with the usual flow. The first stands alone; after it three roads can
be built side by side, because they do not touch each other's screens.

**2a. What the others stand on.** No screen is finished by it. The refusal with a name (rule 3) and the
first few places that catch one; the marks (rule 6); the countdown and "ago" words; the money line of a
call; a person's average; the card's name ("Visa ending 4242"); the names of days and hours; the time-zone
names; the date helper for the apps; the form of a sentence with bold words and a moment in it, on the
website and in the apps.

*The Home road:*
**2b.** The top bar, the tabs' names, the visitor's front page, search, "Suggested hosts".
**2c.** Home's lists: the next call, upcoming calls, your requests, the green row, hosts you follow.
**2d.** The Home calendar, with its box and list view.

*The booking road:*
**2e.** A host's public page.
**2f.** Following and "Notify me".
**2g.** The request box. **Needs the founder's answer first, see below.**
**2h.** What booking can refuse, and the saved cards. Stripe's card form is told the language.
**2i.** The request's page.
**2j.** "Call now", the customer's side.

*The call road:*
**2k.** The call's page before the call, and the lists of calls. With it: "We talked 7 times · Since March" and "Last time Dec 2", which one file says
on a host's page, the call's page, Home's rows and the host's pages about a person (found with piece 2e).
**2l.** The waiting room and the call room.
**2m.** More time during a call.
**2n.** "End call now", the ended screen, the stars, the next call.
**2o.** The record and the receipt.
**2p.** The tip box after a call (website only).

Each piece: the website and both phone apps together, the look on the iPhone simulator and the Android test
phone, the unit tests and the older check scripts that call a changed sentence brought up to date in the same
change.

## What only the founder can decide (asked when the piece is reached)

- **Before 2g: the card wording.** Beside the button that asks for a call stand about twelve long sentences a
  person agrees to by pressing it (what is held, when it is charged, what cancelling costs, the 14 days). The
  database records WHICH wording was agreed to, by a version. May these be shown translated before the lawyer
  has read them, or do they stay English like the legal pages? Until the founder answers they are moved like
  every other sentence but kept in an area of their own (`card-terms`), so that a round of translating can
  leave them out.
- The three questions from part 1 stand as they were: who checks the translations, when each language opens,
  and what happens with reports and support emails in other languages.

## What stays English after this part, on purpose

- **Everything, until the founder says "translate"** (his rule). Then, on a customer's way, still:
- **Her posts and the feed** on Home and on a host's page; **"Propose another time"** and moving a call; the
  host's half of Home (her requests, "Follow up", her numbers) and her notes. Part 3.
- **Member time and memberships, the refund request, report and block, the connection check and the face
  check**, where they show on these screens. Part 4.
- **Every email, phone notification and calendar entry.** Part 5.
- **The legal documents and their names; "Admin" and the founder's pages; what Google and chat apps read
  (they name no language); what people wrote themselves; brand names of cards.**
- **Stripe's card form in Hindi** (Stripe has no Hindi) and whatever the video kit says by itself, if it
  cannot be told a language (looked at in 2l).

## For the lawyer

`docs/for-the-lawyer.md`, section 116: the card wording a person agrees to in another language while the
recorded version names the English text (with piece 2g); the sentence that says what a call is ("A live,
private one-on-one video call. It is not recorded."), which must keep all four facts in every language (with
piece 2g).

## How it is checked

Unit tests, types and lint for the website and the apps; the full build and the apps' bundle;
`scripts/language-check.ts` on the private database `influencer_app_lang_check` with the marks on; the older
check scripts that read the piece's screens, run in English; the look on the website and on both phones.
The shared database is not touched.

## As built

### Piece 2a: what the others stand on (24 December 2026)

No screen is finished by this piece, and nothing is translated. It built the tools the fifteen pieces after
it use.

**A refusal that knows its sentence.** `Refusal` (`src/lib/home/refusal.ts`) carries the English sentence
and the values of its blanks; its text is that sentence in English, as before, for logs and checks. The six
kinds of refusal on a customer's way (booking, more time, following, "Notify me", stars, money) are now such
refusals. `refusalSaid` (`src/words/said.ts`) says one in the reader's language when its sentence stands in
an area made for refusals (a name ending in "-refusals"); the apps' door has `refuseWith` for it. The roughly 200 places that throw
one still hand over a finished text: each later piece moves the ones of its own screens.

**Marks for sentences that wait.** A test server started with `WORDS_MARKED=1` (and a test build of the
apps with `EXPO_PUBLIC_WORDS_MARKED=1`) shows a sentence that has no translation as "‹Home›" to a reader
of another language. Never on the live site: the switch is ignored there. This is how each later piece is
looked at: plain English outside the marks means "not moved yet".

**A sentence in parts.** `sentenceParts` (`src/lib/home/sentence-parts.ts`) cuts one whole sentence with
marks ("<b>…</b>", "<start></start>"), its blanks and its moments into the parts the website's and the apps' `Sentence` already draw,
so a translator can move the bold words and the moment.

**Small shared words, three new areas and one sentence more:**

- `small` (14 sentences; the apps say it too): "in 3 days", "5 hours ago", "just now", "No fixed length",
  "Unknown", "4.8 from 21 ratings", "New", "Visa ending 4242".
- `payment-line` (18 sentences; the server only): the money line of a call in a list. What was glued from up
  to five pieces is now whole sentences, put in a row by one list sentence.
- `zones` (35 sentences; the apps say it too): the three group titles, the 24 names, the words of the list.
- `lengths` gained "2 days" (one new sentence; none of the translated ones was changed).

**Day and hour names that are drawn** ("Mon", "2 PM") come from the device's own knowledge of dates in every
language but English (`src/lib/home/day-names.ts`); nobody translates them. The names that rules read stay
English inside.

**Dates and clock times follow the language in effect**, on the website (six more parts) and now in the
apps too (`mobile/src/lib/date-locale.ts`, `useDateLocale`): Lena, with German chosen on an English phone,
reads "Dezember 2026", "Freitag, 25. Dezember" and "06:00" on a host's page. English reads as before.

**What stays English in this piece, on purpose:**

- Every sentence of the three new areas and "2 days", in all 24 languages, until the founder says
  "translate". On a test server they show with the marks.
- Most screens that use the small words still ask for them in English, with a comment naming why: their
  own piece moves the screen and hands the reader's language through (Home 2b and 2c, a host's page and
  booking 2e to 2g, the call 2k, the host's screens part 3). Already in the reader's language: the account
  page, the apps' Account screen, and every app screen this piece touched.
- Three sentences that write a raw time-zone key ("America/Los Angeles") keep doing so: using the list's
  name there would change the English a person reads. Their own pieces decide.
- The photo part of the account page (plans/35) is a part 4 screen.

**Seen but not changed here:** the month calendar on a host's page starts its week on Sunday in every
language; German readers expect Monday. Noted for piece 2e. In the apps, the phone's own date chooser stays
in the phone's language (the phone draws it).

**Checked:** 205 test files with 3,076 tests on the website, 43 suites with 623 tests in the apps; types and
lint on both; the full build; the apps' export for both phones; `scripts/language-check.ts` and
`scripts/ratings-check.ts` on the private database, both "All checks passed". Looked at with the marks on:
the website in German (sign-up way, account page, a host's page), and the iPhone simulator and the Android
test phone (Account, the time-zone list, a host's page) in German on an English phone, then in English.

No new point for the lawyer in this piece.

**Astra's read of piece 2a (GPT-6.3 Astra, high).** It compared the money line over 32,768 made-up calls, the
time-zone list and the countdown with the code before: English is the same in every one. It found eight
points; seven were taken, one waits.

1. *Marks could reach a stored email, and nothing tied them to a test database.* Now the marks show only on
   a database whose name ends in "_check", and never in an area of emails (a name ending in "-emails").
2. *A German reader saw "4,8 from 8 ratings":* the number followed the language while the sentence was
   still English. The number is now English while its sentence waits.
3. *A name with "<b>" or "<start></start>" in it could become bold words or a second moment* in a sentence
   in parts. The marks are now cut first and the blanks filled after; a name stays the letters it is.
4. *The lookup for a refusal took the first sentence with the same English anywhere*, and the same English is
   sometimes two words ("Sign in" as a heading and as a button in French). **A refusal's sentence now lives
   in an area whose name ends in "-refusals", and only those areas are looked in.** Where two of them would
   say the same English two ways, it is shown in English, and a test fails. `textSaid` is gone: a finished
   text that is no refusal is said again by its own page with part 1's `saidAgain`.
5. *A blank without a value could be shown open ("{app}").* Then the refusal is shown in English.
6. *The door's helper sent any error's text to the phone.* `refuseWith` and `refusalSaid` take a `Refusal`
   only.
7. *The apps kept the old date language when the phone's own language was changed while the app was open.*
   It is read again each time the server names the language.
8. *Waits:* the hour names of the small week ("14") and a host's time field ("14:00") do not follow a
   phone's region the way the booking times do ("2:00 p.m." on a Mexican phone in Spanish). The hour is
   right; only the form differs. For the piece that moves those screens (2f).

**The second read of pull request 643 (Claude's own).** CodeRabbit skipped the change again (over 100 files,
and its answer says the subscription is cancelled), so I read the whole change myself, line by line, after
Astra: the time-zone list and its names, the card's name, the list of calls, the average, "2 days" (it says
what the old helper said, also for 0), the apps' date writers, the week bars and the small week. Nothing
further to change.

**Merged with main on the way.** Main had changed many headings and buttons to "My" and "I" (pull request
642). One moved sentence took the new wording ("Find my time zone"). That change also altered the English of
26 sentences translated in the first round (account 8, account-web 8, app 6, sign-in 4): they read English
again in every language until the founder says "translate", as his rule has it.

### Piece 2b: the top bar, the tabs, the front page, search, "Suggested hosts" (24 December 2026)

Kenji, with Japanese set, will read these in Japanese after the next "translate": the website's top bar and
menu, the names of the five places at the bottom of the phone apps, the visitor's front page, the search page
and the apps' Search screen with what a search answers, and a host's card in a list ("$25.00 per 15
minutes", "Available now", "Languages: …") with "Suggested hosts" around it. 43 sentences.

**Where they live.** Four new areas: `front` (7, website only), `search` (9), `host-card` (5), `suggested`
(9); the apps say the last three too. The top bar's 10 sentences were ADDED to `frame` and the tab names'
3 to `app`, both translated in the first round: no sentence of theirs was changed, so nothing of the first
round was lost. A link and the page it leads to say the same word: "Sign in" in the bar is the sign-in
page's, "Find a host" the search page's name, the "Account" tab the Account screen's title.

**The notice after the X on a suggested host** travels in the web address as English and is said again by
Home in the reader's language (`saidAgain`, the page's own area).

**The front page's foot has the small "Language" link** under the rule of every other foot: only while a
language is open or the page is not English. With every language closed, nobody sees a change.

**What stays English on these screens, on purpose:**

- All 43 sentences in every language, until the founder says "translate".
- "Hello, Sam" in the bar and on Home, and what a screen reader says for Home's search box: Home's own
  sentences, piece 2c.
- "Admin" and the founder's pages.
- The host's "Available now" slide and the ID notice in the bar (part 3); the invitation pop-up (part 4).
- **The names of the languages a host holds calls in** ("English, German") on her card: 51 names from a
  fixed list, shown in three places (a card, her page, her Hosting page). They move together, with part 3.
- "Instagram: @maya" (a brand and a handle), and what a host wrote herself.
- The price on a post's card in the feed (part 3).

**Left as found: the word "Free calls"** on the card of a host whose price was set to zero before
19 November 2026. The founder's rule is that a call is never called free. The sentence was there before and
is moved as it stands; it is his to drop or keep, and no test host has such a price.

**Checked:** 206 test files with 3,086 tests on the website, 43 suites with 623 tests in the apps; types and
lint; the full build; the apps' export; on the private database `language-check`, `look-around-check`,
`app-home-check` and `app-hosts-check`, all "All checks passed" (`suggestions-check` skips itself: suggested
hosts are switched off). Looked at with the marks on: the front page and the search page in German on the
website, and Home and Search on the iPhone simulator and the Android test phone: every moved sentence stands
between the marks, "Konto" (translated in the first round) reads German.

No new point for the lawyer in this piece.

**Astra's read of piece 2b (GPT-6.3 Astra, high).** It compared 144 forms of a host's card and of a
suggestion with the code before and found the English the same, and every old sentence of `frame` and `app`
untouched. Five points; one taken:

1. *Taken: the apps' Search screen kept what it had found in the old language* after a change of language
   under Account (the price line, "Showing the 20 best matches"). The screen now starts anew when the
   language changes.
2. *Not taken: Home says a booking's failure again with the suggestions' sentence*, because both read
   "Something went wrong. Nothing was changed. Please try again." The same English means the same thing
   here, so the reader gets the right sentence. Piece 2c moves Home's notices and gives it its place.
3. *Not taken: a German visitor's front page has the documents' names in German in its foot and the small
   "Language" link.* That is the foot of every other page since part 1, on purpose.
4. *Waits: a notice after the X on a suggested host stays in the old language* in the apps after a change of
   language. Suggested hosts are switched off.
5. *Waits: `scripts/language-check.ts` does not ask for these screens in another language.* Nothing of them
   is translated yet, so there is nothing to compare with; the script grows with the round that translates
   them. Until then each piece is looked at with the marks.

### Piece 2e: a host's public page (24 December 2026)

Kenji opens Maya's page. After the next "translate" he reads it in Japanese: "Follow", "Share this page",
"Book a one-on-one call with Maya", "Call length", the time-zone line and its list, the month calendar with
what a screen reader says for each day, the notes in the calendar's place (she is paused, away, cannot be
paid yet, has no open times), the box of a time she keeps for him, "Available now", what a visitor reads who
is not signed in, and the links "Report this page" and "Block Maya". 55 sentences in two new areas:
`host-page` (30) and `open-times` (25, the month calendar wherever it is drawn). The apps say both.

**The week starts on the reader's day.** The month calendar began on Sunday for everyone. Now
(`src/lib/home/week-start.ts`): an English page is exactly as before; a page in the device's own language
keeps the device's own day; a page in a language the device does not speak takes that language's custom
(Monday for German, Saturday for Arabic). Lena, with German chosen on an English phone, sees Monday first on
the website and on both phones.

**What stays English on this page, on purpose:**

- All 55 sentences in every language, until the founder says "translate".
- The request box under a chosen time, "Reserve", "Accept the updated terms to request this call": piece 2g.
- "Call now", its price line, "… is no longer available": piece 2j.
- Everything "Notify me" opens, and what following refuses with: piece 2f.
- **"We talked 7 times · Since March" and "Last time Dec 2"**: one file says them on a host's page, the
  call's page, Home's rows and the host's pages about a person. They move once, with piece 2k.
- Member time and the membership parts, the box that asks before a block: part 4. Her posts and intro
  video: part 3. Projects, diaries, contributing: website only, a later part.
- The names of the languages she holds calls in (see piece 2b).
- "Report this page" and "Block {name}" exist twice until part 4 moves those screens; a test keeps the two
  copies equal.

**Checked:** 210 test files with 3,113 tests on the website, 43 suites with 629 tests in the apps (together
with piece 2b, merged before); types and lint; the full build; the apps' export; on the private database
`language-check`, `app-hosts-check` and `app-booking-check`, all "All checks passed". Looked at with the
marks on, in German: Maya's page on the website, the iPhone simulator and the Android test phone: every
moved sentence stands between the marks, "30 Minuten" (translated in the first round) reads German, and the
week starts on Monday.

**Astra's read of piece 2e (GPT-6.3 Astra, high).** It found the English and an English reader's week
unchanged: all 356 call lengths, 32 forms of the calendar, and the weekdays of a whole 400-year cycle for
every first day. Five points; two taken:

1. *Stays English, noted above:* "We talked 7 times" on her page. Given to piece 2k.
2. *Waits:* a browser that cannot say which day its weeks start on gets the language's custom, not its
   region's (Mexican Spanish would get Monday). Phones and current browsers do say.
3. *Taken:* a language that puts the time-zone list first in its sentence left the list without a name for
   a screen reader. The words after the list name it then; English is as it was.
4. *Waits:* a phone that stays on her page while the language is changed on another device can show two
   languages for a minute.
5. *Taken:* one "cannot reach" sentence in the apps was still the English one.

**The second read of pull request 646 (Claude's own).** CodeRabbit had used up its reviews ("Review limit
reached"), so I read the whole change myself after Astra: the page, the calendar, the lengths, the follow
and block links, the signed-out box, the door's answer and the apps' screen and calendar. The two sentences
the signed-out box now takes from the sign-up words are the same English as before. Nothing further to
change. (CodeRabbit did read piece 2b, pull request 644: no points.)

No new point for the lawyer in this piece.

### Piece 2f: following and "Notify me" (24 December 2026)

Kenji follows Maya and asks to be told when she has a time on Tuesday morning. After the next "translate"
he reads all of that in Japanese: the page "Hosts I follow" with each host's row, the email choices ("only
between … and …"), "Save", "Unfollow", the list "Waiting for a time", the small week of "Notify me" with
"Show the whole day", "Notify me", "Change", "Stop", the notices ("Saved.", "Stopped.", "Your choice of
emails was saved."), and what following and waiting refuse with ("You can follow up to 200 hosts. Unfollow
one first."). 62 sentences in five new areas: `following` (32), `following-web` (2, only the website: the
diary tick and the sentence about each kind of email), `following-refusals` (10), `notify` (15),
`notify-refusals` (3). The apps say `following`, `notify` and the refusals.

- **The small week starts on the reader's day**, as her month calendar does since piece 2e.
- **An hour is written the device's own way** where the device's language is the page's ("2 p.m." on a
  Mexican phone that reads Spanish, where Spanish alone writes "14"). This was Astra's waiting point from
  piece 2a. English reads "12 am" to "11 pm" to the letter, as before.
- "only between [hour] and [hour]" is one sentence with two marks, so a language can put the two lists in
  its own order. A copy of the apps built before today still gets the two English halves.
- A notice after a step on the website is written in the reader's language at once and travels in the
  address, signed as before.

**What stays English on these screens, on purpose:**

- All 62 sentences in every language, until the founder says "translate".
- The letters of the week bars beside a followed host ("T F S S M T W") and their name for a screen
  reader: piece 2c, which owns the week bars on Home.
- A host's side of "Notify me" ("4 people are waiting for a time with you", her hours screen): part 3.
- The emails and phone notifications about an open time: part 5, untouched here.

**Checked:** 213 test files with 3,136 tests on the website, 43 suites with 629 tests in the apps; types and
lint; the full build; the apps' export; on the private database `language-check`, `time-waits-check`,
`app-hosts-check` and `app-people-check`, all "All checks passed". `projects-hidden-check` passes all its
checks about the Following page's ticks (the test server was started with a follow-emails test address for
this); four of its checks fail for reasons outside this piece: the question before a block names "monthly
contribution" while projects are off (plan 172's box, drawn in the page), and the test admin's second
login step is not set up on the private database. Looked at with the marks on, in German: the Following
page and the "Notify me" box on the website, the iPhone simulator and the Android test phone (every moved
sentence between the marks, Monday first, "09 Uhr"); and the Following page in English, word for word as
before.

**The security check's point, taken.** A device's own language tag arrives in a request. It is now cut down
to the page's language and a region before an hour is written its way, and the list of kept date writers
has an end, so a stranger's made-up tags cannot fill the server's memory.

**Astra's read of piece 2f (GPT-6.3 Astra, high).** It found all 62 sentences, 13 refusals and the door's
answers (also for an older copy of the apps) unchanged in English. Four points; one taken:

1. *Taken:* in a language that puts an hour list before its words, that list had no name for a screen
   reader. The sentence's words name it then; English is as it was.
2. *Waits:* an hour follows the device's region, not its own 12- or 24-hour switch. On purpose: the server
   must write the same hour as the device, and it only knows the region.
3. *Waits:* a notice in an address stays in the language it was written in, if the address is opened
   again after the language was changed.
4. *Waits:* the same two-languages-for-a-minute point as in piece 2e, for the apps' Following screen.

**The second read of this pull request (Claude's own).** CodeRabbit is still at its limit, so I read the
server side myself (the steps, the door's routes, the refusals) and compared the moved notices with their
English before. Nothing further to change.

No new point for the lawyer in this piece.

### Piece 2c: Home's lists (24 December 2026)

Kenji opens Home. After the next "translate" he reads in Japanese: "Hello, Kenji", the line of a paused
account, the card of his next call with its countdown ("Your call starts soon", "You can enter in 10:00"),
"Upcoming calls", "My requests" with "Pending" and what a "no" reads as, the green row "Maya is available
now", the row "Maya set aside … just for you", "Hosts I follow" with the week bars' day letters and "See
all", "My calendar" (the heading), "Past calls" and "People I have talked to". 61 sentences in one new area,
`home`; the apps say it too. Home's lists now ask for the reader's language once, so the money line of a
call and the day letters follow it as well.

- "Jordan Lee set aside … just for you" is one sentence in parts, so a language can put the name and the
  time in its own order. A copy of the apps built before today still gets the two English halves.
- "Available now" beside a followed host is one piece for Home and the Following page.
- After piece 2f: the week bars on the Following page and in the door's answer follow the reader's
  language too, and the green row's two old sentences left the "Notify me" file.
- **One English line reads differently, on purpose:** a call that lasted one minute read "1 minutes" in the
  apps; it now reads "1 minute". Astra found it; it was a slip of the old code and stays corrected.

**What stays English on Home, on purpose:**

- All 61 sentences in every language, until the founder says "translate".
- The calendar with its box, its list and the apps' small week strip: piece 2d.
- "Cancel request" and its question: piece 2i. The wait of a call asked for right now: piece 2j.
- A host's half of Home (requests for her, people waiting, "Follow up", her numbers, what she is told
  about a customer), the invitation row, posts and the feed: part 3.
- Member time (the whole box at once, so that it never mixes two languages), "Finish booking", the refund
  row, the diary news: part 4.
- The box that asks before the phone's own notification question ("Notifications … Continue"): part 5.

**Checked:** 214 test files with 3,152 tests on the website, 43 suites with 631 tests in the apps; types and
lint; on the private database `home-check`, `app-home-check`, `propose-times-check` and `look-around-check`,
all "All checks passed"; `member-calls-check` passes but for one journey that needs the test admin, which
the private database does not have. Looked at with the marks on, in German: Home on the website, the iPhone
simulator and the Android test phone, first empty, then with a request sent from the Android phone with
Stripe's test card ("My requests", the row with "25. Dez., 06:00" and "Pending", every moved sentence
between the marks). The full build and the apps' export ran on this code together with piece 2g.

**Astra's read of piece 2c (GPT-6.3 Astra, high).** It compared all 61 sentences, 6,544 moments of the
countdown, 432 forms of a request that got a "no" and 128 forms of the week bars with the English before.
Three points; one taken:

1. *Kept as it is, see above:* "1 minute" for a one-minute call.
2. *Taken:* a copy of the apps built on the first day of the "set aside" row writes name, first half,
   time, second half. Cut from a translated sentence, the halves would read broken there. They stay the
   English halves in every language; a newer app reads the whole sentence in parts.
3. *Waits:* the countdown puts a space between its parts, which Japanese does not want. Before a language
   without spaces opens.

**The second read of this pull request (Claude's own).** CodeRabbit is at its limit, so I read the home
page's change line by line after Astra. Nothing further to change.

No new point for the lawyer in this piece.

### Piece 2g: the request box (24 December 2026)

Kenji picks a time on Maya's page and the request box opens under it. After the next "translate" he reads
in Japanese: "Request a call with Maya", the price line ("$50.00 for 30 minutes"), "A live, private
one-on-one video call. It is not recorded.", "Message to Maya", "My card" and the card's labels, "Full
details", "Request to book", what stands in the box's place when a time cannot be asked for, what the
form says while it sends and when a press fails, "One thing first", and "Your request was sent." 79
sentences in the new area `booking`; the apps say it too.

**The card wording is an area of its own, `card-terms`** (29 sentences, only the server says it; the apps
get them from the door). It holds only what a person AGREES to by pressing the button: what is held and
when, when it is charged, what cancelling costs, "End call now", the day to put a card right, that the
card stays in the account, more time, the 14 days. All of it is the wording recorded as version
"2026-12-i"; no version and no list of versions changed. **A round of translating can leave this one area
out**, and the sentences then stay English beside a translated screen. Whether they may be translated
before the lawyer has read them is the founder's to decide (asked; the lawyer's file, section 116, points
20 and 21).

**What stays English on these screens, on purpose:**

- All 108 sentences in every language, until the founder says "translate".
- What booking refuses with, Stripe's own messages, a saved card's label: piece 2h.
- The request's own page after it is sent: piece 2i. "Call now": piece 2j. Member time: part 4.
  "Choose new time": part 3.
- "Free" as the price of a call that costs nothing, and "Before your first free call", are left as found:
  they clash with the founder's rule "never free for a call", and changing them is his decision. Today no
  host can offer a call at no price, so nobody reads them.

**Checked:** 216 test files with 3,173 tests on the website (one picture test of another part runs out of time when the Mac is busy and passes alone), 43 suites with 632 tests in the apps; types and
lint; the full build; the apps' export; on the private database `app-booking-check` and `language-check`,
"All checks passed". Looked at with the marks on, in German: the box on the website and on the Android
test phone (every sentence between the marks, "Nothing is charged now." in bold inside its sentence), a
request sent from the phone with Stripe's test card, and Home with that request on both phones. On the
website's test browser Stripe's card form did not load, so the card step was looked at on the phone only.

**Astra's read of piece 2g (GPT-6.3 Astra, high).** It compared 12,576 forms of the door's answer and of
the website's box, 96 forms of the card paragraph and all 356 lengths with the English before: no
difference; the consent version and what is charged are unchanged. Three points; two taken:

1. *Taken:* the app decided whether an unfinished request may be tried again by comparing the price line
   as shown. A change of language changes that line's words, and the app would have begun a second
   request. It now compares only what the terms are (her price, her rule, the wording's version, the
   time, the length, the two parts of a call paid partly with member time), never how a line reads. The
   security check asked for this form.
2. *Taken:* "You can cancel for free any time before the call starts." stood once more inside a sentence
   of `booking`, where a round would have translated it. It is said once now, in `card-terms`, and joined on.
3. *Waits for pieces 2j and part 4:* the apps' "Call now" form and the member's booking screen share a few
   buttons with this box ("Try again", "Full details"), which follow the language already.

**The second read of this pull request (Claude's own).** CodeRabbit is at its limit; I read the two files
of words, the function that joins the card sentences and the app's box after Astra. Nothing further.

Two points for the lawyer: `docs/for-the-lawyer.md`, section 116, points 20 and 21.

### Pieces 2h, 2i, 2d, 2j and 2k: built side by side, joined into one change (24 December 2026)

Five helpers built these pieces at the same time, each in a copy of the code. They touch the same files
(the request box, booking's rules, Home, the call's row), so they are joined and merged as ONE pull request.
381 sentences in ten new areas; nothing is translated, and English reads as before.

**2h. What booking refuses with, and "My cards".** Kenji asks Maya for a time that was just taken. After
the next "translate" he reads the refusal in Japanese ("That time has just been taken. …"), and so every
other refusal of a request for a call: 48 sentences in the area `booking-refusals`, which only the server
says. "My cards" (the page under his account and the apps' screen) is the area `cards`, 17 sentences.
Stripe's own card form on the website is told the page's language (in the request box, on the request's
page and on the call's page), so its field and the bank's check speak it too; for English it is told
nothing, as before.

**2i. The request's page.** The page of one request (and the apps' screen of it): its title, "Pending",
why it ended, "Cancel request" with its question, the card step. Area `request` (60 sentences, the apps
say it too) and `request-refusals` (14, server only). A reason is stored in English and looked up in a
fixed list; a reason the list does not know is shown as stored.

**2d. "My calendar" on Home.** Its arrows, "Today", "Calendar" and "List", the blocks and what a screen
reader hears for each, the key, the box a block opens, "Nothing booked this week". Area `home-calendar`
(50 sentences, the apps say it too). The week starts on the reader's own first day (Monday for German,
Saturday for Arabic), on the website and in the apps.

**2j. "Call now", the customer's side.** The "Available now" part of a host's page, the price by the
minute, "Full details", the wait while it rings ("They have 1:53 to answer."), and the apps' form. Area
`call-now` (28 sentences, server only: the apps get them from the door). **The card wording a person agrees
to by pressing "Call now" is an area of its own, `now-card-terms`** (25 sentences), for the same reason as
`card-terms` in piece 2g: a round of translating can leave it out. No recorded version changed.

**2k. The call's page before the call, the lists of calls, "We talked".** The page of a call still to
come (the step to confirm the card and its points, the countdown, "Go to the call", "Cancel this call"
with what it costs), "Past calls", the apps' Calls place and call screen: area `call` (120 sentences, the
apps say it too). What confirming a card and cancelling refuse with: `call-refusals` (14, server only).
"We talked 7 times · Since March": `we-talked` (5); the month and day are written the reader's way only
once the sentence itself is translated.

**Where the pieces met (settled in the join; a sentence stands once):**

- The eight refusals of a call asked for right now were moved by 2h and by 2j: they stand in
  `booking-refusals`.
- The sentence a screen reader hears for the small week beside a request was moved by 2i and by 2d: it
  stands in `home-calendar`, and the request's page hands the picture the reader's words.
- The words of a call's row ("Open now", "Finished", "Details: Emma", "See the details") were moved by 2d
  and by 2k: they stand in `home-calendar`; 2k's server-said copy is gone.
- "Could not check your card. Please try again." stood in two areas of refusals: it stands in
  `booking-refusals`.
- The wait of a call asked for right now had an old, unused copy of its component: removed. The apps' wait
  and the card's name in the "Call now" box are said in the asker's language.

**What stays English on these screens, on purpose:**

- All of it in every language, until the founder says "translate".
- What only a host reads: her list of requests and her answer to one, the host's side of "Call now", her
  notes and lines about a customer, the warning before she cancels a member's call, "You earned … so far",
  moving a call, "We talked" on her own pages. Part 3. (A few host readings of a SHARED screen moved with
  the screen, because it is one screen: "I host" in the calendar, and on the call's page "Waiting for Ben
  to confirm their card." They will be translated with the customer's sentences.)
- Member time and memberships, the refund status in "Past calls", report and block: part 4. The room
  itself, more time, "End call now", the results: pieces 2l to 2o.
- Reasons kept in the database, and a stored reason no list knows.
- Stripe's form in the apps follows the PHONE's language, not the app's: the installed kit takes none.
- Left as found, for the founder to decide (they clash with his rules "never free for a call" and "before
  a call say held, never pay"): "Free call" for a call with no payment, "for free" in two refusals and in
  "You can cancel the request for free until it is accepted.", and "You pay for the minutes you talk.",
  "You pay for the time the host is in the call…", "Only the customer can pay for this call." The apps'
  heading reads "Coming calls" where Home says "Upcoming calls", and the button "Cancel this call".

**English that changed, on purpose (three small ones):** a call of one minute reads "1 minute" on the
website's calendar too (it read "1 minutes"; the apps were put right in piece 2c); a count of a thousand
or more gets its comma ("1,000 times"), as every counted sentence does since part 1.

**Checked:** 224 test files with 3,266 tests on the website (the one picture test of another part that
runs out of time on a busy Mac passes alone), 43 suites with 635 tests in the apps; types and lint. On the
private database: `language-check`, `app-booking-check`, `app-calls-check`, `app-results-check`,
`pay-after-check`, `saved-cards-check`, `id-before-call-check`, and after bringing three scripts up to
date with the calendar's new form and the door's new field, `app-now-check`, `app-home-check` and
`home-check`. Looked at with the marks on, in German: on the website "My cards", Home with its calendar, the
request's page, the "Call now" box with "Full details" and "Card terms" open, a real test request for a
call now (Stripe's test card) and its wait on Home; on the iPhone simulator and the Android test phone
Home with that wait and the calendar, the request's screen, "My cards", a host's page with "Call now",
and a refusal ("You have a request or a call of your own now…"). Every sentence stood between the marks.

**Seen while looking, not changed:** in German the request's time reads "6:00 – 06:30" on the website
(the browser writes the two halves differently; English is "6:00 AM – 6:30 AM"), and an abbreviated
month before a full stop reads "27. Dez.." in the screen reader's sentence. Both are for the translating
round. `app-requests-check` fails one check that fails on main too (it expects a page the website no
longer shows a host).

**Astra's reads (GPT-6.3 Astra, high; three reads, one for 2h and 2j, one for 2i and 2d, one for 2k).**
They compared more than 100,000 forms of the pages' and the door's answers with the English before, and
what older apps are sent: no difference beyond the points below; nothing about what is charged, held,
refunded or recorded changed, and no consent version. Taken:

1. `we-talked` wrote its count in a form the translating tool refuses, so "translate" would have stopped
   for every language. Put right; the tool runs (804 sentences wait in each language).
2. The apps' "Call now" with a fixed length said "1 hour" where it said "60 minutes". Minutes again.
3. Three sentences of the website's card step ("Saving your card…" and two that say the card was not
   saved or not confirmed) were still fixed in English. Moved.
4. The price of a call paid for afterwards, on the request's page, was said in English to everyone. The
   customer reads it in their language now; the host in English until part 3.
5. A saved card's name in the "Call now" box was English. It follows the language.
6. Stripe's form on the call's page was not told the language. It is.
7. An old leftover: a request that ended the old way could still say "The host accepted another request"
   in the "Call now" box (the founder's rule since plan 135: never tell a customer someone else was
   chosen). It says today's words. This fault was older than plan 171.
8. Three fixed English fallbacks in the apps' call screens, and a money line that would not be recognised
   in a translation that writes its blank with spaces. Both put right.

Not taken, and why:

- *Two promises about money stand outside `now-card-terms`* ("…the request ends by itself and nothing is
  charged.", "You can cancel the request for free until it is accepted."). The `-terms` areas hold exactly
  the wording a recorded version stands for, nothing more; other sentences about money are listed for the
  lawyer instead (section 116, point 23).
- *A stored reason is not always read back as its translated refusal* (the apps' request screen shows some
  in English inside a translated sentence). It needs each stored reason matched to its sentence with its
  numbers; left for the translating round, when it first shows.
- *Other sentences that stand in two areas* ("My card", "Check again", "← Home", "This call was
  cancelled." and a few more). Each is translated where it stands; two translators could choose two words.
  Worth one pass before "translate"; nothing breaks.

**The second read of this pull request (Claude's own).** CodeRabbit is at its limit. I read the five
words files, every place the pieces met, and the three joins line by line; the faults I found are the
ones settled under "Where the pieces met".

For the lawyer: `docs/for-the-lawyer.md`, section 116, points 22 and 23.

### Pieces 2l, 2m, 2n, 2o and 2p: the call itself and what follows it, joined into one change (24 December 2026)

The last five pieces of this part, built by five helpers at the same time and merged as ONE pull request,
because they meet in the same files (the call's screen, the page after a call, the apps' answers). 392
sentences in thirteen new areas; nothing is translated, and English reads as before.

**2l. The waiting room and the call room.** Kenji opens his call with Maya. After the next "translate"
he reads in Japanese: "Check your camera and microphone, then join.", "Join call", "Maya has not joined
yet.", the clock ("Time left 29:56"), the buttons' names for a screen reader, the red button's two choices
("Step out. You can come back." and "End call now, for both."), and "This call is now open on another
device." Area `room` (101 sentences, the apps say it too) and `room-refusals` (8, server only: why
entering is refused). Maya, the host, reads the same room in her own language: it is one screen.

**2m. More time.** The bar near the end of a call: "Add time:", "+5 min $6.67", "Ask", where a request
stands, the host's "Accept" and "Decline", "10 minutes added." Areas `more-time` (24) and
`more-time-refusals` (26), server only: the apps are sent the sentences. **What more time costs is an area
of its own, `more-time-terms`** (10 sentences), so a round of translating can leave it out. Which refusals
the apps must not show (the three that name a membership) is now decided by which refusal it is, not by
searching the English words.

**2n. "End call now", and the page after a call.** The screen after the press ("The call has ended",
"See the call's page"), the stars ("How was your call with Maya?"), "My next call with Maya is on …",
"Next call with Maya" with her calendar and "Skip", the follow box, who ended a call and what that means
for the money, "Details". Areas `ended` (33, the apps say it too), `after-call` (49) and `ended-refusals`
(7, why a rating or a too-early press is refused). **The question that says what the press costs is an area
of its own, `end-now-terms`** (6 sentences).

**2o. The receipt.** Under "Details": "Payment", "Charged $50.00 of the $50.00 booked.", "To be charged:
$13.33, on …", "Why this amount", "Time together", "Refunded", "Total", and the one line about the money
("Refunded", "Payment pending", "You owe $13.33"). Area `receipt` (63, server only). Why nothing was
charged is kept in the database in English; ten known reasons are looked up and said in the reader's
language, any other is shown as stored.

**2p. The thank-you box (website only).** "Send Maya a thank-you", the three amounts, the line of a tip
on the page after a call, for the customer and for the host. Areas `tip` (49) and `tip-refusals` (6).
**What a person agrees to before the card step is an area of its own, `tip-terms`** (10 sentences; the
recorded version "2026-12-11" is unchanged). Tests hold that no area the apps carry, and no answer to the
apps, says anything of a tip: the phone stores do not allow it.

**Where the pieces met (settled in the join; a sentence stands once):**

- 2n and 2o both gave the page after a call and the apps' answer the reader's language: it is asked for
  once, and each piece's words have their own name there.
- "Send a thank-you" was moved by 2n and by 2p: it stands in `tip`; 2n's area for it is gone. "Time
  together" was moved by 2n and by 2o: it stands in `receipt`.
- Each piece had left the other's lines in English "until that piece": the apps' red button with its
  question and two answers, the lines under "Details" for the two people (where the record stands, "A
  person at Creator Blvd looks at records like this one by hand.", the booked line and "No fixed length" in
  the apps' answer, "This was a free call. Nothing is charged."), and the receipt's "Why this amount" for a
  call the customer ended. All switched over. On a payment of added time that last one was two pieces of
  text glued together; it is one sentence with a blank now ("{why}, for these extra minutes").
- In the apps, "cannot reach the server" on the call screen's "more time" and on the two screens after a
  call, and the stand-in names "The customer" / "The host" in the bar, were fixed English: they follow
  the language.

**What stays English on these screens, on purpose:**

- All of it in every language, until the founder says "translate".
- "Report" and "Block" with every sentence about them, "Ask for a refund" and the refund box, a receipt
  of member time and every membership sentence, the connection check before a call ("Test my
  connection", "About 12 seconds. …"), and the tip's own pages (`/tips/new`, the card step, the page of
  one tip): part 4.
- What only a host reads of her money inside a receipt (the fee rows, "My share", "Payout", "You earned
  …"), her notes, her invitation after a call: part 3. So a host who reads German will, until part 3,
  see these rows in English under translated rows.
- The founder's own view of a call (the record table, who was connected when, the reasons).
- The video kit's own words in the website's chat: "Messages", "Enter a message...", "Send", and its
  small notices ("Reconnecting", "Start Audio"). The kit has no language setting; putting them into a
  language means writing our own chat panel. Not built; see the main plan's list.
- The iPhone's and Android's own questions ("Allow the camera?"): part 7.
- Left as found, for the founder to decide: "This was a free call. Nothing is charged." (it clashes with
  "never free for a call"), and under the clock of a call paid for afterwards "You pay $20.00 per 15
  minutes…" and "You can pay after the call."

**English that changed, on purpose:** only counts of exactly one that nobody can reach ("1 minute added."
where the least that can be added is 5).

**Seen while looking, not changed:** the question that says what "End call now" costs ("…Your whole booked
time is still charged…") is still made and sent to the apps, but since the call screen was made simpler
(plans 113 to 116) no screen draws it: the red button offers "Step out. You can come back." and "End call
now, for both.", and the second ends the call. It is in the lawyer's file (point 25). The more-time bar's
whole list of sentences is handed to the website's room for either role, so a host's page carries the
customer's sentences without showing them; `app-calls-check` now looks for the held line itself.

**Checked:** 230 test files with 3,358 tests on the website, 43 suites with 636 tests in the apps; types
and lint; the translating tool still runs (1,197 sentences wait in each language). On the private database:
`app-room-check`, `app-during-check`, `app-results-check`, `ratings-check`, `membership-more-time-check`,
`pay-after-check`, `language-check` and `app-calls-check` pass. Not run: `end-now-check` (it needs the
test accounts file, which is never linked here), `extend-check` (it needs the seed) and `tip-check` (it
needs the projects switch on). Looked at with the marks on, in German: on the website the waiting room, the
call room itself (hidden Chrome with a made-up camera: the clock, the chat, the red button's choices), the
page after a call with its stars, "Details" and receipt, and the thank-you box; on the iPhone simulator
and the Android test phone the call's page, the waiting room, the call room, "This call is now open on
another device.", the red button's choices, a real "End call now", the screen after it and the results
with "Details" open. Every moved sentence stood between the marks.

**Astra's reads (GPT-6.3 Astra, high; two reads, one for the room, more time and "End call now", one for
everything after a call).** They compared about a million forms of the screens' and the door's answers
with the English before, and what older apps are sent: no difference in today's English beyond the one
named below; nothing about what is charged, held, refunded or recorded changed, no consent or wording
version, and nothing of a tip reaches the apps. Taken:

1. "My next call with Maya is on [the day]" in the apps: a language that puts the day first or in the
   middle would have shown an older app half a sentence, or hidden the line. The old field now always
   holds a whole beginning (in English where the language cannot end on the day), and a new field carries
   the whole sentence with the translator's own spaces.
2. Two reasons the payment code can store for "nothing was charged" were not in the receipt's list ("The
   hold ended at Stripe before a charge was made." and "The hold was released."). Added; what is stored is
   unchanged.
3. "This call has ended." stood in two areas of refusals, which makes the lookup unsure once the two are
   translated differently. It stands in `room-refusals`.
4. A customer with a bank dispute who asks for more time was refused in English although the three
   sentences were moved in piece 2h. The refusal now knows which sentence it is, on the website and in the
   apps.
5. The founder's own view of someone else's call had its way back ("My calls") in his chosen language.
   English, as the rest of his view.

Not taken, and why:

- *"Up to 1,200 more minutes are taken from your membership time…" has a comma now.* Wanted: every
  counted sentence writes a thousand that way since part 1.
- *A host's line about a tip she received ("My share: $9.41.", "$9.41 was sent to you.") is in the area
  `tip`, so it is translated with the customer's.* It is one line, said whole in one language, and it moved
  with the function that says the customer's. Her money rows inside a call's receipt follow in part 3.
- *The Android notice during a call ("In a call on Creator Blvd", "Touch to go back to the call.") follows
  the room's language.* It is shown on the person's own phone while they are in that room; it is the
  room's, not one of the notifications part 5 moves.
- *A person who changes their language on another device in the middle of a call* keeps the buttons'
  earlier names until the call ends. Rare; the clock and the picture's choices follow at once.
- *The browser tab's name on the founder's view, and sentences that repeat inside two longer sentences*
  ("That is known for certain a few minutes after its booked end."): each is translated where it stands.
  "Refunded" stands twice in `receipt` on purpose: once as a state, once as the label of an amount, which
  many languages say differently.

**The second read of this pull request (Claude's own).** CodeRabbit is at its limit. I read every place
the five pieces met, the four joins line by line, and the changes after Astra's reads; the faults I found
are the ones settled under "Where the pieces met".

For the lawyer: `docs/for-the-lawyer.md`, section 116, points 24 to 27.
