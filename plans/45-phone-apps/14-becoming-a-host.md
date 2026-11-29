# Phone apps, part 14: becoming a host (the profile and the photo)

**Status:** being built, in three pieces (see "Read against the code on the day it is built"
at the end). Written 20 November 2026 by the builder alone. Part of plan 45. Astra
checked the first draft ("not ready"); it was split in two (this part and 14b, the ID check,
payouts and proving a social account) and every point is worked in (the list is at the end).
Brought up to date on 27 November 2026 (the list is at the end). The first note written here
that day said that nothing had changed; that was wrong, because it compared with the day
part 09 was merged and not with the day this plan was written. Astra's check found it.

## For the founder: what this is

The forms of the website's Hosting page, from the app: applying, the profile, the languages,
the price, the photo, the rules a host sets. You still approve hosts on the admin page of the
website.

## What is there today (read in the code)

`src/app/host/page.tsx` (748 lines on 27 November), `src/app/host/actions.ts`, `src/lib/profiles/`:

- **Applying** (`createProfile`): the display name, the public handle (chosen once; it and the
  country cannot be changed afterwards), the country (of 33), "about", the languages (1 to
  5), the price.
- **Two things every host must also give** (plan 46, decisions 8 and 10; merged after this
  plan was written): she **accepts the Host Agreement**, by a tick beside a link to the
  exact version the form shows, and that version is recorded with the acceptance
  (`acceptHostAgreementIn`); and she says whether she offers calls **as a business or as a
  private person** (`sellerKind`), which her page then shows. An application without either
  is refused. A host from before these existed, or one who must accept a new version of the
  agreement, is asked in a box at the top of the Hosting page (`answerHostBox`), with words
  that fit what is missing. A version whose day has not come yet is announced there ahead
  of time. Which agreement a host held when a payment was made later decides whether money
  she owes back can be taken by the app itself (part 16b).
- **A top price** (plan 48): no host can set a price above the highest allowed, which is the
  same for everyone unless the founder gave her a higher one (`topPriceOf`,
  `hostPriceProblem`). If the founder lowers her top price below her price, her price drops
  at once and she is told by email (unless her account is closed). **Both her own form and
  the founder's are held by one floor:** a regular price cannot go below a member price
  that is in use, so the founder's lowering can be refused too. "In use" means the higher of: the price of a
  membership offer she has switched on (even before anyone has joined), and the price of
  any month that is to be paid, held or running.
- **The ordinary form for changing her profile** also carries "business or private", so an
  approved host can change that answer there at any time.
- **Changing** (`saveProfile`): a new display name on an approved profile goes for approval
  again; a declined profile can be sent again; `setHidden` hides her page.
- **Social accounts** entered by hand: `addSocial`, a code to put in the bio that runs out
  and can be replaced, `socialReady` ("Check now": by itself for Instagram and YouTube when
  their keys are set, by hand otherwise), `removeSocial`. **An approved host** must keep one
  confirmed account; before approval the last one can be removed.
- **The photo:** uploaded (`/photo`), or taken from Instagram or TikTok (`usePhoto`,
  `useTikTokPhoto`), updated, removed (`removeOwnPhoto`), each checked before it is shown; a
  photo can be locked by the founder (plans 29, 33, 35).
- **Rules she sets:** the cancellation rule (`saveCancelRule`), "verified customers only"
  (`saveVerifiedOnly`).
- **What she still needs,** shown on the page: approval, a confirmed account, the ID check,
  for paid calls the payout account, and hours.
- The page also holds her project (`runningProjectOf`, `startProblem`), which is left out.

## Decisions (the builder's)

1. **Plain app screens on the same functions,** with the same limits and sentences: apply
   (with the handle and country said to be for good before they are saved), change, send
   again after a decline, hide, the cancellation rule, verified customers only.
2. **Social accounts by hand** work as on the website: add, the code, "Check now", a new code
   when one ran out, remove, with the rule about the last confirmed one as the server has it.
   Proving an account by signing in at TikTok or Meta is part 14b.
