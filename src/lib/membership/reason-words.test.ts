import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sentencesOf, translated } from "@/lib/home/translated";
import { HOST_CANCELLED_REASON, MEMBERSHIP_REASONS, membershipReasonSaid } from "./reason-words";
import { ENDED_BY_DISPUTE, ENDED_BY_HOST, HOST_CANCELLED_REASON as FROM_RULES, monthEndReason, payBackReasonFor } from "./rules";

const R = MEMBERSHIP_REASONS;
const english = (reason: string, hostName?: string) => membershipReasonSaid(R, reason, "en", hostName);

/** The text a step saves, as it is written in the file of that step. */
const saves = (file: string, text: string) => readFileSync(file, "utf8").includes(`"${text}"`);

// A made-up German, with its entries in another order than the English ones. The host's name stands at the end of
// its sentence, where the English begins with it.
const GERMAN = translated(R, {
  "payBack.membershipEnded": [R.payBack.membershipEnded, "Deine Mitgliedschaft ist beendet, deshalb wird die nicht genutzte Zeit zurückgezahlt."],
  "call.membershipPaused": [R.call.membershipPaused, "die Mitgliedschaft wurde pausiert"],
  "payBack.hostCancelled": [R.payBack.hostCancelled, "Die Buchung wurde abgesagt von {host}."],
  "ended.byHost": [R.ended.byHost, "der Host hat sie beendet"],
  "ended.within14Days": [R.ended.within14Days, "sie wurde innerhalb von 14 Tagen nach dem Beitritt gekündigt, wie das Mitglied es wollte"],
});

