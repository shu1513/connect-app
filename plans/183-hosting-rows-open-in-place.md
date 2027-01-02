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
- **Three plain links at the foot**: "Requests for calls", "Available hours" and "Test my connection". Home shows
  the way to the full list of requests only while more wait than it shows, and its line for a host only once her
  page is approved, so both links stay here.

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

## What Astra's check found (27 December 2026)

No serious fault, eleven smaller points. Taken:

- A host whom neither the green button nor Home leads to her hours had no way there: "Available hours" is back, as
  a plain link at the foot.
- The sentence for an ID check that gave an age under 18 was hidden while the account is paused, and for someone
  with no profile: it shows again, on the website and in the apps.
- "Anyone" was wrong for a host from the days of a price of zero, whom only ID-confirmed people can ask: her row
  says "ID confirmed only".
- Back from Stripe's payout form, "Getting paid" said how her account stands twice: the part now comes back open
  and says it once. A refused press on "Set up payouts", and the way back from an earlier payout account, come
  back to "Getting paid" too.
- The apps: where no network's sign-in is switched on, the server no longer sends a missing account as something
  to do (the button led to a screen that could do nothing). A server from before "Share my link" still gets her
  page's address shown.
- The check scripts: `journey-check` now knows which button to expect, and `hosting-browser-check` presses the row
  with the mouse and looks whether the part is in sight.

Not taken, and why:

- **An app that talks to a server from before plan 176 shows no button.** No such server exists any more: the
  server is always brought online before a new copy of the app goes out.
- **A real sentence of hers can be shown in another row by changing the address by hand.** Nobody can make up a
  sentence that way (it is signed), and she can only move her own; the photo part has worked like this since
  plan 35.
- **Connecting YouTube from "My intro video" comes back to her accounts, with the video part closed.** YouTube
  sign-in is switched off; to be looked at when it is switched on.

## 1 January 2027: her photo left this page's rows (the founder's decision)

The founder: "My photo" should not be a row of its own; a large round picture with a way to change it, as on
other apps. Asked whether it belongs on the Hosting page too, he chose: **"My account only."**

- **The Account page** shows the person's photo (or their letter) as a round picture at the top, with a small
  camera on it. Pressing it opens, right under it, the same choices as before: a photo from a connected account,
  "Remove", the upload. There is no heading "My photo" any more.
- **The Hosting page** has no row "My photo". It shows the same picture above "Hosting", without a camera; pressing
  it opens the Account page with the choices open.
- Every photo step on the website leads back to the Account page (or to `/start` when pressed there). Unlinking an
  account that takes her photo with it sends her to the Account page's photo.
- **The phone apps** do the same: a photo with a camera at the top of Account, a plain photo above "Hosting"; both
  open the photo screen that was there before.

Not taken, and why:

- **The apps' older photo screen under Hosting (`/hosting/photo`) stays.** Installed copies and the unlink step
  open it; it is the same screen.
- **The name under the picture.** The Account page's picture takes its letter from her host name, the apps' from
  her account name. The founder decided the same day that there will be one name only; that is its own change.

