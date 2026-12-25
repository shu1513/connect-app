# Plan 175: her hours go live by themselves when Stripe approves her

**The founder, 24 December 2026**, looking at pictures of the payout setup: "Stripe needs a few days to get everything
sorted right? during this time I think that the host should be able to select their available hours and those hours
would be listed as soon as the Stripe thing passes". And: "probably the host should get an email too so the host knows
that everything is live now." Asked whether to build it: "Yes, build it".

**Built on 24 December 2026.** Nothing changes on a screen, on the website or in the phone apps.

## Today

Maya sends her host profile, sets her hours and presses "Set up payouts". Stripe checks her, usually within minutes,
sometimes longer when it wants a document. While it does, her hours are saved, but her page says she takes no calls
and she is not among "Hosts to explore".

The app learned of Stripe's yes in one way only: Maya opened her Hosting page on the website, or the payout screen in
the phone app, and the page asked Stripe. If she set her hours on Monday and Stripe said yes on Tuesday, her hours
stayed dark until she happened to look again. Nobody told her.

## The change

- **The always-on helper asks Stripe by itself** about every host who has a payout account that is not ready yet. The
  answer is written down by the same step as always, so from that moment her page takes calls and she is among "Hosts
  to explore". *(The founder's wish. How it is done: mine, checked with Astra.)*
- **How often.** Every 5 minutes in the first week after she last worked on her payout setup (pressed "Set up payouts"
  or "Continue payout setup"), once an hour up to a month, once a day after that. So a host who is waiting for Stripe
  is live within about five minutes of its yes, and one who started the form and never came back costs one question a
  day. One round asks about 25 hosts at most, the one asked longest ago first. *(The numbers are mine; Astra proposed
  the three steps. The founder was told "five minutes".)*
- **One email, when it is news.** If the helper is the first to learn that her account is ready, she gets one email.
  If she read "Your payout account is ready" on a screen of hers first (the page Stripe sends her back to, her Hosting
  page, the app's payout screen), she gets none. *(The email is the founder's. That it is skipped when she has read it
  herself: mine, with Astra.)*
- **One email for one account, ever.** The first time an account is found ready is marked on it, in the same database
  step that writes the email. An account that Stripe later holds back and approves again brings no second email. A
  host who changes her country gets a new account, and that one can bring its own email. Accounts that were ready
  before this part are marked as such, so nobody who is already live is written to.
- **The email only says what is true.** It is held back at sending when the account is no longer hers, when Stripe has
  taken its yes back, or when her account here is closed.

## The email

Subject: **You can now receive payments**

When her page can be found, takes calls, and has hours open to everyone:

> Hi Maya,
>
> You can now receive payments. Your available hours are now live.
>
> (the web address of her page)

Otherwise (no hours yet, hours for members only, her page not live, or paused):

> Hi Maya,
>
> You can now receive payments.
>
> (the web address of her Hosting page)

*(The founder, shown my wording "Your payout account is ready.", 24 December 2026: "how about \"You can not receive payments.\"", read as "now". The subject line follows his sentence; the sentence about her hours is mine.)* It is an email about her own account, not an
advertisement: it carries no postal address and no way to stop it, and it goes to hosts in every country. That is a
question for the lawyer (docs/for-the-lawyer.md, section 122).

## How it is built

- `src/lib/payments/payouts-ready-rules.ts`: how often, the email's label and its words. No database.
- `src/lib/payments/payouts-ready-round.ts`: the helper's round, the writing of the email, and the last look before
  it is sent.
- `src/lib/payments/hosts.ts`: `refreshPayoutsReady` marks the first time an account is found ready
  (`host_settings.payouts_ready_first_at`) and, for the helper, writes the email in that step. Pressing "Set up
  payouts" writes the moment she worked on her setup (`host_settings.payout_setup_at`).
- `worker/closer.ts`: a loop of its own, about once a minute, so that asking Stripe never delays closing a room or
  the money work.
- `src/lib/profiles/country-change.ts`, `move.ts`: a new account starts unmarked; an account she switches to by a
  move is marked at once (she is on the screen).
- `drizzle/0156_payouts_ready_by_itself.sql`: the two columns, and the mark on accounts that are ready today.
- `scripts/payouts-ready-check.ts`: the real check, with test accounts at Stripe.

## What is not built, and why (kept up to date)

- **Stripe telling us, instead of us asking.** Stripe can send a message when an account changes. For our kind of
  account that is a second kind of message, which the app's inbox for Stripe's messages does not read today. Asking
  every five minutes gives the founder's "as soon as" without it. It needs: a second message address set up at
  Stripe, and the inbox taught to read that kind.
- **Looking again at hosts who are already ready.** Stripe can hold back an account it approved earlier. The app
  learns of that when she opens her Hosting page, and before any money is moved; until then her page still takes
  requests. Astra proposed that the helper look at ready accounts every few hours too. Left out: it is more than the
  founder asked for, and no money can go wrong (every step that moves money asks Stripe first). It needs: the
  founder's yes.
- **A notification on her phone.** The founder asked for an email. The phone app's payout screen shows "ready" when
  she opens it, as before. A notification would need a new kind in both apps. It needs: the founder's yes.
- **Two helpers at once.** Both would ask Stripe about the same hosts; the answers are the same and the email is
  still written once. No lock was added.
- **A look of hers that crosses the helper's, in the same second** (Astra's point on the code). Maya's Hosting page
  asks Stripe a moment before its yes; the helper asks a moment after, writes "ready" and her email; then her page's
  older "not ready" is written over it. Her email is held back, and no second one is written. The helper finds her
  ready again within five minutes, so her hours are live; she only misses the email. Left as it is: it takes two
  looks within the same second at the very moment Stripe decides, and guarding it would put a new condition on
  writing down a "not ready", which matters more than one email.
- **A money step that finds the account ready first** (Astra's point on the code). The steps that move money ask
  Stripe too, and would mark the account without an email. Left as it is: such a step runs only for a host who has
  earnings, members or a project, and she has those only after her account was found ready once.
