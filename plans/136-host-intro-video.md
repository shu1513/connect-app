# Plan 136: An introduction video at the top of a host's page

A plan only. Nothing is built.

## For the founder: what this is

Anna is a host. Sam follows her on Instagram and taps the link to her page.

1. **Anna chooses her video.** On her Hosting page there is a part "Your intro video". She
   pastes the link of a YouTube video from her own channel and presses "Save". The video may
   be public or unlisted.
2. **Sam opens her page.** Right under her photo, her name and her accounts, the video starts
   by itself, without sound. Everything else on the page, with the calendar, comes after it.
3. **Sam wants to hear her.** He turns the sound on with YouTube's own sound button in the
   player (on a phone it says "Tap to unmute").
4. **The video ends.** Connect takes YouTube's player away and shows the video's still picture
   with a play button. YouTube's suggestions never show. A press on play starts it again, with
   sound.
5. **Anna never chose a video.** Her page is exactly as it is today.

## What the founder said (15 December 2026)

- "right below this, I want to include a youtube video that automatically plays. the video
  would be the introduction video of this host. so Host can choose to make an introduction
  video and it would auto play there. like when you go to a Youtube Channel page you would see
  a video automatically play." ("This" was the top of her page: photo, name, accounts.)
- "that youtube video can be an unlisted video on the person's channel".
- "Hosts with only Instagram or TikTok can also be introduced to make the introduction video
  and link their youtube channel and make a video (can be unlisted or not unlisted)".
- About the end of the video: "I don't want any video suggestions if that is possible", then
  "Take the player away when the video ends", and about YouTube's setting that limits its
  suggestions to her own channel: "we will go with that as well".
- About a channel connected only for the intro video: "ok go with that rule" (rule 12 below).

## The rules, point by point

Each point has my recommendation and one sentence why. "Founder" marks what the founder has
decided; everything else is mine (Fable's) and can be changed with one word.

1. **Where she picks her video: she pastes a link.** Why: an unlisted video is in no list, so
   a list of her channel's videos could never offer it. Every form of a YouTube link is taken
   (`youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/shorts/…`); Connect keeps only the
   video's 11-letter number.
2. **Only a video of her own connected YouTube channel (the founder leans yes; I agree).**
   Why: nobody can put someone else's video on a page. When she presses "Save", Connect asks
   YouTube's open address for a video ("who published this?") and compares the answer with
   the channel she proved. Tried for real on 15 December 2026 with a public video: YouTube
   answers with the channel's @name. **Not tried: an unlisted video** (I have none to try
   with). It is the first thing to try in the build; if YouTube refuses there, I come back
   with the choices before building further.
