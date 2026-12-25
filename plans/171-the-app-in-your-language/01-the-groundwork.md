# Plan 171, part 1: the groundwork, proven on sign-up, sign-in and the account page

Written on 24 December 2026 by Fable, from the code on `main` after pull request 614. The founder: "you build
carefully with the build flow part by part until finish."

## What the founder will see after this part

Nothing changes for anybody until the founder ticks a language on his page: every language is closed, and a
closed language shows English. The founder's own account can pick a closed language on its account page to
look at it. With German picked, sign-up, sign-in, "Forgot password", the welcome step and the account page are
German, on the website and in the apps, and so are the three emails that belong to them.

## Translation rounds (the founder, 24 December 2026)

> "I think rather than every time I make a change, we need a translation for everything, I would just do
> periodic manual translations? is that better?"

Yes. So:

- English is written in the code, as today, and only there. A change of words touches English only.
- Each translation is kept together with the English sentence it was made from. When the English sentence in
  the code is no longer that sentence, the translation is not used: the person sees the English one.
- `npm run words:waiting` lists, for each language, the sentences with no translation or with one made from an
  older English sentence. A round is: run it, write the translations, run the check, one pull request.
- A round is started by the founder's word ("translate"). Nothing starts one by itself.

## The shape (my choices)

**English stays in the "words" objects.** `ACCOUNT_WORDS` in `src/lib/account/account-words.ts` is already a
list of names and English sentences. It stays, with its comments. Two changes to such a file:

- An entry that builds a sentence from pieces (`emailChange: (supportEmail) => \`To change ... ${supportEmail}.\``)
  becomes one whole sentence with a named blank: `"To change your email address, write to {supportEmail}."`.
- A plural is written inside the sentence: `"{count, plural, one {# minute} other {# minutes}}"`. Each language
  has the forms it needs (Polish and Czech four, Arabic six, Japanese one).

**`say(sentence, values, language)`** fills the blanks and picks the plural form (the phone's or browser's own
plural rules, `Intl.PluralRules`). It lives in `src/lib/home/say.ts`, one of the three folders the apps read,
and imports nothing. An apostrophe is an apostrophe (the common "ICU" tools treat it as a special sign, and
English is full of "host's"). TypeScript checks the blanks: `say(W.emailChange, {})` does not compile, because
the English sentence names `{supportEmail}`.

**`wordsIn(language, area, ENGLISH)`** gives back an object of the same shape as the English one, each
sentence in the language where there is a translation made from exactly this English sentence, in English
otherwise. English itself is handed back untouched. Remembered per language and area.

**A translation file** is `src/words/<language>/<area>.json`: for each name, the English sentence it was made
from and the translation. The server reads a file from the disk the first time a language is asked for that
area (plain file reading, which works alike in the website, the always-on helper and the tests), keeps the
finished object and lets the file's text go: the website runs in 256 MB, the helper in 160 MB. The browser
never loads these files: the server hands a page's sentences, already in the person's language, to the parts
of the page that run in the browser. The apps bundle the few areas they draw themselves; their bundler is
told about this one folder more (decided in 1c).

**An English sentence that stands in** for a missing translation keeps English plural forms: it is marked
"plural:en" on the way out. Without that a French reader would get "0 minute" (in French 0 takes the form of
one) and a Japanese reader "1 minutes".

**A sentence with a link or strong words in it** carries marks: "…accept the <terms>Terms of Service</terms>".
The page draws each marked stretch; the translator moves the marks to where they belong.

**The languages** are one list in `src/lib/home/languages.ts`: code, its own name ("Deutsch"), the direction
(right to left for Arabic), and the rule that turns what a phone or browser says into one of the 25
(`es-MX` is Spanish; `pt` and `pt-BR` are Brazil's Portuguese, `pt-PT`, `pt-AO`, `pt-MZ` Portugal's; `zh-TW`,
`zh-HK`, `zh-MO` and `zh-Hant` are Traditional Chinese, other Chinese is Simplified; `no`, `nb`, `nn` are
Norwegian; anything else is English).

**Whose language.** On the account: `language` (the last one known) and `language_chosen` (they picked it
themselves). In `site_switches`: `open_languages`, the codes the founder ticked.

- Website: the person's own choice; else what the browser says (`Accept-Language`); else English. A signed-out
  person who used the small link has their choice in a cookie; it counts on that browser until the account
  they sign in to has a choice of its own, and an account without one takes it over at sign-in. A language
  that is not open counts as English, except for a founder's account that chose it. The founder's page also
  has a link "see it signed out", which puts a closed language into the founder's own cookie: the sign-up and
  sign-in pages send a signed-in person away, so they cannot be looked at any other way. (Someone who writes
  such a cookie by hand sees an unfinished translation in their own browser, and nothing else.)
- **Nothing is written while a page is drawn** (the reading of who is signed in never writes, on purpose:
  `src/lib/session.ts`; and a browser fetches pages ahead of a click). The account learns its language at the
  moments the sign-in kit writes anyway: when the account is made (by the form, by Google or by Facebook),
  at each sign-in, and each time a sign-in is extended (about once a day; on a phone when the app opens). A
  language the person chose themselves is never written over this way. A sign-in that is not finished (a
  password, with the code of the second step still to come) teaches the account nothing.
- Apps: every request carries the phone's languages in a mark of its own, `x-connect-language`; the mark the
  apps send today (`x-connect-app`) keeps its form. The gate (`appRequest`) works the language out once, by
  the same rule, and hands it to the address. A copy of the app from before this part sends no mark: English,
  and nothing on the account is touched.
- Written for somebody else (an email, a notification): that person's `language` from the account, English
  when it is empty or not open.

## The pieces

**1a. The groundwork. Nothing to see.** `languages.ts` and `say.ts` with their tests; `wordsIn` and the reading
of translation files; the two columns and the switch (one migration); the language of a request on the
website and at the apps' gate; the account learning its language in the sign-in kit's own writes; the two
columns emptied when an account is wiped (`src/lib/profiles/wiping.ts`); `<html lang dir>` in
`src/app/layout.tsx`; the list of areas (which English object belongs to which file name); `npm run
words:waiting`; and the check of all translation files as a unit test. That check judges a translation
against the English sentence it was MADE FROM, not against today's: the same blanks, plural forms the
language has, "other" always there. A translation whose English has since changed, or whose sentence is gone
from the code, is not a failure. It is waiting, and is tidied in the next round. No sentence is moved yet.

