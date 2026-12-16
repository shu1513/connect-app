# Plan 129: customers connect their accounts, a photo from YouTube, and the TikTok photo in the apps

**Status:** both parts are built: part 1 (the website, pull request 417) and part 2 (the phone
apps, the pull request after it). Written 15 December
2026 by Fable, from the code on `main` after pull request 413. Astra read the plan before
building; what was taken from it is under "Astra's read of the plan".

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
  `/account#photo`, with a sentence only when something went wrong: the three `finish…Login`
  functions take a flag `quiet` and then say nothing when the account was confirmed.
- `switchVideos` and `chooseHeading` do nothing for a person with no host profile (rule 7; only a
  host has a page). A customer is also refused a channel whose videos are shown for someone else
  (`sourceIsAnothers` in `src/lib/posts/sources.ts`), so the rule "one owner" has no gap.
- The form for becoming a host says, to someone who has connected an account: "The accounts you
  have connected and your photo will be shown on your page." (rule 6), on the website and in the
  apps' form.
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
- `drizzle/0123_photo_from_youtube.sql`: the two tables' list of networks takes `youtube`.
- A press while YouTube is switched off, or with no key, starts nothing and uses up no try.
  Google's "allowance used up" is told apart from "our key is refused": only the second is
  written down for the founder.
- Google offers three sizes of a channel's picture: 800, 240 and 88 pixels. The largest there is
  is taken. The smallest is below Connect's 100 pixels and gets the honest "too small" sentence.

### 1d. The Account page

- `src/components/host-photo-part.tsx` becomes the photo part of everyone (`PhotoPart`): the
  photo, a button for each connected account that can give one, "Remove", the upload form. For a
  person with no host profile it also has the connect buttons, the one line about who sees the
  photo, and a small line for each connected account with "Remove". The Account page's own copy
  of the customer's part goes.
- A form button that sends the person back to the page they are on calls `revalidatePath` first
  (the lesson of pull request 412): "Use my … photo", and the account's "Remove".

### 1e. The Privacy Policy

A new version, a draft like the others, dated 16 December 2026
(`src/legal/documents/privacy-policy/2026-12-16.ts`). Sections 2.1 and 2.3 say that anyone can
connect an account; that a connected account of someone who is not a host is not shown to other
users, and that staff can see it; that it is shown on the host page once the person becomes a
host; and that a YouTube channel's public picture is fetched through YouTube API Services when
the person asks for it. Section 3 has the purpose, 4.3 names Meta and TikTok beside Google, 9.1
says an account can be removed. The points for the lawyer are in `docs/for-the-lawyer.md`,
section 78.

### How part 1 is checked

- Unit tests: the YouTube answer (a picture, another channel's number, no items, no picture,
  each kind of error); the allowed picture servers and their look-alikes; the sentences.
- `scripts/photo-check.ts`, journey 15, with the networks pretended: a customer connects
  Instagram and YouTube and takes each one's picture; who is handed the photo; a refused picture;
  a host cannot connect an account a customer holds, and the other way round; no heading for a
  customer; a paused customer; the photo goes when the account is removed or replaced; an
  uploaded photo stays; a customer who becomes a host goes live at once with the account on her
  page; a YouTube photo as a host; an answer about another channel; a picture server that is not
  Google's; a refused key and a used-up allowance; no key; a channel without a number.
- `scripts/accounts-check.ts`, `youtube-sign-in-check.ts`, `app-sign-in-check.ts`, `posts-check.ts`:
  a person with no host profile connects through each network's real return address (the network
  pretended); a customer's connect opens no videos and the slide does nothing for him; a customer
  cannot connect a channel whose videos are shown for someone else; a host's connect is as it was.
