# Plan 112: sign-up on one page, and a "Show" button for the password

11 December 2026.

## What the founder asked

Looking at the screen "One last step" (the tick "I am 18 or older" and the sentence about the
terms, shown after the email address is confirmed), the founder asked: "during sign up,
shouldn't this one last step thing be on the same page as the sign up page? ... Instead of how
it is now which is an extra step after email confirmation." And: "I didn't see the 'confirm
password'. shouldn't we have confirm password as part of the standard?"

Fable answered that the tick and the terms can move onto the sign-up form for people who sign
up with an email address, and proposed a "Show" button in the password field in place of a
second password field. The founder: "Yes, build it".

## Decisions

The founder's:

1. The tick "I am 18 or older" and the sentence about the terms stand on the sign-up form, not
   on a step of their own after the email is confirmed.
2. A "Show" button in the password field, and no second "confirm password" field.

Fable's (not confirmed one by one; the founder said yes to the proposal as a whole):

3. **Only for sign-up with an email address.** Someone who presses "Continue with Google" or
   "Continue with Facebook" never fills in the form, so they still see "One last step", once.
   The same screen stays for a new version of the terms (plans/46, plans/91).
4. **The button is "Create account"**, and the sentence right above it reads: By pressing
   "Create account" you agree to the Terms of Service, the Payment Terms and the Community
   Rules. Each name is a blue, underlined link to the exact version. The same
   paragraph ends: "See our Privacy Policy." (the founder's words, 26 December 2026; before, a
   longer line under the button). It is not named among the documents a person agrees to,
   because the Terms (1.3) say nobody agrees to it. (The same parts as on "One last
   step", so what the review of 3 December asked of that screen holds here too). The line
   "Next, we will ask you to confirm ..." goes.
5. **The acceptance is written the moment the account is made**, with the server's clock:
   that is when the button was pressed. It is written before the email address is confirmed.
   An account still cannot be used until the address is confirmed. After confirming, the
   person goes straight on to where they were heading.
6. **Nobody is refused over it.** If the form did not send the tick, or the documents it
   showed are no longer the ones in effect (the page stayed open over midnight), the account
   is made without an acceptance, and "One last step" asks after the email is confirmed, as
   before. So a copy of the phone app that is already installed keeps working unchanged.
7. **An email about a coming version is written at sign-up, as on "One last step".** The
   first build held it back until the address was confirmed. Astra's check showed what that
   breaks: the founder's report on the 30 days' notice counts from the moment of the tick,
   so someone who ticked before the last day for a notice and confirmed after it would be
   reported as "told too late", with the advice to move the version's day. Written in the
   same step, the notice is as early as it can be. The price: an address that is not
   confirmed yet can get this one email besides the confirmation email. The automatic
   security check of the commit asked to hold it back again for that reason. Kept as it is:
   it is one email for each address and each new version, never a second one (a sign-up
   with an address that has an account writes nothing), it holds nothing but the name that
   was typed and the day of the new version, and the person who ticked the box is owed the
   notice from the tick. The point is in the lawyer's file (section 66).
8. **The "Show" button is in every password field**, on the website (sign in, sign up, new
   password, change password) and in the phone apps (every field that hides what is typed):
   one small piece each, used everywhere. It says "Show", then "Hide".
9. **The Terms are not given a new version.** Section 1.4 says: "You accept these Terms when
   you finish signing up: the last step of sign-up names and links these documents right
   beside its button, and pressing that button is your agreement." The sign-up form is now
   that step for most people. Whether the sentence still fits is a question in the lawyer
   file (section 66).

## What is built

Server:

- `src/legal/accept.ts`: `acceptGeneralAgreements` takes `atSignUp`. With it, an address that
  is not confirmed yet is no reason to refuse. Nothing else differs.
- `src/lib/auth.ts`: when the login tool has made an account through the sign-up form
  (`/sign-up/email`), what the form sent along (`adult`, `agreements`, `timeZone`) is handed
  to `acceptGeneralAgreements`. The writing is started and not waited for, so the answer to
  a sign-up takes no longer for a new address than for one that has an account (the answer
  never says which it is). A failure there is logged and never fails the sign-up: "One last
  step" then asks.
- `src/lib/welcome.ts`: `signUpStep(now)`: the tick's words, the sentence, the button's words
  and the three documents. One function for the website's page and the phone app's address.
- `src/app/api/app/sign-up/route.ts` (GET, for anyone): the same for the phone apps.

Website:

- `src/app/signup/page.tsx` hands the step to the form. `SignUpForm` shows the tick, the
  sentence with its links, the button and the Privacy Policy line, and sends the tick, the
  documents shown and the browser's time zone with the sign-up.
- `PasswordField` in `src/components/auth-forms.tsx`, used by all four forms.

Phone apps:

- `mobile/src/app/(front)/sign-up.tsx` asks the new address and shows the same parts. The
  fields are there at once; only the button waits for the answer. If the address cannot be
  asked, the form is as before and "One last step" asks later.
- `Field` in `mobile/src/ui/pieces.tsx` gets "Show" / "Hide" whenever it hides what is typed.

## Checked how

- Tests: the step's words; the phone's reading of the address's answer.
- `scripts/agreements-check.ts`: an account whose address is not confirmed accepts at
  sign-up (three lines written as a sign-up; refused without `atSignUp`; nothing written
  for a missing tick or an older version; the notice of a coming version written in the
  same step).
- By hand in a browser, on a private copy of the test database: sign up with the tick, open
  the link from the confirmation email, arrive without "One last step"; "Show" in each form.

## What is not built, and why (kept up to date)

- **Google and Facebook sign-ups still see "One last step".** Their button is pressed before
  anything is ticked. A tick above those buttons would be a second design; not asked.
- **A second "confirm password" field.** The founder chose the "Show" button.
