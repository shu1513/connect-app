# Phone apps, part 17: contacts, invitations, and the Following page

**Status:** built on 30 November 2026 (see "As built" at the end), checked by the reviewer,
walked on the Android test phone, and read by Astra, whose points are taken (the last
section). Written 20 November 2026 by the
builder alone. Part of plan 45. Astra checked it once ("ready with changes"); its points are
worked in (the list is at the end). Brought up to date on 27 November 2026, after the website
changed (that list is at the end too). The code-level plan and Astra's check of it are of
30 November 2026.

## For the founder: what this is

Two lists. **Contacts:** the people a person has had calls with, in both roles. A host has her
private note on each customer and can invite them to become a member; a customer has a way
to book again. **Following:** the hosts a person follows, and what they want to be told.

## What is there today (read in the code)

- `src/app/contacts/page.tsx` (`contactsOf` in `src/lib/people/contacts.ts`): for each person
  the number of calls, the last call, and, for a host they called, a link to book again; the
  host's note (`saveNoteAction`, a limit on length, and a guard so that an older copy of the
  note open elsewhere does not overwrite a newer one); invite and take back
  (`inviteAction`, `takeBackInviteAction`, `invitingFor`). The invited person answers on the
  host's page (part 13).
- `src/app/following/page.tsx` (`followedHosts`, `followEmailsOf`): for each host whether she
  is available now, the next call with her and its link, unfollow, and the choices per host:
  "tell me when she is available", with from and to as whole hours in the follower's own
  zone, and the diary choice. While emails to followers are switched off for everyone
  (they are, until the founder sets a postal address, plan 31) the page shows neither those
  email choices nor a notice. The notice "switched off" is for a person who has switched
  such emails off for their own account while they are on for everyone.
- `askOnlineAction` is the question on the page after a call (part 10).
- **"Write to [name]"** (plan 49; `src/components/write-to.tsx`): on Contacts a host has this
  button beside each person who was her customer, while messages are switched on. A
  customer has no such button there: a customer writes around a call.

## Decisions (the builder's)

