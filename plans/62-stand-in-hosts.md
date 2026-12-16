# Plan 62: stand-in hosts (someone else takes a creator's calls)

**Status:** a plan, written 30 November 2026 from the founder's decisions of that day and from
the code as it is in this worktree (main after pull request 158). **All four parts are built**
(30 November 2026; see "Part 1, as built" to "Part 4, as built" at the end). Part 4, the face
check, is switched on; until the Amazon account is set up, a host who is asked for one cannot
enter her calls, and staff are told (or staff switch the check off).

**Its size, said plainly:** four parts, each its own pull request. Part 1 is the heart: one new
report reason, the money waits, a second report pauses. Part 4 (the face check) is switched on
when it is merged (the founder's decision); the lawyer's answers follow.

## For the founder: what this is

One real creator can end up as a host page run by someone else.

An example. Mia has a YouTube channel. Tom is her manager. Tom does Connect's ID check with his
own face and his own ID, proves Mia's YouTube with a code in its bio, and takes the calls
himself. Or Tom does the ID check and lets his friend Sam take the calls. Lena, a fan, books
"Mia" and gets Tom or Sam.

Today a person at Connect approves every host page by hand, and that is the only guard. You said
that cannot go on. After this plan:

- **No person approves hosts.** A page goes live by itself once Stripe's ID check has passed and
  one social account is proven.
- **The fan is the alarm.** Lena can report "Someone else took my call". Her money waits. Staff
  get an email at once and put three things side by side: the ID picture at Stripe, Lena's
  screenshot, and Mia's public videos. That catches Tom.
- **A second fan with the same report pauses the host at once.**
- **An automatic face check** before each call of a host who has such a report open. That
  catches Sam.
- **The proven account is the big name on the page**, so a typed name needs no approval.

Plan 57 says a report is about safety, not about money. This plan makes **one exception on
purpose**: this one reason holds the money, because here the fan did not get what he paid for.
Every other reason stays as plan 57 left it.

## The founder's decisions (30 November 2026)

Marked **(founder)** below. Everything else is the builder's own choice, marked **(builder)**,
and the founder can change any of it.

1. No person approves every host. A host is approved by the app once Stripe's ID check (a real
   person, 18 or older) has passed and one social account is proven. People handle only rare
   cases (reports, disputes).
2. No name matching.
3. A new report reason for calls: "Someone else took my call". Only from a fan who was really in
   the call together with the host at some point, at any call length. Staff see the time
   together and who pressed "End call now".
4. The first such report alerts staff at once. The fan's charge for that call waits, with the
   review step and cut-off that exist. Staff confirm a stand-in: the fan is never charged, the
   host gets nothing, refund if already charged. Staff find it was the host: charged as usual.
   Undecided by the cut-off: never charged. The screen says so.
5. A second such report from a different fan (each on their own paid call they really joined)
   pauses the host at once. Staff can lift it. A host's report about the fan never cancels these
   reports.
6. A report, from a fan or a host, may carry one optional picture. On the website; the phone
   keeps its black-out. New versions of the legal documents allow it. Staff only, never
   face-matched, deleted after the report is closed. Not for "under 18" and "nudity or sexual
   content".
7. Staff may look at the host's ID picture in Stripe's own dashboard after a report. No viewer in
   the app. The ID check notice gets a new version; hosts agree again.
8. The human check is the main decision.
9. The automatic face check: a host with an open report of this reason must pass it before every
   call until staff close the report. Amazon Rekognition Face Liveness, then a comparison with
   the ID picture fetched from Stripe at that moment. Connect stores no face picture or
   measurement, only pass or fail and the time. A fail: no entry to that call, that fan is not
   charged, staff get an email, no automatic pause. A few tries.
