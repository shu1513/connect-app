# Plan 111: going online on Render, in four small parts

**Status:** The set-up file is written (10 December 2026). Nothing is created at Render and
nothing is paid yet. Creating the four parts starts the monthly charge, so it waits for the
founder's yes at that moment.

On 10 December 2026 the founder asked where the app should be hosted, had the choice researched,
asked for the cheapest safe start, and had the memory of the three programs measured. The
founder's words:

> "do you think the small machine works? measure it"

> "ok let's go with the four small parts on render"

## For the founder: what this is

The app is three programs and a database. Each gets its own small machine at Render, in the
account that already runs VoteApp:

- **The website** ($7 a month). It is also the server the phone apps talk to.
- **The helper** ($7 a month). It closes rooms, does the payment and booking work, and sends
  emails and notices.
- **The call-quality part** ($7 a month). The small program of plan 77 that sits in a call and
  records how good each person's connection is.
- **The database** ($6 a month, plus 30 cents for 1 GB of storage). Storage grows by itself when
  it is 90% full.

Together about **$27.30 a month**, on top of what VoteApp costs. The account stays on Render's
free workspace plan.

The file `render.yaml` in the main folder describes those four parts. Render reads it and
creates them in one go, so nothing is set up by hand and nothing is forgotten.

The address is **https://creatorblvd.com**. Render also gave the website its own name,
https://creatorblvd.onrender.com (the name was free on 10 December 2026); that one is only what
the records at Cloudflare point at, and nobody is given it.

## Why four small parts and not one machine

Measured on 10 December 2026 on the builder's Mac, each program built and run the way the server
runs it, with its memory limited as on a 512 MB machine:

| Program | Settled | Busiest |
|---|---|---|
| The website (about 1,500 page visits) | 230 MB | 317 MB |
| The helper | 160 MB | 250 MB |
| The call-quality part (not in a call) | 20 MB | 21 MB |

At their busiest the three need about 590 MB. One small machine has 512 MB, so they do not fit
together. Each fits on a machine of its own. A larger shared machine (2 GB) would cost $25 and,
with the database, come to about $31: more than four small parts.

## What the set-up file says, and why

- **Everything in Ohio.** VoteApp is there, and the parts of one app must be in one region to
  reach each other inside Render.
- **The smallest paid size for each program** (0.5 CPU, 512 MB) and **the smallest paid
  database** (256 MB), with **1 GB of storage written out**. Left out, Render would take 15 GB.
  Storage can grow and never shrink.
- **Postgres 16.** Every check of this app has run on version 16.
- **The database cannot be reached from the internet,** only by the parts inside Render.
- **No secret is in the file.** Render makes three secrets itself, once, and keeps them: the
  sign-in secret, the key behind "one ID, one account", and the secret the call-quality part
  shows the website. The keys of outside companies (Stripe, LiveKit and so on) are typed into a
  settings group in Render's dashboard by the founder. Render keeps what is typed there when it
  reads the file again.
- **The website brings the database up to date** before each new version starts.
- **The helper gets 120 seconds** to finish the round it is in when Render stops it for a new
  version.
- **The call-quality part reaches the website inside Render,** at the address Render itself
  gives for the website, and never over the internet. It asks every five seconds and shows its
  secret each time.
- **A limit on the working memory of each Node program** (256 MB for the website, 160 MB for
  the helper). It makes the program tidy up its memory sooner. It is not a promise: pictures and
  other things a program holds outside that working memory count toward Render's 512 MB too, so
  step 5 looks at Render's own graph.
- **Render's own "is it up" question goes to the sign-in page.** The address `/api/health` is
  for an outside watcher: it also says "not healthy" when the helper stands still, and Render
  must not restart the website because of the helper.
- **A new version goes online when a person says so,** not at every change. In the first days
  of December the main copy changed 10 to 60 times a day. Each change would build two programs
  again (about 4 to 5 minutes together). Render includes 500 build minutes a month for the
  whole account and charges $5 for every 1,000 more. Each new version also runs two helpers
  side by side for a minute or more (see "What is not built").

## The steps to go online, in order

Steps 1 to 5 put the app online. Steps 6 to 11 are what a real try by a tester still needs
after that; each is its own small piece of work.

