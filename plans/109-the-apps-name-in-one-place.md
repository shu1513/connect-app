# Plan 109: the app's name in one place, and "Creator Blvd" for the demo

**Status:** Built on 10 December 2026 (see "As built" at the end).

On 10 December 2026 the founder looked for a new name for the app and registered the web
address creatorblvd.com. The founder's words:

> "I am thinking to do creatorblvd just so we can have an app ready for demo, later we can
> change the names"

> "should we do something where we can do 1 rename in the future that woudl change all names?"

> "do it carefully"

## For the founder: what changes

Everywhere a person reads the app's name, it now says **Creator Blvd** where it said
"Connect":

- the top bar of the website, the name of every browser tab, and the card a shared link shows;
- every email: its subject, its text, and the sender's name when the server has none set;
- the phone apps: the name under the icon, the title of each notification, the screens, and
  the sentences a phone shows when it asks for the camera and the microphone;
- the admin pages;
- the name a customer sees on Stripe's card sheet in the phone apps, and the name an
  authenticator app shows for an admin's six-digit code (for a code set up from now on).

The name is written down **once**, in `src/lib/home/app-name.ts`. Everything above reads it
from there. A later rename is that one line, plus the short list below.

## What stays "Connect", on purpose

1. **The legal documents** (`src/legal/documents`) and the short summaries of what changed
   between their versions (`src/legal/versions.ts`). People accept a dated version. A new name
   comes as a new dated version, after the lawyer has looked, never as a quiet change to a text
   somebody already accepted. Until then the documents say "Connect" while the screens say
   "Creator Blvd" (docs/for-the-lawyer.md, section 63).
2. **"Connect your YouTube", "Connect your Instagram", "Connect your TikTok".** That is the
   verb, not the name.
3. **What nobody outside sees:** the builders' notes in the code, the plans and the records,
   the titles of the checks, the names of files and of the database, the phone apps' hidden
   identity (`app.connect.mobile`), their link scheme (`connect`), and the header the apps
   send (`x-connect-app`). The apps are in no store yet, so the hidden identity can still be
   chosen when the final name is.
4. **Everything at outside services:** Stripe, Google, Meta, TikTok, the email service. Each
   keeps its own copy of the name and is changed by hand on its own site.

## The list for a later rename

1. Change the one line in `src/lib/home/app-name.ts`.
2. Change the name in `mobile/app.json` (five places: the name, and four sentences that ask
   for the camera or the microphone). That file cannot read the line above. The test
   `mobile/src/lib/app-name.test.ts` fails until the two agree. The name under the icon and
   those four sentences reach a phone only with a new build of the apps.
3. Run all the tests of the website and of the apps. Two things to read for with a new name:
   - Sentences say "a Creator Blvd account". A name that begins with a vowel sound needs "an".
   - A few checks look for the name inside a search pattern. A name with a character such as
     `(`, `)`, `+`, `?`, `*` or `[` needs those patterns written with that character escaped.
4. Give every sentence a person agrees to a new version, because a new name is a new wording
   and the record of what someone agreed to must say which words they read:
   - `CARD_CONSENT_VERSION` and `PAY_AFTER_CARD_VERSION` in `src/lib/booking/rules.ts` (add the
     new card version to the two lists below them as well);
   - `TIP_WORDING_VERSION` in `src/lib/contributions/tip-rules.ts`;
   - `CONTRIBUTION_WORDING_VERSION` in `src/lib/contributions/wording.ts`. There the newest box
     must first get the old name typed into it, and a new box added below that reads the one
     line: an email quotes the box a person ticked, so old boxes keep their words for good.
5. Look at the top bar on a phone 360 and 375 pixels wide, as a visitor: the name, "Sign in"
   and "Create an account" must stand on one line. "Creator Blvd" only fits because the name
   gets smaller with the screen. `scripts/phone-size-check.ts` looks at this too. (The three
   pictures on /become-a-host do not show the name, so they need no new taking.)
6. Outside the code, by hand:
   - the web address: buy the new one, point it at the server, forward the old one to it;
   - the server's settings: `PUBLIC_APP_URL`, `BETTER_AUTH_URL`, `EMAIL_FROM`, `SUPPORT_EMAIL`;
   - Google's sign-in screen (the app's name and the return addresses);
   - the two Meta apps (names and return addresses), and TikTok's when it exists;
   - Stripe (the business name, the name on card statements, the look of its pages). For hosts
     in the six countries where the card is charged in the host's own name, the code itself
     sends the statement name: `HOST_WAY_STATEMENT_NAME` in `src/lib/payments/host-account.ts`
     ("CONNECT CALL", "CONNECT* TOM T"), and the sign-up page quotes it
     (`src/lib/payments/pay-way.ts`). Change the two together, and only with the name Stripe
     has for the business: a customer who does not know the name on a statement asks the bank;
   - the email service (the sending address and its domain);
   - the app stores' listings, once the apps are there.
7. The legal documents: a new dated version of each, after the lawyer.

## What is not built, and why

- **The legal documents are not renamed.** Reason in point 1 above. It can be built the day
  the final name is chosen and the lawyer has answered section 63.
