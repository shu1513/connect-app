# Plan 165: "You can book a call with him here" — a host's page found by Google and by AI

A plan only. Nothing here is built.

The founder, 22 December 2026: "the host's one-pager. in today's age things need to be able to be found by AI,
all the AEO SEO GEO things. can we make the host's one-pager easily known by the AI ... and possibly recommended by
AI in conversations?" Then: "the point is to get the host one-pager in front of people so people can book it."
And what he wants an AI to say: "someone may have heard about a youtuber, but doesn't know that this youtuber also
has this creator blvd thing where they can book calls with him ... when someone asks ai or google about this
youtuber, AI or google also say "hey you can actually book a call with him here at his page on Creator Blvd. here
is his page"".

So the goal is one thing: a person who asks Google or an AI about a creator is told that he can book a call with
her, and is handed her page. Every rule below is kept or dropped by that.

Astra (GPT-6.3 Astra, read-only) was asked for its own view before this plan was written. From it come: that our
own search cannot find a host by what she talks about; that the list of pages must follow the rule our search
already has; that star ratings stay out of the facts for machines; that the file "llms.txt" is not worth
building; and that a page's title may reach an AI reader too late (rule 9).

## What an AI needs before it says that

Maya is a host. On YouTube she is @mayacooks. Sam has watched her videos and asks an AI: "How can I talk to Maya
from mayacooks one-on-one?"

The AI searches the web, reads a few pages and answers from them. It names Maya's page with us only if it is sure
of three things:

1. **The page is hers.** Our page must say, in the form machines read, "this is the same person as YouTube
   @mayacooks". We may say it as a fact: she proved the account by signing in with it.
2. **Her channel says so too.** A link to our page from her YouTube channel, a video description or her Instagram
   profile. This is the strongest sign, and only she can put it there. We can make it one press.
3. **The page says what can be done there.** "Book a one-on-one video call", with a price, in its title and its
   first words.

Then the reader must be able to find the page at all: a list of our pages, and no page listed that should not be.

## What it will look like

Almost nothing changes for a person who looks at Maya's page. No new text stands on it.

- **In a search result**, her page reads: "Maya (YouTube @mayacooks) · Book a one-on-one video call — Creator
  Blvd", and under it: "Book a private one-on-one video call with Maya (YouTube @mayacooks) on Creator Blvd.
  $40.00 for 30 minutes. I teach beginners how to cook Japanese food at home."
- **For machines**, the page carries a small block of facts that nobody sees: who she is, her accounts, what is
  offered, what it costs.
- **For Maya**, the list under "Share your link" gets a line "YouTube", and "Copy link with a sentence", which
  copies: "Book a one-on-one video call with me: https://creatorblvd.com/h/maya".
- **In our own search**, someone who types "Japanese food" finds Maya.

## The rules

### Which pages may be listed

1. **One rule, the one our search has.** A host's page may be listed when a person who is not signed in can find
   her in our own search: her page is approved and not hidden, and her account is neither closed nor paused
   (`canBeFound` in `src/lib/profiles/search.ts`). The list for search engines, the facts for machines and the
   "do not list" mark all ask this one rule, so they can never differ from our search.
2. **A page that may not be listed** but still opens (a paused account; a hidden page that a member or an invited
   person opens) carries the mark "do not list" and none of the facts for machines.
3. **Her ID check is not part of the rule.** Her page goes live before the check on purpose (plan 82): a request
   is what brings her to do it. The proof that the page is hers is her signed-in account, not her ID.
4. **When she hides her page or closes her account**, it leaves our list at once, and the page answers "not
   found", which tells a search engine to drop it. Copies that others already made stay for a time (see "For the
   lawyer").

### Her page

5. **The title** (what a search result and a browser tab show): "Maya (YouTube @mayacooks) · Book a one-on-one
   video call". Her name stays first. When she cannot take calls (she is not taking calls, or cannot be paid
   yet), the title is as today: "Maya (YouTube @mayacooks)".
6. **The line under a search result**: "Book a private one-on-one video call with Maya (YouTube @mayacooks) on
   Creator Blvd." Then the price of her first length in the page's own words, "$40.00 for 30 minutes." Then the
   beginning of her "about" text, cut at a whole word, to 160 characters in all. When she cannot take calls:
   "Maya (YouTube @mayacooks) on Creator Blvd, for private one-on-one video calls.", then her "about" text. A
   price of zero is never written.
