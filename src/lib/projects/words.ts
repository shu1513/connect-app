/**
 * What a host's project says on the website, as sentences of two areas
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4k, first half):
 *
 *   "project"        what the host herself reads: her page "My project", the page of one post, the form a post is
 *                    written with, what each step answers with, and the part "My project" on her Hosting page;
 *   "project-diary"  what a visitor reads: the diary's own page, the project's box on her public page, and the
 *                    box after a call.
 *
 * ONLY THE WEBSITE says them. The phone apps must never show a project, a diary or a contribution (the phone
 * stores' rules): the apps do not carry these areas, and no file of the apps' door reads them. A test holds both
 * (./words.test.ts).
 *
 * What states a rule about money, or what a press or a tick does for good, stands in the area "project-terms"
 * (./terms.ts), so that a round of translating can leave it out. What the server refuses with stands in
 * "project-refusals" (./refusal-words.ts).
 *
 * Not here, because each stands once: "← Hosting" (the yearly statement's area), "Save" (the account page's),
 * "Remove" (the saved cards'), "Not found" (the public host page's), and the words a payment of a contribution
 * shares with a tip, which only the website says too (the area "tip"): "Let it go", "Refund", "Give back, in
 * dollars", "… was taken on …", "My share: …", "… was sent to you" with and without the collection charge. And
 * "This monthly contribution has ended.", which a contributor's own page says first (the area "contribution",
 * the website's alone too).
 *
 * `<when></when>`: a moment, written by the reader's own browser. `<b>…</b>`: stressed words. `{app}`: the app's
 * name. A project's name, a post's text and a note the app's people wrote are shown as they were typed.
 *
 * Sentences only, and no imports.
 */
export const PROJECT_WORDS = {
  /** The page's name on its tab, its heading, and the heading of the part on the Hosting page. */
  title: "My project",
  /** The link back to it, from the page of one post and from the posts of an earlier project. */
  back: "← My project",
  /** The link at the top of the Hosting page that jumps to the part. */
  jump: "Project",
  /** The part "My project" on the Hosting page: one line, and the link to the project's own page. */
  hosting: {
    /** `{name}`: her running project's name. */
    running: "Running: <b>{name}</b>.",
    none: "You have no project at the moment.",
    manage: "Write a post, change or end it",
    seeEarlier: "See my earlier projects",
  },
  /** The heading over the form that starts a project, and the link to it on the Hosting page. */
  start: "Start a project",
  intro: "Anyone can read your project diary when your page is public.",
  /** Over the posts of an earlier project. With the moment it ended, and (should that not be kept) without. */
  earlierEndedOn: "This project has ended (<when></when>). Its posts can no longer be changed. You can remove a post from its diary.",
  earlierEnded: "This project has ended. Its posts can no longer be changed. You can remove a post from its diary.",
  /** The name of a project, a thing: not a person's name. */
  name: "Name",
  /** `{max}`: the most characters a description may have, a number of the code, written without a comma. */
  about: "What it is about (up to {max, plural, one {{max} character} other {{max} characters}})",
  startButton: "Start the project",
  /** Under her running project's name. `<when></when>`: the moment it started. */
  started: "Started <when></when>.",
  /** `<address></address>`: the diary's address, which the page writes as a link. */
  diaryAt: "Its diary: <address></address>",
  notPublic: "Your host page is not public at the moment, so nobody else can read the diary.",
  write: "Write a post",
  addToDiary: "Add to the diary",
  myPosts: "My posts",
  /** The heading over the tick that ends her project, and the button under it. */
  end: "End this project",
  earlierTitle: "Earlier projects",
  /** One earlier project. `{name}`: its name; `<when></when>`: the moment it ended. */
  earlierRow: "{name}, ended <when></when>.",
  itsPosts: "Its posts",
  itsDiary: "Its diary, as others see it",
  /** Where a list of posts is empty: on a later page, in an earlier project, in her running one. */
  noOlder: "There are no older posts.",
  noneLeft: "No posts are left in this diary.",
  nothingYet: "Nothing yet. Your first post appears here.",
  /** On a post the app's people have hidden. `{note}`: what they wrote about it, as they wrote it. */
  hidden: "Hidden by {app}: nobody else can see this post. You can remove it.",
  hiddenNoted: 'Hidden by {app}: nobody else can see this post. "{note}" You can remove it.',
  /** The note a post carries when the app itself hid it, because one of its pictures was removed. It is kept in English; her page looks it up. */
  pictureRemovedNote: "A picture of this post was removed by {app}.",
  changeOrPictures: "Change, or add pictures",
  itsPictures: "Its pictures",
  newer: "Newer posts",
  older: "Older posts",
  /** The contributions to her project: the amounts she suggests, and who contributes. */
  contributions: {
    title: "Contributions",
    onceLegend: "Once, in dollars",
    monthlyLegend: "Every month, in dollars",
    /** For a screen reader, on each of the three boxes of a kind. `{place}`: 1, 2 or 3. */
    amountOnce: "Suggested amount {place}, once",
    amountMonthly: "Suggested amount {place}, every month",
    saveAmounts: "Save the amounts",
    /** `{paid}`, `{share}`: amounts of money. */
    totals: "Contributors have paid {paid} in all, after refunds. Your share of it is {share}.",
    /** `{amount}`: money. `<link>…</link>`: the way to her Hosting page. */
    ready: "{amount} is ready to collect on <link>Hosting, under Earnings</link>.",
    nobody: "Nobody has contributed yet.",
    /** One contributor. `{name}`: their name; `{amount}`: money; `<when></when>`: when they began. */
    rowMonthly: "<b>{name}</b>: {amount} every month, since <when></when>.",
    rowOnce: "<b>{name}</b>: {amount}, once, since <when></when>.",
    /** Before a month's payment of a monthly contribution. `{number}`: which month. */
    month: "Month {number}:",
    notPaid: "Not paid yet.",
    beingLetGo: "Being let go.",
    letGo: "Let go. Nothing was charged.",
    looking: "{app} is looking at this payment.",
    /** After "… was taken on …", "My share: …" and "… was sent to you.", which are the tip's words. `{amount}`: money. */
    paidBack: "{amount} was paid back.",
    onItsWayBack: "{amount} is on its way back.",
  },
  /** The page of one post. */
  post: {
    /** Its name on the tab, and its heading. */
    title: "My post",
    /** `{project}`: the project's name; `<when></when>`: the moment the post was written. */
    writtenIn: "In “{project}”, written <when></when>.",
    /** Why the post cannot be changed right now, in the place of the form's button. `{note}`: what the app's people wrote about it. */
    hidden: "This post was hidden by {app}, so it cannot be changed. You can remove it.",
    hiddenNoted: 'This post was hidden by {app}, so it cannot be changed. You can remove it. "{note}"',
    ended: "This project has ended, so its posts can no longer be changed. You can remove this one.",
    save: "Save the post",
    pictures: "Pictures",
    refused: "This picture was not accepted. It looks like it breaks the rules on nudity, violence or self-harm. Nobody can see it.",
    /** `{detail}`: what the checking service answered, kept as it came. */
    checkSaid: "What the automatic check said: {detail}",
    held: "{app} is looking at this picture. Nobody can see it for now.",
    shown: "Shown in your diary.",
    beingChecked: "Being checked. This usually takes a few seconds; reload the page to see when it is done. Only you can see it until then.",
    clearAway: "Clear this away",
    removePicture: "Remove this picture",
    noMore: "No pictures can be added to this post.",
    /** `{most}`: how many pictures a post can have. */
    full: "This post has its {most, plural, one {# picture} other {# pictures}}. Remove one to add another.",
    add: "Add a picture (JPEG, PNG or WebP, up to 10 MB)",
    addButton: "Add this picture",
    remove: "Remove this post",
  },
  /** The form a post is written and changed with. */
  form: {
    /** After the reason a post was not saved. */
    notSaved: "Nothing was saved. What you typed is still below.",
    /** `{max}`: the most characters a post may have, a number of the code, written without a comma. */
    text: "Your post (up to {max, plural, one {{max} character} other {{max} characters}})",
    /** `{most}`: how many links a post may have. */
    links: "YouTube links (optional, up to {most})",
    /** For a screen reader, on each link box. `{place}`: 1, 2 or 3. */
    link: "YouTube link {place}",
    plainText: "Other web addresses in your text are shown as plain text. Only these links can be clicked.",
  },
  /** What a step answers with, at the top of the page it leads back to. */
  done: {
    started: "Your project has started. Write your first post below.",
    saved: "Your project was saved.",
    ended: "Your project has ended. Its diary stays readable, marked as ended.",
    posted: "Your post is in the diary.",
    postSaved: "Your post was saved.",
    postRemoved: "The post was removed from the diary.",
    pictureRemoved: "The picture was removed.",
    pictureAdded: "Your picture was added. It is being checked, which usually takes a few seconds.",
    amountsSaved: "Your suggested amounts were saved.",
    lettingGo: "The payment is being let go. The list below says so once that is done.",
  },
} as const;
export type ProjectWords = typeof PROJECT_WORDS;

