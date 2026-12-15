# Plan 127: customers connect their accounts, a photo from YouTube, and the TikTok photo in the apps

**Status:** a plan. Written 15 December 2026 by Fable, from the code on `main` after pull request 413.

## What the founder asked for

On 15 December 2026, after the host's photo part was put on the Account page (pull requests 411
and 412):

> "if a person linked his instagram or youtube or tiktok, in the settings where he changes his
> picture by uploading the picture, should he also be able to use a picture from his instagram or
> youtube or tiktok right there where he uploads his picture?"

and then:

> "I think customers should be able to connect too."

This changes one rule of plan 106 ("only hosts can link them is OK"): from now on anyone can
connect an account. Everything else of plan 106 stays: signing in is the only way, never a pasted
code; no X, no Facebook.

**Asked of the founder, not answered yet:** when a customer has connected an account, is it used
only for the photo, or do hosts also see the customer's account name? Until the founder answers,
this plan builds "only for the photo, shown to nobody".

## For the founder: what changes

Ben is a customer. He has no host profile.

1. **On his Account page, under "Your photo",** Ben sees, beside "Upload a photo", a button for
   each network whose sign-in is set up: "Connect your Instagram", "Connect your TikTok",
   "Connect your YouTube". He presses one and signs in there. Nothing is typed or pasted.
2. **He is back on his Account page.** The button now reads "Use my Instagram photo" (or TikTok,
   or YouTube), and a small line names the account with "Remove" beside it. Nothing else is said
   when connecting worked. If it did not work, one sentence says why.
3. **He presses "Use my Instagram photo".** Connect fetches the account's public profile picture,
   has it checked automatically, and it becomes his photo. Nothing is said when it passed. A
   refused one reads "That photo did not pass the check. Please use another photo."
4. **Who sees Ben's photo does not change:** only hosts he asks for a call, and hosts he follows.
   His account's name is shown to nobody (until the founder answers the question above).

Anna is a host. For her, two things are new:

- **"Use my YouTube photo"**, when she has a connected YouTube channel. One press, as for
  Instagram. It is out of sight while "Connect your YouTube" is switched off.
- **In the phone apps, "Use my TikTok photo".** Today the app only says to do this on the website.

Both are there for Ben too.

## Said plainly: what will not work yet, and why

- **None of the three sign-ins is open to real people today.** Instagram waits for Meta's
  approval of the app, TikTok for TikTok's, and YouTube for the founder's steps at Google
  (plan 104). A button shows only while its sign-in is set up, so until then Ben sees only
  "Upload a photo", as today.
- **Instagram lets only Creator and Business accounts sign in to other services.** Most
  customers have a personal account. They are told so when Meta shares no account with us
  ("It must be a Creator or Business account."), and can use TikTok, YouTube or an upload.
- **In the phone apps, connecting an account is still done on the website,** for customers as
  for hosts today. A sign-in that attaches an account from inside the apps needs a link only the
  real app can open, which needs the apps' identities at Apple and Google (plan 45, part 14b).
  Once an account is connected, every "Use my … photo" button works in the apps.
- **"Use my YouTube photo" needs one more key from Google** (`YOUTUBE_API_KEY`, free): see "What
  the founder has to do".

## The rules

1. **Signing in is the only way to connect,** for customers as for hosts (plan 106).
2. **One account for each network and person,** as for hosts. Connecting another account of the
   same network replaces the old one; a photo taken from the old one goes in the same step
   (plan 29, "Which account a photo belongs to").
3. **An account belongs to one person on Creator Blvd.** The database already refuses a second
   owner of the same name or number. So a customer who has connected an account holds it: nobody
   else can connect it, a host included. The sentence for that no longer says "another host":
   "That account is already confirmed for another person. If it is yours, write to us."
4. **Every picture goes through the automatic check before anyone sees it,** whichever way it
   came. The same limits as today: five tries in any 24 hours for each person, one at a time; a
   refused picture stays refused.
5. **A customer's connected account is shown to nobody.** Not to hosts, not on any page, not in
   the search. It is read in three places only: his own Account page, the photo's own steps, and
   the rule that keeps a photo tied to its account.
6. **If Ben later becomes a host,** his connected accounts are a host's accounts from that
   moment: they are shown on his host page, people can find him by them, and his page goes live
   at once when he applies (a page needs one connected account, and he has one). His videos are
   not shown as posts until he moves the slide on his Hosting page or signs in again.
7. **A customer's connect opens no video posts** (plan 103). Posts are a host's.
8. **A paused or closed account can connect nothing and take no photo,** as today.

## Whose decision each point is

The founder's: customers can connect too; the photo from a connected account is offered right
where the photo is uploaded; never a pasted code (plan 106); every picture is checked (kept on 15
December); as few words as possible.

Fable's, not asked of the founder:

1. **The connect buttons stand inside "Your photo" on the Account page,** not in a part of their
   own. For a customer the photo is what a connected account is for.
2. **Two presses, not one:** "Connect your Instagram", then "Use my Instagram photo". Connecting
   does not take the photo by itself. (Taking it at once would save one press; it would also use
   up one of the five tries and send a picture to the checking services without that being asked
   for.)
