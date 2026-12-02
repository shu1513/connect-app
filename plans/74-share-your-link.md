# Plan 74: "Share your link" on the website

**Status:** A plan only. Nothing is built. Written 1 December 2026 by the builder, from the code
as it is on `main` after pull request 196 and from what the founder decided that day. Astra has
not checked this plan yet. It changes one button on two pages of the website. Nothing changes in
the database, in the phone apps, or in who gets the button. It needs nothing new from the
framework: it is one button that runs in the browser, as today.

## For the founder: what this is

Today the website says "Copy your link" and the phone apps say "Share your link". After this
plan both say "Share your link".

**Maya on her phone** (Safari on an iPhone, Chrome on Android) taps the button. Her phone's own
share menu opens with her full address, `https://…/h/maya`. The menu has "Copy", Messages,
WhatsApp and the rest. If she closes the menu without choosing, nothing happens and nothing is
said.

**Maya on her computer** (Firefox, or Chrome on a Mac) clicks the button. Such a browser has no
share menu, so the link is copied, and beside the button it says "Link copied. Paste it in your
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
  offers a share menu, the button opens it. That is every phone browser. It is also Safari on a
  Mac and Chrome or Edge on Windows: there Maya gets the computer's own share window, which has
  "Copy" too. Firefox and Chrome on a Mac copy. Guessing the device from the browser's name
  would be more code and wrong now and then.
- B. **Only the address is shared,** with no sentence in front of it, as in the apps. Whatever
  Maya pastes or sends is a clean link.
- C. **When sharing fails for any reason other than Maya closing the menu, the link is copied.**
  Some browsers allow copying only right after a press and may refuse it this late. Then the
  link is written out, as in decision 4. She is never left with a button that did nothing.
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
- Maya closes the share menu: closed, nothing copied;
- sharing fails another way: the link is copied;
- no share menu: the link is copied;
- copying is refused, with and without a share menu before it: could not copy.

**A check script, `scripts/share-link-check.ts`,** in the style of
`scripts/home-browser-check.ts`: a hidden Chrome, a host it makes and removes again, against a
scratch database of the builder's own. Chrome on a Mac has no share menu, so the script puts a
stand-in for one into the page where a check needs it. On the home page and on the settings
page:

- the button says "Share your link", the tip line is under it, and "Copy your link" is gone;
- without a share menu: a press copies the full public address, and "Link copied. Paste it in
  your bio." appears and goes away again;
- with a share menu: a press hands it the full address and nothing else; nothing is copied and
  nothing is said;
- the share menu closed by the host: nothing copied, nothing said;
- sharing fails: copied, and it says so;
- copying refused: the full address is written out beside the button;
- a host whose page is hidden has no button and no tip;
- the Google note's "Copy link", where the running app shows the note: a press copies the
  page's address and does not open the share menu, although one is there.

**The scripts already there** are run as well: `journey-check`, `visits-check`,
`dated-notes-check`, `google-in-app-check`.

**A try on the two test phones.** The builder opens the website in Chrome on the Android test
phone and in Safari on the iPhone simulator, taps the button, and puts the two pictures of the
share menu into the pull request.

## What cannot be checked on this computer

- A real iPhone: its share menu, and "Copy" from it pasted into a real Instagram and TikTok bio.
- The button inside Instagram's and TikTok's built-in browsers, where a host may open Connect
  too: whether the share menu opens there, and if not, whether copying is allowed.
- Safari on a Mac and Chrome or Edge on Windows, where the computer's own share window opens
  (choice A): what that window looks like and that it offers "Copy".
- Whether a browser still allows copying after a share that failed (choice C). If it does not,
  the link is written out; the script proves that path with a stand-in only.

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

1. Choice A: on Safari on a Mac and on Windows the button opens the computer's share window
   instead of copying at once. The other way is to copy on every computer and share only on
   phones, at the price of guessing the device.
2. Choices E and F: the tip's words, and that it is always shown in both places.
3. The first point under "Not built now": the same tip line in the apps.
