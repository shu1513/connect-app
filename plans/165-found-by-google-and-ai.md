# Plan 165: "You can book a call with him here" — a host's page found by Google and by AI

Parts 1 (her page), 2 (the two lines under "Share your link") and 3 (the list of pages and the robots file) are built. Part 4, telling Google and Bing, is not code: it is done in the founder's own accounts with them, once the live site has parts 1 to 3.

The founder, 22 December 2026: "the host's one-pager. in today's age things need to be able to be found by AI,
all the AEO SEO GEO things. can we make the host's one-pager easily known by the AI ... and possibly recommended by
AI in conversations?" Then: "the point is to get the host one-pager in front of people so people can book it."
And what he wants an AI to say: "someone may have heard about a youtuber, but doesn't know that this youtuber also
has this creator blvd thing where they can book calls with him ... when someone asks ai or google about this
youtuber, AI or google also say "hey you can actually book a call with him here at his page on Creator Blvd. here
is his page"".

So the goal is one thing: a person who asks Google or an AI about a creator is told that he can book a call with
her, and is handed her page. Every rule below is kept or dropped by that.

Astra (GPT-6.3 Astra, read-only) was asked for its own view before this plan was written, and then checked the
plan against the code (see "What Astra's check of this plan changed").

## What an AI needs before it says that

Maya is a host. On YouTube she is @mayacooks. Sam has watched her videos and asks an AI: "How can I talk to Maya
from mayacooks one-on-one?"

The AI searches the web, reads a few pages and answers from them. It names Maya's page with us when it is sure of
three things:

1. **The page is hers.** Our page must say, in the form machines read, "this person has the account YouTube
   @mayacooks". We may say it: the account is confirmed (today only by signing in with it), and her page already
   shows it to people.
2. **Her channel says so too.** A link to our page from her YouTube channel, a video description or her Instagram
   profile. This is the strongest sign we can help with, and only she can put it there. We can make it one press.
3. **The page says what can be done there.** "Book a one-on-one video call", with a price, in its title and its
   first words.

Then the reader must be able to find the page at all: a list of our pages, and no page listed that should not be.

## What it will look like

Almost nothing changes for a person who looks at Maya's page. No new text stands on it.

- **In a search result**, her page reads: "Talk with Maya (YouTube @mayacooks) one-on-one", and under it: "Book a private one-on-one video call with Maya (YouTube @mayacooks) on Creator Blvd.
  $40.00 for 30 minutes. I teach beginners how to cook Japanese food at home." (A search engine may still write
  its own line; ours is what we hand it.)
- **For machines**, the page carries a small block of facts that nobody sees: who she is, her accounts, what is
  offered, what it costs.
- **For Maya**, the list under "Share your link" gets two lines: "Copy link with a sentence", which copies "Book
  a one-on-one video call with me: https://creatorblvd.com/h/maya", and "YouTube".

## The rules

### Which pages are listed

1. **One rule, the one our search has.** A host's page is in the list for search engines when a person who is
   not signed in can find her in our own search: her page is approved and not hidden, and her account is neither
   closed nor paused (`canBeFound` in `src/lib/profiles/search.ts`). The list asks that same piece, so it can
   never differ from our search.
2. **A hidden page that a member or an invited person opens** carries the mark "do not list" and none of the
   facts for machines. (It shows no accounts, no photo and no card today.)
3. **The page of a paused account** is not in the list. The page itself gets no mark: it opens today and says
   she is not taking calls, and a mark in it would tell a reader of the page's code that this is a pause of her
   account and not of her hosting (plan 71 keeps her card unchanged for the same reason).
4. **Her ID check is not part of the rule.** Her page goes live before the check on purpose (plan 82): a request
   is what brings her to do it.
5. **When she hides her page or closes her account**, it leaves our list at once and the page answers "not
   found", with the mark "do not list". A search engine drops it when it next comes by; copies that others
   already made stay until then (see "For the lawyer").

