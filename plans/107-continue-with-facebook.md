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
- While Facebook is an account's only way in, Google is not joined to it by its address
  either (see "Why these rules"). The person is told: "This email address already has an
  account that signs in with Facebook. Press "Continue with Facebook", or use "Forgot password"
  to set a password for it."
- "Stop signing in with Facebook" is offered only while the account has another way in that
  works: a password, or Google while Google sign-in is set up.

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
- Had Zoe come with "Continue with Google" instead, Google would have been joined to that
  account by its address (both count as confirmed) and Mark's Facebook would have stayed. So
  nothing is joined by its address to an account that only Facebook opens.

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

## What the reviews found (9 December 2026)

A safety review of the commit and Astra's reading. Taken:

- **Google beside a stranger's Facebook** (the safety review): the last point of "Why these
  rules".
- **A sign-in on its way during a password reset** (Astra, 1). The library signs every device
  out before Connect's step runs. Now Connect removes the Facebook row and then signs every
  device out once more; a sign-in that comes back from Facebook is looked at again after it is
  written and removed if the row is gone; and a Facebook row joined to an account that has
  another way in is looked at again after it is written and removed unless the browser is
  signed in to that account. In each pair the second look comes after the first write, so no
  order of the two leaves a sign-in or a row behind.
- **"Stop signing in with Facebook" with only an unusable Google sign-in beside it** (Astra, 3).
- **Three places where the check could pass with the rule broken** (Astra, 4 to 6): a token
  handed in at sign-in is now refused by name; a Facebook account that signs in to one account
  is tried on a second whose address fits; a page on another site matches nothing.

Not taken:

- **Astra, 2: an ordinary press of the Facebook button, finished in a browser that is signed
  in to the account by then, switches Facebook on without the Account page.** The login tool
  gives no way to tell the two presses apart at that point. The person is signed in to that
  account and has shown the Facebook account with its address, which is all the switch asks.
- **One thing Astra named under 1 is left as it is:** if the step that removes the Facebook
  row fails (the database gone in that instant), the new password is set and the row stays
  until the next reset. The person sees an error.

CodeRabbit (pull request 347), three points, all taken:

- The second look at a joined Facebook row used the sign-in the login tool had read earlier in
  the same request. It now asks the database anew, so a sign-in a reset removed in between
  no longer counts.
- The Account page said "You can sign in with Facebook" for an account with Facebook on while
  Connect's own Facebook keys were out. It now says that it is switched off at the moment.
- A press of the Facebook button that never set off (the server down) showed nothing. It
  now shows "Something went wrong. Please try again."

**Left open, on purpose.** These second looks are not one lock. A person who is already
signed in to the account and lands a join of a second Facebook account and a Facebook
sign-in in the same instant as the owner's reset could, on paper, keep a sign-in. Closing it
would need every sign-in to wait on one lock per account; not built.

## The second app at Meta

Meta does not let the app hosts connect Instagram with ("Connect", a business app) ask for an
email address alone: "To add the email permission, you need to select another permission", and
the others are Instagram ones. The plain "Facebook Login" kind cannot be added to it either.
So "Continue with Facebook" has a Meta app of its own, "Connect sign in", with the use case
"Authenticate and request data from users with Facebook Login". Its two keys are the two
settings above; they are not the Instagram app's.

The app was made on 9 December 2026, with "email" added to its Facebook Login. It has no
business portfolio yet: to connect one, Meta asked for a further "verify your session in
Business Home" step, and its own screen offers to make the app without one and connect it
later (in Meta Business Suite). It has to be connected before business verification.

Meta's own screen for that app says business verification and App Review are required before
anyone but the app's own testers can use it.

## Tried, and not tried

- `scripts/facebook-sign-in-check.ts`: every rule above, through the library's own addresses,
  against a pretended Facebook and a pretended Google (their answers are made up; nothing is
  asked of Meta or Google). Not tried: the timing itself of a sign-in beside a reset.
- The pages, in a browser, with made-up settings.
- **A sign-in at the real Facebook** (9 December 2026), by the founder with their own
  Facebook account, on a test website on this computer (Facebook accepts a return address on
  localhost while the app is in development). Facebook's screen named the app and asked for
  "Name and profile picture" and "Email address". After "Continue as …" the person landed on
  "One last step" with "Your email address is confirmed", and no email was sent. Saved: the
  account, with no picture, and one Facebook row with no key in it. The Account page showed
  "You can sign in with Facebook" and that it stays on while it is the only way in.
  Seen on the way: Facebook asks "Would you like to continue?" again at every later sign-in
  (one press), and adds `#_=_` to the address the person lands on (it changes nothing).
  Not tried at the real Facebook: a second sign-in to the end, the switch on the Account page
  of an account with a password, and a Facebook account with no email address.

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

1. Done on 9 December 2026: the app "Connect sign in" exists and its two keys are in
   `.env.local` on this computer. Still to do when the website has its real address: the same
   two settings on the server, and at Meta the return address
   `https://<the website>/api/auth/callback/facebook` under "Valid OAuth Redirect URIs".
2. For the public: connect the business portfolio to the app, business verification and App
   Review at Meta, and the app set to Live. Meta also lists as missing: an app icon
   (1024 x 1024), the privacy policy's web address, "User data deletion" and a category.
3. The lawyer's look at point 60 of `docs/for-the-lawyer.md`.
