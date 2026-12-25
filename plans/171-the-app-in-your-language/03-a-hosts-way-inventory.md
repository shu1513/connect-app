# Plan 171, part 3 ("a host's way"): the inventory

Written on 24 December 2026 from the worktree `plan-171-multilingual-app-bde78b`, branch
`feat/languages-2lp-main` (part 2 built, pieces 2a to 2p). Read-only: nothing in the repository was changed
but this file.

**How the counts were made.** The same way as for part 2. A small counting script went over every file and
counted text that looks like English a person can read (quoted sentences, text between tags, aria-labels,
titles), leaving out class names, keys, imports, log lines and programmer messages. Then the words files of a
host's screens were read in full (about 45 files), and the big pages were read by their sentence-building
lines. Every number below is "about". The script counts low where a sentence stands on its own line between
tags (it gave 32 for `src/app/host/page.tsx`, which has about 45) and high in logic files (database and style
text), so those were corrected by eye. The true totals are more likely 10 to 15 percent higher than lower.

**Not opened whole** (only their sentence lines were listed): `src/lib/booking/bookings.ts`, `calendar.ts`,
`kept-times.ts`, `proposals.ts`, `move-call.ts`, `src/lib/profiles/profiles.ts`, the three sign-ins at
Instagram, TikTok and YouTube, `src/lib/payments/collect.ts`, the door files, `src/app/host/page.tsx`,
`src/app/host/statement/page.tsx`, `src/components/calls-calendar.tsx`, `hours-grid.tsx`, and the phone
screens. **Not opened at all** (part 5, only named here): the email files and the notification words.

Paths are from the repository's own folder. "Door" means the addresses for the phone apps under
`src/app/api/app/` and their files under `src/lib/app-door/`. Line numbers are those of 24 December; the
receipt files (`results-words.ts` and its neighbours) were being changed in this worktree on that day, so
their lines may have moved a little.

---

## 0. Six things that are true of all of part 3

1. **Again almost no English is written in the phone apps' own screens.** A host's way has about 1,230
   sentences in server words files, about 165 refusals thrown by server code, about 220 written inside the
   website's pages, about 12 in the door, and about 190 written inside the apps. So part 3 is mainly: words
   files get blanks, and every door answer gets `language`.
2. **None of part 3's door addresses reads `language` yet.** About 37 addresses (listed in section 1) and 15
   door files (`calendar.ts`, `calls-pause.ts`, `choices.ts`, `customer-videos.ts`, `dated-notes.ts`,
   `earnings-shown.ts`, `earnings.ts`, `followers.ts`, `identity.ts`, `insights.ts`, `payouts.ts`,
   `photo-upload.ts`, `posts.ts`, `proposals.ts`, `requests.ts`). Nine more door files already take it for a
   customer and hand a host English on purpose (`hosting.ts`, `calendar-steps.ts`, `now.ts`, `people.ts`,
   `home.ts`, `calls.ts`, `booking.ts`, `room.ts`, `results.ts`).
3. **Part 2 already did half the work on the shared screens.** A request's page, a call's page, the room, the
   receipt, the Home calendar and "Call now" have their sentences in areas. A host's reading of them was left
   on English with a mark in the code: 105 such marks in 47 files say "part 3" (`git grep -n "part 3" -- src
   mobile/src`). There, part 3 only swaps `"en"` for the reader's language and adds the few host-only rows.
4. **The host-only words files are still the old kind.** About 30 files hold objects with functions that glue
   English (`HOSTING_WORDS`, `CALENDAR_WORDS`, `EARNINGS_WORDS`, `PROPOSAL_WORDS`, `POST_WORDS` and so on).
   None is an area yet. They have many more callers than a customer's had: about 1,375 places in about 150
   server and page files, about 500 in 28 unit tests, about 545 in 38 check scripts.
5. **A host reads far more money, hours and dates inside sentences than a customer.** Earnings, fees, the
   hours of a week, "9:00 AM", "Monday", "2 more hours and 30 minutes". Most of it is written by hand in
   English today (section 3.3).
6. **Many host screens carry words of part 4, and words the phone stores do not allow.** "Membership",
   "Project", "Tips", "member months" stand in the Hosting page, the earnings list, the yearly statement,
   the hours screen and the people list. Each needs a decision (section 4) before its piece starts.

---

## 1. By screen

### 1.1 "Become a host" (the public page)

| | Files | About |
|---|---|---|
| Website | `src/app/become-a-host/page.tsx` (two sentences of its own; the rest comes from the words file) | 2 |
| | `src/lib/profiles/become-words.ts` (`BECOME`: title, heading, intro, 4 steps, 6 questions with answers, who can be a host; `becomeButton`, `networkNames`, `whoCreator`, `countriesLine`) | 47 |
| | the same file's `cardTitle`, `cardLine`, `cardPicture` and `preview/route.ts` (the link preview: stays English, as what Google reads did in part 2) | 3 |
| Door | none found | |
| Apps | none found (the apps send a person to the website for this) | 0 |

Special: the answers name fee percentages and "$1" inside sentences; a list of networks ends with "or";
"an" or "a" is chosen by the first letter (`become-words.ts:100`); the country names are joined into one line.

### 1.2 "Share my link"

| | Files | About |
|---|---|---|
| Website | `src/lib/share-link.ts` ("Share my link", "Copy link", "Link copied. Paste it in your bio.", one line of steps for each of YouTube, Instagram, TikTok, X, Facebook and Linktree, and the sentence that goes with a copied link: "Book a one-on-one video call with me: …") | 23 |
| | `src/components/copy-link.tsx` ("Copied") | 1 |
| Door, apps | not read by the apps (only `copy-link.tsx` imports it) | 0 |

Special: the copied sentence is posted by the host for HER followers. It should be said in the host's
language at the moment she copies it, and never changed afterwards. The steps quote other companies' menus
("Edit profile", "Links", "Customization"): a translator must use that company's own word.

### 1.3 The Hosting page: the frame, getting started, applying

