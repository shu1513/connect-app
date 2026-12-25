# Plan 171: the app in your language

**Status:** being built, part by part. The plan was written on 23 December 2026 by Fable, from the code on
`main` after pull request 603; Astra read it the same day ("ready with changes"), see "Astra's read of this
plan". **Part 1 is built** (24 December 2026, pull requests 619, 625, 627, 632, 637 and the first round of
translating): sign-up, sign-in, the password pages, the welcome step, the account page, their emails and the
same screens in both phone apps exist in all 24 languages, Arabic from the right. Every language is closed;
the founder opens each with its tick. **Part 2 is built** (24 December 2026, pull requests 643 to 655):
every screen of a customer's way can be said in a language, from the front page to the receipt, but none of
its about 1,200 new sentences is translated until the founder says "translate". Parts 3 to 7 are not built.
Each part's own plan is in `plans/171-the-app-in-your-language/`.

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
  look like something else. (A host abroad also sees her earnings in her own money beside it, as today.)
- **Dates and clock times follow the language.** Lena reads "14:30" and "Di., 6. Jan.", Maya reads "2:30 PM"
  and "Tue, Jan 6". The time zone rules do not change.
- **Arabic is written from right to left**, so in Arabic every screen is mirrored: what is on the left for
  Maya is on the right there.
- **Later changes are translated in rounds** (the founder, 24 December 2026: "rather than every time I make a
  change, we need a translation for everything, I would just do periodic manual translations"). A change of
  words is made in English only, as today. A sentence that is new, or was changed since the last round, shows
  in English in every language until the next round: Lena may see a few English lines for a while, but never
  an old rule in German. When the founder says "translate", the waiting sentences are written in all 24
  languages in one change.

## What only the founder can decide

1. **Who checks the translations.** Fable writes all 24. Nobody who speaks, say, Finnish or Hindi will have
   read them. Fable's recommendation: start this way, mark nothing as "checked", and correct what people
   report. The other way costs money: a paid native reader per language for the screens about money and rules.
2. **When each language opens.** Fable's recommendation: one list on the founder's page, with a tick for each
   language. A language without its tick stays closed (people see English, everywhere: screens, emails,
   notifications) until all its screens are done and the founder has seen its pictures. The founder ticks
   them one by one or all on one day. The founder's own account can pick a closed language, to look at it.
3. **The legal pages stay English until the lawyer has answered** (the Terms, the Payment Terms, the Community
   Rules, the Host Agreement, the Privacy Policy, the copyright policy, and the notices before the ID check
   and the face check). A person in another language sees one short line over them: "This document is in
   English." See "For the lawyer".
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
  someone on a borrowed computer. On an iPhone and on Android the phone's own settings can list the app's
  languages too; a choice there counts as the phone's language. That list is fixed inside each copy of the
  app, so it comes with the app version of part 7, when the languages open.
- **Web addresses stay as they are**: `creatorblvd.com/h/maya`, never `/de/h/maya`. No link in an email, a
  share or the app changes. The price of this is under "What is not built".
- **Not translated:** what people write themselves (names, "about" texts, posts, messages, notes, reasons,
  reviews); the founder's own pages (Reports and safety, Emails, the switches); what the founder writes to a
  person by hand.
- **Names of countries and languages** (the 39 host countries, the 51 languages a host can speak) come from
  the phone or browser itself, which knows them in every language. Only the few it names badly are written
  by hand (it has no name for British Sign Language, and calls Mandarin plain "Chinese").
- **Screens that other companies draw** are told the person's language where they can be: Stripe's card form
  (Stripe has every one of our languages except Hindi; in Hindi the card form is English), the ready-made
  buttons of the call room (LiveKit), the face check (Amazon), and the sign-in kit's own error sentences.
  Stripe's forms for a host's payout account are Stripe's own, in the languages Stripe has.
- **English does not change by one letter.** Every English sentence moves, as it is, from the code into a file.
  The check scripts and tests that compare English words keep passing. A few tests read the code files
  themselves (`src/lib/account/account-words.test.ts`, `src/lib/booking/calendar-words.test.ts`); those are
  brought up to date with the part that moves their words.
- **A sentence is translated whole.** Where the code glues an English sentence from pieces today ("the" before
  "United Kingdom", "minute" or "minutes", "Sam's", a list ending in "or"), it becomes one whole sentence with
  blanks, because other languages order the words differently and Polish, Czech and Arabic have more than two
  forms for a number.
- **The founder's wording rules go into every language**, kept in one short file per language that every later
  change is checked against: "held", never "paid", before a call; never "declined" to a customer; never "free"
  for a call; "one-on-one"; "Reserve"; "inner circle"; "Unlink"; "Notify me"; "fee for hosting" and "payment
  processing fee". Whether a longer translation still fits its button or row is looked at in the walk (part 7).
- **A translation remembers the English sentence it was made from.** That is how the app knows a sentence
  changed: the remembered English no longer matches, so English is shown until the next round. One command
  lists what is waiting in each language. A check fails when a translation has a blank the English sentence
  does not have, or lacks one. A good moment for a round is before each update of the live site (my
  suggestion; the founder decides when).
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

- **Three languages first:** English, German (long words) and a small trial in Arabic (one mirrored screen on
  the website and in the app, to learn early what mirroring asks for; an app may have to restart to mirror).
  When the road stands with these, the other languages are written for this part's screens.
- The list of 25 languages in one place. The new field on a person's account: their language, and whether
  they chose it themselves. A database change: two columns on the account, and the list of open languages as
  one new value among the founder's switches (`site_switches`).
- The website reads the browser's language on the first visit and remembers it; the apps read the phone's
  language and tell the server on every request, so the sentences the server writes for an app come back in
  that language. The language travels as a mark of its own, beside the mark the apps already send
  (`x-connect-app`, which keeps its form), and through the sign-in road too (`mobile/src/lib/auth.ts`). A
  copy of the app from before this part tells nothing: it gets English, as today, and never changes the
  language a person chose.
- The "Language" row on the account page (website and apps), the small link on signed-out pages, and the
  list of open languages on the founder's page.
- A person changes their language: what the app kept to show at once (the last feed, kept for seven days,
  plan 119) is thrown away, so no old English screen flashes up.
- One helper that writes a date, a clock time and a number in a person's language, in place of the 48 fixed
  American ones as the parts reach them.
- The files that hold the sentences, one folder per language, split by area so a page loads only its own; the
  check that all 25 agree; the file of wording rules per language.
- Sign-up, sign-in, "forgot password", the welcome step and the account page in all 24 languages, with their
  emails (the confirmation link, the password link). This proves the whole road once: a page, a screen in the
  app, a sentence the server writes, an email.
- Tried on the first day, because the rest stands on it: that the apps can count plurals (the phones' own
  engine lacks that piece; a small add-on brings it; tried with real plurals on both phones, Arabic's six
  forms among them), and that the three folders of the website the apps read (`src/lib/home`,
  `src/lib/app-door`, `src/lib/connection`) still bundle with only the apps' own libraries installed, as the
  checks on GitHub install them.

**Part 2: a customer's way.** Home, search, a host's page, booking and the request page, cards, "Call now",
the call room, the screens after a call (stars, tip, invitation), bookings, following, "Notify me".

**Part 3: a host's way.** "Become a host", her Home, her hours and calendar, requests and "Propose another
time", earnings and payouts, people and notes, "Insights", posts, her photo, the ID check's own pages, changing
her country.

**Part 4: everything else a person sees.** Memberships (both sides), messages, tips, a host's project (website
only, as today), refunds, bank disputes, reports and blocks, a paused account, money owed, deleting an account,
the connection check.

