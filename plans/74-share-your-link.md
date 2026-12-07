# Plan 74: "Share your link" on the website

**Status:** A plan only. Nothing is built. Written 1 December 2026 by the builder, from the code
as it is on `main` after pull request 196 and from what the founder decided that day. Astra
checked it the same day (what was taken is at the end). It changes one button on two pages of the website. Nothing changes in
the database, in the phone apps, or in who gets the button. It needs nothing new from the
framework: it is one button that runs in the browser, as today.

## For the founder: what this is

Today the website says "Copy your link" and the phone apps say "Share your link". After this
plan both say "Share your link".

What the button does depends on one thing: whether Maya's browser offers a share menu.

**Where it offers one** (Safari on an iPhone and Chrome on an Android phone do, and so do some
browsers on a computer), a press opens that menu with her full address, `https://…/h/maya`. On
a phone the menu has "Copy", Messages, WhatsApp and the rest. If she closes the menu without
choosing, nothing happens and nothing is said.

**Where it offers none** (many browsers on a computer, and some browsers built into other
apps), a press copies the link, and beside the button it says "Link copied. Paste it in your
bio." for four seconds.

**If copying is blocked,** the full link is written out beside the button to select by hand, as
today: "Could not copy. Your link: https://…/h/maya".

Under the button, in both places, one small grey line:

```
Your page: /h/maya   [ Share your link ]
For your Instagram, TikTok or Linktree bio, copy your link and paste it there.
```

## What the founder decided (1 December 2026)

1. One "Share your link" button on the website in place of "Copy your link", as in the apps.
2. Where the browser has a share menu, the button opens it with the host's full address.
3. Where it has none, or sharing fails, the button copies the link and says so. Closing the
   share menu is not a failure: nothing is copied then.
4. If copying is blocked, the full link is shown to copy by hand, as today.
5. One short, quiet tip line about Instagram, TikTok and Linktree bios. Wording and place were
   left to the builder (choices E and F).

## The builder's choices (the founder can change any of them)

- A. **The button asks the browser, it does not guess "phone or computer".** If the browser
  offers a share menu, the button opens it; if not, it copies. Which browsers offer one changes
  with their versions, so the plan names no list. On a computer whose browser offers one, Maya
  gets the computer's own share window in place of a copy. A browser built into another app on
  an Android phone may offer none, and then copies. Guessing the device from the browser's name
  would be more code and wrong now and then.
- B. **Only the address is shared,** with no sentence in front of it, as in the apps. Whatever
  Maya pastes or sends is a clean link.
- C. **What counts as "Maya closed the menu".** The browser reports it with one word,
  "AbortError". It uses the same word when the device has nowhere to share to, and the page
  cannot tell the two apart. So on that word the button stays quiet: nothing is copied, nothing
  is said. On every other failure of sharing the link is copied. Some browsers allow copying
  only right after a press and may refuse it this late; then the link is written out, as in
  decision 4. In the rare case of "nowhere to share" the button does nothing; her address is
  still on the settings page, written out in full. A second press while the share menu is
  still open is left alone too: the browser has a word of its own for it, "InvalidStateError".
- D. **The button keeps its words.** Today it turns into "Copied" for two seconds. Now the
  sentence "Link copied. Paste it in your bio." appears beside it for four seconds; a sentence
  needs longer to read than one word. A screen reader says it.
- E. **The tip says "For your Instagram, TikTok or Linktree bio, copy your link and paste it
  there."** "Copy your link" is right on both: on a phone it is the "Copy" in the share menu,
  on a computer it is what the button does.
- F. **The tip is always there, right under the button, in both places,** in the small grey of
  the lines about visits. Why always, and not only after a press: on a phone the share menu
  covers the page the moment she taps, and it shows Instagram's icon, which sends her link as a
  message and does not put it in her bio. She has to have read the tip before she taps.
  **Taken away on 7 December 2026:** the founder asked for the line to go, on the home page and
  on the hosting settings page. Since plan 87 the button opens Connect's own menu, whose lines
  for Instagram, TikTok and Linktree say where to paste the link, so the tip said it twice.
