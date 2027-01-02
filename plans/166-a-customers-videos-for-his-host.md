# Plan 166: a customer's newest videos, shown to the host he books

**Status:** written on 23 December 2026 by Fable, from the code on `main` after pull request 587. The founder,
the same day: **"use build flow to build it part by part carefully"**. Part 1 (the website) and part 2 (the
phone apps) are built; part 3 waits for Meta and TikTok. It follows plan 164 ("We talked 7 times"), which
left this out.

## What the founder asked for

The founder's first idea for plan 164 (22 December 2026) already had it: "if this customer linked his instagram
or TikTok or YouTube, you will also see his posts." Plan 164 left it out. On 23 December 2026 he came back to it:

> "also I think for when hosts see customer's profile, and also "I and {customer name}", we should have the
> customer's posts because more information could help hosts understand customer better to talk to customer
> better (if the customer linked his youtube instagram or tiktok). what do you think?"

Fable answered that it is a good idea, named what stands in the way, and proposed a first step: "Sam's newest
three YouTube videos on his page for Maya, only for customers who tick a new box". The founder: **"Write the
plan"**.

## For the founder: what changes

Maya is a host. Sam is her customer. Sam has linked his YouTube channel "samcooks" on his Account page.

- **Sam decides.** Beside his linked YouTube account, Sam gets one slide: **"Show my newest videos to hosts I
  book"**. It is off until he switches it on. He can switch it off again at any time.
- **What Maya then sees.** On the page about Sam, under "Last time Dec 2", a small row: **"Sam's newest
  videos"**, three at most. Each is the video's picture, its title and its day ("Sunday pasta for 40 · Dec 14").
  A press opens the video on YouTube in a new tab.
- **Beside a booked call too.** The same row stands where Maya looks at one call on her own press: the box of a
  call on her calendar, and the call's own page where she waits to enter the room. Also before their first call,
  which is when she knows least about him.
- **Where it is not.** Not in a list, not on the home page's card of her next call, not on a request that is
  still waiting, not on a call that rings. Nobody but a host Sam booked sees it, and never anything Sam has not
  made public on YouTube himself.
- **Nothing is kept.** Connect asks YouTube for the channel's public list when Maya opens the page, and remembers
  the answer for a short while only. It stores no video, no picture and no list of Sam's videos.
- **The phone apps** show the same row in the same places, and Sam has the same slide there.
- **Instagram and TikTok** come later, and not in this plan's first parts: see "What is not built".
- **Nothing shows at all until a customer can link YouTube**: "Connect your YouTube" is switched on (plan 104:
  the founder's steps at Google) and Connect's own YouTube key is set (plan 129: a customer's button is out of
  sight without it, because his photo is read with that key). The videos themselves need no key.

## The rules

### Sam's yes

1. **One slide for each linked account that can show videos** (today: YouTube only): "Show my newest videos to
   hosts I book". It stands beside that account on his Account page, in "Your photo", where "Unlink" stands.
   Off for every account that is linked today, and off for an account he links later, until he switches it on.
2. **It is his alone.** No host, and nobody at Connect, can switch it on for him. Once it is off, no page that
   opens afterwards shows the row to any host. (A page a host already has open keeps what it shows until she
   leaves or reloads it.) Unlinking the account takes the slide and the row away with it.
2a. **His yes belongs to the channel he gave it for.** It is saved with that channel's own number. When he links
   another channel in its place, the slide is off again; a yes sent from an old page for the channel before is
   refused. (Today a replaced account is written over the same line, `writeConfirmed` in
   `src/lib/profiles/profiles.ts`: the yes must be cleared there.)
3. **No words beyond the slide's own name.** No paragraph that explains it (the founder's standing rule). The
   Privacy Policy says what it does (rule 14).
4. **Someone who is also a host** has the same slide for the same reason, and must always be able to reach it.
   A host's linked accounts are not listed in "Your photo" today (`src/components/photo-part.tsx`; the apps
   likewise): they stand on Hosting. So for a host the slide stands beside the account there. It is apart from
   his host slide "Show my new videos on Connect", which is about his own public page. Someone who switched it
   on as a customer and became a host later finds it there, still on.