describe("the reasons a membership saves, as a person reads them (plans/171, part 4, piece 4b)", () => {
  it("every sentence, to the letter", () => {
    expect(R).toEqual({
      ended: {
        byHost: "the host ended it",
        byDispute: "the member's bank disputed a membership payment",
        within14Days: "it was cancelled within 14 days of joining, as the member asked",
        invitationRanOut: "the invitation ran out",
        invitationTakenBack: "the invitation was taken back",
        invitationDeclined: "the invitation was declined",
        joiningNotFinished: "the invitation ran out before joining was finished",
        accountPaused: "one of the two accounts was paused",
        accountClosed: "one of the two accounts was closed",
        hostNotBookable: "the host can no longer be booked",
        cannotGoOn: "it can no longer go on",
      },
      payBack: {
        hostCancelled: "{host} cancelled the booking.",
        hostNotTakingCalls: "The host was not taking calls for part of this month, so the time that was not used by its end goes back.",
        hostCaused: "Time the host cancelled or was not there for, and that was not used again by the end of the month.",
        membershipEnded: "Your membership ended, so the time you had not used is paid back.",
        accountPaused: "Your membership was paused because one of the two accounts was paused, so the time you had not used is paid back.",
        wentThroughLate: "This payment went through after the month had been given up, so all of it is paid back.",
        notUsedForCall: "Membership time that was set aside for a call and not used for it.",
        givenBackAfterwards: "Membership time a call had used, given back afterwards.",
      },
      call: {
        membershipEnded: "the membership ended",
        membershipPaused: "the membership was paused",
      },
    });
  });

  it("each sentence is, to the letter, what the step that saves it writes", () => {
    // The reasons that have a name of their own.
    expect(ENDED_BY_DISPUTE).toBe(R.ended.byDispute);
    expect(ENDED_BY_HOST).toBe(R.ended.byHost);
    expect(monthEndReason({ hostPaused: true, onlyCancelled: false })).toBe(R.payBack.hostNotTakingCalls);
    expect(monthEndReason({ hostPaused: false, onlyCancelled: false })).toBe(R.payBack.hostCaused);
    // The one that is saved without the host's name, and read with it.
    expect(monthEndReason({ hostPaused: false, onlyCancelled: true })).toBe(HOST_CANCELLED_REASON);
    expect(HOST_CANCELLED_REASON).toBe("The host cancelled the booking.");
    expect(FROM_RULES).toBe(HOST_CANCELLED_REASON);
    // The ones written where they are saved: read from the file of the step, so that a reworded reason shows here.
    const written: Array<[file: string, text: string]> = [
      ["src/lib/membership/fourteen-days.ts", R.ended.within14Days],
      ["src/lib/membership/rules.ts", R.ended.byDispute],
      ["src/lib/membership/rules.ts", R.payBack.hostNotTakingCalls],
      ["src/lib/membership/rules.ts", R.payBack.hostCaused],
      ["src/lib/membership/rules.ts", R.ended.byHost],
      ["src/lib/membership/ending.ts", R.payBack.membershipEnded],
      ["src/lib/membership/ending.ts", R.payBack.accountPaused],
      ["src/lib/membership/ending.ts", R.call.membershipEnded],
      ["src/lib/membership/ending.ts", R.call.membershipPaused],
      ["src/lib/membership/join.ts", R.ended.invitationRanOut],
      ["src/lib/membership/join.ts", R.ended.invitationTakenBack],
      ["src/lib/membership/join.ts", R.ended.invitationDeclined],
      ["src/lib/membership/state.ts", R.ended.joiningNotFinished],
      ["src/lib/membership/state.ts", R.ended.accountPaused],
      ["src/lib/membership/months.ts", R.payBack.wentThroughLate],
      ["src/lib/membership/calls.ts", R.payBack.notUsedForCall],
      ["src/lib/membership/give-back.ts", R.payBack.givenBackAfterwards],
      ["src/lib/profiles/closing.ts", R.ended.accountClosed],
      ["src/lib/profiles/profiles.ts", R.ended.hostNotBookable],
      ["src/lib/safety/blocks.ts", R.ended.cannotGoOn],
    ];
    for (const [file, text] of written) expect(saves(file, text), `${file}: ${text}`).toBe(true);
    // Every sentence of the area is held against a step, but for the one that is read with a name.
    const held = new Set(written.map(([, text]) => text));
    for (const one of sentencesOf(R)) expect(held.has(one.english) || one.name === "payBack.hostCancelled", one.name).toBe(true);
  });

  it("in English every saved reason reads as it is saved, and the host's cancelling with her name", () => {
    for (const one of sentencesOf(R)) if (one.name !== "payBack.hostCancelled") expect(english(one.english, "Maya")).toBe(one.english);
    expect(english(HOST_CANCELLED_REASON, "Maya")).toBe("Maya cancelled the booking.");
    // A stand-in begins the sentence, so it gets a capital.
    expect(english(HOST_CANCELLED_REASON, "your host")).toBe("Your host cancelled the booking.");
    // Without a name there is nothing to say it with.
    expect(english(HOST_CANCELLED_REASON)).toBe("The host cancelled the booking.");
    // The same through the rule the member's page and email still ask.
    expect(payBackReasonFor(HOST_CANCELLED_REASON, "Maya")).toBe("Maya cancelled the booking.");
    expect(payBackReasonFor(HOST_CANCELLED_REASON, "your host")).toBe("Your host cancelled the booking.");
    expect(payBackReasonFor(R.payBack.membershipEnded, "Maya")).toBe("Your membership ended, so the time you had not used is paid back.");
  });

  it("a text it does not know is shown as it is", () => {
    for (const language of ["en", "de"]) {
      const said = language === "de" ? GERMAN : R;
      expect(membershipReasonSaid(said, "The founder wrote this by hand.", language, "Maya")).toBe("The founder wrote this by hand.");
      expect(membershipReasonSaid(said, "", language)).toBe("");
      // A sentence with its blank still in it is no saved reason.
      expect(membershipReasonSaid(said, "{host} cancelled the booking.", language, "Maya")).toBe("{host} cancelled the booking.");
    }
  });

  it("a made-up German, in another order, is found for the saved English", () => {
    const german = (reason: string, hostName?: string) => membershipReasonSaid(GERMAN, reason, "de", hostName);
    expect(german("the host ended it")).toBe("der Host hat sie beendet");
    expect(german("it was cancelled within 14 days of joining, as the member asked")).toBe("sie wurde innerhalb von 14 Tagen nach dem Beitritt gekündigt, wie das Mitglied es wollte");
    expect(german("the membership was paused")).toBe("die Mitgliedschaft wurde pausiert");
    expect(german("Your membership ended, so the time you had not used is paid back.")).toBe("Deine Mitgliedschaft ist beendet, deshalb wird die nicht genutzte Zeit zurückgezahlt.");
    // The name does not begin the German sentence: it is left as it was handed in.
    expect(german(HOST_CANCELLED_REASON, "your host")).toBe("Die Buchung wurde abgesagt von your host.");
    expect(german(HOST_CANCELLED_REASON, "Maya")).toBe("Die Buchung wurde abgesagt von Maya.");
    // A sentence that still waits for its translation is said in English.
    expect(german("one of the two accounts was closed")).toBe("one of the two accounts was closed");
    expect(german("the membership ended")).toBe("the membership ended");
  });
});
