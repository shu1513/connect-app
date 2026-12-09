# Plan 104: "Connect your YouTube": a channel is proven by signing in at Google

**Since plan 106 (9 December 2026):** signing in is the only way for every network, also while
"Connect your YouTube" is switched off. Where this plan says the code "is the way as before"
with the switch off, that is gone (`plans/106-sign-in-only.md`). A channel confirmed earlier
with a code still stays confirmed.

On 8 December 2026 the founder asked what Connect uses its YouTube key for. One of the answers
was: to read a host's channel description, where she has pasted a code, to prove the channel is
hers. The founder:

> "i thought that if Anna logs in with her google account which is also her Youtube account, that
> is how she verifies her Youtube. this whole changing the about text is terrible for
> verification"

Fable explained that "Sign in with Google" on Connect only tells Connect her name and email, that
a Google account can have no channel or several, and that Google answers "which channel does this
person own?" only when she allows one more permission on Google's screen. Asked for the best way
to prove a channel, Fable recommended exactly that. The founder: "let's do this way then instead
of the stupid changing about text thing". That is the go-ahead for this plan.

## The change, told with Anna

Anna is a host. On her Hosting page, under "Your social media accounts", there is a button
**"Connect your YouTube"**.

1. She presses it. Google's own screen opens. She picks her Google account. If she has several
   channels, Google asks which one.
2. Google asks her to allow Connect to "view your YouTube account". She allows it.
3. She is back on her Hosting page, which says "YouTube @anna is confirmed."

There is no code, and nothing to change on her channel. It is the same way a TikTok account is
proven on Connect today.

What Connect reads from Google is one answer: which channel she signed in as. From it Connect
keeps two things, the channel's lasting number and its @name. The permission is for reading only:
Connect cannot post, change or delete anything. Connect gets one key from Google that works for
less than an hour, uses it for that one question, and keeps it nowhere.

**Her videos.** If the founder has switched on "a host's new videos as posts" (plan 103), her new
YouTube videos appear on her Connect page from that moment, and the same message tells her so.
The slide to stop that is under the account, as before.

**While the button is on, the code is off for YouTube.** A YouTube name can no longer be typed in,
and a channel that was typed in earlier and never confirmed shows "Press "Connect your YouTube"
above to confirm this account." A channel that was confirmed with a code earlier stays confirmed.

**The phone apps** say what they say for TikTok: "A YouTube channel is confirmed by signing in at
Google. That is done on Connect's website for now, under "Hosting"." Signing in at an outside
company from inside the apps is not switched on for any network yet (plan 45, part 14b).

## What the founder has to do before it works

The button is off until the founder sets it on. Nothing changes for anyone until then.

At Google (console.cloud.google.com, the project that holds "Sign in with Google" for Connect):

1. **Switch on "YouTube Data API v3"** for the project ("APIs & Services", "Library").
2. **Add the return address** to the sign-in's keys ("Credentials", the "OAuth 2.0 Client ID" in
   use, "Authorized redirect URIs"): Connect's own address followed by
   `/api/social/youtube/return`, for example `https://connect.example/api/social/youtube/return`.
   For a try on this computer: `http://localhost:3215/api/social/youtube/return`.
3. **Add the permission** on the consent screen ("Data access" or "Scopes"):
   `https://www.googleapis.com/auth/youtube.readonly`. Google calls it "View your YouTube
   account" and counts it as "sensitive".
4. **Ask Google to verify the app** for that permission. Google wants the privacy policy's web
   address, a short video that shows the sign-in on Connect, and a written reason for the
   permission. It is free and takes some weeks. Until Google has said yes, only the people the
   founder lists as "test users" (up to 100) can pass Google's screen; everybody else is stopped
   there.