### Who is shown the row

5. **Only a host Sam booked**, decided by a check of its own, in one place:
   - she is the host and he the customer of a call that is accepted, not cancelled, not stopped, not a test call
     the founder set up, and has not ended yet; or
   - she hosted a call with him that took place (the rule of his page: `wasMyCustomer` in
     `src/lib/people/contacts.ts`, plan 164, rule 16).
   A request that is still waiting, a cancelled booking, a call where SHE was HIS customer, and following her are
   none of these.
6. **And only while she is handed his photo and his account's name today** (`handedTo` in
   `src/lib/profiles/photo.ts`): his account is open and not paused, and neither has blocked the other. That
   rule alone is wider than rule 5 (it also takes a follower and a request that was only sent), so both must
   hold: rule 5 says which hosts, rule 6 says when not even they.
7. **Never anyone else**: not another customer, not a host he only follows, not the search, no public page, not
   the founder's pages. Sam himself is not shown the row anywhere.

### What is shown

8. **The channel's newest public videos, three at most**, the newest first: the picture, the title cut short,
   and the day. They come from YouTube's public list for the channel, asked by the channel's own lasting number
   (the one his sign-in at Google gave, `social_accounts.provider_account_id`), never by a name. It is the same
   question, with no key and no cost, that reads a host's videos today (`src/lib/posts/youtube.ts`, plan 105).
9. **Left out, as for a host's posts**: a video whose title has a word the message filter refuses (plan 60),
   and a video Connect itself took down before (the list `post_refusals`, which a host's posts and her intro
   video already obey).
10. **A press opens YouTube**, in a new tab on the website and in the phone's browser from the apps. No player
    inside Connect.
11. **When there is nothing to show**, there is no row and no words: the slide is off, the channel has no public
    video, or YouTube did not answer in time.

### How it is read

12. **Asked when she looks, kept for a short while.** The list is asked when a page that shows the row opens,
    and the answer is remembered in the server's memory for up to three hours. Nothing about his videos is
    written to the database. A video he deletes or makes private leaves once YouTube's own list no longer has it
    and the remembered answer has run out: about three hours, and longer when YouTube's list is slow to change.
13. **The page never waits for YouTube.** The row is fetched after the page is on the screen, with a short time
    limit. A slow or failed answer leaves the row out and changes nothing else.
13a. **The pictures come through Connect's server**, so Maya's browser or phone asks YouTube nothing by itself.
    They are fetched as a host's post pictures are (`src/lib/posts/picture.ts`: YouTube's own fixed picture
    address made from the video's number, no redirect followed, a JPEG only, held in memory for an hour at most
    and never stored). But the address is a new one, not the public one of a post: every request is from a
    signed-in host, the yes and rules 5 and 6 are asked again each time, the picture is asked for by its place
    in the row (first, second, third) and is the one of the video standing there at that moment, and the answer
    is marked as not to be kept by anything in between. No video's number stands in an address, so no log holds
    a video beside who asked for it.
13b. **The row is asked for by the call or by the person.** Beside a booked call it is asked for with that
    call's number (before a first call there is no page about him yet, and in the apps no mark for him); on his
    page, with what names him there. The server works out who he is. No address takes a channel's number, a
    video's address or any other address from the asker.

### The agreements

14. **The Privacy Policy** gets one sentence in its next version: a customer can choose to show the newest public
    videos of a linked account to the hosts he books; nothing of them is stored; he can stop it at any time. The
    Terms are left as they are unless the lawyer says otherwise: he agrees by switching the slide on.

## The parts

One pull request each, with the build flow (build, Astra reads the code, pull request, CodeRabbit, merge when
green). Started on the founder's word of 23 December 2026.

1. **The slide and the row, website. Built on 23 December 2026** (see "Part 1 as built"). Rules 1 to 14 for
   YouTube. One new column on `social_accounts` (his yes, with the moment he gave it). The slide on the Account page. A small reader that asks the channel's list and
   remembers it; an address that hands the row to a host who may see it, and one for a picture. The row on the
   page about one person (`src/app/contacts/[id]/page.tsx`), in the calendar's box of a call and on the call's
   own page, drawn by one component. A check script: who is shown the row and who is not (off, a block, a paused
   or closed account, a waiting request, a cancelled call, a call where she was his customer, a host he only
   follows, another host, the customer himself, a channel linked in place of the one he said yes for, a video
   taken down), against a pretend YouTube; and that a picture's address answers nobody else.
