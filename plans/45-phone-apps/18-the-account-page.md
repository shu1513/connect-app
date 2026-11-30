# Phone apps, part 18: the account page, blocking, the legal pages, a paused account

**Status:** built on 30 November 2026 (see "As built" at the end); the reviewer ran the check
script and looked at the Account screen on the Android test phone the same day. Written 20 November 2026 by the
builder alone. Part of plan 45. Astra checked it once ("ready with changes"); its points are
worked in (the list is at the end). Brought up to date on 27 November 2026, after the website
changed (that list is at the end too). **Decision 5, about the legal pages, is still open:**
nothing is built on legal text in this part, and the question is with the lawyer (see
"Astra's check of the code-level plan", point 5).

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

## Astra's check of the code-level plan (30 November 2026)

"Ready with changes." Five points must be put right, the four questions are answered, and
there are five smaller points. All are taken. **Where this section and the code-level plan
above disagree, this section wins.**

### The five points that change the build

1. **The switch for emails about followed hosts stays on the website. The app does not have
   it at all.** Hana asked on the website for emails when Maya writes in her diary. One such
   email is waiting. If Hana could turn off "Email me about hosts I follow" on her phone, the
   server would drop that diary email, and turning it on again would allow diary emails
   again. So a switch with a harmless label would in truth rule diary mail. What changes: the
   account answer has no field for it, there is no `follow-emails` step, and its two
   sentences are not sent to the app. This holds however the server is set, also on the day
   such emails are switched on for everyone. The website's switch is untouched.
2. **After a new password, the phone registers for notifications again.** Hana changes her
   password on her phone and stays signed in. The server has given her phone a fresh
   sign-in, and her notifications were tied to the old one. Without a fix, Connect would
   quietly drop her next "your call is in an hour", and reopening the app would not repair
   it, because the phone believes it is already registered. What changes: after a password
   change that worked, the app marks this phone's registration as "not confirmed" and runs
   the registration step it already has, with the fresh sign-in. The check script plays it:
   Hana's phone still gets a reminder after the change, while her other sign-in is out.
3. **The two new screens sit behind the same guard as the other signed-in screens.** Hana
   signs out, then opens a saved link to the password screen. She must get the sign-in
   screen. Someone who still owes "18 and terms" must get that step. What changes:
   `password` and `photo` are added to the protected list in the app's frame, beside
   `hosting/photo` and `identity`. The server checks every request as before.
4. **After a saved name, the app does not ask its opening question again.** The opening
   answer always carries the yes or no "are tips on for the apps", also when it is no. It
   says nothing about Hana's own $5 tip, but it is a word about tips, and this part's rule
   is that none reaches the app through the Account screen. What changes: after "Save" the
   app reads the Account answer again and puts the confirmed name and time zone from it into
   what the rest of the app shows. **Recorded for the whole app:** the ordinary opening of
   the app still sends that yes or no, and the app refuses an opening answer without it.
   Part 09a kept that on purpose (the tips switch is the founder's plan of 20 November).
   Taking it out everywhere would mean removing the field and the app's check for it
   together; that is not part of this build.
5. **The note for the lawyer was wrong in two ways, and is corrected.** It counted three
   places where the app leads to legal text. There is a fourth: Hana goes from Account to
   Hosting, applies, and opens the Host Agreement; Maya opens it too when she is asked to
   accept a new version. That agreement speaks about projects, diaries, contributions and
   tips. And the note still proposed leaving out "the parts only about projects", which
   does not reach the paragraphs that mix them with other things. What changes: only the
   entry in `docs/for-the-lawyer.md`, which now names the four places and asks the real
   question (how a frozen, accepted version can be shown or linked from an app that must
   show nothing of those features). Nothing is built. The Account screen gets no legal
   links: the website's account page has none of its own either (its seven links are the
   footer every page has).

### The four questions, as Astra answered them

1. **Reminders: one sentence from the server on the phone is enough.** The website's label
   stays. Under it the app shows "This also controls call and request reminders on your
   phones." (This replaces the sentence the code-level plan proposed.)
2. **Emails about followed hosts: yes, that switch rules diary mail.** It is left out, as
   in point 1.
3. **"Unblock" sends back the blocked person's account id,** as the website's form does. A
   made-up key would protect nothing more: the server removes a block only for the pair
   "the person signed in, and that id", so Ben sending the same id can only touch a block of
   Ben's own. The list carries the id and the name, and nothing else (not the date of the
   block).
