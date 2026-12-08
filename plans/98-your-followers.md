# Plan 98: "Your followers": a host sees how many people follow her, and who they are

Until now a host saw nothing about her followers, not even a number (plan 30, decision 9). The
reason given then: a call that really took place makes the customer follow the host by itself,
so a follower who is missing or gone could point at the customer who reported or blocked her.

On 7 December 2026 the founder asked where on a host's home page "followers" should go, heard
that reason, and decided against it:

- "the customer can also unfollow a host, like instagram" (so a follower who is gone proves
  nothing);
- "that is ridiculous. we should not only let hosts see the number of her followers, but each
  follower's profile too (but not who her follower follows - so someone's profile, you can't
  see who this person follows)".

Asked whether to plan first or build at once, Fable chose the plan with Astra's check. This plan
takes back decision 9 of plan 30. Nothing else about following changes: who can follow, the
follow after a call, "Don't follow", unfollowing, the limit of 200, the emails.

## What changes, told with Anna

Anna is a host. Ben had two calls with her and follows her since. Cara never talked to Anna:
she pressed "Follow" on Anna's page. Dan follows Anna too, and his account is paused.

**1. The number, on her home page.** In the small line "Hosting" at the top of Anna's home page,
beside "Available hours", "Earnings" and "Hosting settings", there is a new link: "2 followers"
("1 follower" for one). It opens the page "Your followers". With no follower there is no link:
Connect does not show a "0" (as it never shows "$0.00 earned").

**2. The page "Your followers"** (`/host/followers`). A heading, the number, and the list, the
newest follower first, 50 to a page with "Older followers" under them. Each follower is a small
card, and that card is "the profile": Connect has no profile page for a customer (plan 97).

- **Cara** (never asked Anna for a call): her photo, or the first letter of her name; her name
  as she typed it; "Follows you since December 5".
- **Ben** (asked Anna for calls): the same, and under it what Anna may already see about him
  beside a request: "2 calls with you · last call December 2", "ID confirmed", "Your member",
  how other hosts rated him as a customer, and her own private note about him, folded.
- **Dan** (paused) is not on the list and not in the number, as long as his account is paused.

Nothing on the page says who a follower follows besides Anna, how many hosts they follow, or
whether they are a host themselves. Never their email.

**3. A follower's photo goes to the host they follow.** Until now a host was handed a customer's
photo only if that customer had really asked her for a call. Now also while that person follows
her. It ends the moment the follow ends (an unfollow, a block either way) or the follower's
account is paused or closed.

**4. The customer is told.** The page "Hosts you follow" gets one sentence: "A host you follow
can see your name and your photo, and that you follow them. Nobody sees whom else you follow."
The box about the follow on the page after a call says the first half too. The Privacy Policy
and the Host Agreement, which both promise the opposite today, get a new draft version each.

## The rules

1. **Who is a follower here.** A line in `follows` for this host that is not ended, of a person
   with whom she may still act when her own pause is set aside (`mayActWith`,
   `ownPauseAside`): the follower's account open and not paused, no block in either direction.
   (When Anna blocks Cara, Cara's line stays as it is: only the blocker's own follow is ended.
   So the block is asked each time, never read off the line.) The number and the list go by
   the same one condition, written once and asked of the database before a page of 50 is cut,
   so a page is not short while older followers wait and nothing changes. After a page's
   details are gathered the condition is asked once more, last, as the list of requests does:
   a follower who left, blocked her or was paused in between is dropped, and the page is then
   shorter by that card (it is not filled up from the next page). The number and the list are
   two reads, so for a moment they can differ by as many followers as came or left in between.
2. **Only her own.** The page and the number are made for the logged-in person from her own id;
   nothing a browser sends chooses whose followers are read. A person who is no host has no
   followers, and reads what a host with none reads.
3. **A follower's name** is the name of their account, as on a request. A name that holds an
   email address is not shown: the card says "A follower" (`shownName`, the rule the apps'
   lists of people have). The card does not say that a follower is a host too, and has no link
   to a host page (the rule of "People you have talked to": that is theirs to tell). **Taken
   back by the founder on 7 December 2026 for a follower whose host page is public: part 3.** One
   account has one photo, though: a follower who is a host is shown with the photo of her
   public page, so someone who knows that page can recognise her.
4. **What more she sees about a follower** hangs on one question first: did this follower
   really ask her for a call (`haveAskedHost`)? Only the followers for whom the answer is yes
   are handed on to the functions that decide each detail beside a request today:
   `talkedBefore`, `verifiedAmong`, the membership that is "active", `averagesFor` (as a
   customer) and `hostNotesAbout`. A follower who never asked her gets none of them, also one
   who was once HER host.