- G. **The "Copy link" button in the note about Google (plan 73) stays exactly as it is:** it
  only copies, and says "Copy link". Ben there wants to carry the page into Safari; a share menu
  would not help him. It never opens a share menu, also in a browser that has one.
- H. **No new package.** The browser's own sharing and copying are used.

## Every place the button is

Searched in the whole code. The host's button stands in two places, and both change:

- the home page, in the "Hosting" strip, beside "Your page: /h/maya" (`src/app/page.tsx`);
- the hosting settings page, beside "Your page is public: https://…/h/maya"
  (`src/app/host/page.tsx`).

There is none on the calendar page or anywhere else. The third use of the same code is the
Google note on `/login` and `/signup` (`src/components/auth-forms.tsx`), which does not change
(choice G). Who gets the button stays as it is: a host whose page is approved and not hidden.

**The phone apps do not change.** Their "Share your link" already opens the share menu with the
address alone.

## The build (one part, one pull request)

- `src/lib/share-link.ts` (new, with tests): the plain rule, with nothing of the browser in it.
  It is given the link, a way to share (or none) and a way to copy, and answers one of four
  words: shared, closed by the host, copied, or could not copy. The button's sentences and the
  tip live here too.
- `src/components/copy-link.tsx`: a second button, "Share your link", built on that rule. The
  copy-only button stays for the Google note, untouched in what it does.
- `src/app/page.tsx` and `src/app/host/page.tsx`: the new button and the tip line under it.
- The check scripts that read the button's words expect "Share your link":
  `scripts/journey-check.ts` and `scripts/visits-check.ts`. Comments and check names that say
  "Copy your link" (in `scripts/` and `src/lib/`) get the new name.
- `docs/module-record.md`: one line.

## How it is checked

**Tests of the plain rule** (`src/lib/share-link.test.ts`), with stand-ins for sharing and
copying:

- a share menu is there and takes the link: shared, with exactly the address, and nothing copied;
- the share menu ends with "AbortError": closed, nothing copied;
- sharing fails with any other error: the link is copied;
- no share menu: the link is copied;
- copying is refused, with and without a share menu before it: could not copy;
- no clipboard at all (a page not loaded safely): could not copy.

The same file reads the two pages' code: both use the new button with the tip, and the Google
note keeps its copy-only button, which never reaches for the share menu.

**A check script, `scripts/share-link-check.ts`,** in the style of
`scripts/home-browser-check.ts`: a hidden Chrome, and a host it makes and removes again. It
does not count on what the Chrome on this computer offers. Before each press it puts stand-ins
into the page: a share menu (or, for the copy checks, none at all: sharing is switched off in
the page) and a clipboard. Both write down what they were handed, and no real menu opens. On
the home page and on the settings page:

- the button says "Share your link", the tip line is under it, and "Copy your link" is gone;
- without a share menu: a press copies the full public address, and "Link copied. Paste it in
  your bio." appears and goes away again;
- with a share menu: a press hands it the full address and nothing else; nothing is copied and
  nothing is said;
- the share menu ends with "AbortError": nothing copied, nothing said;
- sharing fails another way: copied, and it says so;
- copying refused, with and without a failed share before it: the full address is written out
  beside the button;
- phone-sized: neither the button nor the tip runs off the screen;
- a host whose page is hidden has no button and no tip;
- the Google note's "Copy link", where the running app shows the note (it needs Google's keys;
  made-up values are enough): a press copies the page's address and does not open the share
  menu, although one is there.

**Two scripts already there** read the button's words and expect the new ones: `journey-check`
and `visits-check`. The founder runs them after the build.

**A try on the two test phones is still open.** Chrome on the Android test phone and Safari on
the iPhone simulator, a tap on the button, a look at the share menu. It was not done with this
build, and the pull request has no pictures of it.

## What cannot be checked on this computer

- A real iPhone: its share menu, and "Copy" from it pasted into a real Instagram and TikTok bio.
- The button inside Instagram's and TikTok's built-in browsers, where a host may open Connect
  too: whether the share menu opens there, and if not, whether copying is allowed.
- A computer whose browser offers a share menu (choice A): what the computer's share window
  looks like and that it offers "Copy".
