import { describe, expect, it } from "vitest";
import { INVITE_MESSAGE_MAX, inviteMessageOf } from "./invite-message";
import { MEMBERSHIP_REFUSALS } from "./refusal-words";
import { MembershipError } from "./rules";

describe("the few words a host sends with an invitation (plans/195)", () => {
  it("are kept as she wrote them, with the ends trimmed and line ends made alike", () => {
    expect(inviteMessageOf("  Sam, I loved our talk today.\r\nSee you soon.  ")).toBe("Sam, I loved our talk today.\nSee you soon.");
    expect(inviteMessageOf("a\u0000b")).toBe("ab");
  });
  it("are none for nothing: an empty box, only spaces, or no text at all", () => {
    for (const nothing of ["", "   ", "\n\n", null, undefined, 5, { text: "hello" }]) expect(inviteMessageOf(nothing)).toBeNull();
  });
  it("are refused when too long, counted in characters and not in the halves some are stored as", () => {
    expect(inviteMessageOf("a".repeat(INVITE_MESSAGE_MAX))).toHaveLength(INVITE_MESSAGE_MAX);
    // 300 emoji are 300 characters, though each is stored as two halves.
    expect(inviteMessageOf("\u{1F600}".repeat(INVITE_MESSAGE_MAX))).not.toBeNull();
    const tooLong = () => inviteMessageOf("a".repeat(INVITE_MESSAGE_MAX + 1));
    expect(tooLong).toThrow(MembershipError);
    expect(tooLong).toThrow(MEMBERSHIP_REFUSALS.inviteMessageTooLong.replace("{max}", String(INVITE_MESSAGE_MAX)));
  });
  it("are refused with a word that messages do not allow, and the invitation is not sent", () => {
    // (Ordinary swearing goes through, as in a message: only what the filter of messages refuses is refused here.)
    expect(inviteMessageOf("that was fucking great")).toBe("that was fucking great");
    const rude = () => inviteMessageOf("you are a whore");
    expect(rude).toThrow(MembershipError);
    expect(rude).toThrow(/was not sent/);
  });
});