**One rule for every step below that adds or changes a setting in Render:** saving the setting
is not enough. The website and the helper are started again by hand afterwards ("Manual
Deploy", "Deploy latest commit"), as in step 4. Only then do they use the new setting.

1. **Render reads the repository.** The repository `shu1513/connect-app` is public, so Render
   can read it by its web address. The Render account has no connection to GitHub today and
   does not need one for this.
2. **Create the four parts.** In Render: New, Blueprint, the repository's address. Render then
   shows what it will create and what it costs. Two things to look at before confirming:
   - the website's address. If Render shows a name other than `creatorblvd`, the two address
     lines in `render.yaml` are changed to that name first;
   - "Auto Sync" is set to **No**, so that a later change to `render.yaml` does not put a new
     version online by itself.

   The founder confirms. **This is the step that starts the charge.** The website was built once
   without any outside key and that works, so the keys can come right after.
3. **Type the keys in.** The builder writes the needed lines from `.env.local` into a file that
   never enters the repository or the conversation (`.env.render.local`). The founder opens it,
   copies everything, and pastes it into the settings group `creatorblvd-settings` in Render
   ("Add from .env"). The lines: LiveKit's three, Stripe's **test** keys (secret, publishable,
   identity), OpenAI's key, and the five of the face check. One more line is the founder's to
   choose: `SUPPORT_EMAIL`, an address somebody reads. Without it the pages show
   `support@connect.example`, also to a person whose account is paused and wants to object.
   Left out on purpose: the database address and the three secrets Render makes; Stripe's
   webhook secrets (those of this computer belong to this computer's address); Google's and
   Facebook's sign-in keys (see step 8).
4. **Start the website and the helper again with the keys.** Saving the group does not do it,
   because new versions are started by hand: in Render, for the website and for the helper,
   "Manual Deploy", "Deploy latest commit". (A plain restart keeps the old settings.) Until
   then the helper does no payment work and `/api/health` says "not healthy".
   **Always the website first, then the helper** (added 15 December 2026): only the website's
   start brings the database up to date, and a helper started before it runs new code on the
   old database.
5. **The builder checks it:** the website answers, the helper finishes its rounds
   (`/api/health` says "healthy"), the call-quality part asks the website without an error, and
   Render's memory graph of each part stays under 512 MB.
6. **LiveKit's messages to the new address.** LiveKit tells the website each time somebody
   enters or leaves a room; the attendance record and the call-quality part depend on it. In
   the LiveKit project, the website's address from step 2 followed by `/api/livekit/webhook` is
   added (`https://creatorblvd.com/api/livekit/webhook`),
   signed with the same key the website uses. Then one test call must show a "joined" and a
   "left".
   **Done on 10 December 2026** (the founder: "Yes, do LiveKit"), after the keys of step 3 were
   in and the site said "healthy". In LiveKit's project "influencer-app", under Settings,
   "Webhooks", there is a second entry now, "creatorblvd.com (online website)", signed with the
   same key as the first. The first entry, for trying things on the builder's Mac, was left as
   it is: both use one LiveKit project, and the website keeps a message only when the room
   belongs to one of its own calls, so neither disturbs the other. Checked: LiveKit's own
   "Send a test event" reported the event as sent; a message signed the way LiveKit signs was
   accepted by the website (and not kept, because its room is no call), and the same message
   with a wrong signature was refused. Render's free plan does not show the single requests, so
   LiveKit's own test event could not be seen arriving. **Still open:** the test call with a
   "joined" and a "left"; it needs a host and a customer on the online site first.
7. **Stripe's messages to the new address** (test mode). `scripts/stripe-webhook-setup.ts`
   cannot be used as it is: it removes the address it set up before and writes into
   `.env.local`, so this computer would stop receiving Stripe's messages. It needs a way to add
   a second address and show its two secrets to the founder only. The founder then adds both
   to the settings group (`STRIPE_WEBHOOK_SECRET` and `STRIPE_CONNECT_WEBHOOK_SECRET`) and the
   website is started again. Without them the website refuses every message from Stripe.
   **Done on 10 December 2026** (the founder: "yes"). The script has a second way of running
   now: `npx tsx scripts/stripe-webhook-setup.ts https://creatorblvd.com --online`. Run like
   that, it makes entries with a mark of their own ("connect-app-online"), removes only its own
   earlier ones, does not touch `.env.local`, and writes the two secrets into
   `.env.stripe-online.local` (not in git, readable by the owner only) without printing them.
   Stripe's test account has two new entries for `https://creatorblvd.com/api/stripe/webhook`:
   one for Connect's own account (13 kinds of message) and one for hosts' payout accounts (1
   kind). The founder pasted the two secrets into `creatorblvd-settings`; the website was
   started again (only the website reads them). Checked: before, the website answered "Stripe
   messages are not set up"; after, a real test payment made and cancelled at once (no card, no
   money) made Stripe send "payment_intent.canceled", and Stripe recorded the website's answer;
   a message signed with a wrong secret was refused; the site still says "healthy".
   **Not tried:** a real message about a host's payout account, which is signed with the second
   secret. It needs a host with a payout account on the online site.
   Good to know: the online site and the builder's Mac use the same Stripe test account, so each
   receives messages about the other's test payments. The app ignores a payment it does not
   know. The Mac's own entry at Stripe was found switched off by Stripe (its tunnel address is
   gone) and with only 5 kinds of message; run the script without `--online` before the next
   payment test on the Mac.
