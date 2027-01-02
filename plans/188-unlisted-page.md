# Plan 188: a third way a host's page can stand, "Unlisted"

**The founder (28 December 2026):** "also, should we add the unlisted status also for the hosts? so only people
with the link of the host's url can see the host? the host is not searchable via the search". Asked whether
people may follow such a host and what the state is called: "yes they can follow, call it "unlisted"".

Before, a host's page stood one of two ways: public (everyone finds her), or hidden (nobody finds her, and her
address says "not found" to everyone but her members and the people she invited).

## What it is

Jordan is a host. On her Hosting page, at the bottom of "My host profile", she now reads one line, **"My page:
Public"**, with a small grey underlined **"Change"** beside it. "Change" opens three radio buttons, **Public**,
**Unlisted** and **Hidden**, each with one line of what it does. Nothing changes when she picks one: a **"Save"**
button appears while her pick is another than the saved one, and only "Save" makes it so. Then the part folds
back to the one line, "My page: Unlisted".

This is the founder's design (28 December 2026). The first build was one bar of three words, where a press on a
word changed her page at once. He: "I don't think it should be like this because it makes it easy to switch. and I
think it should be a radio button with explanation of each one with a confirmation." Then, on the pictures of
that: "how about we just see "My page: public" with a small grey underlined text "change", which when you click,
it opens up this thing that you are showing me with the 3 options and "Save button"". Astra, asked for its view,
said the same: one "Save" for every choice, because making a private page public by accident is as serious as
breaking her link.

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

"Unlisted" is the founder's word, and so are the line "My page: Public" and the word "Change". The rest are mine:

- the words "Public" and "Hidden", and the button "Save" (not "Save profile": that button stands right above);
- the one line under each choice: "Anyone can find me in search." / "Only people with my link can find me. A
  search for my handle does not find me." / "Nobody can find my page. Calls already booked still happen." (The
  second sentence for "Unlisted" is the founder's wish, "People cannot find me by searching my handles in search.
  (something like that"; the wording is mine. The line for "Hidden" names no member: these words go to the phone
  apps, which never name a membership. Since 1 January 2027 the website says its own line under "Hidden": "Only my
  members can open my page and book me. Calls already booked still happen." The founder read "Nobody can find my
  page" and asked whether it is true; her members do open her page. The phone apps keep the old line.)
- at the top of her Hosting page, before her address: "Your page is unlisted:" (a public page shows the address
  alone, as before);
- after "Save": "Your page is now unlisted. It opens with its link and is not in the search.", "Your page is now
  public.", and for hidden the sentence there was;
- in the email when her page goes live while unlisted: "Your host page is approved and unlisted: {url}";
- "Available now" for a host whose page is hidden now says: choose "Public" on the Hosting page (it named the old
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

The Hosting screen shows the same under her profile's line: "My page: Public" with the small "Change", which
opens the three radio buttons and "Save". "Save" sends the new step `visibility`. The search, the explore list and suggestions come from the
server, so an unlisted host is in none of them there either.

## What is not built, and why

- **No second question after "Save"** ("Hide my page?"). "Save" is the confirmation, for each of the three.
- **No script on the website for the "Save" button.** The page's style shows it while the radio button that is
  saved is not the one picked. In a browser too old for that (before 2023), "Save" always shows; nothing breaks.
- **Nothing new for members.** A member of an unlisted host is treated as a member of a public one.
- **No change to the Host Agreement.** It says "You can stop it by hiding your page" about being handed to search
  engines. That stays true. That "Unlisted" stops it too is a point for the lawyer (docs/for-the-lawyer.md,
  section 139).
- **We do not ask search engines to drop a page** when she goes unlisted. Her page says "do not list", which a
  search engine follows the next time it reads the page; that can take days or weeks.
- **No translation yet.** The new words are English until the founder says "translate" (plan 171).

## Checked

`scripts/unlisted-page-check.ts` (new): her choice writes the two fields together; her unlisted page opens for a
visitor who is not signed in, with its card and "do not list"; the search, the explore list and the list for
search engines leave her out and keep her public twin; anyone can follow her; no link to her page on another
host's list of followers; hidden, her address is "not found" again. `scripts/app-hosting-check.ts` (the line, the
three choices with their lines, and the step behind "Save"), `scripts/look-around-check.ts` and `scripts/suggestions-check.ts` (an unlisted host is never in
either; the suggestions script stops at once while suggested hosts are switched off, so it was run once with the
switch on for that run only). "Change", a pick and "Save" pressed for real on the Hosting page in a hidden Chrome,
at computer and phone width ("Save" shows only while the pick differs, and goes again when she picks the saved
one), and in the phone app on the iPhone simulator. Not tried: an Android phone.