export const PROJECT_DIARY_WORDS = {
  /** The page's name on its tab. `{project}`: the project's name; `{host}`: the host's name. */
  tabTitle: "{project}, a project by {host}",
  /** Under the project's name. `<when></when>`: the moment it started. */
  by: "A project by {host}, started <when></when>.",
  ended: "This project has ended.",
  /** A visitor's own contribution, as a link to its page. `{amount}`: money. */
  own: {
    paused: "Your {amount} a month is paused",
    monthly: "You contribute {amount} a month",
    finish: "Finish contributing",
  },
  /** The heading of the part where a visitor contributes, and the link to it on the host's page. */
  contribute: "Contribute",
  once: "Once",
  monthly: "Every month",
  /** One suggested amount of a monthly contribution. */
  aMonth: "{amount} a month",
  other: "Or another amount, in dollars ($5 to $100,000)",
  contributeOnce: "Contribute once",
  contributeMonthly: "Contribute every month",
  nextPage: "The next page shows everything before you pay.",
  /** The heading over the posts. */
  diary: "The diary",
  nothingWritten: "Nothing has been written yet.",
  /** After a link of a post. */
  opensYouTube: "(opens YouTube)",
  report: "Report this post",
  /** At the foot of the page, for a visitor who can report a post and for everyone else. `{supportEmail}`: our address. */
  wrongReport: 'Something here that should not be? Use "Report this post", or write to {supportEmail}.',
  wrong: "Something here that should not be? Write to {supportEmail}.",
  /** The project's box on the host's public page. `{host}`: her name. */
  workingOn: "A project {host} is working on.",
  read: "Read the diary",
  /** The box after a call: its heading and its link. `{host}`: her name; `{project}`: the project's name. */
  hostWorkingOn: "{host} is working on {project}",
  see: "See the project",
} as const;
export type ProjectDiaryWords = typeof PROJECT_DIARY_WORDS;