1. **Contacts,** for both roles, on the same functions, with the same guard against an older
   copy of a note. The note is folded in the list and open on one contact's screen.
   Invitations are shown and can be made only while memberships are fully on for the apps
   (part 13's switch).
2. **Following:** the list with what the website shows, unfollow, and the choice "tell me
   when she is available" with its hours. "Call now" beside a host who is available follows
   the apps' "available now" switch.
3. **The diary choice is not shown and never sent.** The app's address hands the saving
   function only the fields the app has, so the choice made on the website stays as it was;
   and the list is sent without that field.
4. **A host's note is hers alone:** sent only to her, never to the customer, and in no answer
   for anyone else.
5. **"Write to [name]" for a host's past customers** opens that conversation in the app's
   Messages (part 17b). It is built with whichever of the two parts comes second (part 17b,
   decision 20): until part 17b exists the app's answer has no such field. Whether the
   button is there for one contact is the server's answer, as on the website.

## How it is tried

- `follow-check`, `follow-emails-check`, `ratings-check` unchanged and green.
- Check script: contacts in both roles; a note saved and read back only by its host; a note
  too long; an older copy not overwriting a newer one; an invitation in each position of the
  membership switch; choices saved from the app leave the diary choice untouched, and the
  list holds no diary field; once part 17b exists, "Write to" is in a host's answer for a
  past customer, absent for someone she only called as a customer, and absent for everyone
  while messages are switched off.
- On the Android test phone, with pictures: both lists, a note, an invitation, the hours,
  unfollow.

## Keeping the 4.9%

An invitation leads to a membership (part 13, behind its switch). Nothing about projects.

## Astra's check (20 November 2026): "ready with changes", worked in

1. *Saving the website's way would erase the diary choice, and the list carries it.*
   Decision 3.
2. *Contacts is for both roles,* with the count, the last call and "book again", and the
   guard for notes. Decision 1.
3. *Following shows more:* available now, the next call, the hours, the notice that emails
   are off. Decision 2.

## Brought up to date (27 November 2026)

Read again against the code on `main` after pull request 123. `src/lib/people/contacts.ts`
and the Following page have not changed. What changed in this plan:

1. *A host can write to a past customer from Contacts* (plan 49). "What is there today",
   decision 5, the check script.

This plan is read against the code once more on the day it is built.

## Read against the code on the day it is built (30 November 2026): the code-level plan

Read against `main` after pull request 147 (part 15b). Where this section and the decisions
above disagree, this section wins.

**The example used below.** Maya is a host. Ben has had two calls with her, and he follows
her. So Ben is on Maya's list "People you have talked to", Maya is on Ben's, and Maya is on
Ben's list "Hosts you follow".

### 1. What the day's code changes in the decisions

1. *Half of Following is already in the app* (part 05). On Maya's page Ben can already follow
   her, stop following her, and save the choice "email me when she is available now" with its
   hours. The home screen already shows the first few hosts he follows, then "And 3 more."
   What is missing is only the full list. So decision 2 is one new screen and one address to
   read the list; the saving is the code that exists.
2. *The note box is already in the app* (parts 07 and 10): Maya can keep her note about Ben on
   his request and on the page after a call, with the guard against an older copy. Contacts
   uses that same box. **Decision 1 said the note is open on a second screen for one contact.
   It is not: there is one screen, and the note opens in place** when Maya presses "Your note"
   under Ben's name. A second screen would add nothing.
3. *How the app names a person.* The website's forms carry an account id. The app is never
   sent one. Each person on a list is sent with a mark only the server can make, of the two
   people together (the way part 15b names the people Maya can keep a time for). The mark Maya
   gets for Ben is of no use to anyone else. "Take the invitation back" names Ben by this mark
   too, so the app is never sent a membership's id here.
4. *A paused person can still do three of the steps,* because the website lets them: save a
   note, stop following, and switch an email choice off. Those three ask for "member". Only
   inviting and taking an invitation back ask for "active". (A plain rule "active for every
   step" would take from a paused person what the website gives them.)
5. *"Memberships fully on for the apps"* (decision 1) is asked of part 13b's one rule
   (`mayInApp`, the step `host_sell`). In the two other positions of the switch Maya is sent
   no "Invite" button and no line about an open invitation, and both steps are refused. The
   plain lines "A member of yours." and "A paused member of yours…" are sent in every
   position, as part 13b shows her members in every position.
6. *Emails to followers are still switched off for everyone* (no postal address yet). So, as
   on the website, the app shows no email choice and no notice today. The choice and its hours
   are built and checked, and appear by themselves on the day the founder sets the address.
7. *"Write to Ben" is not built here.* Part 17b comes after this part, so by decision 5 it
   adds the button. It will name Ben by the mark of point 3; until then the answer has no
   such field.
8. *There is no money on these two pages.* Neither page has an earnings list or a total.
   (More in section 2, "What is left out".)

### 2. The build, file by file

**The shared words: `src/lib/people/people-words.ts`** (new, with a test that pins each
sentence as the pages have it today). The two website pages and their actions read from it,
so the website shows the same words as before.

- *From Contacts,* word for word: "People you have talked to"; "Everyone you have had a call
  with. Someone you have blocked, or who has blocked you, is not listed."; "Nobody yet. People
  appear here after a call you were both in."; "2 calls, the last on …" (and "1 call"); "Their
  page: book another call"; "Invited to your membership. The invitation runs out on …, and
  holds a place until then."; "Take the invitation back"; "Is joining your membership right
  now."; "A member of yours."; "A paused member of yours. They can resume by themselves; no
  invitation is needed."; "Invite Ben to your membership"; and the two answers "Invited. They
  have 24 hours to join, and a place is kept for them until then. They got an email, and see
  the invitation on your page." and "The invitation was taken back. Its place is free again,
  and they were told."
- *From Following,* word for word: "Hosts you follow"; "Only you see this list. A host is
  shown as available while they have switched "Available now" on; this page looks again every
  minute."; "You do not follow anyone yet. Press "Follow" on a host's page, or have a call
  with them: after a call you follow the host." and "Find a host"; "Available now"; "Call
  now"; "Not taking calls at the moment."; "Your next call: …" and "Go to the call"; "Emails
  about Maya"; "When they are available now"; "only between", "and", "any time" and the 24
  hour names; "Save"; "Unfollow"; the sentence that emails are switched off for one's own
  account; and the three answers ("Done. You do not follow them…", "Your choice of emails was
  saved.", "Choose both hours, and two different ones…"). Part 05's address for a host's page
  has copies of those three answers today; it reads them from this file too.
- *Which line about a membership is shown for one person* (invited, joining, a member, paused,
  or the "Invite" button) is today worked out inside the website's page. It moves into this
  file as one small function, so the page and the app can never differ.
- *The note box's words* are already shared (`WAITING_WORDS`, used by the request and by the
  page after a call). Nothing moves.
- **Stays written in the website's page, and is not in the shared file:** the tick "When they
  write in their diary". **One sentence is the app's own:** the website's note about emails
  says "at most one of each kind per host in 20 hours", and "each kind" means the second kind
  is the diary. The app's sentence says "at most one per host in 20 hours, and 5 a day in
  all", with the numbers from the same place.

**The mark: `src/lib/app-door/mark.ts`** (new, a few lines). Part 15b's mark-maker moves here
and takes a name for what the mark is for. Part 15b's own marks stay exactly as they are.

**The door module: `src/lib/app-door/people.ts`** (new). It builds both answers field by
field from the website's own functions (`contactsOf`, `invitingFor`, `followedHosts`,
`followEmailsOf`), and finds the person a mark stands for by making the marks of the asker's
own list again and comparing. So a step can only ever reach someone on the asker's own list.

- *The Contacts answer* (`AppContacts` in `types.ts`): the title, the intro, the "Nobody yet"
  sentence, what was just done (after a step), and the people. For each person: the mark, the
  name, the line "2 calls, the last on …", their page's handle (only for someone who was the
  asker's host and whose page is open now), the line about a membership, "Take the invitation
  back" or "Invite Ben to your membership" where there is one, and the note box (only for
  someone who was the asker's customer).
- *The Following answer* (`AppFollowing`): the title, the intro, the "you do not follow
  anyone" sentence, what was just done, how often to ask again (every minute, as the home
  screen), and the hosts in the website's order. For each host: the mark, the name, her page's
  handle (none while her page is not open; then "Not taking calls at the moment."), whether
  she is available now (this follows the apps' "available now" switch, as on the home
  screen), and Ben's next call with her. While emails to followers are on for everyone, also
  the email note, the tick and the two hours for each host.
