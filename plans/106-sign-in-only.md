# Plan 106: an account is connected by signing in, and in no other way

**Status:** built, 9 December 2026, by Fable.

## What the founder asked for

On 9 December 2026, about the code a host had to paste into her bio:

> "only a sign-in button for Instagram too. the code pasted into bio is not user-friendly
> -therefore not acceptable. actually we shouldn't have code pasted into bio for anything,
> including tiktok and X"

> "we are not going to pasted code for X, even if that means we don't use X if we can't find
> another way to verify"

Then, asked what the whole thing should be:

> "say a person signs up to Connect, then this person can link his facebook, instagram, youtube,
> and tiktok with his Connect account, in the simplest way possible, such as by logging into
> Youtube via Connect. then these external accounts are linked to this user, so when the user is
> a host, then people can search the user (people can only search the user if he is a host) by
> any of these facebook, instagram, youtube, and tiktok handles (if facebook has no handle or
> too difficult, we can even skip facebook)."

And the answers to Fable's questions:

> "I think only hosts can link them is OK. it doesn't have be that everyone links them. Yes I
> want sign-in only. we can skip facebook. you said that we couldn't do X sign-in for free
> right? so we can skip X. ecoming a host: today a host's page only goes live once she has one
> proven account - keep this."

## For the founder: what changes

Anna is a host. On her Hosting page, under "Your social media accounts", she now sees three
buttons and nothing else to fill in:

- **Connect your Instagram.** She signs in at Meta and shares her account.
- **Connect your TikTok.** She signs in at TikTok.
- **Connect your YouTube.** She signs in at Google.

She types nothing and pastes nothing. When she comes back from the sign-in, the account stands
on her list as "Confirmed", and people can find her by that name in the search. Her page still
goes live by itself once she has one such account (kept, as the founder said).

What is gone:

- The box to type an account's name, the code, "I've done it" and "Check now".
- Connect reading her Instagram bio or her YouTube channel's description.
- The founder's list "Social media accounts to check" and its buttons.
- X as a network. A host can still *share her link* to X; that is another feature (plan 87).

A button is shown only while its sign-in is set up on Connect's side. **Until the founder has
finished the steps at Google, Meta or TikTok, no button is shown, and the page says "Connecting
an account is not possible at the moment." No new host can then go live.** The steps:

- **YouTube:** the four steps at Google from plan 104, then the setting `YOUTUBE_SIGN_IN=on`.
- **Instagram:** Meta's approval of the app (the settings `INSTAGRAM_APP_ID`,
  `INSTAGRAM_APP_SECRET`, `INSTAGRAM_LOGIN_CONFIG_ID`).
- **TikTok:** TikTok's approval (the settings `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`).

**Instagram and personal accounts.** Meta lets only Creator and Business accounts sign in to
other services. The founder's fear: a real creator with a personal account could not connect.
Under the button Connect now says that switching is free, takes about a minute, and keeps her
followers, posts and name, and where to press in the Instagram app. She can also connect TikTok
or YouTube instead.

## Whose decision each point is

The founder's: sign-in only, for every network; no X; no Facebook; only hosts connect accounts;
a page still needs one proven account to go live.

Fable's, not asked of the founder:

1. **An account proven earlier with a code stays.** Anna proved her Instagram account with a
   code last month: it stays confirmed and still counts for her page. Its videos (YouTube) need
   one sign-in, as since plan 104.
2. **An account a person on staff confirmed by reading a code stays shown and, as before, does
   not count** for a page going live.
3. **X accounts, and accounts typed in but never confirmed, are deleted** from the database
   (`drizzle/0117_sign_in_only.sql`). Nobody is told.
4. **The table keeps its old columns** (`code`, `code_expires_at`, `claimed_at`,
   `confirmed_by`). Nothing reads the first three. Removing them would change 23 check scripts
   for no gain to a person.
5. **The legal texts get no new version for this.** They still name X and the code; they say
   more than Connect does, not less. Listed for the lawyer (`docs/for-the-lawyer.md`, point 59).
6. **The words** on the page and in the apps, the note about Instagram's account types included.
7. **An older phone app** that still sends a typed name gets no answer for it; nothing is saved.

## What is not built, and why

- **Instagram's own sign-in, without Facebook.** Corrected the same day, see "After the merge"
  below: there is nothing to build at Meta. The button already takes an Instagram name and
  password.
- **Signing in from inside the phone apps.** The apps show the connected accounts, the heading
  choice, the videos slide and "Remove", and say that connecting is done on the website. A
  sign-in inside the apps needs the website's real address and the apps' store identities
  (plan 45, part 14b). Looked at again: nothing can be done before those exist.
- **X.** Its sign-in is paid for each use. Left out, as the founder said.
- **Facebook.** Left out, as the founder said.
- **Accounts for people who are not hosts.** Not needed, as the founder said.
- **Removing the old columns, and new versions of the legal texts.** See points 4 and 5 above.

## What changed in the code

- `src/lib/profiles/profiles.ts`: the typed name, the code, both ways of checking it and the
  founder's confirm and reject are removed. `confirmSocialByLogin` (TikTok, YouTube) and
  `confirmInstagramBySignIn` are the only ways an account is written. `switchVideos` no longer
  reads a description: a channel without Google's number is told to sign in once.
