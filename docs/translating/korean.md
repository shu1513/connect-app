# Korean: how this app speaks

For whoever writes or checks the Korean sentences in `src/words/ko/` (plan 171). The rules of every
language are in `plans/171-the-app-in-your-language.md`; this page is what is special to Korean.
The choices here are Claude's, of 24 December 2026, until the founder or a native reader says otherwise.

## The voice

- **해요체, never 합쇼체 and never 반말.** The polite, friendly style of KakaoTalk, Toss and most of
  Instagram: "저장됐어요", "다시 시도해 주세요", "로그인하세요". Not "저장되었습니다".
- A question to the person takes the honorific 해요체 form, as Instagram's does: "비밀번호를 잊으셨나요?",
  "이미 계정이 있으신가요?".
- **No word for "you".** "Your account" is "내 계정", "Your cards" is "내 카드" (the person's own side, as
  Korean apps write it); a field label drops it ("이름", "이메일 주소"). Never "당신", never "회원님".
- A person's name always takes 님: "{name} 님, 환영해요."
- Buttons and labels are nouns or the "-기" form, with no ending that addresses anyone: "저장", "로그인",
  "계정 만들기", "링크 받기". Something in progress: "저장 중…", "계정 만드는 중…".
- "Please" is "~해 주세요", once, where English has it. No explaining text that English does not have.
- "됐어요", not "되었어요"; "돼요", not "되어요".

## Words that are fixed

| English | Korean | Why |
| --- | --- | --- |
| call | 통화 | "영상 통화" where English says "video call"; never "미팅", "대화" or "콜" |
| one-on-one | 1:1 | "1:1 영상 통화" |
| host | 호스트 | the role's name; "호스트 페이지", "호스트 계약", "호스팅" |
| customer | 고객 | |
| account | 계정 | "계정 페이지" for "your Account page" |
| sign in / sign up | 로그인 / 가입 | "계정 만들기" on the button; "가입하고 …" in a heading |
| sign out | 로그아웃 | |
| email | 이메일 | "이메일 주소" for the address |
| confirm (an email address) | 인증 | "이메일 주소를 인증해 주세요" |
| confirm (an ID) | 확인 | "신분증 확인하기", "확인됐어요" |
| ID | 신분증 | the footer's "Identity check" is "본인 확인" |
| second step | 2단계 인증 | the code after the password; "인증 앱", "백업 코드" |
| held (money, before it is taken) | 보류 중 | "카드에 보류 중이에요"; never "결제" before the money is taken, and not "예약", which is for a time |
| taken / paid / charged (money) | 결제 | "결제돼요", "결제됐어요", "결제된 금액은 없어요" |
| paid back | 환불 | |
| cancel (a held payment, a call, a request) | 취소 | "해지" is for a membership |
| member / membership | 멤버 / 멤버십 | |
| project / contribution | 프로젝트 / 후원 | "후원 중인 프로젝트" |
| tip | 팁 | |
| unlink | 연결 해제 | "Google 캘린더 연결을 해제할까요?" |
| block / unblock | 차단 / 차단 해제 | |
| report (someone) | 신고 | |
| paused | 일시 중지 | an account and a membership alike |
| payouts | 정산 | |
| follow | 팔로우 | "팔로우하는 호스트" |
| book | 예약 | |
| rating | 평점 | |
| terms | 약관 | "개인정보처리방침" for the Privacy Policy |
| link | 링크 | |
| time zone | 시간대 | |
| notifications | 알림 | |

The founder's English wording rules hold in Korean too: before a call, money is "보류 중" on a card, never
"결제됨"; a customer is never told a request was "declined"; a call is never "무료"; the fee is named by
what it is for.

## How things are written

- **No particle that depends on the last sound may follow a blank** (은/는, 이/가, 을/를, 와/과, 으로/로,
  예요/이에요). The app fills a blank with a raw value and cannot choose the form. Use a particle that has
  one form (에, 에서, 의, 에게, 도), or put a noun after the blank that carries the particle:
  "{host} 님과", "{name} 님,", "{supportEmail} 주소로", "{email} 주소로", "{service} 계정으로",
  "‘{button}’ 버튼을", "‘{forgot}’ 링크를", "‘{switch}’ 옵션을", "{app}에", "{app} 계정". Never "{app}(으)로".
- **An amount stands without a particle:** "매월 {amount}.", "{host} 님에게 {amount}",
  "환불된 금액: {amount}".
- **A button or link that a sentence names is quoted in single quotation marks ‘ ’, with exactly the
  button's Korean words:** ‘비밀번호를 잊으셨나요?’, ‘계정 만들기’. Where English writes "Forgot password"
  in plain words, Korean quotes the link's own words (`forgotLink` in `sign-in`).
- **The names of the legal documents stay as the documents are named** ("Terms of Service"), so they stand
  after a colon with no ending: "‘{button}’ 버튼을 누르면 다음 문서에 동의하게 돼요: <first>{first}</first> 및
  <second>{second}</second>." The last two are joined by "및", which has one form. A new version is
  "다음 문서의 새 버전에". The short names at the foot of a page are Korean.
- **The label of a tick box is written from the person's side:** a choice is the "-기" form
  ("통화 전에 이메일로 알림 받기"); the one statement the person makes is in the form Korean sign-up
  pages use for it, "만 18세 이상입니다." (the only 합쇼체 sentence, because the person says it, not the app).
- "Google", "Facebook", "Instagram", "TikTok", "YouTube", "Safari", "Chrome", "Outlook", "Microsoft",
  "App Store", "Google Play" stay in Latin letters, with the Korean particle joined on where the name is
  fixed in the sentence ("Facebook으로", "Google로", "Outlook을"). The calendars are "Google 캘린더" and
  "Apple 캘린더", as Google and Apple write them.
- One plural form: `{minutes, plural, other {#분}}`, `{hours, plural, other {#시간}}`. The unit joins the
  number: "30분", "1시간 30분", "12자 이상", "만 18세".
- A date the device writes ("1월 6일 오후 3:00") is followed by "에" or by a noun:
  "<when></when>에 결제돼요", "<when></when> 통화".
- A bracket joins the word before it: "새 비밀번호(12자 이상)".
- Three dots for "busy" are one sign, as in English: "저장 중…".
- An email keeps the English paragraphs; the line before the link ends with a full stop, not a colon.
