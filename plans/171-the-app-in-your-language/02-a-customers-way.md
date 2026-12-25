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
**2k.** The call's page before the call, and the lists of calls.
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

### Piece 2a: what the others stand on (25 December 2026)

No screen is finished by this piece, and nothing is translated. It built the tools the fifteen pieces after
it use.

**A refusal that knows its sentence.** `Refusal` (`src/lib/home/refusal.ts`) carries the English sentence
and the values of its blanks; its text is that sentence in English, as before, for logs and checks. The six
kinds of refusal on a customer's way (booking, more time, following, "Notify me", stars, money) are now such
refusals. `refusalSaid` and `textSaid` (`src/words/said.ts`) say one in the reader's language when its
sentence stands in a words object; the apps' door has `refuseWith` for it. The roughly 200 places that throw
one still hand over a finished text: each later piece moves the ones of its own screens.

**Marks for sentences that wait.** A test server started with `WORDS_MARKED=1` (and a test build of the
apps with `EXPO_PUBLIC_WORDS_MARKED=1`) shows a sentence that has no translation as "‹Home›" to a reader
of another language. Never on the live site: the switch is ignored there. This is how each later piece is
looked at: plain English outside the marks means "not moved yet".

**A sentence in parts.** `sentenceParts` (`src/lib/home/sentence-parts.ts`) cuts one whole sentence with
marks ("<b>…</b>", "<start></start>") into the parts the website's and the apps' `Sentence` already draw,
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

**Checked:** 205 test files with 3,068 tests on the website, 43 suites with 623 tests in the apps; types and
lint on both; the full build; the apps' export for both phones; `scripts/language-check.ts` and
`scripts/ratings-check.ts` on the private database, both "All checks passed". Looked at with the marks on:
the website in German (sign-up way, account page, a host's page), and the iPhone simulator and the Android
test phone (Account, the time-zone list, a host's page) in German on an English phone, then in English.

No new point for the lawyer in this piece.
