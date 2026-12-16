# Plan 132: hosts see a customer's connected accounts

**Status:** written and built on 15 December 2026 by Fable, from the code on `main` after pull
request 418 (pull request 420 merged in while it was built). Website and phone apps in one change.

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
  photo beside your name, and so do hosts you follow." Once he can connect an account, or has
  connected one, it reads: **"Hosts you ask for a call see your photo and your connected
  accounts beside your name, and so do hosts you follow."**
- One place is different: a request to call **right now**. There Anna reads "Instagram
  @ben.bakes" as plain words, not as a link. She has two minutes to answer, and in the phone app
  leaving for Instagram would switch her "Available now" off and lose the request.
- If Ben does not want an account shown, he removes it ("Remove" beside the account). A photo
  taken from it goes with it, as before.

## The rules

1. **Who sees it: the very rule of the photo** (`handedTo` in `src/lib/profiles/photo.ts`). A
   host is shown a person's connected accounts only if that person really asked her for a call,
   or follows her; the person's account is open and not paused; and neither has blocked the
   other. One function decides for the photo and for the accounts, so the two cannot differ.
2. **Which accounts:** every account the person has connected by signing in, in the order they
   were proven. "By signing in" means the row holds the network's own number for the account;
   an account confirmed long ago with a pasted code, or only typed, is not shown. The network's
   name, the account's name, and the link to it, exactly as on a host's page. Never the
   network's number itself.
3. **Where:** wherever the host is shown that person's photo (the six places above). Nowhere
   else. Being on a host's list is not proof: a host who was blocked learns nothing, not even
   whether the person has an account. A link everywhere, except in a request to call right now
   (plain words, on the website and in the apps, wherever that request is listed; for the apps
   the server sends such an account with no address).
4. **The person is told** in the sentence above their photo, on the website and in the apps
   (the apps take the sentence from the server). Someone whose photo was removed and locked has
   no such sentence; if they still have an account connected they read "Hosts you ask for a call
   see your connected accounts beside your name, and so do hosts you follow." The pages that
   explain following ("Hosts you follow", the box after a call) name the accounts too.