On Connect's server: set `YOUTUBE_SIGN_IN=on`. The two keys are the ones "Sign in with Google"
already uses (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`); no new key is needed.

**When to set it on.** After Google's yes. Before that, a host who is not on the founder's list of
test users would be stopped at Google with no other way to prove her channel, because the code is
off while the button is on.

**Press the button once yourself after setting it on.** If the return address (step 2) is missing
or misspelled, Google stops the host on its own page ("Error 400: redirect_uri_mismatch"). She
never comes back to Connect, so Connect cannot notice and nothing warns the founder.

What Connect can notice, it tells: if the service is not switched on (step 1), the keys are not
accepted or the daily allowance is used up, the host is told "We could not connect YouTube right
now. Please try again later.", and the founder's page "People" shows a red line that says where
to look.

## What is built

- `src/lib/profiles/youtube.ts`: the settings, the address at Google, the signed note that
  remembers who started, and reading Google's two answers.
- `src/lib/profiles/youtube-login.ts`: starting and finishing the sign-in.
- `src/app/api/social/youtube/return/route.ts`: where Google sends her back.
- `src/app/host/actions.ts` (`connectYouTube`) and the button on `src/app/host/page.tsx`.
- `src/lib/profiles/profiles.ts`: `confirmSocialByLogin` takes a YouTube channel too and opens
  her videos in the same step; `signInInstead` is the one place that says which networks are
  proven by signing in at this moment (TikTok, YouTube); the slide for her videos asks a channel
  that was confirmed with a code to sign in once.
- `src/lib/posts/sources.ts` (`sourceOfSignedInStep`): signing in again with the same channel
  keeps her posts and her slide as they are.
- `src/lib/app-door/hosting.ts` and the two addresses for accounts: the phone apps are told the
  same.
- The founder's page "People": a red line when Google refuses Connect's own set-up.
- `scripts/youtube-sign-in-check.ts`, and two more checks in `scripts/app-hosting-check.ts`.
- No change to the database.

## Which points are whose

The founder's: a channel is proven by signing in with Google, and this replaces the code in the
channel's description.

Fable's, not confirmed by the founder:

- **While the button is on, the code is off for YouTube**, as for TikTok. (The other way would be
  both side by side, as for Instagram. The founder's words were "instead of".)
- **A setting of its own switches it on** (`YOUTUBE_SIGN_IN=on`). The keys of "Sign in with
  Google" are there already and say nothing about whether Google's side is ready.
- **The same keys as "Sign in with Google"**, not a second pair.
- **Google always asks which account** ("select_account"), so that it does not quietly take the
  account the browser happens to be signed in to.
- **The key from Google is not handed back to be cancelled.** At Google that would take back
  everything she has allowed Connect, "Sign in with Google" included. The key stops working by
  itself within the hour and is kept nowhere. The line "Connect" stays in her Google account's
  list of apps with access until she removes it there.
- **A channel whose @name is not 3 to 30 English letters, digits, dots, dashes and underscores is
  not taken**, and she is asked to write to us. Connect's own rule for a YouTube name is that, and
  the link to her channel is built from the name.
- **Signing in again with the same channel changes nothing about her videos**: her posts stay,
  and a slide she switched off stays off.
- **A channel confirmed earlier with a code stays confirmed.** Its videos can be switched on only
  after she has signed in once, because Connect holds no lasting number for it.
- **Ten minutes** to finish at Google, as for TikTok.

## What is not built, and why (kept up to date)

| What | Why not, and what would be needed |
|---|---|
| A real sign-in at Google from start to end | Google refuses the return address of this computer ("Error 400: redirect_uri_mismatch", seen for real on 8 December 2026) until the founder has added it (step 2 above). Everything up to Google's screen, and Connect's side of the return with one real question to Google, was tried for real; Google's two good answers are pretended. Once step 2 is done for `http://localhost:3215`, the try takes a few minutes. |
| The sign-in inside the phone apps | Signing in at an outside company from the apps is not switched on for any network (plan 45, part 14b): it needs Connect's real address and the apps' identities at Apple and Google. The apps say that it is done on the website. |
| Removing the code way for YouTube from the code | It is still what works while the button is off, which is until Google has verified the app. It can go once the button has been on for a while. |
| Dropping the checks of a video (public, playable elsewhere, made for kids, adults only) and the daily re-check, so that posts need no YouTube key | The founder said on 8 December 2026 "we don't need these 2", and then "Drop them". Built as plan 105 (`plans/105-posts-without-a-key.md`). |
| A host with a channel whose @name is in another alphabet | Connect's rule for a YouTube name, and the link built from it, would have to take such names. Not asked for. |
| Both ways side by side for YouTube, as for Instagram | See "Which points are whose". One more setting would do it. |

## What Astra found in the code (8 December 2026)

Seven points. Six were taken, one in part.

Taken:

1. **An older kind of channel address was taken as the @name.** Google can put an address
   without "@" where the @name stands. Connect would have kept it as her @name, built the link
   to her channel from it, and held that name against other hosts. Now only a value that starts
   with "@" is an @name.
2. **A channel whose videos already show for another host.** Anna proved a channel with a code;
   the channel changed hands and got a new @name; Bea signs in with it. Bea's own older videos
   were removed and the channel's videos stayed with Anna. Now the whole step is given up and
   Bea is told to write to us.
3. **A return address from Google that names no permissions** stopped her at once. Now the
   answer that comes with Google's key decides. (Fable had changed this while Astra was reading.)
4. **A YouTube line that waits for the founder, on a server that could by now read the code
   itself,** told her to put the code in and gave her no button. It now tells her to press
   "Connect your YouTube".
5. **Signing in again while the founder has posts switched off** told her that her videos will
   appear, because her own slide still stood on "on". The founder's switch is asked now.
6. **Google's own answer for "this account has no channel"** (one of two shapes) was read as a
   key that was not accepted. It now gives the sentence about choosing the right account.
7. **The plan promised a warning for a missing return address.** Connect cannot notice that one.
   The plan and the founder's red line say so now.

Not taken, from point 4: a YouTube line that was already waiting for the founder when the button
was switched on can still be confirmed by the founder by hand. That is how it is for TikTok
(plan 18), such a confirmation does not count for a page going live, and the line leaves the
founder's list when she signs in.

Astra read as sound: the note in the browser, the random value, the person check and the
cookie's flags (the same protections as TikTok's), what is rolled back when the account's own
rules refuse, the lock order in the slide's new branch, what the phone apps are sent, and that
a refused sign-in uses up none of her checks of a code.

## What CodeRabbit found (8 December 2026)

Two points, both taken:

1. **The slide and a sign-in at the same moment.** She moves the slide for her videos to "on"
   while, in another tab, her sign-in at Google finishes. The slide's step had seen no source,
   and then replaced the one the sign-in had just opened, with any posts made meanwhile. It now
   looks once more with her profile locked, and only moves the slide when a source is there.
2. **The return address in the development log.** While developing, the framework prints the
   address of every request. The address Google sends her back to holds a one-time code. It is
   now left out of that log, as TikTok's and Meta's are.

