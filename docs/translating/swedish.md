# Swedish: how this app speaks

For whoever writes or checks the Swedish sentences in `src/words/sv/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Swedish.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"du", never "ni"** to one person, lower case, as Instagram and TikTok write in Swedish. "Ni" is only
  for two people together ("Ni kan ha samtal med varandra igen").
- Short, whole sentences. **No word for "please":** Swedish apps ask with the plain verb ("Försök igen.",
  "Logga in igen."). "Vänligen" sounds like a letter from an authority and is not used.
- No explaining text that English does not have.

## Words that are fixed

| English | Swedish | Why |
| --- | --- | --- |
| call | samtal | the word for a phone call; "videosamtal" where English says "video call". Never "möte" |
| one-on-one | på tu man hand | the everyday idiom; not "en-till-en" |
| host | värd | the role's name; "värdsida", "värdprofil", "värdavtal"; "Hosting" as a heading is "Som värd" |
| customer | kund | |
| account | konto | "ditt konto hos {app}" |
| sign in / sign up | logga in / registrera dig | "Skapa konto" on the button; "inloggning", "registrering" as nouns |
| sign out | logga ut | |
| email (the address) | e-postadress | "E-post" alone on a short field label, and for the channel ("Kolla din e-post") |
| email (one message) | mejl | "Vi har skickat ett mejl till dig"; "Mejla mig …" on a tick box |
| link | länk | |
| password | lösenord | "Glömt lösenordet?" is the link's exact words |
| second step | andra steg | the code after the password; "autentiseringsapp", "reservkoder" |
| held (money, before it is taken) | reserverat | the banks' own word on a Swedish statement ("reserverat belopp"). See the note below |
| taken (money) | dras | "dras den …", "inget dras", "inget drogs" |
| paid / paid back | betalt / betalades tillbaka | |
| cancel (a held payment) | avbryta | "Avbruten; inget drogs." (of a tip) |
| cancel (a membership) | säga upp | |
| cancel (a booked call) | avboka | a request is "dra tillbaka" |
| book (a call, a time) | boka | never "reservera" for a time: that word is kept for money |
| member / membership | medlem / medlemskap | |
| project / contribution | projekt / bidrag | "Projekt du stöttar" |
| tip (in a record) | dricks | an uncountable word: "dricks du har gett", "dricks som bara är reserverad" |
| connect (a calendar, an account) | ansluta | "Anslut Google Kalender", "Ansluten till …" |
| unlink | koppla från | "Koppla från Google Kalender?" |
| block / unblock | blockera / avblockera | as Instagram says it |
| report (a person) | anmäla | |
| ID | legitimation | "Bekräfta din legitimation"; the footer's "Identity check" is "Identitetskontroll" |
| confirm | bekräfta | never "verifiera" |
| payouts | utbetalningar | |
| ratings | betyg | |
| notifications | aviseringar | |
| time zone | tidszon | |
| terms / Privacy Policy | villkor / integritetspolicy | |

**"Held" is "reserverat" on purpose.** The founder's English rule says money is "held", never "reserved",
because "Reserve" is the word for a time. In Swedish it is the other way round: every bank writes
"reserverat belopp" for a charge that is not taken yet, and a time is always "bokad". So the two never
meet, as long as a time is never called "reserverad". If the founder wants another word for money,
"spärrat" is the only other candidate, but it also means a blocked card.

The founder's other English wording rules hold in Swedish too, and are written here as each part of the
app is moved: before a call a card is "confirmed", never "paid"; a customer is never told a request was
"declined"; a call is never "gratis"; the fee is named by what it is for.

## How things are written

- **Quotation marks are ” ”** (the same sign at both ends): ”Skapa konto”, ”Glömt lösenordet?”.
- **A button or link that a sentence names is quoted with exactly the button's Swedish words.** Every
  sentence that sends a person to "Forgot password" quotes ”Glömt lösenordet?” (`forgotLink` in `sign-in`).
  Where the English sentence has a blank for it ({button}, {switch}, {forgot}), the blank is kept inside ” ”.
- **Nothing is glued to a blank.** No genitive "-s" and no hyphen on the app's name or a person's name:
  "ditt konto hos {app}", "appen {app}", "webbplatsen för {app}", "ett samtal med {host}", "{amount} till
  {host}"; never "{app}-konto" or "{host}s".
- **The names of the legal documents stay as the documents are named** ("Terms of Service"), bare and
  without an ending: "godkänner du <first>{first}</first> och <second>{second}</second>", and for a new
  version "den uppdaterade versionen av …" (one document) or "de uppdaterade versionerna av …" (several).
  The short names at the foot of a page are Swedish, and so is "värdavtalet" in a heading.
- **A date the device writes (`<when></when>`) stands bare, with no "den" before it:** "dras
  <when></when>", "För ditt samtal <when></when>". A Swedish short date can end in a full stop ("6 jan.").
- "Google", "Facebook", "Instagram", "TikTok", "Safari", "Chrome", "Outlook", "App Store", "Google Play"
  stay as they are. The calendars are "Google Kalender" and "Apple Kalender" ("Apples Kalender" for
  "Apple's Calendar"); Outlook's is "Outlook-kalender".
- **The label of a tick box is written from the person's side, as English does:** "Mejla mig en påminnelse
  före mina samtal", "Jag är 18 år eller äldre."
- **A status line takes the gender of the thing it is said of.** A contribution and a membership are "ett"
  words: "Reserverat", "Betalt", "Pausat", "Avslutat". A tip ("dricks") is an "en" word: "Reserverad",
  "Betald", "Avbruten", "av den". A person is "Inbjuden", "Avblockerad". If a line ever has to serve an
  "en" and an "ett" thing at once, use a verb instead ("Avbryts", "Pågår").
- A plural has the two Swedish forms: `{n, plural, one {# minut} other {# minuter}}`,
  `one {# timme} other {# timmar}`.
- Three dots for "busy" are one sign, as in English: "Sparar…", "Loggar in…".
- After a colon a small letter follows ("Ett steg till: ange …").
