import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { AREAS } from "@/words/areas";
import { EMAIL_CHOICES_WORDS } from "./unsubscribe-words";

const source = (path: string) => readFileSync(path, "utf8");

describe('the "stop these emails" page: the area "email-choices" (plans/171, piece 4l)', () => {
  it("is an area, and says to the letter what the page said before", () => {
    expect(AREAS["email-choices"]).toBe(EMAIL_CHOICES_WORDS);
    const W = EMAIL_CHOICES_WORDS;
    expect([W.tabTitle, W.title.reminders, W.title.follows, W.title.wait, W.title.marketing]).toEqual(["Email choices", "Reminder emails", "Emails about hosts I follow", "A time that opens", "Advertising emails"]);
    expect(W.ask.reminders).toBe("Stop reminder emails before calls? Emails about things that happen (an answer, a cancellation, money) are still sent.");
    // The old page glued the diary in: both readings are whole sentences now, with the same words.
    const glued = (diaries: boolean) => `Stop all emails about hosts you follow (when one is available now${diaries ? ", or writes in their diary" : ""})? You keep following them. Other emails are not changed.`;
    expect(W.ask.follows).toBe(glued(false));
    expect(W.ask.followsAndDiaries).toBe(glued(true));
    expect([W.stopReminders, W.stopThese, W.stopTelling]).toEqual(["Stop reminder emails", "Stop these emails", "Stop telling me about {name}"]);
    expect(W.done.reminders).toBe("Done. You will not get reminder emails any more. You can switch them back on from your account page.");
    expect(W.done.follows).toBe("Done. You will not get emails about hosts you follow any more. You still follow them, and your choices for each host are kept: you can switch these emails back on from your account page.");
    expect([W.notValid, W.notValidSignIn]).toEqual(["That link is not valid.", "That link is not valid. Sign in and change your choice on your account page instead."]);
  });

  it("the page writes no sentence of its own, and \"Stopped.\" is read from where it stands", () => {
    const page = source("src/app/unsubscribe/page.tsx");
    expect(page).toContain('const said = words(language, "email-choices");');
    expect(page).toContain('words(language, "notify").nowStopped');
    for (const old of ["Stop these emails", "That link is not valid", "Reminder emails", "Done. You will not"]) expect(page).not.toContain(old);
  });

  it("the sentence about a leaked password stands once: the login tool is handed the one of the area \"sign-in\"", () => {
    expect(SIGN_IN_WORDS.passwordLeaked).toBe("This password has appeared in a data leak, so it is not safe. Please choose a different one.");
    expect(source("src/lib/auth.ts")).toContain("customPasswordCompromisedMessage: SIGN_IN_WORDS.passwordLeaked,");
    expect(source("src/lib/auth.ts")).not.toContain("has appeared in a data leak");
  });
});
