# Plan 181: steps 2 and 3 on pages of their own

A plan only. Nothing here is built until the founder says so.

## What the founder asked (26 December 2026)

> "right now after the person do the email verification during the sign up page, they click on a link. that link
> takes them to the host page. so I want that to change. instead of that link take them to hosting page, they
> should take them back to this very page but on step 2 right? so step 2 gets its own fill in your profile info
> plus linking handles, set your price and hours yes? with a simpler UI? the host page is a disaster really with
> too many things cramped on it"

He was shown a picture of step 2 as four short screens and step 3 as one, and answered:

1. "every time I fill in something and click "continue" to the next screen, there is no way to go back to edit
   the previous screen." Every screen after the first gets a way back.
2. "instead of "language I can hold a call in", how about "Language I speak"". Drawn as "Languages I speak",
   because she may pick up to five.
3. "why do we have a check box here?" and "I thought we should avoid these check box things if possible and have
   everything in the implicit agreement." No tick for the Host Agreement: one line beside the button.
4. "for "My page's address" I don't know if we should have it. it sort of just an extra effort for the user.
   should we just automatically assign them something? what do you and astra think about this". **Not decided
   yet.** This plan proposes an answer (below): the field stays, already filled in for her.

## Today

Plan 180 put three large steps beside the sign-up pages: "Create my account", "Set up my profile", "Verify who I
am and set up payouts". After she confirms her email she lands on the Hosting page (`/host`), where everything
stands on one long page: "Getting started", one form with eight things to fill in (name, page address, about me,
languages, price, country, private person or business, a tick for the Host Agreement), then her accounts, her
hours on another page, her rules, her members and more.

## The change

### One new address, `/start`

Maya presses "Start" on "Become a host". She signs up and confirms her email as today. The link in her email, and
"Start" for someone already signed in who has not finished, now lead to **`/start`**, not to the Hosting page.
(The address says "start", like the button, and has no "host" in it.)

`/start` always looks the same: the three large steps at the left (above the card on a phone), and one small
card at the right with the screen she is on. Nothing else is on the page: no menu of hosting things, no rules, no
members.

Which screen she sees is worked out from what she has already done, so she can close the page and come back
later and is put where she left off:

| She has | She sees |
| --- | --- |
| no profile yet | "Set up my profile", then "My price" |
| a profile, no available hours | "My available hours" |
| hours, no connected account that counts | "Connect and verify my accounts" |
| all of step 2, step 3 still open | "Verify who I am and set up payouts" |
| everything | the Hosting page (`/start` forwards there) |

**Her hours right after her price, her account last** (the founder, 27 December 2026: "selecting prices and
selecting available hours should be right next to each other"). Until then "Connect one account" stood between
the two. The order is now: her profile, her price, her hours, one account, then step 3. Her page goes live by
itself when one account counts, as before: for someone who connects her first account on these screens that is
now with her hours already in. (Someone who connected one as a customer before is live when her profile is made,
before her hours, as before.) The Hosting page's one
green button and the apps' guided way after a new profile follow the same order (apps: her hours, then her
accounts, then the Hosting screen).

**The heading, the small "i" and "My page is ready to share"** (the founder, 27 December 2026: "Build all four"; these are
three of the four, her photo after connecting an account is the fourth and comes on its own).

