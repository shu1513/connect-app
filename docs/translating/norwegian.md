# Norwegian: how this app speaks

For whoever writes or checks the Norwegian sentences in `src/words/nb/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Norwegian.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **Bokmål, in its moderate forms**, because the one Norwegian we have is also shown to a person whose phone
  says Nynorsk: "boken", "siden", "tiden", "listen" (not "boka", "sida"), past forms in "-et" ("endret",
  "blokkert", "koblet"), "frem", "ennå".
- **"du"**, lower case, as Instagram and TikTok speak. Norwegian has no polite form in use.
- **No "vennligst".** It reads stiff and translated. Where English says "Please try again", Norwegian says
  "Prøv igjen."
- **The possessive stands after the noun:** "kontoen din", "passordet ditt", "samtalene mine". Not "din konto".
- Short, whole sentences. No explaining text that English does not have.

## Words that are fixed

| English | Norwegian | Why |
| --- | --- | --- |
| call | samtale | the word phones and Instagram use for a call ("videosamtale" for "video call"); never "møte". "Anrop" is only the ringing itself |
| one-on-one | én-til-én | "én-til-én-videosamtaler" |
| host | vert | the role's name, as on Airbnb; "vertssiden", "vertsprofilen", "vertsavtalen"; "Bli vert" |
| hosting (a heading) | Som vert | "Vertskap" means the hosts of a party to most readers |
| customer | kunde | |
| account | konto | "Kontoen din"; "kontosiden din" for "your Account page" |
| sign in / sign up | logge inn / registrere seg | "Opprett konto" on the button; "innlogging", "registreringen" as nouns |
| sign out | logge ut | |
| email | e-post | the address is "e-postadresse"; "E-post" alone on a short field label |
| link | lenke | |
| second step | det andre steget | the code after the password; "Ett steg til", "Et siste steg" |
| book (a call) | bestille | "bestillingen" for the booking |
| held (money, before it is taken) | holdt av | never "betalt". Norwegian banks say "reservert", but that word is kept for a time, as the founder's rule says |
| taken (money) | trukket | "trekkes 6. jan."; "ingenting ble trukket" for "nothing was charged" |
| cancel (a held payment) | kansellere | a call is "avlyse", a request is "trekke tilbake", a membership is "si opp" |
| paused | satt på pause | the short state is "På pause" |
| member / membership | medlem / medlemskap | the plural of "medlemskap" is the same word |
| project / contribution | prosjekt / bidrag | |
| tip (in a record) | tips | the word food and taxi apps use; one "tips", several "tips" |
| unlink | koble fra | "Koble fra Google Kalender?"; connecting is "koble til" |
| block / unblock | blokkere / oppheve blokkering | as Instagram says it |
| report | rapportere | |
| ID | ID | "ID-en din", "Bekreft ID-en din", "ID-kontroll" |
| payouts | utbetalinger | |
| ratings | vurderinger | |
| terms | vilkår | "Personvernerklæringen" for the Privacy Policy |
| notifications | varsler | |

The founder's English wording rules hold in Norwegian too: before a call, money is "holdt av", never "betalt";
a call is never "gratis"; a customer is never told a request was "avslått"; the fee is named by what it is for.

## How things are written

- **Quotation marks are « ».** A button or link that a sentence names stands in them, with exactly the button's
  Norwegian words: «Opprett konto», «Fortsett med Facebook». A sentence that sends the person to "Forgot
  password" quotes the link as it is written on the sign-in page, with its question mark: «Glemt passord?».
- **The app's name and a person's name never get an ending and are never joined to another word.** "kontoen din
  hos {app}", "nettstedet til {app}", "appen {app}", "en samtale med {host}", "{amount} til {host}"; not
  "{app}-kontoen", not "{host}s".
- **The names of the legal documents stay as the documents are named** ("Terms of Service"): the documents
  themselves are in English. They follow "godtar du" with no article, like any name: "Ved å trykke på
  «{button}» godtar du <first>{first}</first> og <second>{second}</second>." For a new version: "den oppdaterte
  versjonen av …", and "de oppdaterte versjonene av …" for two or more. The short names at the foot of a page
  are Norwegian ("Vilkår", "Vertsavtale").
- "Google", "Facebook", "Instagram", "TikTok", "Safari", "Chrome", "Outlook", "App Store", "Google Play" stay as
  they are. Google's calendar is "Google Kalender"; Apple's is "Apple Kalender". A fixed company name may take
  the Norwegian "-s" ("Googles side", "Apples Kalender"); a blank never does.
- **The label of a tick box is written from the person's side and starts with "Få":** "Få en påminnelse på
  e-post før samtalene mine", not "Send meg …".
- **A date stands bare after the verb or noun, with no "på" or "den":** "trekkes <when></when>", "samtalen din
  <when></when>" (the device writes "6. jan." there).
- **After a colon, a whole sentence starts with a capital letter:** "Ett steg til: Skriv inn …".
- A plural has the two Norwegian forms: `{n, plural, one {# minutt} other {# minutter}}`. Hours and minutes
  together are joined with "og": "1 time og 30 minutter".
- "én" with its accent where the number one is meant ("innen én time", "én gang"); "en" is the article.
- Three dots for "busy" are one sign, as in English: "Lagrer…".