7. **The card a chat app makes from her link stays as it is** (plan 71): its title, its sentence and its picture.
   Only the two lines for search engines are new.
8. **The facts for machines**, in the form search engines ask for (schema.org, as a hidden block on the page):
   - this is a profile page about one person;
   - the person: her name, this page's web address, her "about" text, her photo when she has one, and "the same
     as" each account the page already lists under her name (`socials`, the ones she proved and shows);
   - the service: "One-on-one video call with Maya", given by that person, on Creator Blvd;
   - one offer for each length she offers, with its price in US dollars, as her page shows them.
   Nothing is in the block that the page does not show to a person who is not signed in. So: no star rating, no
   languages (the founder had that line taken off her page), no open times, no member price, nothing about the
   person looking. When she cannot take calls, the offers are left out. Her own words are made safe before they
   are written into the block.
9. **The title must arrive early.** The framework sends a page's title late to readers it does not know, and it
   does not know the AI readers (GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User,
   PerplexityBot, Perplexity-User). Part 1 looks at what such a reader really receives. If the title comes late,
   these names are added to the framework's own list (`htmlLimitedBots` in `next.config.ts`, which then must name
   the framework's own entries too).
10. **One main address.** Her page opens under many addresses (with a chosen length or time in them). Each says
    that its main address is `/h/maya`, so a search engine counts them as one page.
11. **Her account links say "this is me".** The links under her name get the mark `me` beside the marks they have.
12. **Steps that are not pages to find** carry "do not list": the booking step, the membership step, "Available
    now", and our search page with typed words in its address.

### The whole site

13. **A list of pages** at `/sitemap.xml`: the home page, "Become a host", and every host page that may be listed
    (rule 1). It is made afresh each time it is asked for, never kept, so a hidden page is gone from it at once.
    It reads handles only. No dates are made up.
14. **A robots file** at `/robots.txt`: everyone may read the pages, nobody need read the addresses of the
    phone apps and the server (`/api/`), and here is the list of pages.
15. **AI readers are all let in**, the ones that search for an answer and the ones that collect text to train a
    model. Nobody is named in the file. (Decision M3: the founder may want the second kind kept out.)
16. **What Creator Blvd is**, for machines, on the home page: its name, its web address, and one sentence:
    "Book a private one-on-one video call with a creator." An AI that says "his page on Creator Blvd" should know
    what that is.

### The link from her channel

17. **"YouTube" in the list under "Share your link"**: it copies her link and opens YouTube Studio, and the
    sentence beside the button says: "Link copied. In YouTube Studio, open Customization, then Links, and paste
    it." It stands first after "Copy link".
18. **"Copy link with a sentence"**, right under "Copy link": it copies "Book a one-on-one video call with me:
    https://creatorblvd.com/h/maya", for a video description or a post. The words beside a link are what a reader
    learns from; a bare link says nothing.
19. Nothing else is added for her: no tip, no reminder, no email.

### Our own search

20. **Typed words are also looked for in her "about" text.** Someone who types "Japanese food" finds Maya. A host
    found by her name, her handle or an account's name still stands before one found only by her "about" text.
    The list while typing shows her as today: her name and her account.
21. The phone apps get this without a new build: they ask the same search.

### After it is online

22. **Google and Bing are told.** The list of pages is handed in at Google Search Console and at Bing Webmaster
    Tools. Each asks for proof that the site is ours: a short code on the home page. There we can then see which
    pages are listed and which searches led to them. Bing matters because ChatGPT's search reads from it.

## The parts

One pull request each, in this order, each with the build flow (build, Astra reads the code, pull request,
CodeRabbit, merge when green).

1. **Her page.** Rules 1 to 12, and rule 16. The words and the block of facts are plain rules in a new file
   `src/lib/profiles/found-words.ts`, with tests that pin every sentence and the whole block for Maya; nothing of
   the server in it. `canBeFound` is handed out of `search.ts` in a form one page can ask. `generateMetadata` in
   `src/app/h/[handle]/page.tsx` gives the new title, the line, the main address and, for rule 2, "do not list";
   the card's own title and sentence are given as today (rule 7). The block is written by the page. The steps of
   rule 12: `src/app/h/[handle]/book/page.tsx`, `membership/page.tsx`, `now/page.tsx`, `src/app/search/page.tsx`.
   Rule 16: `src/app/page.tsx`. The check of rule 9 is done against a real page on this computer, asked for with
   each reader's name, and its result is written here.
