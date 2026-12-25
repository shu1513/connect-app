# Italian: how this app speaks

For whoever writes or checks the Italian sentences in `src/words/it/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Italian.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"tu", never "Lei".** The app speaks to creators and their followers the way Instagram and TikTok do
  in Italian: "Accedi", "Iscriviti", "Il tuo account".
- **No "per favore".** Italian apps do not write it: "Please try again." is "Riprova.", "Please sign in
  again." is "Accedi di nuovo."
- **Nothing that shows whether the reader is a man or a woman.** No "Benvenuto", "sei stato disconnesso",
  "ti sei iscritto", "Nuovo qui?". Say it another way: "Ti diamo il benvenuto", "Il tuo account è stato
  disconnesso", "Hai creato l'account…", "Prima volta qui?", "Se non eri tu".
- Short, whole sentences. No explaining text that English does not have.

## Words that are fixed

| English | Italian | Why |
| --- | --- | --- |
| call | chiamata | "videochiamata" where English says "video call"; never "riunione" or "conversazione" |
| host | host | the role's name, as on Airbnb; it never changes: "un host", "gli host", "pagina host" |
| Hosting (a heading) | Come host | "Hosting" alone reads as web hosting in Italian |
| customer | cliente | |
| account | account | as Instagram says it |
| sign in / sign up | accedi / iscriviti | "Crea account" on the button; "accesso", "iscrizione", "pagina di accesso" |
| sign out | Esci | in a sentence: "esci", "disconnesso" |
| email | email | "indirizzo email" for the address; "Email" alone on a short field label |
| link | link | |
| second step | secondo passaggio | the code after the password; "step" is always "passaggio" |
| held (money, before it is taken) | bloccato sulla carta | the everyday word for a pending charge; always with "sulla carta", so it is never mixed up with a blocked person; never "pagato", and not "prenotato", which is for a time |
| taken / charged (money) | addebitato | "Addebito previsto: …" |
| cancel (a held payment, a request, a call) | annullare | "disdire" is for a membership |
| member / membership | membro / abbonamento | |
| project / contribution | progetto / contributo | "Progetti che sostieni" |
| tip (in a record) | mancia | |
| connect / unlink | collega / scollega | "Scollegare Google Calendar?" (a question is asked with the infinitive) |
| block / unblock | blocca / sblocca | "Blocco rimosso." |
| ID | documento d'identità | "Conferma il documento d'identità" |
| payouts | compensi | Airbnb's word for what a host is paid; Stripe's own forms say "bonifici" |
| rating | valutazione | |
| paused | in pausa | |
| one-on-one | a tu per tu | |
| terms | termini | |
| time zone | fuso orario | |
| phone | telefono | |
| press / tap | premi / tocca | |

The founder's English wording rules hold in Italian too, and are written here as each part of the app
is moved: before a call, money is "bloccato sulla carta" and a card is "confermata", never "pagato"; a
customer is never told a request was "rifiutata"; a call is never "gratuita"; the fee is named by what it
is for.

## How things are written

- **The app's name and a person's name stand alone, after a plain preposition:** "su {app}", "di {app}",
  "l'app {app}", "con {host}", "di {host}". Never an article joined to a blank.
- **A date the device writes stands after a colon or in brackets**, never after "il" or "del" (Italian
  says "l'8", "dell'11", which a blank cannot do): "Addebito previsto: <when></when>.", "Per la tua
  chiamata (<when></when>)."
- **A button or link that a sentence names is quoted in “ ” with exactly the button's Italian words:**
  “Password dimenticata?”, “Crea account”. Where the English sentence has a blank for it ({button},
  {switch}, {forgot}), the blank is kept and the app fills it in.
- **The names of the legal documents stay as the documents are named** ("Terms of Service"): they follow
  a colon, "Premendo “{button}” accetti questi documenti: …". The short names at the foot of a page are
  Italian.
- "Google", "Facebook", "Instagram", "TikTok", "Safari", "Chrome", "Outlook" stay as they are. Google's
  calendar is "Google Calendar"; Apple's is "il Calendario di Apple" (Apple calls its app "Calendario").
  Subscribing there is "Aggiungi al Calendario di Apple", because "Iscriviti" is the word for signing up.
- **The label of a tick box is what the person says to the app**, as in "Ricordami": "Inviami un
  promemoria via email prima delle mie chiamate".
- **A payment's state takes the gender of what it speaks of:** masculine for a contribution ("contributo":
  "Pagato.", "Terminato.", "Bloccato sulla tua carta"), feminine for a tip ("mancia": "Pagata.",
  "Annullata", "Bloccata sulla tua carta"), masculine for a membership ("abbonamento": "Terminato").
- A sentence that accepts documents says "accetti", and for a new version "la versione aggiornata".
- A plural has the two Italian forms: `{n, plural, one {# minuto} other {# minuti}}`. An hour with
  minutes is joined with "e": "1 ora e 30 minuti".
- Something in progress is a noun with "in corso" and the one sign "…": "Accesso in corso…".
- Apostrophes are the plain one ('), as typed: "l'app", "un'ora", "un po'".
