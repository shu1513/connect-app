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
   Rules. Each name is a blue, underlined link to the exact version. Under the button: "Our
   Privacy Policy explains what we do with your information." (the same parts as on "One last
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
7. **No email about a coming version goes to an address that is not confirmed.** On "One
   last step" such a notice is written in the same step as the acceptance. On the sign-up
   form it is not. The helper that writes these notices about once a minute already writes
   to everyone whose address is confirmed and who has ticked "18 or older", so the person
   gets it within a minute of confirming. Nothing new was built for that.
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
  is not confirmed yet is no reason to refuse, and no notice of a coming version is written.
- `src/lib/auth.ts`: when the login tool has made an account through the sign-up form
  (`/sign-up/email`), what the form sent along (`adult`, `agreements`, `timeZone`) is handed
  to `acceptGeneralAgreements`. A failure there is logged and never fails the sign-up: "One
  last step" then asks.
- `src/lib/welcome.ts`: `signUpStep(now)`: the tick's words, the sentence, the button's words
  and the three documents. One function for the website's page and the phone app's address.
- `src/app/api/app/sign-up/route.ts` (GET, for anyone): the same for the phone apps.

Website:

- `src/app/signup/page.tsx` hands the step to the form. `SignUpForm` shows the tick, the
  sentence with its links, the button and the Privacy Policy line, and sends the tick, the
  documents shown and the browser's time zone with the sign-up.
- `PasswordField` in `src/components/auth-forms.tsx`, used by all four forms.

Phone apps:

- `mobile/src/app/(front)/sign-up.tsx` asks the new address and shows the same parts. If the
  address cannot be asked, the form is as before and "One last step" asks later.
- `Field` in `mobile/src/ui/pieces.tsx` gets "Show" / "Hide" whenever it hides what is typed.

## Checked how

- Tests: the step's words; the phone's reading of the address's answer.
- `scripts/agreements-check.ts`: an account whose address is not confirmed accepts at
  sign-up (three lines written as a sign-up; refused without `atSignUp`; nothing written
  for a missing tick or an older version; no notice email to that address).
- By hand in a browser, on a private copy of the test database: sign up with the tick, open
  the link from the confirmation email, arrive without "One last step"; "Show" in each form.

## What is not built, and why (kept up to date)

- **Google and Facebook sign-ups still see "One last step".** Their button is pressed before
  anything is ticked. A tick above those buttons would be a second design; not asked.
- **A second "confirm password" field.** The founder chose the "Show" button.
