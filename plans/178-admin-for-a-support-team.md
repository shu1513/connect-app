# Plan 178: the admin site, made ready for a support team

**The founder, 25 December 2026:** "look deeply into the admin, see what functions an admin has (maybe search user by
their names too? pause users or unpause users?) see what features we need to build for admin and what's the best UI or
make the existing one more user friendly. because in the future I may have different customer service people with
admin access to handle things. see if also have astra do the same."

Then, on what support staff do: "i thought that the support staff can also do things like unpause or pause an user or
a stop a post show a post", and "seeing reports also".

On the levels: "I want to keep it simple which is one master one and one support one", and "the support one should
have good level of access, not too restrictive, just can't be too damaging".

Asked whether to write it up: "Write the plan".

**A plan only. Nothing is built.** Fable and Astra (`gpt-6.3-astra`) each read every admin page and its code on
25 December 2026. Where a point is Astra's, it says so.

## Today

The admin site is eleven pages under `/admin`. It was built for one person, the founder, and it shows.

- **No search by name.** Sam Park writes "I was charged twice". To find Sam, the admin must know his exact email
  address (the "Refund a call" page takes it) or the call's id. A report can be found by its number. Nothing else
  can be looked up.
- **No page for one person.** Sam's calls, payments, memberships, reports and emails are spread over six pages, each a
  long list of everybody. A customer who does not host is listed nowhere.
- **Pause only from a report.** "Pause" is a box on an open report. Maya, whom nobody has reported, cannot be paused.
  "Lift the pause" is in a list further down the same page.
- **Every admin has every power.** The `admins` table holds a person and a date, nothing else. A support person would
  get the buttons that stop all calls on the site, refund any amount, and send a closed host her money.
- **A new admin is made by hand in the database.** No screen adds or removes one.
- **The record of what admins did** exists (`admin_actions`: who, what, to whom, when). The site shows the latest 50
  lines, at the bottom of "Reports and safety", with no way to look further back or pick one staff member.
- **One long page each.** The home page is a row of nine links and then seven lists; "Reports and safety" holds
  refund requests, reports, paused accounts, sixteen site-wide switches, three kinds of posts and the action record.
- **Paragraphs everywhere.** Most headings have a paragraph under them that explains the rule, written to "you", the
  founder ("your lawyer", "your accountant"). The standing rule is no explaining text on screens, admin pages too.

What already works and stays: everything an admin can do today. This plan moves buttons and adds to them; it takes
none away from the founder.

## The two levels

*(Two levels and their names are the founder's. So is the rule for support: good access, not too restrictive, not too
damaging. Which step falls on which side is mine, for the founder to move.)*

**Master**: the founder. Everything.

**Support**: everything except the short list below. So Anna, a support person, can search, open a person's whole
record, read and act on reports, warn, pause and lift a pause, close an account and open it again, suspend and approve
a host's page, let a host take calls again, stop a post and show it again, remove a photo, read the messages kept with
a report, decide a call whose charge is under review, answer a refund request in the host's place, refund a call, and
cancel a new membership within its 14 days.