8. **Sign-in with Google and Facebook, and one way for a host to prove a channel.** The new
   address must be added in Google's and Meta's consoles (the founder's accounts). Until then
   their keys stay out of Render, so the buttons do not show. A host's page only goes live
   after she has proven one social account by signing in there. The nearest one is YouTube: it
   uses the same Google keys, needs the return address `/api/social/youtube/return` and the
   "read only" YouTube permission at Google, and the setting `YOUTUBE_SIGN_IN=on` (plan 104).
9. **Email.** A person can fill in the sign-up form, but cannot confirm the address or sign in
   with a password until the app can send email. Emails go out through Amazon (plan 110), and
   plan 110 lists six steps at Amazon for the founder. Their order matters here: the topic's
   name (`EMAIL_AWS_REPORTS_TOPIC`) goes into the settings group and the website is started
   again **before** the website's address is subscribed to the topic (plan 110, step 5), or the
   website refuses Amazon's confirmation. The other five `EMAIL_...` settings follow, and the
   website and the helper are started once more.
10. **The founder's admin account.** A new database has no admin, and the test accounts are
    never created online. After step 9: the founder signs up, confirms the email, one line is
    added to the database's `admins` table for that account (from Render's own shell, since the
    database is closed to the internet), and the founder sets up the six-digit code at
    `/admin/secure`. Until then nobody can handle a report or use the admin pages.
11. **An outside watcher** that asks `/api/health` every few minutes and tells the founder when
    it says "not healthy" or nothing at all.
