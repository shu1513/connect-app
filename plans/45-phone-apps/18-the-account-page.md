# Phone apps, part 18: the account page, blocking, the legal pages, a paused account

**Status:** a plan only. Written 20 November 2026 by the builder alone. Part of plan 45. Astra
checked it once ("ready with changes"); its points are worked in (the list is at the end).
Brought up to date on 27 November 2026, after the website changed (that list is at the end
too). **Decision 5, about the legal pages, must be decided again before this part is built**
(see the list).

## For the founder: what this is

The Account place at the bottom of the app: who I am, my photo, my time zone, my reminders,
my ratings, my memberships, the people I blocked, my ID check, changing my password, the way
to Hosting, signing out; and the terms, privacy and rules pages. (The report form is part
09's.)

## What is there today (read in the code)

- `src/app/account/page.tsx` (372 lines on 27 November) and its actions: the time zone (`saveAccount`);
  reminders (`saveReminders`); emails about followed hosts (`saveFollowEmails`); the photo
  (upload, remove; plan 35: a customer's photo is shown only to hosts they asked); two
  ratings kept apart, as a host and as a customer (`averageFor`); the ID check's state and
  the way to it for a customer; the memberships (`membershipsOf`); the blocked list
  (`blockedBy`) with unblock; "change password", which signs out every other device; for an
  account made with Google, how to set a password; that the email address is changed through
  support; the way to Hosting; the list of contributions (`supportedBy`), left out; "To close
  your account, contact support" (replaced by part 19). Since plan 44 also the list of tips
  a person gave (`tipsBy`), left out like the contributions.
- **The ratings' explanation changed** (plan 52): an average appears once five people's
  ratings count, moves three people at a time, and is worked out from the most recent
  people, about fifty at most.
- **A paused account** (`src/app/paused/`): the reason, how to appeal; it can still see past
  calls and receipts, read, report and unblock, but start nothing. **Since plans 52 and 53
  the app itself can pause an account** (several different people reported it, or a very low
  average after a warning by email). It is the same pause. The reason is said in general
  words, never with a number of the person's own and never with who reported or rated them.
  A paused account's memberships are paused, not ended, and can be resumed once the pause is
  lifted (part 13). The screen after "End call now" stays open to a paused person (the
  app's address for it already lets one in).
- **The legal pages are no longer three pages.** Since plan 46 there are seven documents
  (`src/legal/`: terms of service, payment terms, community rules, host agreement, privacy
  policy, copyright policy, identity check notice), each in dated versions that are never
  edited once shown. Every version is still a draft ("Draft. Not in force yet."). What a
  person accepted, and in which version, is recorded (`agreement_acceptances`), and a coming
  version is announced. **Several of them speak about projects, contributions and tips.**
  The app already reads legal text through the website's own reader (parts 03 and 06: the
  terms step and the identity notice).
- **Reports** (`createReport` in `src/lib/safety/reports.ts`) can be about a call, a request,
  a profile, and a diary post; a report about a person blocks them automatically and has a
  reference number.

## Decisions (the builder's)

1. **The account screen is the website's page** on the same functions, built field by field:
   no contributions; memberships listed only as part 13's switch allows (a renewing
   membership is always listed, so it can always be cancelled).
2. **The photo:** the phone's pictures or camera, as in part 14, through the same checks.
3. **Blocking and unblocking** on the same functions. A blocked pair sees, everywhere in the
   app, what the website shows a blocked pair (checked in each part's script).
4. **Reports from the app are about a call, a request or a profile,** and, once part 17b is
   built, a message. The app's report address refuses a report about a diary post, since the
   app shows none.
5. **The legal pages are fetched from the server each time,** so there is one version, **but
   not word for word:** the sections that are only about projects are marked as such in the
   one source, and the app's version leaves them out; a short part about what the apps
   themselves collect (the phone's notification address, the camera and microphone) is added
   for the apps. **What must stay:** the privacy page names the services that check pictures
   inside its part about diaries, and later parts point back to it; those same services
   check profile photos, so their names and purpose stay in the apps' version. **The terms a
   person accepts are the same on the website and in the app** (there is one acceptance per
   account today), so nothing is left out of the terms themselves.
   Until the lawyer has written the real pages this is done on the placeholder
   text, and it is a point for the lawyer that the two versions must stay one document.
   When the terms change, the app's "18 and terms" step asks again, because the server says
   so.
   **To be decided again (27 November; put more exactly after Astra's check):** this
   decision was written for three pages of which nobody had accepted anything. Now a
   version's text is frozen and a person's acceptance names that version. **Neither way
   that comes to mind works as it stands:**
   - *Showing every document whole* puts what the documents say about projects,
     contributions and tips on a phone.
   - *Leaving out the sections that are only about those* does not reach them all: the
     frozen terms also speak of them inside paragraphs about other things (the terms of
     service and the payment terms both do).
   And the question is not only about a future screen. The app already leads to these texts
   in three places: the welcome step links to the documents, the ID check shows a document's
   text, and the report form links to the rules. So the lawyer is given those three places
   and the mixed passages themselves, and asked for a way of showing that both keeps the
   apps' rule and says truthfully which document and which version a person accepted.
   Nothing more is built on legal text until that answer is there; it comes to Astra with
   this part.
6. **A paused account** sees the website's notice with the reason and the appeal, and keeps
   exactly the things the website leaves it. **The reason is not the stored one:** a person
   on the team can type anything into it, words about a diary or a project included, so the
   app shows the sentence part 09a, decision 3, gives it (paused, what can still be done,
   that the reason is in the email and on the website, where to write). A pause made by the
   app looks no different. The ratings' explanation is the server's sentence, so its numbers
   are never written into the app.
7. **Emails' "unsubscribe" links** stay web links that need no sign-in; the same choices are
   on this screen.

## How it is tried

- `accounts-check`, `safety-check`, `photo-check` unchanged and green.
- Check script: each save and its refusals; block and unblock; the account answer holds no
  contribution field; memberships in each position of the switch; a report about a diary post
  refused; the app's legal pages hold no project section; a paused account's allowed and
  refused actions, one by one, for an account paused by a person and for one paused by the
  app (the same answers); the account answer holds no tip field; a customer's photo is not
  sent to a host they never asked.
- On the Android test phone, with pictures: the account screen; the photo; reminders; the
  blocked list; a paused account; the three legal pages.

## Keeping the 4.9%

No money. The list of contributions is absent, and the legal pages the app shows do not
describe projects.

## For the lawyer (added to `docs/for-the-lawyer.md` with this part)

*(Rewritten on 27 November; the first version assumed an apps' version with the parts about
projects left out.)* The legal documents speak about projects, contributions and tips, in
sections of their own and inside paragraphs about other things. The apps must show nothing
of those features. A person's acceptance names one document in one version. How can the
documents be shown in the apps so that both hold: the apps' rule, and a truthful account of
which document and version was accepted? The lawyer is given the three places where the app
already leads to legal text (the last step of signing up, the ID check, the report form) and
the mixed passages themselves. And: what must the apps additionally say about what an app
collects (the phone's notification address, the camera and microphone)?

## Astra's check (20 November 2026): "ready with changes", worked in

1. *Fetching the legal pages word for word would have put projects into the app.* Decision 5.
2. *A report can be about a diary post.* Decision 4.
3. *Missing:* the two ratings, the customer's way to the ID check, the way to Hosting, how an
   email address is changed, the note for accounts made with Google, what a paused account
   keeps. Added.
4. *Memberships on the account page must follow the switch.* Decision 1.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. What changed in this plan:

1. *The legal pages became seven versioned documents with recorded acceptances* (plan 46).
   "What is there today" says what exists now. **Decision 5 no longer fits as written** and is
   marked "to be decided again". After Astra's check it says plainly that neither of the two
   ways works yet, and what the lawyer is given.
2. *An account can be paused by the app itself, and its memberships are paused, not ended*
   (plans 52, 53, 55). "What is there today", decision 6, the check script.
3. *The ratings' explanation has new numbers* (plan 52). Decision 6: the server's sentence.
4. *Tips a person gave are listed on the website's account page* (plan 44). Left out, like
   contributions.
5. *A message can be reported* (plan 49). Decision 4, once part 17b is built.

This plan is read against the code once more on the day it is built.

## Astra's check of this update (27 November 2026): "not ready", worked in

1. *The website's reason for a pause can hold words about a project.* Decision 6, with part
   09a.
2. *Neither way of showing the legal documents keeps the apps' rule,* and three places in the
   app already lead to them. Decision 5.

## Read against the code on the day it is built (30 November 2026): the code-level plan

Read against the code as it stands after part 15b (pull request 147). Parts 16 and 17 are
built before this part; what they put on the Account screen stays as they leave it. Part 19
(deleting an account) is not in this part. **Where this section and the plan above disagree,
this section wins.**

**For the founder, in plain words.** Hana is a customer with no host profile. Today the
Account place in her app is a placeholder: a line that says who is signed in, and a few
buttons. After this part it is the website's account page on her phone. She sees her email
address, changes her name and time zone, adds or removes her photo, reads her two ratings,
sees whether her ID is confirmed, chooses a new password, switches her reminders on or off,
unblocks someone, and signs out. Hana also pays $10 a month to a host's project and once gave
a $5 tip. The website's account page lists both. Her phone shows neither, and nothing on it
hints that they exist.

### 1. What the day's code changes in the plan's decisions

1. **The legal pages (decision 5) are still not decided, so nothing is built on legal text.**
   The website's account page has no link to a legal page of its own, so the Account screen
   gets none either. The three places that already lead to legal text stay as they are. The
   plan's check "the app's legal pages hold no project section" and its walk "the three legal
   pages" fall away until the lawyer has answered.
2. **Reports (decision 4) are already built.** Part 09's address takes a report about a call,
   a request or a host's page and nothing else; a report about a diary post is refused, and
   `app-room-check` plays that. Nothing to build here. A report about a message is part 17b's.
3. **Blocking (decision 3) is already built** where a person blocks: on a request, after
   "End call now", on an instant request. This part adds only the list and "Unblock".
4. **Memberships (decision 1) are already built.** The Account tab has the button "Your
   memberships", and part 13's list follows the switch. The account answer carries no
   membership.
5. **The photo (decision 2) here is only for someone with no host profile,** as on the
   website. A host's photo is on the Hosting screens of part 14; the Account screen says so
   and leads there.
6. **A paused account (decision 6): each step has the gate the website's own form has.** The
   task for this section said "member to read, active to do". The code says something finer.
   On the website a paused person can still save their name and time zone, switch reminders,
   switch emails about followed hosts, unblock, and change their password; only the photo is
   closed to them. The app does the same. The fixed paused notice of part 09a
   (`pausedWords`) is shown on the Account screen as it is on the home screen. The stored
   reason is not read.
7. **The plan checks a pause "made by a person and made by the app".** Both set the same mark
   on the account, and the door reads only that mark. One paused account is checked.
8. **Things the plan or the task named that the website's page does not have:** a person
   cannot change their email address there ("contact support"), and there is no two-step
   sign-in to set up (only Connect's own staff have one, and staff pages are not in the
   apps). Nothing is built for either.
9. **The note for accounts made with Google is not built.** Nobody can sign in to the app
   with Google, so everyone who reaches the Account screen has a password.
10. **A new password does not go through the app's door.** The website's form asks the login
    tool directly, and so does the app, through the kit it already signs in with. The server
    already signs out every other device at each change, whatever is sent.
11. **The reminders switch also rules the phone's reminders** (part 12 reads the same switch
    before it sends "your call is in an hour" to a phone). The website's label says only
    "Email me reminders…". The app shows that label and adds one sentence of its own (see
    the words file, and question 1).
12. **There is no list of money and no total on this page.** The task asked what the totals
    say once projects and tips are left out. The website's account page has no total at all:
    it has two lists of their own ("Projects you support", "Tips you gave"). Section 2 says
    how they are left out.

### 2. The build, file by file

No new package and no migration.

**The shared words: `src/lib/account/account-words.ts`** (new, with a test). A plain file
with nothing of the server in it, because the website's password form runs in the browser
and reads it too. These sentences of the website move there, word for word, and the
website's page, its actions and its password form read them from there:

- *Details:* "Your account", "Your details", "Email: … . To change your email address,
  contact support.", "Your name", "Your time zone (used for the times in your emails)",
  "Save", "Your details were saved.", "Your name must be 2 to 50 characters long.", "Please
  choose your time zone from the list."
- *Ratings:* "Your ratings", the whole explanation ("After a call, each person rates the
  other. … so it says how your calls are now."), "As a host:", "As a customer:", "not enough
  ratings yet". The numbers in the explanation stay inside the server's sentence.
- *ID:* "Your ID", "Confirmed.", "Not confirmed.", "Confirm who you are", "with a photo of
  your ID and a selfie. Hosts need it, and some hosts only take calls from people who have
  done it.", "Hosts you ask for a call can see that your ID is confirmed. They never see
  your ID or the name on it."
- *Password:* "Password", "Current password", "New password (at least 12 characters)",
  "Change password", "Your current password is not right.", "Your password was changed.
  Your other devices have been logged out."
- *Notifications:* "Notifications", "Emails about things that happen (an answer to a
  request, a cancellation, money, a report) are always sent. Reminders are up to you.",
  "Email me reminders before my calls and about requests", "Your notification choice was
  saved.", "Email me about hosts I follow, where I asked for it", "Which emails, for which
  host, is chosen under Hosts you follow. Nothing is sent about a host you have not ticked
  there."
- *Blocked people:* "People you have blocked", "Nobody. You can block someone from a request
  or a call's page.", "Unblock", "Unblocked. They can ask you for calls again."
- *The end:* "To close your account, contact support." (Part 19 replaces it.)
- *Said by the app only:* "This also switches the reminders on your phone on or off."

The photo's sentences go where the photo's words already live
(`src/lib/profiles/photo-words.ts`): the customer's introduction ("You can add a photo.
Hosts you ask for a call see it beside your name. … tries in 24 hours."), "Your photo is on
your Hosting page.", and "Your photo stays as it is until a new one has passed the check."
The website writes "You have no photo yet. Hosts see this letter." beside its own preview;
the app says "Hosts see the first letter of your name.", as part 14 chose for a host.

Where the website's page writes a sentence around a link or a time, it keeps writing it in
pieces, and the test looks for the pieces in the page, as in part 14.

**Not moved, and never read for the app:** "Projects you support", "Tips you gave" and every
sentence under them; the memberships list (part 13 has its own); the note about Google.

**Two small shared steps: `src/lib/account/account-steps.ts`** (new). `saveDetails` (the
name tidied and 2 to 50 characters, the time zone one from the list) and `saveReminders`.
They are today's `saveAccount` and `saveReminders` of `src/app/account/actions.ts`, moved so
that the website's forms and the app call the same code. The other steps already have their
function: `setFollowEmails`, `unblock`, `uploadPhoto`, `removePhoto`.

**The door: `src/lib/app-door/account.ts`** (new) with the answer type `AppAccount` in
`types.ts`. `accountFor(person)` only reads, and builds the answer field by field:

- `details`: the email sentence, the name with its two limits, the saved time zone, and the
  list of time zones the server accepts (as the "18 and terms" step already gets it).
- `photo`: for someone with no host profile, the same shape as part 14's photo part (the
  introduction, the photo's id, "Uploaded" with its time, the yes before the first photo,
  only the buttons that can be pressed; never an Instagram button). A photo Connect removed
  and locked: its sentence, no button. A paused account: no button. For someone with a host
  profile the part is only the sentence "Your photo is on your Hosting page."
- `ratings`: the explanation and two finished lines, such as "As a host: ★ 4.8 from 21
  ratings" and "As a customer: not enough ratings yet" (`averageFor`).
- `identity`: confirmed or not, in the website's sentences, and the button's words when it
  is not. It reads what Connect knows (`identityState`); it does not ask Stripe. The button
  leads to part 06's screen.
- `password`: the form's words and the shortest length.
- `notifications`: the sentence, the reminders switch with the app's extra sentence, and the
  switch for emails about followed hosts. That second switch is absent while such emails are
  off for everyone (they are today), exactly as on the website.
- `blocked`: each person with the name `blockedBy` gives (a host by the name on her page)
  and the id that "Unblock" sends back; or the sentence "Nobody. …".
- `close`: the closing sentence.

**How projects, contributions, diaries and tips are left out.** The door module never calls
`supportedBy`, `tipsBy` or `stateOf`, and imports nothing from `src/lib/contributions/` or
`src/lib/projects/`. So Hana's $10 a month and her $5 tip are not looked up at all for the
app: there is no heading, no count, no amount, no empty place, and no sentence such as "more
on the website". Since the page has no total, no number has to be worked out again without
them. The pause's stored reason is not read either. The switch for emails about followed
hosts is one yes or no with the website's sentence, which names no diary; which emails, for
which host, is part 17's screen, and that screen never shows or sends the diary choice.

**The addresses** (`src/app/api/app/account/`):

- `GET /api/app/account`: the answer. Gate "member" (a paused person may read).
- `POST /api/app/account/[step]` with `details`, `reminders`, `follow-emails`, `unblock`.
  Gate "member", because the website's forms let a paused person do these (point 6). Each
  answers with the website's one sentence; a refusal is the website's sentence too. A value
  of the wrong kind is refused, never read as empty. `follow-emails` is refused while such
  emails are off for everyone. `unblock` can only remove a block of the person's own.
- `POST /api/app/account/photo` (one file in the field "picture") and
  `POST /api/app/account/photo/remove`. Gate "active", as on the website. Both refuse
  someone with a host profile with "Your photo is on your Hosting page." The upload is part
  14's upload, moved into one shared function (`src/lib/app-door/photo-upload.ts`) that both
  addresses call; here it answers in the customer's words ("Hosts you ask for a call see it
  beside your name.").

**The app:**

- `mobile/src/app/(tabs)/account.tsx`: the placeholder card ("What Connect said when the app
  opened", "Ask again") goes. In its place, in the website's order: the paused notice when
  the account is paused; details (name, time zone from a list that opens in place, "Save");
  the photo with the way to its screen; ratings; ID with "Confirm who you are" when it is not
  confirmed; "Change password"; then the buttons that are there today (memberships, Hosting,
  the connection check, and whatever parts 16 and 17 added); notifications; blocked people
  with "Unblock"; "Sign out"; the closing sentence; the app's version in small letters. The
  test screens stay, in a test build only.
- `mobile/src/app/photo.tsx`: part 14's photo screen for Hana. The body of
  `hosting/photo.tsx` moves into one shared piece that is told which answer to read and
  which addresses to send to; both screens use it. The yes before the first photo is asked
  the same way.
- `mobile/src/app/password.tsx`: two fields and one button. `changePassword` is a new
  function in `mobile/src/lib/auth.ts` that takes its turn like the other requests to the
  login tool.
- `mobile/src/lib/account-rules.ts` (with tests): is the answer whole, and what the screen
  shows for it.
- After a saved name or time zone the app asks its opening question again, so the rest of
  the app has the new name.
- A step whose answer never came says "We could not tell whether that was saved" and the
  screen is read again, as on the Hosting screens.

**For the lawyer:** nothing new. The open question about legal text in the apps is already
in `docs/for-the-lawyer.md`.

### 3. How it is tried

**`scripts/app-account-check.ts`** (new), through the app's own addresses, with people the
run signs up itself and removes again:

- *Each refusal of the gate:* signed out, the answer and every step are refused "Please log
  in."; a paused account reads the answer, and its upload and "Remove" are refused "Your
  account is paused."
- *Reading:* Hana's answer, part by part, with exactly the fields listed above and no other;
  reading writes nothing.
- *Details:* a name of one letter and one of 51; a time zone that is not on the list; a
  value of the wrong kind; a name with double spaces saved tidied; read back; the opening
  answer has the new name.
- *Reminders:* off, on, a value that is neither.
- *Emails about followed hosts:* the switch is absent and its step refused, as the server
  stands today.
- *Blocked people:* Hana blocks a host; the list shows her under her page's name; another
  person sending the same id changes nothing of Hana's; "Unblock" with its sentence; then
  "Nobody. …".
- *The photo:* Hana's part with its sentences and no Instagram button; something that is no
  file form refused before anything is read; "Remove" with no photo; a locked photo (its
  sentence, no button, an upload refused); a host gets only the sentence, and both addresses
  refuse her. No picture is really sent (it would go to an outside service); the checking
  itself is `photo-check`'s, and so is "a customer's photo is not shown to a host they never
  asked".
- *Ratings and ID:* "not enough ratings yet" twice; "Not confirmed." with its button, then,
  marked confirmed, "Confirmed." with none.
- *The password,* through the login tool as the app asks it: a wrong current password
  refused; changed; the sign-in that changed it still works; a second sign-in of the same
  person is out; the new password signs in.
- *A paused account:* the steps the website leaves it go through (details, reminders,
  unblock); the pause's reason, written for the run as a sentence about a diary and a
  project, is in no answer.
- *What no answer holds:* Hana is given a monthly contribution and a tip for the run. No
  answer and no refusal holds the project's name, either amount, or the words project,
  contribution, diary or tip; none holds a membership, another person's email address, or
  an account id other than those of the people she blocked.

**The website's own checks that must stay green:** `accounts-check`, `safety-check`,
`photo-check`, `ratings-check`, `follow-emails-check`; `app-hosting-check` (the upload was
moved) and `app-door-check`; lint, the type check and the unit tests, website and app. The
new unit test looks for every moved sentence in the website's page and password form.

**The walk on the phones.** Android test phone, as the test customer: the Account screen
from top to bottom; a new name and time zone saved, and seen on the website; reminders off
and on; the photo (the question first, a picture chosen, passed, shown, removed); someone
blocked from a request, found in the list, unblocked; the password changed while the website
is open in a browser as the same person (the browser is signed out, the phone is not), then
changed back; the account paused by the founder's page (the notice, no photo buttons, a
name still saved), and the pause lifted. As the test host: "Your photo is on your Hosting
page" leads to the photo screen. iPhone simulator: the screen, the time zone list, the
password form with the keyboard open.

**Keeping the 4.9%.** No money moves in this part.

### 4. Questions for the checker

1. **The reminders switch.** In the app the website's label "Email me reminders…" is only
   half the truth, since the same switch stops the phone's reminders. Is one added sentence
   in the app enough, or should the website's label change too (which touches the website's
   words)?
2. **The switch for emails about followed hosts.** Its sentence names no diary, but one of
   the two kinds of email it rules is "she wrote in her diary". Does a switch that also stops
   those emails count as being "about a diary" under the apps' rule? If yes, the switch stays
   off the phone and on the website only. (It is hidden today either way.)
3. **"Unblock" sends back the blocked person's account id,** as the website's form does. No
   other answer of the app carries another person's account id. Is that acceptable for
   someone the person blocked themselves, or should the list carry a made-up key instead?
4. **The new password through the kit on a phone.** The server signs out every device and
   gives the one that asked a fresh sign-in. I could not see in the kit's code (the packages
   are not installed in this copy) that the phone keeps that fresh sign-in. If it does not,
   Hana would be signed out of her own phone at once; the fallback is to say so and send her
   to the sign-in screen. To be seen on the day, before the screen is built around it.