3. **Nothing is said when connecting worked,** on the Account page. A host's Hosting page keeps
   its sentence "Instagram @anna is confirmed.", which also tells her about her page going live.
4. **Rules 3, 6 and 7 above.**
5. **A host connects on her Hosting page, as today.** Her Account page gets no connect buttons:
   it has her photo part, to the letter, with the new YouTube button.
6. **The YouTube photo is read with a key of Connect's own,** by the channel's lasting number, as
   the Instagram photo is. The other way, a sign-in at Google at every press as for TikTok, needs
   no key but puts Google's screen between every press and the photo, and could not be one press
   in the phone apps.
7. **The YouTube button needs the channel's number,** so a channel proven long ago with a code
   (it has none) gets the button only after one sign-in.
8. **In the phone apps the TikTok photo needs an account connected by signing in** (one that has
   TikTok's number). See part 2.
9. **The Privacy Policy gets a new version** that says these things (below).

## Part 1: the website (one pull request)

### 1a. Anyone can connect

- `src/lib/profiles/profiles.ts`: `activeHost` becomes `activePerson`: a closed or paused account
  is refused, a missing host profile no longer is. `confirmSocialByLogin` opens a video source
  only for a person with a host profile (rule 7). The sentence of rule 3.
- `src/app/host/actions.ts` (`connectInstagram`, `connectTikTok`, `connectYouTube`): no host
  profile is asked for.
- The three return addresses (`src/app/api/social/*/return/route.ts`): a person with a host
  profile lands on `/host#social` with the sentence, as today. A person with none lands on
  `/account#photo`, with a sentence only when something went wrong. The three `finish…Login`
  functions say whether the account was confirmed, beside their sentence.
- `removeSocialName` already serves anyone. A new action on the Account page calls it.

### 1b. A photo from a connected account, for anyone

- `src/lib/profiles/photo.ts`: the start and the finish of a try no longer ask for a host
  profile for a photo from a network. Nothing else of the three steps changes: the locks, the
  refusals, the comparison of the account at the finish.
- The sentences of `photo-words.ts` that say "on your page" or "another host" are reworded so
  that they are true for a customer too.

### 1c. "Use my YouTube photo"

- `src/lib/profiles/photo-rules.ts`: `youtube` is a photo network. Its pictures are fetched only
  from Google's picture servers (`ggpht.com`, `googleusercontent.com`), under the same guard as
  the others (https, no port, no name and password, no redirect, 5 MB, 8 seconds).
- `src/lib/profiles/youtube-photo.ts` (new): one request to YouTube's service, "the channel with
  this number", with Connect's key in a header and never in the address. The answer must be about
  the very number asked for. Its results are kept apart as for Instagram: a picture, no such
  channel, no picture, our own key refused or used up, anything else.
- `takePhoto` takes `instagram` or `youtube`. For YouTube the channel is asked for by the number
  on the person's confirmed entry; an entry without a number gives no photo.
- A refused key is written down for the founder's page "People" under a name of its own
  (`youtube_photo`), as Instagram's is.
- `youtubePhotoOn()`: "Connect your YouTube" is switched on **and** `YOUTUBE_API_KEY` is set.
- `drizzle/0124_photo_from_youtube.sql`: the two tables' list of networks takes `youtube`.

### 1d. The Account page

- `src/components/host-photo-part.tsx` becomes the photo part of everyone (`PhotoPart`): the
  photo, a button for each connected account that can give one, "Remove", the upload form. For a
  person with no host profile it also has the connect buttons, the one line about who sees the
  photo, and a small line for each connected account with "Remove". The Account page's own copy
  of the customer's part goes.
- A form button that sends the person back to the page they are on calls `revalidatePath` first
  (the lesson of pull request 412): "Use my … photo", and the account's "Remove".

### 1e. The Privacy Policy

A new version (dated the day of the merge). Section 2.3 says "anyone who connects an account",
not "a host"; that a connected account of someone who is not a host is shown to nobody; and that
a YouTube channel's public picture is fetched through YouTube API Services when the person asks
for it. The points for the lawyer are in `docs/for-the-lawyer.md`, section 78.

### How part 1 is checked

- Unit tests: the YouTube answer (a picture, another channel's number, no items, no picture,
  each kind of error); the allowed picture servers and their look-alikes; the sentences.
- `scripts/photo-check.ts`, new journeys with the networks pretended: a customer connects each
  network through the real return address and lands on the Account page; the account is on no
  page a host or a visitor can open; "Use my … photo" for each network as a customer; the photo
  goes when the account is removed or replaced; a host cannot connect an account a customer
  holds, and the other way round; a customer who becomes a host goes live at once with the
  account on his page; a YouTube photo as a host; the YouTube button is out of sight with the
  sign-in off, with no key, and for a channel without a number; a refused YouTube key is written
  down.
- `scripts/accounts-check.ts`, `youtube-sign-in-check.ts`, `posts-check.ts` once more: a host's
  connect is as it was, and a customer's connect opens no posts.
- A real try in a hidden browser on a private database, with the real checking service: a
  made-up customer with a made-up connected YouTube channel presses "Use my YouTube photo", with
  Google's one answer pretended and the picture really fetched from Google's server.

## Part 2: the phone apps (one pull request)

### 2a. The buttons

- The photo part the server sends (`photoOf` in `src/lib/app-door/hosting.ts`, `ownPhotoOf` in
  `account.ts`) is one function for everyone, and gains two fields: `youtube` and `tiktok`, each
  the button's words or nothing. The app reads each as "text or missing", so today's app works
  with an older server and an installed app ignores what it does not know.
- New steps under both photo addresses (`/api/app/hosting/photo/…`, `/api/app/account/photo/…`):
  `youtube` (the whole press, as `instagram`), and `tiktok` (below). The Account addresses take
  `instagram` too, for a customer.
- A customer with no connected account reads one line: connecting is done on the website, on the
  Account page.

### 2b. "Use my TikTok photo" from the app

TikTok's picture can only be had at a sign-in at TikTok (plan 33). On the website the browser
keeps a signed note in a cookie. The app's browser sheet has no cookie of ours. The plan of part
14b for *attaching* an account (a ticket, a secret, a link only the real app can open) is not
needed for the photo, for this reason:

**A sign-in for the photo attaches nothing. It only fetches the picture of an account that is
already connected to the very person who pressed the button, and only if TikTok says the
sign-in was that same account, by TikTok's own number.** So it does not matter whose browser
comes back: a link that was passed on to someone else gives nothing unless that someone signs in
as the account the starter already owns, and then the starter gets the photo they could have
taken themself.

The steps:

1. The app, signed in, sends `POST …/photo/tiktok`. The server starts the try exactly as the
   website does (`startPhotoTry`: every refusal a press can meet), and refuses an account that
   has no number from TikTok. It answers with TikTok's sign-in address. The value TikTok sends
   back (`state`) is the signed note itself: who, which try, until when (ten minutes), under a
   label of its own (`tiktok-photo-app`), so a website's note is never taken for it or the other
   way round.
2. The app opens that address in the phone's browser sheet (`openOutside`, as for Stripe).
3. TikTok sends the person to the one registered return address. With no cookie there, the
   address reads the note from `state`. No sign-in to the website is asked for or looked at. The
   try is taken up once (`takeUpTry`: a second request does nothing), TikTok is asked with the
   picture, and `finishTikTokTry` does the rest, unchanged: the same account by number, not
   another person's account, the fetch, the copy, the check, the finish.
4. The person lands on a fixed page of ours, `/photo/done`: the sentence if there is one (only
   when the photo did not change), and a button "Return to the Creator Blvd app". Back in the
   app, the photo screen reads the photo again.

### How part 2 is checked

- `scripts/app-account-check.ts` and `app-hosting-check.ts`: the new fields for a host and a
  customer, with each sign-in on and off; the `youtube` and `instagram` steps as a customer.
- `scripts/photo-check.ts`, the app's TikTok journey with TikTok pretended: the photo is taken;
  a return with another account; a note that was changed, out of date, or a website's; the same
  return twice; an account without a number is refused at the press; the return needs no
  sign-in and reads nobody's cookie; the account, the photo or the person changed meanwhile.
- A look on the Android test phone and the iPhone simulator: the buttons for a host and for a
  customer. TikTok's own screen cannot be walked (see below).

## What the founder has to do

Nothing changes for anyone until the sign-ins are set up (plan 106 lists the steps for each).
New with this plan, for the YouTube photo:

1. At Google (console.cloud.google.com, the project of "Sign in with Google"): "APIs &
   Services", "Credentials", "Create credentials", "API key". Restrict it to "YouTube Data API
   v3". ("YouTube Data API v3" itself is switched on in step 1 of plan 104.)
2. On the server (Render): set `YOUTUBE_API_KEY` to that key.

## What is not built, and why (kept up to date)

| What | Why not, and what would be needed |
|---|---|
| Connecting an account from inside the phone apps | Attaching an account needs a link only the real app can open, which needs the apps' identities at Apple and Google (plan 45, part 14b). The apps say that it is done on the website. Looked at again for this plan: only the photo's sign-in is safe without that link (part 2b says why). |
| Hosts seeing a customer's account name | Asked of the founder; not answered yet. |
| A real sign-in at Meta, TikTok or Google as a customer | None of the three is set up on this computer, and a sign-in needs a person's own password. The sign-ins themselves are unchanged; the check scripts pretend the networks. |
| A real answer from YouTube's service | No `YOUTUBE_API_KEY` exists yet. The request and the reading of the answer are tried against pretended answers shaped like Google's own page shows; the picture itself is fetched from Google's real server. |
| Taking the photo in the same press as connecting | Fable's choice 2 above. |
| A customer's accounts on the founder's page "People" | That page lists hosts' accounts. A customer's account is shown to nobody; it can be added when a reason comes up. |
| Fetching a newer picture by itself, or deleting a YouTube picture after 30 days | The person presses "Update", as plan 29 decided. YouTube's rules about stored data are with the lawyer (section 78). |