4. **The new password: the kit does keep the fresh sign-in.** Astra read it in the installed
   packages. So Hana stays signed in on her phone. The app sends her to the sign-in screen
   only if the next reading of her account says she is signed out. The walk with two
   devices stays.

### The smaller points

- **"Hosting: your membership"** (the button only a host has) is named among the buttons
  that stay. It is not the same as "Your memberships" or "Hosting".
- **The password form** allows at most 128 characters, as the website's does; both fields
  are emptied after a change that worked; and a password that is too short, too long, known
  from a leak, or tried too often gets the sentences the app's sign-up already has.
- **No saved time zone:** the list starts on the phone's own zone if the server accepts it,
  and otherwise on New York, as the website does.
- **The check script** shows one rating that is visible beside one that is not ("As a
  customer: ★ 4.6 from 5 ratings" and "As a host: not enough ratings yet"), and Hana blocks
  the host by reporting her page, so that the list knows the host by the name on her page.
- **The test of the words:** a sentence the website now reads from the words file is tested
  twice (its wording to the letter, and that the website's file reads it from there). A
  sentence the website still writes itself, around a link or a time, is looked for in the
  page's source.

### What Astra found sound, and stays as planned

No list of money, no total and no 4.9% on this screen. The fixed pause notice (it names no
cause, no count and no reporter) stays where it is, in the app. Every reading and step is
for the person signed in. A paused person may save details and reminders, unblock, and
change their password with the current one; the photo needs an account that is not paused.
The email address is changed through support. There is no two-step sign-in to set up here.
A host's photo is on the Hosting screens. The ID line only shows the saved result.

## As built (30 November 2026)

Built by the plan's builder, as the code-level plan says with Astra's changes. No new package
and no migration. Part 19 (deleting an account) is not in this part.

**For the founder, in plain words.** Hana is a customer with no host profile. She opens
"Account" at the bottom of the app. Where a placeholder stood, she now finds the website's
account page, in the same order:

- *Your details.* Her email address, with the sentence that it is changed through support.
  She changes her name to "Hana Sato", picks "Europe/Berlin" from the list of time zones,
  and presses "Save". The app says "Your details were saved.", and the rest of the app
  shows the new name at once.
- *Your photo.* Her photo, or the first letter of her name, and the button "Add, change or
  remove your photo". It opens the photo screen a host already has: choose a picture or
  take one, after the same one-time question about the checking companies.
- *Your ratings.* The website's explanation and two lines, for example "As a host: not
  enough ratings yet" and "As a customer: ★ 4.6 from 5 ratings".
- *Your ID.* "Confirmed.", or "Not confirmed." with the button "Confirm who you are".
- *Password.* "Change password" opens a screen with two fields. She types her current
  password and a new one. The app says "Your password was changed. Your other devices have
  been logged out." She stays signed in on this phone, and the phone quietly registers for
  notifications again, so her next "your call is in an hour" still arrives.
- The buttons from before: "Your memberships", "Hosting", for a host "Hosting: your
  membership", and the connection check.
- *Notifications.* The tick "Email me reminders before my calls and about requests", the
  sentence "This also controls call and request reminders on your phones.", and "Save".
- *People you have blocked.* Each name with "Unblock", or "Nobody. …".
- "Sign out", and "To close your account, contact support."

Hana also pays $10 a month to a host's project and once gave a $5 tip. The website's account
page lists both. Her phone shows neither. The server does not even look them up for the
app, so there is no heading, no number and no empty place where they would be. The switch
"Email me about hosts I follow" is not on the phone either, because it also rules emails
about a diary; it stays on the website.

If Hana's account is paused, she reads the same fixed notice as on the home screen (never
the reason somebody typed). She can still save her details and her reminders, unblock
someone and change her password, as on the website. Her photo is shown with no buttons.

Maya is a host. On her Account screen "Your photo" is one sentence, "Your photo is on your
Hosting page.", and touching it opens her photo screen under Hosting.

**What was built**

- `src/lib/account/account-words.ts` (new, with a test): the sentences of the website's
  account page that the app says too, and the limits of a name and a password. The
  website's page (`src/app/account/page.tsx`), its password form
  (`src/components/auth-forms.tsx`) and "Unblock" (`src/app/report/actions.ts`) read them
  from there. What a person reads on the website is the same, word for word. The website's
  lists of contributions and tips, its switch for followed hosts and its note about Google
  stay written in its page, where the app's door cannot read them.
- `src/lib/account/account-steps.ts` (new): saving a name and time zone, and the reminders
  choice. They were written inside the website's two forms; now the forms
  (`src/app/account/actions.ts`) and the app call the same two functions.
- `src/lib/profiles/photo-words.ts`: the Account page's introduction for a customer's
  photo, "Your photo is on your Hosting page.", "Your photo stays as it is until a new one
  has passed the check.", and two sentences only the app says ("You have no photo yet. Hosts
  see the first letter of your name." and the button's words). The website's page reads the
  introduction from there.
- `src/lib/app-door/account.ts` (new) and the answer type `AppAccount` in
  `src/lib/app-door/types.ts`: the answer, built field by field with the website's own
  functions. It only reads.
- `GET /api/app/account`, and `POST /api/app/account/details`, `reminders` and `unblock`:
  for "member", so a paused person can read and do these, as on the website. There is no
  step for the emails about followed hosts.
- `POST /api/app/account/photo` and `POST /api/app/account/photo/remove`: for an account
  that is not paused. A host is refused with "Your photo is on your Hosting page."
- `src/lib/app-door/photo-upload.ts` (new): part 14's upload, moved into one function that
  the host's address (`src/app/api/app/hosting/photo/route.ts`) and the new one both call.
  Nothing about a host's upload changed.
- The app:
  - `mobile/src/app/(tabs)/account.tsx`: the Account screen.
  - `mobile/src/ui/photo-screen.tsx` (new): the photo screen, moved out of
    `mobile/src/app/hosting/photo.tsx`. That file and the new `mobile/src/app/photo.tsx`
    each tell it which answer to read and where to send.
  - `mobile/src/app/password.tsx` (new), with `changePassword` in `mobile/src/lib/auth.ts`
    and its two small rules in `mobile/src/lib/auth-rules.ts`.
  - `mobile/src/lib/account-rules.ts` (new, with a test): is the answer whole, which time
    zone the list starts on, and what to say after a step.
  - `mobile/src/app/_layout.tsx`: `photo` and `password` are in the protected list.
  - `mobile/src/lib/opening.tsx` and `opening-rules.ts`: the name and time zone the Account
    screen has just read are put into what the rest of the app shows.
  - `mobile/src/lib/phone-notices.ts` and `phone-notice-rules.ts`: registering the phone
    again after a new password.
- `docs/for-the-lawyer.md`: the entry about legal text in the apps is rewritten (four
  places, and the real question).
- `scripts/app-account-check.ts` (new): see below.

**How each of Astra's five points was built**

1. *Emails about followed hosts:* no field, no step, no sentence in the app. A unit test
   holds the door to that (it may not read that switch), and the check script asks for the
   step and must get "not found".
2. *Notifications after a new password:* `registerPhoneAfresh` marks the phone's registration
   "not confirmed" and runs the ordinary registration step. The password screen calls it
   after a change that worked.
3. *The guard:* both screens are in the same protected group as `hosting/photo` and
   `identity`.
4. *No opening question after "Save":* the Account screen never asks `/api/app/start` after
   a step. It reads the account again and hands the confirmed name and time zone to the
   rest of the app (`withDetails`). Like every screen, it still asks the opening question
   when the server refuses it (signed out, or this copy too old).
5. *The lawyer's note:* corrected, as above. Nothing built.

**The builder's choices (small, unconfirmed)**

- The way to the photo screen reads "Add, change or remove your photo". The website has no
  such button (its form is on the page itself).
- For a host, the sentence "Your photo is on your Hosting page." is itself what is touched.
- Reminders are a tick and "Save", as on the website. The tick alone saves nothing.
- The time zone is found by typing a city, as in the last step of signing up. The link
  reads "Change your time zone" and "Close the list".
- "Unblock" asks no "are you sure?" (the website does not either).
- The button "Confirm who you are", which stood on the placeholder for everyone, is now
  inside "Your ID" and only there while the ID is not confirmed.
- The name and time zone are handed to the rest of the app after every whole reading of the
  account, not only after "Save" (a name changed on the website shows up too).
- After a password change with no clear answer (the connection dropped), the app reads the
  account once more. If the server then says she is signed out, she gets the sign-in
  screen.
- A step sent with a value of the wrong kind for reminders or "Unblock" gets the door's
  general sentence, "That could not be used. Please try again."
- The fixed pause notice stays written in the app, as on the home screen (Astra: only to
  be moved to the server if "every sentence is the server's" is meant to the letter).

**Checked by the builder**

- The type check, website (after `next typegen`, as the project's own `typecheck` does) and
  app: passed.
- Lint of every file changed or added (website), and `expo lint` (app): passed.
- The website's unit tests: 1445 of 1445 passed, the 9 new ones among them.
- The app's unit tests: 283 of 283 passed, the 16 new ones among them.
- The new unit tests: every moved sentence to the letter; that the website's page, form and
  actions read them from the words file; the pieces the page still writes around a link;
  that the words file holds none of the words "project", "contribut", "diary", "tip",
  "membership" or "follow"; that the door reads no contribution, tip, membership, pause
  reason or followed-hosts switch, and has no step for that switch; the app's check of an
  answer (a host, a customer, a locked photo, each missing part); the time zone the list
  starts on; what is said after a step; the outcomes of a new password; the phone's
  registration after a new sign-in; the name handed to the rest of the app.

**The check script (written by the builder, run by the reviewer)**

`scripts/app-account-check.ts` needs the shared test website. Its cases: signed out at every
address; a step that does not exist, and the step for followed-host emails ("not found");
Hana's answer part by part, with exactly its fields; reading writes nothing; a name of one
letter and of 51, a time zone not on the list, values of the wrong kind, a name with double
spaces saved tidied, the opening answer with the new name; reminders off, on, and a value
that is neither; Hana reports Maya's page from the app, finds her in the list under the
name on her page, Ben sends the same id and changes nothing, "Unblock", then "Nobody. …";
the photo part with no Instagram button, what is no file form, a form that is too large,
"Remove" with and without a photo, a locked photo, a host at both photo addresses; "not
enough ratings yet" twice, then "As a customer: ★ 4.6 from 5 ratings" beside a host line
with none; the ID not confirmed and confirmed; a paused account (reads, no photo buttons,
upload and "Remove" refused, details, reminders and unblock go through, the typed reason in
no answer); the password through the login tool (a wrong current password, signed out, too
short, changed, the phone's sign-in still works, the other sign-in is out, the new password
signs in and the old one does not); **the phone's notifications after the change** (a
reminder is dropped for the old registration, the phone registers again, the next reminder
is handed over while the other sign-in is out); and at the end, with a monthly contribution
and a tip written for Hana at the start: no project's name, no amount, none of the words
project, contribution, diary, tip, membership or follow, no other person's email address,
and no account id but Maya's in Hana's own list.

Three things in it rest on reading the code, not on a run: the numbers the login tool
answers with (400 for a wrong or too short password, 401 when signed out), that the
script's own cookie jar picks up the fresh sign-in after the change as it does after
signing in, and the notification stand-in (copied from `app-notices-check`).

**Checked by the reviewer (30 November 2026),** on a freshly started test website, after the
fixes from Astra's look at the code (below):

- `scripts/app-account-check.ts`: 72 checks, all pass on the first run.
- Unchanged and green: `accounts-check` (219), `app-hosting-check` (81),
  `app-notices-check` (70), `photo-check` (293).
- Lint, the type check and the unit tests, website and app: passed.

**On the phones (30 November 2026).** Android test phone, as the test customer. The Account
screen shows, from top to bottom: "Your details" (the email address with "To change your
email address, contact support.", the name, the time zone); "Your photo"; the ID check's
state with "Confirm who you are"; "Password" with "Change password"; the ways to "Hosts you
follow", "People you have talked to", "Your memberships" and "Hosting"; "Notifications" with
the reminder tick and its sentence; "People you have blocked" ("Nobody. …"); "Sign out"; and
"To close your account, contact support." The password screen opened with its two fields,
the current password and the new one. The password was not changed.

**Not walked on the phones:** a real password change on two phones. The check script covers
it through the app's own addresses.

**Not built, on purpose:** deleting an account (part 19); any legal link on the Account
screen; the switch for emails about followed hosts; the note for accounts made with Google;
changing an email address; anything about two-step sign-in. Part 17 (following) is not
built yet, so nothing of it is on this screen.

## Astra's look at the code (30 November 2026)

"Ready with changes." Astra found no way for Ben to change Hana's settings, password or
email. It asked for four fixes and named six smaller points. The four fixes and five of the
smaller points are taken; one smaller point is left out (below). **Where this section and
"As built" above disagree, this section wins.**

### The four fixes, all taken

1. **Leaving the password screen could silently stop reminders.** Hana changes her password
   and presses Back while the app is still reading her account again. The change had
   worked, but the app only repaired the phone's registration for notifications if she was
   still on the screen. She would have missed every later "your call is in an hour".
   *Now:* the repair is asked for the moment the change is known, before anything else, and
   it no longer matters which screen is in front. When its turn comes it looks who is
   signed in: if Hana has signed out meanwhile, it does nothing.
2. **A lost answer could leave the phone holding the wrong registration number.** After the
   change the phone sent its old registration number again. That number is taken on the
   server, so the server made up another one. If that answer was lost, Hana's phone knew
   only the ended registration, and the next try could replace the working one and throw
   away a reminder that was waiting. *Now:* the phone makes up a fresh number and writes it
   down before it asks, as it does for a first registration. A second try uses the same
   number, and the server sees that it is the same registration. The check script plays the
   lost answer.
3. **A refusal could leave private things on the screen.** Hana changes her password on the
   website. Her phone reads Account and gets "Please log in." If the connection dropped
   before the app's next question went through, her email address and her blocked list
   stayed visible. *Now:* the moment the server refuses the reading, the Account screen
   takes everything of hers off the screen, and the password screen takes away its form and
   what was typed. The app's opening question then moves her on, as before.
4. **The check script's privacy check was wrong in both directions.** It read Maya's own
   account and then failed because Maya's email address was "in an answer", which is
   correct. And it accepted Maya's account id anywhere in an answer of Hana's. *Now:* the
   script notes who asked for each answer. A person's email address may stand in one place,
   the sentence about it in their own details. Maya's id may stand in one place, the list of
   people Hana blocked, and only while that block stood. Everything else in every answer
   must hold neither.

### The smaller points

- *Taken:* **typing was wiped by a slow reading.** Hana ticks reminders, presses "Save",
  and types a new name while that is being saved; the name vanished when the screen read
  again. Now what is typed or chosen after a press stays on the screen.
- *Taken:* **a lost answer to a new password said "try again".** The password may well have
  been changed. Now the app only says "changed" for the login tool's own "done". With no
  clear answer it says: "We could not tell whether your password was changed. If you are
  asked to sign in, try the new password first, then the old one." The sentence is the
  server's, handed over with the form. The phone's registration is repaired in that case
  too, and the account is read again.
- *Left out:* **the time zone list's own words** ("Find your time zone", "A city, for
  example London", "No time zone with that name…") are written in the app. The last step
  of signing up already uses the same list with the same words, so this screen adds
  nothing new. Not needed now.
- *Taken:* **"reading wrote nothing"** said "no calendar" and did not look. It looks now.
- *Taken:* **"no amount of money"** missed plain numbers of cents. The script now reads
  every number in every answer: the only ones allowed are the four limits of the two forms
  (2, 50, 12, 128).
- *Taken:* **the password checks were too loose.** The script now asks for the exact
  refusal ("too short" for 11 characters, "wrong email or password" for the old password),
  and compares Hana's sign-ins before and after: all old ones gone, exactly one new one,
  and that new one is what her phone holds.

### What changed in the code

- `mobile/src/app/password.tsx`, `mobile/src/lib/phone-notices.ts`,
  `mobile/src/lib/phone-notice-rules.ts` (fixes 1 and 2).
- `mobile/src/app/(tabs)/account.tsx` and `mobile/src/app/password.tsx` (fix 3, and the
  typing that stays).
- `mobile/src/lib/auth-rules.ts`, `mobile/src/lib/auth.ts`, and the new sentence in
  `src/lib/account/account-words.ts` with its field `password.notKnown` in the answer.
- `scripts/app-account-check.ts` (fix 4, the three smaller points, the lost answer).
- The unit tests for each of these.

**Checked by the builder:** the type check, lint and unit tests, website (1445 of 1445) and
app (285 of 285). The reviewer ran the check script afterwards (see "Checked by the
reviewer" in "As built").

**Still only to be seen on real phones:** that the phone keeps the fresh sign-in after a
new password, and the walk with two devices for the notifications.