- A real try in the browser on a private database: the Account page as a customer with no
  account, with a connected channel, and after "Remove". One real press with a made-up key
  (Google really refuses it: the right sentence, and the founder's warning written). One press
  with Google's one answer stood in for and everything after it real: the picture fetched from
  Google's own picture server and passed by the real checking service.

Not tried, and why: the three sign-ins themselves as a customer, at Meta, TikTok and Google. None
of them is set up on this computer and each needs a person's own password. The sign-ins are the
same code a host uses; only what happens after them changed.

## Part 2: the phone apps (one pull request)

### 2a. The buttons

- The photo part the server sends (`photoOf` in `src/lib/app-door/hosting.ts`, `ownPhotoOf` in
  `account.ts`) is one function for everyone, and gains two fields: `youtube` and `tiktok`, each
  the button's words or nothing. The app reads each as "text or missing", so today's app works
  with an older server and an installed app ignores what it does not know.
- One set of addresses, the one the app already uses for the Instagram photo
  (`/api/app/hosting/photo/…`): it serves any active person, a customer too, and gains `youtube`
  (the whole press, as `instagram`) and `tiktok` (below). No second set is made.
- A customer with no connected account reads one line while a sign-in is set up: "To use your
  Instagram, TikTok or YouTube picture, connect the account on Creator Blvd's website first, on
  your Account page."
- An app installed before this change knows no TikTok button. For it the server keeps sending
  the old line that the TikTok picture is taken on the website; the new app leaves that line out
  when it shows the button.
- The app's Account screen and Hosting screens draw the same photo part (`photoOf` in
  `src/lib/app-door/hosting.ts`), as the website does since part 1.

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
   back (`state`) is the signed note itself: which try and until when (ten minutes), under a
   label of its own (`tiktok-photo-app`), so a website's note is never taken for it or the other
   way round. It does not carry the person: who it is, is read from the try.
2. The app opens that address in the phone's browser sheet, and never in the phone's ordinary
   browser: the app has to know when the page is closed.
3. TikTok sends the person to the one registered return address. With no cookie there, the
   address reads the note from `state`, before it looks at any cookie of the website. No sign-in
   to the website is asked for or looked at. The
   try is taken up once (`takeUpTry`: a second request does nothing), TikTok is asked with the
   picture, and `finishTikTokTry` does the rest, unchanged: the same account by number, not
   another person's account, the fetch, the copy, the check, the finish.
4. The person lands on a fixed page of ours, `/photo/done`, which says only "Return to the
   Creator Blvd app". It carries no result: whoever holds the link learns nothing from it. Back
   in the app (it notices coming to the front again), the photo screen reads the photo again and
   asks the server, signed in, what the try's sentence is (`…/photo/tiktok-done`, with the try's
   id; a try that is someone else's says nothing). A photo that was taken says nothing.
5. If the person closes TikTok's page without finishing, that same question ends the try, so the
   next press can start at once, and the app says "You did not finish at TikTok. Nothing was
   changed."
6. When the app asks. Ben may leave for a moment to read a code TikTok sent him, and that must
   not end his try. So the app asks only when TikTok's page has been closed. On an Android phone
   TikTok's page is opened on top of the app, in the app's own window: coming back through the
   list of open apps shows TikTok's page again, and the app is in front only once that page is
   closed. (Coming back by the app's icon makes Android close TikTok's page, and the try ends
   with it.) An iPhone's sheet is part of the app, and there the app asks when the sheet is
   closed. The app remembers the try together with who pressed the button, never asks about it
   under another person's sign-in, and keeps it until the server has said how it ended: with no
   connection it asks again on the next visit, and while the picture is still being fetched or
   checked it asks again every four seconds, for two minutes at most, and says nothing
   meanwhile.

The app opens only an address that is TikTok's own sign-in page (`isTikTokSignInPage`), whatever
the server's answer says. An account from the days of a code has no number from TikTok: for it
the app keeps the line that this is done on the website.

### How part 2 is checked

- `scripts/app-account-check.ts` and `app-hosting-check.ts`: the new fields for a customer, with
  no account and with accounts connected; the `youtube`, `instagram` and `tiktok` steps as a
  customer; a question about a try that is not hers.
- `scripts/photo-check.ts`, journey 16, with TikTok pretended: the photo is taken with no cookie
  and no sign-in; nothing is said; the same return twice; a link passed on to someone else; a
  note that was changed, out of date, or a website's; TikTok's page closed, "Cancel", a
  permission left off, a refused picture; an account without a number; a paused account.