2. **The phone apps. Built on 23 December 2026** (see "Part 2 as built"). The slide on the photo screen (a
   host's on her accounts screen); the row on the person's screen, in the calendar's box and on the call's
   screen. New addresses under `/api/app` go into `src/lib/app-door/addresses.ts`, the read with a reader in
   the app and an example in `scripts/app-sweep-check.ts`; the slide's change gets a check script of its own.
   An installed app from before it is sent nothing new that it must read.
3. **Instagram and TikTok.** Only after plan 103, parts 5 and 6, are built (they wait for Meta's and TikTok's
   approval), and only if those approvals cover reading a customer's posts. Then the same slide and the same row.

Each part is looked at in real pictures before its pull request.

### Part 1 as built

- **His yes is two columns, not one** (`host_videos_for`, `host_videos_at` on `social_accounts`, migration
  0150): the channel's number the yes was given for, and when. The yes counts only while that number is the
  very number of the channel linked now. So rule 2a holds twice: the yes is cleared where a channel is replaced
  (`writeConfirmed`), and a yes that was somehow left behind for another number counts for nothing.
- **The rules are in one folder**, `src/lib/customer-videos/`: `shown.ts` decides who is shown the row
  (`channelShownTo`: his yes, then rule 5, then rule 6) and makes it (`rowFor`); `list.ts` asks YouTube and
  remembers the list in memory for three hours; `rules.ts` holds the numbers and picks the three.
- **Two addresses**: `/api/customer-videos?call=…` or `?person=…` hands the row (the video's number, title and
  day, nothing else), and `/api/customer-videos/picture?…&n=0` (to 2) one picture, by its place in the row. Both ask the whole rule again on
  every request and say "keep nowhere". Anyone who may not see the row gets an empty one, with no reason.
- **The row** is one component (`src/components/customer-videos.tsx`). It asks after the page is on the screen,
  so no page waits for YouTube; YouTube is given 4 seconds.
- **A look that got no list is not repeated for 10 minutes** (a channel that is gone, or YouTube saying "you ask
  too often"): otherwise every page that opens would ask again. Mine.
- **The slide says nothing after a press**: the page comes back with the slide as it now stands. A paused
  account can press it too, so that it can always be switched off.
- **The Privacy Policy** has a new draft version, 23 December 2026: one sentence in section 2.1 and one point in
  section 4.1.
- **The check**: `scripts/customer-videos-check.ts`, against a pretend YouTube. The real look used a test
  customer with a real public channel.

### Part 2 as built

- **The slide** stands where the app lists a person's linked accounts: on the photo screen (Account, "Your
  photo") for someone with no host profile, on "Your social media accounts" for a host. The label and nothing
  else, as on the website. A press goes to one address for both
  (`POST /api/app/account/accounts/[id]/host-videos`, with the channel the screen showed), on the website's own
  function.
- **The row** is asked for at `GET /api/app/customer-videos`, by a call's number or by the app's mark for a
  person (never by an account's number). It is the website's row, decided by the same function.
- **The pictures come inside the row's answer**, small (320 by 180), not from an address of their own. That is
  different from what this plan first said, and simpler: the app asks once with its own sign-in, no address
  holds a video's number or its place, and a picture can never stand beside another video's title. The app
  keeps the row only on the screen: nothing is written to the phone.
- **The row's heading** ("Sam's newest videos") comes with the answer, so the call's screen needs no name of its
  own. An empty row has an empty heading.
- **The app asks again each time the screen comes to the front.** An answer that is not a whole row takes the
  row away; no answer at all (no connection) leaves the screen as it is.
- **The checks**: `scripts/app-customer-videos-check.ts` (the slide on both screens, every kind of press, the
  row with YouTube and the pictures pretended, the address); the new read has its example in
  `scripts/app-sweep-check.ts`. Looked at on the Android test phone and the iPhone simulator with a test
  customer's real public channel.

### The founder, 23 December 2026: "notes first, the post stuff later"

On the page about one person the row now stands **under her notes**, on the website and in the apps. (In the
calendar's box and on the call's screen her note already stood above the row.)

### What Astra's read of part 2's code changed

Astra (GPT-6.3 Astra, read-only, 23 December 2026): no way found for anyone to get a row, a name or the state of
a slide that is not theirs; an older app and an older server both keep working. Five smaller points, four taken:

- **The row asks again when the whole app comes back to the front**, not only when the screen does: Maya opens a
  video at YouTube, Sam switches the slide off meanwhile, and on her return the row is gone.
- **No row on the screen of a call that is cancelled, over or blocked**, as on the website, and it is asked for
  again when the call's state changes.
- **On the screen about a person the heading uses the name that screen has for him** (someone who was also her
  host is known there by his host name).
- **The check script**: the paused account's press is now proved by switching off something that was on.

Not taken: the check script does not get a row with videos through the address itself, only through the
function the address calls. The running website would have to ask the real YouTube for that; it was seen for
real on both phones instead.

CodeRabbit had reached its hourly limit when part 2's pull request was opened, so Fable read the whole change
once more in its place: nothing further to change.

## Which points are whose

The founder's: that a host sees the customer's posts on the customer's page and beside "We talked", when the
customer has linked YouTube, Instagram or TikTok; the reason ("help hosts understand customer better"); "Write
the plan", said to the proposal "newest three YouTube videos ... only for customers who tick a new box".

Mine, to change if he wants:

- **M1. Off until Sam switches it on**, also for an account he links later. He linked it for his photo and agreed
  that hosts see the account's name (plan 132), not his videos. The other way would be: on from the moment he
  links, with a slide to stop it, as for a host's own posts (plan 103, F8).
- **M2. The slide's words** "Show my newest videos to hosts I book", and the row's title "Sam's newest videos".
- **M3. Three videos**, with the picture, the title and the day; a press opens YouTube; no player in Connect.
- **M4. Beside a booked call before the first call too**, and not on a waiting request or a ringing call (plan
  164, M7: requests stay as they are; plan 151: a ringing call shows no sentences).
- **M5. Only where she looks at one call or one person on her own press**: his page, the calendar's box, the
  call's own page. Not in rows or on the next call's card.
- **M6. Nothing is stored**; the list is remembered for up to three hours.
- **M7. A host he only follows is not shown the row**, though she is shown his photo and account name today.
- **M8. No switch of the founder's for it.** It needs "Connect your YouTube" to be on, and Sam's own yes.

## What is not built, and why (kept up to date)

- **The slide in the apps for a paused account.** The apps list no linked accounts for a paused account (as
  before this plan), so the slide is not on its screens; it can be switched off on the website. A paused
  customer's videos are shown to nobody anyway (rule 6). The address itself takes a paused account's press.
- **A press on a video inside the apps' own browser.** It opens YouTube (the YouTube app, or the phone's
  browser), as a host's linked account on a page does.
- **A founder's switch for it** (M8). The slide is there for whoever has a linked YouTube channel. Until
  "Connect your YouTube" is on, no customer has one.
- **Words after a press on the slide**, and any sentence beside it (rule 3).
- **Instagram and TikTok.** Connect can read no one's posts there yet: that waits for Meta's and TikTok's
  approval (plan 103, parts 5 and 6). A customer's sign-in today asks those companies only for his name and
  picture, so he would also have to sign in once more to allow his posts to be read.
- **Sam's posts on a waiting request.** That is the moment Maya decides whether to accept, and the founder's
  reason is talking to a customer better, not choosing customers. It would also change the slide's words
  ("hosts I ask"). One line to change if he wants it.
- **A player inside Connect, likes or comments.** A press opens YouTube.
- **A list of the hosts who can see Sam's videos**, shown to Sam. He has one slide for all of them.
- **A note to Sam when a host has looked.** Nothing is counted or kept about who looked.
- **Using his host slide for this.** A customer who is also a host with "Show my new videos on Connect" on
  already shows his videos on his own public page. (Maya's page about him links there only when he was also
  HER host; otherwise that he hosts is his to tell.) The two slides stay apart.
- **Noticing that a channel has changed hands.** His sign-in at Google proved once that the channel is his, and
  the public list is read by the channel's number, as for a host's posts today. If he gives the channel away
  and leaves it linked with the slide on, the new owner's public videos would stand under his name until he
  unlinks it, or until the new owner links it at Connect (a channel can be confirmed for one person only).
  Nothing private can show this way. Asking Google again and again would need a lasting permission from him.

## What Astra's check of this plan changed

Astra (GPT-6.3 Astra, read-only, 23 December 2026) read the plan against the code: ten points. Nine are taken.
His yes is tied to the channel (2a). A host can always reach the slide (4). "A host he booked" is spelled out,
apart from the wider rule of his photo (5, 6). Videos Connect took down stay out (9). What leaves when is said
without promising too much (2, 12). The picture gets an address of its own that asks every time (13a). The row
is asked for by the call or the person (13b). The apps' part names what the sweep needs. Two facts were wrong
and are corrected: a customer's YouTube button also needs Connect's key, and "Their page" is only there when he
was her host. Not taken as a rule: noticing a channel that changed hands (see "What is not built").

## What Astra's read of part 1's code changed

Astra (GPT-6.3 Astra, read-only, 23 December 2026) read the commit: no way found for anyone but a host he booked
to be handed a video, and seven smaller points. Six are taken:

- **A picture is asked for by its place in the row, not by the video's number** (rule 13a), and the two
  addresses are left out of the framework's request log: a log would otherwise hold a video beside the host and
  the customer.
- **Whether she is a host he booked is asked before his yes**, so someone with no tie to him cannot tell from
  how long an empty answer takes whether his slide is on.
- **One question to YouTube per channel at a time**: two hosts who look at once share it, so an older answer
  never writes over a newer one.
- **An address with something that is no call's or person's number** is answered with an empty row, not an error.
- **The check script**: a host who is shown his row cannot get it with another host's call; the host of a test
  call is also followed by him, so only the rule of the booked call keeps her out; the strange addresses.
- **A page the browser brings back whole on "Back"** asks for the row again.

Not taken: a request that is already on its way when he switches the slide off can still be answered (a window
of seconds; rule 2 already says an open page keeps what it shows).

## What CodeRabbit's review of part 1 changed

CodeRabbit read the pull request (23 December 2026): six points, all small. Four are taken:

- **A picture keeps to the row its title came from.** The row comes with a short mark of which videos stand in
  it, and each picture is asked for with that mark. If the row changed in between (a video taken down, a newer
  list from YouTube), the picture does not come and the row is asked for once more, so the next video's picture
  never stands beside this one's title. The mark names no video.
- **The Privacy Policy says what is held and for how long**: the list in the server's memory for up to three
  hours, a picture for up to one hour, nothing written to the database. Before, it said "we store nothing of it".
- **The check script** first makes sure the running website works on the same database as the script, and its
  clean-up also finds a person whose sign-up stopped half way.

Not taken, and why:

- *A call she ended with "End call now" still makes him her customer afterwards.* That is the app's one rule of
  "was her customer in a call that took place", which "We talked 7 times" and her notes use too. If she wants
  him gone she blocks him, and a block ends the row at once (rule 6).
- *An older copy of the website, running beside the new one, could change his channel without clearing his yes.*
  Connect runs as one copy; the case needs an old copy to take two channel changes after a yes was given.

## For the lawyer

Section 113 of `docs/for-the-lawyer.md`, added with this plan: a customer chooses to show the newest public
videos of his linked account to the hosts he books.
\n
## Changed later (plan 205, 1 January 2027; the founder)

The slide "Show my newest videos to hosts I book" is gone. There is one switch beside a linked YouTube channel,
"Show my YouTube videos", and it is on from the moment the channel is linked (rule 1 above said: off until he
switches it on). See `plans/205-one-videos-slide.md` and section 157 of `docs/for-the-lawyer.md`.
