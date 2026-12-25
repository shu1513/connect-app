/**
 * The page behind the "stop these emails" link of an email (src/app/unsubscribe/page.tsx): the area
 * "email-choices" (plans/171-the-app-in-your-language/04-everything-else.md, piece 4l). Website only: the phone
 * apps have no such page.
 *
 * Each kind of email has its own whole sentences, so that a language can order them as it needs: reminders
 * before calls, emails about hosts a person follows (with and without the diary, which is only named while
 * projects are switched on), one host's opened time, and advertising emails from the app itself.
 *
 * "Stopped." after one host's opened time or advertising is the area "notify"'s (`nowStopped`). What a mail
 * program gets when it presses the link by itself (src/app/api/unsubscribe/route.ts) is read by no person and
 * stays English.
 *
 * Sentences only. Plain: nothing of the database is read here.
 */
export const EMAIL_CHOICES_WORDS = {
  /** The page's name in the browser's tab. */
  tabTitle: "Email choices",
  /** The page's heading: which emails the link is about. */
  title: {
    reminders: "Reminder emails",
    follows: "Emails about hosts I follow",
    wait: "A time that opens",
    marketing: "Advertising emails",
  },
  /** What pressing the button stops, asked before it. */
  ask: {
    reminders: "Stop reminder emails before calls? Emails about things that happen (an answer, a cancellation, money) are still sent.",
    follows: "Stop all emails about hosts you follow (when one is available now)? You keep following them. Other emails are not changed.",
    followsAndDiaries: "Stop all emails about hosts you follow (when one is available now, or writes in their diary)? You keep following them. Other emails are not changed.",
  },
  /** The buttons. */
  stopReminders: "Stop reminder emails",
  stopThese: "Stop these emails",
  /** `name`: the host whose opened time the person asked to be told of. */
  stopTelling: "Stop telling me about {name}",
  /** After the button. */
  done: {
    reminders: "Done. You will not get reminder emails any more. You can switch them back on from your account page.",
    follows: "Done. You will not get emails about hosts you follow any more. You still follow them, and your choices for each host are kept: you can switch these emails back on from your account page.",
  },
  /** A link that stops nothing: an old one, or one that was cut short. */
  notValid: "That link is not valid.",
  notValidSignIn: "That link is not valid. Sign in and change your choice on your account page instead.",
} as const;