- Unit tests: the app's note (`login-note.test.ts`), the app's own rules (which page it opens).
- The return address and the page `/photo/done` on a running server, with nobody signed in: no
  cookie is read or set, and the page shows no result and no top bar.
- A look on the Android test phone, as a customer (15 December 2026): the photo screen with the
  photo from YouTube and "Update"; a press of "Update" (the question about the check, then the
  server's sentence); "Use my TikTok photo" opens TikTok's real sign-in page in the browser
  sheet; closing that page, with its own cross and with the phone's Back key, ends the try and
  the app says "You did not finish at TikTok. Nothing was changed."; the next press starts at
  once. After CodeRabbit's points, once more: TikTok's page sits in the app's own window;
  leaving for the home screen and coming back through the list of open apps shows TikTok's page
  again with the try still open; coming back by the app's icon closes the page and ends the
  try; closing the page ends it with the sentence. Not looked at: a host's screen on the phone (it is the same screen), and the iPhone
  (see "What is not built").

## Astra's read of the plan (15 December 2026)

Astra (gpt-6.3-astra) read the plan before anything was built and said "ready with changes".
Taken, all of it small:

- The app's page after TikTok shows no result, and the note in `state` carries the try and not the
  person (part 2b above).
- A customer can switch on no videos and choose no heading; a customer cannot connect a channel
  whose videos are shown for someone else (1a).
- The app's existing photo address serves everyone; no second set (2a).
- The form for becoming a host says that connected accounts and the photo will be shown (1a), and
  a customer with a connected account who applies reads "Your host profile is saved.", not "it
  goes live once you connect an account".
- The Privacy Policy says "not shown to other users" and that staff can see it, never "nobody".
- YouTube: no try spent while it is off, a used-up allowance told apart from a refused key, the
  warning on the founder's page, a sentence of its own for "no picture" (1c).
- The connected accounts stay in view, with "Remove", beside a photo the founder has locked.
- Sentences and return addresses that took a host for granted.

Not taken: fetching a kept YouTube picture again every 30 days by itself. YouTube's rule about
stored data is a point for the lawyer (section 78), and no refresh system is built on a guess.

## Astra's read of the code, part 1 (15 December 2026)

Nine points, verdict "not ready". Fable decided which to take.

Taken:

- **Staff can take a connected account off a customer too.** Ben connects a channel, later gives
  it to Anna and stops using Creator Blvd. Anna cannot connect it, because an account belongs to
  one person, and until now staff could only take accounts off hosts. The founder's page "People"
  now lists "Accounts connected by people who do not host" with the same button; Ben gets an
  email that speaks of his account, not of a host page.
- Google has four words for "allowance used up", not two; all four are now read as "try later"
  and none as a refused key.
- The Privacy Policy said "we keep only a square" of every photo; that is true of an upload only
  (a picture from an account is kept whole). It now also says that a photo kept for a report
  keeps the list of the person's connected accounts.
- The Hosting page told someone who had connected an account as a customer that he still had to
  connect one.
- A form button now always tells the page it changed, also when there is a sentence.
- The founder's page said "hosts" where it now means "people", and named two networks for three.

A second, short read of the fixes found one more thing, taken: the founder's page said "was
emailed" also when the person's account was closed and no email went out. It now says which.
Verdict then: "ready with changes".

Not taken, and why:

- *"A customer's sign-in could switch on videos without a sentence"*: only if he becomes a host
  in another tab in the few thousandths of a second between two steps of the same return. He
  would still read "is confirmed" on his next visit of the Hosting page, where the slide stands.
- *"The warning on the host form can be missed"*: only if he opens the form, connects an account
  in another tab, and then sends the first form. Showing the sentence to every applicant would
  put words in front of people it is not true for. Left as it is; question 7 for the lawyer asks
  whether the one sentence is enough notice at all.
- *"The refusal tells a second person that someone holds the account"*: kept. The person who
  reads it has just signed in as that account, so it is theirs to know, and "write to us" is how
  they get it back. Question 6 for the lawyer.
- *"The policy still speaks of X and of a code"*: older accounts proven that way are still kept,
  and the wording was not this change's.

## CodeRabbit's read, part 1 (15 December 2026)

CodeRabbit read pull request 417 and made four points, all marked minor. Three were taken:

- **"Nothing was changed" could be said after an account was removed.** Ben presses "Remove"
  beside his Instagram account. The account is taken away, and then the page looks once more
  whether his photo went with it. Had that second look failed, Ben would have read "Something
  went wrong. Nothing was changed." though his account was gone. Now a failed second look only
  leaves the sentence about the photo out.
- **Where a person lands after signing in.** Ben starts "Connect your YouTube" on his Account
  page and, while Google is answering, sends the host form in another tab. He used to land on
  his Account page, which by then (he is a host) no longer lists his accounts. Now the place
  is decided after the sign-in: he lands on the Hosting page, where the channel is listed. (The
  sentence "Your YouTube channel is confirmed" is still left out for him that one time. That
  is the part of Astra's earlier point that stays not taken.)
- **A missing check.** No check sent a signed-in person with no host profile through the three
  return addresses. Now each of the three has one: back in the photo part of the Account page,
  the note removed, nothing saved.

One was not taken:

- **A clash between the database change and a photo being saved at the same moment.** The
  change to the database touches two tables in one go. Should Anna be saving a photo in that
  same instant, the database stops one of the two. Either Anna reads "try again", or that
  deploy stops and the old version keeps running until the next deploy. Nothing is lost
  either way, it needs an exact coincidence, earlier changes of this kind (0102, 0119, 0120,
  0122) are built the same way, and avoiding it would mean a way of updating the database
  that this project does not have. Left as it is.

After these changes the checks ran again (`accounts-check`, `youtube-sign-in-check`,
`photo-check`, the unit tests), and so did the real press: the picture fetched from Google's
picture server, checked by the real checking service, shown.

## Astra's read of the code, part 2 (15 December 2026)

Astra read the apps part and said "ready with changes", with six points. Five were taken:

- **Reading a code from TikTok must not end the try.** Ben, on an iPhone, leaves the app to read
  the code TikTok texted him. Coming back used to close TikTok's page and end his try. Now only
  closing the page, or the link on the last page, does.
- **Never the phone's ordinary browser.** Had the iPhone opened TikTok there, the app would have
  asked about the try before Ben had signed in. The app now opens the sheet only.
- **Whose try it is.** The app keeps who pressed the button beside the try, and does not ask
  about it when someone else has signed in on the phone since. (The server already told nobody
  else anything.)
- **No connection when TikTok's page is closed.** The app used to forget the try before the
  server had answered, and Ben could then be held up for two minutes. It keeps the try until the
  server has answered.
- **Apps installed before this change** keep their line about the website (2a).

One was not taken:

- *"The page `/photo/done` can renew a website sign-in."* Every page of the website asks, a few
  times a day, to keep the sign-in of the browser it is shown in. Should that browser be signed
  in to the website, it is that browser's own person whose sign-in is kept, as on any page. The
  page itself reads nothing about anyone and shows no result.

## CodeRabbit's read, part 2 (15 December 2026)

CodeRabbit had used up its free reviews when pull request 418 was opened, so Fable read the
whole change once more by itself (nothing found), waited for the limit to end, and asked again.
CodeRabbit then made six points, all marked minor. Five were taken:

- **On Android, coming back from another app could end a try too early.** TikTok's page used to
  open in a window of its own. Ben leaves to read TikTok's code, comes back to the app instead
  of to that window, the app ends his try, and his sign-in at TikTok then gives no photo. Now
  the page opens in the app's own window (step 6 of part 2b). Tried on the Android test phone.
- **A photo that is still being checked.** Ben closes the last page while the picture is still
  being checked. The app used to say "still under way" and never ask again. Now it asks every
  four seconds until it is told how the try ended, and says nothing meanwhile.
- **The second photo screen could stay on "Loading".** The link on the last page can open the
  other of the two photo screens while the first is asking about the try. The second one now
  gets the same answer and reads its page in any case.
- **"Connect the account first" to someone who has connected one.** Ben has connected only a
  YouTube channel, and the YouTube photo is switched off. He read that he should connect an
  account first. The line is now only for someone who has connected none.
- **The check's clean-up** of the connected accounts it makes now also runs when the check
  stops half-way.

One was not taken:

- *"The app does not say when a refused picture also took the saved photo down."* That happens
  only when the very picture Ben already has as his photo is refused on a later press. On the
  website he then reads "It is the photo you had, so it was taken down." In the app he reads
  "That photo did not pass the check. Please use another photo." and sees that his photo is
  gone. Saying the longer sentence would need one more thing kept with every try, in the
  database. Left for now; written under "What is not built".

After these changes the checks ran again (`photo-check` with two new checks, `app-account-check`
with one, `app-hosting-check`, the unit tests of the website and of the apps), and so did the
real press for the YouTube photo.

## What the founder has to do

Nothing changes for anyone until the sign-ins are set up (plan 106 lists the steps for each).
New with this plan, for the YouTube photo:

1. At Google (console.cloud.google.com, the project of "Sign in with Google"): "APIs &
   Services", "Credentials", "Create credentials", "API key". Restrict it to "YouTube Data API
   v3". ("YouTube Data API v3" itself is switched on in step 1 of plan 104.)
2. On the server (Render): set `YOUTUBE_API_KEY` to that key.

For Instagram, a reminder of what plan 106 already lists: the buttons need both the sign-in
(Meta's approval of the app) and the reading key (`INSTAGRAM_CHECK_TOKEN`,
`INSTAGRAM_CHECK_ACCOUNT_ID`). With only one of them a customer sees no Instagram button.

## What is not built, and why (kept up to date)

| What | Why not, and what would be needed |
|---|---|
| Connecting an account from inside the phone apps | Attaching an account needs a link only the real app can open, which needs the apps' identities at Apple and Google (plan 45, part 14b). The apps say that it is done on the website. Looked at again for this plan: only the photo's sign-in is safe without that link (part 2b says why). |
| Hosts seeing a customer's account name | Asked of the founder; not answered yet. |
| A real sign-in at Meta, TikTok or Google as a customer | None of the three is set up on this computer, and a sign-in needs a person's own password. The sign-ins themselves are unchanged; the check scripts pretend the networks. |
| A real answer from YouTube's service | No `YOUTUBE_API_KEY` exists yet. The request and the reading of the answer are tried against pretended answers shaped like Google's own page shows; the picture itself is fetched from Google's real server. |
| Taking the photo in the same press as connecting | Fable's choice 2 above. |
| A box that makes a new host choose which connected accounts to show | One sentence on the form says they will all be shown. Whether that is enough is with the lawyer (section 78, question 7). |
| Fetching a newer picture by itself, or deleting a YouTube picture after 30 days | The person presses "Update", as plan 29 decided. YouTube's rules about stored data are with the lawyer (section 78). |
| Connect buttons on a host's Account page | A host connects on her Hosting page, where her accounts are listed with their slides. Her Account page has her photo part, with the new YouTube button. |
| A look on the iPhone | The iPhone simulator could not be started on 15 December 2026: Xcode on this Mac asks to be opened once to finish installing its parts, which only the founder can do. The iPhone's part differs from Android's in one place (when the app asks about the try, part 2b, step 6), and that place is tried by nobody yet. |
| In the app, the longer sentence when a refused TikTok picture was the photo the person had | The app's sentence is rebuilt from what is kept about the try, and "the saved photo was taken down" is not kept there. It would need a new field in the database. The person reads the short sentence and sees the photo gone. |
| A real sign-in at TikTok from the app | TikTok's page opens, but signing in needs a person's own password and Connect's TikTok keys, which are not set up here. Everything after TikTok's answer is tried with TikTok pretended (`photo-check`, journey 16). |
