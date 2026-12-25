# Portuguese (Brazil): how this app speaks

For whoever writes or checks the Brazilian Portuguese sentences in `src/words/pt-BR/` (plan 171). The rules of
every language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Brazilian
Portuguese. The Portuguese of Portugal is a language of its own here (`src/words/pt-PT/`), with its own page.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **"você", never "tu" and never "o senhor / a senhora".** The app speaks the way Instagram and TikTok do in
  Brazil. Requests are the plain "você" imperative: "Entre", "Tente novamente", "Confira seu e-mail".
- **"seu / sua" without an article:** "Sua conta", "Seus dados", not "A sua conta" (that is Portugal's way).
- **No "por favor".** Brazilian apps do not write it in notices; the imperative is already polite.
  "Please try again." is "Tente novamente."
- **Nothing that shows the reader's gender.** "Boas-vindas, {name}" (not "Bem-vindo"), "Primeira vez aqui?"
  (not "Novo por aqui?"), "Sua sessão neste celular foi encerrada" (not "Você foi desconectado").
- Brazilian words only: "celular", "senha", "tela", "app", "salvar", "excluir", "cadastro".
- Short, whole sentences. No explaining text that English does not have.

## Words that are fixed

| English | Brazilian Portuguese | Why |
| --- | --- | --- |
| call | chamada | a video call that rings, as in Instagram ("chamada de vídeo"); never "reunião" or "conversa" |
| host | anfitrião (plural anfitriões) | the role's name, as Airbnb and Zoom say it in Brazil; used for a man or a woman alike |
| "Hosting" (a heading) | Área do anfitrião | "hospedagem" is for websites and lodging |
| customer | cliente | |
| account | conta | |
| sign in | entrar | on the button and as a verb; the page is "a página de login" |
| sign up | cadastrar-se | "Criar conta" on the button, "cadastro" for the noun |
| sign out | sair | "sair da conta" in a sentence |
| email | e-mail | with the hyphen; "seu e-mail" is the address, "endereço de e-mail" only where a message and an address stand in one sentence |
| link | link | |
| password | senha | "Esqueceu a senha?" is the link's exact words |
| second step | segunda etapa | the code after the password; "app de autenticação", "códigos de backup" |
| book (a call) | agendar | "reservar" is kept for the founder's "Reserve" |
| request | pedido | |
| held (money, before it is taken) | retido / retida | never "pago", and not "reservado" (for a time) or "bloqueado" (that is for a person) |
| taken, charged (money) | cobrado / cobrada | |
| cancel | cancelar | a held payment and a membership alike; "retomar" for resume |
| member / membership | membro / assinatura | as YouTube does in Brazil ("Seja membro", "Assinaturas") |
| project / contribution | projeto / contribuição | "Projetos que você apoia" |
| tip (in a record) | gorjeta | TikTok's word in Brazil |
| unlink | desvincular | "Desvincular o Google Agenda?"; "vinculada" for "joined to" |
| connect | conectar | |
| block / unblock | bloquear / desbloquear | |
| report (a person) | denunciar | Instagram's word |
| ID | identidade | "Confirmar sua identidade", "Verificação de identidade" |
| payouts | repasses | Stripe's own word in Brazil, which a host meets on Stripe's forms |
| one-on-one | individual | "chamadas de vídeo individuais" |
| time zone | fuso horário | |
| language | idioma | |
| Google Calendar / Apple Calendar / Outlook | Google Agenda / Calendário da Apple / Outlook | the companies' own names in Brazil |

The founder's English wording rules hold in Brazilian Portuguese too: before a call, money is "retido", never
"pago"; a call is never "gratuita" or "grátis"; a customer is never told a request was "recusado".

## How things are written

- **Quotation marks are “ ”.** A button or link that a sentence names stands in them with exactly the button's
  words: “Esqueceu a senha?” (with its question mark), “Criar conta”. Where English has a blank for it
  ({button}, {switch}, {forgot}), the blank is kept inside the marks.
- **"clicar em" in sentences the website and the apps share** (and in emails): "Ao clicar em “{button}”, você
  concorda…". Brazilians say "clicar" on a phone too. **"tocar em"** only in sentences that are shown on a
  phone alone.
- **The app's name takes "o", as app names do in Brazil** ("no Instagram"): "no {app}", "do {app}", "ao {app}",
  "pelo {app}". The article is a word of its own; nothing is joined to the blank. {app} in `googleInside` is
  "Instagram" or "TikTok", which take "o" too.
- **People's names stand bare:** "com {host}", "para {host}", "de {host}", "Boas-vindas, {name}". No "o" or
  "a" before a name, which would have to know the person's gender.
- **{service} stands bare too** ("com {service}", "Segundo {service}"), because it can be "Google ou Facebook".
  A sentence that names one company outright says "o Google", "o Facebook".
- **The names of the legal documents stay as the documents are named** ("Terms of Service"), after a colon:
  "…você concorda com estes documentos: <first>{first}</first> e <second>{second}</second>." For a new version:
  "com a versão atualizada destes documentos". The short names at the foot of a page are Portuguese.
- **The label of a tick box is written from the person's side, with the infinitive:** "Receber um lembrete por
  e-mail antes das minhas chamadas", not "Envie-me…". "I am 18 or older." is "Tenho 18 anos ou mais."
- **A status line agrees with the thing it is about.** Each list has its own lines. Those under "Projetos que
  você apoia" (`paid`, `ended`, `held`, `pausedAccount`, `running`) are about "a contribuição"; those under
  "Gorjetas que você deu" (`tipPaid`, `tipHeld`, `paidBack`, `cancelled`, `cancelling`, `lookedAt`) are about
  "a gorjeta". Both words are feminine, so both sets read alike: "Paga.", "Retida no seu cartão…",
  "Cancelada…", "Ativa.". A membership's are about "a assinatura" ("Pausada", "Encerrada"). "Your ID" is "Sua
  identidade", so "Confirmada." A line is never reused for a masculine thing: that needs a sentence of its own.
- **A date the app puts in** (`<when></when>`) follows "em" or "de": "será cobrada em <when></when>", "Pela sua
  chamada de <when></when>".
- **"Assinar" in the Apple Calendar row is Apple's own word** for subscribing to a calendar. It is not a
  membership ("assinatura") there.
- A plural has the two forms: `{n, plural, one {# minuto} other {# minutos}}`. An hour with minutes is joined
  with "e": "1 hora e 30 minutos".
- Three dots for "busy" are one sign, as in English: "Salvando…".
