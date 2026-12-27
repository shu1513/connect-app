# Plan 183: the Hosting page as rows that open in place

Built on 27 December 2026, for the website and the phone apps.

## What the founder asked (27 December 2026)

> "right now on the hosting page it looks like something like these (see picture). it is a lot of stuff cramped
> into one thing. also we already have the step 1 step 2 step 3 sign up process. maybe we remove it?"

He was shown a first picture: a short list where every row leads to a page of its own. His answer: "I don't know
about this layout. seems that each thing takes me to a different page." A second picture showed ONE page whose
rows open where they stand. About its row "My project" he asked: "I thought we turned that thing off". Then:

> "Build it. One page, rows open in place, no box, no "My project" row"

## What is his, and what is mine

His:

1. One page. Nothing on it leads to a small page of its own.
2. Each part is a row. A press opens it in place; a second press closes it.
3. No "Getting started" box. The three steps live on `/start` (plan 181).
4. No "My project" row.

Mine (he has not ruled on these; each is easy to change):

- **Three small groups of rows**: her page (profile, accounts, intro video, photo), her money (getting paid,
  membership), her rules (cancelling, who can ask).
- **A few grey words on a closed row** that say what is set now: "$20.00 for 15 minutes", "YouTube", "Until 1 hour
  before the start", "Anyone" or "ID confirmed only". Two new words: "Anyone", "ID confirmed only".
- **Where her page stands is at the top**, not inside a row that may be closed: her page's address with "Share my
  link", or the sentence that it is not public yet, declined, suspended or hidden.
- **One green button for the step she is on**, in the place of the box, and nothing once she is done. Maya has a
  profile but no hours yet: the button reads "Set up my profile" and leads to `/start`, which puts her on the
  right screen. Maya has all of that but has not verified: the button reads "Verify who I am and set up payouts"
  (the step's own name), with the small line about the Identity Check Notice under it.
- **A part she just saved in comes back open**, with its sentence inside it. Maya saves her cancelling rule: the
  page returns with "Customers can cancel for free" open and "Your cancelling rule was saved…" in it. The same
  after connecting an account, after Stripe's form ("Getting paid") and after a membership change.
- **A link that names a part opens that part**: "Earnings" on Home (`/host#paid`), and the links in emails already
  sent that end in `#membership`.
- **Two plain links at the foot**: "Requests for calls" and "Test my connection". Home shows the way to the full
  list of requests only while more wait than it shows, so that link stays here.

## "My project"

The row is not drawn. Projects are switched off for everyone (`site_switches.projects`, default "off"), and the
row was only ever drawn for a host it is switched on for. The code that would draw it for such a host stays, as a
row like the others, so that nothing breaks if the switch is ever turned on.

## The phone apps

The Hosting screen is the same short list: no "Getting started" card, the one green button, her page's address
with "Share my link" at the top. Rows that open in place: her profile, her accounts, her photo, her two rules.
Rows that lead to the screen the app already has: "Getting paid: my payout account", "My earnings", "Requests for
calls", "Available hours". The apps still say nothing about memberships or projects (the stores' rule).

The server sends one new value for the apps (`rules.verified.value`: "Anyone" or "ID confirmed only"). An
installed copy of the app from before keeps working: everything it reads is still sent.

## What is not built, and why

- **No grey words on "Getting paid" and "Membership".** What would stand there ("Ready", "On") needs words he has
  not seen, and a wrong short word about money is worse than none.
- **No price on the apps' "My host profile" row.** The website's row says "$20.00 for 15 minutes"; the server does
  not send the apps such a line yet, and the open row shows her name, address and country as before.
- **No link to "Available hours" on the website's Hosting page.** Home's line for a host has it. The apps keep
  their row, because the app's home screen has no such line.
- **The two new words are English only** until the next round of translations, which he starts by saying
  "translate".
- **The three steps themselves are untouched.** `/start` and the sign-up pages look as before.

## How it was checked

- The website's tests and the apps' tests, the type checks and the style checks.
- The apps' screen on the iPhone simulator and on the Android test phone: the list, a row opened, a rule saved.
- The real page in a browser, at a computer's and a phone's width, on a private copy of the database: a finished
  host (every row closed), a row opened and closed, a rule saved (the part comes back open with its sentence),
  "Earnings" on Home (opens "Getting paid"), a host who still has to verify (the green button).
- The check scripts that read the Hosting page: `two-steps-check`, `journey-check`, `hosting-browser-check`
  (brought in line with the new page), and the others that open it.
- Astra's check of the code, and CodeRabbit's on the pull request.
