# Plan 170: the app in your language

**Status:** a plan only, written on 23 December 2026 by Fable, from the code on `main` after pull request 603.
Nothing is built. Each part gets its own short plan on the day it is built, read against the code of that day.

## What the founder asked for

> "our app, does it change language automatically based on where the user is at? (Or maybe the language setting
> in their phone?) also the user can change the language of the app right (maybe in his profile)? for both
> mobile apps and website"

Fable looked: no. Every word on every screen is English, written directly into the code. The app looks at
nobody's language, and there is no language setting. Then, about which languages:

> "we can do all these that you have mentioned. but if we don't know the user's language, then English is the
> default yes?"

> "by "all" I also mean the ones you said fine to skip. including Swedish, Danish, Norwegian, Finnish, Greek,
> Czech, Hungarian, Romanian and the Portuguese for portugal and brazil"

> "do the plan flow"

## The founder's decisions (23 December 2026)

- **24 languages besides English:** German, French, Spanish, Italian, Portuguese as written in Brazil,
  Portuguese as written in Portugal, Simplified Chinese, Traditional Chinese, Japanese, Korean, Dutch, Polish,
  Turkish, Indonesian, Arabic, Hindi, Swedish, Danish, Norwegian, Finnish, Greek, Czech, Hungarian and Romanian.
- **The app picks the language by itself.**
- **A person can change it**, on their own account page.
- **English when the language is not known**, or is one the app does not have.
- **The website and both phone apps.**

## For the founder: what changes

Lena lives in Berlin and her phone is set to German. Kenji lives in Osaka and his browser is set to Japanese.
Maya is a host in Los Angeles; everything of hers is English.

- **Lena opens the app for the first time.** The welcome screen, the sign-up form and every screen after it are
  in German. Nobody asked her anything. The app read the language of her phone, which every phone tells an app.
- **Kenji opens creatorblvd.com.** The same, in Japanese: a browser tells every website its language.
- **Lena flies to Tokyo.** Her app stays German. The app follows her phone's language, not the place she is in.
- **Kenji wants English.** On his account page there is one new row, **"Language"**, with the 25 languages,
  each written in its own language ("Deutsch", "日本語", "English"). He picks one and the page turns at once.
  From then on his own choice wins, on the website and in the app, whatever his phone or browser says.
- **Anna's phone is set to Bulgarian**, a language the app does not have. She sees English.
- **Kenji asks Maya for a call.** Maya's email "A new request for a call" is in English, because it is written
  in the language of the person who receives it. When Maya accepts, Kenji's email and the notification on his
  phone are in Japanese.
- **What Maya wrote stays as she wrote it.** Her name, her "about" text, her posts and her messages are hers.
  Kenji reads them in English. Her page already says which languages she speaks on a call (plan 34).
- **Money looks the same in every language:** "$50.00". Every price is in US dollars, and that should never
  look like something else.
- **Dates and clock times follow the language.** Lena reads "14:30" and "Di., 6. Jan.", Maya reads "2:30 PM"
  and "Tue, Jan 6". The time zone rules do not change.
- **Arabic is written from right to left**, so in Arabic every screen is mirrored: what is on the left for
  Maya is on the right there.
