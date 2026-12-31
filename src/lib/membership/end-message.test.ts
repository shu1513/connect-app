import { describe, expect, it } from "vitest";
import { END_MESSAGE_MAX, endMessageLine, endMessageOf } from "./end-message";
import { INVITE_MESSAGE_MAX } from "./invite-message";
import { MEMBERSHIP_REFUSALS } from "./refusal-words";
import { MembershipError } from "./rules";

describe("the few words a host sends with her own \"End membership\" (plans/196)", () => {
  it("are kept as she wrote them, with the ends trimmed and line ends made alike", () => {
    expect(endMessageOf("  Sam, thank you.\r\nI am taking a break.  ")).toBe("Sam, thank you.\nI am taking a break.");
    expect(endMessageOf("a\u0000b")).toBe("ab");
  });
  it("are none for nothing: an empty box, only spaces, or no text at all (a form sends an empty box as \"\")", () => {
    for (const nothing of ["", "   ", "\n\n", null, undefined, 5, { text: "hello" }]) expect(endMessageOf(nothing)).toBeNull();
  });
  it("are as long as the words of an invitation at most, counted in characters", () => {
    expect(END_MESSAGE_MAX).toBe(INVITE_MESSAGE_MAX);
    expect(endMessageOf("a".repeat(END_MESSAGE_MAX))).toHaveLength(END_MESSAGE_MAX);
    expect(endMessageOf("\u{1F600}".repeat(END_MESSAGE_MAX))).not.toBeNull();
    const tooLong = () => endMessageOf("a".repeat(END_MESSAGE_MAX + 1));
    expect(tooLong).toThrow(MembershipError);
    expect(tooLong).toThrow(MEMBERSHIP_REFUSALS.endMessageTooLong.replace("{max}", String(END_MESSAGE_MAX)));
  });
  it("are refused with a word that messages do not allow, and the membership is not ended", () => {
    // (Ordinary swearing goes through, as in a message: only what the filter of messages refuses is refused here.)
    expect(endMessageOf("that was fucking great")).toBe("that was fucking great");
    const rude = () => endMessageOf("you are a whore");
    expect(rude).toThrow(MembershipError);
    expect(rude).toThrow(/was not ended/);
  });
  it("stand on one line in an email, in quotation marks and signed with her name", () => {
    expect(endMessageLine("Sam, thank you.\n\n  I am taking a break.", "Maya Lopez")).toBe("\u201cSam, thank you. I am taking a break.\u201d \u2013 Maya Lopez");
  });
});
