# Plan 71: A real preview when a host's link is posted

**Status:** A plan only. Nothing is built. Written 1 December 2026 by the builder, from the code
as it is on `main` after pull request 188, from the framework's own documents for the version
the app uses (Next.js 16.4.5), and from what the founder asked that day. It adds to a host's
public page (`/h/<handle>`). No rule about who may open a page changes, and nothing in the
database.

## For the founder: what this is

Today Maya pastes her link into a WhatsApp chat and her fans see a bare address. If an app does
make a card from it, the card says the same for every host: "Private one-to-one video calls."
There is no picture.

After this plan the link shows as a card. In WhatsApp, roughly:

```
+----------------------------------------------+
|                                              |
|                  ( Maya's                    |
|                    photo )                   |
|                                              |
|              YouTube @mayacooks              |
|                    Maya                      |
|                                              |
|            $20.00 per 15 minutes             |
|         Book a video call with Maya.         |
|                                     Connect  |
+----------------------------------------------+
| YouTube @mayacooks (Maya)                    |
| Book a video call with Maya. $20.00 per      |
| 15 minutes.                                  |
| connect.example                              |
+----------------------------------------------+
```

The top half is a picture that Connect draws for Maya: her round photo, her confirmed account,
her name, her price and the line "Book a video call with Maya." The lines under it are plain
text that the chat app writes itself from what Maya's page tells it.

Every app lays a card out in its own way. iMessage shows the picture and only the first text
line. X shows the picture with the title on it. That is why the price and the line are also
drawn into the picture: they are seen everywhere.

**"It also improves every link hosts have already posted."** True, with one limit. Nothing has
to be posted again: the address stays the same, and an app that reads Maya's page from now on
gets the card. That covers a link in a bio or an old post whenever someone shares or opens it
anew. The limit: a chat message that was already sent keeps the bare look it was sent with,
because WhatsApp and iMessage make the card once, when the message is written.

**One thing to know before saying yes.** Today Maya's photo is only ever handed out by Connect
itself, and when she hides her page or removes the photo it is gone for everyone new at once.
A card works differently: WhatsApp, Apple, Facebook, X and Slack fetch the picture and keep
their own copy. Connect cannot take those copies back. If Maya later hides her page, changes
her photo or raises her price, cards already made still show the old one. This is how every
link preview works, and her photo is already visible to anyone who opens her page. It is the
main point for the lawyer below.

## What the founder decided (1 December 2026)

1. **A host's shared link shows as a card** with the host's photo, name, price and a line like
   "Book a video call with Maya."
2. **Links already posted get it too,** with no action by the host.

Still standing from before and kept here: nothing about a project, contribution, diary or tip
in the phone apps; the heading rule of plan 62 (decision 28): the confirmed account is the big
line, the typed name stands below, and the Connect handle is never shown as "@handle".

## The builder's choices (the founder can change any of them)

**The words.**

- A. The card's title is the heading in one line, exactly as the browser tab says it today:
  "YouTube @mayacooks (Maya)". A host with no confirmed account to show gets "Maya".
- B. The card's description is "Book a video call with Maya. $20.00 per 15 minutes." The price
  part is the page's own words (`priceWords`), so the two can never differ. The same sentence
  becomes the page's plain description, which search engines show under a result.
- C. The site's name on the card is "Connect". The browser tab's title does not change.

**The picture.**

- D. What it shows, top to bottom and centred: the round photo, the confirmed account
  ("YouTube @mayacooks"), the typed name ("Maya"), the price, "Book a video call with Maya.",
  and a small "Connect" in a corner. Cream background and the site's orange, like the site.
  Centred, because some apps cut a wide picture down to its middle square.
- E. Size 1200 by 630 points, the size every app named above accepts as a large card. It is
  sent as a JPEG and stays under 300 kilobytes: WhatsApp is widely reported to drop pictures
  that are much larger (that figure is from other builders' reports, not from WhatsApp's own
  documents).
- F. Connect draws the picture afresh each time it is asked for and keeps no copy of its own.
  So the photo rule of plan 29 still holds inside Connect: one place decides who gets a photo,
  and nothing on our side stores a second copy.
- G. A host with no photo gets the same card with the first letter of her name in a circle,
  as on the website.
- H. A name that the picture's built-in letters cannot draw (Korean, Arabic, an emoji) is left
  out of the picture, and the line reads "Book a video call." The title under the picture
  still shows the full name, because the chat app writes that text itself in any script. The
  reason: the drawing tool would otherwise send the name's characters to Google's font service
  and fetch emoji from a public file server, on every card. No outside service is asked.
