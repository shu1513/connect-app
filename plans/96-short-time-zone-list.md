# Plan 96: a short list of time zones

Where a person chooses a time zone, the list had every zone in the world: about 420 names such
as "America/Los Angeles". On 7 December 2026 the founder said: "there are so many choices.
shouldn't we just have fewer, but common choices such as pacific time, etc?" Fable proposed the
list below, built from the countries a host can be based in; the founder said "build it".

The list is in two places on the website (the host's Calendar page, "Calendar time zone", and
"Your account") and in the same two places in the phone apps.

## What the founder decided

1. **A short list of common time zones with plain names**, in place of the long one.
2. **The list is built from the countries hosts can be in** (39 today: the 33 of plan 27 and
   the six of plan 78). The founder asked which zones those countries use, and whether all the
   world's clock times (about 38) should be listed; Fable advised against it, and the founder
   went with the list from the host countries.
3. **On the website and in the phone apps.**

## The list

Three groups, 24 lines. (Fable said "about 20" to the founder, and built 21 first. Then the
automatic checks on GitHub showed that Manitoba, Alberta and British Columbia stopped changing
their clocks in 2026, so each needed a line of its own: see "What the checks found" below.)

**United States and Canada**
- Eastern Time (New York, Toronto)
- Central Time (Chicago)
- Mountain Time (Denver)
- Arizona (Phoenix)
- Pacific Time (Los Angeles)
- Alaska (Anchorage)
- Hawaii (Honolulu)
- Atlantic Time (Halifax)
- Newfoundland (St. John's)
- Manitoba (Winnipeg)
- Saskatchewan (Regina)
- Alberta (Edmonton)
- British Columbia (Vancouver)

**Europe**
- Western Europe (London, Dublin, Lisbon)
- Central Europe (Paris, Berlin, Madrid, Rome)
- Eastern Europe (Athens, Helsinki, Bucharest)

**Asia and Pacific**
- Singapore, Hong Kong
- Japan (Tokyo)
- Australia (Sydney, Melbourne)
- Australia (Brisbane)
- Australia (Adelaide)
- Australia (Darwin)
- Australia (Perth)
- New Zealand (Auckland)

Arizona, the four provinces from Manitoba to British Columbia, Brisbane and Darwin have their
own lines because they do not change their clocks in summer, while their neighbours do.

## How it works, with examples

- **Ana in Los Angeles** opens her Calendar page. The list shows "Pacific Time (Los Angeles)",
  already chosen. She opens it and sees 24 lines in three groups, and "More time zones…" last.
- **Jonas in Vienna.** His phone reported "Europe/Vienna" when he signed up, and that is what
  is saved. Vienna keeps the same clock as Paris, so the list shows "Central Europe (Paris,
  Berlin, Madrid, Rome)" as chosen. When he saves, his zone stays "Europe/Vienna": the line
  stands for his own zone, it does not replace it. (His zone is also how the country shown
  first is guessed when he applies to host, so it must not quietly become France's.)
- **Priya in Mumbai**, a customer. India is not on the short list. Her own zone is the first
  line of her list, by its city: "Kolkata", already chosen. The 24 lines follow.
- **Sam, who is travelling**, wants a zone that is not on the list. He chooses "More time
  zones…". The list becomes the full one, as it was before, and reads "Choose a time zone…"
  until he picks one. "Back to the short list" is its first line.

Nothing changes about which zones Connect accepts: every zone is still accepted when it is
sent, and nobody's saved zone is changed by this.

## Fable's choices (not confirmed one by one)

- **The names of the lines**, and "Western Europe (London, Dublin, Lisbon)" for the line Fable
  first called "UK Time (London)": the same line serves Ireland and Portugal.
- **Which zones stand under a line.** For each line, the main zones of the host countries that
  keep exactly the same clock (for Central Europe: the 21 countries' own zones). A zone that is
  not under a line is shown by its city as the first line (a host in a small place whose phone
  reports a rarer zone name sees that name, and nothing is wrong).
- **Manitoba, Alberta and British Columbia each have a line, and none stands under another
  line**, though Edmonton and Regina keep the same clock today: a machine with older zone data
  still gives the three their old clocks, and a line of its own is right on every machine.
- **A zone outside the list is named by its city only** ("Kolkata", not "India (Kolkata)" as
  Fable's example to the founder said): the city comes from the zone's own name, so the website
  and the phones always say the same.
- **The chosen line stays in its place in the list**; only a zone outside the 24 lines is put
  first.
- **The full list keeps the technical names** ("America/Los Angeles"), in the order of the
  alphabet, as before.
- **In the phone apps** the 24 lines are rows under "Change", the current one ticked, with
  "More time zones" last, which opens the search box that was there before. A zone picked from
  the search and not saved yet has a ticked row of its own, first.
- **"More time zones…" cannot be chosen until the page's script runs** (it is the script that
  swaps the list). In a browser where the script did not load, the short list still works and
  that one line stays grey, so it is never sent in place of a zone.
- **An app with this change still reads a server from before it** (no short list is sent
  then): it shows the search alone, as before.

## What is built

- `src/lib/time-zones.ts`: the 24 lines in their groups (`ZONE_GROUPS`), `zoneChoices(own)`
  (the list for one person) and `zoneList(own)` (the same as one flat list, for the phones).
- `src/components/time-zone-select.tsx`: the list on the website, short first, with "More time
  zones…" and "Back to the short list".
- `src/lib/app-door/account.ts`, `calendar.ts`, `types.ts`: the phones are sent the short list
  as finished lines (`common`), beside the full list they had (`zones`).
- `mobile/src/app/(tabs)/account.tsx`, `mobile/src/app/hosting/calendar.tsx`, with
  `mobile/src/lib/where-rules.ts`, `account-rules.ts` and `calendar-rules.ts`.

No change to the database.

## What is not built, and why (kept up to date)

- **Sentences that name a zone still print the technical name**, for example "Times are in
  your calendar's time zone (America/Los Angeles)." The founder asked about the list of
  choices. It can be built: the same names can be used there. Offered to the founder.
- **A person with no saved zone, in the phone apps**, sees their phone's zone under its
  technical name until they save. (Rare: since 2 December 2026 the device's zone is saved at
  sign-up, pull request 208.) The phone is sent finished lines made from the saved zone, and there is
  none.
- **A full list with plain names.** Naming 420 zones by hand is not worth it for a list few
  people open.

## What the checks found

The first list had "Central Time (Chicago, Winnipeg)" and "Mountain Time (Denver, Edmonton)",
with Winnipeg and Edmonton standing under those lines. The tests passed on Fable's machine and
failed on GitHub: its zone data is of 2026, the machine's Node had data of 2024. This Mac's own
zone data (2026f) says the same as GitHub: Winnipeg is five hours behind London's winter time
all year, Edmonton six, Vancouver seven. So Manitoba, Alberta and British Columbia stopped
changing their clocks, and a host in Winnipeg under "Central Time" would have seen a wrong name
for half the year. Each province now has its own line.

**For the founder to know:** how Connect works out a time in a zone comes from the zone data
of the machine it runs on. A server whose data is older than 2026 would still move the clocks
of those three provinces. The second part, below, is about that.

## How it is checked

- Unit tests: the list has 24 lines and no zone twice; each line's name is pinned to its zone; every zone in it is one Connect accepts
  on this machine; every zone under a line keeps the same clock as the line's own zone through
  a whole year; a person's own zone is kept as the line's value; a zone outside the list comes
  first by its city.
- The phones' own tests for what they are sent, and the app's bundle (`npx expo export`).
- A look in a real browser at the list itself, on a throwaway page with four people (Los
  Angeles, Vienna, Mumbai, nothing saved): the short list, the own zone chosen, what the form
  would send, "More time zones…", a pick from the full list, and back. Not looked at on the
  Calendar page and "Your account" themselves, signed in: placing the test host's login in the
  browser was refused in that session. The two pages hand the list the same two things as
  before, and the code that saves is unchanged.
- Not looked at on a phone: the test build on the iPhone simulator was not signed in, and
  signing a test person in was not possible in that session.


## Second part: a server with old time zone data says so (7 December 2026)

After the merge the founder asked Fable to check the live server's zone data ("Yes, check it").

**What was found.** There is no live server yet: the website runs only on the founder's Mac.
Connect follows daylight saving because it saves a zone by its name and asks the program that
runs it (Node) what the clocks there say. That program on the Mac was version 23.9 with zone
data of 2024. Asked for a January day, the code that works out open times answered one hour
off for Winnipeg, Edmonton and Vancouver. GitHub's checks run on Node 24 and were right.

**What the founder decided:** "Yes, do both": update Node on the Mac, and add a warning inside
Connect for a server whose zone data is older than 2026.

**Done on the Mac.** Node 24.23 (zone data 2026e) is installed beside the old one and is now
the one that starts. The old 23.9 is still on the disk, so websites that were already running
keep running until they are started again; they are on the old data until then.

**Built.**
- `src/lib/time-zones.ts`, `placesWithOldClocks`: asks this machine the hour on the clocks of
  Winnipeg, Edmonton and Vancouver at one winter moment. Current data says 13, 12 and 11; older
  data says an hour less. The answer is the provinces it gets wrong, by name: the three changes
  came into the zone data one after another, so a machine can know one and not the others.
- The health address (`/api/health`, `src/lib/health.ts`) answers "not healthy" while the data
  is old, and our own log says why. It is the one address something outside asks every few
  minutes, so a server set up with an old Node is noticed at once.
- The Admin page shows a red box on top that names those provinces, with the reason in plain
  words and what to do (`src/components/old-zone-data-box.tsx`). Nothing is shown on a server
  with current data.
- `package.json` says the website needs Node 24 or newer (`engines`), which hosting services
  read when they choose a version. That is a floor and not the cure: the first versions of
  Node 24 are older than these changes. The cure is the newest Node, and the box says so.

**Fable's choices (not confirmed one by one).** The warning asks about these three provinces
only: it is the one change Connect knows it needs. It is not a general "how old is the data"
check. The health address says "not healthy" for it, though it was made to watch money: a
server that shows wrong times should be noticed as fast. Hosts and customers are told nothing:
only the founder can do something about it.

**What is not built, and why.** A warning for the NEXT time some country changes its clocks:
nobody can know today which place to ask about. Keeping Node up to date is the cure; the box
shows that the check exists, and a new place can be added to its list in one line.

**How it is checked.** Unit tests (the hours of older data are seen; one province alone is
named alone; the real reading of a clock is tried on places whose rules did not change). No
test demands current data of the machine it runs on: on an old machine the warning is the
right answer, not a failed test. Seen in a real browser, the same code started twice: under the old
Node the red box is there and the health address's log names the zone data; under Node 24 the
box is gone and the log does not name it. The box was seen on a throwaway page that shows only
the box, not on the Admin page signed in (no admin sign-in in that session).