- Whether a browser still allows copying after a share that failed (choice C). If it does not,
  the link is written out; the script proves that path with a stand-in only.
- A device with nowhere to share to (choice C): how often that happens at all.

## For the lawyer

Nothing. No new information is collected, kept or sent. The address is the public one Maya
already has. The share menu belongs to her phone; Connect does not learn whether she shared or
where. No agreement or policy text changes, so `docs/for-the-lawyer.md` gets no new section.

## Not built now

- **The same tip line in the phone apps.** The trap is the same there (the share menu shows
  Instagram's icon), but the founder asked to leave the apps alone unless something needs it.
  It is the first add-on, and a small one.
- **A second button "Copy" beside "Share".** The founder chose one button.
- **Buttons for single apps** ("Share to WhatsApp").
- **Counting how often the button is pressed.**

## Open questions for the founder

None that stop the build. Three to look at:

1. Choice A: on a computer whose browser offers a share menu, the button opens the computer's
   share window instead of copying at once. The other way is to copy on every computer and
   share only on phones, at the price of guessing the device.
2. Choices E and F: the tip's words, and that it is always shown in both places.
3. The first point under "Not built now": the same tip line in the apps.

## Astra's check of the plan (1 December 2026)

Two points, both true and both taken.

- *1. The browser examples and the test setup were wrong.* The plan said Chrome on a Mac has no
  share menu; Astra's source says it has one, and that a browser built into an Android app can
  lack it. The builder could not open that source from this computer, so the plan no longer
  names a list: everything is said by what the browser offers (the top of the plan, choice A).
  The button's check stays as planned: it asks the browser. The check script no longer counts
  on what this computer's Chrome offers: for the copy checks it switches sharing off in the
  page.
- *2. "Closed by the host" was not as clear as the plan made it.* True: the browser says
  "AbortError" both when Maya closes the menu and when there is nowhere to share, and the page
  cannot tell which. Taken as Astra said: quiet on "AbortError", copy on every other error
  (choice C), and both are tests of the rule and checks of the script. Not built, because
  nobody asked for it: any guess at which of the two cases it was.

## Astra's check of the code (1 December 2026)

Two points, both true and both taken. A third fault showed in the founder's own runs.

- *1. The check of the Google note could pass with "Copy link" gone.* The script took a missing
  button for "this app has no Google keys". Taken as Astra said: it first opens the ordinary
  sign-up page. Only when "Continue with Google" is missing there is the check left out. When
  it is there, the page named as Instagram must show the note with "Copy link" in it, and a
  press must copy the page's address.
- *2. The script emptied the whole table of sign-in and sign-up counters, before and after.*
  True, and they were not its own records. Taken: both are removed. The counters are kept per
  computer, not per person, so there is nothing of its own to remove. Sign-up allows ten an
  hour from one computer; past that the script stops with a sentence that says so. Not done:
  the same change in the project's other check scripts, which nobody asked for.
- *The script's clean-up failed, and two test hosts stayed in the shared test database.* The
  settings page writes a line of host settings for the host who opens it, and the script did
  not remove that line before removing her. Fixed: it removes that line, and her day of
  suggested hosts from the home page. The two leftover hosts and the rows that pointed at them
  were removed by hand, and nothing else. Run again against the same database: every check
  passed and nothing was left.

## What the stand-in review found, and what was taken (1 December 2026)

CodeRabbit declined pull request 198, so a fresh Fable review read the diff in its place. It
found nothing that stops the merge, and three small points. All three are taken.

- *1. The plan promised checks that were not done:* two scripts run, and pictures from the test
  phones. Taken: the plan now says the founder runs `journey-check` and `visits-check`, and
  that the try on the test phones is still open.
- *2. The lock against a second press could leave the button dead,* should a browser never
  report that the share menu ended. Taken as the review said, and it is less code: the lock is
  gone, and the rule stays quiet on "InvalidStateError", the browser's word for "a share menu
  is already open". One more test.
- *3. The check script noted its test person for removal only after her confirmation email
  came.* Taken: she is noted right after the sign-up, so she is removed also when the email
  does not come.
