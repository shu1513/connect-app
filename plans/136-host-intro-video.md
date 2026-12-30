# Plan 136: An introduction video at the top of a host's page

A plan only. Nothing is built.

## For the founder: what this is

Anna is a host. Sam follows her on Instagram and taps the link to her page.

1. **Anna chooses her video.** On her Hosting page there is a part "Your intro video". She
   pastes the link of a YouTube video from her own channel and presses "Save". The video may
   be public or unlisted. "Remove" takes it off again.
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
- About Europe, after reading this plan: "do the auto play everywhere for now." (rule 8).

## The rules, point by point

Each point has my recommendation and one sentence why. "Founder" marks what the founder has
decided; everything else is mine (Fable's) and can be changed with one word.

1. **Where she picks her video: she pastes a link.** Why: an unlisted video is in no list, so
   a list of her channel's videos could never offer it. Every form of a YouTube link is taken
   (`youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/shorts/…`); Connect keeps only the
   video's 11-letter number. "Remove" deletes it; it is a button of its own and has nothing to
   do with the slide for her posts.
2. **Only a video of her own connected YouTube channel (the founder leans yes; I agree).**
   Why: nobody can put someone else's video on a page. When she presses "Save", Connect asks
   YouTube one question about that video, with Connect's own YouTube key (the one "Use my
   YouTube photo" already uses): which channel published it, may it play on other sites, and
   is it marked "made for kids". The channel is compared by its lasting number, which Connect
   kept when she signed in at Google, never by its @name. Why the number: a name can be
   changed, and YouTube gives a dropped name to someone else after 14 days. A channel from the
   days of a code in the bio has no such number; she presses "Connect your YouTube" once
   first. It is one question per "Save", so Google's daily allowance plays no part.
   **Tried for real on 15 December 2026, with five unlisted videos of two channels:**
   YouTube's open address for a video, which needs no key, answers for an unlisted video and
   names its channel by its @name. So an unlisted video can be checked in any case.
   **Not tried: the same question with the key.** This Mac has no YouTube key, and Google's
   own page for trying the question wants a Google sign-in. Google's page says a video asked
   for by its number is answered with a key. It is the first step of the build and needs the
   key from the founder (at Google: switch on "YouTube Data API v3", then "Credentials",
   "Create API key"). If the key's answer left unlisted videos out, I stop and come back to
   the founder: the open address is known to work, but it names a channel only by its @name,
   which this rule does not accept on its own.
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
7. **Who sees it: the rule her posts have today.** The video is shown only on a page that is
   open to everyone, and not to a person she has blocked or who has blocked her. A hidden page
   that her members can still open shows no video, as it shows no photo and no accounts today.
   Why: one rule for all her videos. When her account is closed, the video's number is deleted
   with the rest.
8. **It starts by itself for everyone, in every country (founder: "do the auto play
   everywhere for now").** Today a YouTube player is loaded on Connect only after a press on
   play (plan 103, choice C4), because a player that loads without a press lets YouTube see
   the visitor, and in the UK and the EU that may need the visitor's yes first. YouTube's own
   page says of a video that starts by itself: "playback data collection and sharing will
   therefore occur upon page load". The founder takes that risk for now; it is question 1 of
   the lawyer file's section 85. If the lawyer says no for Europe, the simplest change is: a
   visitor whose device is set to a European time zone sees the still picture and presses
   play. One short line stood under the video at first, as under her posts: "This video is
   played by YouTube. YouTube sets its own cookies." The founder had it removed on
   16 December 2026 (see "Fewer words" at the end).
9. **Hosts with only Instagram or TikTok are invited to connect a YouTube channel (founder).**
   The part "Your intro video" on the Hosting page says so and holds the button "Connect your
   YouTube". Connect plays no Instagram or TikTok video and stores no video itself. A host
   whose channel has public videos is told, as today, that connecting also shows her new
   videos as posts and that the slide under the account stops that; the slide's words change
   so they stay true with an intro video ("None of your new YouTube videos are shown as
   posts").
10. **No check of what is in the video, with one exception: a video marked "made for kids" is
    refused.** Why no check: the founder's decision for posts (plan 105). Why the exception:
    YouTube's rules for sites that show its player say a site must look up this mark for every
    video it shows and switch tracking off for such a video; an intro for booking a call is
    never a children's video, and the answer comes with the question of rule 2 for free. The
    mark is looked up once, when she saves the video. What else exists: a visitor can report
    her page as today, and staff get one button to remove a host's intro video.
11. **When the video ends, the player is taken away (founder),** and the still picture with a
    play button stands in its place. The player is asked with YouTube's setting that limits
    suggestions to her own channel (founder). Two things no site can switch off: the small row
    YouTube can show while a video is paused, and what Anna herself added to the last seconds
    of her video at YouTube (an "end screen", for example a button to subscribe). The video
    does not play again and again.
12. **Her YouTube name is shown only when her channel has at least one public video
    (founder).** Take Anna with 200,000 followers on Instagram, who opens a YouTube channel
    only for one unlisted intro video: her page shows "Instagram @anna" and no YouTube name,
    because a tap on it would lead to an empty channel. The day she publishes a public video,
    the name appears by itself. The intro video works either way.
    - Connect looks at the public list of every host's connected channel by itself, about
      once a day and right when she connects. This look does not depend on her slide for
      posts or on the founder's switch for posts.
    - The name is shown once a look has found a video. A channel connected before this rule
      keeps its name until its first look.
    - A name that is not shown is left out before her page's heading is chosen, in the search,
      on the cards and in what the apps are told. On her own Hosting page she still sees the
      account, with the line "Shown on your page once the channel has a public video."
    - The account still counts as her proven account, so her page can be live with it.

## What "Connect your YouTube" being off means

A YouTube channel can only be proven by signing in at Google (plans 104 and 106), and that
button is off until the founder's steps at Google are done and Google has said yes (plan 104
lists them). Until then:

- Only a host whose channel was proven earlier can set an intro video.
- Everyone else sees the part "Your intro video" with the line "Connecting YouTube is not
  open yet." in place of the button.
- The feature can still be built and tried now, with test accounts.

So the intro video becomes useful to new hosts on the day "Connect your YouTube" goes on. It
also needs Connect's YouTube key (`YOUTUBE_API_KEY`) on the server, for the one question of
rule 2; while the key is not set, the part says "Not open yet." as well.

## Whose decision each point is

The founder's: the video stands right under the top of her page and starts by itself; it is
her choice, and a page without one stays as it is; it is a YouTube video and may be unlisted;
it starts by itself in every country for now (rule 8); hosts with only Instagram or TikTok are
invited to connect YouTube (rule 9); no suggestions, the player goes when the video ends, and
YouTube's setting for her own channel (rule 11); her YouTube name only with a public video
(rule 12). The founder leans yes on rule 2.

Mine (Fable's): pasting a link and "Remove" (1); how the channel is compared, and the use of
the key for it (2); the still picture when the video does not start (3); the size and the dark
bars (4); the same in the apps (5); the box going away and Anna's line (6); the same rule as
her posts for who sees it (7); the line under the video (8); refusing a "made for kids" video,
and the staff button (10); how rule 12 is looked up, and that the account still counts for a
live page; every sentence people read.

## What it costs, said plainly

- **Speed.** YouTube's player is heavy. It is loaded after the rest of the page is drawn, and
  the still picture holds its place meanwhile, so nothing jumps. On a slow phone the video
  starts a moment after the page.
- **The visitor's mobile data.** A video that starts by itself uses data nobody asked to
  spend. It plays once and stops.
- **A page with no account under the name.** A host whose only proven account is an empty
  YouTube channel has a live page with no account shown (rule 12). Say so if an empty channel
  should not count for a live page.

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
- **Looking again later whether her video was marked "made for kids" after she saved it.** A
  host turning her own intro into a children's video is not a real case, and it would need
  the daily look above. The lawyer is asked whether one look is enough (section 85,
  question 7).
- **Stopping the video when it is scrolled out of sight.** It plays once, silently; not worth
  a mechanism.
- **The video in the picture a shared link shows, on cards, or in the feed.** The founder
  asked for her page.
- **Another rule for Europe, and a founder's switch for the feature.** The founder decided
  "everywhere for now"; rule 8 says what the change would be.
- **Rule 12 for customers' accounts** (plans 129 and 132). The founder spoke of a host's
  page; a customer's account is shown only to hosts they ask or follow.

## How it is built (for the part's own plan on the day)

- One new piece of data on her host profile: the video's number, and when it was set.
- `src/app/host/page.tsx`, where her accounts and the slide for her videos already are, gets
  the part. Saving asks YouTube's "videos" question once with the key, as
  `src/lib/profiles/youtube-photo.ts` asks its "channels" question, and compares the answer
  with `provider_account_id` of her confirmed YouTube account.
- `src/app/h/[handle]/page.tsx` gets the box under the heading, read in `gatherHostPage`
  (`src/lib/profiles/host-page.ts`) under the same condition as her posts (`openToAll` and no
  block). It reuses what posts have: the player's address without cookies and with "own
  channel only" (`playerAddress` in `src/lib/posts/rules.ts`), the picture handed on by
  Connect's server (`pictureAddresses`; at an address of its own, because the picture's
  address of today needs a post), and the frame in `src/components/video-posts.tsx`.
- New on the page: YouTube's own player script, which is documented, mutes the player,
  starts it inside the page once more than half of it is on the screen, and tells the page
  "ended" and "cannot be played". Where the start is refused, the picture stays.
- Rule 12: a look of its own at the channel's public list (the free list `src/lib/posts/`
  already reads), kept on her social account as "has a public video". `publicProfile` in
  `src/lib/profiles/profiles.ts`, the heading's choice (`FIRST_PROVEN`, `chooseHeading`), the
  search (`src/lib/profiles/search.ts`) and the apps' answer (`src/lib/app-door/host-page.ts`)
  leave a YouTube account without it out. Going live does not read it.
- The apps: `mobile/src/lib/post-rules.ts` already builds the small page around YouTube's
  player; the host screen gets the box, and the web view is allowed to start a muted video
  inside the page.

## How it is tried

- Unit tests: reading the video's number out of every form of link; which accounts are shown
  and which one is the heading.
- A check script on a private test database with YouTube pretended: saving her own video,
  another channel's video refused, a "made for kids" video refused, "Remove", disconnecting
  removes it, a hidden page and a blocked visitor get no video, rule 12 with an empty and a
  full list.
- A look in a browser, on the iPhone simulator and the Android test phone: the start without
  sound, the end, a video that cannot be played.
- Tried already (15 December 2026): YouTube's open address answered for five unlisted videos
  (each marked unlisted on its own YouTube page), with the channel's @name.
- Not possible here: a real question to YouTube with the key (this Mac has none), and
  Instagram's and TikTok's own browsers on real phones. The founder, or anyone with both apps,
  opens a host's link from a message in each.

## Points for the lawyer

In `docs/for-the-lawyer.md`, section 85, added with this plan.

## The reviewer's read of the plan (Astra, GPT-6.3 Astra, 15 December 2026)

One round, eight points, "ready with changes". All eight were right in fact. Taken, each in
its simplest form:

1. *A channel's @name can pass to someone else,* so comparing names could be fooled. Rule 2
   now compares the channel's lasting number, asked with Connect's own key.
2. *YouTube's rules ask a site to look up "made for kids" for every video it shows.* Rule 10
   refuses such a video as an intro. For her posts, where the founder dropped that look (plan
   105), it is now a question for the lawyer (section 85, question 7).
3. *No stated way to take the intro off,* and the slide's words would no longer be true.
   "Remove" (rule 1) and the changed words (rule 9).
4. *A hidden page that members can open, and a blocked visitor.* Rule 7 is now the rule her
   posts have. The picture gets an address of its own.
5. *The posts helper does not read every channel* (her slide, the founder's switch, a channel
   with no source). Rule 12 has a look of its own, and a name shows only after a look found a
   video.
6. *Where exactly a hidden name is left out.* Rule 12 says it: heading, search, cards, apps;
   not for going live, not on her own Hosting page.
7. *The player of today cannot start muted by itself as it is.* "How it is built" now names
   YouTube's player script for it. The app stores' privacy forms went to the lawyer (question
   8).
8. *Taking the player away does not remove everything.* Rule 11 names the two things that
   stay.

Not taken: asking YouTube with the key how many public videos a channel has (in point 5).
The free public list, which Connect already reads, says the same and needs no key.

## CodeRabbit's read (16 December 2026)

Asked for by the founder, although the change is text only. Three points.

Taken:

- *If the key's answer left unlisted videos out, the plan fell back to comparing the channel's
  @name alone,* which rule 2 itself calls unsafe. The fallback is gone: in that case I stop
  and come back to the founder.
- *The lawyer file said YouTube's suggestions "never show".* It now says: not after the end;
  while the video is paused YouTube can still show a small row.

Not taken: *looking up "made for kids" again each time the video is shown.* The mark is looked
up once, when she saves the video. A host turning her own intro into a children's video later
is not a real case, and her posts have no such look at all. It is written under "not built",
and the lawyer is asked whether one look is enough.

## Part 1 as built: the website (16 December 2026)

**What a host sees.** Her Hosting page has a new part, "Your intro video", right after "Social
accounts". Anna, who has a YouTube channel connected, pastes the link of a video and presses
"Save". Her page then shows the video right under her photo, name and accounts. Under the box
on Hosting she reads "Your intro video is on your page.", with "See your page" and "Remove".
Bea, who has only Instagram, reads there that the intro video comes from YouTube and gets the
"Connect your YouTube" button (while connecting YouTube is not open: "Connecting YouTube is
not open yet.").

**What a visitor sees.** The video starts by itself, without sound, once more than half of
its box is on the screen. Sound is turned on with the player's own button. Where a browser
does not let it start, the video's still picture stands there with a play button; a press
plays it with sound. When the video ends, the player is taken away and the picture with its
play button is back. When YouTube says the video cannot be played, the whole box goes; only
Anna herself, on her own page, reads "Your intro video cannot be played. Choose another one
on your Hosting page." (Under the box stood one line at first: "This video is played by
YouTube. YouTube sets its own cookies." The founder had it removed the same day; see "Fewer
words" at the end.)

**The sentences a host can be told when she saves** (all in `src/lib/intro/words.ts`): saved;
not a YouTube link; not found or private; not from her channel; "Allow embedding" is off at
YouTube; marked "made for kids"; taken down by Connect before; tried too often; YouTube could
not be asked.

**Choices made while building (Fable's, each easy to change).**

- **Ten saves an hour per host.** Each one asks Google once with Connect's key, which has a
  daily allowance.
- **The video goes with its channel, by a check at reading time.** The video's number is kept
  together with the channel's lasting number it was saved for, and is shown only while her
  connected YouTube account is still that channel. So it is off her page in the same step in
  which she replaces or removes the channel, or staff take the channel off. One thing follows:
  if she later connects that same channel again, the same video is back without saving it
  again. Closing her account deletes the video's number.
- **A video staff removed is never taken again.** Staff's "Remove" (on the founder's Reports
  page, under "Hosts' intro videos") writes the video's number on the list that posts already
  keep for videos taken down, and in the admins' record. She is not told. She can save
  another video.
- **She can save a video before her page is live.** It is shown from the moment her page is
  open to everyone.
- **A channel connected long ago by a code in the bio** has no lasting number at Connect. She
  is asked to sign in at Google once ("Connect your YouTube").
- **The words of the slide for her new videos** now read "Off. None of your new YouTube
  videos are shown as posts on Creator Blvd.", so that they stay true beside an intro video
  (rule 9).
- **The founder's People page** gets a red line when Google refuses Connect's own key for
  this question, as for the other keys.
- **Without `YOUTUBE_API_KEY`** the part on Hosting says "Not open yet." and nothing can be
  saved. That is the state of the live site today.

**What is not built in part 1, and why.**

- **Nothing for the phone apps** (part 3) and **nothing of rule 12** (part 2).
- **No picture kept by Connect.** The still picture is YouTube's own, fetched by Connect's
  server and handed on, held in memory for an hour at most, as for her posts.
- **No second try and no fallback by the channel's @name** when Google does not answer: she
  is told to try again later (CodeRabbit's point on the plan).

**How it was tried.**

- Unit tests (`src/lib/intro/rules.test.ts`): thirteen forms of link read, eighteen things
  that are no such link refused; every reading of Google's answer, with a missing fact never
  taken as fine; the player's address.
- `scripts/intro-video-check.ts` on the private database `influencer_app_p136_check`, with
  YouTube pretended: "All checks passed." It plays saving, each refusal, who is shown it (a
  hidden page, a page not approved, a paused account, a block either way), a replaced and a
  removed channel, a channel swapped while YouTube answers, "Remove", the ten an hour,
  staff's "Remove", a refused key, a channel without a lasting number, and closing the
  account.
- A real browser on that database, with a real YouTube video: the part on Hosting for a host
  with only Instagram and for one with a channel; the video starting by itself without
  sound; the player gone at the end and the picture back; a press on play; a phone-sized
  screen (the box is 343 by 200 there); "Remove"; a video number that does not exist (the box
  goes, and only she reads the note).
- A real "Save" with a made-up key: the request reached Google, Google refused the key, she
  read "We could not ask YouTube right now. Nothing was changed. Please try again later.",
  and the refusal was written down for the founder's red line.
- **Not tried: a real "Save" that Google answers.** This Mac has no `YOUTUBE_API_KEY`. The
  reading of Google's answer is tested against the shape Google documents, not against a
  real answer. The first save on the live site, after the founder has made the key, is the
  real test. Also not tried: Instagram's and TikTok's own browsers on a real phone.

**Astra's read of part 1 (GPT-6.3 Astra, 16 December 2026): ten points, "not ready".** Fable
decided which to take.

Taken:

- **A save could bring back a video staff had just removed.** Anna saves her video again;
  while YouTube answers, staff remove it; the save then wrote it back. Now the list of videos
  taken down is read again at the moment of writing.
- **One video, taken down in one place, still showed in the other.** If Anna's intro video
  was also one of her posts, staff's "Remove" left the post, and "Hide" on the post left the
  intro. Now staff's "Remove" deletes the same video as a post, and an intro video that is on
  the taken-down list is never shown.
- **Staff's list ended after 50 videos.** It now holds 500. A page-by-page list is for the
  day there are that many.
- **The player is put away in YouTube's own way** each time its frame leaves the page.
- Two checks in the check script proved less than they said; both are fixed, and the two
  cases above have checks of their own.

Not taken, and why:

- **The still picture can be fetched by someone Anna blocked.** A block works for a
  signed-in person; signed out, the same person sees her whole public page, video included.
  The picture is YouTube's own picture of the video. Her posts' pictures work the same way.
- **Two saves at the same moment in two tabs can end with the older one.** Both are her own
  videos; she saves again.
- **If YouTube's player script cannot load, a video started by a press plays without Connect
  learning that it ended,** so YouTube's suggestions could show at its end. The other choice
  was a play button that does nothing. This needs a browser that blocks one YouTube address
  and not the other.
- **A video that only ever loads and never plays keeps its player.** The visitor sees
  YouTube's own waiting sign and its play button.
- **A pop-up of Connect (an invitation, a call request) can lie over the playing video for a
  moment.** YouTube's rule is about a site designing something over the player; stopping the
  video for every pop-up is more mechanism than the case is worth. One more line for the
  lawyer's question 3.
- **A screen narrower than 232 pixels gives a player under 200 pixels wide.** No phone is
  that narrow.

**CodeRabbit's read of part 1 (16 December 2026): four small points.**

Taken:

- **The picture's address answered for whatever video she has now.** A page drawn with her
  old video could be handed the new video's picture under the old address, and a browser
  would keep it. The address now answers only for the video the page names.
- **The wait for the start could take away a video that was already playing,** when
  YouTube's player script came later than the video itself. The wait now begins when the page
  can hear the player, and the player is asked once more before it is taken away.

Not taken, and why (both need two tabs of her own Hosting page at the same moment, and both
end with one of her own videos or none; she presses the button again):

- "Remove" pressed in a tab that still shows the video she has replaced in another tab
  removes the new one.
- A save that was still waiting for YouTube when she pressed "Remove" in another tab puts
  that video on her page (Astra's point above, again).

## Part 2 as built: her YouTube name only with a public video (16 December 2026)

**What a person sees.** Take Anna, with Instagram and a YouTube channel that holds only one
unlisted intro video. Her page shows "Instagram @anna" and no YouTube name. The search does
not find her by the YouTube name, and her cards, the booking pages and the picture of a shared
link show her Instagram name under hers. The day she publishes a public video, the YouTube
name appears by itself within a day. On her own Hosting page the account reads "Confirmed.
Shown on your page once the channel has a public video." in place of "Confirmed. It is shown
on your page." The phone apps show the same, because all these words and lists come from the
server; no new app is needed for this part.

**How Connect knows.** It reads the channel's public list at YouTube, the free one her posts
are read from: right when she connects the channel, and then about once a day (the helper
looks at up to five channels a minute). A list with a video means "shown"; an empty list
means "not shown". When the look cannot be made, nothing changes and it is made again in an
hour; "no such channel" counts as such a look, because YouTube gives that answer for a
channel that is there, by turns with "try later". The look does not depend on her slide for posts or
on the founder's switch for posts.

**Choices made while building (Fable's).**

- **A channel connected before this rule keeps its name until its first look** (the plan's
  rule). In practice that is a few minutes after this part goes live, because every channel's
  first look is due at once.
- **A newly connected channel starts as "not shown".** The look right at connecting makes a
  channel with videos shown in the same moment.
- **A channel whose name is not shown cannot be her heading.** If Anna had picked it with
  "Use as my heading", her next account is the heading while the channel is empty, and the
  channel is the heading again when it has a video.
- **Bea, whose only account is an empty YouTube channel, has a live page that shows no
  account.** The plan's rule: the account still counts for her page being live. This is the
  open point told to the founder.
- **Only hosts' channels are looked at.** A customer's connected account (plans 129 and 132)
  is shown to the hosts they ask or follow as before.

**What is not built, and why.**

- **No message to Anna when the name appears or goes.** She reads it on her Hosting page.
- **No faster look for an empty channel.** Once a day is the plan's rule; a second sign-in
  at Google ("Connect your YouTube" again) looks at once.

**How it was tried.** `scripts/youtube-name-check.ts` on the private database
`influencer_app_p136_check`, with YouTube pretended: "All checks passed." It plays a channel
from before the rule, an empty first look (page, heading, search, card), a video a day later,
a look that fails, YouTube's "no such channel", a host whose only account is an empty channel,
connecting a new, the same and another channel, and the helper's round (hosts only, five at a
time, "too often"). **Not tried:** the look against the real
YouTube from this part (the same reading has run for posts against the real YouTube since
8 December 2026).
A look on the running test website with the seeded host: with a public video her Hosting
page reads "Confirmed. It is shown on your page." and her page shows both names; with none
it reads "Confirmed. Shown on your page once the channel has a public video." and her page
shows her Instagram name and her intro video, and no YouTube name.

**Astra's read of part 2 (GPT-6.3 Astra, 16 December 2026): five points, "not ready".**
Fable decided which to take.

Taken:

- **YouTube's "no such channel" hid a channel for a day.** YouTube gives that answer for a
  channel that is there, by turns with "try later" (seen for real with posts on 8 December
  2026). It now changes nothing and is asked again in an hour. The price: the name of a
  channel that really was deleted stays, as it did before this rule.
- **A customer's channel was looked at right when he connected it.** Only a host's is now.

Not taken, and why:

- **A channel proven with a code in the bio, before Google's sign-in, is never looked at:**
  Connect holds no lasting number for it, and the public list is read by that number. Its
  name stays. The rule is there for a channel opened for one unlisted intro video, and such
  a host must sign in at Google to save a video; from then on her channel is looked at.
- **The helper's two rounds (posts, and this one) each keep their own pause after "you ask
  too often".** The second one learns it with its first question and then stops for an
  hour too: one question more.
- **"Use as my heading" pressed for a channel that was hidden a moment ago** makes it her
  choice: her next account is the heading while the channel is empty, and the channel when
  it has a video. That is the rule above.

**No read by CodeRabbit for part 2.** It answered that its limit of reviews was reached
(16 December 2026). By the founder's standing rule Fable then read the whole change line by
line: every place that reads people's accounts was looked at (her page, the search, the
cards, the heading; the founder's own pages and her own Hosting page list every account on
purpose), and one import was moved into its place. Nothing else was found.

## Part 3 as built: the phone apps (16 December 2026)

**What a person sees.** Take Sam, who opens Anna's page in the app on his iPhone or his
Android phone. Right under her photo, name and accounts stands her video. It starts by
itself, without sound; the player's own button turns the sound on. When it ends, the player
is taken away and the video's picture with a play button stands there; a press plays it
again, with sound. If YouTube says the video cannot be played, the box goes; only Anna
herself reads 'Your intro video cannot be played. Choose another one under "Hosting", "Your
accounts".'

Anna finds the part "Your intro video" at the end of the screen "Your social media
accounts" (under Hosting): a box for the link, "Save", and, when a video is set, "Your intro
video is on your page." with "Remove". Every sentence is the server's, the same as on the
website. Connecting a YouTube channel stays on the website, as for every account; the part
says so when she has none.

**How it works.** The server tells the app the video's number, the path of its picture and
the sentences. The app shows a small page of its own in a window that holds YouTube's player
(the form without cookies) and nothing else, with YouTube's own player script, as on the
website: the script starts the video and tells the app "playing", "ended" or "cannot be
played". An app installed before this part shows no video until it is updated.

**Choices made while building (Fable's).**

- **The video starts when her page opens,** not when its box is more than half on the screen
  (the website's rule): in the app the box is at the top of her page, so it is on the screen
  when the page opens.
- **The player stops when another screen comes over her page** (a booking, the report
  screen); the picture stands there when Sam comes back. A covered player would go on
  playing.
- **What the server says after "Save" or "Remove" stands at the top of the accounts
  screen,** where every answer on that screen stands. A link that was not saved stays in
  its box.
- **A video that was to start by itself and has not within six seconds** gives way to the
  picture with its play button, as on the website. The six seconds run from the moment
  YouTube's player is ready (a player that is not ready fifteen seconds after her page opened
  gives way too; at first eight, which the first player after the app's start did not always
  make on the iPhone simulator). At first they ran from the moment her page opened; on the iPhone simulator
  the video once needed six seconds to start and was cut off, so that was changed.

- **The video's picture fills the box until YouTube's player is there.** Without it the
  first place on her page was a dark empty box for a few seconds.

**What is not built, and why.**

- **No "Connect your YouTube" in the apps.** Every account is connected on the website
  (plan 106).
- **No removing by staff in the apps.** The founder's pages are on the website only.

**How it was tried.** The app's own tests (464, with new ones for the answer's shape, the
player's page and the player's messages), its type and style checks, and the bundle for
both phones. `scripts/app-intro-video-check.ts` asks the running server the way the app does,
on the private database `influencer_app_p136_check`: "All checks passed." (who is given the
video: a guest, someone signed in, Anna herself, someone she blocked, nobody while her page
is hidden; that only her own video can be saved or removed; that "Remove" takes it off
everywhere). A look on the iPhone simulator with a real video: it started by itself with the
player's sound sign crossed out, the picture came back at the end, and a press played it
with the sound sign on; on the accounts screen a wrong link gave the website's sentence and
stayed in its box, and "Remove" answered "Removed. Your page shows no intro video." A look
on the Android test phone: it started by itself, the picture came back at the end, and a
press played it again. **Not tried:** the accounts screen on the Android phone (the same
code, and nothing on it is the phone's own piece but a text box); whether sound is really
heard (only the player's sign was read); a real "Save" answered by Google; real phones.

**Astra's read of part 3 (GPT-6.3 Astra, 16 December 2026): four points, "not ready".**
Fable decided which to take.

Taken:

- **A press on play could bring the picture back again and again,** on a phone that refuses
  a start with sound: the player now stays after a press, so that its own play button can be
  pressed.
- **A window the phone closed (it does that when memory runs short) left an empty box.** The
  picture with its play button now comes back.
- **Anna, with a channel from the days of a code in the bio, was sent to a button that is
  not there** while Google's sign-in is off. She now reads the website's two sentences
  ("Press "Connect your YouTube" once more…" and "Connecting YouTube is not open yet.").

Not taken, and why:

- **On Android the window can go to another address when the app is too busy to answer
  within a quarter of a second.** That is how the window's own maker built it, and the window
  for her posts (plan 103) has the same. The window holds nothing of Connect's: no sign-in
  and no cookie of ours.

After these changes the app's tests, the server check and the bundle were run again, and
both phones were looked at again: the picture while the player loads, the start by itself,
the picture with its button at the end, and a press that plays with sound.

**No read by CodeRabbit for part 3.** It answered again that its limit of reviews was
reached (16 December 2026), so Fable read the whole change line by line. One thing was found
and mended: after a press on play, a player that never got ready left the picture standing
without its play button; it now gets its button back after the same wait as above.

## Fewer words (the founder, 16 December 2026)

After seeing the video on the phone, the founder wrote: remove the unnecessary text "This
video is played by YouTube. YouTube sets its own cookies." and "This is your own page, as
others see it."

- **The line under the video is gone,** on the website and in both apps. Nothing on a host's
  page now says that YouTube plays the video or that YouTube sets cookies; YouTube's own
  player shows its name. The line was the only notice of that kind beside the video, so the
  lawyer file's section 85 now asks question 1 without it and says that it was removed.
- **"This is your own page, as others see it." is gone** from a host's own page in the apps
  (the website never had it).
- The line under a host's posts ("Playing loads YouTube's player. YouTube sets its own
  cookies.", plan 103) was not named and stays.

In the same change the app's wait for YouTube's player to get ready went from eight to
fifteen seconds (Fable's number; see part 3).

Tried: the website's and the apps' checks, `scripts/app-intro-video-check.ts`, and a look at
the page on the test website and on the iPhone simulator.

## "Add my intro video" on her own page (28 December 2026)

The founder, looking at a host's own page: "should we add '(You can add an introduction video here)' with it
being a link after the Name?" Asked what Astra and Fable think, both said yes, with three changes he took ("ok
build it with the build flow"):

- **Where**: in the video's place, right under her name and accounts, not after the name. The name's row holds
  "Share my link" now, and the spot itself shows her where the video will stand.
- **Words**: "Add my intro video". As the row "My intro video" on her Hosting page; no brackets and no "You can",
  because a label speaks as her and a screen carries no explaining sentence.
- **For whom**: her alone, on her own page, while the page is open to everyone (unlisted too) and shows no video.
- **Where it leads**: the website opens her Hosting page with the row "My intro video" open
  (`/host?at=intro#intro`); the apps open her accounts screen, where that part is.

**When it is not drawn** (Fable's rule, after Astra's point that a link must not end at "Not open yet."):
`introToAdd` in `src/lib/intro/rules.ts`. Not while intro videos cannot be saved (Connect's own YouTube key is
not set). With a connected channel Connect has the lasting number of, it is drawn. With no channel, or a channel
from the days of a code in the bio, it is drawn only while the YouTube sign-in is switched on, because signing in
is her next step. This is narrower than the Hosting row, which is also drawn to say "Connect your YouTube channel
first." while saving is closed.

A paused account gets no link either (Astra's point): it can save nothing, and every step on its Hosting page
ends at the page that says it is paused.

So on the live site it does not show yet: the YouTube sign-in and the key are both off there. It appears by
itself the day they are switched on.

Not built: the app's accounts screen is not scrolled to the part "My intro video" (it is the last part of a short
screen). (Since 29 December 2026 the app's link opens the part on her own page; see the next section.) In the apps a YouTube channel is still connected on the website, as every account is; the part says so.

Tried: the unit tests (`src/lib/intro/rules.test.ts`), `scripts/intro-video-check.ts` against a database made for
checking (the rule with the two switches on and off, with and without a channel and a video), and a look at her
page and the opened row on the test website. The app's link was not tried on a phone.

## "Add my intro video" opens on her own page (29 December 2026)

The founder pressed "Add my intro video" on his own page and was led to the Hosting page: "it shouldn't lead to
another page right?" She stands at the very spot where the video will be, so the press now opens the part right
there, and the saved video appears in that spot.

- **What opens** is what the Hosting page's "My intro video" holds: with a YouTube channel of hers, the field
  "Link to a YouTube video from my channel", "It can be public or unlisted.", "Save" and "Cancel"; without one,
  "Connect your YouTube channel first." with "Connect my YouTube" and "Cancel". It opens without a script.
- **"Save"** comes back to her own page: with the video in that place, or with the part open again and what was
  wrong with the link.
- **"Connect my YouTube"** is the one step that leaves, for Google's own sign-in. It comes back to her own page
  with the field open (the note that a sign-in carries now names `/start` or her page).
- **Whose it is**: both forms name the page's owner. A page left open while someone else signed in in the same
  browser saves nothing and starts no sign-in for that other account.
- **"Cancel"** shuts the part (Astra, the same day: on a page whose address was already plain it did nothing).
- The Hosting page keeps its own part, unchanged.

**In the phone apps too** (the same day, as its own change). A press on "Add my intro video" on her own page
screen opens the part right there: the field with "It can be public or unlisted.", "Save" and "Cancel". The server
sends what the part holds with her page (`addIntroPart`, built from the part of her accounts screen), "Save" goes
where her accounts screen sends it, and after a saved video her page is read again, with the server's sentence
under the video. A link that was refused stays in the field, with the reason above it.

Not built in the apps: **"Connect my YouTube".** In the apps every account is still connected on the website
(plans/106). A host with no channel reads the sentence her accounts screen has ('Connect your YouTube channel
first, on Creator Blvd's website, under "Hosting".') with "Cancel". An app talking to an older server opens her
accounts screen, as before.

