# Phone apps, part 17: contacts, invitations, and the Following page

**Status:** a plan only. Written 20 November 2026 by the builder alone. Part of plan 45. Astra
checked it once ("ready with changes"); its points are worked in (the list is at the end).
Brought up to date on 27 November 2026, after the website changed (that list is at the end
too).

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
