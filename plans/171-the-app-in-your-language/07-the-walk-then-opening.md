# Part 7: the walk, then opening

The last part of plan 171 (`plans/171-the-app-in-your-language.md`). Parts 1 to 6 are on main: every
screen, email and notice can be said in 24 languages, and an Arabic screen is laid out from the right.

## Where things stand (25 December 2026)

- **294 sentences are translated** in each of the 24 languages (piece 1d): signing up and in, the
  welcome step, the account page, the "Language" page, their emails, and the same screens in the apps.
- **4,904 sentences wait in English** in every language: everything parts 2 to 6 moved. They are
  translated only when the founder says "translate".
- Every language is closed. The founder opens them with the ticks on his admin page.

So a walk "in every language" can judge today only the 294 translated sentences, and the Arabic
layout of every page. The rest looks the same in all 24 languages: English.

## What the founder will see after this part

1. A tool that walks the main pages in every language, at a phone's and a computer's width, takes a
   picture of each, and says by itself where words are cut off, where something is wider than the
   screen, and which buttons need two lines.
2. Its first report, on what is translated today, and the faults it found, fixed.
3. The next version of the phone apps can tell the phone which languages the app has (the list in the
   phone's own settings) and ask the phone's questions ("Allow the camera?") in them. One list at
   build time says which languages; it is empty today, so today's build is the same as before.
4. Nothing opens. No sentence is translated.

## The rules

1. **The walk is a kept tool**, `scripts/language-walk.ts`, run against the private check database
   only (its name must end in "_check"). It opens the languages there by itself and puts the list
   back. It makes one person per language and removes them again.
2. **What it looks for**, on each page, in each language, at 390 and at 1280 pixels:
   - the page is wider than the screen;
   - words that are cut off: a box that hides part of its own words (a line cut on purpose with "…"
     after a set number of lines is not counted);
   - words that run out of their button or link;
   - buttons and links whose words need more lines than the English ones.
   It prints one report and saves the pictures outside the repository.
3. **A fault is fixed in the layout**, never by changing a translation: a button must hold a longer
   word (German and Finnish words are long). A translation that is simply too long for any layout is
   listed for the next translating round in that language's rules file (`docs/translating/`).
4. **The phones are looked at by eye**: the translated screens (front, sign-up, sign-in, welcome,
   account, "Language") on the iPhone simulator and the Android test phone, in the languages with the
   longest words and in Arabic. The tool cannot see a phone's screen.
5. **The app version** (`mobile/app.config.js`, which reads `mobile/app.json` as it is): the
   build-time list `APP_LANGUAGES` (for example `de,ja,ar`). Empty, as today: the app's settings are
   to the letter what they were. With a list:
   - the phone's own settings list the app's languages (iPhone: `CFBundleLocalizations`; Android: the
     app's language list), and a choice there counts as the phone's language (part 1);
   - the phone's two questions (camera, microphone) are asked in that language. Their sentences are a
     group of their own, `phone-questions`, English until a round translates them.
   The list is the founder's, like the ticks: a language belongs in it when he opens it.
6. **No sentence changes and nothing is translated.** The two phone questions move into the words
   list to the letter.
7. **Opening is the founder's.** What must be true before a language is opened is written at the
   end of this plan, as a short list for him.

## The pieces

- **7a. The walk tool and its first run.** Signed out: front page, sign-up, sign-in, forgot password,
  "Language", a host's page. Signed in as a new person: welcome, Home, account, past calls,
  Following, messages. Then the faults it finds, fixed, and the tool run again.
- **7b. The app version.** `app.config.js`, the group `phone-questions`, a test that an empty list
  gives today's settings to the letter and that a list gives the phone its languages. Checked by
  writing out the two phone projects (`expo prebuild`) and reading what stands in them; not by a new
  build on a phone (see "Not in this part").
- **7c. What part 6 left for the walk**: a live call in Arabic (hidden Chrome with a made-up camera),
  the website at a phone's width in Arabic, the screens in the apps part 6 did not open.

## What stays English, on purpose

- The 4,904 waiting sentences, until "translate".
- The founder's pages and the legal pages, for good (parts 3 and 4).
- The texts for the App Store and Google Play: the repository holds none yet (the apps are not in the
  stores). When they are written they join a translating round like any other words.

## Not in this part

- A new build on the phones to SEE the phone's own language list and questions: the phones here run
  the test build, and a new build needs about 10 GB this Mac does not have free. What the build would
  carry is read from the written-out projects instead.
- The words of the phone's own pieces (the date wheel, the keyboard, Stripe's card form): the phone's.
- Digits 0 to 9 on older phones in Arabic, arrows inside sentences, the slide between screens in the
  apps: written in part 6's plan; they wait for the person who checks the Arabic and for a round.

## Before a language is opened (for the founder)

1. Say "translate": until then that language shows the 294 translated sentences and English for the
   rest.
2. Someone who reads the language looks at the walk's pictures (open question: who checks).
3. The emails: a person is written to in their language only when the group `email-frame` is
   translated too (part 5). A round that leaves the emails out leaves it out.
4. The legal pages and the wording a person agrees to stay English until the lawyer answers (open
   question, lawyer file section 116).
5. "Manual Deploy" at Render, then the tick on the admin page.