- `src/lib/profiles/bio-check.ts`: only the reading of an Instagram profile picture is left.
  `YOUTUBE_API_KEY` is read nowhere any more.
- `src/lib/profiles/social.ts`: X is no longer a network.
- `src/lib/profiles/hosting-words.ts`, `src/app/host/page.tsx`, `src/app/host/actions.ts`: the
  three buttons, the list of connected accounts, the note about Instagram's account types.
- `src/app/admin/people/`: the list of accounts to check and its buttons are removed.
- `src/lib/app-door/` and `mobile/`: the apps' accounts screen has no "add" card and no code;
  the request "add a name" (`POST hosting/accounts`) and the step "ready" are removed.
- `drizzle/0117_sign_in_only.sql`: deletes X accounts and unconfirmed accounts.

## Checked

- The website's tests (`npx vitest run`).
- Against a private database with the website running: `scripts/accounts-check.ts`,
  `app-hosting-check.ts`, `journey-check.ts`, `photo-check.ts`, `posts-check.ts`,
  `stand-in-check.ts`, `youtube-sign-in-check.ts`, each rewritten where it used the code.
  (`accounts-check.ts` had one line that was out of date before this change: it expected
  Australia to be refused as a host country, which plan 78 opened. It now uses Brazil.)
- The Hosting page looked at in a browser, with pretended settings so that all three buttons
  show, for a host with a TikTok account and a YouTube channel.
- **Not tried for real:** a sign-in at Meta, TikTok or Google. None of the three is set up on
  this computer. The sign-ins themselves are unchanged by this plan.

## What Astra found in the code (9 December 2026)

Five points, all taken.

1. **An older phone app could no longer open its Hosting screen.** It refuses the server's whole
   answer when the card "add an account" or an account's code is missing. The server now still
   sends that card, with no network to choose and no letter to type, and the sentence that
   connecting is done on the website. Today's app does not read it.
2. **A channel from the days of the code, with "Connect your YouTube" not set up.** Anna switches
   her videos slide on and was told to press a button that is not shown. She is now told that
   the sign-in is not possible at the moment.
3. **An account a person on staff once confirmed** read only "Confirmed. It is shown on your
   page", while her page stayed hidden. It says again that it does not count and that she needs
   to connect an account by signing in.
4. **The phone apps' introduction spoke of "a button below"**, and the apps have none. They now
   get their own sentence: connecting is done on Connect's website.
5. **The founder's warning "Connect your YouTube has been failing"** could show for a day after
   this change, from an old refused reading of a description. Only the lines of a sign-in or of
   a photo count for the warnings now.

## What CodeRabbit found (9 December 2026)

Six points, all taken.

1. **Today's phone app with the website put back to before this change.** The app refused the
   whole Hosting answer of such a website, because the line "One account per network" was
   missing from it. The app now takes that answer and draws no such line.
2. **Paused in the same moment.** A host presses her videos slide, and staff pause her account
   in that very moment: the slide could still open her channel. It now opens nothing for a
   paused account.
3. **The phone app's button "Connect an account"** opened a screen that cannot connect one. It
   now reads "How to connect an account".
4. Three points about the check scripts: one check asked this script's own settings and not the
   page what should be shown; the card for older apps is now checked whole; and a channel's
   videos coming back from the number Connect holds is now checked with the sign-in switched off.

## After the merge: what Meta really offers (9 December 2026)

Fable had told the founder that Meta has a second, separate sign-in with Instagram's own name
and password, and that it must be added to the Connect app at Meta. The founder said to add it.
Looked at in the founder's Meta developer account, this was wrong. Meta's page for the Connect
app says: "API setup with Instagram login is not available for newer apps. Your app uses API
setup with Unified login instead." Nothing was changed at Meta.

What "Unified login" is, from Meta's own pages (updated October to December 2026): one sign-in
that takes an Instagram account or a Facebook account. Anna needs no Facebook Page. She is asked
to pick a "business portfolio" and the Instagram account to share. A personal Instagram account
still cannot connect. Connect's button has used this sign-in all along.

One thing made it look like "Facebook only": someone already signed in to Facebook in her
browser was carried on as that account and never saw the choice. Meta's pages say that
`prompt=login` in the sign-in address always shows both choices. Built, in its own small change:

- `src/lib/profiles/instagram.ts`: the sign-in address carries `prompt=login`.
- The sentence under "Connect your Instagram" says that she can choose "Continue with Instagram"
  and use her Instagram name and password, with no Facebook account and no Facebook Page.

**Seen for real** in the founder's Chrome, signed in to Facebook: with `prompt=login`, Meta's
first screen offers "Continue with Shu Yang" (Facebook), "Continue with Instagram" and "Create
new account". Nothing was pressed. **Not tried:** a whole sign-in with an Instagram name and
password (it needs the website reachable from outside, and the return address at Meta still
holds a test address that no longer exists). **Not known:** what a creator with no business
portfolio sees; Meta's pages do not say.