5. **The agreements** get new draft versions dated 17 December 2026. The Privacy Policy: a
   connected account of someone who does not host is shown to the hosts they ask for a call and
   the hosts they follow, and to no other user. The Terms of Service (section 14) and the Host
   Agreement (sections 12.5 and 15.1) list the accounts among what a host sees; the Host
   Agreement's 15.2 adds that seeing an account's name is not an invitation to write to the
   person there. A new version of the Terms asks everyone to accept once more when they next
   open Connect, and hosts accept the new Host Agreement with one button, as with every
   earlier version.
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
6. Plain words, not a link, in a request to call right now (Astra's point 1).
7. Only accounts connected by signing in, not ones confirmed with a code long ago.
8. The sentence added to the Host Agreement's 15.2, and that all three agreements change.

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
`photoId`. The app's `Asker` piece (the photo, the name, the rating) draws them under the name
with a new piece `Accounts`, as the app's host page draws a host's accounts; a coming call's row
uses the same piece. The app reads `accounts` through `shownAccounts` (`mobile/src/lib/`), which
takes "a list or missing" and opens only `https` addresses, so today's app works with an older
server, and an installed app ignores the new field.

The details of a coming call travel on through `listedCall` (`home/list-calls.ts`) and `callFor`
(`app-door/home.ts`), so the call's row on the home page and calendar carries `accounts` too.

**Words.** `PHOTO_WORDS.whoSeesWithAccounts` and `whoSeesAccounts` are new (rule 4);
`people-words.ts` and `results-words.ts` name the accounts; the founder's People page no longer
says "shown to no other user".

**Agreements.** `2026-12-17.ts` under `privacy-policy`, `terms-of-service` and `host-agreement`
in `src/legal/documents/`, each a draft after a draft, registered in `versions.ts` and
`registry.ts`.

**Lawyer.** Section 78 of `docs/for-the-lawyer.md` is brought up to date and its question 6 and
the new point (a customer's account shown to hosts) are put.

No change to the database.

## Astra's read of the plan

Astra 6.3 read the plan before anything was built and answered "ready with changes", with eight
points. All eight were real and are taken.

1. Opening Ben's account from a "call now" request in the app would send the app to the
   background, which ends Anna's "Available now" and the waiting request
   (`mobile/src/lib/now.tsx`). Taken: plain words there (rule 3).
2. "Confirmed" is not always "connected by signing in": old rows were confirmed with a code.
   Taken: only rows with the network's number (rule 2).
3. The founder's People page said "shown to no other user". Taken: reworded.
4. A person whose photo is locked reads no "who sees" sentence, yet hosts would see the
   accounts. Taken: the short sentence of rule 4, on the website and in the apps.
5. Other pages explain what a followed host sees. Taken: they name the accounts.
6. The Terms of Service and the Host Agreement list what a host sees. Taken: rule 5.
7. A coming call's details in the app are not drawn by `Asker`. Taken: `accounts` travels with
   the call itself.
8. Two existing checks pinned the old values. Taken: brought up to date.

## Astra's read of the code

Astra 6.3 read the finished change and answered "not ready", with eight points. It found no
fault with older apps or older servers, and no new way for an account to reach someone the rule
does not allow, beyond point 1.

1. The app's kept-time card kept showing an account the customer had since removed, even after
   the calendar was read again. Taken: the chosen person's card is asked for anew with the
   calendar (`mobile/src/app/hosting/calendar.tsx`).
2. A "call now" request also stands on the ordinary list of requests and on its own page, with
   a link. Taken: the server sends such an account to the apps with no address
   (`AppShownAccount.url` is null) and the app says it in words; the website does the same from
   the request's kind. Checked through the running website and the apps' answers.
3. The "next call" card on the website and in the app showed the photo without the accounts,
   and the app hid them in some rows. Taken.
4. If this goes live before 17 December, hosts could see an account while the policy in force
   does not say so. Not a change to the code: no customer can connect an account on the live
   site today. Put to the founder and the lawyer.
5. The Privacy Policy's table in section 3 left the accounts out of what a host sees of a
   follower. Taken.
6. The lawyer file and the record still said the founder's answer was pending. They were not
   written yet; done (section 82, and the record's section for this plan).
7. The kept-time check in `photo-check.ts` passed with no card at all. Taken: removed there, and
   checked in `app-calendar-check.ts`, where a real card exists.
8. A check's sentence said "five parts" and tested six. Taken.

## CodeRabbit

Asked for a full review of pull request 422; it answered that its review limit was reached
("next included review available in 52 minutes"). Fable read the whole change itself instead
and found nothing further. No review by CodeRabbit stands behind this change.

## How it is checked

- `scripts/photo-check.ts`, a new journey (17): Ben connects an account. Anna, whom he asked for
  a call, is handed it by network, name and link; a host he follows is, and no longer after he
  unfollows; a host he never asked is not; a request left at the card step does not count;
  after a block either way or a pause nobody is, and again afterwards; several people are
  answered for at once; after "Remove" and after a closed account nobody is; never the
  network's number, never a code-confirmed or only typed account. The followers list, a "call
  now" request and a coming call carry it.
- The same script's journey through the running website (13): the host's page of a request and
  her list of requests name the account with its link; the live "call now" list carries it; a
  block takes it off the page; the customer's Account page says the new sentence, and the short
  one once the photo is locked.
- `scripts/app-account-check.ts`: the sentence the apps are sent, before connecting, with an
  account, and with a locked photo.
- `scripts/app-requests-check.ts`: a request to call right now carries the account with no
  address, on the list and on its page; a booked request of the same person carries it.
- `scripts/app-calendar-check.ts`: the kept-time card carries the account, never its number.
- `scripts/app-now-check.ts`, `app-people-check.ts`, `follow-check.ts`, `verified-check.ts`: the
  new field in each answer's exact list of fields. (`verified-check.ts` was not run: it needs a
  Stripe test payout account the private database does not have.)
- Unit tests: the words, the app's reading of the list (`shown-accounts.test.ts`), the three
  agreements' newest versions.
- A look in the browser as a host: the request list, the request's page, the followers page,
  the home page's request box and its list of calls.
- A look on the Android test phone: the same in the app.

## What is not built, and why (kept up to date)

| What | Why not, and what would be needed |
|---|---|
| A switch per account ("show this one, hide that one") | Fable's choice 3. To hide an account the person removes it. |
| Showing the account to every host, or in the search | The founder said hosts see the name; Fable read that as the hosts who deal with the person, by the photo's rule. |
| A look on the iPhone | The simulator cannot be started until Xcode is opened once on this Mac (plan 129). |
| Telling people who connected an account under the earlier words by email | Nobody is believed to have: no sign-in for customers is switched on on the live site. The new Terms ask everyone to accept once more, and its summary says what changed. Put to the lawyer (section 78). |
| Keeping a host "Available now" when she opens a customer's account from the app | Leaving the app ends "Available now" today, whatever she leaves for (a host's own account link does the same). In a request to call right now the name is plain words for that reason; elsewhere opening it is her own choice. |
| The accounts in the room of a call, or after a call is over | A host is shown a customer's photo before and around a call, not in the finished call's results; the accounts follow the photo. |