- *No "Switch them on" link.* The website's sentence "Emails about hosts are switched off for
  your account" ends with a link to the account page. The app's account page is part 18, so
  the app shows the sentence without the link until then.

**The addresses** (all through the gate):

- `GET /api/app/contacts` ("member"): the Contacts answer.
- `POST /api/app/contacts/[key]/note` ("member"), with the text and the note the box was
  showing: `saveHostNote`, exactly as the two note steps the app already has. It answers with
  the stored note and "Saved.", or with the website's refusal and "Nothing was saved. What you
  typed is still in the box."
- `POST /api/app/contacts/[key]/invite` and `…/take-back` ("active"): refused as "switched
  off" unless memberships are fully on for the apps; then `invite` and `takeBackInvitation`,
  the website's own functions, with the website's refusals in their own words. Which
  invitation is taken back is looked up on the server from the mark. Each answers with the
  list read again and the sentence of what was done.
- `GET /api/app/following` ("member"): the Following answer.
- `POST /api/app/following/[key]/unfollow` and `…/choices` ("member"): `unfollow` and
  `saveChoices`. The choices step takes only "available now" and the hours; the reading of
  what was sent is the one part 05's address uses, moved into the door module so there is one
  copy. Each answers with the list read again and the sentence.
- A mark that stands for nobody on the asker's list, and a step with an unknown name, are
  answered "not found".

**The app:**

- `mobile/src/app/contacts.tsx`: the list. Under each person their line of calls; "Their page:
  book another call" (opens the host's page in the app); for Maya, under Ben: the line about
  his membership with "Invite" or "Take the invitation back", and "Your note", which opens
  the note box in place. The note box is the existing one (`mobile/src/requests/note-box.tsx`).
- `mobile/src/app/following.tsx`: the list, asked again every minute while it is in front. For
  each host: her name (opens her page), "Available now" with "Call now" (opens her page), the
  next call (opens that call), the email tick and hours with "Save" where they are sent, and
  "Unfollow". At the bottom "People you have talked to".
- `mobile/src/lib/people-rules.ts` (with tests): the checks that an answer has the shape the
  screen expects, as every other screen has.
