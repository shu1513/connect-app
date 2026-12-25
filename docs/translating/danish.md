# Danish: how this app speaks

The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

For whoever writes or checks the Danish sentences in `src/words/da/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Danish.

## The voice

- **"du", never "De".** Lower case: "du", "din", "dit". Every Danish app speaks this way, Instagram and
  TikTok too.
- Short, whole sentences. **No word for "please":** Danish apps write the plain request ("Prøv igen.",
  "Log ind igen."); "venligst" sounds stiff and is not used.
- The words Instagram, Facebook and Google use in Danish are taken as they are: "Log ind", "Log ud",
  "adgangskode", "mailadresse", "Fortsæt med Facebook", "Glemt adgangskode?", "Bloker", "Anmeld".
- No explaining text that English does not have.

## Words that are fixed

| English | Danish | Why |
| --- | --- | --- |
| call | opkald ("videoopkald") | it rings, like a phone call; never "møde" or "samtale" |
| host | vært | the role's name in Danish apps; "Bliv vært", "værtsside", "værtsprofil", "værtsaftale" |
| hosting (a heading) | Værtskab | |
| customer | kunde | |
| account | konto (plural "konti") | |
| sign in / sign out | log ind / log ud | the noun is "login": "loginsiden", "Login med Facebook" |
| sign up | oprette en konto | "Opret konto" on the button; not "tilmeld dig", so the sentence and the button say the same |
| password | adgangskode | never "kodeord" or "password" |
| email (the address) | mailadresse | as Google and Facebook write it in Danish; not "e-mail" |
| email (a message) | mail | "Tjek din mail", "Vi har sendt dig en mail" |
| second step | andet trin | the code after the password; "godkendelsesapp", "backupkoder" |
| held (money, before it is taken) | reserveret | see the note under this table |
| taken (money) | trukket ("trækkes den …") | the bank's own word |
| cancel (a held payment, a request, a call) | annullere | |
| cancel (a membership) | opsige ("opsigelse") | |
| member / membership | medlem / medlemskab | |
| project / contribution | projekt / bidrag | |
| tip | drikkepenge | always plural in Danish: "drikkepenge, der kun er reserveret"; never "tips", which means advice |
| connect / unlink | forbind / frakobl | "Forbind Google Kalender", "Frakobl Google Kalender?" |
| block / unblock | bloker / fjern blokering | Instagram's words |
| report (a person) | anmelde | Instagram's word |
| ID | ID | "Dit ID", "Bekræft dit ID" |
| payouts | udbetalinger | |
| ratings | bedømmelser | |
| terms | vilkår | "Betalingsvilkår", "privatlivspolitik" |
| one-on-one | på tomandshånd | "videoopkald på tomandshånd"; the Danish idiom for two people in private |
| paused | sat på pause | |
| book (a call, a time) | booke | never "reservere": that word is for money here |

**"Held" is "reserveret", and this needs the founder's or a native reader's eye.** The rule for every
language is: the bank's own word, and never "reserved", which is for a time. In Danish the two pull apart:
"reserveret" IS the bank's own word for a pending card charge (every Danish bank statement and web shop says
"beløbet reserveres på dit kort og trækkes først, når …"), and Danish has no second everyday word for it
("tilbageholdt" sounds as if money were kept from you). So Danish keeps the two apart the other way round:
**money is "reserveret", a time or a call is always "booket", never "reserveret".** A later "Reserve" button
for a time must therefore be "Book" in Danish. If the founder would rather keep "reservere" for a time,
"held" would become "tilbageholdt" in three sentences (`account-web`: `projectsLead`, `held`, `tipsLead`).

The founder's other wording rules hold in Danish too: before a call, money is "reserveret" and a card is
"bekræftet", never "betalt"; a customer is never told a request was "afvist"; a call is never "gratis".

## How things are written

- **Quotation marks are ”…”** (the same raised sign, U+201D, before and after), as Apple and most Danish
  apps and newspapers on screen write them: ”Glemt adgangskode?”, ”Opret konto”. Not „…“ and not »…«,
  which are for books. Where the English sentence has a blank for a button ({button}, {switch}, {forgot}),
  the blank is kept inside the marks and the app fills it in.
- **A link that a sentence names in plain words is quoted exactly as the link says it:** ”Glemt
  adgangskode?”, with its question mark (`forgotLink` in `sign-in`).
- **The app's name and people's names never get an ending and are never joined to a word.** "din konto hos
  {app}", "appen {app}", "hjemmesiden for {app}", "et opkald med {host}", "{amount} til {host}"; not
  "{app}-konto", not "{app}s hjemmeside", not "{host}s".
- **The names of the legal documents stay in English**, as the documents are named. They stand bare after
  the verb, which needs no ending in Danish: "… accepterer du <first>{first}</first> og
  <second>{second}</second>"; for a new version "… accepterer du den opdaterede version af …". The short
  names at the foot of a page are Danish ("Vilkår", "Værtsaftale").
- **A tick box's label is a plain request with "mig", as in English:** "Send mig en påmindelse på mail før
  mine opkald". Danish has one form of the verb for everyone, so nothing has to be avoided here.
- **A date the device writes** (`<when></when>`) stands after "den": "trækkes den <when></when>".
- **A comma stands before "og" between two requests:** "Tjek din forbindelse, og prøv igen."
- **After a colon, a whole sentence starts with a capital:** "Et trin mere: Indtast …".
- **No accent on a request:** "Accepter", "Kopier", "Bloker", "Abonner", "Opdater" (as Apple and Google
  write); only "én gang" and "dér" keep theirs, where the word would be misread without.
- **A status line agrees with what it is said of.** A contribution is "et bidrag", so its lines are neuter
  ("Aktivt."); a tip is "drikkepenge", plural. A line made from a verb keeps its plain form for both
  ("Betalt.", "Reserveret på dit kort", "Annulleret"), as Danish does after "er" and "bliver".
- A plural has the two Danish forms: `{minutes, plural, one {# minut} other {# minutter}}`.
- "Google Kalender", "Apple Kalender" and "Outlook" as those companies write them in Danish. Google,
  Facebook, Instagram, TikTok, YouTube, Safari, Chrome, App Store, Google Play stay as they are; a
  compound with one takes a hyphen ("Facebook-konto", "Outlook-kalender").
- Three dots for "busy" are one sign, as in English: "Gemmer…".
