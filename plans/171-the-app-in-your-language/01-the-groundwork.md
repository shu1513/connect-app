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
from and the translation. The server reads a file the first time a language is asked for that area; a
language nobody uses costs no memory. The browser never loads these files: the server hands a page's
sentences, already in the person's language, to the parts of the page that run in the browser.

**The languages** are one list in `src/lib/home/languages.ts`: code, its own name ("Deutsch"), the direction
(right to left for Arabic), and the rule that turns what a phone or browser says into one of the 25
(`es-MX` is Spanish; `pt` and `pt-BR` are Brazil's Portuguese, `pt-PT`, `pt-AO`, `pt-MZ` Portugal's; `zh-TW`,
`zh-HK`, `zh-MO` and `zh-Hant` are Traditional Chinese, other Chinese is Simplified; `no`, `nb`, `nn` are
Norwegian; anything else is English).

**Whose language.** On the account: `language` (the last one known) and `language_chosen` (they picked it
themselves). In `site_switches`: `open_languages`, the codes the founder ticked.

- Website: the person's own choice; else what the browser says (`Accept-Language`); else English. A signed-out
  person who used the small link has their choice in a cookie. A language that is not open counts as English,
  except for a founder's account that chose it.
- When a signed-in person who never chose arrives with another language than the one on their account, the
  account is brought up to date (one small write, only when it differs), so their emails follow.
- Apps: every request carries the phone's languages in a mark of its own, `x-connect-language`; the mark the
  apps send today (`x-connect-app`) keeps its form. The gate (`appRequest`) works the language out once, by
  the same rule, and hands it to the address. A copy of the app from before this part sends no mark: English,
  and nothing on the account is touched.
- Written for somebody else (an email, a notification): that person's `language` from the account, English
  when it is empty or not open.

## The pieces

**1a. The groundwork. Nothing to see.** `languages.ts` and `say.ts` with their tests; `wordsIn` and the reading
of translation files; the two columns and the switch (one migration); the language of a request on the
website and at the apps' gate; `<html lang dir>` in `src/app/layout.tsx`; the check of all translation files
as a unit test (names that exist in English, the same blanks, plural forms the language has); `npm run
words:waiting`. No sentence is moved yet.

**1b. The website's screens, in English, German and a little Arabic.** `/signup`, `/login`,
`/forgot-password`, `/reset-password`, `/check-email`, `/welcome`, `/account` and the forms in
`src/components/auth-forms.tsx`: every sentence that is written inside a page moves into a words object; the
pages ask for the person's language. The "Language" row on the account page, the small link at the foot of
the signed-out pages, the list of ticks on the founder's page. The sign-in kit's own error sentences are
turned into ours by their codes. The three emails (confirm your address, reset your password, "you already
have an account") in the language of the request that caused them. German for all of it; Arabic for the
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

- The one helper for dates and clock times: none of these screens draws one except "Member since" lines that
  belong to part 4. It comes with part 2, where the first dates are.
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
