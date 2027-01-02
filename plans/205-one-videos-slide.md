# Plan 205: one switch, "Show my YouTube videos"

1 January 2027. Asked for by the founder, looking at the box of a linked YouTube channel on the Hosting page.

## What the founder asked for

The box had two switches: "Show my new YouTube videos on Creator Blvd" (plan 103: a host's new videos as posts)
and "Show my newest videos to hosts I book" (plan 166: a person's newest videos for the hosts they book). His
words:

> for this, I want to remove "Show my newest videos to hosts I book". instead one button "Show my Youtube videos"
> that does both of them. and it is by default on.

## What is built

1. **One switch, "Show my YouTube videos"**, beside a linked YouTube channel: on the Hosting page (a host), on the
   Account page (someone who does not host), and on the same two screens of the phone apps. The second switch and
   its label are gone.
2. **One press moves both.** For a host: her new videos as posts, and her newest videos for the hosts she books.
   For someone who does not host, only the second exists, so the press moves that.
3. **On by default** means: on from the moment a YouTube channel is linked. Posts already were (the founder's
   decision of 8 December 2026, plan 103). New: the newest videos for the hosts a person books are shown from
   that moment too, for a host and for a customer.

## The builder's choices (not the founder's words)

- **The switch stands "on" while either of the two is on.** So "off" always means that nothing is shown. (Two
  states can differ only for an account linked before this plan, or while the founder has posts switched off.)
- **Nothing stands under the switch** (the founder, the same day, looking at the first picture: "do we really
  need this?", then "Remove both"). The first build had two grey lines under it while it was on: the long one
  plan 103 had ("On. Your new YouTube videos appear on your Creator Blvd page by themselves ..."), and a new one,
  "Hosts you book see your newest YouTube videos." Both are gone, on the website and in the phone apps. The line
  about a channel that could not be read for days stays: it is a notice, not an explanation.
- **The sentence after linking** now names both: "... will now appear on your Creator Blvd page by themselves,
  and hosts you book see your newest videos. You can switch that off in Hosting, under the account." Where a
  host's videos are no posts (the founder has posts switched off): "Hosts you book now see your newest YouTube
  videos. You can switch that off in Hosting, under the account." A customer is shown no sentence after linking
  (as before); he finds the switch on, under the account. Nothing on his screen says that the hosts he books see
  the videos: only the Privacy Policy does (the founder was told this before he chose; lawyer file section 158).
- **A channel linked in place of another one** is shown from that moment, like a new one. The same channel linked
  again keeps the person's own choice, on or off.
- **A paused person can switch off, and can switch on only the videos for the hosts they book**; posts cannot be
  switched on while paused, as before.
- The new sentences are English only until the founder says "translate"; the other languages fall back to English
  for them.

## Not built, and why

- **Accounts linked before this plan are not changed.** Nobody real has linked a YouTube channel (the live site
  has the network sign-ins off, and there are no real users), so there is nobody to switch on. A test account
  linked earlier keeps what it had.
- **The phone apps' older addresses** (`/api/app/hosting/accounts/[id]/videos-on` and `videos-off`) are kept: an
  app from before this plan still presses them. The new app presses one address for the one switch.
- **Instagram and TikTok**: they have neither kind of videos yet, so they have no switch.

## What it changes in the agreements

The Privacy Policy's draft of 31 December 2026 said that a person's newest videos are shown "only if you switch
this on", on the ground of "Your consent, given by switching it on". Both are no longer true. That draft was
never online (creatorblvd.com/privacy?version=2026-12-31 answered 404 on 1 January 2027), so it is corrected in
place, with its summary: sections 2.1, 2.3, 3 and 4.1. The ground is now our and the host's legitimate interest,
with the switch and the right to object. Whether that ground holds is a question for the lawyer: section 158 of
`docs/for-the-lawyer.md`.

The Host Agreement (section 13.5, posts are on from connecting) names no label and needs no change.

## Checked

See `docs/module-record.md`, "One switch for a channel's videos (plan 205)".

## What the reviews changed (1 January 2027)

The automatic security check of the commit, and one read by Astra (GPT-6.3 Astra, eight points, each checked
against the code). Taken:

1. **A press "on" from an out-of-date screen switches nothing on.** Maya has channel A open on a screen, links
   channel B in its place and switches B off. A press on the old screen used to start B's posts. Now it moves
   neither half. (Both reviews found this.)
2. **A video she hid on her own page is not shown to the hosts she books either.** "Hidden. Only I see this."
   was true of her page and the feed only; the row a booked host sees now leaves that video out too.
3. **Her earlier "off" holds when she starts hosting.** Sam links his channel as a customer and switches its
   videos off. Later he hosts and signs in with the same channel: no posts start, and he is promised nothing.
   One press then switches both on.
4. **An older phone app's "off" switches off both halves**, so that off means nothing is shown.
5. **"You can switch that off in Hosting, under the account."** The sentence after linking said "below", which is
   not true on the sign-up steps and on the intro-video page, where the same sentence is shown.
6. **The Privacy Policy**, section 2.3: "where you chose that" is now "as this policy says".
7. The check scripts now test points 1 to 4.

Not taken, and why:

- *Two presses at the same instant on two devices (on here, off there) can leave one half on.* The switch then
  stands "on", truthfully, and one more press switches everything off.
- *A phone app from before 23 December 2026 no longer shows a switch.* No phone app has been given to anyone.
- *The website's check presses the rule, not the button.* The button itself was pressed in a real browser for the
  pictures (on, then off, with the sentence "Done. Your YouTube videos are no longer shown on Creator Blvd."), and
  the phone apps' address is pressed for real by `scripts/app-customer-videos-check.ts`.

One thing to know: if the founder has posts switched off for a network at the moment a host links her channel,
her switch stands on (for the hosts she books) and her posts do not start by themselves when he switches posts on
later; she presses off and on once. Posts for YouTube are on.
