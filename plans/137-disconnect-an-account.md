# Plan 137: "Disconnect" a connected account, in the phone apps too

**Status:** written and built on 16 December 2026 by Fable, from the code on `main` after pull
request 441. Website and phone apps in one change.

## What the founder asked

The founder asked whether a person can link and also unlink their Instagram, TikTok or YouTube
account, and then whether a customer can do it in the phone apps too. The answer was no: a
customer could take a connected account away only on the website (plan 129), and a host in both
places (plan 106).

About the question the app would ask before it takes an account away, the founder said (16
December 2026): **"'Remove this account?' sounds confusing. so maybe 'Unlink instagram?' is
better."** Asked which word to use and whether the website and the host's screen should say the
same, the founder said: **"do what you think is the best, for the mobile app too"**.

**Changed later the same day (16 December 2026): the word is "Unlink", not "Disconnect".** Read
"Unlink" wherever this plan says "Disconnect". What else changed that day is in the section
"Later the same day" at the end.

## For the founder: what changes

Ben is a customer. He connected his Instagram account "ben.bakes" on the website, to use its
picture as his photo.

- **In the phone app,** Ben opens "Your photo" from his Account screen. Under his photo he now
  reads "Instagram @ben.bakes" with a button **"Disconnect"**. He presses it. The app asks
  **"Disconnect Instagram?"** with "Instagram @ben.bakes" under it, and two answers: "Not now"
  and "Disconnect". He presses "Disconnect", and the account's line is gone.
- If Ben's photo came from that Instagram account, the photo goes with it, and the app says:
  "Your photo came from that account, so it was removed too." Otherwise the app says nothing.
- From then on no host sees "Instagram @ben.bakes" beside Ben's name.
- **On the website,** the link beside Ben's account read "Remove". It now reads "Disconnect".
  Two links on that part of the page had the same word, one for the photo and one for the
  account; now they differ.
- **Anna is a host.** On her Hosting page and on her accounts screen in the app, the button
  beside each account also reads "Disconnect" now, and the app's question reads "Disconnect
  Instagram?" in place of "Remove this account from your profile?". Her rule is unchanged: while
  her page is live she cannot disconnect her last confirmed account.
- Connecting an account is still done on the website, for a customer as for a host.

## The rules

