# Plan 188: a third way a host's page can stand, "Unlisted"

**The founder (28 December 2026):** "also, should we add the unlisted status also for the hosts? so only people
with the link of the host's url can see the host? the host is not searchable via the search". Asked whether
people may follow such a host and what the state is called: "yes they can follow, call it "unlisted"".

Before, a host's page stood one of two ways: public (everyone finds her), or hidden (nobody finds her, and her
address says "not found" to everyone but her members and the people she invited).

## What it is

Jordan is a host. On her Hosting page, at the bottom of "My host profile", she now reads "My page" and one small
bar of three words: **Public | Unlisted | Hidden**. A press on a word chooses it.

- **Public.** As before: anyone finds her, in the search, in "Hosts to explore", as a suggested host, and through
  Google.
- **Unlisted.** Her page opens for anyone who has its address, signed in or not, exactly as a public page does.
  Sam, who got her link in a message, can book her, call her while she is available now, follow her, see her
  posts, become her member and send her a thank-you. But nobody comes across her: she is not in the search (not
  by her name, and not by her whole address typed into it), not in "Hosts to explore", not suggested to anyone,
  not in the list of pages we give to search engines, and her page tells a search engine not to list it.
- **Hidden.** As before.

Calls already booked still happen, whichever she chooses.

## The rule in the code

One new field on her profile, `unlisted`, which only says something while `hidden` is false. The two are written
together by one function, `setPageVisibility` (src/lib/profiles/profiles.ts), so they are never both set.

Everything that asked "is her page open to everyone?" (`hidden` false) is unchanged, and so treats an unlisted
page as a public one: booking, "Call now", following, her posts in her followers' feed, the "Available now" row
her followers see, members, thank-yous, messages, her link to share, her photo.

Only the places where a person comes across a host they did not look for by address ask the new field too:

1. the search, "Hosts to explore" and the list for search engines (`canBeFound` in src/lib/profiles/search.ts,
   the one piece all three use);
2. suggested hosts (`candidates` in src/lib/suggestions/suggestions.ts), and with them the suggested posts in
   the feed;
3. her own page (src/app/h/[handle]/page.tsx): it says "noindex, nofollow" to a search engine and leaves out the
   facts for machines;
4. another host's list of followers (src/lib/follows/followers.ts): when Jordan follows Maya, Maya's list shows
   Jordan as a follower with no link to Jordan's host page, as for a host whose page is hidden.

## The words

"Unlisted" is the founder's word. The rest are mine:

- the label "My page" and the words "Public" and "Hidden" on the bar;
- at the top of her Hosting page, before her address: "Your page is unlisted:" (a public page shows the address
  alone, as before);
- after a press: "Your page is now unlisted. It opens with its link and is not in the search.", "Your page is now
  public.", and for hidden the sentence there was;
- in the email when her page goes live while unlisted: "Your host page is approved and unlisted: {url}";
- "Available now" for a host whose page is hidden now says: press "Public" on the Hosting page (it named the old
  button "Stop hiding my profile").

The old text button "Hide my profile (calls already booked still happen)" is gone from the website. An installed
copy of the phone apps from before this plan still gets its one button, and its "show again" means "Public".

## My own choices, not the founder's words

- An unlisted page keeps its card for a chat app (the picture and title WhatsApp or iMessage draw from a link):
  she sends her link herself, and the card is what makes it look right.
- An unlisted host is not found by her whole address typed into the search either. The address bar opens her.
- When an unlisted host follows another host, that host gets no link to her page (point 4 above).
- People who already know her keep their own ways to her: the hosts they follow, the people they had a call with.
- Staff read "unlisted by the host" beside her on the admin pages.

## The phone apps

The Hosting screen shows the same bar under her profile's line (the apps' small bar of words, which now holds
three). A press sends the new step `visibility`. The search, the explore list and suggestions come from the
server, so an unlisted host is in none of them there either.

## What is not built, and why

- **Nothing new for members.** A member of an unlisted host is treated as a member of a public one.
- **No change to the Host Agreement.** It says "You can stop it by hiding your page" about being handed to search
  engines. That stays true. That "Unlisted" stops it too is a point for the lawyer (docs/for-the-lawyer.md,
  section 138).
- **We do not ask search engines to drop a page** when she goes unlisted. Her page says "do not list", which a
  search engine follows the next time it reads the page; that can take days or weeks.
- **No translation yet.** The new words are English until the founder says "translate" (plan 171).

## Checked

`scripts/unlisted-page-check.ts` (new): her choice writes the two fields together; her unlisted page opens for a
visitor who is not signed in, with its card and "do not list"; the search, the explore list and the list for
search engines leave her out and keep her public twin; anyone can follow her; no link to her page on another
host's list of followers; hidden, her address is "not found" again. `scripts/app-hosting-check.ts` (the bar and
its step), `scripts/look-around-check.ts` and `scripts/suggestions-check.ts` (an unlisted host is never in
either; the suggestions script stops at once while suggested hosts are switched off, so it was run once with the
switch on for that run only). The real word pressed on the Hosting page in a hidden Chrome, at computer and phone
width, and in the phone app on the iPhone simulator. Not tried: an Android phone.