- **Later changes come in all 25 languages.** When the founder asks for a new screen or other words after this
  plan, the change is written in every language in the same step. The founder does nothing extra (he asked on
  23 December 2026: "in the future when I make changes to my app, the changes would automatically be
  translated to all these languages?").

## What only the founder can decide

1. **Who checks the translations.** Fable writes all 24. Nobody who speaks, say, Finnish or Hindi will have
   read them. Fable's recommendation: start this way, mark nothing as "checked", and correct what people
   report. The other way costs money: a paid native reader per language for the screens about money and rules.
2. **When each language opens.** Fable's recommendation: one switch per language on the founder's page. A
   language stays closed (people see English) until all its screens are done and the founder has seen its
   pictures. The founder opens them one by one or all on one day.
3. **The legal pages stay English until the lawyer has answered** (the Terms, the Payment Terms, the Community
   Rules, the Host Agreement, the Privacy Policy). A person in another language sees one short line over them:
   "This document is in English." See "For the lawyer".
4. **People will write to Connect in their own language**: a report, a reason for a refund, an email to
   support. The founder reads them through a translator. The app does not translate them.

## My choices, not the founder's (each can be changed in one place)

- **The phone's or browser's language, never the place.** A German on holiday keeps German; a place says
  nothing sure about a person's language (Switzerland has four).
- **The order:** the person's own choice; else the language of the phone or browser; else English.
- **The language is kept on the person's account**: the one they chose, or else the one their phone or browser
  last told us. Emails and phone notifications need it, because they are written when the person is not
  looking at the app. An account from before this plan gets English emails until its next visit.
- **Which language a phone's setting leads to:** Spanish for every kind of Spanish (Mexico, Argentina, Spain).
  Portuguese from Brazil, or with no country named, is the Brazilian one; from Portugal, Angola or Mozambique
  the one of Portugal. Chinese written in traditional characters (Taiwan, Hong Kong, Macau) is Traditional
  Chinese; every other Chinese is Simplified. Both kinds of Norwegian get the one Norwegian we have.
- **Where a person changes it:** the "Language" row on the account page, on the website and in the apps. A
  small link with the language's name also stands at the foot of the pages a signed-out person sees, for
  someone on a borrowed computer. On an iPhone and on Android the phone's own settings list the app's
  languages too; a choice there counts as the phone's language.
- **Web addresses stay as they are**: `creatorblvd.com/h/maya`, never `/de/h/maya`. No link in an email, a
  share or the app changes. The price of this is under "What is not built".
- **Not translated:** what people write themselves (names, "about" texts, posts, messages, notes, reasons,
  reviews); the founder's own pages (Reports and safety, Emails, the switches); what the founder writes to a
  person by hand.
- **Names of countries and languages** (the 39 host countries, the 51 languages a host can speak) come from
  the phone or browser itself, which knows them in every language. Nothing to translate by hand.
- **Stripe's card form and Google's button** are told the person's language, so they do not stay English
  inside a German page. Stripe's own forms for a host's payout account are Stripe's, in the languages Stripe has.
- **English does not change by one letter.** Every English sentence moves, as it is, from the code into a file.
  The 225 test files and 125 check scripts that compare English words keep passing.
- **A sentence is translated whole.** Where the code glues an English sentence from pieces today ("the" before
  "United Kingdom", "minute" or "minutes", "Sam's", a list ending in "or"), it becomes one whole sentence with
  blanks, because other languages order the words differently and Polish, Czech and Arabic have more than two
  forms for a number.
- **The founder's wording rules go into every language**, kept in one short file per language that every later
  change is checked against: "held", never "paid", before a call; never "declined" to a customer; never "free"
  for a call; "one-on-one"; "Reserve"; "inner circle"; "Unlink"; "Notify me"; "fee for hosting" and "payment
  processing fee". And no sentence gets longer than the English one where a button or a row is tight.
- **From this plan on, a change of words is a change in 25 languages**, in the same pull request. A check
  fails when one language lacks a sentence, has a blank the English one does not have, or the other way round.
  This makes every later change of words a little bigger. It is the cost of the feature.
- **Arabic is the last part**, and Arabic stays closed until that part is done: a mirrored screen is its own
  piece of work.

## How big this is

Counted on 23 December 2026:

- About **6,500 lines hold English text**: about 1,500 on the website's pages, about 800 in the phone apps'
  own screens, and about 4,500 on the server, in about 390 files. The server writes most sentences once and
  hands them to the website, to the phone apps, to emails and to notifications. So this is not only work on
  screens.
- Times 24 languages: about **150,000 translated lines**.
- **122 places** write a date or a clock time, 48 of them fixed to American English. **71 places** make a
  plural by hand.
- For Arabic: about **290 places** on the website and about **130** in the apps say "left" or "right".

It is the largest single change since the phone apps (plan 45). No new paid service, no monthly cost.

## The parts

Each part is one or more pull requests with the usual flow (its own short plan, the build, Astra's check,
CodeRabbit, green checks). Each part covers the website and the phone apps together. While a language's
switch is closed, nobody sees a half-translated app.

**Part 1: the groundwork, proven on sign-up, sign-in and the account page.**

- The list of 25 languages in one place. The new field on a person's account: their language, and whether
  they chose it themselves. A database change (one table, two columns).
- The website reads the browser's language on the first visit and remembers it; the apps read the phone's
  language and tell the server on every request, so the sentences the server writes for an app come back in
  that language. A copy of the app from before this part tells nothing and gets English, as today.
- The "Language" row on the account page (website and apps), the small link on signed-out pages, and the
  switch per language on the founder's page.
- One helper that writes a date, a clock time and a number in a person's language, in place of the 48 fixed
  American ones as the parts reach them.
- The files that hold the sentences, one folder per language, split by area so a page loads only its own; the
  check that all 25 agree; the file of wording rules per language.
- Sign-up, sign-in, "forgot password", the welcome step and the account page in all 24 languages, with their
  emails (the confirmation link, the password link). This proves the whole road once: a page, a screen in the
  app, a sentence the server writes, an email.
- Tried on the first day, because the rest stands on it: that the apps can count plurals (the phones' own
  engine lacks that piece; a small add-on brings it), and that the three folders of the website the apps read
  (`src/lib/home`, `src/lib/app-door`, `src/lib/connection`) still bundle.

**Part 2: a customer's way.** Home, search, a host's page, booking and the request page, cards, "Call now",
the call room, the screens after a call (stars, tip, invitation), bookings, following, "Notify me".

**Part 3: a host's way.** "Become a host", her Home, her hours and calendar, requests and "Propose another
time", earnings and payouts, people and notes, "Insights", posts, her photo, the ID check's own pages, changing
her country.

**Part 4: everything else a person sees.** Memberships (both sides), messages, tips, a host's project (website
only, as today), refunds, bank disputes, reports and blocks, a paused account, money owed, deleting an account,
the connection check.