3. **The photo** is chosen from the phone's pictures or taken with its camera, made smaller on
   the phone, and sent to a twin of the website's upload address, through the same checks.
   **Before the first photo is sent, the app says who will look at it and why** (the checking
   services the privacy page names, to keep unsuitable pictures out) and the person agrees.
   Apple asks for a plain yes before personal data goes to another company, a company that
   checks pictures by machine included. **The same yes is asked before a photo is taken from
   Instagram or TikTok,** since that picture goes to the same checking services; on the
   website there is no such step today, and the app does not copy that.
   Taking it from Instagram or TikTok (after the yes described above), updating and removing
   work as on the website. A locked photo is shown as locked.
4. **"What you still need" is one list at the top, from the server.** Each line leads to its
   screen (the ID check and the payout account to part 14b's).
5. **The project part of the Hosting page is not in the app,** and the app's answer is built
   without it.
6. **The Host Agreement and "business or private" are part of applying in the app** *(added
   27 November)*, exactly as the server asks for them: the app shows the agreement through
   the reader it already uses for legal text (parts 03 and 06), sends back the version it
   showed, and is told "these documents have changed, please read them again" when that
   version is no longer the current one. The box for a host who still owes one of the two
   answers are at the top of the app's Hosting screen with the server's words. The notice
   of a coming version is there too, in the fixed words part 09a, decision 7, gives such a
   notice (the document, the day, a link), without the version's free-text summary. The app's form for changing a profile carries "business or
   private" too, as the website's does. How the agreement's own text is shown where it speaks about
   projects is part 18's open decision 5; this part is not built before that is settled.
6a. **What the team typed is not sent to the apps.** Where the website shows words a person
   at Connect typed freely (they can be about anything, a tip or a diary post included), the
   app shows a fixed sentence in their place, "The reason is in the email we sent you, and
   on the website.", and keeps everything else: the figures, the decision, the deadlines,
   the right to object. On the Hosting screen that is the note a
   person at Connect writes when a profile is declined or suspended.
7. **The price field takes the server's limit and the server's sentence** *(added 27
   November)*, for a price above her top price and for one below a member's price. The app
   knows no limit of its own.

## How it is tried

- `accounts-check`, `photo-check`, `abroad-check`, `verified-check` unchanged and green.
- Check script for the app's addresses: each rule of applying and changing with its sentence;
  the handle and country cannot be changed; the last confirmed account of an approved host
  cannot be removed, and of an unapproved one can; a code that ran out; an upload that is too
  big or not a picture; a locked photo; no project field in the answer.
- On the Android test phone, with pictures: a new host from nothing to "waiting for
  approval"; the photo from the phone's pictures; the rules; hide.

## Keeping the 4.9%

A host setting her own price for one-to-one calls is not a purchase. No project.

## Astra's check (20 November 2026): "not ready", now worked in

1. *Proving an account from the app, as first written, could be finished by someone else.*
   Moved to part 14b and redone.
2. *Each outside company needs a return path that really works.* Part 14b.
3. *Missing:* choosing the handle, that it and the country are for good, the rule about the
   last confirmed account being for approved hosts only, the code running out, sending again
   after a decline, updating and removing a social photo, a locked photo. Added.
4. *The project panel's reads must be left out of the answer.* Decision 5.
5. *Too big for one part.* Split.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123, compared with the day this
plan was written (20 November), after Astra's check of the first update.

1. *A host accepts the Host Agreement and says "business or private"* (plan 46). "What is
   there today"; decision 6.
2. *A top price per host* (plan 48). "What is there today"; decision 7.

This plan is read against the code once more on the day it is built.

## Astra's second check (27 November 2026), worked in

1. *"Business or private" can also be changed on the ordinary form, and a price cannot go
   below a member's price.* "What is there today"; decisions 6 and 7.

## Read against the code on the day it is built (29 November 2026): the code-level plan

Read against `main` after pull request 140. `src/app/host/page.tsx` is 748 lines and
`src/app/host/actions.ts` 342; nothing in "What is there today" has changed since 27 November.
Where this section and the decisions above disagree, this section wins.

### 1. The Host Agreement is opened on the website, as the welcome step opens the terms

Decision 6 said that this part is not built before the open question of part 18 (how legal
text is shown inside the app where it speaks of projects and tips) is settled. That question
waits for the lawyer. **It does not have to hold this part up,** because nothing here needs
legal text inside the app: the app's welcome step (part 03, built) already asks a person to
accept documents that speak of projects and tips. It names each document, opens it on the
website in the phone's browser, and sends back the name and version it was shown; the server
refuses a version that is no longer the current one. **Applying to host does exactly the
same** with the Host Agreement (`agreementsToAccept("hosting", now)`, `shownFrom`), and so
does the box for a host who still owes an answer. No sentence of the agreement is shown in
the app, and nothing new is built on legal text. The notice of a coming version uses the
fixed words the welcome step already has (`comingShown`).

*This is the builder's choice, made because the founder said on 27 November to build every
part without stopping. It is written into `docs/for-the-lawyer.md` beside the open question.*

### 2. Three pieces, each with its own pull request

1. **The Hosting screen, applying, changing, the rules.** No new package.
2. **Social accounts by hand** (add, the code, "Check now", a new code, remove).
3. **The photo** (from the phone's pictures or its camera, the yes before the first one,
   from Instagram, update, remove, a locked one). Two new packages
   (`expo-image-picker`, `expo-image-manipulator`), so both test apps are rebuilt.

**Not in this part:** the photo from TikTok. On the website it needs a sign-in at TikTok
each time (Connect keeps no key from TikTok), which is an outside page with a way back into
the app: part 14b's. The ID check and the payout account are 14b's too; this part's list
"what you still need" leads to the ID check screen that exists (part 06) and says of the
payout account that it is set up on the website until 14b is built.

### 3. One file of words, one of steps (the pattern of parts 13 and 13b)

- **`src/lib/profiles/hosting-words.ts`** (new, with a test that pins every sentence): the
  sentences that today sit inside `page.tsx` and `actions.ts` and that the app needs too: the
  list "Getting started" with its notes for each state (`gettingStarted(facts)`), the three
  wordings of the box at the top (`hostBoxWords`), "business or private" with its hint, and
  every sentence an action answers with (sent for approval, saved, hidden, the cancelling
  rule, verified customers only, each outcome of "Check now", the photo's). The website's
  page and actions import them; what a person reads there does not change by a letter.
- **`src/lib/profiles/hosting-steps.ts`** (new): the few lines of the website's form
  functions that are a rule and not form-reading, so that the app's addresses run the very
  same: a typed price turned into cents (`priceCents`), and saving the cancelling rule
  (`saveCancelRuleFor(userId, minutes)`, with its list of allowed choices). Everything else
  is already a function of `src/lib/profiles/profiles.ts` (`createHostProfile`,
  `updateHostProfile`, `answerHostBox`, `setProfileHidden`, `addSocialName`,
  `socialNameReady`, `removeSocialName`) or of `photo.ts` (`takePhoto`, `removePhoto`), and
  `setVerifiedOnly`. No rule about a profile changes, and none is copied.
- **`src/lib/app-door/hosting.ts`** (new): builds the app's answer from the same reads the
  page makes (`identityState`, `holdsHostAgreement`, `agreementsToAccept`, `getHostSettings`,
  `hoursAndTimeOff`, `ownPhotoState`, `topPriceOf`), and **never reads a project**
  (`runningProjectOf`, `startProblem`): decision 5.

### 4. The app's addresses (`src/app/api/app/hosting/`)

Reading is for a signed-in person ("member", a paused one too, as the website's page is);
every change is for an active one ("active", as `requireActiveUser`).

| Address | What it calls |
| --- | --- |
| `GET /hosting` | the answer below |
| `POST /hosting/apply` | `createHostProfile` (with the agreement shown and "business or private") |
| `POST /hosting/profile` | `updateHostProfile` |
| `POST /hosting/box` | `answerHostBox` |
| `POST /hosting/hidden` | `setProfileHidden` |
| `POST /hosting/cancel-rule` | `saveCancelRuleFor` |
| `POST /hosting/verified-only` | `setVerifiedOnly` |
| piece 2: `POST /hosting/accounts`, `…/accounts/[id]/ready`, `…/accounts/[id]/remove` | `addSocialName`, `socialNameReady`, `removeSocialName` |
| piece 3: `POST /hosting/photo` (the picture's bytes), `…/photo/instagram`, `…/photo/remove` | the upload's own function, `takePhoto`, `removePhoto` |

**The answer** (`AppHosting`): the list "what you still need" (each line: done or not, its
sentence, its note, and where it leads in the app, or that it is done on the website); the
box at the top if one is owed (its words, the documents to open with their versions); the
profile as it stands (status in the server's words, the fields, whether it is hidden) or the
empty form; for the forms: the countries, the languages, the limits of each field, and the
price field's own sentence (free, or up to her top price) so that the app knows no limit;
"business or private" with its hint; the rules (the cancelling choices with the chosen one,
verified customers only); from piece 2 the accounts; from piece 3 the photo.
**Left out:** the project, earnings and memberships (their own parts), and the reason a
person at Connect typed when a profile was declined or suspended (`decidedReason`), in whose
place stands the fixed sentence of decision 6a.

A change answers with the sentence the website shows after the same step, and the screen
reads the whole answer again.

### 5. The app's screens

- **`mobile/src/app/hosting/index.tsx`:** "Hosting", reached from the Account tab (for
  everyone: someone who is not a host applies here). The list, the box, the profile's state,
  the rules, links to the forms. A host's existing entries (her membership, requests,
  "available now") stay where they are.
- **`mobile/src/app/hosting/profile.tsx`:** one form for applying and for changing. Applying
  shows the handle and the country with the sentence that they cannot be changed later, and
  asks once more before sending ("Send for approval" / "Not yet"). The Host Agreement is a
  link that opens the website, and a tick.
- Pieces 2 and 3 add `hosting/accounts.tsx` and `hosting/photo.tsx`.
- **`mobile/src/lib/hosting-rules.ts`** (with tests): whether an answer is whole
  (`isHosting`), and what the form sends.

### 6. The photo (piece 3)

- The phone's own picture chooser or camera; the picture is made smaller on the phone (the
  longest side as the server's rule has it) and sent as its bytes to `POST /hosting/photo`,
  which runs the website's upload function with its checks.
- **Before the first photo is sent, or taken from Instagram,** the app shows the server's
  words on who looks at a photo and why (the checking services, by the names the privacy
  page gives them) and the person presses "I agree". The yes is kept on the phone for that
  person; it is asked once.
- A locked photo is shown as locked, with no button.

### 7. The check script and the walk

`scripts/app-hosting-check.ts` (new): each rule of applying and changing with its sentence
(a missing tick, a version that is no longer current, a missing "business or private", a
taken handle, a price above the top price and below a member's price, a new display name on
an approved profile going back to approval); the handle and the country cannot be changed;
send again after a decline; hide; the two rules; a paused person can read and cannot change;
**no project, earnings or membership field in the answer, and no typed reason**; piece 2: the
last confirmed account of an approved host cannot be removed and of an unapproved one can, a
code that ran out; piece 3: a picture that is too big or is no picture, a locked photo.
`accounts-check`, `photo-check`, `abroad-check`, `verified-check` unchanged and green.
On both test phones: a new host from nothing to "waiting for approval"; a change; hide; the
rules; then, with their pieces, an account with its code, and a photo from the phone's
pictures.

### 8. Questions for the checker

1. Is section 1 sound: does opening the Host Agreement on the website, as the welcome step
   opens the terms, keep both the apps' rule and a truthful record of what was accepted?
2. Is anything in the answer of section 4 about a project, a contribution, a diary or a tip,
   or could a sentence that is moved into `hosting-words.ts` carry one in?
3. Is anything in sections 3 to 6 more than decisions 1 to 7 need?

## Astra's check of the code-level plan (29 November 2026): "ready with changes", worked in

Astra found section 1 sound (the phone already may open the versioned Host Agreement link,
the website shows that exact version, and both ways of accepting need a version). Where this
section and the code-level plan above disagree, this section wins.

1. *The box's answer read the clock before it waited for its locks,* so an answer sent just
   before a new version took effect could record the old one after the change. **Changed in
   the shared function:** the clock is read after the locks, right before the acceptance is
   written. A tick that is not set sends no version at all, as the website's form does.
   After "these documents have changed" the app reads the documents again and clears the tick.
2. *The answer names the agreement twice:* the documents to accept today (for the empty
   form and for the box), and each coming version of the Host Agreement in fixed words (the
   document, the day, the link) taken from the Hosting page's own filter (`comingVersions`),
   not from the welcome step's helper, which only knows documents for everyone. The
   version's free-text summary stays on the website.
3. *The price:* at least $5 per 15 minutes and whole cents, a new form starts at $20, a
   profile from the time of free calls shows $5 with its sentence. The server sends the
   field's start value, its limits and its sentences. A typed price with a fraction of a
   cent is refused, not rounded.
4. *What only the website's form checked is checked by the app's addresses too,* before
   anything is tidied: "business or private" must be sent when a profile is changed; a
   handle is 3 to 30 letters, numbers and underscores as typed; the name's and the text's
   length; a typed account is at most 200 characters; hide and "verified only" need a plain
   yes or no, and the cancelling rule one of the listed choices (a missing value never
   unhides a page or switches a rule).
5. *What needs a profile says so:* hide, the accounts and the Hosting photo are refused for
   someone who has not applied. The two rules can be set before applying, as on the website.
6. *The list "what you still need" is true in each piece.* Settings are read without writing
   a row; the payout account's state is what was last known, and is said to be set up on the
   website. A line whose screen the app does not have yet leads to the website's Hosting
   page: the accounts until piece 2, the calendar until part 15, signing in at TikTok or Meta
   until part 14b. Where TikTok is proven by signing in, the app says that this is done on
   the website for now.
7. *The photo's upload* is one file named `picture`, sent as the website's form sends it,
   through the app's own sender, to an address for an active person that runs the website's
   upload function with its bounded reading. The phone does not shrink every picture (a
   smaller copy would no longer be recognised as one that was refused before, and a wide
   picture could become too short): it sends the original where that is small enough and of
   an allowed kind, and converts only what needs it.

**Smaller, taken:** the website's exact words about the handle and a wrong country; a paused
account's notice stays; the fixed sentence about the reason is shown only where a reason
exists; the app asks its opening question again after applying; the photo's sentences are
the existing ones, and a lost answer to an upload leads to a fresh look before another try.

## As built, first piece: the Hosting screen, applying, changing, the rules (29 November 2026)

Built by the plan's builder in the desktop session. No new package, no migration.

- **`src/lib/profiles/hosting-words.ts`** (with a test): the sentences of the website's
  Hosting page that the app says too ("Getting started" with each state's note, the box at
  the top, "business or private", where a profile stands, the two rules, each step's answer).
  The website's page and its form functions now read them from there, word for word.
- **`src/lib/profiles/hosting-steps.ts`:** a typed price as cents (a fraction of a cent is
  refused, not rounded), and saving the cancelling rule. The website's forms call them too.
- **`answerHostBox`** reads the clock with its locks held (Astra's point 1).
- **`src/lib/app-door/hosting.ts`** and **`/api/app/hosting`** (the answer) with
  **`/api/app/hosting/[step]`** (`apply`, `profile`, `box`, `hidden`, `cancel-rule`,
  `verified-only`), each on the function the website's form calls, with the checks only the
  website's form itself made (Astra's points 4 and 5). The answer is built field by field;
  it reads no project, writes nothing, and puts a fixed sentence where a person at Connect
  typed a reason.
- **The app:** "Hosting" on the Account tab, for everyone
  (`mobile/src/app/hosting/index.tsx`): the list with where each step is done, the box, the
  profile's state, hiding, the two rules. `hosting/profile.tsx`: one form for applying and
  for changing; applying asks once more, with the sentence that the handle and the country
  cannot be changed later. The Host Agreement opens on the website, and its name and version
  go back with the tick. `mobile/src/lib/hosting-rules.ts` (with tests).

**Chosen while building (the builder's):**

- The sentence about the country keeps its words about earnings in US dollars: it is about
  where a host is paid, and she cannot change the country later.
- A step whose screen the app does not have yet says "This is done on Connect's website for
  now, under "Hosting"." It is a sentence and not a link: the phone's browser is not signed
  in as the app is.
- Languages and countries are lists that open in place.

**Checked:** `scripts/app-hosting-check.ts` (new, 43 checks): the answer for someone who is
not a host (and that reading writes nothing); every refusal of applying with its sentence
(no tick, a version that is not today's, no "business or private", a handle as the
website's form would not send it, a price under $5 or with a fraction of a cent, no
language, a country not on the list, a name too long as typed, a paused account); applying,
with the Host Agreement recorded in the version shown; changing (a handle or country sent
along changes neither, a price above the top price, a new name going back to approval, sent
again after a decline); a typed reason never reaching the app; the box; hiding and the two
rules with missing values refused; nothing about a project, a contribution, a diary or a
tip in any answer. `accounts-check`, `photo-check`, `abroad-check`, `verified-check`,
`agreements-check`, `top-price-check`; lint, the type check and the unit tests, website and
app.

**On the phones (29 November 2026).** Android test phone, as the test customer: the Hosting
screen for someone who is not a host; the form sent half-filled (the question "Send for
approval?", then the server's sentence "Choose at least one language…", with what was typed
kept); filled in and sent ("Your host profile was sent for approval…"); the profile shown as
waiting; hidden and shown again; a cancelling rule saved; the change form saved. The profile
was removed again afterwards. iPhone simulator: the Hosting screen.

**Not in this piece:** social accounts (second piece) and the photo (third piece).

## Astra's look at the first piece (29 November 2026): "not ready", five points and seven smaller

Astra found the server's side sound: the website's Hosting page reads and links as before,
a stale or missing version of the Host Agreement is refused on every path, and nothing that
must not reach the app does. The points were about the phone's screens when an answer is
slow or lost, and about the check script.

**Taken:**

- *After a step, the screen could show what was no longer so* (point 1): a host hides her
  page, the server says "hidden", and the reading that follows fails, so the screen still
  said "Your page is public". **Changed:** when what follows a step cannot be read, the old
  state is taken off the screen; the step's own sentence stays, with "Try again". An answer
  that cannot be read is said as "We could not tell whether that was saved".
- *The tick for the Host Agreement could outlive a refusal* (point 2). **Changed:** the tick
  is cleared the moment a press comes back, before anything is read again; nothing can be
  sent until the documents have been read anew; and "Send for approval" sends what is on the
  screen at that moment, not what was there when its question was put.
- *Text typed while a save was on its way was lost without a word* (point 3). **Changed:**
  nothing can be typed or ticked while a sending is under way.
- *The rest of the app kept an old picture of the host* (point 4): after a new display name
  an approved host waits for approval again, and the home page still offered "available
  now". **Changed:** the app asks its opening question again after every step that went
  through, and when it finds an application whose answer was lost (the person is then told
  where the profile stands, and the form becomes the one for changing it).
- *The check script* (point 5) now makes sure, before it signs anyone up, that the website it
  talks to writes to the very database it cleans, and removes everyone it signed up by this
  run's own email addresses.
- *Smaller:* a typed price is only plain digits with at most two after the point ("0x20" and
  "20.000000001" are refused); a value of the wrong kind is refused, never read as empty; the
  payout step says that it shows what Connect last knew; five checks were made to test what
  they say, and the scan for forbidden words reads refusals too.

**Left as it is, with the reason:**

- *Leaving the form with something typed and not sent gives no warning.* The website's form
  gives none either.
- *The price's lowest and highest are not in the answer as numbers.* The app shows the
  server's sentences and sends what was typed; it has no use for the numbers.
- *No check through the app's address for "below a member's price".* The refusal is the
  shared function's own, and `membership-check` plays it; setting up a membership here only
  to see the same sentence pass through is more than this piece needs.

**Checked again after these:** `app-hosting-check` (46 checks), lint, the type check and the
unit tests, website and app; on the Android test phone a rule saved and the form opened.

## As built, second piece: social accounts by hand (29 November 2026)

Built by the plan's builder in the desktop session. No new package, no migration.

- **The words** (`hosting-words.ts`): what the website's forms answer with after "Add",
  "Check now" / "I've done it" and "Remove", and the plain sentences of the list (confirmed,
  the code has run out, the labels). The website's page and form functions read them from
  there. Where the website's page sets the code apart in its own letters it still writes
  that sentence in pieces; a test looks for those pieces in the page, so the two cannot
  drift apart unnoticed.
- **The answer** has a new part, `accounts` (nothing for someone with no profile): each
  account with its name, where it stands in the server's sentences, the code while one is
  wanted, and which of the two buttons there is. The step "prove one account" of "Getting
  started" now leads to the app's own screen.
- **Three addresses:** `POST /api/app/hosting/accounts` (add), and
  `…/accounts/[id]/ready` and `…/accounts/[id]/remove`, on `addSocialName`,
  `socialNameReady` and `removeSocialName`. Adding needs a profile, and the name is checked
  as typed (at most 200 characters), as the website's field checks it.
- **Logging in at TikTok or Meta** is not in the app yet (part 14b). Where the website has
  a button for it, the app says that this is done on the website for now; a TikTok account
  cannot be typed in while it is proven that way.
- **The app:** `mobile/src/app/hosting/accounts.tsx`, reached from the Hosting screen.
  "Remove" asks once more.

**Checked:** `scripts/app-hosting-check.ts` grew to 59 checks: no accounts part and no adding
without a profile; a name that is empty or too long, a network that is none; adding, with
the website's sentence; the code, until when it works and the button; another person can
neither press the button nor remove the account; "I've done it" and what the screen says
while Connect looks; a code that ran out and a fresh one; an approved host's last confirmed
account cannot be removed, and someone not approved can remove theirs. `accounts-check`
(219) unchanged and green. On the Android test phone, as the test host: the list with two
confirmed accounts, a made-up account added, "I've done it", and removed again.

## Astra's look at the second piece (29 November 2026): "ready with changes", four points and five smaller

The website's accounts section and every sentence after "Add", "Check now" / "I've done it"
and "Remove" read word for word as before, and the app gets the code and the button exactly
when the website shows them. The points were on the app's side; all were taken.

- *A press on an old "I've done it" for a TikTok account,* after TikTok's sign-in was
  switched on, was answered with "Press "Connect your TikTok"", a button the app does not
  have. The app is now told where that is done, as it already was when adding.
- *An "Add" whose answer never came* said "check your connection and try again", though the
  account may have been added: adding again would give a new code and make the one just
  given useless. It now says that it could not be told whether it was done, and shows how
  things stand. (The same for every step of the Hosting screen.)
- *"Put the code shown below" could stand above the old code* for a moment. A step's
  sentence is now shown once the screen has been read again.
- *A host with no Instagram name typed in was not told about the other way* (logging in at
  Meta). The screen now says so above the list, where that way is switched on.
- *Smaller:* while a step is under way, and for a paused account, the other buttons cannot be
  pressed; a reading that failed says so also when a list is on the screen; the code can be
  marked and copied; three checks were made to test what they say.

**Checked again after these:** `app-hosting-check` (59 checks), lint, the type check and the
unit tests, website and app.

## As built, third piece: the photo (29 November 2026)

Built by the plan's builder in the desktop session. One new package in the app,
`expo-image-picker` (58.0.10, pinned like the others), so both test apps were rebuilt.

- **The words** (`src/lib/profiles/photo-words.ts`): the photo section's sentences that the
  app says too, what it says first (`photoIntro`, the website's sentence without the part
  about TikTok), and the app's own question before a first photo. A test looks for these
  words in the website's page, its upload address and its buttons, and for the three
  companies' names in the privacy page, so none of them can drift apart unnoticed. The
  website's own files are not changed by this piece.
- **The answer** has a new part, `photo` (nothing for someone with no profile): the photo's
  id, where it came from and when, and only the buttons that can be pressed. A photo that
  Connect removed and locked is said as that, with no button.
- **Three addresses:** `POST /api/app/hosting/photo` (one file in the field "picture", as the
  website's form sends it, read piece by piece and never past the limit, on `uploadPhoto`),
  `…/photo/instagram` (`takePhoto`) and `…/photo/remove` (`removePhoto`). All need a profile
  and an account that is not paused.
- **The picture goes up exactly as the phone hands it over.** The app does not shrink or
  change it (Astra's point 7 on the plan): the server makes its own copy, and recognises a
  picture it refused before by its bytes. An iPhone's own kind of picture is handed over by
  the phone as a JPEG. A picture over 10 MB is refused with the server's sentence.
- **The yes before the first photo** is asked once for each person on a phone, in the
  server's words: that the copy is checked automatically, without the person's name, by
  OpenAI, Microsoft (Azure AI Content Safety) and Sightengine. It is asked before an upload
  and before a photo is taken from Instagram.
- **The app:** `mobile/src/app/hosting/photo.tsx` (from the phone's pictures, or its camera;
  from Instagram where that is offered; remove, which asks once more), reached from the
  Hosting screen, which shows the photo. The app's sender can now send one file
  (`askWithFile`), with the app's own headers and sign-in as for everything else.
- **Not here:** the picture from TikTok (it needs a sign-in at TikTok each time: part 14b;
  the app says that this is done on the website for now).

**Chosen while building (the builder's):**

- No second package for making pictures smaller. The plan's first words ("made smaller on
  the phone") gave way to Astra's point that a changed picture is no longer recognised.
- The app asks for no access to the phone's picture library: the phone's own chooser hands
  over only the picture that was chosen. The camera's permission sentence now also names
  the profile photo.
- The yes is kept on the phone only. The website asks for none; whether it should is a
  point in the lawyer's file.

**Checked:** `scripts/app-hosting-check.ts` grew to 69 checks: no photo part and no upload
without a profile; what is no file form refused before anything is read or counted; a form
whose file is not in the field "picture"; removing with no photo; Instagram without a
confirmed account; a locked photo (the sentence, no buttons, an upload answered "removed by
Connect"); a paused account. No picture is really taken by the script (it would be sent to
an outside service); the checking itself is `photo-check`'s, which is unchanged and green.
Unit tests for the picture's bytes, the file form and the sentences.

**On the phones (29 November 2026).** Android test phone, as the test host: the question
"Before your photo is checked", "I agree", Android's own picture chooser ("Connect will only
have access to the photos you select"), a made-up picture, "Your photo passed the check and
is saved…", the photo on the screen with "Uploaded" and the time, and "Remove" with its
question. iPhone simulator: the same question, the iPhone's own chooser ("Private Access to
Photos"), one of its sample pictures, passed and shown in its circle. Both pictures were
really checked (by the one checking service that is set up on this Mac) and removed again
afterwards. Not tried: the camera (the test phones have none worth the name), and the
Instagram photo (no confirmed Instagram account with a key here).

## Astra's look at the third piece (29 November 2026): "ready with changes", three points and seven smaller

The server keeps the website's limits, who owns what, and the protection of a locked photo;
the picture's bytes arrive exactly as the phone handed them over. Taken:

- *One person's yes could stand for another's* whose id only differs in a sign the phone's
  store cannot keep. The yes now names the very person it was given by, and only counts for
  them.
- *A picture could leave the phone with no sign-in* (it went away while the chooser was
  open); the server refused it unread, but the bytes had been sent. A file is no longer sent
  at all without a sign-in.
- *"Use my Instagram photo" was given 15 seconds,* though fetching and checking can take
  longer; it now waits as long as an upload does.
- *Smaller:* a chooser that is closed leaves what the last step said on the screen; four
  checks were made to test what they say, and a form that says it is too large is played.

**Left as it is, with the reason:**

- *"Your page shows the first letter of your name"* where the website says "this letter"
  beside its own preview: the app's circle shows initials everywhere, and the sentence is
  true of her page.
- *A file form with a malformed boundary* reaches the upload function and counts a try, as on
  the website's own address; *a boundary that happens to appear inside the picture's bytes*
  is as good as impossible (24 random letters).

**Checked again after these:** `app-hosting-check` (70 checks), the app's unit tests, lint and
the type check on both sides.

**CodeRabbit's review of the third piece (29 November 2026): two points, both taken.**

1. *An iPhone hands every chosen picture's bytes over as a JPEG and may still call it a PNG.*
   The app now reads the kind of the picture from its own first bytes and says that to the
   server, whatever the phone calls it.
2. *A picture could be sent after the person had left the screen.* Getting a large picture
   ready can take the phone a while. If Hana leaves the screen meanwhile, or signs out and
   someone else signs in, the picture is no longer sent: the yes and the picture belong to
   the visit they were given in.

Tried again for real on the Android test phone as the test host: a PNG chosen from the
phone's pictures passed the check and was saved; then removed again.
