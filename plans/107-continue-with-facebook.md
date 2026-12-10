# Plan 107: "Continue with Facebook" as a way to sign up and sign in

**Status:** built, 9 December 2026, by Fable. Switched off until two settings exist (below).

## What the founder asked for

On 9 December 2026, after hearing that many websites have "Log in with Facebook" and Connect
does not:

> "we should have it just as a convenience for people I think."

> "if customers do Facebook sign in/sign up to Connect, then they won't need email
> verifications right?"

And, to the rules below: "you can create a second app or do anything you need to do".

## What a person sees

**Sam is new.** On the sign-in page or the sign-up page he presses "Continue with Facebook",
says yes once on Facebook's screen, and is in. He confirms no email address with Connect. The
next time it is one press.

**Anna already has an account** with her email address and a password. If she presses
"Continue with Facebook" she is told: "This email address already has an account. Please sign
in the way you did before. Once you are in, you can switch on "Also sign in with Facebook" on
your Account page." On the Account page there is a new part, "Signing in with Facebook", with
that button. After she pressed it once, the Facebook button opens her account too. She can
stop it again there ("Stop signing in with Facebook"), unless Facebook is her only way in.

**Sam forgot that he joined with Facebook** and presses "Forgot password?". The email says:
"This account signs in with Facebook, so you need no password: on the sign-in page, press
"Continue with Facebook"." If he sets a password anyway, he is in with it, signing in with
Facebook is switched off for his account, and he can switch it on again on his Account page.

## The rules, and whose they are

The founder's (9 December 2026):

1. No confirmation email for a person who joins with Facebook.
2. The Facebook button does not open an account that already exists under the same address.
   The person signs in the old way and switches Facebook on from the Account page.
3. A password set by "Forgot password?" switches Facebook off for that account, and the email
   tells an honest Sam that he needs no password.

Fable's, not asked of the founder:

- Rule 3 holds for every account that Facebook signs in to, not only for one that was made
  with Facebook. One rule is easier to say, and a reset already signs out every device.
- An address that Facebook itself reports as not confirmed is refused, should Facebook ever
  say so. A Facebook account with no email address (a phone number only) cannot be used: "Please
  sign up with your email address instead."
- Connect keeps no key to the Facebook account and not the Facebook picture. It keeps the
  name, the email address and the Facebook account's number.
- The Facebook account must have the same email address as the Connect account it is joined to.
- An admin cannot sign in with Facebook, as with Google: it would skip the second step.
- Inside Instagram's or TikTok's own browser, where a note stands in the Google button's
  place, the Facebook button stays.

## Why these rules

Google says in its answer that the address is confirmed. Facebook does not. Facebook hands
over an address only once the person has confirmed it there, but that is its habit and not a
promise, and it has slipped before. So Connect never lets a Facebook answer alone open an
account that someone else may own:

- Mark makes a Facebook account with Anna's address and presses the button. Rule 2: he is sent
  to the sign-in page. Signed in to an account of his own he fares no better: Facebook is
  joined to an account only for the person signed in to that very account.
- Mark does the same with Zoe's address before Zoe has ever come to Connect, and gets a new
  account under it. When Zoe comes, signing up tells her she already has an account, she uses
  "Forgot password?", and rule 3 cuts Mark's Facebook from the account and signs him out.

## How it is built

- The sign-in library (better-auth) has Facebook built in. `src/lib/auth.ts` switches it on
  while `FACEBOOK_CLIENT_ID` and `FACEBOOK_CLIENT_SECRET` are set, takes Facebook's address as
  confirmed (`facebookAddressTrusted`), refuses joining by address unless the browser is signed
  in to that account (`facebookJoinProblem`, in the library's `validateUserInfo`), empties
  Facebook's keys before a row is saved, and cuts Facebook on a password reset.
- The library's "join another sign-in" address stays switched off except for the Account
  page's press (`isFacebookSwitchOn`): Facebook only, no token from the browser, no extra
  permissions. Its own "unlink" stays off; "Stop signing in with Facebook" is Connect's own
  (`stopFacebookFor`), which refuses to remove the last way in.
- The rules and the words are in `src/lib/facebook-sign-in.ts`, the two database steps in
  `src/lib/facebook-sign-in-store.ts`. No change to the database.
- A new draft of the Privacy Policy (11 December 2026) says what Connect gets from Meta.

## The second app at Meta

Meta does not let the app hosts connect Instagram with ("Connect", a business app) ask for an
email address alone: "To add the email permission, you need to select another permission", and
the others are Instagram ones. The plain "Facebook Login" kind cannot be added to it either.
So "Continue with Facebook" has a Meta app of its own, "Connect sign in", with the use case
"Authenticate and request data from users with Facebook Login", in the same business
portfolio. Its two keys are the two settings above; they are not the Instagram app's.

Meta's own screen for that app says business verification and App Review are required before
anyone but the app's own testers can use it.

## Tried, and not tried

- `scripts/facebook-sign-in-check.ts`: every rule above, through the library's own addresses,
  against a pretended Facebook (its three answers are made up; nothing is asked of Meta).
- The pages, in a browser, with made-up settings.
- **Not tried: a sign-in at the real Facebook.** It needs the second app's two keys in
  `.env.local`. Facebook accepts a return address on localhost while the app is in development,
  so the founder's own Facebook account can try it on this computer.

## Not built, and why

- **The phone apps.** They have no outside sign-in at all, not Google either: that needs the
  login kit for phones and the apps' store identities, which wait for the real address. The
  sign-in screen's hint now reads "Joined on the website with Google or Facebook? Use "Forgot
  password?" once to set a password for the app." For a person who joined with Facebook that
  switches Facebook off on the website until they switch it on again (rule 3); the email says so.
  Looked at once more: setting a password while signed in, without the switch-off, would avoid
  this, but it is a new page of its own and nobody has asked for it.
- **A switch for Google** on the Account page, like Facebook's. Google joins an account by
  itself when both addresses are confirmed; nothing was asked.
- **Inside another app's browser.** Whether Facebook's screen opens inside TikTok's or
  Instagram's built-in browser was not tried.

## Open, for the founder

1. Finish creating the app "Connect sign in" at Meta (Meta asks for the Facebook password),
   then put its app ID and app secret into `.env.local` as `FACEBOOK_CLIENT_ID` and
   `FACEBOOK_CLIENT_SECRET`, and at Meta add the return address
   `https://<the website>/api/auth/callback/facebook` under "Valid OAuth Redirect URIs".
2. For the public: business verification and App Review at Meta, and the app set to Live.
3. The lawyer's look at point 60 of `docs/for-the-lawyer.md`.