### Her page

6. **The title** (what a search result and a browser tab show): "Talk with Maya (YouTube @mayacooks)
   one-on-one", and nothing after it, not the site's name either. These are the founder's words (23 December
   2026); the first title was "Maya (YouTube @mayacooks) · Book a one-on-one video call — Creator Blvd", which
   he did not want in the browser's tab. A page has one title for the tab and for a search result alike. "Book",
   "video call" and "Creator Blvd" still stand in the line under it (rule 7) and in the facts (rule 11). When she
   cannot be asked (rule 8) the title is "Maya (YouTube @mayacooks) — Creator Blvd", as before this plan.
7. **The line under a search result**: "Book a private one-on-one video call with Maya (YouTube @mayacooks) on
   Creator Blvd." Then the price of her first length in the page's own words, "$40.00 for 30 minutes." Then the
   beginning of her "about" text, cut at a whole word, to 160 characters in all. Only her "about" text is ever
   cut: the price and its length always stand whole. With a long name and a long account name the first
   sentences alone pass 160; then her account is left out of the line (it stands in the title).
8. **"Book" is said only when her page offers it.** The title and the line invite to book exactly when her page
   shows a stranger her lengths to choose from: she takes calls, she can be paid, requests are not switched off,
   and she has hours that are not only for members. Otherwise the title is as today, "Maya (YouTube
   @mayacooks)", and the line is "Maya (YouTube @mayacooks) on Creator Blvd, for private one-on-one video calls.",
   then her "about" text. A price of zero is never written.
9. **Never more than the page shows the person looking.** The title, the line and the block of facts are made
   from the same answer the page itself is made from. Someone she has blocked, signed in, is shown no lengths on
   the page and gets none in these either.
10. **The card a chat app makes from her link stays as it is** (plan 71): its title, its sentence and its picture.
    Only the two lines for search engines are new.
11. **The facts for machines**, in the form search engines ask for (schema.org, as a hidden block on the page):
    - this is a profile page about one person;
    - the person: her name; her other names, which are the names of her accounts ("mayacooks"), so that a
      reader ties "Maya" to "mayacooks" also when YouTube is not her first account; this page's web address;
      her "about" text; her photo when she has one; and "the same as" the address of each account the page
      lists under her name. For a YouTube channel whose lasting number we hold, that address is the channel's
      lasting one, because a name on YouTube can change hands;
    - the service: "One-on-one video call with Maya", given by that person;
    - one offer for each length she offers, named by its length, with its price in US dollars, the same sum
      her page shows.
    Only the accounts her page already lists are named (confirmed, and shown to others); never every account
    she has connected. Nothing is in the block that the page does not show to a person who is not signed in. So:
    no star rating, no languages (the founder had that line taken off her page), no open times, no member
    price. When rule 8 says there is nothing to book, the offers are left out. Her own words are made safe
    before they are written into the block.
12. **The title must arrive early.** The framework may send a page's title late to readers it does not know, and
    it does not know the AI readers (GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot,
    Claude-User, PerplexityBot, Perplexity-User). Part 1 first looks at what such a reader really receives from
    her page. Only if the title comes late is the framework told to send it first to every reader
    (`htmlLimitedBots` in `next.config.ts`); the price is that every page waits for its title before it starts.
    **Looked at, 22 December 2026:** the app built as the live site is built, her page asked for as Googlebot,
    Bingbot and each of the eight AI readers, and as a browser: every one got the title, the line and the main
    address in the head of the page. Nothing was changed in the framework's settings. Her page has no "loading"
    step of its own, so the framework sends nothing before the title is known. `scripts/link-preview-check.ts`
    asks this again on every run, so a later change that makes the title late is seen.
13. **One main address.** Her page opens under many addresses (with a chosen length or time in them). Each says
    that its main address is `/h/maya`, so a search engine counts them as one page.