5. **The photo** goes through the one rule for a private photo (`handedTo` in
   `src/lib/profiles/photo.ts`), which the photo's own address asks afresh every time. That
   rule becomes: the owner really asked this viewer for a call, OR the owner follows this
   viewer; and, as today, the two may still act. One rule for the page and for the address.
   `haveAskedHost` itself is not touched: a host's notes go by it. So Cara's photo leaves Anna
   when Cara unfollows; Ben's stays after he unfollows, because he asked her for calls, as
   before this plan.
6. **Nothing is written** by reading the page: no mark of "seen", no new table, no migration.
7. **Paused host.** A paused host may still read her list (her own pause is set aside), as she
   may still read her requests.

## What is built, in three parts

### Part 1: the website

- `src/lib/follows/followers.ts` (new): `followerCountOf(hostId)` and
  `followersOf(hostId, page, now)` (pages are counted from 1), both on the condition of rule
  1, written once.
  The list comes with each card's details (rule 4) in a fixed number of questions to the
  database, however many followers.
- `src/lib/profiles/photo.ts`: `handedTo` also takes the people who follow this viewer (rule 5).
  The table in the comment above `photoFor` gets its new line.
- `src/lib/home/gather.ts`: the number for a host, read with the rest of the home page (the
  phone apps' home gets it by the same road, for part 2).
- `src/app/page.tsx`: the link in the line "Hosting".
- `src/app/host/followers/page.tsx` (new): the page.
- The words, in every place that says the opposite today:
  `src/lib/people/people-words.ts` ("Only you see this list." on "Hosts you follow");
  `src/lib/call-page/results-words.ts` ("Only you see who you follow." in the box after a
  call, which the apps read too); `src/lib/profiles/photo-words.ts` (the Account page's
  "Hosts you ask for a call see it ... nobody else does", website and apps); the founder's
  page of people (`src/app/admin/people/page.tsx`, "seen only by hosts they have asked").
- `src/legal/documents/privacy-policy/` and `host-agreement/`: a new draft version each.
  Privacy Policy: a host you follow sees your name, your photo if you have one, and since when
  you follow them, and sees how many people follow them; nobody else sees whom you follow.
  That replaces "A host is not told who follows them or how many people do."; the sentence on
  who sees a customer's photo and the short version get the same. Host Agreement 12.5: "who
  follows you" moves from the things she does not get to the things she can see. Each
  document can have one version a day, and days are already taken up to 8 December (Privacy
  Policy) and 10 December (Host Agreement): the new versions are named for, and take effect
  on, 9 and 11 December. Both documents are still drafts. On 11 December a host is asked once
  to accept the new Host Agreement (plan 91).
- `docs/for-the-lawyer.md`: the point (see below). `docs/module-record.md`: the section.
- Checks: `scripts/follow-check.ts` gets the cases of this plan against a real database (the
  number equals the list; a paused, closed or blocked follower is in neither; an unfollow takes
  him out; Cara's photo is handed to Anna and to no other host, and no longer after she
  unfollows; Ben's details are there and Cara has none; another host reads nothing of Anna's
  list). Unit tests for the words and for the rule of `handedTo`. A look in a real browser.

### Part 2: the phone apps

The same in the apps, in a pull request of its own right after part 1: the number on the app's
home screen for a host, and a screen "Your followers" with the same cards, from a new step of
the app's door that answers with finished words. An app already installed is sent a home with
one piece more, which it does not read. The founder's rule: everything on the website is in the
apps too.

As built (7 December 2026):

- **The home screen.** A host who has at least one follower reads "5 followers" under "Share
  your link" (and the lines about visits). A touch opens the list. Nothing at 0. The words come
  from the server in the home answer (`hosting.followers`).
- **The screen "Your followers"** (`mobile/src/app/hosting/followers.tsx`). The title, the
  number, the website's sentence, then a card for each follower, the newest first: photo, name,
  "Follows you since Dec 6, 2026". For a follower who asked her for a call, under it: "2 calls
  with you, the last on Dec 3, 2026" (or "Has asked you for a call"), the rating, "ID
  confirmed", "Your member", and a link "Your notes" that opens her own note in place. Under
  the cards: "Newer followers" and "Older followers" where there are such pages.
- **The server's address** `GET /api/app/hosting/followers` (and `?page=2`), listed in
  `addresses.ts`, answered by `src/lib/app-door/followers.ts` from the same two functions the
  website's page asks. Every sentence and every day is written by the server; the day is in the
  time zone saved on her account. A card holds no account id and no mark; a page is asked for
  by its number.
- **Nothing can be changed on the screen.** Her note is changed where it always was: "People
  you have talked to", a request, a call.

### Part 3: a follower who has a public host page (7 December 2026)

The founder, on reading point E ("a follower who is a host too is not shown as one, and there
is no link to their host page"): "I feel that if the follower's schedule is public, not
unlisted, then the host or anyone should be able to see this person's booking schedule." Asked
whether to build the link, the founder said "Yes, build it". This takes back point E and the
second half of rule 3.

Told with Anna. Ben follows Anna. Ben is a host himself: his page "Ben Talks" is approved and
he has not hidden it, so anyone can open it and see his open times. On Anna's list, Ben's card
now has one line more, under "Follows you since Dec 6, 2026": "Also a host: Ben Talks", and
"Ben Talks" leads to his page. There Anna sees what everyone sees, and can book him like
anyone. Dana follows Anna too and is a host whose page is hidden (or still waiting, declined
or suspended). Dana's card is as before: nothing says she is a host, and there is no link.

The rules:

1. **Only a public page.** The line is there exactly when the follower's host page is
   approved and not hidden. Their account is open and not paused already, or they would not be
   on the list (rule 1 above). It is the rule the page's own address goes by
   (`publicProfile` in `src/lib/profiles/profiles.ts`), so the link never leads to a page that
   is not there, except for the moment in which a page is hidden while her list is on the
   screen.
2. **For every such follower,** whether or not they ever asked her for a call. The page is
   open to everyone; nothing private about the follower is needed to show it.
3. **What is said:** "Also a host:" and the name of the host page, which is the link. The name
   on top of the card stays the name of the account, as on a request. Nothing else of the host
   page is on the card (no price, no rating as a host, no open times): those are on the page.
4. **Still never said:** whom else the follower follows, how many hosts they follow, their
   email, their account's id, and that they are a host when their page is not public.
5. **The sentences people read are changed to say so:** the sentence on "Hosts you follow"
   ("A host you follow can see your name and your photo, that you follow them, and your host
   page if you have one that is open to everyone."), and a new draft of each of the two
   documents this plan changed: the Privacy Policy of 10 December (the short version, the
   table in section 3 and section 4.1) and the Host Agreement of 13 December (section 12.5; the
   draft of 12 December is plan 99's, merged a little earlier, and this one is built on it),
   each with its note of what changed. The drafts of 9 and 11 December are left as they are: a
   version that has been merged is never edited (`docs/legal/README.md`).
6. **In the phone apps too**, in the same pull request, because the change is small: the
   answer of `GET /api/app/hosting/followers` gives each person `hostPage`, null or
   `{ handle, label }`, where the label is the whole line ("Also a host: Ben Talks"). The app
   shows it as a link that opens the host's page in the app (`/h/[handle]`), the screen every
   other list of hosts opens. The app's reader takes an answer without the piece too.

How it is made: `followersOf` already ends with a last look at who is still a follower. That
question now also reads each one's own host page where it is approved and not hidden, and puts
`hostPage: { handle, name } | null` on the card. No question more than before.

Which points are whose. The founder's: a follower with a public host page is shown as a host,
with a way to that page; a page that is not public is not. Fable's, not confirmed:

- L. The words "Also a host:" and that the name of the host page is the link.
- M. The name on top of the card stays the account's name.
- N. The line is there for a follower who never asked her for a call as well.
- O. One pull request for the website and the apps.

What Astra's check of the plan changed (7 December 2026). "Ready with changes", five points,
all taken:

- **New versions of the two documents, not a correction in place.** The plan first said the
  drafts of 9 and 11 December would be corrected where they stand. They are merged, can be read
  ahead of their day, and the notice about a coming version keeps its own summary: a merged
  version is never edited.
- **The host page is read in the last look,** with the list's own condition, and not by a
  question of its own.
- **Section 53 of the lawyer file** said "no link" and quoted the old sentence of "Hosts you
  follow": both passages are rewritten.
- **The app's reader looks at `hostPage` before it leaves a follower who never asked her,** and
  takes an answer without the piece.
- **Four checks in the two scripts said the opposite** (exactly four parts on a card; a host's
  name and handle never on it) and are changed with the feature.

As built (7 December 2026):

- **The website:** the line under "Follows you since ..." on `/host/followers`, with the name
  of the host page as the link to `/h/<handle>`.
- **The apps:** the same line as a link on the screen "Your followers"; a touch opens the
  host's page in the app.
- **Checked:** `follow-check` (a public page is named with its handle and nothing else; not
  while hidden, pending, declined or suspended; back when the page is open again),
  `app-people-check` (109: Olga, who never asked, and Ben, who did, each with the line; nobody
  else; nothing once Olga hides her page), `app-sweep-check`, `agreements-check`, the unit
  tests of the website (2,052) and the app (383), types and lint. Looked at by eye in the
  browser and on the iPhone simulator with three followers: Ben with a public page (the line,
  and the link opens his page), Dana with a hidden page and Cara with none (no line).
- **Not checked:** the Android test phone.

## Which points are whose

**The founder's:** a host sees her number of followers; she sees each follower's profile; nobody
sees who a follower follows.

**Fable's, not confirmed:**

- A. The number is a link in the line "Hosting" at the top of the home page, not a box after
  the calendar (the founder's first idea). Reason: under the calendar is what she has to do
  today.
- B. No "0 followers".
- C. The card is the profile, all on one page; no page of its own for one follower.
- D. What a card holds, and that a follower who never asked her shows only photo, name and
  "Follows you since".
- E. A follower who is a host too is not shown as one. (Taken back by the founder on 7 December
  2026 for a public host page: part 3.)
- F. A paused or closed follower is left out of list and number.
- G. 50 to a page, newest first, by page number (`?page=2`).
- H. The sentence the customer reads, and where.
- I. A name that holds an email address shows as "A follower".
- J. (Part 2.) In the apps her note about a follower is closed until she touches "Your notes",
  as it is folded on the website: she may be showing her screen to someone.
- K. (Part 2.) "Your member" is not said in the apps while memberships are switched off for the
  apps, as with the lines about visits to her page.

## What Astra's check of the plan changed (7 December 2026)

Astra (gpt-6.2-astra, effort high) read the plan before anything was built: "ready with
changes", eight points. Taken:

- **The days of the two new legal versions** (9 and 11 December): the earlier days are taken.
- **Four more sentences that would have become untrue:** the Account page's words about who
  sees a photo, the box after a call, the Privacy Policy's sentence on a customer's photo, and
  the founder's page of people.
- **The block is asked each time:** a host's block of a follower does not end his line. And the
  two cases of an unfollow are written down (rule 5).
- **A public host's photo can give her away** although the card does not say she is a host:
  rule 3 now says so, instead of promising more than the card can keep.
- **The condition is asked before the page is cut, and once more last** (rule 1). Pages go by
  number: a mark made from the day of the follow would need a second key, because the helper
  writes one moment for all the follows of one round.
- **A name with an email address in it** is not shown (rule 3).
- **Only followers who asked her** are handed on to the detail functions (rule 4):
  `talkedBefore` counts calls in either role, so a follower who once hosted Anna would
  otherwise have got a line of calls.
- **"Every customer follows after a call"** was too wide: only a call that really took place
  (two minutes together, nothing gone wrong) makes a follow.

Not taken, and why:

- **Holding the page back until both new versions are in effect.** The documents are drafts
  and nothing is in force: every earlier plan that changed them (72, 85, 86) went live on the
  day it was merged, with its draft named for the next free day. A gate for four days would be
  a mechanism for a site that is not launched.
- **A way from the home page for a host who has no line "Hosting"** (her page was declined or
  suspended and nothing is booked). Such a host has no link to her earnings on the home page
  either. The page itself still opens for her at its address.

For part 2, as facts: the app's home answer is put together piece by piece
(`src/lib/app-door/home.ts`), so the number is added there by name; the new step is listed in
`addresses.ts`; no account id in a row or in a page mark.

## For the lawyer

Following now shows a person to the host they follow: name, photo, the day it began. Two
questions. Is the sentence on "Hosts you follow" and in the Privacy Policy enough notice,
given that a call makes a customer follow the host by itself (he can say "Don't follow" or
unfollow)? And for people in the UK and Europe: is "legitimate interest" the right ground for
showing a follower to the host, or does following need to say so at the button?

## What Astra's check of the code changed (7 December 2026)

Astra read the built website part: "ready with changes", seven points, and no way found for
anyone but the host to read her followers or their number. Fable took five:

- **Only the day of a follow is sent to the browser,** as the Privacy Policy says: the page
  writes the day itself, in the host's own time zone. Before, the exact moment went along
  inside the page.
- **A founder's test call shows no photo** on the request's page, also when its customer
  follows the host: the website now does there what the apps already did.
- **The words after a call** name what is seen ("Hosts you follow can see your name and photo
  among their followers") and speak of hosts in general, so the sentence is also true for a
  customer the host has blocked.
- **A page number that is far too large** is read as the first page instead of failing.
- **More checks:** a paused follower's photo is not handed out; a follower who unfollowed is
  gone from the list, not only from the number; a follower who blocks her is gone; and, on the
  running website, the page shows only the signed-in person's own followers whatever the
  address names, and needs a login.

Not taken, and why:

- **The photo's address tells a browser whether its owner has a public host page** (such a
  photo may be kept by the browser for five minutes, a private one not). A host could read
  from that that a follower is a host. It is what rule 3 already says in other words: a host's
  photo is public, and so is her page, which anyone finds by her name in the search. A second
  kind of photo address only for follower cards would be a mechanism for hiding what is public.
- **Three things in the same instant** (she has blocked a follower; the follower unfollows and
  she lifts the block between two questions of one request for the photo): the photo is handed
  out once more. The comment on `photoFor` already accepts a yes that is a moment old, and
  until her block she was handed that photo anyway.

## What CodeRabbit's review of part 1 changed (7 December 2026)

Eight small points, all taken:

- **A note that was open could stay open over another follower.** Anna opens her note on the
  first card and goes to "Older followers": the first card there is someone else, and its note
  came up open. The card is now drawn afresh whenever someone else stands at its place.
- **The Privacy Policy** said one unfollows on the Account page; it is on "Hosts you follow".
  And its line about follows now says both ways a follow begins ("Follow" on the host's page;
  by itself after a call unless one chooses "Don't follow").
- **The lawyer's file:** a block or a pause takes a follower off the list without ending the
  follow; and the question about the Host Agreement's 15.2 now names its exception.
- **This plan:** rule 1 says what happens when followers come or leave during a read, and the
  file list names `followersOf(hostId, page, now)` as it is.
- **An older check, `scripts/agreements-check.ts`,** counted the notices about coming versions
  and so failed on any day a real draft was still to come (as now, with the drafts of 9 and 11
  December). It sets the real coming versions aside for that section and puts them back.

## What Astra's check of part 2 changed (7 December 2026)

Astra read the code of part 2: "ready with changes", six points, and no way to read another
host's followers or to learn anything of a follower beyond the card. All six were taken:

- **A page change that failed left its link dead.** Anna touches "Older followers" with no
  connection; the first page stays, but the screen already believed it was on the second, so a
  second touch asked for nothing. Now the page on the screen changes only when the other one
  has really come.
- **The new page began at the bottom.** The links are under up to 50 cards. The screen now goes
  to its top when another page has come, or could not be fetched (the reason is said there).
- **The app's reader took an empty later page that said "Nobody follows you yet", or had no way
  back.** It now takes "nobody" only on an empty first page, and asks that each link leads to
  exactly the page beside this one.
- **A card with no rating and no words for it** lost the line in silence. The reader now
  refuses it.
- **The sweep never saw the payer's own card.** Ben, who pays the tip and the contribution in
  that check, now follows Maya too, and his card must be the same before and after.
- **"All time" was compared by subtraction,** which would take a number sent as text. It must
  now be a whole number that grew by exactly the two amounts.

## What is not built, and why (kept up to date)

Part 1, the website, and part 2, the phone apps, are both built.

Not built in part 2:

- **A phone that is already installed does not get the screen** until its next version: it is
  sent the number with its home answer and does not read it. Nothing can be done about that
  from the server.
- **The look on the Android test phone.** The screen was looked at on the iPhone simulator
  only; it is made of pieces the Android app already draws elsewhere (the card beside a
  request, the note under "A time for one person").

Not built in part 1, against the plan as first written:

- **The page has no "not a host" answer.** Someone who is no host has no followers and reads
  "Nobody follows you yet.", like a host nobody follows. One page, one rule.
- **"Your member" is not in the check script.** A membership needs Stripe to be made; the line
  is read by the same query as on the home page (`customerDetailsFor`).

Left out on purpose:

- **The number of followers on a host's public page.** The founder asked for the host to see
  it. Showing it to everyone is a different decision (small numbers look poor on a new page).
- **A link from a follower to a host page of theirs that is not public** (hidden, waiting,
  declined, suspended). The founder asked for the public page only; that someone is a host whose
  page is out of sight stays theirs to tell. (The link to a public page is part 3.)
- **Writing to a follower.** Messages have their own rule (plan 49): a host writes to someone
  who was her customer, from "People you have talked to".
- **An email or a note "Ben started following you".** Not asked for.
- **Search or sorting in the list.** 50 newest first is enough until hosts have many followers.
- **"14 followers will be told you are available" beside the slide.** The emails to followers
  are still switched off (plan 31); the line would promise what does not happen yet.