| | Files | About |
|---|---|---|
| Website | `src/app/host/page.tsx` (867 lines; the heading "Hosting", the jump links "Profile", "Social accounts", "Photo", "Getting paid", "Cancelling rule", "Who can ask", the links "Requests for calls", "Available hours (and call lengths)", "Test my connection", "On this page:", "Why, and what to do", "Done: ", "To do: ") | 20 |
| | `src/lib/profiles/hosting-words.ts` (`HOSTING_WORDS`, the start and apply half: the steps, the seller question, the apply intro, hints, notices, `agreementTick`, `onWebsite`) | 30 |
| | the same file: `gettingStarted` (6 steps, each with a note and a button label), `hostBoxWords` and `HOST_BOX_NOTICE` (the box for a new version of the Host Agreement or the Identity Check Notice) | 22 |
| | `src/lib/profiles/profiles.ts` (`SELLER_KIND_WORDS`: business or private person) | 3 |
| | `src/app/host/actions.ts` (503 lines; 3 of its own) | 3 |
| Door | `hosting/route.ts`, `hosting/[step]/route.ts`; `src/lib/app-door/hosting.ts` (380 lines; takes `language` for the customer's half only) | 3 |
| Apps | `mobile/src/app/hosting/index.tsx` | 22 |

Special: the tick "I have read and accept the …" and the seller question are agreed to, and recorded
(`agreementAcceptances`, with the occasions `host_application` and `host_new_version`; `seller_kind`). The
jump links "Membership" and "Project" and the two parts they jump to are part 4 (section 4). The same page
file is read by six pieces (section 5).

### 1.4 Her host profile: name, handle, price, the cancelling rule, who can ask, languages

| | Files | About |
|---|---|---|
| Website | `src/app/host/page.tsx` ("My host profile", "Display name (what people see)", "Handle (the address of my page: /h/my_handle)", "About me (up to {n} characters)", "Where are you based?", "Create my host profile", "Save profile", "Save") | 25 |
| | `hosting-words.ts` (`HOSTING_WORDS`, the other half: the cancel rule, "Who can ask me for a call", `CANCEL_RULE_LABEL`, `topPriceWords`) | 27 |
| | `src/lib/profiles/profiles.ts` (about 25 refusals a host can read, thrown as `ProfileError`; about 15 more are the founder's and stay) | 25 |
| | `src/lib/payments/pricing.ts` (3 price refusals), `src/lib/profiles/handles.ts` (4) | 7 |
| | `src/app/host/language-picker.tsx`, `country-field.tsx` | 2 |
| Door | `hosting/[step]` (the same address as 1.3) | 0 |
| Apps | `mobile/src/app/hosting/profile.tsx` | 28 |

Special: the lowest and highest price stand inside sentences as money. The 51 language names
(`src/lib/profiles/languages.ts`) and the 41 country names (`countries.ts`) are not counted: the main plan
takes such names from the device. "the" before a country (`inSentence`) is English grammar.

### 1.5 Her social accounts, connecting them, her intro video, her videos as posts

| | Files | About |
|---|---|---|
| Website | `hosting-words.ts` (`ACCOUNT_WORDS`: the accounts list, the long texts before she connects YouTube, TikTok or Instagram, `earlierAccountWords`) | 40 |
| | `src/lib/profiles/instagram-login.ts`, `tiktok-login.ts`, `youtube-login.ts` (the notices after she comes back from the network) | 20 |
| | `src/lib/profiles/social.ts` (6 refusals; one chooses "an" or "a" by the first letter, line 93) | 6 |
| | `src/lib/intro/words.ts` (`INTRO_WORDS`, with `outcome`: 12 outcomes; four more named `staff…` are the founder's and stay) | 32 |
| | `src/lib/posts/words.ts` (`POST_WORDS`, the half about her videos shown as posts and the slide) | 20 |
| | `src/components/videos-slide.tsx`, `video-posts.tsx`, `intro-video.tsx`, `customer-accounts.tsx`, `src/app/h/[handle]/video-actions.ts` | 2 |
| Door | `hosting/accounts/[id]/[step]`, `hosting/intro/[step]`, `account/accounts/[id]/disconnect`, `account/accounts/[id]/host-videos`, `posts/[id]/hidden` | 0 |
| Apps | `mobile/src/app/hosting/accounts.tsx`, `mobile/src/lib/intro-rules.ts`, `hosting-rules.ts` | 6 |

Special: the texts before connecting describe what Google, Meta and TikTok will show on their own screens.
YouTube connecting is switched off (plan 104) and the intro video waits for a key (plan 136): the sentences
exist in the code and move with the rest, but nobody reads them today.

### 1.6 Her photo

| | Files | About |
|---|---|---|
| Website | `src/lib/profiles/photo-words.ts` (`PHOTO_WORDS`, about 35, and `photoNotice` with about 22 outcomes) | 62 |
| | `src/components/photo-part.tsx` (about 12 sentences written a second time in the component: "Update", "Use my Instagram photo", "Upload a photo", "From {network} @{name}.", "You have no photo yet. …") | 12 |
| | `src/app/photo/route.ts` (5, copies of `PHOTO_WORDS`), `src/app/photo/done/page.tsx` (4) | 9 |
| | `src/lib/profiles/tiktok-photo.ts` | 3 |
| Door | `hosting/photo`, `hosting/photo/[step]`, `account/photo`, `account/photo/remove`, `photos/[id]`; `src/lib/app-door/photo-upload.ts` | 0 |
| Apps | `mobile/src/ui/photo-screen.tsx` (11), `mobile/src/app/photo.tsx`, `mobile/src/app/hosting/photo.tsx` | 13 |

Special: `PHOTO_WORDS.consent` names OpenAI, Microsoft and Sightengine: a person agrees to it by pressing
the button. No recorded version of this sentence was found. The same part stands on a customer's Account
page (plan 132), so a customer reads it too. `photoNotice` glues its outcomes from pieces ("later",
"upload ? … : …"). Three more refusals in `photo.ts` are the founder's.

### 1.7 The ID check's own pages

| | Files | About |
|---|---|---|
| Website | `src/app/identity/page.tsx` (6), `identity/done/page.tsx` (4), `identity/return/page.tsx` (4), `identity/actions.ts` | 14 |
| | `src/lib/safety/identity-words.ts` (`IDENTITY_WORDS`, `HOST_ID_WORDS`, `hostIdNeededWords`, `refusalWords`; 8 more are emails) | 25 |
| | `src/lib/safety/identity.ts` (refusals, `IdentityError`) | 4 |
| | `src/components/host-id-needed.tsx` (the box on a request when her ID is not confirmed yet) | 2 |
| Door | `identity`, `identity/start`; `src/lib/app-door/identity.ts` | 0 |
| Apps | `mobile/src/app/identity.tsx` (3), `mobile/src/requests/id-needed.tsx` | 3 |

Special: `IDENTITY_WORDS.agree` and `own` are agreed to, and the version of the Identity Check Notice is
recorded with each check (`src/lib/safety/identity.ts:122-137`). The notice itself
(`src/app/identity-notice/page.tsx`) is a legal document and stays English.

### 1.8 Changing her country

| | Files | About |
|---|---|---|
| Website | `hosting-words.ts` (`COUNTRY_WORDS`, `MOVE_WORDS`, and the functions `countryChanged`, `moveUnderWay`, `moveAlready`, `moveSwitched`) | 36 |
| | `src/lib/profiles/currency-words.ts` (14 currency names with "the", `ownCurrencyWords`, `signUpCountryNotes`) | 22 |
| | `src/lib/profiles/move.ts` (refusals) | 9 |
| | `src/app/host/move-return/page.tsx`, `country-field.tsx` | 2 |
| Door | `hosting/[step]` | 0 |
| Apps | inside `hosting/index.tsx` and `profile.tsx` (counted in 1.3 and 1.4) | 0 |

Special: `moveSwitched` is glued from "from now on" and "before" halves. The questions before a move are
agreed to. `MOVE_WORDS.switchedSubject` is an email (part 5). Note that the name `MOVE_WORDS` is used twice,
here and in `proposal-words.ts` (moving a call).

### 1.9 Getting paid: the payout account and the fee wording

| | Files | About |
|---|---|---|
| Website | `src/app/host/page.tsx` ("Getting paid", "To host paid calls you set up a payout account…", "My yearly statement") | 6 |
| | `src/lib/payments/payout-words.ts` (`PAYOUT_WORDS`) | 17 |
| | `src/lib/payments/pay-way.ts` (six country names, the fee texts for a host with her own account) | 10 |
| | `src/lib/payments/fee-parts.ts` (`feeRuleWords`, `feeExampleWords`, `feeShortWords`) | 16 |
| | `src/lib/payments/hosts.ts` (6 refusals, `PayoutSetupError`), `own-account-collect.ts` (5) | 11 |
| | `src/app/host/payouts-done`, `payouts-return`; two lines of `earnings-reminders.ts` shown on the page (`STARTED_BY_CONNECT…`) | 5 |
| Door | `hosting/payouts`, `hosting/payouts/start`; `src/lib/app-door/payouts.ts` | 0 |
| Apps | `mobile/src/app/hosting/payouts.tsx` | 2 |

Special: the fee wording is the hardest text of part 3 to cut into whole sentences (section 3.1). Stripe's
own form is Stripe's and already follows the person's language (part 1). The account's description at
Stripe ("Private one-on-one video calls with fans…") and the statement text "CONNECT CALL" stay English.

### 1.10 "My earnings" and collecting

| | Files | About |
|---|---|---|
| Website | `src/lib/payments/earnings-words.ts` (`EARNINGS_WORDS`, `RULES_HEAD`, `COLLECT_REFUSALS`, and the functions `readyWords`, `callsPiece`, `fromWords`, `collectWords`, `collectWordsOwnAccount`, `onePlaceWords`, `waitingWords`, `lastCollectionWords`, `earningsRuleLines`) | 78 |
| | `src/lib/payments/collect.ts` (about 12 refusals a host reads, `MoneyError`; some more are the founder's) | 12 |
| | `src/app/host/earnings.tsx` | 2 |
| Door | `hosting/earnings`, `hosting/earnings/collect`; `src/lib/app-door/earnings.ts`, `earnings-shown.ts` | 0 |
| Apps | `mobile/src/app/hosting/earnings.tsx` ("Are you sure?", "Yes: {button}"), `mobile/src/lib/earnings-rules.ts` ("Hide the list", "Show all {n} lines") | 5 |

Special: many entries are lower-case pieces put after a colon ("ready on", "a refund is on its way",
"member months", "other earnings"). `lastCollectionWords` is a long tree of glued money sentences. The door
decides by the English text of a refusal what an app may show (section 3.4). For the apps, money from
projects and tips is put under "other earnings" (the stores' rule).

### 1.11 "My yearly statement" (website only)

| | Files | About |
|---|---|---|
| Website | `src/app/host/statement/page.tsx` (long explanations) | 28 |
| | `src/lib/payments/statement.ts` (the names of its rows, the twelve month names written by hand at line 118, the file's column names) | 25 |
| | `src/app/host/statement/csv/route.ts` | 2 |
| Door, apps | none | 0 |

Special: it names "Tips" and "Contributions to my project", so its words must sit in a website-only area.
The downloaded file's column names are probably best left English (a file for an accountant): a question for
the founder.

### 1.12 "Available hours": her weekly hours, time off, her choices, call lengths

| | Files | About |
|---|---|---|
| Website | `src/app/host/calendar/page.tsx` (15), `host/calendar/actions.ts` (4) | 19 |
| | `src/lib/booking/calendar-words.ts` (`CALENDAR_WORDS`, about 55; the functions `hoursAddedOn`, `hoursOverlap`, `dayOverlap`, `dayTooMany`, `hoursTooMany`, `hoursLine`, `horizonChoice`, `breakChoice`, `ownLine`; and `DAYS`, `clockWords`, `dayWords`, `zoneWords`) | 74 |
| | `src/lib/booking/calendar.ts` (44 places throw a `CalendarError`; about 30 different sentences) | 30 |
| | `src/components/call-lengths-field.tsx`, `time-zone-select.tsx` | 0 |
| Door | `hosting/calendar`, `hosting/calendar/[step]`; `src/lib/app-door/calendar.ts` (482 lines) | 1 |
| Apps | `mobile/src/app/hosting/calendar.tsx` (14), `mobile/src/lib/calendar-rules.ts` ("1 hour", "{n} hours", "1 minute") | 18 |

Special: hours and days are English by hand: "9:00 AM", "midnight", "Monday", a day written with a fixed
American form (`calendar-words.ts:122`), a raw time-zone key with its underscores swapped for spaces (line
128). The app puts a label in lower case inside brackets: "Change (calendar time zone)"
(`mobile/src/app/hosting/calendar.tsx:33, 482, 542`).

### 1.13 The hours calendar she paints on, and the people waiting on her hours

| | Files | About |
|---|---|---|
| Website | `src/lib/home/hours-draft.ts` (`GRID_WORDS`, with its own day names Monday to Sunday, `everyWords`, `blockWords`) | 60 |
| | `src/components/hours-grid.tsx` ("The week before", "The three days before", "The three days after", "The smaller time to offer", "Close"; glued labels at lines 419, 642, 695, 962), `pick-week.tsx` | 8 |
| | `src/lib/home/wait-spots.ts` (`SPOT_WORDS`, `spotWords`), `wait-hours.ts` (the host's three) | 12 |
| Door | the same as 1.12 | 0 |
| Apps | `mobile/src/hosting/hours-grid.tsx` (4 of its own, and 46 uses of the shared words), `mark-times.tsx` (4) | 8 |

Special: both the website and the apps read `GRID_WORDS` straight from `src/lib/home`, so this object must
be in the apps' own list (`APP_AREAS`). Screen-reader labels are glued with commas and `.toLowerCase()`
("Monday, 9:00 AM – 10:00 AM, only this day"): eight such lines, four in each of the two grids.

### 1.14 "Fewer hours: what happens to my members"

| | Files | About |
|---|---|---|
| Website | `calendar-words.ts` (`CUT_WORDS`, and `cutChange`, `cutSetChange`, `cutNeeded`, `cutOwed`, `cutInvitations`, `cutMoreOffers`, `cutLeaving`, `cutMember`, `cutOpenOffer`), `src/lib/booking/cut-answer.ts` | 30 |
| Door, apps | inside `calendar.ts` and the apps' hours screen | 0 |

**Part 3 or part 4? Unsure.** Every sentence is about members (part 4), but the box stops a host in the
middle of saving her hours (part 3). Recommendation: part 3, in an area of its own (`fewer-hours`), because a
box in English in the middle of a translated save reads as a fault.

### 1.15 "A time for one person" (a kept time)

| | Files | About |
|---|---|---|
| Website | `src/lib/booking/kept-words.ts` (`KEPT_WORDS`; 4 sentences went to a customer in piece 2e; 6 are messages and emails) | 38 |
| | `src/lib/booking/kept-times.ts` (26 places throw; about 8 sentences are not in the words file) | 8 |
| | `src/components/keep-time.tsx` | 1 |
| Door | inside `hosting/calendar/[step]` and `calendar.ts` | 0 |
| Apps | `mobile/src/hosting/keep-week.tsx` | 3 |

Special: `KEPT_WORDS.keptText`, `removedText` and `proposedText` are written by the app INTO the other
person's messages. That is a stored text for another reader (section 3.4), and messages are part 4.

### 1.16 "Requests for calls", her answer, and inviting someone after a call

| | Files | About |
|---|---|---|
| Website | `src/app/host/requests/page.tsx` (1), `request-list.tsx` (3; "{n} minutes, {price}" with the word "free"), `earlier-requests.tsx` | 4 |
| | `src/lib/booking/waiting-words.ts` (`WAITING_WORDS`) | 32 |
| | `src/lib/booking/host-note.ts` (`HOST_NOTE_WORDS`: "{host} wrote: “{text}”") | 6 |
| | `identity-words.ts` (`HOST_ID_WORDS.refused…`, counted in 1.7), `src/lib/home/rules.ts:153` (`callsBeforeWords`), `src/components/customer-details.tsx` ("ID confirmed", "First call with me"), `decline-sure.tsx` | 5 |
| | `src/lib/booking/proposal-words.ts` (`INVITE_WORDS`: the invitation after a call) | 18 |
| | `src/lib/home/invite-hours.ts` (`INVITE_HOURS_WORDS`, `moreWords`), `src/components/invite-hours.tsx`, `invite-hours-box.tsx` | 11 |
| Door | `requests`; `src/lib/app-door/requests.ts`, `choices.ts` | 0 |
| Apps | `mobile/src/app/requests.tsx`, `mobile/src/requests/list.tsx` (4), `asker.tsx`, `earlier.tsx`, `note-page.tsx`, `decline-box.tsx`, `host-note.tsx`; `mobile/src/app/invite-hours.tsx` (3) | 11 |

Special: "Are you sure?" before accepting is glued from a start, a time and an end, and the end is chosen
by comparing the price with the word "free" (`waiting-words.ts:30`). `WAITING_WORDS.newCustomer` and
`noteNotSaved` are also handed to a customer's screens by the door. One request's own page is in section
1.25 (part 2 moved its sentences).

### 1.17 "Propose another time", the proposals page, moving a booked call

| | Files | About |
|---|---|---|
| Website | `src/lib/booking/proposal-words.ts` (`PROPOSAL_WORDS` and `MOVE_WORDS`; about 18 more are emails) | 87 |
| | `src/lib/booking/proposals.ts` (19 throws), `move-call.ts` (18 throws, and 5 stand-ins "Your host", "your customer"); about 15 sentences not in the words file | 20 |
| | `src/lib/home/propose-draft.ts` | 4 |
| | `src/app/proposals/[id]/page.tsx`, `actions.ts`, `src/app/calls/[id]/move/page.tsx`, `actions.ts`; `src/components/propose-times.tsx`, `propose-box.tsx`, `proposal-choice.tsx` | 3 |
| Door | `proposals/[id]`, `proposals/[id]/[step]`, `calls/[id]/move`; `src/lib/app-door/proposals.ts` | 1 |
| Apps | `mobile/src/app/proposals/[id].tsx`, `propose/[id].tsx`, `move/[id].tsx`, `mobile/src/lib/proposal-rules.ts` | 4 |

Special: BOTH sides read these screens (a customer chooses among the times; either side can ask to move).
Part 2 left all of it English, so a customer has an English screen here until this piece is built. Many
sentences end in "… until " and a time is glued on. A time zone is shown as a raw key
(`src/lib/app-door/proposals.ts:23`, `src/app/calls/[id]/move/page.tsx:81`).

### 1.18 "Available now", the host's side

| | Files | About |
|---|---|---|
| Website | `src/lib/booking/now-words.ts` lines 89 to 177 (`NOW_WORDS`: the title, why she cannot switch it on, "on" and "off", `elsewhere`, `lapsed`, `requestsHeading`, accept, decline, block, the box when a request arrives, `payAfterHost…`) | 50 |
| | the same file, lines 181 to 199: English wrappers of a customer's sentences that part 2 moved (`ENGLISH_NOW`, `say(…, "en")`): switched, not counted | 0 |
| | `src/app/api/host/now/route.ts` | 7 |
| | `src/components/now-keeper.tsx` (4), `now-requests-box.tsx` (3: " — {n} minutes, free", "New"), `now-slide.tsx` (2), `now-box.tsx` | 9 |
| | `src/lib/booking/now.ts` (refusals, `BookingError`) | 7 |
| Door | `now`, `now/[step]`; `src/lib/app-door/now.ts:45-90` (`nowFor`) | 3 |
| Apps | `mobile/src/app/now.tsx`, `mobile/src/home/now-row.tsx` (7), `mobile/src/requests/now-requests.tsx` (2), `now-box.tsx` | 10 |

Special: "Answer within " and a clock and an end are three pieces. The slide stands in the top bar of every
page (`src/components/site-page.tsx`, left for part 3 by piece 2b).

### 1.19 Her Home: the host's half

| | Files | About |
|---|---|---|
| Website | `src/app/page.tsx`, the lines marked "part 3" (324, 394, 482, 513, 575, 642, 737, 755, 926): the shortcuts "Hosting", "Available hours", "Earnings", "Hosting settings", "Your page"; "Requests for me"; "See all {n} requests"; the row of people waiting; check-ins; "Follow up"; her numbers; the invitation row | 12 |
| | `src/lib/home/check-in.ts` (`CHECK_IN_WORDS`, `checkInDayWords`, `namesInWords`, `reminderMark`), `src/components/reminder-words.tsx`, `check-in-bell.tsx`, `reminder-box.tsx` | 28 |
| | `src/lib/home/follow-up.ts` (`FOLLOW_UP_WORDS`), `not-lately.ts` (`NOT_LATELY_WORDS`, `lastCallDayWords`) | 14 |
| | `src/lib/missed-calls/words.ts` (`MISSED_CALLS_WORDS`, `pauseBox`; the rest of the file is emails and the founder's), `src/components/calls-pause-box.tsx` | 12 |
| | `src/lib/people/check-ins.ts` (refusals, `ReminderError`) | 7 |
| | `src/lib/home/words.ts` (`HOME_LIST_WORDS.seeAllRequests`), `src/components/home-numbers.tsx` | 2 |
| Door | `home` (shared), `reminders/[step]`; `src/lib/app-door/home.ts`, `calls-pause.ts` | 0 |
| Apps | `mobile/src/app/(tabs)/index.tsx:37`, `mobile/src/home/sections.tsx` ("Requests for me"), `numbers.tsx`, `not-lately.tsx`, `check-ins.tsx`, `reminder-box.tsx`, `waiting-row.tsx` | 10 |

Special: the waiting row cuts one sentence by the LENGTH of another
(`WAIT_WORDS.waiting(n).slice(WAIT_WORDS.waitingPeople(n).length)`, `src/app/page.tsx:588`). The pause box
is glued from parts with a list ("with Sam on <time>, and …").
**Part 3 or part 4? Unsure** for the pause box: "a paused account" is part 4, but this box is about her
calls being paused after two missed calls and stands on her Home. Recommendation: part 3.
The refund row and "member time" on the same page are part 4.

### 1.20 The Home calendar: the host's parts

| | Files | About |
|---|---|---|
| Website | `src/components/calls-calendar.tsx` (11 marks: "earned {x} so far", "{n} requests waiting for my answer", "Answer on the requests page", "My note", "A time I am keeping", "Open Available hours", "My note about {name} for {day}", "earned", "scheduled", " from the calls shown", "Kept: {name}", "Waiting for my answer", "Kept for one person", "1 request", "{n} requests"; glued labels at 659 and 679) | 20 |
| | `src/lib/home/calendar.ts:300-314` (`totalWords`: "This week", "These 7 days", "{n} calls", " hosted") | 4 |
| | `src/lib/people/note-rules.ts` (`DATED_NOTE_WORDS`, `dayWords`), `dated-notes.ts` (5 refusals, `NoteError`) | 17 |
| | `src/components/call-row.tsx:78, 115` (" so far") | 2 |
| Door | `home` (shared); `src/lib/app-door/dated-notes.ts` | 0 |
| Apps | `mobile/src/home/calendar.tsx` (13 marks), `calendar-box.tsx:67`, `call-row.tsx:28, 44, 93, 112`, `next-call.tsx:97` | 26 |

Special: the area `home-calendar` exists (piece 2d); the host's sentences are new names in it or in a new
area beside it. The week line never says "$0.00 earned" (plan 95): the code leaves the part out, which must
stay true in every language.

### 1.21 The people she has talked to, a person's page, her notes

| | Files | About |
|---|---|---|
| Website | `src/app/contacts/page.tsx`, `contacts/[id]/page.tsx` (line 135 marked), `contacts/actions.ts` (2) | 2 |
| | `src/lib/people/people-words.ts` (`CONTACTS_WORDS`, `standingWord`, `NAMELESS`) | 30 |
| | `src/lib/home/note-page.ts` (`NOTE_PAGE_WORDS`, `noteDayLine`), `src/components/note-page.tsx`, `latest-note.tsx` ("Show more") | 15 |
| | `src/lib/people/contacts.ts` (3 refusals), `call-notes.ts` (2) | 5 |
| | `src/lib/home/we-talked.ts:135-173` (`timesWords`, `earlierCallsWords`, `paidWords`, `pageWords`, `rowWords`: the host's rest of an area piece 2k made), `src/components/we-talked.tsx:47, 105` | 5 |
| | `src/components/about-customer.tsx` ("My notes with {name}"), `src/lib/home/customer-videos.ts`, `customer-videos.tsx:69`, `customer-videos-slide.tsx` | 4 |
| Door | `contacts`, `contacts/[key]/[step]`, `contacts/[key]/notes`, `customer-videos`; `src/lib/app-door/people.ts`, `customer-videos.ts` | 1 |
| Apps | `mobile/src/app/contacts.tsx` (line 456 marked), `mobile/src/requests/note-page.tsx:14`, `mobile/src/home/we-talked.tsx:75`, `customer-videos.tsx:72`, `mobile/src/lib/people-rules.ts` | 4 |

Special: a note keeps its day as an American date written INTO the stored text, and the code compares it
(section 3.4). "{n} calls, the last on" and the invitation line are pieces. "Member", "Paused member" and
"Invite {name} to my membership" are membership words on this list.
**Part 3 or part 4? Unsure** for those three. Recommendation: the two standing words go with part 3 (they
stand in one row with part 3's words); the invite button and its box (`contacts/membership.tsx`) stay part 4.

### 1.22 "My followers"

| | Files | About |
|---|---|---|
| Website | `src/app/host/followers/page.tsx`, `people-words.ts` (`FOLLOWERS_WORDS`), `src/lib/follows/graph-rules.ts` (3, and the glued `graphSaid`) | 12 |
| Door | `hosting/followers`; `src/lib/app-door/followers.ts` | 0 |
| Apps | `mobile/src/app/hosting/followers.tsx`, `mobile/src/hosting/followers-graph.tsx` | 1 |

### 1.23 "Insights"

| | Files | About |
|---|---|---|
| Website | `src/app/host/insights/page.tsx`, `src/lib/posts/words.ts` (`RESULT_WORDS`, with `graphDay`, `requestsSaid`, `daySaid`, `chartSaid`, `priceLine`, `totalsAbout`) | 45 |
| | `src/lib/posts/result-rules.ts` (6 glued: "{n} views · {n} opened your page", "1 from a new person"), `src/lib/visits/rules.ts` (5) | 11 |
| | `src/components/insights-customers.tsx`, `insights-graph.tsx`, `post-result.tsx` | 0 |
| Door | `hosting/insights`, `posts/[id]/pressed`, `posts/seen`; `src/lib/app-door/insights.ts` | 0 |
| Apps | `mobile/src/app/hosting/insights.tsx`, `mobile/src/hosting/insights-graph.tsx`, `post-result.tsx`, `requests-chart.tsx`, `mobile/src/lib/insights-rules.ts` | 2 |

Special: the screen reader gets a whole graph as one glued sentence. Numbers are written with
`toLocaleString("en-US")`, dates with a fixed American form (11 places in `posts/`). `totalsAbout` finds an
amount by the English WORD of its part (section 3.4). For the apps, members and tips are left out while
those are switched off there.

### 1.24 Posts and the feed

| | Files | About |
|---|---|---|
| Website | `src/lib/posts/words.ts` (`TEXT_WORDS`: text posts, the counter of letters left, "{n} minutes ago", the delete box, "Removed by …"; the feed's titles in `POST_WORDS`: "New from my hosts", "Available now", "Call now", "Book a call"; `friendlyTime`, `slideWords`) | 38 |
| | `src/app/h/[handle]/write-post.tsx`, `text-post-actions.ts`, `src/app/posts/actions.ts`, `src/components/home-feed.tsx` | 0 |
| Door | `posts/text`, `posts/text/[id]/delete`, `feed`; `src/lib/app-door/posts.ts` | 1 |
| Apps | `mobile/src/posts/*` (8), `mobile/src/lib/post-rules.ts` (6: a second copy of "Just now", "{n} minutes ago", "Yesterday") | 14 |

Special: text posts are switched off (plan 144); the feed's rows are read by a CUSTOMER on Home, and part 2
left them for part 3. The door cuts "0 " off the front of a sentence to get the words without the number
(`posts.ts:106-107`). A post taken down shows a stored note (section 3.4). The area `small` (piece 2a)
already has the "ago" words: the two copies here should become that one.

### 1.25 The host's side of a request, a call's page, the room and a receipt (left by part 2)

| | Files | About |
|---|---|---|
| Website | `src/lib/call-page/results-words.ts:461-495` (the host's rows of a receipt: Stripe's payment processing fee with its extra for a card from elsewhere, "{app}'s fee for hosting", "The fee in total", "My share", "Payout" and its seven states) | 15 |
| | the same file, lines 87 and 250 to 257 ("You earned {amount}", " · Part of the member's month", "No earnings after fees") | 4 |
| | `src/lib/call-page/words.ts:58-60` ("My notes with {name}") and `:197-202` (`hostCancelMemberWords`, with the stand-ins "the member", "The member") | 7 |
| | `src/lib/booking/bookings.ts:68-74, 1420-1545, 1635, 1674` (about 12 refusals of her accept, decline and propose steps) | 12 |
| | `src/app/calls/[id]/page.tsx:81, 137, 299`, `src/app/bookings/[id]/page.tsx:72`, `actions.ts:18`, `src/components/request-box.tsx:119` ("Choose new time"), `src/lib/booking/request-onward.ts:21-25`, `request-words.ts:31, 157`, `src/lib/call-page/gather.ts:237` | 3 |
| Door | `src/lib/app-door/calls.ts:148-170` (her notes, "together", her cancel words, `move` with "The customer", "The host", "this customer"), `room.ts:76`, `booking.ts:88, 225, 339` (`requestSaid(mine ? language : ENGLISH)`: her whole view of a request), `results.ts`, `people.ts:76-80`; `bookings/[id]/[step]/route.ts:28, 81, 186, 235` | 4 |
| Apps | `mobile/src/app/calls/[id].tsx:465`, `mobile/src/home/call-row.tsx` | 0 |

Special: about 250 sentences that part 2 named are handed to a host in English on purpose here. This piece
mostly switches them. "Host's share" (the founder's view of the same receipt) stays English. The test
`src/lib/call-page/receipt-words.test.ts:274, 309` says in words that a host's rows stay English until part
3: it changes with this piece.

### 1.26 Screens a host reaches that are NOT part 3

The membership part of Hosting (`src/app/host/membership.tsx`, `host/membership/`), her project
(`host/project/`), bank disputes and money owed (`hosting/disputes`, `hosting/owed`), her answer to a refund
request, messages, reports and blocks, "Test my connection", a paused account: all part 4. The founder's
pages under `src/app/admin/`: English for good.

---

## 2. Shared pieces, with a recommendation for each

| Piece | Where | Recommendation |
|---|---|---|
| Host refusals thrown as finished English | Eight kinds of error: `CalendarError` (107 places in four files), `ProfileError` (68), `BookingError` (the host's 19), `MoneyError` (20), `NoteError` and `ReminderError` (17), `PayoutSetupError` (6), `IdentityError` (3), `MissedCallsError` (2) | The same answer as in part 2: each becomes a `Refusal` that carries its sentence's name, in an area ending "-refusals". Decide the form once, in piece 3a, for all eight. |
| The door deciding by English text | `src/lib/app-door/earnings-shown.ts:147-155` (`refusalForApp`), `earnings.ts:152` (`=== NOT_VALID`) | Decide by the refusal's name, never by its words. Part of 3a's form. |
| Hours of the day and day names | `calendar-words.ts` (`DAYS`, `clockWords`), `hours-draft.ts:42` (its own Monday to Sunday), `wait-spots.ts` (`hourName(hour, ENGLISH)`), `mobile/src/lib/calendar-rules.ts:295` | One helper on the device's own clock and day names (as `day-names.ts` does since 2a). "midnight" and "noon" become named sentences. Piece 3a. |
| Days written with a fixed American form | About 23 places in 13 files: `calendar-words.ts:122`, `note-rules.ts:52`, `check-in.ts:75, 104`, `note-page.ts:57`, `hours-draft.ts:49`, `home/calendar.ts:108`, `graph-rules.ts:38`, `visits/rules.ts:108, 126`, `posts/words.ts:153, 154, 173`, `result-rules.ts` (7), `posts/results.ts:199`, `people/call-notes.ts:83`, `contacts.ts:295` | Hand the reader's language in, as part 2 did with `dayWords(…, language)`. The one in `note-page.ts` is stored: see 3.4. |
| A time zone shown as a raw key | `calendar-words.ts:128`, `kept-words.ts:38`, `app-door/proposals.ts:23`, `calls/[id]/move/page.tsx:81`, `propose-times.tsx:236`, `mobile/src/hosting/mark-times.tsx:125` | Use the names of the area `zones` (piece 2a), as "Pacific Time (Los Angeles)". Piece 3a. |
| Lists "A, B and C" and "A, B or C" | `namesInWords` (`check-in.ts`), `fromWords`, `hoursAddedOn`, `networkNames`, `SIX_NAMES_OR`, `listed(missed)`, `countriesLine` | One list helper that asks the device for the join in the reader's language. Piece 3a. |
| Stand-ins for a person | "Your host", "your customer", "The customer", "The host", "this customer", "the member", "The member", `NAMELESS`; `people.ts:76-80` swaps "this customer" for a capital form inside a finished sentence | Named sentences, one for each place in a sentence (start and middle), as part 2 did. No swapping inside a finished sentence. Piece 3a. |
| The fee wording | `src/lib/payments/fee-parts.ts`, read by "Become a host", Hosting, "My earnings" and the receipt | One area of its own (`fee`), whole sentences with blanks for the percentages. A lawyer point: is it agreed wording? |
| `hosting-words.ts` holds four objects | `HOSTING_WORDS`, `COUNTRY_WORDS`, `MOVE_WORDS`, `ACCOUNT_WORDS` | Four areas, so that four builders do not meet in one object. The file may stay one file. |
| `posts/words.ts` holds three objects | `POST_WORDS`, `TEXT_WORDS`, `RESULT_WORDS` | Three areas: `posts`, `feed` and `insights`. One builder (piece 3u). |
| `calendar-words.ts` holds hours, cuts and helpers | `CALENDAR_WORDS`, `CUT_WORDS`, `DAYS`, `clockWords` | Areas `hours`, `hours-refusals`, `fewer-hours`. The helpers go to 3a. |
| One page file read by six pieces | `src/app/host/page.tsx` (867 lines), `host/actions.ts` (503), `app-door/hosting.ts` (380), `mobile/src/app/hosting/index.tsx` | Build those pieces side by side and join them (section 5). |
| Notices that travel in a web address | About 45 places in the host's actions and pages (`src/app/host/actions.ts`, `calendar/actions.ts`, `contacts/actions.ts`, `proposals`, `identity`, `calls/[id]/move`) | `saidAgain`, as built in part 2: the address carries the sentence's name, the page says it in the reader's language. |
| Sentences written twice | `photo-part.tsx` and `photo/route.ts` (copies of `PHOTO_WORDS`), `mobile/src/lib/post-rules.ts` ("minutes ago"), `calendar-rules.ts` ("1 hour"), `hours-draft.ts` day names | Where pieces meet, a sentence stands once (part 2's rule). The apps' copies read the shared area. |
| Words the apps say themselves | `GRID_WORDS`, `CHECK_IN_WORDS`, `NOTE_PAGE_WORDS`, `INVITE_HOURS_WORDS`, the rest of `we-talked`, and the apps' own 190 sentences | They must sit under `src/lib/home/` (the apps may import nothing else) and be added to `APP_AREAS` and `bundled-words.ts`. |
| Country and language names | `countries.ts` (41), `languages.ts` (51), `pay-way.ts` (six), `currency-words.ts` (14 currencies with "the") | From the device, as the main plan says. "the" before a name goes away with whole sentences. |
| Unit tests that read source files | `calendar-words.test.ts` (reads 8 files), `earnings-words.test.ts` (5), `hosting-words.test.ts`, `photo-words.test.ts` (7), `people-words.test.ts` (6), `share-link.test.ts`, `receipt-words.test.ts`, `app-door/addresses.test.ts`, `mobile/src/lib/words.test.ts` | They pin exact lines of pages. Each piece brings its own up to date; a builder must run them before and after. |
| Check scripts | 38 of 147 scripts name a host's sentences; the most in `app-calendar-check.ts` (79 places), `app-hosting-check.ts` (50), `app-people-check.ts` (37), `kept-time-check.ts` (31) | After each piece: `git grep` the scripts for its marks and run them (the standing rule). |

---

## 3. Hard spots

### 3.1 Sentences glued from pieces

- **Earnings.** `EARNINGS_WORDS` has about 20 lower-case pieces that follow a colon or another piece
  ("ready on", "a refund is on its way", "expired member time", "member months", "other earnings"), and
  `lastCollectionWords`, `fromWords`, `collectWords`, `collectWordsOwnAccount`, `waitingWords` build long
  money sentences from them. Each outcome needs to become one whole sentence.
- **`earningsRuleLines`** cuts a paragraph into lines with a pattern: a full stop, a space, a capital
  letter. That breaks in a language without capitals or without spaces. The lines must be separate
  sentences from the start.
- **The fee wording** (`fee-parts.ts`): "from outside {home}", "A card … costs another …%", joined by
  hand; three functions give a long, a short and an example form.
- **The receipt's host rows** (`results-words.ts:461-495`): a fee line with "(includes X% for a card from
  …)" glued on, and "Payout" with seven endings.
- **Requests and "Available now":** `acceptSureBefore` + time + `acceptSureAfter(price)`;
  `answerWithinBefore` + clock + `answerWithinAfter`; " — {n} minutes, free".
- **Proposals:** many sentences end in "… until " and a time follows; `over` and `sentOver` are tables of
  endings.
- **Country change:** `moveSwitched` is "from now on" + "before"; `countryChanged` adds "the".
- **Photo:** `photoNotice` puts "later" and an upload tail on about 22 outcomes.
- **Screen-reader labels** glued with commas and `.toLowerCase()`: eight lines in the two hours grids, two
  in `calls-calendar.tsx`, three in the app's hours screen, `graphSaid`, `chartSaid`, `daySaid`,
  `spotWords`, and "{message}. {line}" on Home's "Follow up".
- **People list:** "{n} calls, the last on" + a date; `invitedBefore` + name + `invitedAfter`.
- **The waiting row on Home** takes the end of one sentence by cutting off the length of another
  (`src/app/page.tsx:588`).
- **"an" or "a" by the first letter** (`become-words.ts:100`, `profiles/social.ts:93`).

### 3.2 Counts

About 50 lines in 25 files choose "1 call" or "{n} calls" by hand, and about 15 more keep two forms in a
table. The most: `posts/words.ts` (11), `posts/result-rules.ts` (4), `people-words.ts` (3),
`invite-hours.ts` (3: "2 more hours and 30 minutes"), `wait-hours.ts` (3), `src/app/host/earnings.tsx` (3),
then one or two each in `missed-calls/words.ts`, `earnings-words.ts`, `we-talked.ts`, `calls-calendar.tsx`,
`check-in.ts`, `note-page.ts`, `kept-words.ts`, `calendar-words.ts`, `home/calendar.ts`, `home/rules.ts`,
`visits/rules.ts`, and in the apps `calendar-rules.ts`, `post-rules.ts`, `followers.tsx`, `insights.tsx`,
`home/calendar.tsx`. Things counted: calls, requests, followers, members, people waiting, views, hours,
minutes, weeks, lines, letters left. All become `{n, plural, …}`.

### 3.3 Dates, hours and money inside sentences

- Hours of the day in the American form with "AM" and "PM" (`clockWords`), "midnight"; a host with a
  24-hour clock on her phone still reads "9:00 AM" today.
- Day names from English lists (`DAYS`, `hours-draft.ts:42`), month names typed out in
  `payments/statement.ts:118`.
- Days in a fixed American form in about 23 places (table in section 2).
- A week starts where the reader's language says (`week-start.ts` exists since 2a): the hours calendar and
  "This week" on her Home must follow it. "This week" versus "These 7 days" is chosen in `totalWords`.
- Money stands inside about 150 sentences (earnings, fees, the top and lowest price, "earned {x} so far",
  "{name} paid $420.00 in total"). Each becomes a blank, filled by the money helper as in part 2.
- Percentages inside the fee wording; numbers with a thousands comma (`toLocaleString("en-US")`) in
  "Insights".
- "{n} weeks" and break lengths in the hours choices; `lengthSaid` (piece 2a) already says a call's length.

### 3.4 English text the code compares, cuts, or stores in the database

Compared or cut:

- `src/lib/app-door/earnings-shown.ts:147-155`: an app is shown a refusal only if its English text is one
  of `COLLECT_REFUSALS`. `earnings.ts:152`: `error.message === NOT_VALID`.
- `src/lib/posts/words.ts`, `totalsAbout`: finds an amount by the English word of its part.
- `src/lib/booking/waiting-words.ts:30`: `price === "free"` chooses the sentence's end. The word "free"
  must never reach a customer in any case (the founder's rule: no free calls).
- `src/lib/app-door/posts.ts:106-107`: cuts "0 " off a sentence.
- `src/app/page.tsx:588`: cuts by another sentence's length.
- `src/lib/app-door/people.ts:76-80`: swaps words inside a finished sentence.
- `.toLowerCase()` on a label in 11 places (hours grids, the app's hours screen): wrong in German, where
  nouns keep their capital.

Stored:

- **A note's day line.** `src/lib/home/note-page.ts`, `noteDayLine`, writes "Dec 24, 2026" into the note's
  stored text, and `noteToSave` and `withDayLine` compare it. If the day is written in the host's language,
  a note saved in one language and opened in another gets a second day line. Keep the stored form fixed and
  show it translated, or store the day apart from the text: a decision for piece 3a.
- **Reasons kept with a request:** "declined by the host", "the host is no longer available", "the
  customer's account was closed or paused" (`bookings.ts`). Part 2 looks them up in a table when a customer
  reads; a host's screen must do the same.
- **The pause's reason** (`AWAY = "away"`, `src/lib/missed-calls/rules.ts:26`): a key, not a sentence. Fine.
- **A post taken down:** "Removed by …: " and the founder's stored note. The note stays as written.
- **Messages the app writes into a person's messages:** `KEPT_WORDS.keptText`, `removedText`,
  `proposedText`. Stored once, read later by someone else. They must be written in the READER's language at
  that moment, or shown from a key. Messages are part 4: decide there, name it here.
- **The sentence copied with her link** (1.2): leaves the app for good.
- **What stays English at Stripe:** the account's description and the text on a bank statement.
- What a host wrote herself (her "About me", her notes, her posts, her note on a request) is never
  translated.

### 3.5 Sentences a person agrees to, and recorded versions

| Sentence | Where | What is recorded |
|---|---|---|
| "I have read and accept the …" (Host Agreement) and the box for a new version | `HOSTING_WORDS.agreementTick`, `hostBoxWords` | The document and its version, with the occasion (`agreementAcceptances`). The document stays English. |
| The seller question: a business or a private person | `HOSTING_WORDS`, `SELLER_KIND_WORDS` | Her answer (`seller_kind`). |
| The ID check: `agree` and `own` | `IDENTITY_WORDS` | The notice's version with each check (`identity.ts:122-137`). |
| The photo check's consent, naming three companies | `PHOTO_WORDS.consent` | No recorded version was found. A point for the lawyer. |
| The fee wording a host applies under | `fee-parts.ts` | Nothing of its own; the Host Agreement says the fee. |
| "Collect earnings" with its 25-cent charge, and "Are you sure?" | `EARNINGS_WORDS`, `collectWords` | The collection itself. |
| The questions before a change of country | `MOVE_WORDS` | The move. |
| The texts before connecting an account | `ACCOUNT_WORDS` | The connection. They describe another company's consent screen. |
| "Are you sure?" before accepting a request at a price | `WAITING_WORDS` | The accepted request. |

Recommendation, as in part 2: these go into areas ending "-terms" (`host-terms`, `id-check-terms`,
`photo-terms`, perhaps `fee-terms`, `earnings-terms`), so a translating round can leave them out until the
lawyer has answered. Each is a new point for `docs/for-the-lawyer.md`, written in the same change: which
language of a sentence counts when a host agreed in a translation; whether the photo consent needs a
version; whether the fee wording is "agreed".

### 3.6 Emails, notifications and written messages inside these files (part 5: named only)

`kept-words.ts` (`keptSubject`, `keptText`, `removedSubject`, `removedText`, `proposedSubject`,
`proposedText`); `proposal-words.ts` (`sentSubject`, `sentText`, `noneSubject`, `noneText`,
`takenBackSubject`, `takenBackText`, `movedSubject`, `movedText`, `ranOutSubject`, `ranOutText`);
`identity-words.ts` (`holderSubject`, `holderEmail`, `HOST_ID_WORDS.inEmail…`); `missed-calls/words.ts`
(`pauseEmail`, `awayEmail`); `earnings-words.ts` (`cameBackWords`); `hosting-words.ts`
(`MOVE_WORDS.switchedSubject`); the whole of `payments/uncollected-words.ts`, `payout-came-back-words.ts`,
`payouts-ready-rules.ts`, `earnings-reminders.ts` (but two lines of it show on the page);
`booking/emails.ts`, `profiles/emails.ts`, `decision-email.ts`, `top-price-email.ts`, `quiet-host-email.ts`,
`follows/emails.ts`, `waits/rules.ts`, `notifications/phone-words.ts`, `src/lib/calendar/*` and
`src/app/calendar/done`. About 60 sentences of these stand inside part 3's words files; a piece of part 3
leaves them where they are, in English, with a mark "part 5".

### 3.7 What the phone stores do not allow in the apps

- Nothing about a project, a contribution, a diary or a tip may reach the apps. The check
  `scripts/app-sweep-check.ts:175` looks for those words in every door answer. Translations would slip past
  it: the rule must be kept by AREA (a website-only area is never bundled and never sent), as part 2 did
  with `account-web`, `following-web` and `tip`.
- `src/lib/app-door/earnings-shown.ts` puts such money under "other earnings" for the apps; `insights.ts`
  leaves members and tips out while they are off for the apps. The sentences that name them
  ("tips included", "members' calls included") need a website-only home.
- Website-only on a host's way: the yearly statement (1.11), the "Project" and "Membership" parts and their
  jump links on Hosting, tip and project rows in the earnings list, `tiktokOnWebsite…` and `onWebsite`
  ("do this on the website") are app-only the other way round.
- The stores' fee and price rules (what the apps must not show) are not changed by this part.

---

## 4. What stays English on purpose

**For good.** The founder's own pages (`src/app/admin/`) and what only the founder reads inside part 3's
files: `INTRO_WORDS.staff…`, `MISSED_CALLS_WORDS.admin…` and `founderEmail`,
`payments/waiting-earnings-rules.ts`, about 15 refusals in `profiles.ts`, 3 in `pricing.ts`, some in
`collect.ts`, 3 in `photo.ts`, `id-claims.ts`, "Host's share" in a receipt. The legal documents and the
Identity Check Notice. The link preview of "Become a host" and what Google reads. Stripe's account
description and statement text. What people wrote themselves. Log lines.

**Until part 4.** Memberships (the Hosting page's membership part, a member's management on the people
list, member time), messages, tips' own pages, projects, refunds and her answer to one, bank disputes,
reports and blocks, a paused account, money owed, deleting an account, the connection check. Where they
show on a part 3 screen:

- the "Membership" and "Project" parts of the Hosting page and their two jump links;
- "Test my connection" on Hosting and beside the "Available now" slide (the link's words go with part 3,
  the check is part 4);
- the refund row and "member time" on Home;
- `hostCancelMemberWords` on a call's page (a member's call: recommended WITH part 3, piece 3k, because it
  is one sentence of a part 3 box);
- "Invite {name} to my membership" on the people list.

**Until part 5.** Every email, notification and calendar file (list in 3.6).

**Unsure, with the reasoning in one line each.**

- "Fewer hours: what happens to my members" (1.14): recommended part 3, own area; it interrupts a part 3
  save.
- "Member" and "Paused member" on the people list (1.21): recommended part 3; two words in a part 3 row.
- The pause box after two missed calls (1.19): recommended part 3; it stands on her Home and is about her
  calls, not her account.
- The photo part on a customer's Account page (1.6): recommended part 3, with the host's; one component and
  one words file. (A note in piece 2a called it part 4; the main plan gives "her photo" to part 3.)
- The yearly statement (1.11): recommended part 3 (it is her earnings), website-only.
- Earnings lines about members and expired member time (1.10): recommended part 3; a list cannot be half
  translated.
- A customer's videos for his host (1.21, plan 166): recommended part 3; it stands on a person's page.
- Connecting a calendar (`src/app/calendar/done`, on the hours page): part 5, and switched off (plan 145).

---

## 5. A proposed cut into pieces

Twenty-one pieces. Each is about 60 to 150 sentences, but for four small ones (3a, 3g, 3j, 3k) that stand
alone on purpose.
"Sentences" is what gets a name in a words object in that piece; "files" counts tests and leaves out the
translation files.

**Piece 3a. What the others stand on.** No screen is finished by it.
- Does: the `Refusal` form for the eight kinds of host error, and the door deciding by a refusal's name;
  hours of the day, day names and month names through the date helper; the time-zone names in the four
  places that show a key; one list helper ("A, B and C"); the stand-ins for a person; the decision on a
  note's stored day line; "My notes with {name}".
- Files: `src/lib/booking/calendar-words.ts` (the helpers only), `src/lib/home/hours-draft.ts` (the day
  names only), `check-in.ts` (`namesInWords`), `note-page.ts`, `not-lately.ts`, `wait-spots.ts`
  (`hourName`), `src/lib/people/note-rules.ts` (`dayWords`), the eight error classes, `src/lib/app-door/`
  refusal helper, `mobile/src/lib/calendar-rules.ts`, `date-locale.ts`, about 10 tests.
- About 45 sentences, about 40 files.
- Must be first, alone.

**Piece 3b. "Become a host" and "Share my link".** Screens 1.1, 1.2.
- Files: `src/app/become-a-host/page.tsx`, `src/lib/profiles/become-words.ts`, `src/lib/share-link.ts`,
  `src/components/copy-link.tsx`, 2 tests, 2 scripts.
- About 75 sentences, about 8 files. Leaves English: the link preview.

**Piece 3c. Hosting: the frame, getting started, applying.** Screen 1.3.
- Files: `src/app/host/page.tsx` (the head and the start part), `hosting-words.ts` (`HOSTING_WORDS` first
  half, `gettingStarted`, `hostBoxWords`), `src/app/host/actions.ts` (apply), `app-door/hosting.ts`,
  `hosting/route.ts`, `mobile/src/app/hosting/index.tsx`.
- About 100 sentences, about 14 files. Has agreed wording (`host-terms`).

**Piece 3d. Her host profile, price, cancelling rule, who can ask.** Screen 1.4.
- Files: `src/app/host/page.tsx` (the profile form), `hosting-words.ts` (second half), `profiles.ts`
  (host refusals), `pricing.ts`, `handles.ts`, `language-picker.tsx`, `hosting/[step]/route.ts`,
  `mobile/src/app/hosting/profile.tsx`.
- About 115 sentences, about 16 files. Leaves English: the founder's refusals.

**Piece 3e. Her accounts, connecting, intro video, videos as posts.** Screen 1.5.
- Files: `hosting-words.ts` (`ACCOUNT_WORDS`), the three network sign-ins, `social.ts`,
  `src/lib/intro/words.ts`, `src/lib/posts/words.ts` (the videos half of `POST_WORDS`), `videos-slide.tsx`,
  `video-posts.tsx`, `intro-video.tsx`, four door addresses, `mobile/src/app/hosting/accounts.tsx`.
- About 125 sentences, about 22 files.

**Piece 3f. Her photo.** Screen 1.6.
- Files: `photo-words.ts`, `photo-part.tsx`, `src/app/photo/route.ts`, `photo/done/page.tsx`,
  `tiktok-photo.ts`, `app-door/photo-upload.ts`, five door addresses, `mobile/src/ui/photo-screen.tsx`,
  `photo.tsx`, `hosting/photo.tsx`; also `src/app/account/page.tsx` at the photo part.
- About 100 sentences, about 20 files. Has agreed wording (`photo-terms`).

**Piece 3g. The ID check's own pages.** Screen 1.7.
- Files: `src/app/identity/*`, `identity-words.ts`, `identity.ts`, `host-id-needed.tsx`,
  `app-door/identity.ts`, two door addresses, `mobile/src/app/identity.tsx`, `mobile/src/requests/id-needed.tsx`.
- About 50 sentences, about 14 files. Small on purpose: own files, and agreed wording (`id-check-terms`).

**Piece 3h. Getting paid, and changing her country.** Screens 1.8, 1.9.
- Files: `hosting-words.ts` (`COUNTRY_WORDS`, `MOVE_WORDS`), `currency-words.ts`, `move.ts`,
  `payout-words.ts`, `pay-way.ts`, `fee-parts.ts`, `hosts.ts`, `own-account-collect.ts`,
  `src/app/host/page.tsx` ("Getting paid"), `payouts-done`, `payouts-return`, `move-return`,
  `country-field.tsx`, `app-door/payouts.ts`, two door addresses, `mobile/src/app/hosting/payouts.tsx`.
- About 135 sentences, about 24 files. Holds the fee wording.

**Piece 3i. "My earnings" and collecting.** Screen 1.10.
- Files: `earnings-words.ts`, `collect.ts`, `src/app/host/earnings.tsx`, `host/actions.ts` (collect),
  `app-door/earnings.ts`, `earnings-shown.ts`, two door addresses, `mobile/src/app/hosting/earnings.tsx`,
  `mobile/src/lib/earnings-rules.ts`.
- About 100 sentences, about 14 files. The hardest piece for its size.

**Piece 3j. "My yearly statement".** Screen 1.11.
- Files: `src/app/host/statement/page.tsx`, `csv/route.ts`, `src/lib/payments/statement.ts`.
- About 55 sentences, about 5 files. Website only. Small on purpose: own files.

**Piece 3k. The host's side of a request, a call's page, the room and a receipt.** Screen 1.25.
- Files: `results-words.ts`, `call-page/words.ts`, `gather.ts`, `bookings.ts` (her steps' refusals),
  `request-onward.ts`, `request-words.ts`, `app-door/calls.ts`, `room.ts`, `booking.ts`, `results.ts`,
  `people.ts`, `bookings/[id]/[step]/route.ts`, `src/app/calls/[id]/page.tsx`, `src/app/bookings/[id]/*`,
  `request-box.tsx`, `mobile/src/app/calls/[id].tsx`, `receipt-words.test.ts`, `request-said.test.ts`.
- About 45 new sentences, about 250 named ones switched from English to the reader's language, about 24
  files.
- Should be second, alone: it is the piece that touches part 2's shared files.

**Piece 3l. "Available hours", with what it refuses.** Screen 1.12.
- Files: `calendar-words.ts` (`CALENDAR_WORDS` and its functions), `booking/calendar.ts`,
  `src/app/host/calendar/page.tsx`, `actions.ts`, `call-lengths-field.tsx`, `time-zone-select.tsx`,
  `app-door/calendar.ts`, two door addresses, `mobile/src/app/hosting/calendar.tsx`.
- About 135 sentences, about 16 files.

**Piece 3m. The hours calendar, and the people waiting on her hours.** Screen 1.13.
- Files: `hours-draft.ts`, `hours-grid.tsx`, `pick-week.tsx`, `wait-spots.ts`, `wait-hours.ts` (the host's
  three), `mobile/src/hosting/hours-grid.tsx`, `mark-times.tsx`.
- About 90 sentences, about 12 files.

**Piece 3n. A kept time, and "Fewer hours".** Screens 1.14, 1.15.
- Files: `kept-words.ts`, `kept-times.ts`, `keep-time.tsx`, `calendar-words.ts` (`CUT_WORDS`),
  `cut-answer.ts`, `mobile/src/hosting/keep-week.tsx`.
- About 80 sentences, about 12 files. Leaves English: the written messages (part 4 and 5).

**Piece 3o. "Requests for calls", and inviting after a call.** Screen 1.16.
- Files: `waiting-words.ts`, `host-note.ts`, `src/app/host/requests/*`, `customer-details.tsx`,
  `decline-sure.tsx`, `home/rules.ts` (`callsBeforeWords`), `proposal-words.ts` (`INVITE_WORDS` only),
  `invite-hours.ts`, `invite-hours.tsx`, `invite-hours-box.tsx`, `app-door/requests.ts`, `choices.ts`, the
  `requests` address, `mobile/src/app/requests.tsx`, `mobile/src/requests/*` (but the "now" files),
  `mobile/src/app/invite-hours.tsx`.
- About 105 sentences, about 24 files.

**Piece 3p. "Propose another time", proposals, moving a call.** Screen 1.17.
- Files: `proposal-words.ts` (`PROPOSAL_WORDS`, `MOVE_WORDS`), `proposals.ts`, `move-call.ts`,
  `propose-draft.ts`, `src/app/proposals/*`, `src/app/calls/[id]/move/*`, `propose-times.tsx`,
  `propose-box.tsx`, `proposal-choice.tsx`, `app-door/proposals.ts`, three door addresses, the apps'
  `proposals/[id].tsx`, `propose/[id].tsx`, `move/[id].tsx`, `proposal-rules.ts`.
- About 120 sentences, about 24 files. Finishes a customer's way too (both sides read it).

**Piece 3q. "Available now", the host's side.** Screen 1.18.
- Files: `now-words.ts` (lines 89 to 199), `booking/now.ts`, `src/app/api/host/now/route.ts`,
  `now-keeper.tsx`, `now-requests-box.tsx`, `now-slide.tsx`, `now-box.tsx`, `site-page.tsx` (the slide),
  `app-door/now.ts`, two door addresses, `mobile/src/app/now.tsx`, `mobile/src/home/now-row.tsx`,
  `mobile/src/requests/now-requests.tsx`, `now-box.tsx`.
- About 85 sentences, about 18 files.

**Piece 3r. Her Home: the host's half.** Screen 1.19.
- Files: `src/app/page.tsx` (the nine marked places), `check-in.ts`, `reminder-words.tsx`,
  `check-in-bell.tsx`, `reminder-box.tsx`, `follow-up.ts`, `not-lately.ts`, `missed-calls/words.ts`,
  `calls-pause-box.tsx`, `check-ins.ts`, `app-door/home.ts`, `calls-pause.ts`, `reminders/[step]`,
  `mobile/src/app/(tabs)/index.tsx`, `mobile/src/home/sections.tsx`, `not-lately.tsx`, `check-ins.tsx`,
  `reminder-box.tsx`, `waiting-row.tsx`.
- About 85 sentences, about 24 files. Leaves English: the refund row, member time (part 4).

**Piece 3s. The Home calendar: the host's parts.** Screen 1.20.
- Files: `calls-calendar.tsx`, `home/calendar.ts` (`totalWords`), `note-rules.ts`, `dated-notes.ts`,
  `call-row.tsx`, `app-door/dated-notes.ts`, `mobile/src/home/calendar.tsx`, `calendar-box.tsx`,
  `call-row.tsx`, `next-call.tsx`.
- About 70 sentences, about 14 files.

**Piece 3t. Her people, her notes, her followers.** Screens 1.21, 1.22.
- Files: `people-words.ts`, `note-page.ts`, `note-page.tsx`, `latest-note.tsx`, `contacts.ts`,
  `call-notes.ts`, `we-talked.ts` (the rest), `we-talked.tsx`, `about-customer.tsx`, `customer-videos.ts`,
  `customer-videos.tsx`, `src/app/contacts/*`, `src/app/host/followers/page.tsx`, `graph-rules.ts`,
  `app-door/people.ts`, `followers.ts`, `customer-videos.ts`, five door addresses,
  `mobile/src/app/contacts.tsx`, `hosting/followers.tsx`, `mobile/src/home/we-talked.tsx`,
  `customer-videos.tsx`.
- About 75 sentences, about 30 files.

**Piece 3u. "Insights", posts and the feed.** Screens 1.23, 1.24.
- Files: `posts/words.ts` (`TEXT_WORDS`, `RESULT_WORDS`, the feed's titles), `result-rules.ts`,
  `visits/rules.ts`, `src/app/host/insights/page.tsx`, `insights-customers.tsx`, `insights-graph.tsx`,
  `post-result.tsx`, `home-numbers.tsx`, `home-feed.tsx`, `write-post.tsx`, `text-post-actions.ts`,
  `src/app/posts/actions.ts`, `app-door/insights.ts`, `posts.ts`, six door addresses,
  `mobile/src/app/hosting/insights.tsx`, `mobile/src/hosting/*` (the graphs), `mobile/src/posts/*`,
  `mobile/src/lib/post-rules.ts`, `insights-rules.ts`.
- About 110 sentences, about 30 files. Finishes a customer's Home too (the feed).

### The order, and which pieces must be joined

1. **3a first, alone.** Then **3k, alone** (part 2's shared files).
2. **Free to go at any time after 3a, each its own pull request:** 3b, 3g, 3j, 3p. They touch no file of
   another piece. (3p meets 3o at one button's label, "Propose another time"; whoever comes second takes it.)
3. **Join A1: 3c + 3d + 3e** (about 340 sentences). They share `src/app/host/page.tsx`, `host/actions.ts`,
   `hosting-words.ts`, `app-door/hosting.ts`, `hosting/[step]/route.ts`, `mobile/src/app/hosting/index.tsx`.
   Three builders side by side, one pull request.
4. **Join A2: 3f + 3h + 3i** (about 335 sentences), after A1. They share the same page, actions and door
   file as A1 (the photo part, "Getting paid", the earnings box), and 3h and 3i share `fee-parts.ts`.
5. **Join B: 3l + 3m + 3n** (about 305 sentences). They share `calendar-words.ts`,
   `src/app/host/calendar/page.tsx`, `actions.ts`, `hours-grid.tsx`, `app-door/calendar.ts`,
   `hosting/calendar/[step]`, `mobile/src/app/hosting/calendar.tsx`.
6. **Join C: 3o + 3q** (about 190 sentences). They share the host's answer to a request in
   `src/lib/booking/bookings.ts` and the folder `mobile/src/requests/`.
7. **Join D: 3r + 3s + 3t + 3u** (about 340 sentences). They share `src/app/page.tsx`,
   `app-door/home.ts`, `people.ts`, the folder `mobile/src/home/`, and `check-in.ts` (3r, 3s).

Joins A1, B, C and D do not share files with each other, so all four can run at the same time once 3a and
3k are in. Every piece adds a line for its areas to `src/words/areas.ts`, `mobile/src/lib/words.ts`,
`bundled-words.ts`, `src/lib/app-door/types.ts` and `scripts/language-check.ts`: that is why pieces built at
the same time go into one pull request.

---

## 6. Totals

Sentences a person can read on a host's way, by where they are written (about):

| Where | Sentences |
|---|---|
| Server words files (about 45 files) | 1,230 |
| Refusals thrown by server code and shown as they are (hours 30, profile 25, proposals and moving 20, collecting 12, her answer to a request 12, payout setup 11, country 9, kept time 8, "Available now" 7, reminders 7, the rest 24) | 165 |
| Written inside the website's pages and components | 220 |
| Written inside the door's files and addresses | 12 |
| Written inside the apps' own screens | 190 |
| **Part 3 in all** | **about 1,800** |

Beside these, about 250 sentences that part 2 already named are only switched from English to the reader's
language (piece 3k). About 60 sentences in the same words files are emails and written messages and wait for
part 5. About 80 are membership wording on a host's screens where part 3 or part 4 has to be decided
(section 4). After part 3, about 3,000 sentences wait for each language (about 1,196 after part 2).

Files (about):

| Kind | Files |
|---|---|
| Website pages, actions and components | 75 |
| Server words and logic files | 70 |
| Door files (`src/lib/app-door/`) | 24 |
| Door addresses (`src/app/api/app/`) | 37 |
| Phone app files (`mobile/src/`) | 60 |
| Unit tests to bring up to date | 30 |
| Check scripts to bring up to date | 38 |
| **Changed in all** | **about 330** |
| New: words objects (areas) | about 30 to 35, of which about 8 end in "-refusals" and about 5 in "-terms" |

Callers that change form when a sentence gets a blank: about 1,375 places in about 150 server and page
files, about 500 places in 28 unit tests, about 545 places in 38 check scripts, about 80 places in 12 app
files. That is about four times part 2's callers for the same number of sentences: a host's words objects
are used in many more places.

### The five hardest spots

1. **Earnings and fees are glued from pieces of money sentences** (`src/lib/payments/earnings-words.ts`,
   `fee-parts.ts`, `src/lib/call-page/results-words.ts:461-495`): about 20 lower-case pieces after a colon,
   a tree of outcomes in `lastCollectionWords`, a paragraph cut into lines by "full stop, space, capital
   letter". Every outcome has to become one whole sentence, word for word the same in English.
2. **About 165 host refusals are thrown as finished English by eight kinds of error**, and the door shows
   an app a collecting refusal only when its English text matches a list
   (`src/lib/app-door/earnings-shown.ts:147-155`). Decide the form once, in piece 3a.
3. **Hours, days and dates are English by hand** (`clockWords`, `DAYS`, the day names in `hours-draft.ts`,
   about 23 fixed American dates, month names typed out, time zones shown as keys), and the hours grids glue
   screen-reader labels from them with `.toLowerCase()`. The website and the apps must change together.
4. **English that is stored or compared:** a note's day line written into the stored note and compared
   (`src/lib/home/note-page.ts`), messages the app writes into another person's messages
   (`KEPT_WORDS.keptText`, `proposedText`), the word "free" that chooses a sentence
   (`waiting-words.ts:30`), an amount found by its English word (`totalsAbout`).
5. **Agreed wording and the stores' rule on a host's money screens:** the Host Agreement tick, the seller
   question, the ID check's two sentences, the photo consent that names three companies (no recorded
   version found), the fee wording; and "Membership", "Project", "Tips" on Hosting, the earnings list, the
   statement and "Insights", which must stay in website-only areas. Both are questions for the founder and
   the lawyer before pieces 3c, 3f, 3g, 3h and 3i start.