- **The apps were not built again.** The screens and notifications of a test build that loads
  its code from this computer show the new name at once. The name under the icon and the
  camera and microphone sentences do not, until the next build.
- **The web address creatorblvd.com leads nowhere yet.** It is registered at Cloudflare with
  no records. Nothing in this plan needs it; the demo runs where the app runs today.
- **The app icon is unchanged.** It is a picture, and this plan changes words only.
- **The name on a card statement still says "CONNECT"** for hosts in the six countries where
  the card is charged in the host's own name. It is a value sent to Stripe, the account is a
  test account, and the name on a statement should follow the name Stripe has for the
  business. It is on the list above.
- **The picture a chat app shows for a link to /become-a-host** can be an old copy with
  "Connect" for up to a day: its address does not change with the name. A host's own link
  picture does change its address. Nothing was built for the one day.
- **A host whose payout account is being made at the very moment of a rename** (outside the
  United States) could be refused once by Stripe, because the same request is then sent with
  a different description. It was not tried, and nothing was built for it.
- **Hidden values keep the old name on purpose**: the label inside the mark that counts a
  visit from the phone app once a day, and the handles "connect" and "connectapp", which stay
  refused beside the new name.

## Which points are the builder's, not the founder's

- The spelling "Creator Blvd", two words with capitals. The founder wrote "creatorblvd" and
  "creator blvd".
- Leaving the legal documents as they are for the demo. Fable proposed it and the founder went
  on with "do it carefully"; the founder did not say yes to this point in so many words.
- The short rule "No paying for a Connect call outside Connect" in the app's own list of rules
  (`src/lib/terms.ts`) now says "Creator Blvd", while the same heading inside the Community
  Rules document still says "Connect".
- The admin pages and the messages meant for builders (errors) changed too, because the tool
  that made the change does not tell them apart and nothing is lost.
- A new version for each sentence a person agrees to, and the old contribution boxes kept with
  the old name. The code's own rule asks for it ("change a sentence, change the version").
- A phone app's settings file keeps its own copy of the name, held equal by a test, rather than
  being turned into a program that reads the one line. That would change how the apps are
  built, and nobody can try a store build today.

## As built (10 December 2026)

A small tool, run once and not kept, read every code file of the website, the apps, the check
scripts and the worker, and rewrote each piece of text that named the app: 975 pieces in 262
files. For each piece it proved that the new piece gives the same text as the old one. Fifteen
search patterns, one rule title and the settings file of the apps were changed by hand.

The change was made in two steps, each tried on its own:

1. Everything reads the one line, and the line still says "Connect". All tests pass, so nothing
   a person reads had changed.
2. The line says "Creator Blvd". All tests pass again, so no test depends on the old name any
   more, and no sentence was left behind in a place a test looks at.

Two tests that look for a sentence inside a page's own code were taught that the page now
writes the name as `{APP_NAME}`.

**Found by looking at the real pages.** With the longer name a visitor's top bar broke onto two
lines on a phone. The name now gets smaller with the screen (18 pixels at 375 wide, 22 on a
computer as before) in all three top bars, with a little less air between the pieces. Measured
in a browser at 320, 360, 375 and 390 pixels: one line from 360 up, every piece 44 pixels
tall. At 320 the front page's bar takes two lines, as it did with "Connect".

**Found by Astra's check of the code** (gpt-6.2-astra, effort high), and fixed:

- One sentence used "Connect" as an instruction ("Connect another one first") and had been
  turned into "Creator Blvd another one first". It says "Connect" again.
- Fourteen email footers and one sentence still said "Connect": the name stood right after a
  line break written as `\n`, where a search for the whole word does not find it. A second
  search for the name after any such mark found no more.
- The words a person agrees to had changed without a new version. Each has a new version now
  (point 4 of the list), and the two older boxes of a monthly contribution say "Connect" again,
  typed out, because an email quotes the box as the person read it.
- Nobody could take "connect" as a handle, but "creatorblvd" was free. The app's own name is
  refused now, read from the one line.
- The two files a person downloads were named "connect-…". They are named after the app now.
- A host's link picture gets a new address when the name changes, so a chat app does not keep
  showing the old one.
- The label inside the mark that counts a phone's visit once a day had changed with the name,
  which would count the same phone twice on the day of a rename. It keeps the old word.

**Found by a real check script** (`scripts/app-booking-check.ts`, run against a private copy
of the test database). Page text written as "What {APP_NAME} has written to you" makes the
page put an invisible marker on each side of the name into its code. Nobody sees it, but a
check that looks for the whole sentence in a page no longer finds it. 45 such sentences in 20
files are one piece of text again (`` {`What ${APP_NAME} has written to you.`} ``), so a page's
code is what it was before the rename, with the new name. **Write new page sentences that
name the app this way.**

**The proof for the whole change.** Every changed code file was compiled as it was before the
rename and as it is now, and the two were compared with "Connect" put where the name is read.
249 of 276 files are the same program. The other 27 are the changes meant: the new versions,
the handle rule, the two downloads, the three top bars, the search patterns written another
way, the tests, the two new files, and one admin sentence whose three pieces became one.

Not taken, with the reason, under "What is not built" above: the name on a card statement,
the one-day copy of the /become-a-host picture, the Stripe retry at the moment of a rename.
