# Plan 105: a host's videos as posts, with no YouTube key and no check of the video

On 8 December 2026 the founder asked what Connect uses its YouTube key for. Fable named three
uses. About two of them the founder said:

> "we don't need these 2"

The two were: "Is this video OK to show?" (asked when a new video is found) and "Is this video
still OK?" (asked again once a day). Fable answered what would then be shown that is held back
today, with the example of a children's video standing beside "Book a call", and asked whether
to build it that way. The founder's answer the same day: **"Drop them"**.

The third use, proving that a channel is hers, is replaced by "Connect your YouTube" (plan 104).
With both plans on, Connect needs no YouTube key at all.

## For the founder: what changes

Anna is a host. Her slide "Show my new YouTube videos on Connect" is on.

- **What is shown.** Whatever stands in her channel's public list of newest videos. YouTube puts
  only public videos there. Connect asks YouTube nothing else about a video.
- **What is no longer checked.** Whether the video may be played on other sites, whether YouTube
  marks it as for adults only, whether it is made for children, and whether a live broadcast has
  started. Such a video is now a post like any other. Where YouTube does not let it play on
  Connect, YouTube's own player says so, and the link "Watch on YouTube" is beside it.
- **What is still held back.** A video whose title holds a word the message filter refuses
  (plan 60). That needs no key.
- **When a video leaves.** Anna deletes a video, or makes it private or unlisted: it leaves
  YouTube's list, and its post leaves Connect about three hours later. (Before: within a day.)
- **How many.** Her newest 15 videos at most (before: 30). YouTube's list holds 15, and a post
  now lives exactly as long as its video is in that list.
- **No daily allowance.** The list is free and is not counted by Google. The limit of 10,000
  questions a day, which the founder asked about, no longer applies to posts.

## Whose decision each point is

| Point | Whose |
|---|---|
| Drop the checks of a video and the daily re-check | **The founder**, 8 December 2026 |
| A title with a refused word is still held back | Fable. It was there before, needs no key, and the founder's two points were about the key. |
| A post leaves about 3 hours after its video left the list, not at once | Fable. For a moment YouTube can hand out an older copy of the list. A post that left and came back would be a new post, and one Anna had hidden would show again. |
| At most 15 posts for a host, not 30 | Fable. It follows from "no question about a single video": only the list says that a video is still there. Keeping 30 would need one question a day for each older video at another address of YouTube, whose limits nobody knows. |
| A channel YouTube calls "no such channel" for three days loses its posts | Fable. Three days is when Anna and the founder are told that her channel cannot be read (plan 103). Without this, dead cards would stay in followers' feeds for 30 days. |
| A video that YouTube's own message names and the list does not show yet: the list is read once more after 5 minutes | Fable. Before, YouTube was asked about that one video with the key. |

## How it works now

1. The helper reads Anna's list when it is her turn (every 15 minutes; every 60 while YouTube's
   own messages arrive; at once after a message). `src/lib/posts/youtube.ts` reads each video's
   number, title and day from the list. Another channel's video in it is left out, as before.
2. In one database step (`lookAt` in `src/lib/posts/jobs.ts`), with her line and the source's
   line held as before:
   - a kept post that is in the list is marked as seen, and takes the title of today;
   - a kept post that is not in the list, and was last seen more than 3 hours ago, is deleted;
   - a listed video that is new (published since her slide went on; at the first look her
     newest 6) becomes a post. What staff took down is never taken again.
3. "Show again" on a hidden post asks the title rule at once (`setPostHidden`), since no daily
   look does it any more.
4. A post not seen in any list for 30 days is deleted whatever else holds, as before (a channel
   that is no longer read, for example with the founder's switch off).

Removed: the question "tell me about these videos" and its reader, the daily and hourly
re-check, and the rules that used the answers. No change to the database.

## What it means for the key

- `YOUTUBE_API_KEY` is now used for one thing only: reading a channel's description to find the
  code that proves a channel (plan 13). While "Connect your YouTube" is on, that is not used
  either, and the key can be left unset.
- The line on the founder's page that warned "YouTube's key is NOT set" under "Hosts' videos as
  posts" is replaced by a line saying what is read.

## What is not built, and why

| What | Why not |
|---|---|
| Telling a public video from a broadcast that has not started | The list does not say it, and nothing else is asked. Such a post shows YouTube's own "starts at…" picture in the player. |
| Noticing within 3 hours that a video she made unlisted is gone, when the list cannot be read | Nothing is deleted on an answer that is no list. It leaves with the first list that can be read. |
| The same for Instagram and TikTok (parts 5 and 6 of plan 103) | Not built at all yet; the founder said "Not now". Their rules of what is shown will be decided when they are built. |
| Removing `YOUTUBE_API_KEY` and the code way | Still what proves a channel while "Connect your YouTube" is off (until Google has verified the app). |

## How it was checked

- `src/lib/posts/youtube.test.ts` (new): the list's reader, with made-up lists.
- `scripts/posts-check.ts`, rewritten for the new rules, against a private database with YouTube
  pretended: the first look takes her newest six from the list alone; a title changes; a title
  gains and loses a refused word; a video missing from the list for a moment keeps its post, and
  a list that comes back empty once removes nothing; gone for more than three hours, it is
  deleted; a hidden post stays hidden through all of it; "Show again" asks the title rule at
  once; "no such channel" once removes nothing, for three days removes the posts.
- `scripts/posts-push-check.ts`, rewritten where it asked about a video: a message makes the
  list be read; a video the list does not show yet is no post, and the list is read again five
  minutes later; while a list cannot be read the hint is kept.
- **For real, on 8 December 2026:** YouTube's public list of a real channel was read with no
  key: 15 videos, each with a title. For a channel number that does not exist YouTube answered
  "503" twice and "404" once in four tries. So one answer never removes anything (see above).

## Points for the lawyer (`docs/for-the-lawyer.md`, section 58)

Four points: children's videos beside "Book a call"; adults-only videos and their pictures;
reading YouTube's public list without its API; what the terms tell a host about which videos
show.
