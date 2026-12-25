# Portuguese (Portugal): how this app speaks

For whoever writes or checks the European Portuguese sentences in `src/words/pt-PT/` (plan 171). The rules of
every language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Portuguese as
written in Portugal, which is also read in Angola and Mozambique. Brazilian Portuguese is a separate
translation, in `src/words/pt-BR/`, with its own page.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"tu", never "você" and never the formal third person.** Instagram and TikTok speak this way in Portugal
  ("Regista-te", "Esqueceste-te da palavra-passe?"). Requests are the "tu" imperative: "Inicia sessão",
  "Tenta novamente", "Abre o link".
- **A button is an infinitive** ("Guardar", "Iniciar sessão", "Criar conta"); a sentence that asks the person
  to do something is an imperative. One exception, kept because it is the set phrase: "Torna-te anfitrião".
- **No "por favor".** English "please" is not carried over: apps in Portugal do not say it, and the "tu"
  imperative is already friendly ("Tenta novamente.").
- **European forms only:** "telemóvel", "palavra-passe", "iniciar sessão", "ecrã", "guardar", "eliminar",
  "registar", "browser", "carateres", "a guardar…" (never "celular", "senha", "login", "tela", "salvar",
  "excluir", "cadastrar", "navegador", "salvando…"). The past "we sent" has its accent: "enviámos".
- Short, whole sentences. No explaining text that English does not have.

## Words that are fixed

| English | Portuguese (Portugal) | Why |
| --- | --- | --- |
| call | chamada | a video call that rings; "videochamada" once, on the first screen. Never "reunião" or "conversa" |
| one-on-one | a dois | "videochamadas privadas a dois": two people, nobody else |
| host | anfitrião | the role's name, as Airbnb says it in Portugal; plural "anfitriões" |
| customer | cliente | |
| account | conta | |
| sign in / sign up | iniciar sessão / registar-se | "Criar conta" on the button; the page is "página de início de sessão" |
| sign out | terminar sessão | |
| password | palavra-passe | "Esqueceste-te da palavra-passe?" is the link's exact name |
| email (the address) | endereço de email | "Email" alone on a short field label; "email", not "e-mail" |
| link | link | not "ligação", which here is the internet connection |
| second step | segundo passo | the code after the password |
| book (a call) | marcar | "marcar uma chamada"; "reservar" is kept for the "Reserve" button of a later part |
| held (money, before it is taken) | cativo | the banks' own word in Portugal ("valor cativo"); never "pago", never "reservado" |
| taken / charged (money) | cobrado | "é cobrado a <when></when>", "nada foi cobrado" |
| cancel | cancelar | a held payment and a membership alike |
| member / membership | membro / adesão | "As tuas adesões"; not "subscrição" or "assinatura" |
| project / contribution | projeto / contribuição | |
| tip (in a record) | gorjeta | |
| connect (a calendar, Facebook) | associar | not "ligar", which also means "to phone" |
| unlink | desassociar | "Desassociar o Calendário Google?"; not "desligar", which means "hang up" |
| subscribe (Apple's Calendar) | assinar | Apple's own word in Portugal ("Adicionar calendário assinado") |
| block / unblock | bloquear / desbloquear | |
| report (a person) | denunciar | |
| ID | identidade | "A tua identidade", "Confirmar identidade"; the foot says "Verificação de identidade" |
| payouts | recebimentos | as Airbnb in Portugal ("Pagamentos e recebimentos"); "pagamentos" are what a customer pays |
| ratings | avaliações | |
| save | guardar | |
| delete | eliminar | |
| phone / screen / app | telemóvel / ecrã / app | "a app" |
| time zone | fuso horário | |
| language | idioma | |

The founder's English wording rules hold in Portuguese too: before a call, money is "cativo" on a card,
never "pago"; a call is never "grátis"; a customer is never told a request was "recusado"; the fee is named by
what it is for.

## How things are written

- **Quotation marks are « »**, with exactly the button's or link's Portuguese words inside: «Criar conta»,
  «Esqueceste-te da palavra-passe?». Where the English sentence has a blank for it ({button}, {switch},
  {forgot}), the blank is kept inside « » and the app fills it in.
- **The app's name stands without an article and without "de":** "a tua conta {app}", "a app {app}", "o site
  {app}", "em {app}", "a {app}". Never "da {app}" or "no {app}": the name has no known gender.
- **{service} (Google, Facebook) also stands without an article**, by saying "a tua conta {service}" ("Inicias
  sessão com a tua conta {service}"). Where the name is written out, it has its article, as Google and
  Facebook write their own buttons: "Continuar com o Google", "Continuar com o Facebook".
- **A person's name stands alone:** "uma chamada com {host}", "{amount} para {host}", "{project}, de {host}".
- **No form that shows the reader's gender.** "Boas-vindas, {name}" (not "Bem-vindo"), "Ainda não tens
  conta?" (not "És novo aqui?"), "Bloqueio removido" (not "Desbloqueado"). The role "anfitrião" is the one
  masculine word used for everyone.
- **A status line of a contribution or a tip is masculine or has no gender**, although "contribuição" and
  "gorjeta" are both feminine: the line stands right after the amount ("$50.00, uma vez. Pago.") and is read
  of that amount ("o valor"). So "Pago.", "Cancelado; nada foi cobrado.", "Valor cativo no teu cartão…", "Em
  curso.", "Em cancelamento.", "Terminou.". A tip's line also follows "Pela tua chamada de …", where a
  feminine "Paga." would be read of the call. A tip's own lines (`tipHeld`, `tipPaid`, `tipWaitingCard`) say
  the same as a contribution's.
- Two statuses are feminine because their heading is: "Confirmada." under "A tua identidade", and "Terminada"
  for a membership ("adesão").
- **The names of the legal documents stay as the documents are named** ("Terms of Service"), after a colon so
  that no article is needed: "…aceitas estes documentos: <first>{first}</first> e <second>{second}</second>."
  A new version is "a versão atualizada destes documentos". The short names at the foot of a page are
  Portuguese ("Termos", "Acordo de anfitrião").
- **A date the device writes** follows "a" for a charge ("é cobrado a <when></when>") and "de" for a call
  ("a tua chamada de <when></when>").
- **The label of a tick box is written from the person's side, as an infinitive:** "Receber um lembrete por
  email antes das minhas chamadas", not "Envia-me …".
- **"Press" is "carregar em"** for a button, on the website and the phone alike; "toca em" only for the ⋯ and
  share buttons of another app.
- **Something in progress is "a" with the infinitive and one "…" sign:** "A guardar…", "A iniciar sessão…".
- **"To do X" addressed to the person takes the personal infinitive:** "para continuares", "para confirmares".
- **A plural has three forms:** `{n, plural, one {# minuto} many {# de minutos} other {# minutos}}`. "many"
  is the form for a whole million ("1 000 000 de minutos"); it must be there although no call is that long.
  An hour with minutes left over is joined by "e": "1 hora e 30 minutos".
- "Google", "Facebook", "Instagram", "TikTok", "Safari", "Chrome", "Outlook" stay as they are. Google's
  calendar is "Calendário Google" (Google's own name in Portugal; "Google Agenda" is Brazilian), Apple's is
  "Calendário da Apple".