**Part 5: emails, phone notifications and calendar files**, each in the language of the person who receives
it. No new email (plan 140). The always-on helper writes them too, so it learns the receiver's language.

**Part 6: Arabic from right to left**, on the website and in the apps.

**Part 7: the walk, then opening.** Pictures of the main screens in every language, at phone and computer
width: words cut off, buttons that grew too wide (German and Finnish words are long), signs a phone cannot
draw. The texts the App Store and Google Play show, and the questions a phone asks ("Allow the camera?"), in
each language. Then the founder opens the languages.

## How it is built (my choice; checked again on the day part 1 is built)

- **One family of tools for all three places:** `next-intl` on the website (version 4 works with this
  project's Next.js 16, and with web addresses that do not change: its own guide, read on 23 December 2026),
  and its plain core, `use-intl`, for the sentences the server writes (emails, notifications, the answers for
  the apps) and inside the phone apps. One way of writing a sentence with blanks and plurals everywhere (the
  "ICU" format, the common standard).
- **The server's sentences get the language handed in.** Today a file such as
  `src/lib/booking/request-words.ts` holds English sentences as fixed text. After this plan it asks for a
  language and answers in it. It must be handed in, not guessed from who is looking: when Maya accepts, the
  sentence for Kenji is Japanese although Maya pressed the button.
- **The apps** carry their own screens' sentences in all 25 languages inside the app (small), and get the
  server's sentences already in the right language.
- **The page's own mark** (`<html lang="en">` in `src/app/layout.tsx`) follows the language, and the direction
  for Arabic.
- Checked in each part by the unit tests and check scripts of its area in English (unchanged), the check that
  the 25 files agree, one check script that walks the part's screens in two other languages (one of them a
  language with long words), a bundle of the app, and pictures.

## What is not built, and why (kept up to date)

- **Everything**, so far: this is a plan.
- **Translated legal pages.** They wait for the lawyer: which countries demand them, and which version counts
  when two differ.
- **A page per language for Google** (`/de/h/maya`). Google reads the website without naming a language, so it
  sees English, as today. A host's page is mostly her own words anyway. It would change every web address in
  the app; it can be a plan of its own if hosts abroad are not found.
- **Link previews** (the small card when a link is pasted into a chat, plan 71) stay English, for the same
  reason: the chat app that fetches the card names no language.
- **Translating what people write** (a "Translate" button under a message or an "about" text). It needs a paid
  translation service and sends people's words to it. A plan of its own if the founder wants it.
- **The word filter for messages** (plan 60) knows English only; the open-source list it stands on has no
  other language. A crude message in German goes through. Report and block work in every language. See "For
  the lawyer".
- **Search by language** ("hosts who speak Japanese" first for Kenji). Not asked for.
- **Prices in other money.** Every price stays in US dollars (the founder, plan 27).
- **The founder's own pages** stay English.

## For the lawyer

Written into `docs/for-the-lawyer.md`, section 115, in this same change: whether English-only legal pages
bind a person who used the app in another language; which countries demand their own language; whether
offering a language counts as aiming the service at that country; translations nobody checked; the word
filter and reports in languages the founder cannot read; support in English only; the saved language as a
piece of personal data.