2. **The link from her channel.** Rules 17 to 19: `src/lib/share-link.ts` (two more lines, the sentence), the menu
   that draws them, `src/lib/share-link.test.ts`, `scripts/share-link-check.ts`. The address YouTube Studio opens
   at is tried by hand first.
3. **The list of pages and the robots file.** Rules 13 to 15: new `src/app/sitemap.ts` and `src/app/robots.ts`,
   read against the framework's own guide (`node_modules/next/dist/docs/01-app/03-api-reference/
   03-file-conventions/01-metadata/`). A test: a hidden, a paused, a closed and a not yet approved host are not
   in the list, and one who can be found is.
4. **Our own search.** Rules 20 and 21: `src/lib/profiles/search.ts` and `search-rules.ts` (one more step, the
   last, in the order of matches), with their tests.
5. **Google and Bing.** Rule 22, after parts 1 and 3 are online (the live site needs "Manual Deploy" at Render).
   The proof code goes into the home page; the rest is done in the founder's own accounts, with his yes.

Part 1 is looked at as a real page and as what a reader without a browser receives, before its pull request.

## How we will know it works

- At Google Search Console and Bing Webmaster Tools: host pages are listed, and searches with a creator's name
  lead to them.
- By asking: a few weeks after a host has put her link on her channel, ask ChatGPT, Perplexity, Claude and
  Google "How can I talk to Maya from mayacooks one-on-one?" and see whether her page is named.
- What nobody can promise: that an AI names her page. When someone only asks "who is Maya?", an AI answers from
  her channel and from Wikipedia first, and names us only if her channel links to us. Our site is new, so this
  grows over weeks, not days.

## Which points are whose

The founder's: the goal, and the sentence an AI or Google should say.

Mine (he has read the three things in an answer and then asked for this plan; he has not said yes or no to each):

- **M1. The page may be listed by the rule of our own search, without the ID check** (rules 1 and 3). In my
  answer to him I had first said that a host whose ID check is not finished stays out. Reading plan 82 again
  changed that: her page is live before the check on purpose, and one rule in one place is simpler.
- **M2. No mark for test hosts.** I had said I would add one. The live site's search finds no host today, and a
  test host there is taken out by hiding her page, as now.
- **M3. Every AI reader is let in**, also the ones that collect text to train a model (rule 15).
- **M4. The title and the line under a search result** (rules 5 and 6), and that the card stays (rule 7).
- **M5. What is in the facts for machines and what is not** (rule 8); no star rating there.
- **M6. "YouTube" first after "Copy link", and "Copy link with a sentence"**, with their words (rules 17 and 18).
  The order of that list is the founder's (plan 87); these two places are my proposal.
- **M7. Her "about" text in our own search**, after the other matches (rule 20).
- **M8. The order of the parts**, and that Google and Bing are told with the founder's own accounts (rule 22).

## What is not built, and why (kept up to date)

- **The file "llms.txt"** (a summary of a site for AI). Google says it does not read it, and no AI maker has said
  it does.
- **Star ratings in the facts for machines.** Google shows stars for products and shops, not for a person or a
  service, and her rating is shown only after five people, in groups (the rating rules). Nothing to win.
- **Her languages in the facts.** The founder had "Languages: …" taken off her page; the facts say only what the
  page shows.
- **A page for each topic** ("cooking", "photography") that lists hosts. With few hosts such pages are nearly
  empty, and search engines hold empty pages against a site. Worth doing when there are enough hosts for one.
- **Topics a host picks from a list.** Her "about" text carries it for now (rule 20).
- **Looking whether her channel really links to us**, and reminding her if not. It needs YouTube's own data (a
  key, plan 136), and a reminder is one more thing to read (rule 19).
- **The two new lines in the phone apps.** Their button opens the phone's own share menu; a menu of our own there
  needs a new app build (plan 87, "What is not built"). The founder has not asked for it.
- **Her page in other languages.** One page in English; a second address per language only when real translations
  exist.
- **Counting who came from an AI.** Page visits are not counted until the lawyer has answered (plan 72).
- **Making the page faster by keeping copies of it.** It is built afresh so that hiding it works at once; that
  does not keep a search engine from reading it.
- **Telling search engines at once when a page changes** (IndexNow). Later, if listing proves slow.

## For the lawyer

Section 112 of `docs/for-the-lawyer.md`, added with this plan: a host's page handed to search engines and AI on
purpose; AI readers that collect text for training; "the same person as" her account, said as a fact; copies
that stay with others after she hides her page; an AI that quotes a wrong or old price.