- *The ways in:* two buttons on the Account screen ("Hosts you follow", "People you have
  talked to"), and the home screen's "And 3 more." becomes a link "See all" to the list.

**What is left out, and how.**

- *The diary.* The website's list of followed hosts carries Ben's choice "email me when Maya
  writes in her diary". The door module copies named fields only and never copies that one,
  and it never reads the diary news. The step that saves choices hands on only what the app
  may send; a field named for the diary is refused (as part 05's address does), so the choice
  Ben made on the website stays as it was.
- *Projects, contributions, tips.* Nothing on these two pages reads them. A person is on
  "People you have talked to" only through a call that both people were in. A contribution
  or a tip is not a call, so it puts nobody on the list.
- *What the numbers then say.* The website's earnings list is not part of these pages (that
  is part 16), so there is no list to filter and no total. The one number is "2 calls": it
  counts calls and nothing else, on the website and in the app alike. If Ben also tipped Maya
  and gave to her project, his line still says "2 calls".
- *Also never sent:* an account id, an email address, a membership's id, and Maya's note to
  anyone but Maya.

### 3. How it is tried

**The check script, `scripts/app-people-check.ts`,** through the app's own addresses:

- *Each refusal:* a request that is not the app's; nobody signed in, at each of the seven
  addresses; an unknown step; a mark that is nobody's; Maya's mark for Ben used by another
  host; Ben using his mark for Maya to invite her or to save a note about her; a paused Maya
  inviting or taking back ("paused"); a note that is too long; a note saved from an older
  copy (the newer note stays); a note sent in the wrong form; inviting and taking back in the
  two other positions of the apps' switch ("switched off", and nothing is written); inviting
  with Maya's own membership off, in the website's sentence; hours that are not two different
  whole hours; a choice with nothing in it; a choice named for the diary.
- *Each step:* Maya reads her list and Ben reads his (each sees the other, by the right name,
  with "2 calls"; only Ben gets the way to Maya's page; only Maya gets the note box). A test
  call and a call only one of them joined are not counted. Maya saves a note, reads it back,
  changes it, clears it. Maya invites Ben (the invitation is there, he is emailed, her list
  says "Invited…"), then takes it back. A member is shown as "A member of yours." in all
  three positions. Ben reads the hosts he follows in the right order (available first, then a
  call coming up, then the rest); a host whose page is hidden is a name only and can still be
  unfollowed; a host with a closed account is not listed; with the apps' "available now"
  switch off nobody is shown as available. Ben unfollows Maya. A paused Maya can read her
  list and save a note; a paused Ben can read both lists, unfollow, and switch an email off
  but not on. The email choices, as
  part 05's check does it: where emails are off for everyone, the answer has no email part
  and saving says so and changes nothing; where they are on, the tick and hours are saved,
  "any time" clears the hours, and the account's own switch brings its sentence.
- *What no answer holds,* looked for in every answer, with Maya running a project with a diary
  post, and Ben having given to it, tipped her and ticked the diary email on the website: no
  field name and no word of a project, a diary, a post, a contribution or a tip; Ben's diary
  tick is still on after every step; no account id of either; no email address; no
  membership id; and Maya's note in nobody's answer but hers (not Ben's, not another host's).

**The website's own checks that must stay green:** `follow-check`, `follow-emails-check`,
`ratings-check` (it holds the checks of notes and of Contacts), `home-check`,
`membership-journey-check`, `app-hosts-check` (part 05's follow steps), `app-calendar-check`
(part 15b's marks), and `membership-check`. One line of `membership-check` changes, and it is
said here so nobody is surprised: that script keeps a list of the only files allowed to
invite, and the app's new address for Contacts joins it. Nothing in it is loosened. Also
`npm run lint`, `npm run typecheck` and `npm test`.

**The walk on the phones,** with pictures. Android test phone: Maya's Contacts with Ben on it;
a note saved, then changed on the website, then an older copy on the phone refused with what
was typed still in the box; Ben invited and the invitation taken back; Ben's "Hosts you
follow" with Maya available and "Call now"; unfollow. iPhone simulator: both lists, and one
refusal shown. The email tick and hours can only be walked with a test postal address set on
the test website; that is done for the walk and taken out again. Everything made for the
walks is removed after.

### 4. Questions for the checker

1. *Marks or names for the Following steps?* Part 05's addresses already unfollow and save
   choices by a host's page name. This plan adds two more addresses that do the same by mark,
   because a host whose page is hidden is listed by name only and Ben must still be able to
   unfollow her. Is that right, or is it more than needed: could the list simply use part
   05's addresses, and send a hidden host's page name only for that one step?
2. *"Take the invitation back" while memberships are not fully on for the apps.* By decision
   1 Maya then sees no invitation in the app at all. But taking one back only frees a place
   and can never take money, like "Pause" and "End membership", which part 13b allows in
   every position. Should the open invitation and "Take the invitation back" be there in
   every position, with only "Invite" held to "fully on"?
3. *A customer whose account name is an email address.* Part 13b shows such a member to Maya
   as "A member". The app's requests and calls screens send a customer's name as it is, and so
   does the website's Contacts page. This plan sends the name as it is. Should Contacts take
   part 13b's rule instead?
4. *The app's own sentence about emails* (without "of each kind"). Is leaving those three
   words out right, or is it more care than the rule for the apps asks for, so that the
   website's sentence should be sent word for word?

## Astra's check of the code-level plan (30 November 2026)

Astra read the code-level plan above against the code and said **"ready with changes"**: the
two lists can stand on the website's own rules, and six things in the plan had to be put
right. All six are taken, the smaller points too, and the four questions are answered as
Astra says. **Where this section and the code-level plan disagree, this section wins.**

The people in the examples: Maya is a host. Ben has had calls with her as her customer, and
he follows her.

### What had to be put right

1. **The server looks at who hosted the call before it takes a step on Contacts.** Ben has
   called Maya as her customer, so Maya is on Ben's list. Ben is a host too, and Maya once
   asked *him* for a call, which never took place. That old request alone would have been
   enough for the note function to let Ben save a note about Maya, although the website gives
   him no note box for her: in the calls that took place she was his host, never his
   customer. So now: after the server has found the person a mark stands for, it asks "was
   this person the asker's customer in a call that took place?" before it saves a note,
   invites, or takes an invitation back. If not, the answer is "not found", the same as for a
   mark that is nobody's. Because this comes first, a refused invitation can also never tell
   Ben anything about Maya (such as whether her ID is confirmed).
2. **"Take the invitation back" is tied to the invitation Maya was shown.** Maya invites Ben
   on Monday and leaves that screen open on her phone. The invitation runs out. On Wednesday
   she invites him again from the website. If she now presses "Take the invitation back" on
   Monday's screen, Wednesday's invitation must not be taken back. So the button carries a
   mark of its own, made of Maya, Ben and that one invitation. The server makes the mark
   again from the invitation that is open now and compares: if it is another invitation,
   nothing is taken back and Maya reads the website's sentence "This invitation was already
   accepted, or is no longer open." No new table and no extra question.
3. **A next call is only shown while it can still take place.** Ben follows Maya and has a
   call with her tomorrow. Maya blocks Ben. His follow stays, on purpose (taking it away
   would tell him), and so do his own email choices. But if the call could not be cancelled
   yet, the website's list would still carry it as "Your next call". The app asks the
   existing rule "may these two still act with each other?" (no block either way, neither
   account paused or closed) before it sends the next call or shows "Available now" with
   "Call now". And the app's list is put in order by what it really shows, so a call that is
   withheld cannot move Maya to the top. The website's own list is not changed.
4. **The diary tick: two different outcomes, checked apart.** Ben ticked "When they write in
   their diary" on the website. When he presses **Save** in the app, that tick stays as it
   was. When he presses **Unfollow** in the app, the website's own rule clears both ticks and
   the hours, exactly as unfollowing on the website does; that is right, and the check script
   expects it. (The plan's "still on after every step" was wrong.) And what the saving step
   does with a diary field is said correctly now: a request that holds only a diary field is
   refused, because it holds no choice the app has; a diary field beside a real choice is
   simply not read. That is what part 05 does already, and the same code is used.
5. **A name with an email address in it is put right once, before any label is made.** Ben
   saved "Ben <ben@example.com>" as his name. Hiding it only in the heading would still show
   the address in "Invite Ben <ben@example.com> to your membership" and in "About Ben
   <ben@example.com>". So the server decides the shown name once (part 13b's rule) and makes
   every label from it. Where the name cannot be shown, Maya reads "A customer", "Invite this
   customer to your membership" and "About this customer". The same is done for a host's
   name on both lists ("A host", "Emails about this host").
6. **`membership-check` changes in more than one line.** That script counts the app's
   addresses that may touch a membership as exactly two. The new address for Contacts is
   added as a third, named for what it is. The checks of the two old addresses stay as they
   are, and a new check looks at the new one: it only answers a press (never a reading),
   inviting and taking back ask for an account that is not paused, and the apps' switch is
   asked before anyone is looked up or anything is done.

### The four questions

1. **Marks for the Following steps.** The website never shows the page name of a host whose
   page is hidden, so the app is not sent it either. One address takes both steps by mark; it
   reads what was sent with the same code as part 05 and saves with the same functions. A
   hidden host can still be unfollowed, and her email choice changed.
2. **Open invitations and "Take the invitation back" stay behind "memberships fully on".** An
   invitation nobody accepted runs out by itself and takes no money, so there is nothing to
   stop. In the two other positions Maya is sent no invitation line and no button, and both
   steps are refused. "A member of yours.", "A paused member of yours…" and "Is joining your
   membership right now." are shown in every position. A paused Maya reads the lines and gets
   no "Invite" and no "Take the invitation back" button.
3. **Yes, part 13b's name rule** (point 5 above).
4. **The app's sentence about emails is its own:** "You can get an availability email from a
   host at most once in 20 hours, and at most 5 emails about hosts you follow in any 24
   hours. The hours are in your own time zone (America/New York)." Both numbers come from the
   same place as the website's. Neither says anything about what Ben was sent.

### Smaller points, all taken

- Part 05 built the *address* for the email choice; the host's page in the app has only
  "Follow" and "Unfollow". The tick and the two hours are first shown by this part.
- *The website's ways in and out are kept.* Home has "See all" under the hosts Ben follows
  also when all of them fit ("See all 7" when they do not). An empty "Hosts you follow" has
  "Find a host", which opens Search. And where Maya's membership screen says "2 open
  invitations." it has the website's link "See them, or take one back", which opens
  Contacts.
- *Ben's own switch* ("no emails about hosts for my account") adds its sentence and leaves
  the ticks and hours for each host there to change. The switch for the whole site takes the
  whole email part away.
- *The last call, the next call and the end of an invitation are sent as exact moments,* so
  each phone writes them in its own time zone.
- *The note box stays in the list, and "Write to Ben" waits for part 17b.* No second screen
  for one contact, and no new way into messages here.

### What Astra found right as it was

- *The numbers and dates are about calls only.* "2 calls" counts calls that both joined and
  that are over; a tip or a contribution changes neither the number nor the date. Neither
  list reads earnings, a collection, a bank dispute or the payment news of part 16. So no
  money filter is needed and the phone adds nothing up.
- *Who may reach whom.* A mark is looked up in the asker's own list as it is now, so nobody
  else can read Maya's note or change Ben's follows. A paused person keeps their past
  contacts and notes.
- *Copying named fields is enough to keep projects out.* The check script uses project and
  diary texts that could not be there by chance and looks at what the server itself wrote
  (fields, links, counts, dates). It does **not** forbid words inside Maya's own note: her
  note is hers, and she may write "tip" or an address in it.

## As built (30 November 2026)

Built by the plan's builder, as the code-level plan says with Astra's changes. No new package
and no migration.

**For the founder, in plain words.** Maya is a host. Ben has had two calls with her, and he
follows her.

On her phone Maya opens Account and touches "People you have talked to". She sees Ben, with
"2 calls, the last on" and the day and time on her own phone's clock. Under his name she can
press "Invite Ben to your membership". The app then says "Invited. They have 24 hours to join,
and a place is kept for them until then. They got an email, and see the invitation on your
page.", and Ben's box now reads "Invited to your membership. The invitation runs out on …"
with the button "Take the invitation back". She can also press "Your note": a box opens
right there, she types "Likes mornings", presses "Save", and reads "Saved." Only Maya is ever
sent that note.

On his phone Ben opens "Hosts you follow" (from Account, or with "See all" on his Home). He
sees Maya. If she is available he reads "Available now" with the button "Call now", which
opens her page. If he has a call booked with her he reads "Your next call:" with its time and
"Go to the call". Under her name is "Unfollow". The list looks again by itself every minute.
In his "People you have talked to" Ben finds Maya too, with "Their page: book another call".
He has no note box and no "Invite" for her: she was his host, not his customer.

Two things the app never shows. Ben ticked "When they write in their diary" on the website:
the app has no such tick, never sends it, and a "Save" in the app leaves it as it was. And if
Ben also tipped Maya and gave to her project, his line still says "2 calls": these two lists
count calls and nothing else.

The tick "When they are available now" and its two hours are built, but they are not shown
today: emails to followers are switched off for everyone until a postal address is set. On
the day it is set they appear by themselves.

**What was built**

- `src/lib/people/people-words.ts` (new, with a test): the sentences of the website's two
  pages and of what their buttons answer, the 24 hour names, and the one small rule "which
  line about a membership does this person get". The website's Contacts page and its actions,
  its Following page and its actions, and the link "See them, or take one back" on Hosting
  read them from there, word for word. Also here: the app's own sentence about emails, and
  what a person is called when their name may not be shown. The diary tick and the website's
  sentence with "each kind" stay written in the website's page.
- `src/lib/app-door/mark.ts` (new): the mark-maker, moved out of part 15b's file. Part 15b's
  marks are exactly what they were.
- `src/lib/app-door/people.ts` (new): both answers, built field by field from the website's
  own functions; finding the person a mark stands for; finding the invitation a "Take back"
  button was shown for; and the one reading of an email choice, which part 05's address
  (`src/app/api/app/hosts/[handle]/[step]/route.ts`) now uses too.
- `src/lib/app-door/types.ts`: `AppContact`, `AppContacts`, `AppFollowedHost`,
  `AppFollowing`; and a line of a host's membership screen can carry the way to Contacts.
- The addresses: `GET /api/app/contacts`, `POST /api/app/contacts/[key]/note | invite |
  take-back`, `GET /api/app/following`, `POST /api/app/following/[key]/unfollow | choices`.
- `src/lib/app-door/host-membership.ts`: the line "2 open invitations." carries the words of
  the link to Contacts.
- The app: `mobile/src/app/contacts.tsx` and `mobile/src/app/following.tsx` (the two
  screens), `mobile/src/lib/people-rules.ts` (the check that an answer is whole, what "Save"
  sends, "See all"; with a test), both screens entered in `mobile/src/app/_layout.tsx`, two
  buttons on the Account screen, "See all" on Home (`mobile/src/home/sections.tsx`), and the
  link beside the count of open invitations on a host's membership screen
  (`mobile/src/app/host-membership/index.tsx`, `mobile/src/lib/host-membership-rules.ts`).
- `scripts/app-people-check.ts` (new) and `scripts/membership-check.ts` (changed): see
  "Checked" below.

**How each of Astra's six points was built**

1. *Who hosted the call:* the address for a host's steps finds the person by the mark and
   then asks `wasMyCustomer`, before the note function, `invite` or `takeBackInvitation` is
   called. If not: "not found", the same answer as for a mark that is nobody's.
2. *"Take back" and the invitation Maya saw:* the button carries a mark made of Maya, Ben,
   the membership row and that invitation's own number. Both are in it because a new
   invitation is sometimes written into the same row (when the old one ran out and was not
   tidied away yet). A press with an older mark, or with none, reads "This invitation was
   already accepted, or is no longer open." and takes nothing back.
3. *A next call that can no longer take place:* `followingFor` asks `mayActWith` once for the
   whole list. Without a yes, a host gets no next call and no "Available now"; then the list
   is put in the website's order (`inListOrder`) by what is shown.
4. *The diary tick:* `readChoices` reads the tick for "available now" and the hours, and
   nothing else. The check script looks at "Save" (the tick stays) and at "Unfollow" (every
   choice about that host ends, as on the website) separately.
5. *Names:* `named()` in the door module decides the name once with part 13b's `shownName`;
   the heading, "Invite …", "About …" and "Emails about …" are all made from it.
6. *`membership-check`:* the Contacts address is a third named list; the count of addresses
   includes it; a new check reads its source for "only a press", the gate for an account that
   is not paused, the apps' rule before anyone is looked up, and "was her customer" before
   each function underneath.

**The builder's choices (small, unconfirmed)**

- What someone is called whose name holds an email address: "A customer" and "A host" as a
  heading; "this customer" and "this host" inside a button or a title.
- An old or missing mark for "Take back" is answered with the website's sentence, not with
  "not found": Maya then reads what happened. "Not found" is for a person who is not on her
  list.
- The words that are the app's own: "Your note" and "Close your note" (to open and fold the
  note box), "Change the first hour" and "Change the second hour", and "We could not tell
  whether that was done. Look at what the screen shows now before you try again." when no
  answer to a press comes back.
- "Available now" and "Call now" are withheld together when the two may not act with each
  other. So a paused Ben sees nobody as available in the app (the website still shows it to
  him, and refuses on the host's page).
- No "are you sure?" before "Invite", "Take the invitation back" or "Unfollow": the website
  asks none either.
- If Connect cannot be reached while a list is open, the list stays on the screen with a line
  saying so (a half-typed note is not lost). If the sign-in has run out, the list is taken
  down at once.
- A choice of hours that was changed and not saved stays on the screen while the list reads
  again every minute; a "Save" whose answer never came back clears it, so the screen shows
  what the server has.

**Not built here, as planned:** "Write to Ben" (part 17b adds it), the link "Switch them on"
to the account page (part 18), and anything about the diary.

**Checked by the builder**

- The type check, website and app: passed.
- Lint of every file changed or added (website), and `expo lint` (app): passed.
- The website's unit tests: 1440 of 1440 passed, the 13 new ones among them.
- The app's unit tests: 265 of 265 passed, the 6 new ones among them.
- The new unit tests: every moved sentence to the letter; which membership line a person
  gets, in each state; that the website's files read the sentences from the words file; that
  the "no longer open" sentence is the one in the taking back itself; that the words file
  holds nothing of a project, a contribution, a diary or a tip, and the diary tick is still
  written in the website's own page; the reading of an email choice (a diary field alone is
  refused, beside a real choice it is left out); that a mark differs with its purpose, its
  people and its invitation, and is not made without the server's secret; the app's check of
  both answers, what "Save" sends, and "See all".

**The check script (written by the builder, to be run by the reviewer)**

`scripts/app-people-check.ts` needs the shared test website, so the builder did not run it.
Its cases: nobody signed in and a browser at each of the seven addresses; a step that does not
exist; a mark that is nobody's; both lists in both roles (the right names, "2 calls" with the
exact moment, a test call and a call only one joined not counted, only Ben has the way to
Maya's page, only Maya has the note box); a name with an email address in it; a note saved,
read back, changed, refused from an older copy, refused when too long, refused in the wrong
form; a paused Maya (reads, saves a note, cannot invite or take back); another host with
Maya's mark for Ben; Ben with his mark for Maya, where the note function alone would have let
him; a mark of one list tried at the other; inviting and taking back in the two other
positions of the apps' switch; inviting with her own membership off; an invitation made, run
out, made again, and the old button tried (in a new row, and in the same row); the open
invitation in the two other positions and for a paused Maya; Ben's list in the website's
order, a hidden host by name only, a closed account not listed, "available now" switched off
for the apps; Maya blocks Ben while their call still stands (no next call sent, the order by
what is shown); a pause on either side; each refusal of an email choice; the email choices
with emails off for everyone, or, where they are on, saved, "any time", his own account's
switch, a paused Ben; "Save" leaves the diary tick and "Unfollow" ends every choice; and at
the end: no part named for a project, a diary, a post, a contribution or a tip, none of their
words or texts, no account id, no email address, no membership or invitation id, and Maya's
note in nobody's answers but hers. The part that invites needs a Stripe test key on the test
website and is skipped without one.

**Checked by the reviewer (30 November 2026)**, before Astra's look at the code: all green.
`app-people-check` 91 checks, `follow-check` 90, `follow-emails-check` 99, `app-hosts-check`
74, `app-home-check` 90, `app-host-membership-check` 119, `membership-check` 555.

**On the phones (30 November 2026),** Android test phone as the test customer: "People you
have talked to" lists the test host with "1 call, the last on …" and "Their page: book
another call"; "Hosts you follow" empty with its sentence, then after "Follow" on her page:
the host, "Your next call", her email choices and "Unfollow", which answered with the
website's sentence.

## Astra's look at the code (30 November 2026)

Astra read the finished code and said **"ready with changes"**. It found the server sound:
every list, note and follow is tied to the person who is signed in, the membership switch
works in all three positions, nothing of a project, a diary, a contribution or a tip is in
the answers, and the website reads and behaves as before. Four things had to be put right,
and the check script had gaps.

**Taken, the four that had to be put right**

1. *A note could stay on the screen after the sign-in ran out.* Maya has her note about Ben
   open. Her sign-in runs out. She presses "Invite" and the server says "Please log in." The
   app then read the list again, and if the connection dropped at that moment, the old list
   and the note stayed. Now such a refusal (the sign-in ran out, the email address or "18 and
   terms" is to be done again, the app is too old) takes the list and every note off the
   screen at once, on both screens and also when it is the note's own "Save" that meets it;
   an answer still on its way no longer counts. A plain refusal ("that could not be used")
   still leaves what she typed.
2. *A lost answer could invite Ben twice.* Maya presses "Invite". Connect saves it and emails
   Ben, but the answer and the reading after it never reach her phone. The button was
   usable again, and a second press would have replaced Ben's first invitation, made his
   emailed link useless, and used up another of her three invitations to him in 30 days. Now,
   when it is not known what a press did, "Invite" and "Take the invitation back" stay off
   until the list has been read again (pulling the screen down does that).
3. *"Take back" could end a newer invitation than the one Maya saw.* The button's mark was
   compared before the server took its lock. If Maya's website replaced Ben's invitation in
   that instant, the phone's press ended the new one. Now the taking back itself is handed
   the invitation's own number and compares it with the row locked
   (`takeBackInvitation`, a new optional `inviteId`). The website's form does not pass it and
   is unchanged.
4. *A withheld call could still be told from the order.* Ben follows Maya and Olga, and both
   are shown as "Alex". Maya blocks Ben while their coming call still exists. The app sent
   no call, but Maya still stood first, because the website's reading had put her there for
   that call; when the call was tidied away she would have moved. Now hosts who are shown
   alike stand in the order of their marks, whatever order they came in. A unit test tries
   it both ways round.

**Taken, in the check script**

- *"A tip and a contribution put nobody on a list"* now proves it: the three lists (Maya's,
  Ben's, and Sam's, who gives to her project and never had a call with her) are read before
  and after the records are made, and must be the same, names, numbers and dates.
- *"What no answer holds"* now looks through every answer of the run at the end: for a
  membership's or an invitation's id (also without a Stripe key, since Mona's membership is
  always there), and for what a person at Connect typed when pausing an account. Maya's note
  now holds the word "tip" and an address, as the plan allows; it is checked on its own (to
  the letter, and in nobody's answers but hers), and the search for forbidden words looks
  only at what the server wrote itself.
- *Smaller:* a browser is tried without a sign-in too; Olga, a second follower of Maya, tries
  Ben's mark for her; "is not on the list" only counts in a list that was really read; the
  site's switch for emails is read from the setting and the answer must agree; all 24 hours
  are compared; both ticks and both hours are set before "Unfollow", so each is seen to end.
- One check more than Astra asked for, because it is one line: the taking back itself is
  handed an invitation's number that was since replaced in the same row, and refuses.

**Taken, smaller, in the app**

- "People you have talked to" reads again when the person comes back to the app with that
  screen open, as "Hosts you follow" does. (Ben blocks Maya while her phone is in her pocket:
  she no longer finds him there on her return.)
- When the last reading of "Hosts you follow" failed, the list stays with what was chosen and
  not saved, but "Available now" and "Call now" are no longer shown from it: they are only
  true for a minute.

**Left out, on purpose**

- *Moving the app's own small labels to the server* ("Your note", "Close your note", "Change
  the first hour", "See all", and the sentence for a press whose answer never came). They
  say nothing about a rule, and several must be shown exactly when the server cannot be
  reached. Not needed; it would be building for its own sake.

**Checked after these changes:** the type check, the lint of the changed files and the unit
tests pass, website (1450) and app (273). `app-people-check` and `membership-check` were
changed and not run again by the builder: they need the shared test website, and the reviewer
runs them. The numbers under "Checked by the reviewer" are from before these changes.