10. Consent for the face check by an unticked tick box with a short notice. A public deletion
    rule. Amazon's opt-out switched on. Stripe's keeping time shortened (founder's side). In the
    EU and UK a "no" must not mean "cannot host": staff compare by eye instead (founder; see Open points).
11. Stripe stays for the ID check. Before it opens: one plain sentence and a tick that the person
    fans will see must do it with their own ID. If staff learn a manager did it, they hide the
    page until the creator passes it herself.
12. The proven account is the main heading wherever a fan chooses or books. The typed name sits
    below it. The Connect handle must not look like an "@" account. A rename no longer sends the
    page back to waiting.
13. A staff button "take this account off this profile". If it was the last proven account, the
    page is hidden. Accounts never move by themselves.
14. Whatever the fan or host does must work or be reachable in the phone app where the app has
    calls and reports today. Keep the phone part small.

## What is there today (read in the code)

- **Approval by hand.** A page is public only with status "approved" (`publicProfile`,
  `src/lib/profiles/profiles.ts:417-441`). Staff approve on
  `src/app/admin/people/page.tsx:130-200` with `decideProfile` (`profiles.ts:331`). A rename
  sends an approved page back to "pending", and so does an edit of a declined page
  (`profiles.ts:222-230`).
- **Proving an account.** Instagram and YouTube by a bio code that Connect reads itself
  (`profiles.ts:764`), TikTok and Instagram by sign-in (`:535`, `:607`). X still needs a person
  to read the bio (`confirmSocialName`, `:844`).
- **Reports.** Six reasons (`src/lib/safety/reports.ts:29-36`). "Pretending to be someone else"
  is one; it stays, for pages and other cases. Urgent reasons email every admin in the report's
  own step (`:162-171`). A call report already keeps who pressed "End call now" (`:60`), and
  staff's card shows it with a link to the call's record
  (`src/app/admin/reports/page.tsx:199-205`).
- **Money under review.** A payment marked `needsReview` is not taken by the helper
  (`src/lib/payments/take.ts:147`). Undecided at the cut-off, it is let go and nothing is charged
  (`src/lib/payments/jobs.ts:563-570`; a member's call: `src/lib/membership/calls.ts:180-182`).
  The cut-off is 3 days after the call's end, or 1 day before the card hold runs out, whichever
  comes first (`src/lib/payments/rules.ts:128-139`).
- **The pause.** `pauseByItself` (`reports.ts:461`), lifted by staff (`:516`). Plan 52's count
  leaves a report out when the host reported the fan back
  (`src/lib/safety/auto-pause.ts:72-76`).
- **The words.** "A report does not change what this call is charged."
  (`src/lib/call-page/end-words.ts:79`, used at `:112` and `:183`).
- **Pictures.** `makeCopy` makes a clean copy with nothing hidden in it
  (`src/lib/projects/copy.ts:27`). Uploads come in one at a time through an address of their own
  (`readOnePicture`, `src/lib/projects/upload-body.ts:48`; `takePlace`,
  `src/lib/projects/pictures.ts:43`) and are kept as bytes in the database.
- **The legal texts** forbid pictures of a call: Terms (`terms-of-service/2026-11-20.ts:182-183`),
  Community Rules (`community-rules/2026-11-20.ts:43`), Host Agreement 4.8
  (`host-agreement/2026-11-20.ts:129`). The Privacy Policy says "We keep no sound and no picture
  from a call" (`privacy-policy/2026-11-20.ts:11`). The ID check notice says Connect never sees
  the face picture (`identity-check-notice/2026-11-20.ts:33-34`), and so does the ID page
  (`src/lib/safety/identity-words.ts:10`). All are drafts, so a new draft can follow without the
  30 days.
- **The phone app** blacks out screenshots in a call (`mobile/src/room/in-call.tsx:28`). Its
  report form gets its reasons and sentences from the server (`src/lib/app-door/report.ts:36`).
  It opens only public pages of the website (`mobile/src/lib/website.ts:16`).
- **Nobody is a real host yet.** The Stripe account is a test account and the apps are in no
  store. "Existing hosts" below are test accounts.

## The order, and why

1. **Part 1: the report, the money, the pause** (decisions 3, 4, 5).
2. **Part 2: the picture, the legal versions, the staff tools, the tick** (6, 7, 8, 11, 13).
3. **Part 3: approval by itself and the heading** (1, 12). **(builder)** After parts 1 and 2,
   because the report is the guard that replaces the person. Taking the person away first would
   leave nothing.
4. **Part 4: the face check** (9, 10). Built last, and switched on when it is merged (founder).

---

## Part 1: the report, the money, the pause

### Decisions

1. **The reason. (founder)** A seventh reason, `stand_in`, "Someone else took my call", marked
   urgent, so every such report emails staff in the report's own step.
2. **Who can choose it. (founder; the edges are the builder's)** Only the fan of a call, from
   that call, when the room's log shows him and the host in the room at the same moment, however
   short. One such report per fan and call. Everyone else does not see the reason, and the
   server refuses it: "This reason is for a call you were in together with the host."
   *A detail for the builder:* the counting rule skips a connection that is still open
   (`src/lib/attendance/calc.ts:129-136`), and a fan often reports seconds after "End call now",
   before the room's last messages are in. So "were they together" is a small function of its
   own that counts an open connection as lasting until now, with tests. This can let a fan
   through who never met the host, when the host's "disconnected" arrives late. That is accepted:
   refusing or waiting would turn away the honest fan who reports right after the call. Staff's
   card then shows no time together (decision 11), and staff close it as "The host took this
   call", which also takes it out of the second-report count and ends any face check it started.
   One test shows this case.
3. **The money waits. (founder)** In the report's own step, every payment of that call that is on
   hold and not under review already is marked for review, with one fixed sentence that names
   the report ("A customer reported that someone else took this call (R-123)."). The step holds
   the call's row and then its payments, in the order the money step uses (`take.ts:138-147`),
   so the report comes before the money is taken or after it, never in the middle. A charge that
   is already on its way to Stripe is left alone, as the helper does (`jobs.ts:594-607`), and
   counts as already taken. **(builder)** No new column: the fixed sentence is how the money is
   found again.
4. **Money already taken stays taken until staff decide. (founder)** The thank-you says so.
5. **Staff decide with one of two buttons, and that closes the report. (founder)**
   - **"Someone else took this call"**: every hold of the call is let go, as the "Release" button
     of the review list does (`src/app/admin/actions.ts:73`). Money already taken is refunded in
     full with the calls the founder's refund page makes
     (`src/app/admin/refund/actions.ts:57-59`), which already settle what a host then owes. Lena
     is emailed: "You are not charged for this call."
   - **"The host took this call"**: the review mark comes off the payments that carry this
     report's sentence, and the helper takes the money as for every call. Lena is emailed: "We
     looked into it. This call is charged as usual."
   - **(builder)** A plain "Close" is not offered for this reason, so the money is never left
     hanging. No box for typing an amount.
6. **A hold that is undecided by the cut-off is let go: never charged. (founder)** Nothing new to
   build: the helper lets the hold go. The report stays open, and its card then says "The money
   was let go on [day]. Your decision now only closes the report." Money that was already taken,
   or was on its way when the report came, has no cut-off: it stays taken until staff decide
   (decision 4).
7. **Nothing else follows from "Someone else took this call" by itself. (builder)** Pause and
   Suspend stay staff's own buttons on the same card.
8. **A second fan pauses the host at once. (founder)** Right after such a report is saved, the
   app counts the different fans with a report of this reason about this host that is still open
   or that staff closed with "Someone else took this call", each from a call with a price, made
   since her last lifted pause. **(added after the merge, by me)** Without the closed-as-confirmed
   ones, a host whose first report staff confirmed would not be paused by the second, which
   breaks the founder's rule. At two, `pauseByItself` runs and counts
   again inside its own step. She is told in general words ("customers told us that someone
   other than you took their calls"), never who or how many. Staff get the email and can lift
   the pause, as today.
9. **A host's report back cancels nothing here. (founder)** The count of decision 8 ignores it,
   and plan 52's "reported each other" rule (`auto-pause.ts:72-76`) no longer applies to a
   report of this reason.
10. **The words. (founder; the sentences are the builder's)**
    - Under "Report [name]" and on the report form, for the fan of a charged call: "A report does
      not change what this call is charged, with one exception: if you report that someone else
      took your call, you are not charged while Connect looks into it."
    - The thank-you after such a report: "Thank you. Your report is R-123. You are not charged
      for this call while we look into it. We will email you what we found." If the money was
      already taken: "This call was already charged. If we find that someone else took it, you
      get the money back."
    - The call's page, for Lena: "You told us that someone else took this call. Nothing is
      charged while Connect looks into it." For the host: "Connect is looking into this call.
      Nothing is charged or paid until that is decided." **(builder)** She is not told who
      reported or why; staff write to her if they need her side.
11. **Staff's card. (founder)** For this reason it adds how long the two were in the call
    together, worked out when the card is opened (at the moment of the report the record is
    often not complete), and the cut-off for the money. Who pressed "End call now" is there
    already.
12. **The review list. (builder)** On `/admin`, a payment held for this reason shows "Decide on
    report R-123" with a link, in place of the amount and release forms.

### What gets built

- `src/lib/safety/reports.ts`: the reason (`:29-36`); who may choose it and the money mark in
  `createReport`'s step (`:138-173`); the count and the pause after the step; two new functions
  for staff's two decisions beside `closeReport` (`:225`).
- `src/lib/attendance/`: the small "were they together" function, with tests.
- `src/lib/safety/auto-pause.ts:72-76` and `auto-pause-rules.ts` (the pause's sentences).
- `src/lib/call-page/end-words.ts:79,112,183`, `src/lib/call-page/ended.ts:88`,
  `src/lib/safety/report-form.ts:43-52`, `src/lib/call-page/results-words.ts:171,184`.
- `src/app/report/page.tsx:59` and `src/lib/app-door/report.ts:36`: the list of reasons depends
  on who asks and from where.
- `src/app/admin/reports/page.tsx` and `actions.ts`: the card and the two buttons.
  `src/app/admin/page.tsx:130-175`: decision 12.
- A dated note at the end of plan 57 that this plan makes one exception.
- **The phone app:** no screen changes. The reason, the sentences and the thank-you all come
  from the server.
- No database change.

### How it is checked

- A new script, `scripts/stand-in-check.ts`, with a real hold in Stripe's test mode: a fan who
  was in the call reports, and the hold waits; "someone else" lets it go; "the host" takes it as
  usual; nobody decides, and it is let go at the cut-off; a report after the charge, then
  "someone else", refunds it; a fan who was never in the room at the same time is refused; a
  second fan pauses the host; one fan twice does not; the host's report back changes nothing; a
  member's call both ways; any other reason still costs exactly what it did.
- Run again: `safety-check`, `auto-pause-check`, `end-now-check`, `payments-check`,
  `refunds-check`, `member-calls-check`, `app-room-check`, `app-calls-check`.
- Unit tests: `end-words.test.ts`, `report-words.test.ts`, `auto-pause-rules.test.ts`.
- By hand on the website and the Android test phone: end a call, report with the new reason,
  read the thank-you and the call's page as both people.

---

## Part 2: the picture, the legal versions, the staff tools, the tick

### Decisions

13. **One picture per report, added after the report is sent. (founder; the way is the
    builder's)** The website's thank-you moves to the page `/report/saved/[reference]` (it
    exists for another case). There the reporter, fan or host, can add one picture while the
    report is open. Two steps, so a report is never lost because a picture failed, and so
    someone who reported on the phone can add the picture on the website. The upload has an
    address of its own, like the two that exist.
14. **Not for two reasons. (founder)** A report for "Someone under 18" or "Nudity or sexual
    content" shows no picture form, and the server refuses one.
15. **Staff only. (founder)** The picture is Connect's clean copy (`makeCopy`). Only an admin's
    page can load it. It is never compared with a face by a machine.
16. **Deleted 30 days after the report is closed. (the founder asked for a set number; 30 is the
    builder's)** Long enough for a host to object and for staff to look again. The
    clean-up that exists does it, about once an hour (`runRetention`, `src/lib/retention.ts:143`).
17. **The phone app. (founder)** The black-out stays. The app's thank-you gets one button, "Add a
    picture on the website", which opens that page in the phone's browser. She logs in there if
    the browser does not know her yet.
18. **New versions of five documents. (founder; the words are the builder's drafts for the
    lawyer)** Terms, Community Rules, Host Agreement: "except one still picture that you send
    only to Connect with a report". Privacy Policy: what the picture is, that only staff see it,
    the 30 days. ID check notice: that staff may look at the ID picture in Stripe's dashboard
    when a report says someone else took a call, and the sentence of decision 23. The ID page's
    "We never see or keep the photos" changes with it. All stay drafts.
19. **Hosts agree again. (founder)** The Terms and Rules go through the welcome step that exists.
    The Host Agreement goes through its box on the Hosting page (`profiles.ts:300`), on the
    website and the phone. A host who passed the ID check under the old notice gets the new
    notice in that same box, one tick for both. Staff's card says whether she has ticked; if
    not, staff do not open her picture at Stripe.
20. **Staff's card for this reason gets the three things to compare. (founder)** The reporter's
    picture; links to the host's proven accounts; a link "Open this host's ID check in Stripe",
    built from the check's Stripe number. A plain link, no viewer in the app.
21. **"Take this account off this profile". (founder)** A button beside each proven account on
    `/admin/people`. The account's line is deleted, with a photo taken from it, so the real
    creator can prove it herself. If it was the last proven account, the page goes back to
    "pending", which hides it. The host is emailed. Nothing moves by itself. Tom can prove the
    account again while he still controls its bio; when staff want him out, they suspend the
    page with the button that exists.
22. **"The ID check was done by someone else". (founder; the way is the builder's)** A button on
    the same page. The passed check gets the status "set aside": it no longer counts as passed
    or as a used try, and is not read from Stripe again, so the check can be taken again. The
    page is suspended in the same press (`decideProfile`). When the creator has passed herself,
    staff approve by hand, as they can today. No new column.
23. **The tick before the ID check. (founder; the sentence is the builder's)** The ID page is the
    same for everyone, so the sentence must fit a fan too. An unticked box above the button: "I
    am doing this check myself, with my own ID. If I host calls, I am the person customers will
    see on them. If someone else manages my page, they must hand this step to me." Without the
    tick the check does not start, on the website and the phone. The sentence is part of the new
    notice, whose version is already written on the check's own line, so nothing new is stored.

### What gets built

- **Database:** one table `report_pictures` (the report, who sent it, the bytes, when). It goes
  with its report.
- `src/lib/safety/report-picture.ts` (new): take one in, hand it to an admin, delete old ones.
- `src/lib/retention.ts:143-149`: `runRetention` also calls "delete old ones".
  It reuses `makeCopy`, `takePlace` and `readOnePicture`.
- `src/app/api/report/[reference]/picture/route.ts` (new),
  `src/app/report/saved/[reference]/page.tsx`, `src/app/report/actions.ts:35` (leads there).
- `src/legal/documents/*/2026-12-xx.ts` (five new files), `src/legal/versions.ts:49-57`,
  `src/legal/registry.ts:21-29`; `src/lib/profiles/profiles.ts:300` and
  `src/lib/app-door/hosting.ts:49` for the box; `src/lib/safety/identity-words.ts:10`.
- `src/lib/safety/identity.ts:39-51`, `:109`, `:147`: a check that was set aside.
- `src/lib/profiles/profiles.ts`: `takeAccountOff`, beside `removeSocialName` (`:823`), without
  the rule that keeps one account (`:74`).
- `src/app/identity/page.tsx:71-92`, `src/app/identity/actions.ts:19-27`,
  `src/lib/app-door/identity.ts:68`: the tick.
- `src/app/admin/people/page.tsx`, `src/app/admin/reports/page.tsx`, their `actions.ts`.
- **The phone app:** the button on `mobile/src/app/report.tsx` (and the report's page added to
  `mobile/src/lib/website.ts:16`), the tick on `mobile/src/app/identity.tsx`.

### How it is checked

- A new script, `scripts/report-picture-check.ts`: only the reporter can add one, only one, only
  while the report is open; the two reasons refuse it; a stranger and the reported person
  cannot load it; it is gone 30 days after closing.
- `stand-in-check` grows: the account taken off (last one: the page is hidden), the ID check set
  aside (the page is suspended, the check can be taken again, and the old result does not come
  back from Stripe).
- `agreements-check`, `verified-check`, `accounts-check`, `app-hosting-check`, `photo-check`,
  `retention-check`, `app-delete-check` run again; `registry.test.ts`.
- By hand: report in the Android app, press the button, add a picture in the phone's browser,
  see it on staff's card.

---

## Part 3: approval by itself and the heading

### Decisions

24. **A page goes live by itself. (founder)** One function, `approveIfReady`: a "pending" page
    whose owner has passed the ID check (18 or older), has at least one proven account, and
    whose account is neither paused nor closed, becomes "approved", and the host gets the email
    that exists. It is asked right after each step that can make it true:
    - an account is proven automatically. In `src/lib/profiles/profiles.ts` these are
      `confirmSocialByLogin` (`:551`), `confirmInstagramBySignIn` (`:632`) and `checkBioNow`
      (`:774`). Not staff's `confirmSocialName` (`:888`): see decision 25;
    - an adult ID result is saved (`src/lib/safety/identity.ts:142`);
    - a profile is made (`createHostProfile`, `profiles.ts:159`);
    - staff lift a pause (`liftPause`, `src/lib/safety/reports.ts:605`). Mia's ID result can
      arrive while she is paused. Lifting the pause is then the last step, and without this her
      page would stay waiting for good.

    Pages that are ready on the day this is merged are approved once by the migration. That
    one-time step sends no email: there are only test accounts today (open point 6). Nobody
    compares a name with anything.
25. **Only an automatically proven account counts. (founder, 30 November 2026)** A page goes
    live only on an Instagram, YouTube or TikTok account that was proven with nobody at Connect
    looking: by signing in at TikTok or at Meta, or by Connect reading the code in the bio
    itself. An account that a person on staff confirms by reading the bio (X always; one of
    the other three while Connect's own keys or sign-in for it are not set up) can be added as
    an extra and is shown on the page, but does not count toward going live. The founder: "if
    we want automatic host approval, we can't have this right?" The builder's first choice was
    the opposite (an account read by a person counts too), so that an X-only host would not be
    stuck; the founder decided against it. An X-only host proves one of the three.
26. **Nothing is sent back to waiting by an edit. (founder for the rename; the rest is the
    builder's)** `profiles.ts:223-231` no longer changes the status. A declined or suspended
    page stays so until staff change it; otherwise an edit would make it live again by itself.
    Three sentences promise a declined host "change it and we will look again" today: the line
    on her Hosting page (`src/lib/profiles/hosting-words.ts:35`), the fourth line of "Getting
    started" for a declined page (`hosting-words.ts:146`) and the email
    (`src/lib/profiles/decision-email.ts:34`). All three will say to write to support instead,
    as the suspended ones do. And the hint under the display name
    (`hosting-words.ts:26`), which warns that a rename is sent for approval again, goes.
27. **Staff's waiting list goes. (founder)** The list on `src/app/admin/people/page.tsx:133-205`,
    with its sentence about checking the name and its "Decline" button, is removed. Pages that
    are not complete show in the table below it, with what is missing. "Suspend" and "Approve"
    stay there for the rare case. "Suspend" is offered for a waiting page too (today only for
    an approved one, `:290-306`; `decideProfile` allows it already). The reason: when staff
    take Mia's last proven account off, her page is waiting, and whoever holds that account
    could prove it again and bring the page back with nobody looking. "Suspend" keeps it down.
    The sentence staff read after taking a last account off
    (`src/app/admin/people/actions.ts:81`) says so, in place of "it waits for approval again".
    The Hosting checklist, on the website and the phone, says which of the two steps is missing
    instead of "waiting for approval".
28. **The heading. (founder; the details are the builder's)** One helper builds it for every
    place: the network and the account name as the big line ("YouTube @miacooks"); the typed
    name below it ("Mia"). With several proven accounts, the one proven first is the heading
    and the others stay listed below. The Connect handle is no longer shown as "@handle" in
    these places; where a host needs it, it reads "Your Connect address: /h/mia-cooks". The
    name on the video stays the typed name. **Changed on 15 December 2026 (the founder): her
    typed name is now the big line and the account stands below it, always with its network;
    in the list under the search box an account that was typed leads. See "Her name first on
    cards, link previews and booking pages" in `docs/module-record.md`.** Four details:
    - *Where it links to.* On the host's own page the heading is a link to that account. On a
      card (search, suggestions) it leads to her Connect page, as the name does today, so a fan
      can still book from the card.
    - *The booking pages.* The pages where a fan asks, calls now or books as a member show the
      heading at the top, on the website and the phone, so two hosts named Mia can still be
      told apart at the last step. Their sentences keep the typed name.
    - *No proven account to show.* A member or an invited person can open a page that is hidden
      from the public, and Connect leaves her accounts out there on purpose
      (`src/lib/profiles/host-page.ts:35-42`). The helper then shows the typed name alone. That
      rule is not loosened.
    - *Signing in again.* When Mia signs in to TikTok or Instagram once more with the same
      account, the day it was first proven is kept (`writeConfirmed`, `profiles.ts:587-591`,
      writes a new day today). Otherwise a routine sign-in would hand the heading to another
      account. A different account on that network gets a new day.
28a. **A track record stays out of the rules. (Fable, at the founder's request, 30 November
    2026)** The founder asked whether a customer's or a host's track record should count in
    refunds and in the fraud rules, and left the answer to Fable. The answer is no. There is no
    new automatic rule and no trust score, and a customer's history is never used against them:
    Lena's first report makes her money wait exactly as her fifth would. The founder's rule
    stays as it is: two different fans pause Mia at once (decision 8).
28b. **Two plain facts on staff's card. (Fable, at the founder's request)** The card of a
    "Someone else took my call" report, and only that card, gets two sentences:
    - "Mia was paid by 14 different people in the last 90 days." These are the different
      customers who had a really paid call with her as the host in that time. "Really paid" is
      plan 52's rule, and it has two halves: the call was not cancelled, and `paidCallOf`
      (`src/lib/safety/auto-pause.ts:36-48`) holds. Both are needed, because a late
      cancellation can be charged and `paidCallOf` alone would count it. The question at
      `auto-pause.ts:113-123` already counts such people this way, in both roles; this one
      counts only her customers.
    - "This customer has made 2 earlier reports of this kind, about 2 hosts." These are Lena's
      other reports with this reason, made before this one, open or closed, whatever staff
      found.

    No threshold belongs to either number. Nothing is sorted, coloured, held, paused or decided
    by them. They only help the person who decides: two reports about a host with 3 customers
    are not the same as two about a host with 300.
28c. **"Calls together" counts only paid calls. (Fable, at the founder's request)** The line at
    `src/app/admin/reports/page.tsx:169`, counted in `src/lib/safety/reports.ts:257-260`, counts
    every call today, also a cancelled one and one nobody paid for. It will count with the rule
    of decision 28b (both halves) and read "They have had 3 paid calls together." The line is
    the same on every report's card, so it changes for every reason. A call for which nothing
    has been charged yet, as the reported call mostly is, is not in the number. A call whose
    first payment was charged while added time still waits is in it.
28d. **Not built, and why. (Fable, at the founder's request)**
    - *Plan 52's "1 in 10" share on the stand-in pause:* a host with many customers would then
      need more than two reports, and the founder's rule is two.
    - *A slower first payout for new hosts:* it changes when every new host gets her money, not
      only a reported one, so it is a small plan of its own before real money, if the founder
      wants it. A first guess: 7 days, until 5 different people have paid her.
    - *Account age:* an account can simply be left to grow old, and a new fan's first report is
      as likely to be true as an old fan's.
    - *A trust score:* one number hides its reasons, and nobody could tell Lena or Mia why it is
      what it is.

### What gets built

- `src/lib/profiles/profiles.ts`: `approveIfReady` and its calls (decision 24); `:223-231`; the
  proven accounts in the order they were proven at `:453-456`; `writeConfirmed` (`:587-591`)
  keeps the first day. `src/lib/safety/identity.ts:142`, `src/lib/safety/reports.ts:605`
  (`liftPause`), `src/lib/profiles/hosting-steps.ts` and `hosting-words.ts` (`:34-35`),
  `src/lib/profiles/decision-email.ts:34`.
- `src/lib/profiles/host-page-words.ts`: the heading helper.
- What the cards are made from: search sends the proven accounts without their order
  (`src/lib/profiles/search.ts:94-98`), and the suggestions send none
  (`src/lib/suggestions/suggestions.ts:37`). Both get the account proven first.
- The website: `src/app/h/[handle]/page.tsx:43` (title) and `:65-66`,
  `src/app/search/page.tsx:54-57`, `src/components/suggested-hosts.tsx:21-23`,
  `src/app/h/[handle]/book/page.tsx:101` and `:215` (as a member),
  `src/app/h/[handle]/now/page.tsx:71`, `src/app/host/page.tsx:321-323`,
  `src/app/admin/people/page.tsx:133-205` and `:290-306`.
- The phone app: `mobile/src/app/h/[handle].tsx:209`, `mobile/src/hosts/search.tsx:53-61`,
  `mobile/src/home/sections.tsx:160-162`, and the heading in what `src/lib/app-door/host-page.ts`,
  `home.ts`, `booking.ts` (`bookSummaryFor`), `now.ts` (`nowSummaryFor`) and `membership.ts`
  (`memberBookFor`) send.
- One migration: the one-time approval of pages that are ready.
- For decisions 28b and 28c: `paidCallOf` (`src/lib/safety/auto-pause.ts:36-48`) is shared,
  and each count also asks that the call was not cancelled; `openReports`
  (`src/lib/safety/reports.ts:257-260`) counts the paid calls together and, for a report of
  this reason, the two numbers; `src/app/admin/reports/page.tsx:169` gets the sentences. No
  database change, nothing on the phone, nothing a customer or a host sees.

### How it is checked

- `verified-check` and `accounts-check`: a page goes live after the second of the two steps, in
  either order; not for a paused account, and lifting the pause then makes it live; not with
  an account that only staff confirmed; not for a suspended or declined page; a rename changes nothing; the
  last account taken off hides the page, and a new one brings it back, unless staff suspended
  the waiting page.
- `home-check`, `suggestions-check`, `booking-check`, `app-hosts-check`, `app-home-check`,
  `app-booking-check`, `app-hosting-check`: the heading in each place, with two hosts who typed
  the same name; signing in again with the same account leaves the heading as it was; a hidden
  page opened by a member shows the typed name and still none of her accounts (the test at
  `scripts/app-hosts-check.ts:294` stays).
- `stand-in-check`: Mia has paid calls from three people, one late-cancelled call that was
  charged and one unpaid call, and the card says "3 different people"; Lena's second report,
  about another host, says
  "1 earlier report of this kind, about 1 host"; her calls together count only the paid ones; a
  report with another reason shows neither sentence; the second fan still pauses Mia, whatever
  the numbers are.
- By hand: become a host from nothing on the website and on the Android phone, with no admin.

---

## Part 4: the automatic face check

**Switched on when it is merged. (founder, 30 November 2026: "have it switched on instead of
off")** It still gets a switch in `src/lib/safety/switches.ts`, on by default, so staff can turn
it off in an emergency. The lawyer's points at the end are asked in the same pull request, and
the notice's words are changed if the lawyer asks.

### Decisions

29. **Who, and when. (founder)** A host with an open report "Someone else took my call" must pass
    a face check before entering each call, until staff close the report. One pass counts for
    that one call, also when her connection drops and she comes back. Nobody else is ever asked.
30. **What it does. (founder)** Amazon Rekognition Face Liveness (a live person, not a photo),
    then CompareFaces between the picture from that moment and her ID picture, fetched from
    Stripe at that moment with a restricted key. The pictures pass through the server's memory
    only: Amazon is asked to keep no pictures, and nothing goes into storage or logs. One line
    is written: who, which call, pass or fail, when.
31. **Tries. (the founder said "a few"; 3 per call is the builder's)** After the third fail she
    cannot enter that call, and staff get one email. No automatic pause: bad light causes wrong
    fails. A pass does not close the report either.
32. **The fan. (founder)** Needs no new money code: a host who is not in the call is paid
    nothing and the fan is charged nothing, as when a host does not come.
33. **She is told beforehand. (builder)** When such a report opens, she gets
    one email: a customer told Connect that someone else took one of her calls; until Connect
    has looked, she is asked for a quick face check before each call, and should come two
    minutes early.
34. **Consent. (founder)** An unticked box on the check's page, with a short notice beside it:
    what is collected, why, for how long (not kept), that Amazon Web Services does it as
    Connect's service provider, and how to say no. Asked once per version of the notice, and
    recorded like the other agreements. The ID check notice, which is also the public face-data
    policy, gets a further version with the lawyer's words and the deletion rule: Connect keeps
    no face data, and a picture of a failed check, if one ever exists, is deleted when the
    report closes. Amazon's opt-out from using data for its AI services is switched on before
    the first real check.
35. **The phone app opens the website's page. (founder)** Amazon's ready-made screen has no Expo
    version. When the app is refused entry for this reason, it shows the sentence and a button
    that opens the website's check page in the phone's browser, then tries to enter again.
36. **The pass marks. (builder, to be tried out)** Amazon's liveness score of 90 or more and a
    face match of 90 or more. Both are settings, not code. About 1.6 cents per try.

### What gets built

- **Database:** a table `face_checks` (person, call, pass or fail, when); one more occasion for
  the consent in the list of agreement occasions (`src/legal/accept.ts:45`).
- `src/lib/safety/face-check.ts` (new): is one needed, start one, finish one.
- `src/app/face-check/page.tsx` (new) with Amazon's web screen, and two addresses under
  `src/app/api/face-check/`.
- `src/lib/video/enter.ts`: the check for a host after the role is known (about `:107`), and a
  new reason for "no entry" (`:67`), so the website's and the app's call screens can show the
  button.
- `mobile/src/app/room/[id].tsx`: the sentence and the button.
- New packages: Amazon's Rekognition client for the server and Amazon's liveness screen for the
  browser. **The builder reads Amazon's and Stripe's current guides first**: how the browser
  gets short-lived Amazon keys, which Amazon regions offer it, how to ask Amazon for no stored
  pictures, and how the ID picture is fetched with a restricted Stripe key (after 48 hours
  Stripe wants a key that is tied to the server's fixed address).

### How it is checked

- A new script, `scripts/face-check-check.ts`, with Amazon's and Stripe's answers pretended: not
  asked without an open report; asked with one; a pass lets her in for that call only; three
  fails keep her out and email staff once; the fan's hold is let go as for an absent host; no
  consent, no check; a direct request for an entry pass is refused; nothing but the one line is
  written.
- By hand, once with real Amazon keys: the builder's own face against a test ID check, on a
  laptop and in the Android phone's browser.

---

## What this cannot stop, said plainly

- **A fan who lies gets one call free** if staff do not decide before the cut-off, which can be
  as short as a day after the call. Two fans who lie together pause a host until staff lift it.
  This is the price of "never charged when undecided" and "paused at the second report".
- **Tom is only caught when a fan notices.** A manager who takes calls for a creator whose fans
  do not know her face may never be reported.
- **A report made after the cut-off but before the money is taken** lets the hold go on the next
  round, before anyone has looked.

## Keeping the 4.9%

Nothing is sold here.

## Not built

- Name matching, a face match of the reporter's picture, an ID viewer inside the app.
- A warning before the pause, an appeal form, a time limit for making this report.
- A choice for the host of which account is her heading.
- An automatic check of X bios.
- A new version of the words a customer agrees to when he books: the exception only ever lowers
  what he pays.

## Open points

1. **EU and UK hosts who say no to the face check. Answered (founder, 30 November 2026):** a
   person on staff compares her photos by eye instead (the Stripe ID selfie, the fan's picture,
   her videos). So outside the EU and UK, a host who does not tick the box is treated like a
   failed check (no entry to that call). In the EU and UK (the host's country is known), she may
   still enter, and staff get an email to do the eye check.
2. **Accounts a person reads. Answered (founder, 30 November 2026):** such an account (X
   always; Instagram or YouTube while Connect's keys are missing; TikTok while its sign-in is
   not set up) does not let a page go live. It can be added as an extra. A page goes live only
   on an automatically proven Instagram, YouTube or TikTok account (decision 25).
2a. **The lists of hosts a fan already follows** (on Home and on Following, website and phone)
   keep the typed name. A fan does not always choose a followed host on a page that shows the
   heading: "Follow" can be pressed on a call's results page, which names the other person by
   the typed name, and Connect can follow a host for the fan after a call. What holds is that
   the heading is shown again at the next step that matters: her page, and every page where
   the fan asks, calls now or books. **Answered (founder, 30 November 2026):** the private
   "Following" list keeps the host's typed name; the heading stays only where fans choose or
   book.
3. **Does "Someone else took this call" pause or suspend by itself?** The builder's choice is no
   (decision 7). A report staff closed as a confirmed stand-in still counts toward the
   second-report pause (decision 8), and staff can use Pause or Suspend on the same card.
4. **Who decides at weekends.** The cut-off does not wait.
5. **Is the host told about a report before part 4?** The builder's choice is no (decision 10).
6. **An existing host who does not tick the new ID notice.** The builder's choice: the box works
   as the Host Agreement's box does today, and staff do not open her ID picture until she has
   ticked. Only test accounts today.
7. **Stripe's keeping time against the face check.** The face check needs the ID picture at
   Stripe. If the founder shortens Stripe's keeping time a lot, a host with a report long after
   her ID check has no picture to compare with. Either the time stays long enough, or she does
   the ID check again then.
8. **Stripe's key after 48 hours** needs a fixed address for Connect's server. Whether the
   hosting gives one is not checked yet.
9. **The numbers that are the builder's:** 30 days for a picture, 3 tries, the two pass marks,
   "the account proven first" as the heading.
10. **The founder's side:** a real support address (`src/lib/terms.ts:15` is a placeholder),
    Stripe's keeping time, Amazon's opt-out, an Amazon account.
11. **For the builder:** plans 58 to 60 are on other branches, and 61 is taken by "walk
    findings" in another session, so this plan is 62. Check the next migration number against
    the other sessions before merging.

## For the lawyer (each goes into `docs/for-the-lawyer.md`, as section 34, in the pull request that raises it)

**Part 1**
- Holding a fan's charge on his word alone, and never charging it when staff do not decide in
  time. What the host must be told, and when. Whether the words a customer agrees to when he
  books should name the exception.
- Pausing a host on two reports with no person deciding, and no warning first.
- That a host's own report about the fan changes nothing here.

**Part 2**
- Allowing one still picture of a call, sent only to Connect: the wording in the four documents,
  and whether the other person in the picture must be told or agree (recording and two-party
  consent laws; the picture has no sound).
- Keeping that picture for 30 days after the report is closed. What to do when a picture shows
  something illegal.
- Staff looking at a host's ID picture in Stripe's dashboard: the new notice, whether hosts who
  passed under the old notice must agree first, and whether a person comparing faces by eye is
  "biometric" processing anywhere.
- The sentence and tick before the ID check: is it enough to hold a manager to it?
- Taking a proven account off a page, setting an ID check aside, and hiding a page, on staff's
  judgment.

**Part 3**
- No person approves hosts any more: what the Terms and the Host Agreement promise about who a
  host is, now that "confirmed" means only "controls this account" and "is a real adult".
- Showing a network's name and an account name as the heading (trademark, and implied
  endorsement by the network).

**Part 4**
- The face check as a whole under Illinois, Texas and Washington law and the EU and UK rules:
  the tick as a written release (Illinois counts an electronic signature since 2024), the short
  notice, the public deletion rule, Amazon as service provider, and that nothing is stored.
- What a "no" may cost a host in the EU and UK (open point 1).
- Keeping a host out of a call, and not paying her, on a machine's answer alone, with bad light
  as a known cause of wrong fails.
- Sending the ID picture from Stripe to Amazon for the comparison: does Stripe's own notice and
  Connect's notice cover that use? And the shorter keeping time at Stripe.

---

## How the two drafts were merged

- **Frame and style from Fable.** Four parts instead of Astra's six, numbered decisions with founder and builder marks, and the repo's usual sections. Fable's line references held up when I read the code; a few were tightened.
- **Money from Fable, one fix from Astra.** Fable reuses the review mark and the existing cut-off with no new column, where Astra asked for rechecks in several money paths. I kept Astra's point that a charge already on its way must be left alone; the helper already does this at `jobs.ts:594-607`.
- **"Were they together" from Fable.** Astra's "retry later if the room's last messages are missing" would refuse most reports made seconds after "End call now", which breaks founder rule 4. Astra's "paid call only" for the second-report count was added, because Fable had dropped it.
- **Fixed in both.**
  - The time together is worked out when staff open the card, not stored at report time, when it is often incomplete.
  - The ID check is "set aside" with a status value, not a new column.
  - The tick's sentence lives in the new ID notice, so no column is needed for it; the tick moved to part 2, where that notice is published.
  - The ID page's own "We never see or keep the photos" and the Privacy Policy's "no picture from a call" must change too.
- **Picture upload from Fable.** It is a second step on the receipt page, through an upload address like the two that exist, rather than a file field in the report form as Astra had. It also serves someone who reported on the phone. I kept 30 days (Fable) over deletion at closing (Astra), because the founder asked for a number of days and a host may object after closing.
- **Approval from Fable.** A staff-read X account counts, where Astra's "automatic proof only" would leave X-only hosts stuck forever; it is an open point. A declined page that is edited no longer goes back to waiting, or it would go live by itself. Astra's check on the phone app's public-pages rule (`website.ts:16`) was added.
- **Cut as over-engineering.**
  - Astra: a new booking-words version, membership-specific deadlines, the server-side rechecks.
  - Fable: the server refusal on the review list, the extra line on her calls in part 4, the separate column for the tick.
  - Both: counting closed-but-confirmed reports toward the pause. (Put back afterwards, in decision 8, because leaving it out broke the founder's second-report rule.)
- **Face check: Fable's shape with Astra's details.** Astra's "ask Amazon to keep no pictures", "a pass does not close the report" and "refuse a direct entry-pass request" were added; the EU/UK point is left open with the reviewers' proposal, as the brief asks.

---

## Part 1, as built (30 November 2026)

Built as decisions 1 to 12 say, with no database change. What the builder chose where the plan
left room, and where the code's reality was followed:

- **Where the code is.** The plan put everything into `reports.ts`. The money and the count are
  in a file of their own, `src/lib/safety/stand-in.ts` (who may report, the mark on the money,
  what staff's two decisions do to it, the count, what staff's card adds), with its sentences
  in `stand-in-words.ts`. `reports.ts` only calls in: in the report's step, after it for the
  pause, and in the two decisions (`someoneElseTookCall`, `hostTookCall`).
- **How a confirmed report is found again (decision 8).** With no new column, staff's decision
  is the closed report's note: "Someone else took this call." or "The host took this call."
  The count reads the first.
- **"Were they together" (decision 2)** is `src/lib/attendance/together.ts`. It is not cut to
  the booked time: two people who met in the minutes before the start count. Staff's card shows
  the time together as the call's own record gives it (inside the booked time, finished
  connections only), and says when that record is not final yet.
- **A second report for the same call** is refused with "You have already told us that someone
  else took this call. Your report is R-123." Such a report is saved under the call's own id,
  however the id was spelled when it was sent, so it is found again by it.
- **The thank-you (decision 10)** keeps the usual first sentences (the number, "you will not
  hear from this person again", and what became of the block) and adds the plan's sentence
  after them. Where part of the call's money was taken and part is still on hold, the
  "already charged" sentence is said. A call with no money on hold and none taken (a free call)
  gets only "We will email you what we found."
- **Who reads the exception sentence (decision 10).** The customer of a call with a price, while
  he may still choose the reason, however the call ended: under "Report [name]" on the screen
  after the call and at the top of the report form. Until now the plain sentence was only said
  after "End call now"; the report form therefore now reads the screen after the call for every
  call, not only for one that was ended with the button. In the phone app the sentence comes in
  the line at the top of the form that exists; no screen was changed.
- **The emails to the customer (decision 5).** The usual "your report has been looked at"
  email, with what was found in place of "we cannot say what the action was". If staff press
  "The host took this call" after the money was let go at the cut-off, the email says "Nothing
  is charged for this call." instead of "charged as usual".
- **"Someone else took this call" and money that cannot move right now.** Each payment of the
  call is its own step. If one cannot be done at that moment (a charge still being confirmed
  with Stripe, a bank dispute, a frozen membership month), the report stays open, staff are
  told why, and the same button is pressed again: what is already let go or given back is
  passed over. The money is settled first and the report closed after it, so a closed report
  never leaves money waiting.
- **The refund's reason (decision 5)** is the ground the Host Agreement names for a mistaken
  charge, with the sentence "Connect found that someone other than the host took this call."
  The host reads it, and the note on a hold that was let go says the same. So she learns of a
  confirmed stand-in from the call's page; while Connect is looking she is told only that it is
  looking (decision 10).
- **The pause (decision 8)** is counted only right after such a report is saved. The round that
  runs every 10 minutes for the other pauses does not count it again. If the server stops
  between saving the second report and pausing, the host is not paused until a third such
  report; staff were emailed about each report in its own step.
- **A report staged before the room's last messages are in (decision 2)** is played by the
  check script, with the late "disconnected" arriving afterwards.

Changed after Astra's look at the code (30 November 2026; what was taken and what was not is in
`docs/module-record.md`):

- **Never charged after the cut-off, also when staff press late.** "The host took this call"
  leaves a payment marked when its cut-off has passed; the helper lets it go.
- **A payment that was under review already** (its record did not add up) gets the report's
  sentence before its own reason, so the review list sends staff to the report. If staff find
  it was the host, it goes back to its own review.
- **A member who reports from the room before the booked start:** the block cancels that call
  at no charge, and the time set aside comes back at once.
- **A refund that Stripe answers with "failed"** keeps the report open. The server refuses a
  plain "Close" for this reason.
- **The check script moves its own calls into the past** and runs the helper by the real clock,
  so it settles nobody else's test calls early.

Not done by hand: the walk on the website and the Android test phone. The check script reads
the form, the screen after the call, the call's page and staff's two pages through the running
website as the test customer, the test host and the test admin; `app-room-check` sends the
report the phone app's way.

---

## Part 2, as built (30 November 2026)

Built as decisions 13 to 23 say, with one new table (`report_pictures`, migration 0081). Two
decisions of the founder came after the plan was written and are followed: a report's picture
is deleted 30 days after the report is closed, by the clean-up that exists; and, for part 4, a
host in the EU or the UK who does not tick the face-check consent gets a staff eye-check
instead (the new notice already says that staff may look at the ID picture after a report;
part 4 adds the face-check words).

What the builder chose where the plan left room, and where the code's reality was followed:

- **The new versions are named 2026-11-30 and are in effect from that day**, not "2026-12-xx".
  A draft follows a draft, so nothing waits 30 days, and the code that needs the new words (the
  picture, the tick, staff's look) goes live when it is merged. Everyone is asked to accept the
  Terms and the Community Rules again at their next visit, and every host is asked in the box
  on the Hosting page. Only test accounts exist. On a test database, `npm run seed` puts the
  four test accounts on the new versions.
- **Which reports take a picture (decisions 13, 14).** Every report about a person: from a
  call, a request, a host's page or a message, from a customer or a host. Not a report about a
  diary post, and not the two reasons. The reporter cannot load the picture back, replace it or
  remove it: the page only says that the report has one.
- **The addresses.** The upload is `POST /api/report/[reference]/picture`, built like the two
  upload addresses that exist. Staff load the picture from the same address with `GET`: only
  an admin login with its second step gets it, and everyone else gets the same "not found".
- **The thank-you (decision 13).** After a report about a person the website now always leads
  to `/report/saved/[reference]`. A report about a diary post still says thank you on the home
  page. The "Block" button is on that page only when the block that follows a report did not
  go through cleanly, as before; the address carries a mark for it.
- **Staff's card (decisions 15, 20).** The picture is shown on the open report's card, for
  every reason that takes one. There is no list of closed reports: a closed report's picture
  can be opened by its address for its 30 days. A look by staff is not written into the admins'
  record. No checking service and no child-safety tool sees this picture.
- **The box (decision 19).** Only the box on the Hosting page takes the new ID notice, not the
  form that applies to host. So someone who passed the check as a customer under the earlier
  notice and applies to host afterwards is shown the box once after applying. The box's words
  say what is new in the notice. The line is written with the occasion "host_new_version".
- **Whether she has ticked (decisions 19, 20).** Staff's card shows the link "Open this host's
  ID check in Stripe" only when the host has agreed to the notice in effect; otherwise it says
  that she has not, and that the picture at Stripe must not be opened. The link is
  `dashboard.stripe.com/identity/verification-sessions/[the check's number]`, with `test/` in
  front while Connect runs on a test key.
- **"Take this account off this profile" (decision 21)** has a tick "I am sure". The page goes
  back to "pending" only when it was approved; a declined or suspended page stays as it is.
  Calls already booked, memberships and contributions are not touched by this button. Until
  part 3, a page hidden this way waits for staff's "Approve" again after an account is
  confirmed.
- **"The ID check was done by someone else" (decision 22)** has a tick "I am sure". The page
  is suspended first, with the step that exists (rule: "No pretending to be someone else",
  and one fixed sentence the host is emailed), then every passed check of the person gets the
  status "set_aside". A suspension does what it always does: her memberships and contributions
  end and her future calls are cancelled at no charge. The check is taken again on the same
  account; staff then approve by hand.
- **The tick (decision 23).** The server refuses a start without it, on the website and for
  the app, before anything is written. The sentence stands word for word in the new notice,
  and a test keeps watch over that.
- **The phone app (decision 17).** The button is on the thank-you for every report that takes
  a picture. It opens the report's page in the phone's browser sheet. `mobile/src/lib/website.ts`
  opened only pages anyone may read until now; this one page needs a login, and shows a report
  only to the person who made it.
- **Sentences that had to change with the notice.** Besides the ID page: the Privacy Policy's
  short version, section 2.3 and "Face data", which all said Connect never sees or has access
  to the pictures; and the sentence a customer reads when a host only takes people with a
  confirmed ID ("Stripe's own pages, which we never see").

Changed after Astra's look at the code (30 November 2026; what was taken and what was not is in
`docs/module-record.md`):

- **Staff's two buttons name what staff saw.** "The ID check was done by someone else" names
  the passed check, and "Take this account off this profile" names the account. If either has
  changed since the page was opened, nothing is done.
- **A paused host can still tick the box** on her Hosting page, on the website and in the app,
  so that staff may look at her ID picture after the second report has paused her.
- **The "Block" button stays on the report's page through an upload.**
- **A copy of the app from before the box** is told to update when it starts a check.
- **The picture check script no longer runs the whole hourly clean-up;** a unit test shows
  that the clean-up calls the deleting step.
- **(Second round.) The row with "Approve" shows whose ID passed,** and an approval is refused
  when that is no longer what the page showed.
- **(Second round.) "The ID check was done by someone else" ends her requests and calls before
  it sets the check aside,** so a press that stopped half way can be made again; and staff are
  told when another passed check of the same person remains.

Not done by hand: the walk in a browser and on the Android test phone (report in the app,
press the button, add a picture in the phone's browser, see it on staff's card). The scripts
send the report the app's way, press the website's own forms, upload through the upload
address as a browser does, and read staff's two pages. Nobody opened the link to Stripe's
dashboard.

---

## Part 3, as built (30 November 2026)

Built as decisions 24 to 28c say, with one migration (0082, the one-time approval; it changes no
table). The founder's rules that win over the plan's text were kept: no person approves hosts,
no name is compared with anything, and two different fans still pause a host at once.

What the builder chose where the plan left room, and where the code's reality was followed:

- **One function, in the proving step's own database step (decision 24).** `approveIfReadyIn`
  (`src/lib/profiles/profiles.ts`) is called inside the same database step as each thing that
  can make a page ready, so "proved" and "live" are there together or not at all, and no page
  can be left waiting for a step that has already happened. For that, three steps that were a
  single write became a small database step with the person's and the profile's locks taken
  first: Connect's own reading of a bio, staff's "The code is there: confirm", and the saving
  of an adult identity result (now `saveAdultResult` in `src/lib/safety/identity.ts`).
  `decidedBy` stays empty on a page that went live by itself; that is how it is told from one
  staff approved.
- **The email (decision 24)** is the one that exists, word for word ("Your Connect page is
  approved"): the founder's decision 1 says a host "is approved by the app".
- **Staff's "Approve" (decision 27)** is offered only for a suspended or a declined page. A
  page that is not live yet shows what is missing ("the identity check is not passed", "no
  social media account is confirmed", "the account is paused") and "Suspend". One safety net:
  if a page were ever not live with nothing missing (the app cannot make one), its row says
  so and offers "Approve", so that no page is stuck. The server still takes "declined"; no
  page offers it any more, so pages declined before today are the only declined ones.
- **The Hosting checklist (decision 27)** keeps its fourth line, now "Your page goes live.",
  with which of the two steps is missing. If both are done and the page still waits, it says
  that the account is paused; the key of the line stays "approval", which copies of the phone
  app already know.
- **Other sentences that said "approval" (decision 26, and Astra's second point).** Besides
  the three the plan names: the hint under the display name, the sentence above the form, the
  sentence after applying, the button ("Create my host profile", on the website and in the
  app), and the intro above a host's social media accounts.
- **Where the heading is (decision 28).** The helper is `hostHeading` in
  `src/lib/profiles/heading.ts` (a file of its own, so that it can be tested without a
  database; `host-page-words.ts` hands it on). On the host's own page the big line is a link
  to the account, and the page's title is "YouTube @miacooks (Mia)". On a card it leads to
  her Connect page. On the three booking pages it stands above the page's own title, which
  keeps the typed name. A host with no confirmed account to show keeps the typed name as the
  big line, with nothing below it.
- **"The others stay listed below" (decision 28).** The list of confirmed accounts under a
  host's page and on a search card is left whole, the first account included: each line says
  "(account confirmed)", which the heading itself does not say.
- **The Connect handle (decision 28)** is no longer written as "@handle" on a host's page, in
  its title, on a search card, on a suggestion card, or on the two Hosting screens of the app;
  a host reads "Your Connect address: /h/mia-cooks". The search boxes still say "Name,
  @handle, or Instagram, TikTok, YouTube or X name": a handle can still be searched for, with
  or without the "@". Staff's own pages still write "@handle".
- **Signing in again (decision 28).** "The same account" is the network's own number for it;
  for an entry that was proven with a code and has no number yet, the same name.
- **The phone app (decision 28)** is sent the heading in every answer that names a host to
  choose or book: search, a host's page (with where its big line leads), a suggested host,
  and the three summaries before asking, calling now and booking as a member. The app refuses
  an answer without it, as it does for every part it reads.
- **Staff's card (decisions 28b, 28c).** "A really paid call" moved to a file of its own
  (`src/lib/safety/paid-call.ts`), with both halves in one place, so the round that pauses by
  itself and the card count the very same. The two sentences are `STAND_IN_WORDS.recordPaidBy`
  and `recordEarlier`; with no earlier report the second reads "This customer has made no
  earlier report of this kind."
- **The one-time step (decision 24)** was tried on the scratch database with four staged
  pages: the ready one became live, and the one without an account, the paused one and the
  declined one stayed as they were. It sends no email.

Astra's four points on the plan's second look, as the builder decided them (all taken, each a
wording change):

1. *The sentence staff read after taking a last account off* now says that the page comes back
   by itself when an account is confirmed, and to suspend it if it must stay down.
2. *The declined line of the checklist and the rename hint* were changed with the status line
   and the email.
3. *TikTok's by-hand way* is named in decision 25 and open point 2. Nothing had to be built:
   "every account staff confirm" already covered it. (The founder has since decided that no
   account staff confirm counts: see below.)
4. *Open point 2a's reason* was corrected: a fan can follow from a call's results page, and
   Connect can follow for the fan after a call. The lists keep the typed name, as decided; the
   heading is shown again on her page and on every booking page.

Changed after Astra's look at the code (30 November 2026; what was taken and what was not is in
`docs/module-record.md`):

- **The one-time step puts a decline back first.** Until today a declined page that its host
  edited went back to waiting. Such a page would have been approved by the migration, or by its
  host's next proof. A pending page whose latest decision in the admins' record is a decline
  is declined again, before anything is approved.
- **Staff cannot approve a page while its owner's account is paused.** The pause is lifted
  first, as for a page that goes live by itself.
- **The heading is also at the customer's card step** (the request's own page, on the website
  and in the app), where saving the card sends a paid request or books a kept time; and on the
  phone's "your request may or may not have arrived" screen.
- **"Other reports about this person"** on every report's card, in place of "earlier": the
  number has always counted reports made before and after.

Changed by the founder's two decisions of 30 November 2026, given after the pull request was
opened (decision 25 and open points 2 and 2a now carry them):

- **Only an automatically proven account counts.** One helper says which account counts
  (`countsForLive` in `profiles.ts`: confirmed, and by nobody at Connect), and everything that
  asked "has she a confirmed account?" for the page being live now asks it: going live by
  itself, staff's "Approve", the rule that a live page keeps one such account (an extra can
  always be removed), and staff's "Take this account off" (a page left with only extras is
  hidden). Staff's "The code is there: confirm" is a plain step again: it confirms the account
  and makes nothing go live. The one-time migration approves only on such an account.
- **What a host reads.** The list and the sentences name "Instagram, TikTok or YouTube" in
  place of "one social media account"; the text above her accounts says that an X account,
  or one Connect has to look at itself, is shown but does not count; and such an account's
  own line says so too.
- **The heading is an account the page stands on.** The automatically proven accounts come
  before the extras, so an X account that was confirmed first is listed, and is not the
  heading. An account staff had confirmed that is then proven by signing in counts from the
  sign-in.
- **While Connect's own keys for a network are missing,** a host cannot go live on that
  network: its accounts are read by staff then, and are extras. With no key for any of the
  three, nobody can go live.
- **The lists of followed hosts keep the typed name:** as built; nothing changed.

Not done by hand: becoming a host from nothing in a browser and on the Android test phone. The
scripts sign a person up through the website and through the app's own addresses, apply, save
an identity result as Stripe's answer would be saved, prove an account, and read the pages and
the app's answers; nobody looked at a screen. An identity result cannot be made to pass in
Stripe's test area by a script, so `saveAdultResult` is called with a pretended answer, the way
`safety-check` plays a result under 18.

## Part 4, as built (30 November 2026)

Built as decisions 29 to 36 say, with one migration (0084: the table `face_checks`, the consent's
occasion, and the switch). The founder's decisions that win over the plan's text were kept: the
check is ON when merged, with a switch for staff ("The face check is on", on `/admin/reports`);
only a host with an open report "Someone else took my call" is asked, before every call, until
staff close it; nothing of a face is stored; a fail keeps her out of that call and pauses
nothing; a host in the EU or the UK who does not tick may still enter, and staff compare by eye.

**There are no Amazon keys yet, so today the check cannot be made.** In that state a host with
an open report is still asked, and cannot enter her calls: a missing setting never opens the
door (changed after Astra's look, below). Staff get one email for each such call, and can
switch the check off on `/admin/reports` until the keys are set (see "Open, for the founder").

An example of the whole thing. Lena reports that someone else took her call with Mia. Mia gets
one email. Ten minutes later Mia presses "Join" for her next call. The website says "Before you
enter this call, please do a quick face check…" with a button. On the check's page she reads
the short notice, ticks the box, presses "Start the face check", and looks into her camera for
a few seconds. Amazon says a live person was there (99 of 100) and that her face matches the
picture from her identity check (97 of 100). Connect writes one line, "Mia, this call, passed,
14:02", and she goes back to her call and enters.

What the builder chose where the plan left room, and where the code's reality was followed:

- **Where the code is.** `src/lib/safety/face-check.ts` (is one needed, start one, finish one,
  say no), `face-services.ts` (the only file that talks to Amazon and to Stripe's ID pictures;
  the check script hands in pretended ones), `face-words.ts` (the sentences, the 3 tries, the
  list of countries). The join check (`src/lib/video/enter.ts`) asks for a host, right before
  it would hand out an entry pass, and refuses with the new reason "face_check". Both ways
  into a room go through it, so a request made directly to either address is refused too.
- **The consent is a document of its own (decision 34): the "Face Check Notice"**
  (`src/legal/documents/face-check-notice/`, page `/face-check-notice`). The plan thought of
  one more occasion on the Identity Check Notice. That does not work: the agreements table
  keeps one line for each person, document and version, and a host who did her identity check
  under the current notice already has that line, so she would count as having agreed without
  ticking. With a document of its own, her tick is its own line (occasion "face_check"), asked
  once for each version, and the words she agreed to can always be shown again.
- **New versions.** The Identity Check Notice and the Privacy Policy each get a third draft,
  named 2026-12-01 and in effect from that day (a document cannot have two versions that take
  effect on one day, and the second drafts took effect on 30 November). The notice gets a new
  section 3a and, in section 5, "Our rule for destroying face data". The Privacy Policy names
  Amazon Web Services and the face check. Hosts who passed the identity check under an older
  notice are asked for the new one in the box on their Hosting page, as part 2 built it.
- **"Connect never receives the photos" is no longer true** for a host with an open report:
  the server fetches the picture of her face from Stripe for the comparison. The identity
  page and the sentence before a first free call now say "We never keep the photos."
- **Tries (decision 31).** A fail is: Amazon is less than 90 sure that a live person was there,
  or the face does not match the ID picture at 90. Three fails for one call, then no entry to
  that call and one email to each admin. A video that never came in whole, and Amazon or
  Stripe not answering, count for nothing: she is told to try again.
- **The line has a third word.** Besides "passed" and "failed" there is "by_eye": no check by
  machine was made for this call, she may enter, and staff were emailed to compare by eye. It
  is written only when a host in the EU or the UK says no.
- **Who may say no and still enter (open point 1).** By the country on her host page: the 27
  member states of the EU and the United Kingdom, as the founder said, and no other country
  (whether Liechtenstein, Norway or Switzerland must be added is asked of the lawyer). Such a
  host sees a second button, "I do not agree: enter without the face check", at every call, also when she agreed
  once before. A host anywhere else has no such button, and the server refuses the step.
- **When a check can be made.** Only while the call's room is open (from 5 minutes before the
  start), so a pass cannot be collected hours before the call.
- **Nothing is stored to tie Amazon's check to a call.** When a check starts, the server makes
  a mark from the host, the call and Amazon's number for the check, with its own secret, and
  the browser hands it back at the end. A check started for one call is refused for another.
  Amazon's number itself is not written down.
- **How the browser gets short-lived Amazon keys.** From a Cognito identity pool, as a guest:
  the way Amazon's own screen does it by default. The guest role must be allowed one thing
  only, `rekognition:StartFaceLivenessSession`. The other way (the server hands out keys made
  with Amazon's STS) needs one more package and was not taken.
- **Packages.** `@aws-sdk/client-rekognition` (server), `@aws-amplify/ui-react-liveness` (the
  screen) and `aws-amplify`, which the screen requires beside it. All three are Amazon's own.
  The screen is loaded only on the check's page. It fetches its face-finding program from
  Amazon's own addresses (`cdn.liveness.rekognition.amazonaws.com`).
- **The website.** The call's screen shows the sentence and a link "Do the face check". The
  page is `/face-check?call=…`; to anyone but the host of that call it does not exist.
- **The phone app (decision 35).** The app's address answers the refusal with the page's
  address. The call's screen then shows the sentence and two buttons in place of the camera
  check (so that the phone's camera is free for the browser): "Do the face check", which opens
  the page in the phone's browser, and "I have done it: join the call". When the browser sheet
  is closed (iPhone) or the app is back in front (Android), the app tries to enter again by
  itself. She signs in on the page if the phone's browser does not know her. A copy of the
  app from before this shows the sentence alone.
- **The email to the host (decision 33)** goes out in the report's own step, while the check
  is switched on, so nobody is told about a check that will not be asked.
- **Staff.** The switch has a line that says whether the check is set up. Staff's emails name
  the host, the call and the open report. The lines themselves are not shown on staff's page.

**What this cannot stop, said plainly.** The check and the call are not tied to one device.
Mia can pass the check on her own phone at home while Sam, signed in to her account on his
laptop, enters the call. So the check stops a stand-in who acts alone, and it makes a
stand-in who has the ID-checked person's help need that person before every single call; it
does not stop the two together. Tying a pass to the device that joins was not built: it needs
a secret kept with each check and a hand-over from the phone's browser back to the app, and
the plan's decisions 29 and 35 say one pass counts for the call, from wherever she enters. It
is a decision for the founder, as a plan of its own. And a host in the EU or the UK can
always say no.

Changed after Astra's look at the code (30 November 2026; what was taken and what was not is in
`docs/module-record.md`):

- **Nothing but a pass, or an EU or UK host's "no", opens the door.** Before, a missing Amazon
  setting, or Stripe having no picture of her face, let her in with an email to staff. Now
  she stays out in both cases, no try is counted, and staff are told. A picture that Stripe
  has but does not hand over at that moment is "try again", never "there is none".
- **After the third failed try a call that has not started is cancelled by Connect, at no
  charge,** with the step that cancels a paused host's calls. Before, the customer could
  still have been charged the late-cancelling price if he cancelled himself, or pressed "End
  call now", in the minutes before the start. A call that has already started is left to its
  record: a host who was never in it earns nothing and its customer pays nothing.
- **A try is counted once.** Each try gets its own number when it starts, and that number is
  the id of its line. Asking for the same try's result again answers how things stand for
  the call and changes nothing; only the request that writes the third failed line cancels
  (second round).
- **An ID picture Amazon finds no face in** is "the picture cannot be used", not a failed
  try (second round).
- **Left as it is, and why (second round):** between the third failed line and the cancelling
  there is an instant in which a customer who presses "End call now" before the start can
  still be charged the booking. Staff are emailed about every third fail.
- **"EU and UK" means exactly that:** Iceland, Liechtenstein and Norway were taken off the list.
- **The opt-out sentence.** No check is made, and no host's agreement is taken, until the
  setting `FACE_CHECK_AWS_OPT_OUT_ON=yes` says that Amazon's opt-out is switched on.

**Open, for the founder** (nothing here can be done by the builder):

1. **An Amazon account,** with Face Liveness available in the region chosen (the builder could
   not look up the list of regions without the internet). In it: a user whose key may only call
   `CreateFaceLivenessSession`, `GetFaceLivenessSessionResults` and `CompareFaces`; and a
   Cognito identity pool with guest access whose guest role may only call
   `StartFaceLivenessSession`. Then four settings: `FACE_CHECK_AWS_REGION`,
   `FACE_CHECK_AWS_ACCESS_KEY_ID`, `FACE_CHECK_AWS_SECRET_ACCESS_KEY`, `FACE_CHECK_IDENTITY_POOL_ID`.
2. **Amazon's opt-out** from using content for its AI services, switched on in that account,
   and then the fifth setting, `FACE_CHECK_AWS_OPT_OUT_ON=yes`. Both notices say the opt-out
   is on, so the app makes no check before somebody has said so with this setting.
3. **The restricted Stripe key** (`STRIPE_IDENTITY_KEY`, which is not set on this Mac either):
   besides the age, it must be allowed to read the pictures of a check and to make file links.
   Stripe's guide was not on hand; from memory, a picture older than 48 hours needs a key tied
   to the server's fixed address (open point 8), and a link to such a picture must run out
   within 30 seconds, which is what the code asks for. To be confirmed with the first real try.
4. **Stripe's keeping time** (open point 7), and a real support and privacy address.
5. **One try by hand with real keys:** the builder's own face against a test identity check,
   on a laptop and in the phone's browser from the app. Nobody has seen Amazon's screen run
   here. The two pass marks (90 and 90) are guesses until then.
6. **The lawyer's answers** (`docs/for-the-lawyer.md`, section 34, part 4), among them the two
   blanks in the notices.

## Heading choice (after part 3)

Decided by the founder on 30 November 2026 ("Yes, queue it"), after Astra and Fable agreed. A
small change of its own, built after part 3.

**The case.** Mia proved her YouTube channel first and her Instagram account a week later.
Most of her fans know her from Instagram. Until now her heading was "YouTube @miacooks" for
good, because that account was proven first. Now she can make "Instagram @mia.cooks" her
heading herself.

Decisions:

1. **A host with two or more automatically proven accounts can pick which one is her
   heading. (founder)**
2. **Nothing changes for a host who picks nothing. (the proposal the founder said yes to)** Her heading stays the first
   automatically proven account, as part 3 built it.
3. **Only an account that counts can be picked. (founder)** That is an Instagram, YouTube or
   TikTok account the app proved by itself. An account a person at Connect confirmed (X
   always) is never the heading and cannot be picked.
4. **Where she picks. (the proposal the founder said yes to)** A button "Use as my heading" beside each account she can
   pick, on the website's Hosting page and on the phone's accounts screen. It is only there
   when she has two or more accounts that count.
5. **No limit on switching. (the proposal the founder said yes to)**
6. **If the picked account goes, the choice goes with it. (the proposal the founder said yes to)** When she removes it,
   when staff take it off, when another account takes its place on that network, or when it
   stops counting, the heading falls back to the first automatically proven account.
7. **Stored as one yes/no mark on the account's own line (builder; Fable's shape).** Column
   `is_heading` on `social_accounts`. At most one of her accounts carries it.
8. **The account that is the heading says so, and has no button (builder).** With two or more
   accounts that count, the heading's line reads "This account is your heading: the big line
   people see on your page and wherever they find or book you." The button stands beside the
   others.
9. **No email and no entry in the admins' record (builder).** It is the host's own setting,
   like hiding her page.

What gets built:

- **The table.** Migration 0083 adds `is_heading` (no by default).
- **The order.** `FIRST_PROVEN` in `src/lib/profiles/profiles.ts` becomes: the accounts
  confirmed automatically before the extras, among them the picked one first, then the one
  proven first. Every place that reads this order (her page and its title, search,
  suggestions, the booking pages, the phone) needs no change.
- **The step.** `chooseHeading` in `profiles.ts`, with her profile locked: the account must be
  hers and must count; the mark goes onto it and off every other account of hers.
- **Clearing.** A removed account's line is deleted, and the mark with it. A new name typed
  over the account (`addSocialName`) and a different account signed in on that network
  (`writeConfirmed`) write the mark as "no". Signing in again with the same account keeps it.
- **Which buttons there are.** One helper, `headingChoice` in `src/lib/profiles/heading.ts`,
  says which account is the heading and which others can be picked; the Hosting page and the
  phone's answer both ask it.
- **The website.** The line and the button in the account list of `src/app/host/page.tsx`,
  and the action `pickHeading`.
- **The phone.** Two new fields on each account in the Hosting answer (`heading`, the
  sentence, and `asHeading`, the button's label), a third step on the existing address
  (`POST /api/app/hosting/accounts/[id]/heading`, next to `ready` and `remove`), and the
  line and the button on `mobile/src/app/hosting/accounts.tsx`.

What gets checked:

- A unit test of `headingChoice`: nothing to choose with one account that counts; the first
  proven is the heading; the picked one is; an X account never is and cannot be picked.
- `accounts-check`: no button with one account that counts; one button with two; an X
  account and someone else's account are refused; picking changes her page, its title and
  the search; switching back and again; signing in again keeps the choice; a replaced, a
  removed and a retyped account each fall back.
- `app-hosting-check`: the same through the phone's addresses: which fields are sent, the
  step, the refusals, her page in the app, and the fall back after removing.
- Lint, type check and unit tests of the website and of the phone app.