14. **Her account links say "this is me".** The links under her name get the mark `me`, and lose the mark
    `nofollow`, which asks a search engine not to tie the two pages together. Other links people typed keep it.
    A YouTube link leads to the channel's lasting address where we hold it, and still reads "YouTube @mayacooks":
    a name she gave up can be taken by someone else after 14 days, and "this is me" must never point there.
15. **Pages that are not to be found** carry "do not list": our search page with typed words in its address, and
    the two diary pages of a project (`/h/maya/project`), which have titles of their own and no part in this
    goal. The booking step, the membership step and "Available now" need nothing: a stranger is sent to sign in.

### The whole site

16. **A list of pages** at `/sitemap.xml`: the home page, "Become a host", and every host page of rule 1. It is
    made afresh each time it is asked for, never kept, so a hidden page is gone from it at once. It reads handles
    only. No dates are made up.
17. **A robots file** at `/robots.txt`: everyone may read the pages, nobody need read the addresses of the phone
    apps and the server (`/api/`; her photo and her card's picture are not under it), and here is the list of
    pages.
18. **AI readers are all let in**, the ones that search for an answer and the ones that collect text to train a
    model. That is how it is today, with no robots file at all. Nobody is named in the file. (Decision M3;
    Astra would keep the second kind out.)
19. **What Creator Blvd is**, for machines, on the home page: its name, its web address, and one sentence: "Book
    a private one-on-one video call with a creator." An AI that says "his page on Creator Blvd" should know what
    that is.

### The link from her channel

20. **The list under "Share your link"** becomes: Copy link, Copy link with a sentence, YouTube, Instagram,
    TikTok, X (Twitter), Facebook, Linktree.
21. **"Copy link with a sentence"** copies "Book a one-on-one video call with me:
    https://creatorblvd.com/h/maya", for a video description or a post. The words beside a link are what a reader
    learns from; a bare link says nothing. Where copying is refused, the whole sentence is written out to copy by
    hand, as the link is today.
22. **"YouTube"** copies her link and opens YouTube Studio, and the sentence beside the button says where to
    paste it, in the fewest words YouTube's own steps allow (today: Customization, Profile, Links, Add link,
    Publish). The steps are walked by hand before the words are settled.
23. Nothing else is added for her: no tip, no reminder, no email.

**Changed on 29 December 2026 (the founder, looking at the menu): rule 21 is taken out.** "'Copy link with a
sentence' is confusing (maybe it should just be removed)". The line is gone, with its sentence "Book a one-on-one
video call with me: …" and the word area that held it. What is lost: a link she pastes under a video now stands
without words beside it, which tells a search engine a little less; her page itself says what it is (rules 1 to
19). Rule 20's list is now: Copy link, Share on Instagram, Share on TikTok, Share on X, Share on Linktree, Share
on YouTube, Share on Facebook (his order; see `plans/87-share-menu.md`). Rule 22 stands, under the line "Share on
YouTube".

### After it is online

24. **Google and Bing are told.** The list of pages is handed in at Google Search Console and at Bing Webmaster
    Tools. Each asks for proof that the site is ours: a short code on the home page. There we can then see which
    pages are listed and which searches led to them. Bing matters because ChatGPT's search reads from it.

## The parts

One pull request each, in this order, each with the build flow (build, Astra reads the code, pull request,
CodeRabbit, merge when green).