3. **It starts by itself only without sound (confirmed from the makers' own pages).**
   - Chrome, also on Android: "Muted autoplay is always allowed"; with sound only after the
     person has pressed something on the site (developer.chrome.com/blog/autoplay).
   - iPhone and Safari: a muted video may start by itself, and only while it is on the screen
     (webkit.org/blog/6784).
   - YouTube: a video that starts by itself should start when the page loads, must be more
     than half on the screen, and a page may hold only one such player
     (developers.google.com/youtube/terms/required-minimum-functionality). YouTube also says
     that such a start does not count as a view on her video.
   - **Inside Instagram's and TikTok's own browsers: not confirmed.** Neither company
     publishes anything about it. On an iPhone both show a page with Apple's web view, so
     Apple's rule should hold, but whether the video stays inside the page is the app's own
     setting. It is tried on real phones in the build.
   - **When it does not start** (wherever that happens; people report it for an iPhone in Low
     Power Mode, which I could not confirm on Apple's pages): Sam sees the still picture with
     a play button, and a press plays it with sound. So nothing is ever broken.
4. **Size on a phone: one wide box, as wide as the page, about 210 pixels tall.** Why: the
   calendar stays less than one thumb-stroke lower than today. The box always has this wide
   shape; a tall video (a Short) plays inside it with dark bars at the sides. It is never less
   than 200 pixels tall, which YouTube's rules ask for.
5. **The phone apps show the same video in the same place, with the same rules.** Why: the
   founder's rule that every feature goes into the apps too, and the apps already hold the
   window that plays YouTube's player for her posts (plan 103, part 3). An app installed before
   this is built shows no video until it is updated.
6. **A video that can no longer be played takes its box away.** YouTube's player tells the page
   "this video cannot be played" (deleted, made private, or closed to other sites). The page
   then shows nothing in that place, as if she had no video. Anna, on her own page, reads
   there: "Your intro video cannot be played. Choose another one on your Hosting page." Why:
   it needs no daily look by Connect (the founder dropped those for posts, plan 105). A video
   she makes unlisted keeps playing.
   **She disconnects her YouTube channel, or connects another one:** the video is removed in
   the same step. Signing in again with the same channel keeps it.
7. **A hidden or paused page: no rule of its own.** Whoever can see her page sees the video
   with it; where the page is not shown, neither is the video. Why: one rule less. When her
   account is closed, the video's number is deleted with the rest.
8. **Privacy: the open point, see "The one decision I need" below.**
9. **Hosts with only Instagram or TikTok are invited to connect a YouTube channel (founder).**
   The part "Your intro video" on the Hosting page says so and holds the button "Connect your
   YouTube". Connect plays no Instagram or TikTok video and stores no video itself.
10. **No check of the video by Connect.** Why: the same as the founder's decision for posts
    (plan 105). What exists: a visitor can report her page as today, and staff get one button
    to remove a host's intro video.
11. **When the video ends, the player is taken away (founder),** and the still picture with a
    play button stands in its place. The player is asked with YouTube's setting that limits
    suggestions to her own channel (founder); it matters only for the small row YouTube can
    show while a video is paused, which no site can switch off (YouTube's own page, read 15
    December 2026). The video does not play again and again.
12. **Her YouTube name is shown only when her channel has at least one public video
    (founder).** Take Anna with 200,000 followers on Instagram, who opens a YouTube channel
    only for one unlisted intro video: her page shows "Instagram @anna" and no YouTube name,
    because a tap on it would lead to an empty channel. The day she publishes a public video,
    the name appears by itself. The rule holds wherever a host's accounts are listed: her
    page, the cards, the search, the phone apps. A channel Connect has not been able to read
    yet counts as having videos, so no host loses her name by mistake. The intro video works
    either way.

## The one decision I need: may the video start by itself in Europe?

Today a YouTube player is loaded on Connect only after a press on play (plan 103, choice C4).
The reason written there: a player that loads without a press lets YouTube see the visitor and
store things on their device, and in the UK and the EU that needs the visitor's yes first. A
video that starts by itself is exactly such a player. YouTube's own page says it: when a video
starts by itself, "playback data collection and sharing will therefore occur upon page load".
YouTube's "privacy-enhanced" player, which Connect already uses, only promises that the view
is not used to personalise what YouTube shows that person. It does not change this point.

- **A (my recommendation): it starts by itself everywhere except Europe.** A visitor whose
  device is set to a European time zone sees the still picture and presses play, as with her
  posts today. Everyone else gets the video that starts by itself. Why: it keeps the rule the
  lawyer file already describes, and it is one small test in the page. When the lawyer says
  yes for Europe, the test is removed.
- **B: it starts by itself for everyone, everywhere.** The simplest, and what the founder
  asked for. The risk in the UK and the EU is the founder's to take; the lawyer file names it.
- **C: nowhere until the lawyer has answered.** Everyone presses play.

With every choice, one short line stands under the video, as under her posts today: "This
video is played by YouTube. YouTube sets its own cookies." Whether it is needed is a question
for the lawyer.

## What "Connect your YouTube" being off means

A YouTube channel can only be proven by signing in at Google (plans 104 and 106), and that
button is off until the founder's steps at Google are done and Google has said yes (plan 104
lists them). Until then:

- Only a host whose channel was proven earlier can set an intro video.
- Everyone else sees the part "Your intro video" with the line "Connecting YouTube is not
  open yet." in place of the button.
- The feature can still be built and tried now, with test accounts.

So the intro video becomes useful to new hosts on the day "Connect your YouTube" goes on.

## Whose decision each point is

The founder's: the video stands right under the top of her page and starts by itself; it is
her choice, and a page without one stays as it is; it is a YouTube video and may be unlisted;
hosts with only Instagram or TikTok are invited to connect YouTube (rule 9); no suggestions,
the player goes when the video ends, and YouTube's setting for her own channel (rule 11); her
YouTube name only with a public video (rule 12). The founder leans yes on rule 2.

Mine (Fable's): pasting a link (1); how the channel is compared (2); the still picture when
the video does not start (3); the size and the dark bars (4); the same in the apps (5); the
box going away and Anna's line (6); no rule for hidden and paused pages (7); no check, and the
staff button (10); "a channel not read yet counts as having videos" in rule 12; every sentence
people read; and the recommendation A.

## What it costs, said plainly

- **Speed.** YouTube's player is heavy. It is loaded after the rest of the page is drawn, and
  the still picture holds its place meanwhile, so nothing jumps. On a slow phone the video
  starts a moment after the page.
- **The visitor's mobile data.** A video that starts by itself uses data nobody asked to
  spend. It plays once and stops.
- **A page with no account under the name.** A host whose only proven account is an empty
  YouTube channel has a live page with no account shown (rule 12). I left "one proven account
  makes the page live" as it is; say so if an empty channel should not count.

## The parts, in build order

1. **The website.** The part on the Hosting page; the video on her page with its rules; the
   staff button.
2. **Her YouTube name only with a public video** (rule 12), everywhere her accounts are
   listed, on the website and in what the server tells the apps.
3. **The phone apps.** The video on her page in both apps, and the part on the Hosting screen
   (pasting the link works in the app; connecting YouTube is done on the website, as today).

## What is not built in the first version, and why

- **Videos from Instagram or TikTok, and videos uploaded to Connect.** The founder's way is
  simpler: one player for everyone, and Connect stores no video.
- **Choosing from a list of her videos.** An unlisted video would not be in it (rule 1).
- **A daily look whether the video still plays.** The player says so itself when a visitor
  opens the page (rule 6).
- **An email to Anna when her video stops playing.** She reads it on her own page. It needs
  the daily look above; easy to add later.
- **Stopping the video when it is scrolled out of sight.** It plays once, silently; not worth
  a mechanism.
- **The video in the picture a shared link shows, on cards, or in the feed.** The founder
  asked for her page.
- **A founder's switch for the whole feature.** It shows nothing until a host pastes a link,
  and the one risky part, the start by itself, is the decision above.
- **Rule 12 for customers' accounts** (plans 129 and 132). The founder spoke of a host's
  page; a customer's account is shown only to hosts they ask or follow.

## How it is built (for the part's own plan on the day)

- One new piece of data on her host profile: the video's number, and when it was set.
- `src/app/host/page.tsx`, where her accounts and the slide for her videos already are, gets
  the part. Saving asks `https://www.youtube.com/oembed` once.
- `src/app/h/[handle]/page.tsx` gets the box under the heading. It reuses what posts have:
  the player's address without cookies and with "own channel only" (`playerAddress` in
  `src/lib/posts/rules.ts`), the picture handed on by Connect's server (`pictureAddresses`),
  and the frame in `src/components/video-posts.tsx`. New: the player is started muted by the
  page, and the page listens to YouTube's player for "ended" and "cannot be played".
- Rule 12: the helper that reads a channel's public list (`src/lib/posts/jobs.ts`) notes
  whether the list held a video; `publicProfile` in `src/lib/profiles/profiles.ts` and the
  other places that list a host's accounts leave a YouTube account out when two lists in a
  row were empty. The list is read for every connected channel, also with her slide off.
- The apps: `mobile/src/lib/post-rules.ts` already builds the small page around YouTube's
  player; the host screen gets the box, and the web view is allowed to start a muted video.

Two things to find out first in the build: whether YouTube's open address answers for an
unlisted video (rule 2), and whether the muted start works with the setting every site uses
for it (`mute=1`), which YouTube's list of settings does not name; if not, the page mutes the
player through YouTube's own player script, which is documented.

## How it is tried

- Unit tests: reading the video's number out of every form of link; the Europe test; which
  accounts are shown.
- A check script on a private test database with YouTube pretended: saving her own video,
  another channel's video refused, disconnecting removes it, rule 12 with an empty and a full
  list.
- A look in a browser, on the iPhone simulator and the Android test phone: the start without
  sound, the end, a video that cannot be played.
- Not possible here: Instagram's and TikTok's own browsers on real phones. The founder, or
  anyone with both apps, opens a host's link from a message in each.

## Points for the lawyer

In `docs/for-the-lawyer.md`, section 85, added with this plan.
