# Hungarian: how this app speaks

For whoever writes or checks the Hungarian sentences in `src/words/hu/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Hungarian.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"te", never "Ön".** The app speaks to creators and their followers the way Instagram and TikTok do in
  Hungarian: "jelentkezz be", "a fiókod", "próbáld újra".
- Where English says "Please", Hungarian says "Kérjük," once, in front of the request ("Kérjük, próbáld újra.").
  The app speaks as "we" ("küldtünk", "elmentettük") where English uses a passive.
- Short, whole sentences. No explaining text that English does not have.
- A button is a noun in "-ás/-és" ("Mentés", "Bejelentkezés", "Fiók létrehozása"). A button that is the
  person's own choice may speak in the first person ("Előbb keresek egy házigazdát", "Megerősítettem: bejelentkezés").

## Words that are fixed

| English | Hungarian | Why |
| --- | --- | --- |
| call | hívás ("videóhívás" where English says "video call") | it rings like a phone call; never "beszélgetés" or "találkozó" |
| host | házigazda | the role's name, as Zoom and Airbnb say it; "Házigazdaként" for the heading "Hosting", "házigazdai" as the adjective |
| customer | ügyfél | "Ügyfélként:" |
| account | fiók | |
| sign in / sign up | bejelentkezés / regisztráció | "Fiók létrehozása" on the button |
| sign out | kijelentkezés | |
| email (the address) | e-mail-cím | "E-mail" alone on a short field label; the message is "e-mail" |
| link | link | shorter than "hivatkozás", and what people say |
| confirm (an address) | megerősít | |
| second step | második lépés | the code after the password; "hitelesítő alkalmazás", "tartalék kód" |
| held (money, before it is taken) | zárolva / zárolt | the bank's own word for a pending amount ("zárolt összeg"); never "kifizetve", and not "foglalt", which is for a time |
| taken (money), charged | levon ("levonás", "semmit sem vonunk le") | |
| paid | kifizetve | only for money that was really taken |
| cancel (a held payment, a request) | visszavon | "Visszavonva; semmit sem vontunk le." |
| cancel (a call, a membership) | lemond | |
| member / membership | tag / tagság | |
| project / contribution | projekt / hozzájárulás | |
| tip | borravaló | |
| unlink | leválasztás | "Leválasztod a Google Naptárat?"; connecting is "összekapcsolás" |
| block / unblock | letiltás / tiltás feloldása | as Instagram says it |
| ID | személyazonosság | "Személyazonosság igazolása", "Igazolva." (an ID is "igazol", an address is "megerősít") |
| payouts | kifizetések | |
| paused (an account, a membership) | szünetel | not "felfüggesztve", which sounds like a punishment |
| one-on-one | négyszemközti | |
| book | foglal | "foglalj hívást" |
| time zone | időzóna | |
| terms | feltételek | "Házigazdai megállapodás" for the Host Agreement where the sentence is ours |

The founder's English wording rules hold in Hungarian too: before a call, money is "zárolva", never
"kifizetve"; a call is never "ingyenes"; a customer is never told a request was "elutasítva".

## How things are written

- **Quotation marks are „ ”** (low opening, high closing). A sentence that ends with a quoted button still
  gets its full stop after the closing mark, also after a question mark: „Elfelejtetted a jelszavad?”.
- **No suffix on a blank, ever.** Hungarian endings follow the vowels of the word, and the app cannot know
  them. A person's name stands after a colon or before a postposition: "foglalj hívást vele: {host}",
  "a foglalást nála: {host}", "{amount} {host} részére", "{project}, házigazda: {host}". An address stands
  after "erre a címre:". The app's name gets a noun that carries the ending: "a {app} alkalmazáshoz",
  "a {app} weboldalán", "a {app} felületén" (for "on {app}" and "your {app} account"); a subject line puts
  it after a dash ("… – {app}").
- **The article before a blank.** A person's name takes no article. "a {app}" is written with "a", because
  "Creator Blvd" starts with a consonant: if the app's name ever starts with a vowel, every sentence with
  "a {app}" needs "az" (search the files for `a {app}` and `A {app}`). "A {service}" is safe: it is only ever
  Google or Facebook. Where the first sound cannot be known, no article stands before the blank: a button is
  named in brackets or after a colon ("Ha megnyomod a gombot („{button}”), …", "nyomd meg ezt: „{button}”"),
  and Instagram or TikTok stand in brackets ("Ebben az alkalmazásban ({app}) …").
- **"With Google / Facebook"** is said with "-fiókkal", which needs no ending on the name: "Folytatás
  Google-fiókkal", "Bejelentkezés Facebook-fiókkal"; in a sentence with a blank, "a {service} segítségével".
- **A sentence that names the "Forgot password?" link in plain words quotes exactly `forgotLink`:**
  „Elfelejtetted a jelszavad?”. If that link's words change, change `needsPassword` (facebook),
  `outsideFacebookOnly`, `outsideNeverConfirmed` (sign-in) and `existsText` (sign-in-emails) with it; the
  article "az" before the quote in those sentences depends on its first letter.
- **The names of the legal documents stay as the documents are named** ("Terms of Service"), after a colon:
  "elfogadod ezeket a dokumentumokat: …"; for a new version, "ezeknek a dokumentumoknak a frissített
  verzióját: …". The short names at the foot of a page are Hungarian.
- **The label of a tick box is written from the person's side:** "E-mailes emlékeztetőt kérek a hívásaim
  előtt", "Betöltöttem a 18. életévemet."
- **A date the device writes (`<when></when>`)** ends in a full stop in Hungarian ("jan. 6."), so it stands in
  brackets or before a dash, never right before our own full stop.
- **Plurals:** Hungarian has the forms `one` and `other`, but a noun after a number stays singular, so both
  say the same: `{n, plural, one {# perc} other {# perc}}`.
- "Google Naptár" and "Apple Naptár" as Google and Apple write them; "Outlook", "App Store", "Google Play",
  "Safari", "Chrome" stay as they are and may take an ending with a hyphen where spelling asks for one
  ("App Store-ban", "Chrome-ban", "Outlookkal").
- Compounds with a name get a hyphen: "Facebook-fiók", "Google-bejelentkezés", "Outlook-naptár"; and
  "e-mail-cím" has two.
- Three dots for "busy" are one sign, as in English: "Mentés…".