**Part 5: emails, phone notifications and calendar files**, each in the language of the person who receives
it. No new email (plan 140). The always-on helper writes them too, so it learns the receiver's language
(where it already looks up a person's time zone for an email, it looks up the language beside it). One check
must change before any email is translated: see the next section.

**Part 6: Arabic from right to left**, on the website and in the apps.

**Part 7: the walk, then opening.** Pictures of the main screens in every language, at phone and computer
width: words cut off, buttons that grew too wide (German and Finnish words are long), signs a phone cannot
draw, an English name or a price inside an Arabic line. The texts the App Store and Google Play show, the
questions a phone asks ("Allow the camera?") and the app's languages in the phone's own settings, in a new
app version. Then the founder opens the languages.

## English sentences the code itself reads, and text that is already stored

Astra found these, and Fable checked them in the code. They are the places where translating a sentence
could break a rule, not only a look.

- **A reminder that checks its own English words.** Before a membership reminder is sent, the helper reads
  the email's subject and body again and drops the email when a sentence it expects is not in it
  (`membershipReminderProblem` in `src/lib/notifications/membership-reminders.ts`). A German reminder would
  never contain the English sentence, so it would be dropped without a sound. In part 5 this check looks at
  the facts themselves (the price, the day, the offer), not at the words.
- **Stored English that the code compares.** Why a request or a call ended is saved as an English sentence,
  and rules compare it later (`PASSED_OVER`, `TIME_TAKEN`, `HOST_AWAY` in `src/lib/booking/rules.ts`); one
  rule reads a report's number out of a saved English sentence (`src/lib/safety/stand-in-words.ts`). These
  saved values stay exactly as they are, old rows and new ones. They are translated only at the moment they
  are shown. The same holds for why a membership ended, the app's own reason on a refund, the note on a
  hidden post, and the words that stand in for a deleted account.
- **English that is used to work something out.** The short day names "Mon" to "Sun" and the clock's numbers
  are read by rules (`src/lib/home/wait-hours.ts`, `src/lib/home/calendar.ts`). Those stay English inside;
  only what is drawn follows the language.
- **Text written once and kept.** An email in the outbox and the app's own notices to a person ("Connect
  wrote") are written in the receiver's language at that moment and stay so; the ones from before stay
  English. A phone notification is kept as an event, not as words, so it is written at the moment of sending.
  A call already put on someone's Google or Outlook calendar keeps the words it was written with.
- **What people and the founder wrote** (reports, notes, evidence for a bank dispute, the ledger) is never
  touched.

## How it is built (my choice; checked again on the day part 1 is built)

- **No outside tool after all; a small piece of our own** (changed on 24 December 2026, when part 1 was
  planned against the code; the first version of this plan named `next-intl`). The code already keeps its
  English sentences in "words" files, one object per area, which the website, the apps, the emails and the
  tests all read. Those objects stay where they are, with the founder's decisions written beside the
  sentences, and stay the one place English is written. A translation is a file beside them with the same
  names. `next-intl` wants every sentence fetched by a name through its own machinery, which would mean
  rewriting every place a sentence is used, and it does not know "show English when the sentence changed".
  The piece of our own is small: fill the blanks, choose the plural, fall back to English. Why and
  how: `plans/171-the-app-in-your-language/01-the-groundwork.md`.
- **The server's sentences get the language handed in.** Today a file such as
  `src/lib/booking/request-words.ts` holds English sentences as fixed text. After this plan it asks for a
  language and answers in it. It must be handed in, not guessed from who is looking: when Maya accepts, the
  sentence for Kenji is Japanese although Maya pressed the button.
- **The apps** carry their own screens' sentences in all 25 languages inside the app (small), and get the
  server's sentences already in the right language.
- How the files of sentences are split, so that a page loads only its own, is decided in part 1's own plan.
- **The page's own mark** (`<html lang="en">` in `src/app/layout.tsx`) follows the language, and the direction
  for Arabic.
- Checked in each part by the unit tests and check scripts of its area in English (unchanged), the check that
  the 25 files agree, one check script that walks the part's screens in two other languages (one of them a
  language with long words), a bundle of the app, and pictures.