- The account screen is headed "Connect and verify my accounts", with one line under it: "So your followers know
  it's really you." Both are the founder's own words (28 December 2026). Before that day it read "Connect one of
  my accounts" and "This helps your followers know it's really you.", which were mine: he had first proposed
  "Connect and verify my socials", and I had left out "verify" (step 3's word) and "socials" (said nowhere else).
- Beside "How do you offer paid calls?" stands a small "i". Pressed, it opens two lines in place and greys out
  nothing: "EU rules require us to tell customers how you offer paid calls." and "You can be a business even if
  you work alone." On "My price", in the box on the Hosting page, and in the apps.
- "My page is ready to share" is the last screen of step 2: her page's address, which is the link to her page (as
  a customer sees it, in a new tab), "Share my link" (the Hosting page's own button), and "Continue" to step 3.
  (Until 28 December 2026 it was headed "My page is live" and had a button "Look at my page": see below.) She comes
  to it from "Continue" on the account screen, and from "Continue" on her hours when she has an account already.
  (A sign-in that connected an account leads back to the account screen, where her photo now is: see below.) "Back" leads to her accounts. Only for a page that is open to
  everyone: asked for it before that (or with her page hidden) she gets the screen she is on. It is never where
  `/start` opens by itself: someone who comes back later lands on step 3, as before.
- Apps: the "i" is the same. On the guided way after a new profile, the accounts screen is headed "Connect and
  verify my accounts" with the line while she has no account, and its "Continue" (and the hours screen's, when
  nothing is missing) leads to a screen "My page is ready to share" where her page is open to everyone: its address,
  which is the link to her page inside the app, "Share my link" (the phone's own share sheet), "Continue" to the
  Hosting screen. An account is still connected on the website only, so in the apps she reaches that screen
  only if she has connected one there, or had one as a customer.
- **The link screen, changed on 28 December 2026.** The founder, looking at pictures of it: "My page is live" is
  "not a good way of saying it"; "instead of 'Look at my page' I think somehow making the link clickable is
  better"; and on her own page, signed in, "a 'Share my link now' on the one pager (maybe as a sticky)". He asked
  for my view and Astra's, and said "Yes, build them" to this:
  - The heading is "My page is ready to share" (Astra's pick of five, and mine: it says what comes next and does
    not sound as if she could already take paid calls; step 3 is still open). **Since 29 December 2026 it is
    "My page is ready:"**, the founder's own words, with the heading and the address in the middle of the card and
    the address blue ("so the user would know that it is clickable"). I had leaned to keeping the address on the
    left; he chose the middle, and asked for the heading in the middle too. It is the one blue link of the app
    (every other link is black on an orange line; in the apps orange): told to him, and he kept it. The apps
    show the same, in a lighter blue on a dark screen. The mouse already became a hand over the address.
- **Step 3's screen, tidied on 29 December 2026.** The founder, looking at the screen after "Continue": "I feel
  that the formatting could look better? for the computer one", and whether "Do this later" should read
  "(Complete this later)". The button and its agreement line stood on the left while "Do this later" stood in
  the middle. Now the button is as wide as the card, like "Continue" on the screens before, and the agreement
  line stands in the middle under it. The words stay "Do this later": he chose that of two pictures (my view:
  "Complete" sounds as if she had begun, and brackets on a link look like a slip). The heading stays on the
  left. The apps are not changed: their buttons already span the screen.
  - The address is the link, underlined, in a tab of its own on the website, so the screen with "Continue" is
    still there; in the apps it opens her page inside the app. The button "Look at my page" is gone, and so is
    its word (`screens.look`). The address is no longer picked whole by one press; "Share my link" copies it.
  - Her own page (`/@name`) shows "Share my link" to her alone, beside her name (the founder, after the first
    picture, which had it on a line of its own under her accounts: "next to the name instead of on its own
    line"). Where name and button do not fit side by side the button goes under the name: on a phone that is so
    for nearly every name, because her photo stands in the same row. Not held to the foot of the screen: there
    it would lie over the booking buttons of a phone (Astra's point, and mine; he had said "maybe"). Only while
    her page is open to everyone, hidden-from-search included: the link to a hidden page opens for nobody but
    her members. In the apps her own page has the same small button in the same place, and the small "Share" at
    the foot stays for visitors only.
- Not built: a longer "i" that also says what a host who is a business owes her customers (lawyer file, section
  132); "(most common)" beside "Privately"; another wording of the question itself. The words of the "i" and of
  the new screen are English until the founder says "translate".

**Her photo after connecting an account** (the founder, 27 December 2026: "so after the host links a social, then
the profile picture thing appears. (before linking at least 1 social, maybe not have that profile picture thing
appear)"; the fourth of "Build all four").

- Before she has an account, the account screen has nothing about a photo.
- After a sign-in she is back on "Connect and verify my accounts" (before this change: straight on to "My page is
  live"). The screen now shows her account, her photo's place, and "Continue".
- With no photo yet: her letter beside one button for each connected account that can give a photo ("Use my
  Instagram photo", "Use my YouTube photo", "Use my TikTok photo"), so one press gives her a photo, and a small
  "Upload a photo" that opens in place. With a photo: the photo and a small "Change photo", which opens the same
  ways in place. Each comes back to this screen.
- **Built but switched off: the photo by itself.** The founder had agreed that the picture should come by itself
  when she connects Instagram or YouTube, with no press. It is built (`photo-after-connect.ts`) and stays off
  (`PHOTO_AFTER_CONNECT`), because Astra's check found it would make two things we tell people untrue: the line
  under the sign-in button says we read the account's number and name "and nothing else", and the Privacy
  Policy says we fetch the picture "when you choose to use the account's profile picture as your photo". To
  switch it on, both texts have to change first (a new version of the Privacy Policy), and three smaller points
  in the code are still open (they stand at the top of that file). The founder decides; lawyer file, section 133.
- Apps: an account is connected on the website only. On the guided accounts screen, once she has an account,
  the app shows her photo (or her letter) with "Change photo", which opens the app's own photo screen. The
  screen reads again when she comes back to the app from the browser.
- Not built: TikTok's picture by itself, even when the switch is on (Connect keeps no key from TikTok, so its
  picture needs a sign-in of its own); the same for someone with no host profile; a sentence saying where the
  picture came from; "Remove" on this screen (it is on her Hosting page and her Account page).

What she has is read afresh after every save, so a screen is never shown twice by mistake. Someone who connected
an account as a customer before (plan 129) has one already: her page goes live when her profile is made, and
`/start` shows her hours next.

**Who never sees these screens** (Astra's check). `/start` is for someone signed in whose account is open and not
paused, as the Hosting page's own steps are. It forwards to the Hosting page, which says what is the matter, for:
a profile that was declined or suspended; an ID check that gave an age under 18; a host who is in the middle of a
change of country (plan 83). A person whose account is paused is sent to the page about the pause, as everywhere;
the Hosting page forwards to `/start` only a person `/start` would show a screen to, so nobody is sent back and
forth. If Instagram, YouTube and TikTok sign-in are all switched off, "Connect one account" has nothing to
offer: `/start` forwards to the Hosting page (since the new order: once her hours are in, which she sets on
`/start` either way).

"Start" on "Become a host" today counts every page that is live as finished. A page can be live with no hours
and no payouts: for her the button reads "Continue setup" and leads to `/start`.

### The screens

**Step 2, "Set up my profile".** Display name (filled in with her account's name), "My page's address" (already
filled in, see below), "About me", "Languages I speak". Button "Continue".

**Step 2, "My price".** Price per 15 minutes; "Where are you based?" (her country, guessed as today); "Do you
offer calls as a business, or as a private person?". Under them one line: *By pressing "Continue" you agree to
the Host Agreement.* (the name is a link to exactly the version in effect). Button "Continue". This is the moment
her profile is made, with what she typed on both screens. Someone who connected accounts as a customer before
keeps the one line there is today, that these accounts will show on her page: the Privacy Policy promises it.

**Step 2, "Connect one account".** Three buttons: "Connect my Instagram", "Connect my YouTube", "Connect my
TikTok" (only those that are switched on, as today). She signs in there and comes back to `/start`, which now
shows the next screen. If the sign-in did not work, she is back on this screen with the sentence that says why.
The line that her newest videos are shown on her page stays where an account is connected: the Host Agreement
promises she is told.

**Step 2, "My available hours".** The week calendar she paints on (the one of plan 94), with "My time zone"
above it (the one found when she signed up; changing it saves by itself, as on the hours page today). Button
"Continue" saves what she painted; with hours saved and nothing changed it simply leads on. Call lengths, breaks, notice and time off keep their starting values; she
changes them later on the Hosting page.

**Step 3, "Verify who I am and set up payouts".** The one button of plan 176 ("Confirm my ID and set up
payouts"), with its one line about the Identity Check Notice. Under it the link "Do this later", which leads to
her Hosting page. Requests already reach her before this step, as plan 176 decided.

No screen has a sentence that explains a rule (the founder's standing rule: no explaining text).

### Going back

Each screen after the first has "‹ Back" at the top.

- Between "Set up my profile" and "My price", before her profile is made, going back and forth keeps what she
  typed: the two screens are one form, shown one part at a time. What she typed is also kept in the browser
  while the tab is open, so a reload does not empty it. If she closes the tab before "My price" is sent, the
  first screen's answers are gone: nothing is stored on the server before her profile is made.
- Once her profile is made, "Back" shows the same two screens filled in with what is saved, and "Continue" saves
  her changes: her name, text, languages, price and "business or private person" by the profile's own save. Her
  page's address and her country are not on these two screens any more (as built: not shown at all, they stand
  on her Hosting page, where her country is changed, plan 83). The line about the Host Agreement is not shown a
  second time: she has accepted.
- "Back" from "My available hours" shows "My price" (since 27 December 2026; before, "Connect one account").
- "Back" from "Connect and verify my accounts" shows "My available hours".
- "Back" from "My page is ready to share" and from step 3 shows "Connect and verify my accounts" with the account she
  connected and the buttons for the others ("My available hours" where no network's sign-in is switched on).

A step at the left stays words, never a button (plan 180).

### No tick for the Host Agreement

The tick "I have read and accept the Host Agreement." goes, on the website and in the phone apps. She accepts by
pressing the button, with the line beside it that names the button and links the version. What is stored is the
same as today: who, which version, when, on which occasion. The app checks as before that the version the form
showed is the one in effect.

There is a second tick of the same kind: the box on the Hosting page and in the apps for a host who has not yet
said "business or private person" or owes a newer agreement (plan 46), which can also accept an Identity Check
Notice she owes. It goes the same way: its button, with one line that names each document it accepts.

The Host Agreement says in 1.3: "You accept this agreement by ticking its box when you apply to host." That
would no longer be true. The version of 25 December 2026 has been online since 26 December, so the change needs
**a new version of the Host Agreement** whose 1.3 says she accepts by pressing the button beside the line that
names and links it. Nobody is written to about it (the founder's standing rule: no email about a changed
agreement); a host who accepted an earlier version meets the new one on the screen of plan 91 the next time she
opens the app.

**A phone app from before this** still draws its tick and sends "ticked" or "not ticked". The server keeps
refusing its form when the tick is not set; only a form that says it was sent by the button with the line is
taken without one.

### Her page's address: filled in for her (the founder, 26 December 2026: "do what you think is the best")

Today she types a "handle", and the form says "Choose carefully: only support can change it later." Astra found
that this sentence is not true: nobody can change a handle today, not support either.

Proposal: the field stays on the first screen, **already filled in** with an address made from her display name
that is free at that moment: small letters and numbers, words joined with "_" ("Maya Lopez" becomes
`maya_lopez`; if taken, `maya_lopez2`; a name with fewer than three plain letters gets none, and the field is
empty as today). She presses "Continue" and has done nothing extra; a creator known as "mayacooks" types that
instead. The sentence under the field goes. Everything else about an address stays as it is, and both legal
texts stay true (the Host Agreement's 2.4b and the Terms of Service's 4.5 say she chooses it herself).

**Is it taken?** (asked by the founder, 26 December 2026). The address the field starts with is one that is free
at that moment. If she types her own, "Continue" on this first screen asks the server whether it is free and
allowed, and a taken one is said right there, under the field, before she goes on to "My price". (Today the
check happens only when the whole form is sent; with two screens that would be one screen too late.) The check
when her profile is made stays as it is, for the rare case that someone else took the address in between: she is
then put back on the first screen with the same sentence.

**"Free" or "Taken" while she types** (the founder, 27 December 2026: he had expected a way to check beside the
field, and chose the word that shows by itself over a "Check" button). One word stands inside the field, at its
end: green "Free" or red "Taken". The server is asked about four tenths of a second after her last letter, and
once for the address the field starts with. Nothing shows for what is no address yet (too short, a space, a
sign): "Continue" says what is wrong with it. A name nobody may take ("admin", "host") reads "Taken". An answer
for an address she has typed over since is not shown. It is a help only: "Continue" still asks, and so does the
step that makes her profile. The same in the phone apps' form for a new host. Not built: suggestions for another
address when hers is taken (nobody asked, and the field already starts with a free one).

**What was looked at and dropped.**

- *No field at all, the address made for her and fixed.* Astra and the builder both advise against it: the
  creator known as "@mayacooks" gets `/h/maya_lopez2` for good.
- *No field, and she may change the address once later.* Sound, and the larger piece: every old address must be
  kept and forwarded, on the website, in the apps and in the links of emails already sent. A plan of its own if
  the founder wants it.
- *The address swapped for her connected account's name when her page first goes live* (this plan's first
  draft). Astra found it unsound: she and staff can already see the first address while her page waits; a
  YouTube channel without a public video counts for going live, but its name must stay hidden; and a page can go
  live by two ways (by itself, or staff's "Approve").

### The confirmation link, and the old address

- The link of "Start" for a visitor becomes `/signup?next=%2Fstart`. The three steps beside the sign-up pages
  show for this `next` (plan 180's rule, with the new address).
- A link someone still has with `next=%2Fhost` works as today and leads to the Hosting page; the Hosting page
  then sends a person with no profile on to `/start`.
- The Hosting page keeps "Getting started" for a host who has not finished: its buttons lead to `/start`. The
  form of eight things leaves the Hosting page; "My host profile" there shows only the profile of someone who
  has one.
- After Instagram, YouTube or TikTok, the way back leads to `/start` when the button was pressed there (the
  sign-in carries that with it), also when it failed and also when another account already counts. Every other
  way back stays as it is: the Hosting page, a customer's Account page, the photo pages.

## Parts

Each part is a pull request of its own, with its phone apps' part right after (Astra's advice, and the founder's
standing rule that the apps get everything).

1. **The pages**: `/start` with its screens, going back, the links that lead there, the address filled in,
   "Languages I speak", the Hosting page without the form. In the apps: after "Save" on the profile screen the
   app leads on to her accounts, then her hours (since 27 December 2026: her hours, then her accounts), then the
   one button of step 3, the screens it already has;
   "Languages I speak"; the address filled in.
2. **No tick**, on the website and in the apps, and the new Host Agreement version (1.3).

### Part 1 on the website, as built (26 December 2026)

Built as written above, with these differences and choices of mine (Fable's), for the founder to overrule:

- **The tick is still there in part 1.** "My price" ends with the tick box for the Host Agreement, as the old
  form did. It goes in part 2, together with the new version of the agreement that says how she accepts.
- **The language she reads the app in is ticked** to begin with under "Languages I speak" (she sees it named
  on the folded line and can change it). A list with nothing ticked would have stopped everyone at "Continue".
- **Less is said than on the old form** (the founder's standing rule: no explaining text). Not on `/start`:
  the opening sentence ("Fill this in to become a host. …"), the line under the address ("3 to 30 letters …
  only support can change it later", which was not true), the fee example under the price, the two lines under
  the country ("We guessed your country …" and the paragraph about payout countries and US dollars), the line
  under "business or private person", the explanations under the buttons that connect an account (at first "Instagram
  needs a Creator or Business account. Switching is free." stayed, because without it a personal account simply
  fails; the founder took it out on 28 December 2026 as "oddly placed": a try with a personal account comes back
  to the screen and says so), and the calendar's sentence that names her time zone (it stands right above, to choose). A country with
  a fee of its own still shows that fee when it is picked. All of this is in `docs/for-the-lawyer.md`, point 128.
- **After her profile is made, the two profile screens show neither her address nor her country.** Both stand
  on her Hosting page.
- **The hours screen** is wider than the other cards, so that seven days fit. Its own button reads "Continue"
  and shows once she has painted something, as "Save" does on the hours page; with hours saved and nothing
  changed a plain "Continue" stands under the calendar.
- **Step 3's screen** has the one button and "Do this later". A check that is under way, or with no tries left,
  shows the same line as on the Hosting page.
- **The Hosting page** sends someone with no profile to `/start` (not a paused account, which the Hosting page
  itself tells about the pause). The form she applied with is gone from it. Under "Set up my profile" in
  "Getting started" the links "My social media accounts" and "Available hours" lead to their screens on `/start`.
- **"Become a host"**: "Start" and "Continue host setup" lead to `/start`. A host whose page is live and who has
  no hours yet, or has step 3 open, reads "Continue host setup" too.
- **Where the sign-in comes back to** is kept in a small note of its own in her browser (a cookie only the
  server reads, sent only to the three return addresses), next to the note each network's sign-in already keeps.
  A press on any other page takes a left-over note away.
- **A page's address that is taken** is said under the field at "Continue" on the first screen, and checked
  again where her profile is made. While she types, `handleStand` (`src/lib/profiles/profiles.ts`) answers "free",
  "taken" or nothing: the website asks it through the server action `addressStand`, the apps through
  `POST /api/app/hosting/address`. It writes nothing. `suggestedHandle(name, count)` makes the address; `freeHandleFor(name)` tries
  "maya_lopez", then "maya_lopez2" up to "maya_lopez9", and leaves the field empty for a name that gives no
  allowed address (a name in another alphabet, a very short one).

**Checked.** All unit tests, the types and lint. Against the running app on a database made for checking:
`two-steps-check` (now makes Maya's profile by pressing the form on `/start` the way a browser without scripts
does, looks at every screen, and presses the one button of step 3 there: Stripe's test ID check starts),
`journey-check` (sign-up by "Start": the confirmation link leads to the welcome step that carries `/start`; the
Hosting page sends on; the address is filled in), `youtube-sign-in-check` (a sign-in started on `/start` comes
back to "Connect one account" with the sentence that says why it failed, both notes gone; a later press on the
Hosting page takes a left-over note away), `app-hosting-check`, `share-link-check`, and `accounts-check` as far
as it runs without the seeded founder account. By hand in the browser, at computer and phone width: a new
account through all five screens, an address someone has, back and forth with what was typed kept (also after a
reload), a change saved from the way back, hours painted and saved, the time zone changed.

**Not checked.** A sign-in that goes through at Google, Instagram or TikTok (their pages cannot be walked by a
script; the three share the one function that decides where she lands, which is unit-tested). Instagram's and
TikTok's buttons on `/start` (their sign-ins are not switched on for a test site; the code is the same line as
YouTube's). Other browsers than Chrome's engine, a real screen reader, and the two parts of `journey-check` and
`accounts-check` that need the seeded accounts.

**Astra's check of the code (gpt-6.3-astra, high; 26 December 2026).** Its verdict was "not sound", with ten
points. Nine were taken, one in part:

1. *A form left open while someone else signs in in the same browser could write to that other account.* Taken:
   every form of `/start` carries whose it is, and a step for another account writes nothing (as the hours' save
   already did). `two-steps-check` sends one person's form from another account.
2. *Anyone signed in could ask, without limit, whether an address is taken.* Taken in part: only the person the
   form was drawn for, with an open account and no profile, gets an answer. No limit on the number of tries was
   added: whether an address is taken is no secret (a taken one has a public page at `/h/…`, and the old form
   said the same when it was sent).
3. *The steps of `/start` did not ask again whether the page still has a screen for her.* Taken: a declined or
   suspended host, an age under 18, a move to another country or a finished host is sent to the Hosting page by
   every step too.
4. *The note "she came from `/start`" belonged to the browser, not to one sign-in.* Taken, the simple way: each
   network has a note of its own, sent only to that network's return address, so a sign-in at one network never
   takes another's. Two sign-ins at the same network in two tabs can still share one; the only effect is which of
   her own two pages she lands on.
5. *Someone with no profile whose ID check gave an age under 18 was sent back and forth for ever* between the
   Hosting page and `/start`. Taken: the Hosting page keeps her, and says under step 2 why nothing leads on.
6. *Saved hours on the screen asked for by its address stayed on that screen, and two "Continue" stood there.*
   Taken: a save leads on to her next screen, and while she has changed something only the calendar's own
   "Continue" (which saves) is shown.
7. *Two quick changes of the time zone could leave another one saved than the one shown.* Taken: every zone she
   picks is sent, in order, so the last one stands.
8. *What the tab kept of the form was read once and never again, and an address taken at the last moment brought
   her back to "My price", away from the field.* Taken: what the form writes is remembered too, it is forgotten
   on every screen once her profile is made, and a refused form comes back on the part with the field to put
   right.
9. *With no network's sign-in switched on, or a declined or suspended page, the links under "Set up my profile"
   led back to the Hosting page.* Taken: they then lead to her accounts and her hours on the old pages.
10. *`two-steps-check` failed with every sign-in switched off.* Taken.

After the fixes the same checks were run again (types, lint, all unit tests, `two-steps-check`, `journey-check`,
`youtube-sign-in-check`, `app-hosting-check`), and the hours screen was walked by hand once more.

**CodeRabbit's review (pull request 714, 26 December 2026).** Seven points, six taken:

1. *The buttons `/start` shares with the Hosting page (the sign-in at a network, and the one button of step 3)
   did not say whose they are.* Taken: they carry it too, and pressed from a tab drawn for another account they
   start nothing: no sign-in, no ID check, no agreement written down, no payout form.
2. *A payout form that could not be opened from `/start` said so on the Hosting page.* Taken: it says so where
   the button was pressed.
3. *A paused host's link "Available hours" led through `/start` to the page about the pause.* Taken: for a paused
   account the links lead to the old places.
4. *A refused price on the way back returned to the first part, away from the price.* Taken.
5. *Saving the time zone wrote her other calendar choices again, as they were read a moment before.* Taken: only
   the time zone is written.
6. *A sign-in that finishes the last thing still open lost its sentence* (for YouTube: that her new videos show as
   posts). Taken: the sentence goes along to the Hosting page.
7. *When a save of a profile that already exists is refused, her other changes on that form are not kept.* Not
   taken: such a refusal is rare (the browser checks the same limits first), the form has five short fields, and
   keeping a second draft would need its own rule for when it is forgotten.

### Part 1 in the phone apps, as built (26 December 2026)

- **Her page's address comes filled in.** The server sends a free address made from her name with the form
  (`form.handle.start`), and the field starts with it. An app from before this ignores it; a server from before
  this sends none, and the field starts empty.
- **"Continue" after a new profile.** The screen that said "Your host profile is saved" had one button, "Back to
  Hosting". After a NEW profile it now says "Continue", which leads to "My social media accounts", from there
  to "Available hours", and from there to the Hosting screen, where the one button of step 3 stands. Each stop
  only while her page still lacks it. On the hours screen "Continue" stands at the top, under "Your hours are
  saved." (a save brings the screen back up there), and only once hours are saved and nothing painted is unsaved.
  After a change to a profile that exists the button is "Back to Hosting", as before.
- **"Languages I speak"** came with the website's part: the apps read the same words.

**The builder's own choices.** The apps keep their one long form (the website has two small screens): splitting
it is a larger change to a form that older copies of the app also depend on. In the apps an account is still
connected on the website, so "My social media accounts" there says so in its one line, and "Continue" is always
offered on it. The Host Agreement tick stays until part 2.

**Checked.** The phone project's types, lint and all its tests (706, with new ones for the address and for where
"Continue" leads); `app-hosting-check` against a test site (the address offered is valid, made from her name and
free; none for a host). By hand on the iPhone simulator with a new account: the address filled in, "Languages I
speak", a profile made, "Continue" to the accounts, "Continue" to the hours, an hour added and saved, "Continue"
to the Hosting screen with the button of step 3.

**Not checked.** An Android phone; a screen reader; an app from before this against the new server by hand (the
check script reads the same answer an old app reads).

**Astra's check of the code (gpt-6.3-astra, high; 26 December 2026).** Its verdict was "not sound", with four
points, all taken:

1. *If the reading after a new profile failed, "Continue" went straight to the Hosting screen, past her accounts
   and hours; and a slow reading held back "Your host profile is saved".* She is now told at once; "Continue"
   waits until the screen knows how things stand, and a reading that failed can be tried again there.
2. *A profile that was made while the server's answer was lost showed the form for changing it, with no
   "Continue".* The reading that finds the new profile now leads to the same screen with "Continue".
3. *The rest of the app was told twice that she is a host now, and the second telling could undo the first.* Once.
4. *The check script's test of the offered address was too loose.* It now uses the app's own rule for an address,
   the suggestion made from her name, and the same comparison the database uses for "taken".

After the fixes: the phone project's types, lint and tests, `app-hosting-check`, and the walk on the simulator
once more with a second new account.

### Part 2 on the website, as built (26 December 2026)

- **"My price" on `/start`** has no tick. Right above "Continue" stands one line, 'By pressing "Continue" you
  agree to the Host Agreement.', with the agreement's name a link to the version in effect. It is the line
  sign-up already uses (`AgreementSentence`), with two new sentences in the area "host-terms" (`pressOne`,
  `pressTwo`). The form still carries the version it showed; a form that showed another version is refused as
  before.
- **The box on the Hosting page** (plan 46) has no tick either: above "Save" stands 'By pressing "Save" you agree
  to the Host Agreement.', or with "and the Identity Check Notice" when she owes both.
- **A new draft of the Host Agreement, 26 December 2026**: 1.3 says she accepts by pressing the form's button,
  beside the line that names and links the agreement. The draft of 25 December had been online, so this is a new
  file. Nobody is emailed. A host who accepted an earlier draft meets it on plan 91's screen.
- **What is stored** has not changed: who, which version, when, on which occasion.
- **The phone apps** keep their tick until their own part: the server still refuses an app's form whose box is
  not ticked, and still sends the apps the tick's sentence.

**My choices** (the founder said "do what you think is the best").

- The box's button keeps its word "Save"; the line above names it.
- The box's text lost "Please answer both below." and now ends "You accept both together below." where it said
  "The one tick below accepts both.": words that are true on the website (no tick) and in the apps (still a
  tick).
- The new 1.3 keeps one sentence for the apps' box ("Where our phone app shows a box for it, you accept by
  ticking that box."), so that it is true for copies of the app that people have not updated.
- The website's tick sentence for two documents (`tickTwo`) is gone: nothing draws it any more.

**Checked.** All unit tests, the types and lint. Against the running app on a database made for checking:
`two-steps-check` (no box to tick, the line names "Continue" and links the version in effect; a form that showed
an older version makes nothing; pressing "Continue" writes one line for the Host Agreement in that version, with
the occasion "host_application"), `agreements-check`, `journey-check`, `app-hosting-check`. By hand in a browser
at a phone's width: "My price" with the line and no box, a profile made by "Continue"; an existing host met
"We have updated the Host Agreement", accepted it, and answered the Hosting page's box with "Save" and no tick;
the new version's page shows the new 1.3.

**Not checked.** A screen reader.

**Astra's check of the code (gpt-6.3-astra, high; 26 December 2026).** Its verdict was "not sound": the normal
ways were right, with six points at the edges. All six taken, one in part:

1. *A `shown` field that is not quite right ("host-agreement@2026-12-26@junk", or one document with two
   versions) was still read as the version in effect.* It is read strictly now: such a part says nothing, and the
   form is refused. (This was so before the change too; with no tick, the field is all there is.)
2. *The box on the Hosting page, left open while another host signed in in the same browser, would accept for
   that other host.* The box now names the account it was drawn for, and answers only for it. Not taken: signing
   the account and the versions together on both forms. The server reads which version is in effect itself, so a
   signature would add nothing here.
3. *The check of a stale version did not look whether a yes was written.* It does now, and it looks for the
   sentence "These documents have changed…"; three more forms (no version, a version with something after it,
   two versions) are tried too.
4. *The check of the box let "Host Agreement and the" be left out.* It asks for the whole sentence, both links
   and both acceptances.
5. *The check of the line looked at neither where its link leads nor where it stands.* It does now; and the form
   for changing a profile is checked to have no such line.
6. *A test that says "the newest Host Agreement" still read the draft of 25 December.* It reads the newest.

After the fixes: all unit tests, the types and lint; `two-steps-check`, `agreements-check`, `journey-check`; and
`stand-in-check`, which could run after all once the database made for checking was given its seeded accounts:
the box with two documents, pressed by a paused host, with "Save" and no tick.

### Part 2 in the phone apps, as built (26 December 2026)

- **The server** sends the app one more sentence with the form, `form.pressWhole`: 'By pressing "{button}" you
  agree to the Host Agreement.', with a mark around each document's name and "{button}" where the app puts the
  words of its own button. (The app's button, not the server's idea of it: the line always names what she
  presses.)
- **The app's profile form**: the tick is gone. Under "Read the Host Agreement" stands 'By pressing "Create my
  host profile" you agree to the Host Agreement.', right above that button.
- **The app's box on the Hosting screen**: no tick; 'By pressing "Save" you agree to the Host Agreement.' above
  "Save".
- **What the app sends** is what it sent with the box ticked: `agreed: true` and the versions it showed.

**My choices.**

- No new field says "accepted by the button". The plan had one (`acceptedBy`); it would only repeat what the
  app says anyway, and the server could not check it. An app that drew the line sends `agreed: true`; the server
  judges the versions as before.
- **A copy of the app from before this** keeps its tick: it does not know the new sentence. **A new app with a
  server from before this** gets no such sentence and shows the tick, as before. The line is not used either
  when it does not name the button, or does not mark every document once: then the tick.
- The names in the app's line are no links, as beside the tick before: the link stands on the line above.
  (Changed on 27 December 2026, asked for by the founder: the name inside the line is the link now, and "Read
  the Host Agreement" above it is gone. `docs/module-record.md`, '"Business or private" in one short line'.)

**Checked.** The phone project's types, lint and tests (with new ones for the line); the website's types;
`app-hosting-check` (the sentence is sent, the tick's sentence too; an unticked form of an older app is still
refused). By hand on the iPhone simulator: the form with the line and no tick, a profile made by "Create my host
profile" (the acceptance written for the version of 26 December), and the box answered with "Save".

**Not checked.** An Android phone; a screen reader; a copy of the app from before this, by hand.

**Astra's check of the code (gpt-6.3-astra, high; 26 December 2026).** Its verdict was "not sound", with five
points. Four taken, two of them in part:

1. *(High) The app asks "Create your host profile?" before it sends. A new reading of the screen while that
   question was open could put another version of the agreement on the screen, and the second press then
   accepted that one.* The documents that stood on the screen at the first press now go with the question, and
   are what the second press sends. If they are no longer the ones in effect, the server refuses, as it always
   has, and she reads them again.
2. *A sentence with the button's place inside a mark would be drawn without the button's name.* Such a sentence
   is not used: the tick is drawn.
3. *Not taken: after a refusal, a second reading of the screen can overtake the first, and if it fails the old
   documents stay on the screen.* That was so before this change, and nothing wrong can be written: the server
   refuses a version that is not in effect, and she is told to read them again.
4. *A screen reader that jumps to the button heard only "Save".* The button now reads its word and then the
   line. Not taken: keeping the button from being pressed while the line is scrolled out of sight; the line
   stands right above it, as on the website.
5. *A document with no title would leave a gap in the line.* Such a line is not used. Taken there, and not by
   refusing the server's whole answer, which would take the Hosting screen away.

After the fixes: the phone project's types, lint and tests, and once more by hand on the simulator (the line, the
question, the profile made).

**CodeRabbit's review (pull request 717, 26 December 2026).** One point, taken: the button's place was counted in
the sentence's plain words joined together, so two halves of it on either side of a mark counted as one. It is
counted piece by piece now, as it is put in. (For pull requests 715 and 716 CodeRabbit was at its limit: I read
those changes myself and found nothing more.)

## How it is built

- `src/app/start/page.tsx`: reads the same facts as "Getting started" (`startFacts`, `startPlan`,
  `threeStepsSaid`), picks the screen (a plain function `startScreen(facts, asked)` with unit tests; `asked` is
  `?at=profile|price|account|hours|verify` from a "Back" link and is only honoured for a screen she has already
  reached), and draws `SitePage` with `StartSteps beside`.
- The two profile screens are one client component around one `<form>`: "Continue" on the first part checks its
  fields in the browser and shows the second; the form is sent once. Without the page's script both parts show
  under each other, and the form still works.
- `/start` has actions of its own (`src/app/start/actions.ts`): thin ones around the same rules
  (`createHostProfile`, `updateHostProfile`, the hours' save), which come back to `/start` on success and on a
  refusal. The Hosting page's actions keep leading to the Hosting page.
- Part 2: the actions read the agreement's shown version from the form without asking for a tick. The apps'
  door takes a form without a tick only when it says `acceptedBy: "button"`; a form from an older app is judged
  by its tick as today.
- `suggestedHandle(displayName, count)` in `handles.ts` (plain, tested): the address the field starts with;
  `freeHandleFor` in `profiles.ts` finds the first one nobody has.
- Accounts: the three existing sign-in starts, with "from `/start`" carried in what the sign-in remembers; one
  function says where a return leads. A customer's return and TikTok's photo return are not touched.
- Hours: the existing `HoursGrid` and its save. (As built: no `next` is needed. The calendar's save refreshes the
  page it stands on, and `/start` then shows the screen she has not done yet.)
- Step 3: the existing `AcceptSetup` and `HostIdNeeded`.
- Words: new ones in the area "hosting" ("My price", "Connect one account", "Languages I speak", the line by the
  button). The other 23 languages wait for the founder's "translate".
- Check scripts: `journey-check` follows the new path; `two-steps-check` expects the form's links on the Hosting
  page and is changed with part 1; `app-hosting-check` expects the refusal for a missing tick and is changed
  with part 2 (an older app's form is still refused, a new one is taken).

## Astra's check of the plan (gpt-6.3-astra, high; 26 December 2026)

"The separate pages are sound. The proposed handle swap is not sound as written." Taken: the swap is dropped
(see "Her page's address"); the two promises in the legal texts keep their lines; who never sees the screens;
"Continue setup" for a live page that is not finished; actions of `/start`'s own; a way on from the hours screen
without a change; the sign-in carries where it started; the second tick; older phone apps keep their tick; each
part its own pull request; the two check scripts. Not taken: nothing.

## Not built, and why

- **An address with no field, and changing it later.** See "What was looked at and dropped". Old links (in her
  Instagram bio, in emails already sent, in Google) would stop working unless every old address is kept and
  forwarded, on the website, in the apps and in unsubscribe links. It can be a plan of its own.
- **Keeping the first screen's answers on the server** before her profile is made: a half-made profile would
  need rules of its own. The browser keeps them while the tab is open.
- **The photo, the intro video, rules, membership, projects** on `/start`: they stay on the Hosting page. Step 2
  asks only for what her page needs to go live and be booked.
- **Steps at the left as links**: plan 180's decision. "Back" is the way.
- **A new name for `/become-a-host`**: waits for the founder's word. (Done on 28 December 2026: `/creators`,
  see plans/108-become-a-host-page.md, "The page's address is /creators".)
- **Translations** of the new words: on the founder's "translate".

## For the lawyer

Into `docs/for-the-lawyer.md` with the build:

- She now accepts the Host Agreement by pressing "Continue" beside one line that names the button and links the
  version, with no tick box. Is that enough in every country a host can be based in, or does any of them ask for
  a separate tick?
- The new version's 1.3 (how she accepts).
- The second tick (plan 46's box, which can also accept an Identity Check Notice she owes) becomes a button with
  one line that names each document.