1. **One word: "Disconnect".** It is the opposite of the button that adds an account ("Connect
   your Instagram"). "Remove this account?" could be read as closing one's whole account, or as
   deleting the Instagram account itself.
2. **The app asks first, and names the network:** "Disconnect Instagram?", "Disconnect
   TikTok?", "Disconnect YouTube?". The account stands under the question.
3. **What disconnecting does is unchanged** (plans 29, 103, 106, 129, 132): the account is no
   longer kept, a photo taken from it goes with it, and for a host so do the posts made from its
   videos.
4. **A paused account** is offered no "Disconnect" in the app, and one sent anyway is refused, as
   every step on the photo screen is.
5. **Beside a photo Creator Blvd locked,** the connected accounts are still listed with
   "Disconnect", as on the website. The app's Account screen has no button to the photo screen
   for a locked photo; while such a person still has a connected account, it has one that reads
   "Your connected accounts".

## Whose decision each point is

The founder's: that "Remove this account?" is confusing and the question should name the
network; that the phone apps get it too.

Mine, not put to the founder one by one ("do what you think is the best"):

- "Disconnect", not "Unlink": one word for the same thing in both directions.
- The other answer in the app's question is "Not now", the word every such question in the apps
  already uses (I had said "Cancel" to the founder).
- The website still asks nothing before it disconnects: one press, as before. Only its word
  changed.
- The sentences said afterwards are unchanged: to a host "That account is no longer on your
  profile.", to a customer nothing, or the sentence about the photo.
- The legal texts are unchanged. The Privacy Policy says "You can remove a social account you
  connected", which is still true, and a new version would make everyone accept once more.

## How it is built

- `src/lib/profiles/hosting-words.ts`: `ACCOUNT_WORDS.remove` is "Disconnect" (the key keeps its
  name, because installed apps look for it); new `disconnectAsk(network)` and `photoWentToo`.
- `src/lib/profiles/disconnect.ts`, new: `disconnectOwn(userId, id)`, the step the website's
  Account page did by itself until now. The website's action (`removeConnected`) and the app's
  new address both call it.
- `POST /api/app/account/accounts/[id]/disconnect`, new: for an account that is not paused. An
  id that is not the person's own takes nothing away and is answered the same as one that did.
- `src/lib/app-door/types.ts`: the photo part gets `accounts` (id, name, the button's word, the
  question), and a host's account line gets `ask`. Both may be missing: an older server sends
  neither, and the app then draws no list, or asks "Disconnect?" with the button's word.
- `mobile/src/ui/photo-screen.tsx`: the list under the photo, on the screen opened from the
  Account screen. `mobile/src/app/hosting/accounts.tsx`: the new question.
- An app from before this plan shows a host "Disconnect" on the button (the word is the
  server's) and still asks its old question. It shows a customer no list, as before.

## How it was checked

- Unit tests: the words to the letter; the app takes an answer with the list, with an empty
  list, and with none, and refuses one whose line is not whole.
- `scripts/app-account-check.ts`, on a private database with the website running on it: the
  list as the website writes it; signed out, a wrong id, another person's id; "Disconnect" with
  and without a photo from that account; beside a locked photo; a paused account.
- The phone app's bundle was built (`expo export`).

## What the review found

Astra (GPT-6.3 Astra, high effort) read the first commit and gave three points.

- **Taken: a customer with a locked photo could not reach "Disconnect" in the app.** The Account
  screen had no button to the photo screen for a locked photo, so rule 5 was true on the server
  and useless on the phone. The button "Your connected accounts" is the fix.
- **Taken: no check that an approved host's last confirmed account is refused at the new
  address.** The rule held; the check script now proves it.
- **Not taken: a stale list.** Ben replaces his Instagram account with another one on the
  website while the app still shows the old name; "Disconnect" in the app then takes the new one
  away, because a replaced account keeps its line. The website's own button and the host's
  screen have always behaved the same way, the question names the network that goes, and Ben can
  connect again. Guarding it would need the account's name sent along and compared, for every
  screen, which is more than was asked.

## What is not built, and why (kept up to date)

- **Connecting an account inside the phone apps.** It needs a link only the real app can open,
  which needs the apps' identities at Apple and Google (plan 45, part 14b). Until then the apps
  say that connecting is done on the website.
- **A question before disconnecting on the website.** Not asked for; the website's button always
  worked at one press.

## Later the same day: "Unlink", small text in place of buttons, less text

The founder looked at pictures of the phone app and said, one after the other (16 December 2026):

- "I think 'Remove' and 'disconnect' buttons are way too big. I don't want the buttons to be so
  big as if they are encouraging people to disconnect or remove (also the remove button is
  longer than anything else which is strange). so maybe just a clickable text."
- "instead of 'Disconnect', I like 'Unlink' better / we can remove the text in the picture. also
  I don't think that we need 'taken Dec 16, 2:39PM PST' and the 'From Tiktok...' and 'Remove'
  can be on the right of the photo"
- About the paragraph on a host's accounts screen in the app: "this is way too much text. also
  the part where 'You connect an account on Creator Blvd...see your password' is probably not
  necessary. check"

**What Ben sees now, in the app.** On "Your photo" there is no sentence above his photo. Beside
the photo, to its right, he reads "From TikTok @ben.bakes." and under that "Remove", as small
grey underlined text. Under the upload box each connected account is one line: "YouTube
@benbakes" and, at the right end, "Unlink" as the same small text. Pressing it asks "Unlink
YouTube?" with "Not now" and "Unlink".

**What Anna, a host, sees now, in the app.** Her accounts screen starts with one line: "You
connect an account on Creator Blvd's website, under "Hosting"." (Or, while no sign-in is set
up: "Connecting an account is not possible at the moment. Please try again later, or write to
us.") In each account's box "Unlink" is small underlined text, not a button.

**On the website** the link reads "Unlink", and the line beside the photo has no date.

**Whose decision each point is.**

- The founder's: "Unlink"; small clickable text in place of the two buttons; no sentence above
  the photo in the app; no date; the words and "Remove" to the right of the photo; the host's
  paragraph is too long and its middle part is not needed.
- Fable's: the text is grey, not red, and underlined; the place a finger can touch stays 44
  points high. A photo the person uploaded has no words beside it at all (it read "Uploaded" and
  a date). The date went from the website too, so both match. On the host's screen the whole
  paragraph went, not only its middle, together with the three lines "… is done on Creator
  Blvd's website for now" and the paragraph about Instagram account kinds: one line says where
  an account is connected, and the rest is said on the website, where it is done.
- Fable's, and against the letter of "we can remove the text": **the sentence "Hosts you ask for
  a call see your photo and your connected accounts beside your name, and so do hosts you
  follow." stays on the website.** It is how Ben is told that hosts see his account's name, and
  whether that is enough notice is question 1 of section 82 in `docs/for-the-lawyer.md`. He can
  connect an account only on the website, so he still reads it before he connects. Told to the
  founder.

**How it is built.** `QuietLink` in `mobile/src/ui/pieces.tsx` (small underlined words, a
touch place 44 points high) is used in `mobile/src/ui/photo-screen.tsx` and
`mobile/src/app/hosting/accounts.tsx`. The words come from the server as before:
`ACCOUNT_WORDS.remove` is "Unlink", `disconnectAsk` gives "Unlink Instagram?", `introApp` is
the one line. `photoOf` in `src/lib/app-door/hosting.ts` sends an empty `intro` and a `from`
without a date (empty for an uploaded photo); `accountsOf` sends the one line and an empty
`elsewhere`. The keys and the address (`…/disconnect`) keep their names. The website's photo
part (`src/components/photo-part.tsx`) writes no date.

**How it was checked.** Types, style check and tests of the website and of the app.
`scripts/app-account-check.ts`, `scripts/app-hosting-check.ts` and `scripts/photo-check.ts`
against a test website on a private database. Looked at on the iPhone simulator as a customer
and as a host, and on the Android test phone as a customer, and the question pressed in each
place. Not looked at: the website's page in a browser, and the host's screen on Android.

**Not built, and why.**

- The website still has no question before it unlinks, and its account line was already a
  small link: nothing to make quieter there.
- The paragraphs under the website's three "Connect your …" buttons are unchanged. The founder
  spoke about the app's screen.
- The old sentences `PHOTO_WORDS.whoSees…` stay in the code: the website uses them.