## Astra's read of this plan (GPT-6.3 Astra, high, 23 December 2026)

"Ready with changes": the tools and the order of the parts are sound; the plan had missed that stored English
steers real rules. Confirmed by Astra against the tools' own pages: `next-intl` 4 with Next.js 16 and
unchanged web addresses; `use-intl` on a plain server and in the apps; the phones' engine needs the add-on for
plurals.

Taken into the text above: the reminder that checks its own English words, and stored English that rules
compare (the new section; Fable read each place in the code); what is written once and kept; an older copy
of the app never changes a person's own choice, and the language travels beside the apps' existing mark; the
kept feed is thrown away when the language changes; the few tests that read code files; the bundle tried with
only the apps' own libraries; screens other companies draw, and Stripe's card form without Hindi; English day
names that rules read; the names the phone or browser has no good word for; the phone's own language list
needs a new app version; three languages first in part 1, with a small Arabic trial; one list of open
languages in place of 24 switches, and a way for the founder to look at a closed one; the rule "never longer
than the English" dropped for a look in the walk; the legal list was short by the copyright policy and the
two notices.

Not taken: a first email written for another person already in part 1 (part 5 is where the receiver's
language is built, and part 1's own emails prove the road); dropping the small language link on signed-out
pages and the file of wording rules (both are small, and the wording rules are the founder's own).

## What is not built, and why (kept up to date)

- **Parts 3 to 7**, and the translating of part 2. After the account page every screen still READS English
  (a customer's screens are ready for a language since part 2 and wait for "translate"; a host's screens,
  memberships, messages and the rest are not ready yet). What each built part left English on purpose is
  written in that part's own plan.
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
- **The chat panel of a call on the website** says "Messages", "Enter a message..." and "Send" in English in
  every language. They are the video kit's own words, and the kit takes no language. Saying them in a
  language means writing our own chat panel in place of the kit's; a small piece of its own, not built
  (found in part 2, piece 2l). The apps' chat is our own and follows the language.

## For the lawyer

Written into `docs/for-the-lawyer.md`, section 116, in this same change: whether English-only legal pages
bind a person who used the app in another language; which countries demand their own language; whether
offering a language counts as aiming the service at that country; translations nobody checked; the word
filter and reports in languages the founder cannot read; support in English only; the saved language as a
piece of personal data.