1. **Her page.** Rules 2 and 6 to 15, and rule 19. The words and the block of facts are plain rules in a new file
   `src/lib/profiles/found-words.ts`, with tests that pin every sentence and the whole block for Maya; nothing of
   the server in it. In `src/app/h/[handle]/page.tsx`, the ordinary offer is looked up once for a request and
   shared by `generateMetadata` and the page (the way `loadProfile` is shared today); the page's whole work
   (`gatherHostPage`) is not done twice. `generateMetadata` gives the new title, the line, the main address
   (`hostPageAddress`) and, for rule 2, "do not list"; the card's own title and sentence are given as today.
   The first length is `firstLength(offer.lengths)`, whatever length the address names; the words are
   `lengthWords` and `lengthPrice`, the sum in the block `bookedTotalCents`. `publicProfile` also hands the
   lasting number of her YouTube channel, when we hold one. Rule 15: `src/app/search/page.tsx` and `diaryMetadata`
   in `src/app/h/[handle]/project/diary.tsx`. Rule 19: `src/app/page.tsx`. `scripts/link-preview-check.ts` asks
   today that the page's plain description equals the card's; it is changed to ask for the new line. The look
   of rule 12 is done against a real page on this computer, built as the live site is built, asked for with each
   reader's name: the answer's status, what stands in its head, and the whole text. A hidden page is asked for
   the same way: "not found", "do not list", and nothing that names her. The result is written here.
