# Czech: how this app speaks

For whoever writes or checks the Czech sentences in `src/words/cs/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Czech.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"vy", never "ty".** Instagram and TikTok both speak to people with "vy" in Czech ("Váš příběh",
  "Pro vás", "Nemáte účet? Zaregistrujte se"). Lower case: "vy", "váš".
- **No past-tense verb about the reader.** A Czech past tense shows gender ("zapomněl / zapomněla"), so a
  sentence is turned until it fits anyone: "Zapomenuté heslo?", "Mám potvrzeno", "Na tomto telefonu došlo
  k odhlášení", "Pokud to nebyla vaše žádost". The same for words like "přihlášen / přihlášena". "We" may
  stand in the past ("Poslali jsme vám odkaz").
- A button is an infinitive ("Přihlásit se", "Uložit"); a sentence asks with the imperative ("Přihlaste se").
- Short, whole sentences. One "prosím" where English says "please", after the verb ("Zkuste to prosím znovu").
- No explaining text that English does not have.

## Words that are fixed

| English | Czech | Why |
| --- | --- | --- |
| call | hovor | a video call that rings ("videohovor" once, on the first screen); never "schůzka", never "rozhovor" |
| host | hostitel | the role's name, as Airbnb says it; never "host", which is a guest in Czech. "Hostitelství" for "Hosting" |
| customer | zákazník | |
| account | účet | "účet {app}", "stránka svého účtu" |
| sign in / sign up | přihlásit se / zaregistrovat se | "Vytvořit účet" on the button; the page's title is "Přihlášení" |
| sign out | odhlásit se | |
| email | e-mail | the address: "e-mailová adresa"; "E-mail" alone on a short field label |
| link | odkaz | |
| password | heslo | "Zapomenuté heslo?" is the link's name and is quoted exactly so |
| second step | druhý krok | the code after the password; "ověřovací aplikace", "záložní kódy" |
| confirm (an address) | potvrdit | |
| ID | totožnost | "Ověřit totožnost", "Ověřeno." / "Neověřeno.", "Ověření totožnosti" |
| held (money, before it is taken) | blokováno na kartě | the banks' own word ("blokace"); always with "na kartě", so it is not read as blocking a person; never "zaplaceno", never "rezervováno" |
| taken (money) | strženo | "strhne se", "nic nebylo strženo"; also for "charged" |
| cancel | zrušit | a held payment, a request, a call, a membership |
| book (a call) | rezervovat | for a time only, never for money |
| member / membership | člen / členství | the status "Member" in a person's own list is "Aktivní členství", which fits a man and a woman |
| project / contribution | projekt / příspěvek | "příspěvky na projekty"; Instagram calls a post "příspěvek" too, so keep "na projekt" near it |
| tip | spropitné | no plural: "Spropitné od vás" |
| unlink | odpojit | "Odpojit Kalendář Google?"; connect is "připojit" |
| block / unblock | zablokovat / odblokovat | "Zablokovaní lidé" |
| follow | sledovat | "Hostitelé, které sledujete" |
| payouts | výplaty | |
| paused | pozastavený / pozastaveno | |
| terms | podmínky | accept: "přijmout"; agree: "souhlasit" |
| one-on-one | jeden na jednoho | |
| notifications | oznámení | |

The founder's English wording rules hold in Czech too: before a call, money is "blokováno na kartě",
never paid; a customer is never told a request was "declined"; a call is never "zdarma"; the fee is
named by what it is for.

## How things are written

- **Quotation marks are „ “.** A button or link that a sentence names stands in them, with exactly the
  button's Czech words: „Zapomenuté heslo?“, „Vytvořit účet“. Where English has a blank for it
  ({button}, {switch}, {forgot}), the blank is kept inside the marks.
- **A blank never gets an ending, and Czech would need one after almost every preposition.** So a blank
  stands where the first case fits:
  - the app's name after a noun that carries the case: "účet {app}", "ve službě {app}", "v aplikaci {app}",
    "na webu {app}", or as the subject ("Otevírá se {app}…");
  - a person's name as the subject of a short clause or after a colon: "hovor, který nabízí {host}",
    "{project}, hostitel: {host}"; never "s {host}", "pro {host}", "od {host}";
  - {service} after "přes" or "ve službě" ("přes {service}"), where "Google" and "Facebook" need no ending.
- **A name used to greet someone stays as it was typed** ("Vítejte, {name}."): Czech would change its ending
  here, and the app cannot.
- **Names written into a sentence by hand are declined as Czech does it,** the way the companies do
  themselves: "na Facebooku", "Googlu", "v Chromu", "v App Storu", "na Google Play".
- "Kalendář Google" as Google writes it; "Kalendář Apple" beside it (Apple's own app is plain "Kalendář");
  "Outlook".
- **The names of the legal documents stay as the documents are named** ("Terms of Service"), after a colon,
  so no ending is needed: "…souhlasíte s těmito dokumenty: {first} a {second}." A new version is
  "nové znění". The short names at the foot of a page are Czech.
- **The label of a tick box is written from the person's side, with an infinitive:** "Dostávat e-mailem
  připomenutí před mými hovory", not "Posílejte mi …".
- **A plural has four forms:** `{n, plural, one {# minuta} few {# minuty} many {# minuty} other {# minut}}`.
  "one" is 1, "few" is 2 to 4, "other" is 0 and 5 or more; "many" is for a number with a decimal part and
  takes the same word as "few" does here ("1,5 minuty").
- A date the device writes stands bare after the verb: "strhne se <when></when>", "Za váš hovor <when></when>."
- A status line is written without a subject ("Zaplaceno.", "Zrušeno.", "Blokováno na vaší kartě"), so it needs
  no gender. Where it names the thing, a contribution's line says "příspěvek" and a tip's line "spropitné".
- Three dots for "busy" are one sign, with a noun for what is going on: "Ukládání…", "Přihlašování…".
- "Press" is "stisknout" ("Stisknutím tlačítka „{button}“ …"); "tap" is "klepnout".
