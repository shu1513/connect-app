# Plan 204: one display name for every person

1 January 2027. Asked for by the founder, while the photo moved to the top of "My account" (plan 183's note of the
same day).

## What the founder asked for

1. "Display name from hosting is also not necessary then right? since my account has the name." Told that they
   were two different names (the account's "Hana Host", the page's "Mia Cooks"): "that is super confusing. there
   shouldn't be any stage names. there should just be one name."
2. Then: "we can keep the step 2 display name for everyone, the normal sign up or google/facebook sign up. and
   that display name is the one that will be used in the app. however, in our database, we keep the 'real name'
   that the user originally entered during sign up or via google auth/facebook."
3. "astra should check your plan yes?" It did, before anything was built (below).

## What the founder decided (1 January 2027)

He took the builder's recommendation on all three points:

1. **My account:** the field "Name" becomes "Display name", the same word as in step 2.
2. **Hosting, "My host profile":** the name field goes away. After sign-up she changes her name on "My account"
   only, like her photo.
3. **Records outside the app** (Stripe, the proof sent to a bank in a dispute, the yearly statement) use the name
   she signed up with. Everything people see in the app uses the display name.

## The rules, exactly

- Every person has one display name: `user.name`. It is the one name the app shows for them, as a customer and as a
  host. It starts as the name from sign-up (the form, Google or Facebook).
- A host's profile carries the same name (`host_profiles.display_name`). The two are written together, in one
  database step, and differ only while an account's details are being removed (`src/lib/profiles/wiping.ts`
  removes them at different moments, as before).
- The name they signed up with is kept in `user.signup_name` from the first time the display name changes
  (`setDisplayNameIn`, `src/lib/account/display-name.ts`). While it is empty the display name still is the name
  they signed up with (`signupNameOf`). It is never shown to another person and never sent to the phone apps.
- Where the display name is typed: step 2 of hosting ("Set up my profile", the website's `/start` and the apps'
  "apply"), also for a host who comes back to step 2 on the website; and "Display name" on "My account" (website
  and apps). Nowhere else: "My host profile" has no name field, and a name sent by an older form or an older copy
  of the app with "Save profile" is not taken.
- A host's display name is held to her page's rule wherever it is typed: 2 to 50 characters, no "@" (also the wide
  and small look-alikes). On "My account" a host who types an "@" reads her host profile's own sentence.
- Records outside the app take the name they signed up with: a new Stripe customer, a new payout account, the
  customer's name in a bank dispute's proof, the name on the yearly statement. (A host's name in a dispute's proof
  stays her display name: it is the name the customer knew her by.)
- Staff: a person's admin page says "Signed up as …" where the two names differ; the people search also finds the
  name they signed up with.
- Deleting an account removes the name they signed up with together with the account's name, when nothing is open.

## Astra's read of the plan (gpt-6.3-astra, before any code)

"The plan meets the founder's decision in principle." Keep both columns and write them together in the shared
functions. Its points, and what was done with each:

1. Deletion is the one time the two names differ, on purpose: kept. The name they signed up with goes with the
   account's name, because an open bank dispute uses it (Astra proposed the first wipe; the founder's point 3
   decided otherwise).
2. The sign-up hook would need care (it runs after the account is made, and the login library drops fields it does
   not know). **Not built that way:** nothing is written at sign-up. The name is kept the first time it changes,
   in the same statement, so no account can be made without it and check scripts that insert people by hand work.
3. Removing the field alone would make "Save profile" send an empty name: the save now leaves the name alone,
   whatever is sent.
4. A host who comes back to step 2 on the website can still rename there: kept, the screen shows the field. Her
   page's address is suggested from her name as it stands when she opens step 2, and is hers to edit in the same
   screen.
5. Both columns, written in the shared functions; "My account" takes the person's lock, then her profile's.
6. Stripe, bank proof and the yearly statement would take on the display name: the founder's point 3.
7. Nothing else overwrites a name (Google and Facebook do not update it; the library's own "update user" is off).
8. Admin search would stop finding people by their first name: it now searches both.

## Builder's choices (the founder can change any of them)

- The sign-up form still says "Name". It is the first display name; the word changes once the person has an
  account.
- The phone apps' step 2 keeps its label "Display name (what people see)".
- A customer who never hosts is never asked to look at the name Google or Facebook gave.
- A translation of "Name" on "My account" falls back to English "Display name" until the founder says
  "translate".
- The existing test hosts: the name customers already knew them by became their one name, and their account's
  name became the name they signed up with (migration 0179).

## Not built, and why

- **A way for staff to correct the name someone signed up with.** Lawyer file, section 157, point 3.
- **The Privacy Policy's sentence about keeping that name.** Lawyer file, section 157, point 1; the next round that
  brings the agreements up to the lawyer file starts there.
- **Check scripts that make a host whose two names differ** (they insert the two rows by hand) were left: the app
  can no longer produce that state, and the pages they check read each name where they always did.
- **Existing Stripe customers and payout accounts are not renamed.** Stripe keeps the name it was given when they
  were made, which was the account's name of that day.

## Astra's read of the code (gpt-6.3-astra, commit fb4dfa88b)

Two names that stay equal, the kept name, the lock order and the migration's one statement were found right. Four
points:

1. **A save on its way while the account is closed wrote the name anyway** (`saveDetails` never looked at
   `closedAt`; it did not before this plan either). Taken: it now writes nothing for a closed account, like a host
   profile's save.
2. **While a new version goes online, the old server still answers for a moment** and writes only one of the two
   names. Not built against: there are no real users yet. **Before launch:** put this change online at a quiet
   moment, then look once for hosts whose two names differ (`select … where user.name <> host_profiles.display_name`
   among accounts that are not being removed).
3. The plan said her page's address is suggested from the name she signed up with; the code suggests it from her
   name as it stands. The plan was wrong, and is corrected: a public address belongs to the public name.
4. `scripts/language-check.ts` looked for the German page's "Name": it now looks for "Display name", whose German
   waits for the founder's word "translate".

Also said, and true: a person who changed their account's name before this plan has only that name on record; the
name they first signed up with was never kept.

## CodeRabbit's read (pull request 828)

Three points, all taken:

1. **"My host profile" checked the name she already has.** A host whose name is from before a rule (an "@" in it)
   could not have saved her text or price on a form that has no name field. A form that asks no name now leaves
   her name unread.
2. `scripts/app-hosting-check.ts` did not look whether a save with an older name succeeded: it now reads the answer
   and her new text, and has a host with an older name.
3. The lawyer file said the Service does not read a checked name. It does, for a person who passed the identity
   check (staff see the name on the ID). Corrected, with the question whether records outside the app should use
   that name where there is one.

## For the lawyer

`docs/for-the-lawyer.md`, section 157.