12. **The own address. Done on 10 December 2026, before steps 3 to 11, because the founder asked
    for it at once** ("Yes, connect it"). That is the better order too: no outside company was
    ever given the onrender.com address, so none has to be told a second one. What was done:
    creatorblvd.com was added to the website in Render (Settings, "Custom Domains"; Render
    added www.creatorblvd.com by itself and sends it on to creatorblvd.com); two records were
    entered at Cloudflare, `creatorblvd.com` and `www`, both pointing at
    `creatorblvd.onrender.com` and both set to "DNS only" (the grey cloud), which is what Render
    needs to make the security certificates; Render accepted both names; the two address lines
    in `render.yaml` were changed. Because "Auto Sync" is off, the change was then brought in by
    hand (the Blueprint's "Manual Sync") and the website and the helper were started again.
    The two own addresses cost nothing: Render's free workspace plan includes two, and VoteApp
    uses none of them (its address is handled at Cloudflare).
    Left as it is: the onrender.com name still opens the website (Render's switch "Render
    Subdomain" is on). Signing in works only at creatorblvd.com. The switch can be turned off
    once everything else runs; the records at Cloudflare keep working without it.

## What is not built, and why

1. **Nothing is created at Render.** It costs money each month; the founder confirms it at the
   moment it happens.
2. **Two helpers run side by side for a minute or more at each new version.** Render starts the
   new one, and 60 seconds later asks the old one to stop; the old one may then take up to 120
   more seconds to finish the round it is in. The helper's money steps take locks in the
   database, but two helpers at once were never tried in the middle of a payment. With Stripe's
   test keys no real money can go wrong. **It must be settled before live keys:** the simplest
   way is one lock the helper holds while it runs, so a second helper waits. Not built now
   because it changes the program that moves money and deserves its own plan and checks.
3. **Two call-quality parts side by side at a new version of that part.** Both would enter a
   running call under the same name, and each entry pushes the other one out, until the old one
   stops. The record of that call's connection can then have gaps, and a call without a clear
   record goes to the host. Render has no setting that stops the old one first. So a new
   version of the call-quality part is started only while no call is running. That part
   changes rarely (8 file changes in two weeks).
4. **Live payments.** The app refuses a live Stripe key unless `ALLOW_LIVE_STRIPE=yes` is set.
   That, a company, and a live Stripe account come first.
5. **The phone apps.** They are built to talk to one server address. Builds that talk to the
   online address, and real notices from the store builds, are a step of their own
   (plan 45). The website works on a phone's browser meanwhile.
6. **The Privacy Policy's blank for the hosting company.** It becomes Render, in Ohio, in a new
   dated version after the lawyer's look (docs/for-the-lawyer.md, section 65).
7. **A practice restore of the database.** Render keeps backups of a paid database for 3 days on
   the free workspace plan. Restoring one should be tried once before real customers.
8. **The picture checker.** While it checks a photo the helper needs about 250 MB more, which
   does not fit in 512 MB. Only projects use it, and projects are switched off. Before projects
   are switched on, the helper moves to the next size ($25).
9. **Not measured:** a photo upload on the website, the call-quality part inside a real call,
   and a real Render machine (a Mac and a Linux server use memory a little differently). Step 5
   looks at Render's own graphs.
10. **Whose address the app sees.** Behind Render every visitor comes through Render's own
   machines. The limits on sign-in attempts count by address, so on the first day it must be
   checked that the app sees each visitor's own address and not Render's.

## Which points are the builder's, not the founder's

The founder chose Render, four separate parts, and the smallest sizes. Everything else is the
builder's choice and can be changed:

- Ohio; the names of the parts and the onrender.com address; Postgres 16; Node 24.24.0;
- no way into the database from the internet;
- new versions by hand, not at every change;
- the memory limits (256 MB and 160 MB) and the 120 seconds for the helper;
- the sign-in page as Render's "is it up" question;
- two settings groups, so the call-quality part gets only its own secret, and its way to the
  website inside Render;
- starting with the test keys of this computer (Stripe's sandbox, the LiveKit project used for
  building);
- the order of the steps above.

## How it was checked (10 December 2026)

- `render.yaml` passes Render's published rules for this file
  (`https://render.com/schema/render.yaml.json`), and the same checker refuses four copies broken
  on purpose (a size that does not exist, `off` without quotes, the storage as text, an unknown
  field).
- Every command in the file was run on the builder's Mac the same day: installing and building
  the website, bringing an empty database up to date (119 steps), starting the website, starting
  the helper, building and starting the call-quality part.
- The website was built once with no outside key at all, as Render's first build will be.
- Not checked: Render itself reading the file. That happens in step 2, where Render shows what
  it will create before anything is confirmed.

## What the second reviewer found (10 December 2026)

Astra read the file and this plan against the code and Render's pages. It found no command that
would fail, and the cost of $27.30 a month checked out. Taken from its findings: step 4 (saving
the keys does not start the programs again), step 6 (LiveKit's messages), the second half of
step 8 (a host must prove a channel), step 10 (no admin in a new database), the support address
in step 3, "Auto Sync" in step 2, the call-quality part reaching the website inside Render
instead of over the internet, and three sentences that said more than is true (about the memory
limit, about signing up by email, and about how long two helpers overlap). Nothing was left out.

## What CodeRabbit found (pull request 354, 10 December 2026)

Seven points, all about the order of the steps, none about a command. All taken: the rule
that the programs are started again after every change of a setting; Stripe's two secrets going
into the settings group (step 7); Amazon's topic set before the subscription (step 9); the
change to an own domain brought in by hand because "Auto Sync" is off (step 12); LiveKit's
address following the name Render really gives (step 6); the heading of the lawyer's section 65
saying what is decided today; and two call-quality parts side by side, which is written down
under "What is not built" with a rule for when to start a new version, not built around.