- I. A very long account name or typed name is one line and is cut with "…".
- J. The picture's address carries a short code made from the photo, the price and the names
  (`/h/maya_cooks/preview?v=3f9a1c20b7e4`). When Maya changes any of them the code changes, so
  apps that read her page again fetch the new picture instead of reusing their old copy.
- K. A browser may keep the picture for five minutes, the same as the photo itself today.
  Nothing longer is allowed by Connect.

**Pages that cannot be shown.**

- L. A page that is unknown, hidden, waiting, declined, suspended or of a closed account shows
  exactly what it shows today: the title "Not found" and no card. The picture's address
  answers the same plain "Not found." for all of them. An unknown address and a hidden page
  cannot be told apart, in the page or in the picture.
- M. The card is always made as a stranger would see the page. A member can open a hidden
  page; that page carries no card, and its picture address says "Not found." even to her.
- N. A paused host's page stays open today and only says she "is not taking calls at the
  moment", the same words as for a host with no open hours. Her card is the ordinary card. So
  is the card of any host who is not taking calls. A card that changed would give the pause
  away, and apps keep a card for a long time anyway. The card never says whether she can be
  booked right now; the page does.
- O. Every public host has a price: a profile cannot be saved below $5.00 per 15 minutes.
  Should an old profile hold zero, the card says what the page says ("Free private video
  call").

**Where else.**

- P. The phone apps need nothing. "Share your link" and "Share this page" hand out the
  website's address, so a link shared from the app gets the same card. The card is never
  drawn inside the apps, and it says nothing about a project, contribution, diary or tip
  anywhere.
- Q. The other pages under a host (`/book`, `/now`, `/membership`) get no card. They are steps
  that ask for a login, and nobody posts them. The project diary gets none either: projects
  are switched off (plan 69).

## What already exists and needs no building

- Who may see a page: `publicProfile` (`src/lib/profiles/profiles.ts`), which answers only for
  a page that is approved, not hidden and of an open account.
- Who may get a photo's bytes: `photoFor` (`src/lib/profiles/photo.ts`), the only function that
  hands them out. Asked with no viewer, it answers only for a page open to everyone, and never
  for a locked photo.
- The heading (`hostHeading`, `headingInOneLine`) and the price words (`priceWords`).
- The site's public address: `hostPageAddress` (`src/lib/profiles/host-page.ts`), the setting
  `PUBLIC_APP_URL` first.
- `sharp`, already used for Connect's own copies of pictures.
- `ImageResponse` from `next/og`, the framework's own tool for drawing such pictures. No new
  package.

## The build (one part, one pull request)

- `src/lib/profiles/preview-words.ts` (new, with tests): plain rules with nothing of the server
  in them. The title, the description and the picture's lines for a profile; whether a text
  can be drawn (choice H); the short code for the address (choice J).
- `src/app/h/[handle]/page.tsx`, `generateMetadata`: for a page that is open to everyone
  (`profile.openToAll`), add `description`, `openGraph` (title, description, the page's full
  address, site name, the picture with width, height and a describing line) and `twitter`
  (`card: "summary_large_image"`, the same title, description and picture). In every other
  case return exactly what it returns today. The `title` line does not change.
- `src/app/h/[handle]/preview/route.tsx` (new): the picture. It never asks who is signed in.
  `publicProfile(handle)`; nothing found means the plain "Not found." with `no-store`, as the
  photo's address answers. Otherwise the photo's id from `photosOf` and its bytes from
  `photoFor(null, id)`, the letter when either gives nothing. Drawn with `ImageResponse`, then
  turned into a JPEG with `sharp`. `export const dynamic = "force-dynamic"`, as the page has.
- `docs/for-the-lawyer.md`: a new section 38 with the points below.
- `docs/module-record.md`: one line.

**What the framework's documents and code say, for whoever builds it.**

- A picture's address in the page's head must be a full address, or a base address must be
  set; a bare path fails the build (`generate-metadata.md`, "metadataBase"). The full address
  comes from `hostPageAddress`, so no base address is set.
- For a page built fresh on each visit, the framework sends the head's tags late, inside the
  page body, except to visitors it knows as preview readers by their name. Its own list
  (`next/dist/shared/lib/router/utils/html-bots.js`) has Facebook's reader, WhatsApp, X, Slack,
  Discord, LinkedIn and Apple. Telegram is not on it. Instagram and iMessage are not on it by
  their own names; as far as the builder knows they call themselves Facebook's reader (and
  iMessage X's as well), which is not checked here and belongs to the real try below.
- The drawing tool knows only flexbox layouts and has one built-in font, Geist Regular. For a
  character that font lacks it calls `fonts.googleapis.com`, and for an emoji
  `cdn.jsdelivr.net` (read in `next/dist/compiled/@vercel/og/index.node.js`). No option
  switches that off, so the route only ever hands it text that passed the rule of choice H.
- Left alone, the drawing tool tells everyone to keep the picture for a year
  (`public, immutable, max-age=31536000`, same file). The route sends its own answer with
  `private, max-age=300`.
- Not used: the framework's file `opengraph-image.tsx`. It adds its tags by itself to the page
  and to every page below it, also to a page that cannot be shown; it is kept by the framework
  unless told otherwise; and it sends a PNG. A plain route says exactly what this plan says.
  The build confirms that a route file may end in `.tsx`.

## It must prove

**Tests of the plain rules:** the title and description with and without a confirmed account;
"Maya", "José" and the price's own characters can be drawn; "마야" and "Maya ✨" cannot, and
the line is then "Book a video call."; the code changes when the photo, the price or a name
changes and stays the same otherwise.

**A check script, `scripts/link-preview-check.ts`,** against the app running on a scratch
database of the builder's own (the shared test database is not touched). It makes its own
people and removes them.

- Maya's page, read as Facebook's, WhatsApp's, X's and Slack's readers name themselves: the
  title, description, picture address, width, height and card kind are inside `<head>`, the
  picture's address is a full one on the public address, and the tab title is as before.
- The picture: answers 200 as a JPEG, 1200 by 630, under 300 kilobytes, with
  `private, max-age=300`; for a host with a photo and for one without.
- A page that is unknown, hidden, waiting, declined, suspended or closed: the head is the same
  in all six and carries no card; the picture address gives the same "Not found." in all six.
- Maya hides her page: the very next request for the picture is "Not found.".
- A member signed in on a hidden page: no card in the head, "Not found." for the picture.
- A paused host and a host with no open hours: the ordinary card.
- A locked photo: the card with the letter.
- A Korean name and a name with an emoji: the picture is made, and nothing was fetched from
  outside (the script calls the drawing with the network's door replaced by one that records).
- Maya changes her price: the description and the picture's code change.

**A look.** The builder opens the picture for four hosts (with a photo, without one, a very
long name, a Korean name) and puts the four pictures into the pull request for the founder.

**The scripts that read the host page** (among them `journey-check`, `accounts-check`,
`home-check` and `photo-check`) are run as well; they read the tab title and the heading,
which do not change.

## What cannot be checked on this computer

- How WhatsApp, iMessage, X, Instagram, Facebook and Slack really draw the card, and how long
  each keeps it. They only read addresses on the open internet.
- A real try needs the site on a public address. Before go-live that can be a temporary tunnel
  with a made-up host: someone pastes the tunnel link into WhatsApp, iMessage and Slack and
  looks. It shows the local test site to the outside for a few minutes, so it waits for the
  founder's yes.
- At go-live `PUBLIC_APP_URL` must be the real public address. If it is not, the card points
  at a picture nobody can reach and the apps show no picture.

## For the lawyer (goes into `docs/for-the-lawyer.md` in the build)

1. **Copies held by others.** When a link is posted, other companies fetch a picture holding
   the host's photo, account name, typed name and price, and keep it. Connect cannot delete
   those copies when the host hides her page, removes her photo, closes or deletes her
   account. Do the Privacy Policy and the Host Agreement need to say so, and is the host's
   posting of her own link enough of a basis?
2. **A photo removed by Connect.** A photo taken down, or locked under "Remove and report",
   may live on inside cards made earlier. Does Connect owe anyone a notice or a request?
3. **An old price.** A card made last month can show $20.00 after Maya raised her price. The
   page and the booking step always show the real price before anyone pays. Is the old card a
   misleading price?
4. **"Book a video call with Maya."** on the card of a host who is paused or takes no calls.
5. **Networks' names in the picture.** "YouTube @mayacooks" now travels as a picture into
   other networks' apps (see section 13, "Things other people own").

## Not built now

- A card for Connect's front page or any other page.
- A name in another script, or an emoji, drawn inside the picture. It needs a font for each
  script shipped with the app. Also not built: keeping the Latin part of "Maya ✨".
- A limit on how often the picture may be asked for, or keeping finished pictures for a few
  minutes. Each request draws one; if that becomes a load, this is the fix.
- Telegram and other apps that are not on the framework's list. If their cards stay bare, one
  setting adds them.
- A sentence for hosts beside "Copy your link" that says what the card shows.
- A bolder font or a logo in the picture.

## Open questions for the founder

None that stop the build. Three to look at:

1. The copies that other apps keep (the "one thing to know" above). The plan goes ahead on the
   reading that this is wanted, since it is what a card with a photo means.
2. Choice H: a name in another script or with an emoji is missing from the picture, though not
   from the text under it.
3. Choice N: a paused host's card looks like any other.
