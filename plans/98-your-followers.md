# Plan 98: "Your followers": a host sees how many people follow her, and who they are

Until now a host saw nothing about her followers, not even a number (plan 30, decision 9). The
reason given then: every customer follows a host by itself after a call, so a follower who is
missing or gone could point at the customer who reported or blocked her.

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
   The number and the list go by the same one condition, so they can never differ.
2. **Only her own.** The page and the number are made for the logged-in person from her own id;
   nothing a browser sends chooses whose followers are read. A person without a host profile
   gets the page's "not a host" answer and no number.
3. **A follower's name** is the name of their account, as on a request. That a follower is a
   host too is theirs to tell (the rule of "People you have talked to"): no link to a host
   page, no host name.
4. **What more she sees about a follower** is decided by the functions that decide it beside a
   request today, each with its own rule, asked for the followers of the page in view:
   `haveAskedHost` (did they ask her at all), `talkedBefore`, `verifiedAmong`, the membership
   that is "active", `averagesFor` and `hostNotesAbout`. A follower who never asked her gets
   none of them.
5. **The photo** goes through the one rule for a private photo (`handedTo` in
   `src/lib/profiles/photo.ts`), which the photo's own address asks afresh every time. That
   rule becomes: the owner really asked this viewer for a call, OR the owner follows this
   viewer; and, as today, the two may still act. One rule for the page and for the address.
6. **Nothing is written** by reading the page: no mark of "seen", no new table, no migration.
7. **Paused host.** A paused host may still read her list (her own pause is set aside), as she
   may still read her requests.

## What is built, in two parts

### Part 1: the website

- `src/lib/follows/followers.ts` (new): `followerCountOf(hostId)` and
  `followersOf(hostId, { before, limit }, now)`, both on the condition of rule 1, written once.
  The list comes with each card's details (rule 4) in a fixed number of questions to the
  database, however many followers.
- `src/lib/profiles/photo.ts`: `handedTo` also takes the people who follow this viewer (rule 5).
  The table in the comment above `photoFor` gets its new line.
- `src/lib/home/gather.ts`: the number for a host, read with the rest of the home page (the
  phone apps' home gets it by the same road, for part 2).
- `src/app/page.tsx`: the link in the line "Hosting".
- `src/app/host/followers/page.tsx` (new): the page.
- `src/lib/people/people-words.ts`: the new words, and the sentence for "Hosts you follow" and
  for the box after a call.
- `src/legal/documents/privacy-policy/` and `host-agreement/`: a new draft version each.
  Privacy Policy: "A host you follow sees your name, your photo if you have one, since when you
  follow them, and how many people follow them. Nobody else sees whom you follow." replaces "A
  host is not told who follows them or how many people do."; the short version gets the same.
  Host Agreement 12.5: "who follows you" moves from the things she does not get to the things
  she can see. Both documents are still drafts, so each takes effect on the day it is added,
  and a host is asked to accept the new Host Agreement once (plan 91).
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
- E. A follower who is a host too is not shown as one.
- F. A paused or closed follower is left out of list and number.
- G. 50 to a page, newest first.
- H. The sentence the customer reads, and where.

## For the lawyer

Following now shows a person to the host they follow: name, photo, the day it began. Two
questions. Is the sentence on "Hosts you follow" and in the Privacy Policy enough notice,
given that a call makes a customer follow the host by itself (he can say "Don't follow" or
unfollow)? And for people in the UK and Europe: is "legitimate interest" the right ground for
showing a follower to the host, or does following need to say so at the button?

## What is not built, and why (kept up to date)

Nothing is built yet.

Left out on purpose:

- **The number of followers on a host's public page.** The founder asked for the host to see
  it. Showing it to everyone is a different decision (small numbers look poor on a new page).
- **A link from a follower to their own host page.** Rule 3.
- **Writing to a follower.** Messages have their own rule (plan 49): a host writes to someone
  who was her customer, from "People you have talked to".
- **An email or a note "Ben started following you".** Not asked for.
- **Search or sorting in the list.** 50 newest first is enough until hosts have many followers.
- **"14 followers will be told you are available" beside the slide.** The emails to followers
  are still switched off (plan 31); the line would promise what does not happen yet.