2. **The link from her channel.** Rules 20 to 23: `src/lib/share-link.ts` (the two lines, the sentence) and
   `src/components/copy-link.tsx`, where "Copy link with a sentence" is a second copy button with its own text
   (the menu's `copy` always copies the bare address today). `src/lib/share-link.test.ts`,
   `scripts/share-link-check.ts`.
3. **The list of pages and the robots file.** Rules 1, 16 to 18: new `src/app/sitemap.ts` (marked
   `force-dynamic`; the framework keeps such a file otherwise) and `src/app/robots.ts`, with `siteAddress()` and
   `hostPageAddress()` for whole addresses, read against the framework's own guide
   (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/`). `canBeFound` is
   handed out of `search.ts` for the list to ask. A test: a hidden, a paused, a closed and a not yet approved
   host are not in the list, and one who can be found is.
4. **Google and Bing.** Rule 24, after parts 1 and 3 are online (the live site needs "Manual Deploy" at Render).
   The proof code goes into the home page; the rest is done in the founder's own accounts, with his yes.

## How we will know it works

- At Google Search Console and Bing Webmaster Tools: host pages are listed, and searches with a creator's name
  lead to them.
- By asking ChatGPT, Perplexity, Claude and Google, a few weeks after a host has put her link on her channel:
  - "How can I talk to Maya from mayacooks one-on-one?" Is her page named, with the right price?
  - "Who is Maya from @mayacooks?" Does the answer say, unasked, that she can be booked, with the right link?
    This is the founder's own sentence, and the harder of the two.
- What nobody can promise: that an AI names her page. When someone only asks who she is, an AI answers from her
  channel and from Wikipedia first, so a link from her channel is what helps most there. Our site is new, so
  this grows over weeks, not days.

## Which points are whose

The founder's: the goal, and the sentence an AI or Google should say.

Mine (he has read the three things in an answer and then asked for this plan; he has not said yes or no to each):

- **M1. A page is listed by the rule of our own search, without the ID check** (rules 1 and 4). In my answer to
  him I had first said that a host whose ID check is not finished stays out. Reading plan 82 again changed that:
  her page is live before the check on purpose, and one rule in one place is simpler.
- **M2. No mark for test hosts.** I had said I would add one. The live site's search finds no host today, and a
  test host there is taken out by hiding her page, as now.
- **M3. Every AI reader is let in**, also the ones that collect text to train a model (rule 18). It is what
  happens today, and an AI that has learned her page can name it without searching. Astra would let in only the
  readers that search, and leave training to the founder and the lawyer. One line in the robots file changes it.
- **M4. The title and the line under a search result** (rules 6 to 8), and that the card stays (rule 10).
- **M5. What is in the facts for machines and what is not** (rule 11); no star rating there.
- **M6. The two new lines of the share list, their place and their words** (rules 20 to 22). The order of that
  list is the founder's (plan 87); the two places at the top are my proposal.
- **M7. A paused account's page gets no mark** (rule 3).
- **M8. The order of the parts**, and that Google and Bing are told with the founder's own accounts (rule 24).

## What is not built, and why (kept up to date)

- **Finding a host in our own search by her "about" text** ("Japanese food" finds Maya). It was in the first
  draft. It does nothing for the goal here: it helps someone who is already on our site. And another host could
  write "@mayacooks" into her own "about" text and be found by Maya's name. Worth its own plan, with that closed.
- **The file "llms.txt"** (a summary of a site for AI). Google says it does not read it, and no AI maker has said
  it does.
- **Star ratings in the facts for machines.** Google shows stars for products and shops, not for a person or a
  service, and her rating is shown only after five people, in groups (the rating rules). Nothing to win.
- **Her languages in the facts.** The founder had "Languages: …" taken off her page; the facts say only what the
  page shows.
- **A page for each topic** ("cooking", "photography") that lists hosts. With few hosts such pages are nearly
  empty, and search engines hold empty pages against a site. Worth doing when there are enough hosts for one.
- **Looking whether her channel really links to us**, and reminding her if not. It needs YouTube's own data (a
  key, plan 136), and a reminder is one more thing to read (rule 23).
- **A mark on the pictures of a paused account** (her photo, her card's picture), so that picture searches drop
  them. Her page and those pictures are open today while her account is paused; this plan does not change that.
- **The two new lines in the phone apps.** Their button opens the phone's own share menu; a menu of our own there
  needs a new app build (plan 87, "What is not built"). The founder has not asked for it.
- **Her page in other languages.** One page in English; a second address per language only when real translations
  exist.
- **Counting who came from an AI.** Page visits are not counted until the lawyer has answered (plan 72).
- **Making the page faster by keeping copies of it.** It is built afresh so that hiding it works at once; that
  does not keep a search engine from reading it.
- **Telling search engines at once when a page changes** (IndexNow). Later, if listing proves slow.
- **More than one list of pages.** One list may hold 50,000 addresses; ours stops at 49,998 host pages. With
  that many hosts it gets split into several.

## What Astra's check of this plan changed

Astra (GPT-6.3 Astra, read-only, 22 December 2026) read the plan against the code: nine points. Taken:

- Not every account under her name was proved by signing in: a few from before plan 106 were confirmed by a
  person on staff reading a code, and are still shown. The plan now says "confirmed", and names only the accounts
  the page lists (rule 11). A YouTube name can change hands, so the lasting channel address is used where we
  hold it.
- The title did not know whether she can be booked. "Book" is now said only when the page offers it, from one
  shared look-up (rules 8 and 9, part 1).
- The two diary pages of a project were missed; they get "do not list". The booking step, the membership step
  and "Available now" were listed without need and are taken out (rule 15).
- Her account names as "other names" of the person (rule 11), and `nofollow` off her own account links (14).
- The late title is looked at before anything is changed, and the simple switch is used, not a list of readers
  kept by hand (rule 12). "Not found" is checked as a real answer (part 1).
- "Copy link with a sentence" needs a copy button of its own, and the two new lines had two places each in the
  draft (rules 20 to 22).
- Our own search by her "about" text is cut from this plan (see above).
- A second question to ask the AIs, and no claim that an AI names her page "only if" her channel links to us.
- For the lawyer: what the networks allow us to hand on (question 7).

Not taken:

- **Keeping AI readers that train a model out** (M3 says why; it stays the founder's to decide).
- **"Do not list" on the page of a paused account.** Astra itself noted that it would make a pause of her
  account readable from outside; the page is left as it is (rule 3).

## For the lawyer

Section 112 of `docs/for-the-lawyer.md`, added with this plan: a host's page handed to search engines and AI on
purpose; AI readers that collect text for training; her confirmed account named as hers, for machines; what the
networks allow us to hand on; copies that stay with others after she hides her page; an AI that quotes a wrong
or old price.