**1b. The website's screens, in English, German and a little Arabic.** `/signup`, `/login`,
`/forgot-password`, `/reset-password`, `/check-email`, `/welcome`, `/account` and the forms in
`src/components/auth-forms.tsx`: every sentence that is written inside a page moves into a words object; the
pages ask for the person's language. The "Language" row on the account page, the small link at the foot of
the signed-out pages, the list of ticks on the founder's page. The sign-in kit's own error sentences are
turned into ours by their codes. The three emails: "confirm your address" in the language of the sign-up
that caused it; "reset your password" and "you already have an account" in the language of the account they
go to, never of whoever asked (a stranger can ask for both). The "Language" row and the small link are not
shown while no language is open. One helper that writes a date and a clock time in a person's language: the
sign-up and sign-in pages show the time someone chose on a host's page (`src/components/booking-way.tsx`),
and the account page shows payment dates. The account page's two side roads are moved with it: the calendar
names read once when the server starts (`src/lib/calendar/services.ts`), and the short notices that travel
in a web address as finished English (`src/app/account/actions.ts`, `src/lib/notice.ts`). The sentence at
sign-up that names its own button ("By pressing Create account you accept…", `src/lib/welcome.ts`) gets the
button's words put in, so the two can never disagree in a language. German for all of it; Arabic for the
sign-in page only, to see a mirrored page (left and right in that page's styles become "start" and "end").
The legal documents stay English, with the line "This document is in English." A file of the founder's
wording rules for German.

**1c. The apps.** The mark on every request (`mobile/src/lib/api.ts`, and the sign-in road in
`mobile/src/lib/auth.ts`); the language in effect comes back in the opening answer, so the app's own screens
and the server's sentences agree; the app's own sentences for the front screens, the welcome step and the
account screen in words objects; the "Language" row; the kept feed thrown away on a change. Tried on the
iPhone simulator and the Android test phone: plurals (with the add-on if the phones' engine lacks them),
German, and the sign-in screen in Arabic (whether the app must restart to mirror). The bundle with only the
apps' own libraries.

**1d. The first round.** The other 22 languages for what 1b and 1c moved, written with `words:waiting`, and
Arabic for all of it. Pictures of the German, Japanese and Arabic screens for the founder.

## What is not in this part

- The phone's own settings list of the app's languages, and the stores' texts: part 7 (a new app version).
- Arabic beyond the sign-in page: part 6.
- Nothing about a host's page, booking or calls: parts 2 and 3.

## How it is checked

Unit tests for the rule of languages, `say`, `wordsIn` and the gate's language; the existing tests and
`scripts/accounts-check.ts`, `scripts/journey-check.ts` in English, unchanged except where a test read a code
file; a new `scripts/language-check.ts` on a private `_check` database: a browser that says German sees
English while German is closed and German once it is open; the person's choice wins over the browser; an old
app (no mark) gets English and changes nothing; a new app with a German phone gets German sentences from the
door; the three emails; a changed English sentence shows English. A look at the pages in a browser, and the
apps on both phones.

## Piece 1a as built (24 December 2026)

- `src/lib/home/languages.ts`, `say.ts`, `translated.ts`, `translation-rules.ts`: the list and the rule of
  languages, the filling of blanks and plurals, an English object in another language, and what makes a
  translation sound. All four in the folder the phone apps read too.
- `src/lib/words.ts` reads `src/words/<language>/<area>.json`; `src/words/areas.ts` is the list of areas (empty
  until 1b moves the first sentences); `src/words/files.test.ts` checks every translation file.
- Two commands for a round: `npm run words:waiting` (what waits, by language and area; with a language and
  `--json`, the sentences themselves) and `npm run words:put -- <language> <file>` (writes a round's
  translations; it puts today's English beside each one itself, refuses one that is not sound, and takes out
  what is no longer in the code).
- The account: `language`, `language_chosen`; the founder's list: `site_switches.open_languages` (migration
  0154). `src/lib/language-kept.ts` learns the language in the sign-in kit's own writes, quietly: it gives up
  after two seconds when the row is held, like the "last active" date beside it. `src/lib/language.ts` is the
  language of the page being made.
- The apps' gate hands every address `language`, from the mark `x-connect-language`.
- `<html lang dir>`: the page frame now asks for the language of each request. Five small pages that were
  built once and served as they were (`/calendar/done`, `/host/now`, `/host/payouts-done`, `/identity/done`,
  `/photo/done`) are made per request from now on, like nearly every other page; they would have to be anyway, once
  their sentences are translated.
- **Known and left:** an account keeps the FIRST language of the phone or browser that is one of ours, open
  or not. Maria's browser says "French, then German"; only German is open. She sees the website in German,
  and her emails come in English until French opens. Keeping the first open one instead would make every
  account lag by up to a day whenever the founder opens a language, and people who do not come back would
  never be written to in it.
- Checked: `scripts/language-check.ts` on the private database `influencer_app_lang_check` (it
  signs people up and in through the sign-in kit itself, with real requests), the unit tests, and a full build.

## Piece 1b, first half, as built (24 December 2026)

1b is built in two pull requests, because it is large. This first half is everything a person sees before
they are in; the second half is the welcome step and the account page.

- **Five areas of sentences**, 101 in all: `sign-in` (`src/lib/home/sign-in-words.ts`: sign up, sign in, forgot
  and new password, "check your email", the note about Google inside another app, what a failed Google or
  Facebook sign-in says), `on-the-way` (`WAY_WORDS`, now sentences with a blank where they were small
  functions), `lengths` ("45 minutes", "1 hour 30 minutes", with plurals), `frame` (the foot of every page)
  and `sign-in-emails` (the three emails, each one whole text). The pages `/signup`, `/login`,
  `/forgot-password`, `/reset-password`, `/check-email` and the forms in `src/components/auth-forms.tsx` write
  no sentence of their own any more; a test reads their files for one.
- **A page's parts that run in the browser** get their sentences from the page, already in the reader's
  language (`words` on each form). They learn the page's language from the frame around all pages
  (`src/components/page-language.tsx`), for plurals and dates.
- **Dates** (`dateLocaleOf`, `LocalTime`): an English page writes a date the device's own way, exactly as
  before. So does a page in the device's own language (an Austrian phone writes the Austrian way). Only a
  page in a language the device does not speak names that language, so that a month is not written in another
  language than the sentence around it. All 222 places that show a time follow, because they use one part.
- **A sentence with a link in it** is drawn by `src/components/marked.tsx`. The sentence above the sign-up
  button is one sentence now, for one, two or three documents, and its English reads to the letter as before.
  The button's name in it is filled from the button's own words in the same language. The documents' names
  stay English, as the documents are.
- **The login tool's own English sentences are never shown**: each of its codes has our sentence. (Before,
  "this password was in a data leak" was the tool's text; ours says the same.)
- **Choosing a language**: `/language`, each language by its own name, as a button; English and the open
  languages (every language for a founder's account). The choice is written to the account when signed in,
  and always to the browser (cookie `connect-language`, one year), so the sign-in page keeps it after signing
  out. Nothing can be chosen, and nothing is written, while no language is open. The small link "Language" stands at the foot of every page with a frame, only while a language is open
  or the page is itself in another language; it carries the page it stands on, with what follows the "?".
- **The founder's ticks**: "Languages" on `/admin/reports`, one box for each of the 24, with a link to choose
  his own. Saving is written to the list of admin actions.
- **The three emails**: "confirm your address" in the language of the sign-up's page (the choice on that
  browser, else what the browser or phone says; open languages only); "reset your password" and "you already
  have an account" in the account's own language (`languageOfAccount`). An email is never held back by this:
  if the language cannot be worked out, English.
- **German** for all 101 sentences, **Arabic** for the sign-in page and the foot (25 sentences). The
  password box's "Show" and its room follow the writing direction. `docs/translating/german.md` holds the
  German wording rules: "du", "Anruf", "Host", the app's name never joined to another word.

Not in this half, on purpose:

- **The welcome step and the account page**, with the "Language" row and the notices that travel in a web
  address: the second half. The password form on the account page says its shared sentences in English until
  then. Two blanks are still filled with English words from the account page (the switch "Also sign in with
  Facebook" named in one sentence and one email).
- **The top bar** ("Home", "Find a host", "Sign in"): it moves with the pages it leads to (part 4). The pages
  of this half show only the site's name on top.
- **The visitor's front page has no "Language" link yet**: it draws its own foot, and is moved in part 4.
- **The documents' names** in the sign-up sentence stay English: the documents are English (the lawyer file,
  point 116).
- **The phone apps** still say all of this in English: piece 1c. Their two screens that read `WAY_WORDS`
  were adjusted to the new form and say the same English.
- **A new line in the Privacy Policy about the cookie**: asked of the lawyer (point 116, question 10). The
  cookie cannot be written before a language is open.

Checked: 3,008 unit tests; `scripts/language-check.ts` on the private database (38 checks, eight new ones for
the three emails); `scripts/facebook-sign-in-check.ts` and `scripts/google-in-app-check.ts` in English,
unchanged; and by hand in a browser: the six pages in German, the sign-in page in Arabic (mirrored), a wrong
password answered in German, a signed-in person's choice kept on the account.

## Piece 1b, second half, as built (24 December 2026)

The welcome step and the account page, in the reader's language; German for all of it. Every language is
still closed, so everyone reads English, word for word as before.

- **Four more areas of sentences**, 131 in all (233 with the first half): `welcome`, `account`,
  `account-web`, `facebook`; and "Sign out" in `frame`.
  - `account` is `ACCOUNT_WORDS` (`src/lib/account/account-words.ts`), which the phone apps' account screen
    is answered from too. Its three entries that took a value are sentences with a blank now
    (`{supportEmail}`, `{app}`).
  - `account-web` (`src/lib/account/account-web-words.ts`) is what only the website's account page says:
    memberships, projects, tips, the emails about followed hosts, saved cards. A file of its own, because
    the apps must show nothing of those (the stores' rules), and a test holds the apps' door to that.
  - `facebook` is `FACEBOOK_WORDS`, with the four sentences for a switch that did not join Facebook.
- **The welcome step** (`/welcome`): its three forms ("One last step", "We have updated our terms", "We
  have updated the Host Agreement") from `src/lib/home/welcome-words.ts`. The sentence beside the button is
  one sentence in the reader's language, with the button's own words put in and each document's name a link
  by its place, for one to four documents, plain or "the updated …". It is drawn by the same part as the
  sign-up page's sentence (`src/components/agreement-sentence.tsx`). The phone apps are still answered in
  English by `welcomeWords`, built from the same words.
- **The account page** (`/account`): every sentence the page itself writes, the password form, the
  Facebook switch, "Sign out". The lines of the three lists are whole sentences now ("{amount} every
  month.", "Held on your card; taken on <when></when>. You can cancel until then."), with the day written
  by the reader's own device where the sentence puts it.
- **The "Language" row** on the account page, under "Your details": the language's own name and "Change",
  which leads to the page "Language" and back to the row. Shown only while there is a language to choose
  (one is open, or the page is not in English).
  The three Facebook notices that travel as a short name are shown only while they are true of the account.
- **Sentences that reach the page as finished English** (`src/lib/home/said-again.ts`): a notice that
  travelled in the web address ("Unblocked. You can have calls with each other again."), and the calendar
  buttons' names, which one rule hands to the website and the phone apps alike. Where such a text is, to
  the letter, one of the page's own English sentences, the page says that sentence in the reader's
  language; any other text is shown as it came. So the places that make these sentences (the calendar
  services read once at start, the steps shared with the apps) are not changed, and a notice still has
  to be signed by us to be shown at all. What a step answers by a short name in the address ("saved") is
  looked up by that name.
- The sign-in page's sentence and the email that name the switch "Also sign in with Facebook" say it in
  the reader's language now.
- German: the fixed words for money and the account are in `docs/translating/german.md` ("held" is
  "vorgemerkt", never "bezahlt").

Not in this half, on purpose:

- **The photo part** ("Your photo", with the accounts a person connects) is the same part the Hosting page
  shows, to the letter. It moves with the Hosting page, with its notices ("Your photo was removed.").
  Until then it is English inside a German account page.
- **The names of the time zones** ("Pacific Time (Los Angeles)") are one list for every page that shows a
  zone, and move with the host's page. **A person's average** ("★ 4.8 from 21 ratings") likewise.
- **Money** is written "$50.00" in every language: every price is in US dollars.
- **The bar on top** is part 4, as before.
- **The phone apps** are answered in English: piece 1c.
- **The calendar entry itself** ("Call with Maya (Creator Blvd)") and the emails about calls: the parts
  that move calls.

Checked: 3,020 unit tests; `scripts/language-check.ts --app` on the private database (54 checks: 16 new
ones read the welcome step and the account page from the running website, in German and in English, with
the "Language" row, a signed and an unsigned notice, and a language closed again); the older checks that
read these pages (`app-account-check`, `app-delete-check`, `facebook-sign-in-check`, `google-in-app-check`,
`calendar-connect-check`); and by hand in a browser: "We have updated our terms" in German and its button
pressed, the account page in German, a wrong password answered in German, the language changed from the
row and back on the row in English.

## Piece 1c, first half, as built (24 December 2026)

Piece 1c is built in two pull requests, like 1b. This first one is **the server's side: what the phone apps
are answered.** The apps themselves are the second. Nothing changes for anyone yet: an app that is installed
today names no language, and is answered in English word for word as before.

- **A refusal of the door is said in the asker's language** (`src/lib/app-door/gate.ts`): "Please sign in.",
  "Please confirm your email address first…", "Please accept the current terms to carry on.", "Your account
  is paused.", and "this version of the app is too old", which is said before anyone's sign-in is read and so
  goes by the phone's own language. The nine sentences are a new area, `door`
  (`src/lib/app-door/door-words.ts`), with German. An address whose own sentences have not been moved yet
  hands `refuse` no language and says English, as the rest of its answer does.
- **The opening answer names the language in effect** (`AppStart.language`): the app will say its own screens
  in the same one, so a screen never mixes two.
- **The sign-up step and the welcome step** answer in the asker's language, and carry the sentence beside the
  button whole (`whole`), as the website says it, with each document's place marked:
  "…the <first>Terms of Service</first> and the <second>Payment Terms</second>." The app will draw each
  marked place as that document, a link to its exact version. Until now the apps showed the sentence's
  beginning, a colon, and the documents as a list under it; that form cannot be said in German, where the
  verb comes last. Copies of the app from before still read the old field, which is unchanged.
  One helper says the sentence for the website and the apps (`agreementSaid`), and one reads it for drawing
  (`agreementPieces`, both in `src/lib/home/welcome-words.ts`): a marked place is that place's own document
  whatever stands inside the mark, and a sentence that does not mark every document exactly once is not drawn
  at all.
- **The Account screen's answer and its steps** (`src/lib/app-door/account.ts`,
  `src/app/api/app/account/[step]`, the calendar steps) in the asker's language. The calendar's line and
  buttons are said again from finished English, as on the website's page.
- **The "Language" row** in that answer (`AppAccount.language`): its name, the language in effect under its
  own name, and "Change". Only while there is a language to choose, as on the website.
- **A new address, `/api/app/account/language`**: the languages to choose from (English and what is open; a
  founder's account also the closed ones) and choosing one. A choice is kept on the account, as the website
  keeps it. The phone keeps nothing.

Not in this half, on purpose:

- **Everything else the apps are answered** (the home screen, calls, booking, hosting, messages…) stays
  English: each moves with its part of the plan, as on the website.
- **The photo part, a person's average and the names of the time zones** inside the Account screen's answer:
  with the parts that share them, as on the website.
- **A signed-out choice of language in the app.** Signed out, the app goes by the phone's language. A person
  chooses on the Account screen. (The phone's own settings list of the app's languages is part 7.)

Found on the way, and not part of this plan: `scripts/app-sweep-check.ts` fails on `main` since the legal
review of 23 December 2026. The ID-check notice that the apps show now lists "start a project" among the
things a host needs her ID for, and nothing about a project may be said in the apps. Told to the founder.

Checked: 3,037 unit tests and the apps' 598; lint, types, a build; `scripts/language-check.ts --app` on the
private database (87 checks: 32 new, which ask the running website as a phone does, in German, in English,
and as a copy of the app that names no language); `app-account-check`, `app-delete-check`,
`calendar-connect-check`, `agreements-check`; `app-sweep-check` (its one failure is the one above).

## Piece 1c, second half, as built (24 December 2026)

**The phone apps themselves.** Every language is closed, so the apps are answered "English" and say English.
Four English lines read a little differently in a new copy of the app, because the apps now say the
website's own sentence where they had one of their own for the same thing: the sentence beside the sign-up
button is one sentence with the documents as links inside it (before: its beginning, a colon and a list);
"Our Privacy Policy explains what we do with your information." has the link inside it (before: a second line,
"Read the Privacy Policy"); a name of the wrong length is answered "Your name must be 2 to 50 characters
long." (before: "Please enter your name (2 to 50 characters)."); and a leaked password with the website's
sentence, which adds ", so it is not safe". Everything else is word for word as before.

- **The app tells the server the phone's languages** with every request (`x-connect-language`, the phone's own
  list in its order, `mobile/src/lib/language-rules.ts`), also when the login kit asks. The server decides, as
  for a browser: the person's own choice, else the first of the phone's languages that is open, else English.
- **The app says its own screens in the language the server answered in** (`AppStart.language`), so a screen
  never mixes two. That language is kept on the phone (`connect_language`), so the very first screen after
  the app is opened again is already in it. A language the app has no words for reads English.
- **The translations travel inside the app** (`mobile/src/lib/bundled-words.ts`, `words.ts`): the same files
  the website reads (`src/words/<language>/<area>.json`), for the six areas the apps say themselves (`app`,
  `door`, `frame`, `on-the-way`, `sign-in`, `welcome`). The apps' bundler now reads a fourth folder of the
  website, `src/words` (`mobile/metro.config.js`). A test holds the bundled list to the folder, both ways: a
  new language's file that is not bundled fails it.
- **A new area, `app`** (`src/lib/home/app-words.ts`, 49 sentences, with German): what only the apps say:
  "Opening {app}…", "Cannot reach {app}…", the store sentences, the check-email screen, the paused notice,
  the Account screen's own buttons.
- **In German now:** the opening and "please update" screens, the first screen, sign in, sign up, check your
  email, the code screen, forgot password, the welcome step, the Account screen, the change-password screen,
  and every refusal of the door. Sign-in and sign-up problems are said from the website's own sentences
  (`mobile/src/lib/auth-rules.ts`), so the two cannot drift.
- **The sentence beside the sign-up button is one sentence with the documents as links inside it**
  (`mobile/src/ui/agreement-words.tsx`), as on the website, each link to that document's exact version.
  Before, the apps showed the beginning, a colon and a list. An answer without the whole sentence (an older
  server) is still drawn the old way.
- **The "Language" row on the Account screen and its screen** (`mobile/src/app/language.tsx`): the languages
  to choose from, each under its own name, the one in effect marked. A press saves it on the account, asks the
  opening question again, and every screen is in the new language at once. The kept home feed is thrown away
  when the language changes, so no English lines stay behind.
- **From the right for Arabic:** the whole app is laid out from the right when the language in effect is
  written that way (one `direction` on the root, `mobile/src/app/_layout.tsx`). Seen on both phones.
- **The photo card's name** on the Account screen is the website's heading over the same part, so it is in
  the person's language too ("Dein Foto"); the card's inside moves with the photo part.

**Found on the phones, and mended: the apps cannot count.** Their engine has no `Intl.PluralRules` at all
(seen on the iPhone simulator and the Android test phone). `say` fell back to the form "other" for every
number, so the first counted sentence said by an app would have read "1 minutes". Which form a whole number
takes is now written out for our 25 languages in `say` itself (`wholeNumberForm`), and a test holds it to the
browser's own answers for every language and 1,300 numbers. Seen on both phones afterwards: "1 minute",
Polish "5 minut", German "1.200 Minuten". No sentence the apps say today has a count; the server counts its
own.

Not in this half, on purpose:

- **Every other screen of the apps** (home, search, calls, messages, booking, hosting, the tabs' names, the
  signed-out "find a host" screens, the delete-account screen, the list of time zones) stays English, with
  its own fall-back sentences ("Cannot reach…"). Each moves with its part, as on the website.
- **A signed-out choice of language in the app.** Signed out, the app goes by the phone's language; a person
  chooses on the Account screen.
- **A new translation reaches the phones only with a new version of the app,** because the files travel
  inside it. What the SERVER says (most of every screen, later) changes at once. Fetching the apps' own
  words from the server was weighed and left: the first screen must be readable with no connection.
- **The test screens** of a test build stay English.

The look (24 December 2026, private database, German and Arabic opened there for the look and closed again;
iPhone 17 simulator and the Android test phone, both set to German): the first screen, sign up (the German
confirmation email arrived, the account was saved with "de"), a wrong password ("E-Mail und Passwort passen
nicht zusammen."), sign in, the welcome step with the sentence and its three links, the Account screen, the
"Sprache" screen (to Arabic: the screen turns to the right; to English; back to German, saved on the
account), change password, sign out. Afterwards the test person was removed and the phones set back.

## Piece 1d as built (24 December 2026): the first round of translating

**What the founder can now see.** With a language's tick set on his admin page, everything parts 1a to 1c
moved reads in that language: sign-up, sign-in, the password pages, "check your email", the welcome step,
"We have updated our terms", the account page, the "Language" page, the three emails, and the same screens in
both phone apps. That holds for all 24 languages, Arabic from the right. Every language is still closed, so
nobody else sees any of it.

- **294 sentences in each of the 24 languages** (`src/words/<language>/<area>.json`, 11 areas). `npm run
  words:waiting` answers "nothing waits" for every language. German had them; 22 languages are new; Arabic
  had 25 sentences from the trial and has the other 269 now.
- **A file of wording rules for each language** (`docs/translating/<language>.md`, 23 new beside
  `german.md`): how the reader is addressed, the words chosen for "host", "call", "held", "tip",
  "contribution", "membership", "payouts", the quotation marks, and what its writer was unsure of. The next
  round starts from these files, so a word chosen once stays chosen.
- **Who wrote them.** One helper per language (Claude Fable 5.2, high effort), each from the same brief: say
  it the way Instagram and TikTok say it in that language, never word for word; "held" is never "paid"; no
  sentence may show the reader's gender where the language allows it; the documents' names stay English. Each
  read its own work again and filed it with `words:put`, which refuses a translation whose blanks or plural
  forms do not fit. **No person who speaks the language has read any of it.** That is the founder's open
  question "who checks the translations", and it stands in `docs/for-the-lawyer.md`.
- **Three new English sentences: a tip's own status lines** (`tipHeld`, `tipPaid`, `tipWaitingCard` in
  `src/lib/account/account-web-words.ts`; the tips list of `src/app/account/page.tsx` says them). In English
  they read exactly as a contribution's lines do, and the page looks the same. They are sentences of their
  own because "held" and "paid" take the gender of the thing they are said of in many languages, and a tip
  and a contribution differ there (French "un pourboire", "une contribution"). Four translators found this
  on their own. They were translated in the same round, German too.
- **The apps carry all 24 languages now** (`mobile/src/lib/bundled-words.ts`: six areas each, 144 files).
  The apps' test holds the list to the languages and to the folder, both ways.

**"Held", language by language (my ruling).** The brief said "held" must never read as "paid" and never as
"reserved", because in German "reserviert" is what a booked time is. In Swedish and Danish the banks' own
word for a pending charge is "reserverat" / "reserveret", and a time there is "bokad" / "booket", so nothing
can be mistaken. Each language keeps the word that cannot be read as booking a time and cannot be read as
paid: German "vorgemerkt", French "retenu", Spanish and Brazilian Portuguese "retenida" / "retida",
Portuguese "cativo", Italian "bloccato sulla carta", Dutch "vastgehouden", Swedish "reserverat", Danish
"reserveret", Norwegian "holdt av", Finnish "katevaraus", Polish "zablokowane na karcie", Czech "blokováno
na kartě", Hungarian "zárolva", Romanian "blocat pe card", Greek "δεσμευμένο", Turkish "provizyonda",
Indonesian "ditahan", Hindi "होल्ड", Japanese 保留中, Korean "보류 중", Chinese 预授权 / 預授權, Arabic "معلّق".

**How the reader is addressed** (each from what Instagram and TikTok do in that language, written in its
rules file): informal in German, French, Spanish, Italian, both Portuguese ("você" in Brazil), Dutch, Polish,
Turkish, Indonesian ("kamu"), Swedish, Danish, Norwegian, Finnish, Hungarian, Romanian and both Chinese (你);
polite in Czech ("vy"), Greek ("εσείς"), Hindi ("आप"), Japanese (です/ます) and Korean (해요체); Arabic is
Modern Standard with the masculine singular, as Arabic apps are. Two choices go against one of the two models
and want a native reader first: French "tu" (TikTok's; Instagram says "vous") and Indonesian "kamu" (both
say "Anda").

**Open points the translators named** (each is in its language's rules file; none is a fault, each is a
choice a native reader should confirm):

- "Host" is kept as "host" in Turkish ("ev sahibi" is a landlord, "sunucu" a server) and in Greek, in Latin
  letters. In Czech it is "hostitel", because "host" means a guest there. Chinese says 达人 (simplified) and
  主持人 (traditional).
- Finnish "contribution" is "tuki" (support), never "lahjoitus" (donation). See "For the lawyer".
- Czech "příspěvek" (contribution) is also Instagram's word for a post. It matters when part 3 reaches a
  host's posts.
- Arabic "متابعة" (Continue) shares its root with "follow". It matters when part 2 reaches the Follow button.
- Long lines that may wrap on a narrow phone: Czech "to book" (41 letters), the Polish sign-up heading (55).
- Hungarian "a {app} …" assumes the app's name begins with a consonant; a new name with a vowel needs "az" in
  about ten sentences.

**Known and left, on purpose:**

- `emailWords` (`src/lib/account/account-words.ts`) glues "Email:" + the address + ". " + a second sentence in
  code. Two translators pointed at it. The line is shown nowhere (the website dropped it on 15 December 2026
  and the apps never showed it), so it was not made one sentence; it goes when the object is next touched.
- "Password (at least {n} characters)" has a bare number, which is wrong in Polish for 2 to 4 and in Romanian
  from 20 on. The number is 12 and is set in one place; a counted sentence would be new English for nothing.

**What stays English, and why:**

- **The documents' names** inside the sentence beside the sign-up button ("Terms of Service, Payment Terms and
  Community Rules") and the documents themselves, until the lawyer answers (the founder's open question).
- **The photo part of the account page** ("You have no photo yet…", "Upload a photo") and of the apps'
  Account screen. It moves with the host's pages (part 3), where the same part lives.
- **The names of time zones** ("Pacific Time (Los Angeles)"). They are one list of 24 lines used all over the
  app; they move with the part that reaches the pickers.
- **The top bar and the tabs** ("Menu"; "Home", "Search", "Calls", "Messages", "Account"). They move first in
  part 2.
- **Everything after the account page:** Home, search, a host's page, booking, calls, messages, hosting.
  Parts 2 to 5.
- **From now on, any new or changed English sentence** stays English in every language until the founder says
  "translate" (the founder, 24 December 2026).

**How it was checked (24 December 2026).**

- `npm run words:waiting`: nothing waits in any language. The unit test of all translation files passes
  (blanks, plural forms each language has, marks).
- A scan of every file by a small script: no letter of a wrong script, no straight quotation marks, no three
  dots in a row, no blank glued to a letter.
- All unit tests (200 files, 3,043 tests), the types, the lint; the apps' own tests (43 suites, 620 tests),
  types and lint; the full website build and the apps' bundle for both phones.
- `scripts/language-check.ts` against the test server on the private database `influencer_app_lang_check`:
  all checks passed.
- **The look on the website** (hidden Chrome, the private database, all languages opened there for the look
  and closed again): sign-up, sign-in, forgot password, the welcome step pressed for real, the account page
  and the "Language" page in German, Japanese and Arabic, at a phone's width and at 1,280. The confirmation
  email arrived in each of the three languages. Arabic is mirrored throughout.
- **The look on the phones** (iPhone 17 simulator and the Android test phone, the same private database): the
  first screen, sign in, the welcome step (iPhone) and "We have updated our terms" (Android), the Account
  screen and the "Language" screen, in German, Japanese and Arabic. Arabic lays out from the right on both.
  **Seen and left for part 6:** on the iPhone the five tabs keep their left-to-right order in Arabic, on
  Android they turn. The tabs' names are English on both until part 2.
- The test people were removed, the phones set back to English, and `open_languages` in the private database
  is empty again. The shared database was not touched.

## Astra's read of piece 1d (GPT-6.3 Astra, high, 24 December 2026)

Astra read the commit: the code, and in all 24 languages the whole of `account-web`, `welcome` and
`sign-in`, the other eight areas by sample. Six points, all taken:

1. **"Show" / "Hide" inside a password box could cover the password.** The room kept for the button was a
   fixed width, right for the English word. Hungarian "Megjelenítés" and Indonesian "Sembunyikan" are wider
   (German "Verbergen" was too, since piece 1b). The room is now the button's own measured width, on the
   website (`src/components/auth-forms.tsx`) and in the apps (`mobile/src/ui/pieces.tsx`).
2. **In Arabic the documents' names stood in the wrong order.** Two English names with only an Arabic comma
   between them are read by a screen as one stretch written from the left, so "Payment Terms" came before
   "Terms of Service". Each marked stretch of a sentence now keeps its own direction: `<bdi>` on the website
   (`src/components/marked.tsx`), Unicode's two unseen "isolate" letters around a link's words in the apps
   (`LinkedWords` in `mobile/src/ui/pieces.tsx`). No sentence changed.
3. **The account page named the wrong link.** "…sign out and use "Forgot password" on the sign-in page"
   quoted the browser tab's title, not the link, which reads "Forgot password?". In Korean, Greek and Turkish
   the two differ a lot. The page now quotes the link itself, so English gains the question mark.
4. **Norwegian "kontonummeret ditt"** (what Facebook hands over) reads as a bank account number. Corrected to
   the ID of the Facebook account, and the same slip corrected where I found it on reading the sentence in
   all 24: Czech, Polish, Turkish, Greek, Brazilian Portuguese, Hindi and Danish.
5. **Traditional Chinese** said hosts that are not ticked "send no email"; the English says Connect sends
   nothing about them. Corrected.
6. **A Greek slip of grammar** ("τη πρώτα" for "την πρώτα"). Corrected.

Astra found nothing wrong in what "held", "paid" and "18 or older" say in any language, and no file missing
from the apps. Seen again afterwards: the Arabic sign-up sentence on the website, the iPhone and the Android
phone (the names in order), and a long password under the Hungarian button on all three (it stops before the
button). All tests, the language check and the tip check (`scripts/tip-check.ts`, because the account page's
tip lines changed) pass.

## The second read of pull request 641 (Claude's own, 24 December 2026)

CodeRabbit did not read it: "Too many files", 287 against its limit of 100 (and its answer says the
subscription is cancelled). So I read the whole change myself.

- **The code** (seven files), line by line: the tip's three lines and the three places that say them; the
  measured room for "Show"; the kept direction of a marked stretch; the link quoted on the account page; the
  apps' list of bundled files and its test. Nothing further found.
- **The translations** cannot be read by one reader who knows all 24 languages. What stands in for that:
  Astra's read above (three areas whole in every language); the test of every file (blanks, plural forms,
  marks); a scan for letters of a wrong script, straight quotation marks and glued blanks; and a scan for
  sentences left word for word in English or of an odd length. That last scan showed only words that are the
  same on purpose ("Email" in Italian, "Code" in French, "Hosting" in German) and three short Asian lines
  that are right.

## Astra's read of piece 1c's second half (GPT-6.3 Astra, high, 24 December 2026)

Six points; it found no copy of the app that breaks and no number whose plural form is wrong (it compared
315,000). Which ones to take was the builder's decision.

1. **A name of the wrong length reads differently in English.** True, and meant: the apps now say the website's
   sentence. *Not changed;* the four English lines that differ are now named at the top of the section above,
   which had said "word for word".
2. **"Read the Privacy Policy" is no longer a line of its own.** The same: the link is inside the sentence
   that stood above it, as on the website, which is one line less to read. *Not changed,* and named above.
3. **A choice that was saved while the opening question after it found no connection** left the tick on German
   and the app in English. *Fixed:* the app takes the language from the answer to the choice itself, at once,
   and throws the kept feed away; the opening question still follows.
4. **Signing out with no connection keeps the last person's language** on the signed-out screens until the
   next opening answer. *Not taken:* it is one word ("de"), it is no secret, and the next answer from the
   server puts it right; a rule of its own for a sign-out without a connection is not worth its weight.
5. **The ticked language could not be pressed,** so a language the phone brought could not be made the
   person's own choice without choosing another one first. *Fixed:* pressing the ticked one keeps it too.
6. **A phone's language with an addition was thrown away.** An Android phone names German
   "de-DE-u-ca-gregory" and Arabic often "ar-EG-u-nu-latn"; the app's mark took neither, and such a phone
   would have been answered in its second language. *Fixed:* everything from the first one-letter piece on is
   cut off before the tag is read (`mobile/src/lib/language-rules.ts`), with tests.

After the fixes: the apps' 613 tests, types and lint; and a second look on the iPhone simulator, this time
set to English, with German opened in the private database: the app is in English; pressing the ticked
"English" keeps it as the person's own choice (seen on her account); pressing "Deutsch" turns the screen
German at once. The choice whose opening question finds no connection was not staged on the phone; the order
of the two steps is plain in the code.

## The second read of pull request 637 (Claude's own, 24 December 2026)

CodeRabbit was at its limit again ("Review limit reached"), so by the founder's rule the builder read the whole
change line by line instead (38 files). Two faults, both in comments, both mended: a comment left behind in
`mobile/src/lib/opening-rules.ts` from a sentence that moved to the word list, and `bundled-words.ts` naming a
test file that does not exist (the test is `words.test.ts`). Nothing in the code. Read for and not found: a
screen that still says a moved sentence in English, a request that leaves without the language mark, a rule
that answers English when it was handed a language, a link that lost its press.

## Astra's read of piece 1c's first half (GPT-6.3 Astra, high, 24 December 2026)

Its verdict: the door refuses as before, word for word and for the same reasons; nobody can write another
person's language; a document's name cannot lead to another document; "not ready" for two points. Eight
points, five taken, one in part:

1. Not taken. **An installed copy's answers have new fields in them** (`language` in the opening answer,
   `whole` beside the accepting sentence, the "Language" row while a language is open). Astra held this
   against "byte for byte". The promise is that every sentence an installed copy shows is English, word for
   word as before, and that holds. New fields that an older copy does not read are how every part of the
   phone apps has been added, and Astra tried the installed copies' own readers on the new answers: all
   accept them.
2. **A person could be marked as having chosen English while no language was open** (the app's address took
   "English" at any time). On the day German opens, her German phone would then have stayed English. The
   same hole was closed for the website in 1b. Now the address refuses every choice while nothing is open,
   except from a founder's account, and writes nothing.
3. **"You did not connect Google Calendar. Nothing was changed."** and its Outlook twin stayed English for a
   German phone (what the app is told after the person comes back from the service's page). Said in the
   asker's language now.
4. **A refusal of the Apple Calendar step** stayed English. In the asker's language now.
5. **Choosing a language asked a second time whether the account is the founder's**, after the choice was
   written; had that second question failed, the app would have been told "no" about a choice that was
   kept. The answer is the choice itself now: a person's own choice comes first, and it was one they may
   have.
6. The gate's fall-back to English also holds if reading the phone's languages itself should ever fail.
7. Not taken. **The website would draw an accepting sentence whose translation marks too few documents**
   with too few links. Every translation file is held to one mark for each document by a test, so such a
   file does not get online; the apps read the sentence with the strict reader and fall back to the old
   form.
8. Taken in part. **Checks that said more than they looked at.** The real check now reads the account
   after each refused "18 and terms" step (nothing written), asks about a calendar try in German and as an
   installed copy, tries a missing Apple Calendar step, and tries to choose English while nothing is open.
   Not added: reading every single field of the Account screen's answer for English; the fields that matter
   are named one by one.

Checked after these: all unit tests (3,037), lint, types, `scripts/language-check.ts --app` on the private
database (91 checks, 36 of them the phone's), `app-account-check`, `calendar-connect-check`.

## The second read of pull request 632 (Claude's own, 24 December 2026)

CodeRabbit had used up its reviews again ("Review limit reached… next included review available in 47
minutes"), so by the founder's rule Claude read the whole change itself, line by line, and did not wait: all
31 files, the tests too. Nothing wrong in what the code does. Three small faults in how it reads, mended:
the explanation above the function that records an acceptance (`finishSigningUp`) had been cut away by
mistake and a comment for a list that no longer exists was left behind; the explanation of
`languageOfAsker` stood above the wrong function; and one name was used for two things in the Account
steps' address.

## Astra's read of piece 1b's second half (GPT-6.3 Astra, high, 24 December 2026)

Its verdict: English and the answers to the phone apps are word for word as before; no way for a visitor to
put words of their own on a page; "not ready" for one point about the sentence that accepts documents.
Seven points, five taken, two in part:

1. **A faulty translation could have made a document's name lead to another document** (a translation that
   wrote the second document's name inside the first one's mark passed every check). A marked place is now
   drawn as that place's own document, name and link together, whatever stands inside the mark; with no
   sentence for the number of documents the page fails and draws nothing; and a test reads every
   translation file and holds each of these sentences to one mark for each place, with its own name in it.
2. Taken in part. **An address could make the account page say "You can now sign in with Facebook"** to
   someone whose account has no Facebook (so on `main` already). The three Facebook notices are shown only
   while they are true of the account. "Your details were saved." can still be shown by an address: it
   says nothing about the account that could mislead, and it was so before.
3. **The "Language" row read the founder's list a second way**, which could fail the page where the page's
   language had already fallen back to English. It uses the one reading the page makes anyway.
4. **The real check did not look at the versions.** It now compares each link's document, version and
   address with the ones due today, in German and in English, reads the form's hidden "shown" field, and
   finishes the step with what the page carried.
5. **German: "Kontonummer"** reads as a bank account's number. Now "die ID deines Facebook-Kontos".
6. Not taken. A German sentence names the link „Passwort vergessen“ without the question mark the link
   has. English does the same ("Forgot password" for the link "Forgot password?"), and the sentence fills
   the same blank in every language.
7. A test of a counted sentence could not fail. It has a translation and a count now.

Checked after these: all unit tests (3,023), lint, types, a build, `scripts/language-check.ts --app` on the
private database (55 checks), `facebook-sign-in-check`, `app-account-check`, `app-delete-check`.

## Astra's read of piece 1b's first half (GPT-6.3 Astra, high, 24 December 2026)

Its verdict: no way in for a stranger, English word for word as before, the 126 translated sentences sound;
"not ready" for two points about opening and closing a language. Ten points, nine taken:

1. **A language the founder closes again stayed open** for every browser that had chosen it, for up to a
   year: a person's choice was kept in the same cookie as the founder's look at a closed language, which
   counts whatever is open. Now two cookies. A person's choice (`connect-language`) counts only while its
   language is open. A founder's look at a closed language is in `connect-language-look`, which only a
   founder's account gets written.
2. **The cookie could be written before any language was open** (by opening `/language` by hand and
   pressing "English"), and a signed-in person was then marked as having chosen English, which would have
   kept their phone's language from ever being taken up. While nothing is open, the page sends everyone but
   a founder back, and the press writes nothing.
3. **The "Language" link copied a one-time key** into another address on the new-password page (and on
   "unsubscribe"). The link is not drawn on a page whose address carries such a key.
4. Not taken: see below.
5. **"Confirm your address" could be in English where the sign-up page was German** (a browser that says
   French first and German second, with only German open). The email now follows the page's own rule.
6. **The founder's list was read up to three times for one page.** Once now, whoever asks.
7. **The "Language" link lost the "?…" of its page** when pressed before the page had finished starting
   in the browser. It reads the address while it is drawn.
8. **"Copied"** under the note about Google was English on a German page.
9. A test of the English stand-in for plurals could not fail; it now tries 0, where French differs.
10. The tests of the sign-up sentence did not draw it. The sentence is a part of its own now
    (`src/components/agreement-sentence.tsx`), and a test draws it and reads each link's address and version,
    also for a translation that names the documents in another order.

Not taken: **a stranger can choose the language of a confirmation email that is sent again** (point 4). The
email goes to an address that is not confirmed yet, the link in it is the same, and only the address's
owner gets it. The fix would give a person who chose German on an English laptop their second email in
English, which is the more likely annoyance.

## The second read of pull request 625 (Claude's own, 24 December 2026)

CodeRabbit had used up its reviews for the hour ("Review limit reached"), and the founder's rule for that
case is that Claude reads the change itself, line by line, and does not wait. Read: every line written after
Astra's read (which Astra has not seen), and the pages, forms, emails and the action once more. One fault
found and mended: the "Language" link counted what follows the "?" of its page in a way an iPhone from
before 2023 does not know, and would have left it out there; it reads it as text now.

## Astra's read of piece 1a's code (GPT-6.3 Astra, high, 24 December 2026)

"Not ready": three ways an account's language could be written when it should not be, and translation
checks that let broken translations through. All worked in before the pull request.

- **A password alone could set the language of an account with a second step.** The sign-in kit makes a
  sign-in after the password and takes it away again when it asks for the code; the language was written in
  between. Now such an account learns nothing from that half sign-in (the writing itself looks at the
  account), and learns from the sign-in the code makes.
- **Opening one person's emailed link could set another person's chosen language.** Alice is signed in on a
  shared browser; Bob opens his confirmation link there; the browser carries a language picked with the
  small link. Both accounts took it. Now a choice made while signed out is taken over only by the account
  that is being signed in to, never when an account is made or a sign-in is only extended.
- **A copy of the app from before this plan could change the account's language** (its phone adds a
  browser's header by itself), and got a chosen language back from the gate. Now a request of the app's that
  carries no language mark says nothing, and the gate answers it in English.
- The writing no longer makes a sign-in slower: the sign-in kit starts it and does not wait for it.
- `npm run words:put` takes each translation together with the English sentence it was translated from, and
  refuses one whose sentence has changed since; before, it would have filed "24 Stunden" under "48 hours".
  It also stops when a file it would write over cannot be read.
- One strict reading of a sentence (`piecesOf` in `say.ts`) for filling it and for checking a translation.
  A misspelt "plural", a form written twice, an unknown kind of blank, stray braces, and a blank that is
  shown in English for every number but in the translation only for some are all refused now.
- The check in the code editor reads the blanks inside a plural's forms, no longer takes a form's own word
  ("many") for a blank, and asks for a number where a plural needs one.
- When the page's language cannot be worked out (the database does not answer), the page is in English.
- A browser's language header is read strictly (weights from 0 to 1 only; a private note at the end of a tag
  is not a place).

Not taken: a way to mark single texts inside a words object as "not to be translated". Instead, the rule is
written where areas are listed (`src/words/areas.ts`): an object listed there holds sentences only.

## CodeRabbit's read of pull request 619 (24 December 2026)

Seven points, all small. Six taken:

- A sign-in that came back from Google or Facebook, or from an emailed link, is finished: an account with a
  second step learns its language from it. Only a password sign-in can still have the code to come.
- The language never keeps a request of the apps out: if it cannot be worked out, the gate answers in
  English. "End call now", a report and a block come through that gate.
- A translation may write a plural inside a plural fewer times than English (Japanese has one form), or
  more often. What is compared is which numbers choose a form, not how often they are written.
- A link that English always shows must not be there for some numbers only in a translation, the same rule
  as for a blank; and it may stand in every form.
- A sentence may be named anything, also like something every object has ("__proto__").
- The check script removes the sign-in kit's own notes for an open second step too, and only its own.
- (Second look.) A link does not stand twice in a translation where a reader of English meets it once.

Not taken: a way to repair accounts that an OLDER copy of the always-on helper finished wiping while the
newer website had already written a language to them. The website and the helper are put online together
from the same code, what could be left behind is a language code such as "de" on an emptied account, and
nothing reads it there.

## Astra's read of this plan (GPT-6.3 Astra, high, 24 December 2026)

"Ready with changes": the piece of our own fits this code; four things had to be settled before 1a.

Taken into the text above: an English stand-in keeps English plural forms; marks for a link inside a
sentence; files read plainly from the disk, the reader free of anything only the website has; nothing
written while a page is drawn, the account learns its language in the sign-in kit's own writes, for Google
and Facebook accounts too; the reset and "you already have an account" emails in the owner's language; the
signed-out cookie's rule, and a way for the founder to see the signed-out pages in a closed language; the
controls hidden while nothing is open; the check judges a translation against the English it was made from,
so a round is never forced by a failing check; the button's words put into the sentence that names it; the
date helper belongs in this part after all; the account page's two side roads; the language emptied when an
account is wiped; where the apps' bundled translations live is settled in 1c; the gate reads the language
from the request itself, and its refusals are translated in 1c.

Not taken: giving a translated object another type than the English one (Astra: "unsound"). It is on
purpose: it is what lets the code check a sentence's blanks where the sentence is used, and the check of the
files keeps a translation's blanks equal to its English sentence's. And the claim "about 150 lines" is
dropped from the parent plan: the piece is as long as it needs to be.