**Master only** (each can do damage that cannot be taken back, or spends the company's own money):

1. **Settings**: every site-wide switch (no new requests, nobody can join a call, no messages, memberships, the phone
   apps, languages, account deletion, face check, the six countries, posts, projects, tips, the connection record).
2. **Team**: adding and removing a support person.
3. **A refund after the host has collected.** It is paid from the company's money and makes the host owe.
4. **A refund above $100 for one payment**, when the host has not collected. Up to $100 a support person refunds
   alone; a larger one goes to the master. *(The number is the founder's, 25 December 2026: asked "$500?", he chose
   "Lower, $100". Astra proposed $50, a daily allowance and a second person's approval; the allowance and the approval
   are not taken: too restrictive.)*
5. **Sending a closed host her earnings** ("Run a final collection").
6. **Money hosts owe back and bank disputes**: every button on those pages.
7. **"Settled by hand"** on a membership or on "Owed by hand": it writes down that money moved outside the app.
8. **Moving an ID to another account, and setting an ID check aside.**
9. **A higher top price for one host.**
10. **The yearly earnings list and its download.**

A support person never sees a master-only button, and the server refuses the step if it is sent anyway. A master-only
page gives "not found" to a support person, as every admin page gives to everyone else today.

Two rules for both levels *(mine)*:

- **Nobody acts on themselves.** Anna cannot pause, close, refund or decide anything on her own account or on a call
  she was in. *(Astra's point.)*
- **The app's alert emails go to masters only.** Today they go to every admin, so each new support person would get
  all of them. *(Astra's point.)*

## Part 1: search, and one page per person

**The search box** stands at the top of every admin page. Anna types "sam park", or part of an email address, or
"@maya", or an account number. Under the box come up to 20 people, each one line: name, email address, "Host" or
"Customer", and "Paused" or "Closed" where that is so. A report number ("R-1042") or a call's id goes straight to that
report or call. What is typed never goes into the web address: the list is drawn under the box, and a person's page is
addressed by the account number only.

**The person page** (`/admin/people/[account number]`):

```
Sam Park                                   Customer · Paused
sam@example.com · confirmed · joined Aug 14, 2026

[Warn]  [Lift the pause]  [Close account]  [Refund a call]

Calls (12)        Dec 24 · with Maya Lin · $50.00 · charged
Requests (1)      Dec 27 · with Maya Lin · waiting for the host
Payments (14)     Dec 24 · $50.00 charged · $0.00 refunded
Memberships (1)   Maya Lin · active · month 3
Tips and contributions (2)
Reports (1 about, 2 by)   R-1042 · open
Emails (31)       Dec 24 · "Your call with Maya Lin" · sent
History (3)       Dec 20 · Anna · account paused
```

- Each list shows its newest 10 lines and "Older". Each line opens the thing itself (the call's record, the report,
  the membership).
- A host's page also has: her page's state, "Suspend" / "Approve", "Take calls again", her confirmed accounts, her
  photo with "Remove", and what she has earned and not collected.
- **The buttons are the steps that exist today**, moved here. "Pause" asks for the rule and a sentence, as on a report
  now. So Maya can be paused with no report about her.
- **"People"** in the menu is the same search box over a list of everybody, 50 a page, with four choices: Everyone,
  Hosts, Paused, Closed. The lists that are on "Hosts and accounts" today (photos, refused ID checks, closed accounts)
  stay there until part 2.

**Two faults, fixed in this part** *(both found by Astra, both checked)*:

- On a report, "See the request" opens a page that only the host and the customer may see. An admin gets "not found".
  An admin will be able to read a request (read only).
- A refund made on "Refund a call" is not written into the record of admin actions. It will be.

**Built on 25 December 2026.** What came out differently from the sketch above, and why:

- **No list called "Payments".** Each call's line carries its own money ("$50.00 held", "$75.00 charged", "$10.00
  refunded", "member time"), so the same payments are not listed twice.
- **"Refund a call" is a link on each call's line**, not one button on top: it opens exactly that call, and it is
  right on a host's page too (one button could only look up the calls a person paid for).
- **"Requests" lists only requests that did not become a call.** One that became a call is that call's line.
- **A list shows its newest 10 lines and "All 34".** That opens the one list alone, 50 lines a page, with "Older" and
  "Newer".
- **A membership's line** says who and how it stands, and opens the "Memberships" page. It does not say which month.
- **"Reports"** has one count; each line says "about them" or "by them".
- **A request's page for staff does not show the notes** the customer and the host wrote to each other. Staff read
  those only in a report one of the two made about the other, as the rule was before.
- **"Emails"** are found by the address the account has now, since the account was made. An email written to an
  address it had before is not listed.
- **The list of everybody** stands at the top of "Hosts and accounts" until the menu comes (part 2).

**Not built in this part, and why:**

- **"Approve" for a page that is not live although nothing is missing** stays on the old list only. It is the rare
  case, and the old list stays until part 2.
- **The one-press "Full refund" on the admin's first page** is still not written into the record of admin actions.
  Part 2 takes that button away (it becomes a link to "Refund a call", which is written down).
- **Moving an ID, a higher top price, and the photo report** stay on "Hosts and accounts": they are rare steps, and
  the first two become master-only in part 3.
- **Nothing here checks who the admin is beyond "an admin".** The two levels are part 3.

## Part 2: one menu, and a home page that says what to do

**The menu** is on every admin page: down the left side on a wide screen, a row on top on a phone.

```
To do · People · Payments · Reports · Posts · Memberships · Projects · Emails · History
Master only:  Money owed · Settings · Team
```

**"To do"** is the home page. It holds only rows with a count, each one a link, and a row with nothing is not drawn:

```
Calls waiting for a decision      3    first by Dec 26, 2:00 PM
Refund requests waiting           2
Open reports                      5    1 urgent
Posts waiting                     1
Bank disputes waiting for us      1
Memberships to look at            2
Photos to report                  1
Kept for a case                   4
```

With every count at zero it says "Nothing to do".

**Where today's lists go:**

- **Payments**: the table of call payments (50 a page with "Older", no longer cut off at 200), money on hold after a
  call, and earnings not collected. The one-press "Refund $50.00" in the table becomes a link to "Refund a call" with
  that call filled in, so every refund names its ground and its sentence. *(Astra's point; mine how.)*
- **Reports**: refund requests, find a report, open reports, paused accounts, kept for a case. Nothing else.
- **Posts**: hosts' videos, text posts and intro videos, moved out of "Reports and safety".
- **Settings**: every switch, moved out of "Reports and safety", "Projects" and "Connection record".
- **History**: part 3.

**The paragraphs go.** Headings, labels, counts and buttons stay. What a paragraph taught is kept in one place for
staff to read once: `docs/admin-handbook.md`, written from the text that is on the pages today. One short line stays on
screen, beside "Close account" for a host in the United Kingdom or Europe: "30 days' notice first (Host Agreement
17.5)". *(Removing the text is the founder's standing rule. The handbook and that one line are mine.)*

**The words** no longer speak to the founder: "Waiting for my decision" becomes "Calls waiting for a decision", "your
lawyer" goes into the handbook.

**A tick for the steps with no way back.** The site already uses "I am sure" tick boxes, on the page, not in a pop-up.
Three one-press buttons get one: "Release the hold, charge nothing", "Close this request without an answer" (it takes
the customer's held money in full), and "Run a final collection". *(Astra listed fourteen such buttons and asked for a
review page for each. Taken: these three.)*

**Built on 25 December 2026.** What came out differently from the sketch above, and why:

- **The menu shows all its lines to every admin for now**: To do, People, Payments, Reports, Posts, Memberships,
  Projects, Emails, History, Money owed, Settings. Every admin there is today is a master. Hiding "Money owed" and
  "Settings" from a support person, and the line "Team", come with part 3, when the two levels exist.
- **"History" is a first page already**: every step that was written down, newest first, 50 a page, each with the
  person it was done to as a link. The list had to go somewhere when it left "Reports", and it no longer stops at 50.
  The two choices (which staff member, which person) and the closed gaps stay part 3.
- **"Refund a call", "Earnings that still wait" and "Connection record"** have no menu line. They are three links at
  the top of "Payments", and the menu marks "Payments" while one of them is open.
- **"People" is the page that was "Hosts and accounts"**, with the lists it had.
- **"Memberships to look at" stands at the top of "Memberships"**, not on a page of its own. "To do" counts it and
  leads there.
- **Staff cannot refund from a call's own page any more**, only on "Refund a call", where the ground and a sentence
  are asked for. The host's refund step took an admin's login before; the old one-press button used it.
- **A page says who did something only where it knows.** "Held by you", "Posts hidden by you" and "You made the
  report" became "Held by staff", "Posts hidden by staff" and "The report was made": with more than one admin, "you"
  would be wrong for everyone but one. A sentence that speaks to the person reading ("until you decide", "Your note")
  stays.
- **A picture on a report has a three-word label**, "The reporter's picture", where its paragraph was.
- **"Take down" and "Restore" on a report about a text post answer on "Posts"**, in the section of text posts, as
  they answered in that section of the long page before.

**Not built in this part, and why:**

- **"Nothing to do" is proved by a test of the rows' rule, not on a page**: the test database always has something
  waiting.
- **The pages "Secure your admin login"** keep their sentences and have no menu: an admin reads them once, before
  the first login with a code, and needs them to do it.
- **The rows of a report keep their sentences.** They say what happened in that report (what was reported, where the
  money stands). The paragraphs that explained a rule are gone from them too.
- **The other eleven one-press buttons Astra listed** get no tick (see above: three were taken).
- **Releasing a hold, closing a request and a final collection WITH the tick** are the steps they were. No test
  presses them: they need Stripe to answer.

## Part 3: the two levels, the team, the whole history

- **The level** is one new fact on an admin: master or support. Every admin there is today becomes a master. Every
  admin step asks the server which level the person has; the menu only follows.
- **Team** (master only): one line per admin with name, email address, level, whether the second login step is set up,
  and the last thing they did. "Add a support person" takes the email address of an account that exists; that person
  then sets up the second login step, as the founder did. "Remove" takes the access away and ends their logins at
  once. A master cannot remove himself. Both steps are written into the history.
- **A second master is not made on a screen.** It stays a step by hand in the database. *(Mine: the one step that
  hands over everything should not be one press.)*
- **History**: every admin action, newest first, 50 a page, with two choices: which staff member, and which person it
  was done to. Each line names the person it was done to and links to their page. The gaps Astra found are closed:
  a refund from "Refund a call", a refund of a tip or contribution, the download of the earnings list, and adding or
  removing a support person are all written down.
- **Reading the kept messages of a report** stays as it is: any admin may, and each look is written down first.

**Built on 25 December 2026.** What came out differently from the sketch above, and why:

- **The level is read from the database on every click.** A change of level, or a removal, holds from the next page
  the person opens.
- **A master-only step that is sent anyway is answered "not found"**, as the page itself is. So a form that was
  drawn while someone was a master and pressed after does nothing and says nothing.
- **The $100 counts everything given back of that payment before, and what is on its way**, by staff or by the
  host, so a larger refund cannot be made in pieces. The refund's own step looks at it while it holds the payment,
  so two presses at the same moment cannot pass it together. *(Mine.)* The form offers a support person what is left of the $100, and no form at all
  for a payment the host has collected: one line says a master refunds it.
- **The same limit holds for a contribution and a thank-you** on "Projects": up to $100 of one payment, and nothing
  once the host's share was sent. *(Mine: the plan named only calls.)*
- **"I finished the money" on the money of a report** (plan 179) is a master's, like "Settled by hand": it writes down
  that money moved outside the app. *(Mine.)*
- **The list of bank disputes is not on a support person's pages**: no list on "Payments", no row on "To do", and
  a dispute's page and a take-back's page are "not found" for them unless they are its host. That a call or a
  membership's month is disputed is still said where the call or the month is listed: a support person needs it to
  answer "why can't I get a refund".
- **"Nobody acts on themselves" is the server's rule on these steps**: the charge of a call they were in, its refund
  and its refund request; a warning, a lifted pause, a host page's decision and "take calls again" on their own
  account; a report they made or are named in (closing it, reading what is kept); a membership they are in; a
  contribution or thank-you they gave or got; their own post shown again, "post again", their own picture's hold
  lifted, "Let it go" on their own post; ending "kept for a case" on such a report or request, and the reporter's
  picture of such a report. Pausing and closing an admin's account were refused before. Steps that only take something away from
  oneself (hiding one's own post, removing one's own photo) are not refused. The buttons are still drawn on a call
  or report the member of staff was part of; the press is refused with one sentence.
- **The steps only a master has are the master's on their own things too** (their own take-back, a dispute on a
  payment of theirs, "Settled by hand", "I finished the money", moving an ID to themselves, their own top price).
  *(Mine. Astra asked for the rule there as well. Left out: with one master nobody else could do them, the master
  can do all of it in the database anyway, and each step is in the history. It needs: a second master.)*
- **Team**: the account must exist, be confirmed and be open. "Remove" has no "I am sure": adding the person again
  undoes it. It logs the person out everywhere. No email is sent for either step (plan 140: as few emails as
  possible); the master tells the person.
- **History's second choice is typed as an email address**, and the page's address then holds only the account's
  number. The first choice lists everyone who ever did a step, so a removed support person's steps can still be
  chosen.
- **A refund of a contribution or thank-you, and each download of the earnings list, are written into the history**
  now. Adding and removing a support person are too.
- **Alert emails go to masters only** in all eight places that wrote to "every admin" (the eighth came with plan
  179's second part, merged while this was built).
- **Tried with the real app** (`scripts/admin-levels-check.ts`). Not tried, because they need Stripe: a support
  person's refund of $100 or less going through, a refund of a contribution or thank-you with its line in the
  history, and the missing "To do" row for bank disputes.

## Part 4: notes, a person's emails, help with logging in

- **Notes.** A box on the person page: "Add a note". Each note is saved with who wrote it and when. Notes are only
  ever added, never changed or removed by staff, and the person never sees them. Anna reads what Ben wrote yesterday
  before she answers Sam.
- **A person's emails** are on their page (part 1 lists them): subject, time, and "sent", "waiting" or "failed" with
  the reason. The text of an email is not shown on the live site, as today. This answers "I never got the email".
- **Help with logging in.** The person page says whether the email address is confirmed and how the person signs in
  (password, Google, Instagram and so on). Two buttons: "Send the confirmation email again" and "Send a password
  reset email". They are the person's own buttons pressed for them, with the same hourly allowance. Staff never see
  or set a password.

**Built on 25 December 2026** (`scripts/admin-notes-check.ts` tries it against the real app):

- **Notes** stand under the person's name, above the steps: "Notes (3)", the box with the button "Add a note", then
  the notes, newest first, each with the time and who wrote it. The newest five stand open; older ones are folded
  under "Older notes (2)". A note can be up to 2,000 characters long and keeps its line breaks. The same press sent
  twice writes one note. Both levels read and write them. A table `admin_notes`.
- **Nobody reads or writes the notes about their own account.** "The person never sees them" has to hold for a
  member of staff too: a master's note about a support person is not on that support person's own page.
- **A note is not written into the history a second time.** The note itself says who wrote it and when.
- **Notes go when a deleted account's details are removed**, in the same step that replaces the name and the email
  address (`src/lib/profiles/wiping.ts`): a note is free text about the person. Until then, while something is still
  open for the person, staff keep them. An account that staff closed keeps its notes, like everything else of it.
  Once a person's details are removed, no note can be written about them any more, and their page has no notes box.
- **A person's emails** were on the page since part 1, with "sent", "waiting", "failed" or "bounced" and the reason.
  Nothing was added.
- **"Signs in with a password and Google"** is a line under the email address. It names the ways the account logs
  in: a password, Google, Facebook. Instagram, TikTok and YouTube are not ways to log in here (a host connects them
  to her page, and they are listed with her page), so the line does not name them, unlike the sentence above.
- **The two buttons** stand under that line, for an account that is open. "Send the confirmation email again" stands
  only while the address is not confirmed. Both go through the login tool's own two steps, so the email, its link,
  its one hour and its language are the person's own, and it counts against the same allowance (five of one kind to
  one address in an hour). When the allowance is used up the page says "This address has had 5 of these emails in
  the last hour. Nothing was sent." Each email sent is written into the history. Both levels have both buttons.
- **A gap from part 3, found by the automatic security check after it was merged, is closed here:** "I compared: it
  is her" also closes the other open reports of that kind about the host, and one of those could be a report the
  member of staff made themselves. It now leaves that one open for somebody else.

## The phone apps

Nothing. The admin site is on the website only, and no screen of the apps changes. The new menu and pages are laid out
so they work in a phone's browser.

## How it would be built

Four changes, one per part, each with its own check.

- Part 1: `src/lib/admin/search.ts` (the look-up over `user` and `host_profiles`), `src/lib/admin/person.ts` (what the
  person page gathers), `src/app/admin/people/[id]/page.tsx`, a search box component used by `src/app/admin/layout.tsx`.
  The buttons call the steps in `src/lib/safety/reports.ts`, `src/lib/profiles/closing.ts` and
  `src/lib/profiles/profiles.ts` as they are. `src/lib/booking/request-page.ts` learns the read-only view for an admin.
  `src/app/admin/refund/actions.ts` writes its record.
- Part 2: `src/app/admin/layout.tsx` draws the menu (today it draws nothing). New pages `payments`, `posts`,
  `settings`; `src/app/admin/page.tsx` becomes "To do". The actions keep their names and move with their forms.
  `docs/admin-handbook.md`.
- Part 3: a column `admins.role`; `requireMaster()` beside `requireAdmin()` in `src/lib/session.ts`; the refund limit
  in `src/lib/payments/founder-refund.ts`; `src/app/admin/team`, `src/app/admin/history`; the places that email "every
  admin" (six of them) email masters.
- Part 4: a table `admin_notes`; two buttons on the person page that call the login library's own two emails.
- Before any code: the Next.js guide in `node_modules/next/dist/docs/` (this version differs from the usual one).
- The older check scripts read marks on the admin pages (`data-uncollected`, `data-host-row`, `data-refund-requests`
  and more). Each mark that moves is searched for in `scripts/` and its check run again.

## What is not built, and why (kept up to date)

- **More than two levels, a second person's approval, a daily refund allowance** (Astra). The founder: "keep it
  simple", and support "not too restrictive". It needs: the founder's wish.
- **A ticket system**: cases with an owner, a due time, replies to the customer written inside the admin site (Astra).
  Left out: support answers by ordinary email, and reports, refund requests and notes carry the rest for a small team.
  It needs: the founder's yes, and it is the largest piece Astra named.
- **Writing down every look at a person's page** (Astra). Left out: the history would fill with looks and bury the
  actions. A question for the lawyer (section 125). It needs: the lawyer's answer.
- **Staff changing a person's name or email address.** Changing an email address by hand is how an account is stolen
  ("I lost access, please change it to this one"). It needs: a rule for proving who is asking.
- **Staff cancelling one booked call** (Astra). Today a refund covers "my host did not show up", and a host or
  customer cancels their own call. It needs: the founder's yes, and rules for who is charged what.
- **Search by a bank statement's line** (amount, date, Stripe's reference) (Astra). A person is found by name and
  their payments are on their page. It needs: a real case where that was not enough.
- **Showing a host's video again after "Hide".** A hidden video is never taken again, by the rule of plan 103. Project
  posts and text posts can be shown again, as today.
- **Whether a logged money step went through, in the history** (Astra). An action is written down before its money
  step, on purpose: a crash can then never leave money moved and nothing written. What came of it is on the payment
  itself. It needs: nothing, unless the history proves hard to read.
- **Admin in the phone apps.** The website works in a phone's browser.
- **An email to a person who is added to the team or removed from it.** Plan 140: as few emails as possible. The
  master tells them. It needs: the founder's wish.
- **Making or removing a master on a screen.** By hand in the database, on purpose (part 3).
- **Adding a support person and closing that same account at the very same moment** (Astra) can leave a closed
  account on "Team". A closed account cannot log in, so it opens nothing; "Remove" takes it off.
- **A loud warning when there is no master to send an alert to** (Astra). A master is never removed on a screen, so
  there is always one.
- **Hiding the buttons on a call or report a member of staff was part of.** The server refuses the press; drawing
  each list differently for each member of staff is more than a rare case needs.
- **Changing or removing a note.** On purpose: a note that can be changed is no record. A wrong note is put right by
  a second note. It needs: the lawyer's word, if a person has a right to have one corrected (section 125).
- **Showing a person the notes about them, or a copy on request.** A question for the lawyer (section 125).
- **More than the newest 200 notes on a page.** Nobody has that many. It needs: paging, once somebody does.
- **Setting a password for a person, or logging in as them.** Never: the reset email goes to the account's own
  address, and the person chooses the password.
- **Confirming an email address by hand.** The person confirms it by the link. It needs: a rule for proving who is
  asking, as for changing an address.
- **"Signs in with …" naming only the ways that would be let in today** (Astra). The line names the ways the account
  has, also one that is switched off or, for an admin, not allowed. It needs: a case where that misled somebody.
- **A faster look-up for names.** Search reads the whole list of people, which is quick for thousands. It needs: a
  special index in the database once there are very many.

## Open, for the founder

1. The master-only list above: should any of the ten move to support, or anything of support's move to master?
2. Order: search and the person page first (they help the founder today), the levels third. The levels must be done
   before the first support person gets in. Is that order right?
