# Plan 166: a customer's newest videos, shown to the host he books

**Status:** a plan only, written on 23 December 2026 by Fable, from the code on `main` after pull request 587.
Nothing is built. It follows plan 164 ("We talked 7 times"), which left this out.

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
- **Nothing shows at all until "Connect your YouTube" is switched on** (plan 104: the founder's steps at Google).
  Until then no customer can link a YouTube channel by signing in.

## The rules

### Sam's yes

1. **One slide for each linked account that can show videos** (today: YouTube only): "Show my newest videos to
   hosts I book". It stands beside that account on his Account page, in "Your photo", where "Unlink" stands.
   Off for every account that is linked today, and off for an account he links later, until he switches it on.
2. **It is his alone.** No host, and nobody at Connect, can switch it on for him. Switching it off takes the row
   away from every host at once. Unlinking the account takes the slide and the row away with it.
3. **No words beyond the slide's own name.** No paragraph that explains it (the founder's standing rule). The
   Privacy Policy says what it does (rule 14).
4. **Someone who is also a host** has the same slide for the same reason. It is apart from his host slide "Show
   my new videos on Connect", which is about his own public page.

### Who is shown the row

5. **Only a host Sam booked**: she hosts a call with him that is booked and still to come, or she hosted a call
   with him that took place (the rule of his page, plan 164, rule 16). A request that is still waiting is not a
   booking.
6. **And only while she is shown his account's name today** (`handedTo` in `src/lib/profiles/photo.ts`): his
   account is open and not paused, and neither has blocked the other. One rule for the photo, the name and the
   videos, so the three cannot differ.
7. **Never anyone else**: not another customer, not a host he only follows, not the search, no public page, not
   the founder's pages. Sam himself is not shown the row anywhere.

### What is shown

8. **The channel's newest public videos, three at most**, the newest first: the picture, the title cut short,
   and the day. They come from YouTube's public list for the channel, asked by the channel's own lasting number
   (the one his sign-in at Google gave, `social_accounts.provider_account_id`), never by a name. It is the same
   question, with no key and no cost, that reads a host's videos today (`src/lib/posts/youtube.ts`, plan 105).
9. **A title with a word the message filter refuses** (plan 60) is left out, as for a host's posts.
10. **A press opens YouTube**, in a new tab on the website and in the phone's browser from the apps. No player
    inside Connect.
11. **When there is nothing to show**, there is no row and no words: the slide is off, the channel has no public
    video, or YouTube did not answer in time.

### How it is read

12. **Asked when she looks, kept for a short while.** The list is asked when a page that shows the row opens,
    and the answer is remembered in the server's memory for up to three hours (the time a host's deleted video
    takes to leave Connect today). Nothing about his videos is written to the database. A video he deletes or
    makes private leaves within those three hours.
13. **The page never waits for YouTube.** The row is fetched after the page is on the screen, with a short time
    limit. A slow or failed answer leaves the row out and changes nothing else.
13a. **The pictures come through Connect's server**, as a host's post pictures do (`src/lib/posts/picture.ts`),
    so Maya's browser or phone asks YouTube nothing by itself. No copy is kept. The picture's address works only
    for a host who is shown the row at that moment.

### The agreements

14. **The Privacy Policy** gets one sentence in its next version: a customer can choose to show the newest public
    videos of a linked account to the hosts he books; nothing of them is stored; he can stop it at any time. The
    Terms are left as they are unless the lawyer says otherwise: he agrees by switching the slide on.

## The parts

One pull request each, with the build flow (build, Astra reads the code, pull request, CodeRabbit, merge when
green). Not started until the founder says "build".

1. **The slide and the row, website.** Rules 1 to 14 for YouTube. One new column on `social_accounts` (his yes,
   with the moment he gave it). The slide on the Account page. A small reader that asks the channel's list and
   remembers it; an address that hands the row to a host who may see it, and one for a picture. The row on the
   page about one person (`src/app/contacts/[id]/page.tsx`), in the calendar's box of a call and on the call's
   own page, drawn by one component. A check script: who is shown the row and who is not (off, a block, a paused
   or closed account, a waiting request, another host, the customer himself), against a pretend YouTube.
2. **The phone apps.** The slide on the account screen; the row on the person's screen, in the calendar's box
   and on the call's screen. New addresses under `/api/app` go into `src/lib/app-door/addresses.ts` and
   `scripts/app-sweep-check.ts`. An installed app from before it is sent nothing new that it must read.
3. **Instagram and TikTok.** Only after plan 103, parts 5 and 6, are built (they wait for Meta's and TikTok's
   approval), and only if those approvals cover reading a customer's posts. Then the same slide and the same row.

Each part is looked at in real pictures before its pull request.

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

- **Everything in this plan.** It is a plan only until the founder says "build".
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
  already shows his videos on his own public page, and his page for Maya links to it ("Their page").

## For the lawyer

Section 113 of `docs/for-the-lawyer.md`, added with this plan: a customer chooses to show the newest public
videos of his linked account to the hosts he books.
