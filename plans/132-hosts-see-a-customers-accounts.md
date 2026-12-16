# Plan 132: hosts see a customer's connected accounts

**Status:** written 16 December 2026 by Fable, from the code on `main` after pull request 418.

## What the founder asked for

Plan 129 let a customer connect an Instagram, TikTok or YouTube account and use its picture as
the photo. It asked the founder one question: is the account used only for the photo, or do
hosts also see the customer's account name? Until the answer it was built as "only for the
photo, shown to nobody".

The founder's answer (15 December 2026): **"Hosts see the name."**

## For the founder: what changes

Ben is a customer and has connected his Instagram account "ben.bakes". Anna is a host.

- When Ben asks Anna for a call, Anna sees "Instagram @ben.bakes" right under Ben's name,
  beside his photo. It is a link that opens Ben's Instagram account. So Anna knows who is asking
  before she accepts.
- Anna sees it in the same places where she sees Ben's photo today: on her list of requests, in
  the box of "call now" requests, on the page of one booking, on Ben's card when she keeps a
  time for him, on her list of followers (if Ben follows her), and in the details of a coming
  call on her home page and calendar.
- If Ben has connected several accounts, they stand one under the other, as on a host's page.
- Nobody else sees it: not other customers, not the search, no public page.
- Ben is told in the one sentence above his photo. It read "Hosts you ask for a call see your
  photo beside your name, and so do hosts you follow." It now reads: **"Hosts you ask for a call
  see your photo and your connected accounts beside your name, and so do hosts you follow."**
- If Ben does not want an account shown, he removes it ("Remove" beside the account). A photo
  taken from it goes with it, as before.

## The rules

1. **Who sees it: the very rule of the photo** (`handedTo` in `src/lib/profiles/photo.ts`). A
   host is shown a person's connected accounts only if that person really asked her for a call,
   or follows her; the person's account is open and not paused; and neither has blocked the
   other. One function decides for the photo and for the accounts, so the two cannot differ.
2. **Which accounts:** every account the person has connected by signing in (confirmed), in the
   order they were proven. The network's name, the account's name, and the link to it, exactly
   as on a host's page. Never the network's number for the account.
3. **Where:** wherever the host is shown that person's photo (the six places above). Nowhere
   else. Being on a host's list is not proof: a host who was blocked learns nothing, not even
   whether the person has an account.
4. **The person is told** in the sentence above their photo, on the website and in the apps
   (the apps take the sentence from the server).
5. **The Privacy Policy** gets a new draft version (17 December 2026): a connected account of
   someone who does not host is shown to the hosts they ask for a call and the hosts they
   follow, and to no other user.
6. **No choice per account.** All connected accounts are shown or, removed, none.

## Whose decision each point is

The founder's: hosts see a customer's account name.

Fable's, not put to the founder:

1. The hosts who see it are the ones who see the photo (asked for a call, or followed), not
   every host.
2. It is a link to the account, as on a host's page, not plain words.
3. All connected accounts are shown; there is no switch per account.
4. The new sentence above the photo.
5. Also in the details of a coming call and on the list of followers, not only on a request.

## How it is built

**Server.** One new function beside `photosForHost` in `src/lib/profiles/photo.ts`:
`accountsForHost(hostId, customerIds)` answers, for each of those people this host is handed a
photo of (`handedTo`), their confirmed accounts as `{ label, name, url }`. It is asked for in
the six places that ask `photosForHost` today, and its answer travels beside `photoId`:

| Where | Function | Website | App |
|---|---|---|---|
| The list of requests | `aboutWaiting` (`booking/waiting-list.ts`) | `host/requests/request-list.tsx` | `requests/list.tsx` |
| "Call now" requests | `now.ts` | `now-requests-box.tsx` | `requests/now-requests.tsx` |
| One booking | `request-page.ts` | `bookings/[id]/page.tsx` | `bookings/[id].tsx` |
| The card for a kept time | `keepCardFor` (`booking/kept-times.ts`) | `keep-time.tsx` | `hosting/calendar.tsx` |
| Followers | `follows/followers.ts` | `host/followers/page.tsx` | `hosting/followers.tsx` |
| A coming call | `home/customer-details.ts` | the call's details on the home page and calendar | the same in the app |

**Website.** One small piece, `CustomerAccounts`, draws the list as the host page draws a
host's accounts (the network and "@name", a link that opens in a new tab). It is put under the
customer's name in each place.

**Apps.** The server's answers for the app (`src/lib/app-door/…`) gain `accounts` beside
`photoId`. The app's `Asker` piece (the photo, the name, the rating) draws them under the name,
as the app's host page draws a host's accounts. The app reads `accounts` as "a list or
missing", so today's app works with an older server, and an installed app ignores it.

**Words.** `PHOTO_WORDS.whoSees` changes (rule 4).

**Privacy Policy.** `src/legal/documents/privacy-policy/2026-12-17.ts`, a draft after a draft.

**Lawyer.** Section 78 of `docs/for-the-lawyer.md` is brought up to date and its question 6 and
the new point (a customer's account shown to hosts) are put.

No change to the database.

## How it is checked

- `scripts/photo-check.ts`: a new journey. Ben connects an account. Anna, whom he asked for a
  call, is handed it; a host he follows is handed it; a host he never asked is not; after a
  block either way, a pause or a closed account, nobody is; after "Remove" nobody is; the
  network's number is never in the answer.
- `scripts/app-account-check.ts`, `app-hosting-check.ts`, and the request and follower checks
  that exist: the new field on each answer.
- Unit tests: the words, the app's reading of the list, the Privacy Policy's newest version.
- A look in the browser as Anna: a request from Ben with the account under his name.
- A look on the Android test phone: the same in the app.

## What is not built, and why (kept up to date)

| What | Why not, and what would be needed |
|---|---|
| A switch per account ("show this one, hide that one") | Fable's choice 3. To hide an account the person removes it. |
| Showing the account to every host, or in the search | The founder said hosts see the name; Fable read that as the hosts who deal with the person, by the photo's rule. |
| A look on the iPhone | The simulator cannot be started until Xcode is opened once on this Mac (plan 129). |
