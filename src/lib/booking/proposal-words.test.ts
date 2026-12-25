import { describe, expect, it } from "vitest";
import { MOVE_WORDS, PROPOSAL_WORDS } from "./proposal-words";

/**
 * "Propose another time", proposals and moving a call, in English: every sentence to the letter as it read before
 * its screens could be said in a language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3p). These
 * lines were written against the words file as it stood before the piece, and passed there unchanged.
 */
describe("the words of 'Propose another time' read in English as they always did", () => {
  it("the host's form on a waiting request", () => {
    expect(PROPOSAL_WORDS.boxTitle("Sam")).toBe("Propose another time to Sam");
    expect(PROPOSAL_WORDS.boxClose).toBe("Close");
    expect(PROPOSAL_WORDS.included("America/Los Angeles")).toBe("Your open hours are already included. Times are in your calendar's time zone, America/Los Angeles.");
    expect(PROPOSAL_WORDS.howTouch).toBe("Tap the calendar to add another hour, for this person only.");
    expect([PROPOSAL_WORDS.typedLegend, PROPOSAL_WORDS.typedDay, PROPOSAL_WORDS.typedFrom, PROPOSAL_WORDS.typedTo, PROPOSAL_WORDS.typedAdd]).toEqual(["Or type a time to add:", "Day", "From", "To", "Add"]);
    expect(PROPOSAL_WORDS.typedWrong(30)).toBe("Choose a day you can still be booked on, and a start and an end at least 30 minutes apart.");
    expect(PROPOSAL_WORDS.keyOpen).toBe("My open hours");
    expect(PROPOSAL_WORDS.keyExtra("Sam")).toBe("Extra time for Sam");
    expect(PROPOSAL_WORDS.extraLine("Monday, December 21", "9:00 AM", "midnight")).toBe("Monday, December 21, 9:00 AM to midnight");
    expect(PROPOSAL_WORDS.remove).toBe("Remove");
    expect(PROPOSAL_WORDS.noExtra).toBe("Drag on the calendar to add extra time.");
    expect(PROPOSAL_WORDS.noExtraTouch).toBe("Tap the calendar to add extra time.");
    expect(PROPOSAL_WORDS.send("Sam")).toBe("Send to Sam");
    expect(PROPOSAL_WORDS.hint).toBe("This ends their request. They have 24 hours to choose a time; it is then booked without asking you again.");
    expect(PROPOSAL_WORDS.sent).toBe("Sent. Their request for the old time has ended, and they were told which times they can choose from.");
    expect(PROPOSAL_WORDS.tooManyStretches).toBe("A proposal can hold up to 30 added times. Remove some and send again.");
    expect(PROPOSAL_WORDS.nothingToChoose).toBe("There is no time they could choose. Add a time and send again.");
  });

  it("the page of one proposal, for the one who chooses and the one who sent it", () => {
    expect(PROPOSAL_WORDS.chooseTitle("Maya", 30)).toBe("Maya proposes another time for your 30-minute call:");
    expect(PROPOSAL_WORDS.chooseUntil).toBe("Choose by ");
    expect(PROPOSAL_WORDS.chooseSend).toBe("Choose this time");
    expect(PROPOSAL_WORDS.noStarts("Maya")).toBe("None of the proposed times is free any more. You can ask Maya for another time on their page.");
    expect(PROPOSAL_WORDS.notTaking("Maya")).toBe("Maya is not taking calls right now.");
    expect(PROPOSAL_WORDS.none).toBe("None of these work");
    expect(PROPOSAL_WORDS.noneDone).toBe("Answered: none of the times work. Nothing was booked.");
    expect(PROPOSAL_WORDS.hostPage("Maya")).toBe("Maya's page");
    expect(PROPOSAL_WORDS.chose).toBe("You booked ");
    expect(PROPOSAL_WORDS.seeCall).toBe("See my call");
    expect([PROPOSAL_WORDS.over.chosen, PROPOSAL_WORDS.over.none, PROPOSAL_WORDS.over.taken_back("Maya"), PROPOSAL_WORDS.over.ran_out]).toEqual([
      "A time was chosen, and the call is booked.",
      "You said none of these times work. Nothing was booked.",
      "Maya took back the proposed times. Nothing was booked.",
      "The time to choose has passed. Nothing was booked.",
    ]);
    expect(PROPOSAL_WORDS.sentTitle("Sam")).toBe("Times I proposed to Sam");
    expect(PROPOSAL_WORDS.sentOpen("Sam")).toBe("Sam can choose a time until ");
    expect([PROPOSAL_WORDS.sentOver.chosen("Sam"), PROPOSAL_WORDS.sentOver.none("Sam"), PROPOSAL_WORDS.sentOver.taken_back, PROPOSAL_WORDS.sentOver.ran_out("Sam")]).toEqual([
      "Sam chose a time, and the call is booked.",
      "Sam answered that none of the times work. Nothing was booked.",
      "You took this proposal back. Nothing was booked.",
      "Sam did not choose in time. Nothing was booked.",
    ]);
    expect(PROPOSAL_WORDS.listTitle).toBe("Times I proposed");
    expect(PROPOSAL_WORDS.listLine("Sam")).toBe("Sam can choose until ");
    expect(PROPOSAL_WORDS.listOpen).toBe("Open");
    expect(PROPOSAL_WORDS.takeBack).toBe("Take back");
    expect(PROPOSAL_WORDS.takenBackDone).toBe("Taken back. Nothing was booked.");
    expect(PROPOSAL_WORDS.notOpen).toBe("This proposal can no longer be answered.");
  });

  it("the messages of a proposal: the old English names say what they always did (the receiver's own are the areas \"times-email\" and \"times-email-terms\", ./times-email.test.ts)", () => {
    expect(PROPOSAL_WORDS.sentSubject("Maya", 30)).toBe("Maya proposes another time for your 30-minute call");
    expect(PROPOSAL_WORDS.sentText("Dec 21, 9:00 AM PST")).toBe("Choose by Dec 21, 9:00 AM PST.");
    expect(PROPOSAL_WORDS.noneSubject("Sam")).toBe("Sam: none of the proposed times work");
    expect(PROPOSAL_WORDS.noneText("Sam")).toBe("Sam answered that none of the times you proposed work. Nothing was booked.");
    expect(PROPOSAL_WORDS.takenBackSubject("Maya")).toBe("Maya took back the proposed times");
    expect(PROPOSAL_WORDS.takenBackText("Maya")).toBe("Maya took back the times proposed for your call. Nothing was booked. You can ask for another time on their page.");
  });

  it("a booked call: on its page, and the page on which a person proposes", () => {
    expect(MOVE_WORDS.button).toBe("Propose another time");
    expect(MOVE_WORDS.mine("Sam")).toBe("You proposed other times. Sam can choose until ");
    expect(MOVE_WORDS.mineSee).toBe("See it");
    expect(MOVE_WORDS.theirs("Maya")).toBe("Maya proposes another time for this call.");
    expect(MOVE_WORDS.theirsChoose).toBe("Choose a time");
    expect(MOVE_WORDS.theirsRequest("Maya")).toBe("Maya proposes another time.");
    expect(MOVE_WORDS.title("Sam")).toBe("Propose another time for my call with Sam");
    expect(MOVE_WORDS.nowAt).toBe("The call is now at ");
    expect(MOVE_WORDS.staysUntil("Sam")).toBe("Sam can choose until ");
    expect(MOVE_WORDS.back).toBe("Back to the call");
    expect(MOVE_WORDS.included("Maya", "America/New York")).toBe("Green is when Maya is usually open. Times are in your time zone, America/New York.");
    expect(MOVE_WORDS.howTouch).toBe("Tap the calendar to mark an hour you are free.");
    expect(MOVE_WORDS.keyOpen("Maya")).toBe("Maya's open hours");
    expect(MOVE_WORDS.keyExtra).toBe("When I am free");
    expect(MOVE_WORDS.noExtra).toBe("Drag on the calendar to mark when you are free.");
    expect(MOVE_WORDS.noExtraTouch).toBe("Tap the calendar to mark when you are free.");
    expect(MOVE_WORDS.typedWrong(45)).toBe("Choose a day the call can still be moved to, and a start and an end at least 45 minutes apart.");
    expect(MOVE_WORDS.hintHost("Sam")).toBe("The call stays as it is until Sam chooses a time.");
    expect(MOVE_WORDS.hintCustomer("Maya")).toBe("The call stays as it is until Maya chooses one of your times.");
    expect(MOVE_WORDS.sent("Sam")).toBe("Sent. The call stays as it is until Sam chooses a time.");
    expect(MOVE_WORDS.needOne(30)).toBe("Mark at least one time you are free, 30 minutes or longer.");
    expect(MOVE_WORDS.nothingToChoose("Maya")).toBe("Maya is taken at every time you marked. Mark another time and send again.");
    expect(MOVE_WORDS.nothingToChoose("The host")).toBe("The host is taken at every time you marked. Mark another time and send again.");
    expect(MOVE_WORDS.zoneChanged).toBe("The time zone changed while this page was open. Nothing was sent. Please mark the times again.");
    expect(MOVE_WORDS.notSent).toBe("That did not go through. Nothing was sent. Please try again.");
  });

  it("a booked call: what moving is refused with, and the one who chooses", () => {
    expect(MOVE_WORDS.notMovable).toBe("This call can no longer be moved.");
    expect(MOVE_WORDS.tooLate).toBe("A call can be moved until 2 hours before it starts.");
    expect(MOVE_WORDS.startGone).toBe("That time is no longer free. Choose another one.");
    expect(MOVE_WORDS.moneyBusy).toBe("The card for this call is being checked right now. Nothing was changed. Please try again in a few minutes.");
    expect(MOVE_WORDS.cardFirstMine).toBe("Confirm your card for this call first. Then you can move it.");
    expect(MOVE_WORDS.cardFirstTheirs).toBe("The card for this call has to be confirmed first. Then the call can be moved.");
    expect(MOVE_WORDS.tooFarForCard).toBe("This call cannot be moved that far ahead. Choose a nearer time.");
    expect(MOVE_WORDS.chooserNow).toBe("Your call is now at ");
    expect(MOVE_WORDS.chooserStays).toBe("It stays there unless you choose another time.");
    expect(MOVE_WORDS.boxLine).toBe("The call moves to ");
    expect(MOVE_WORDS.boxSame).toBe("Everything else stays the same.");
    expect(MOVE_WORDS.noStarts).toBe("None of the proposed times is free any more.");
    expect(MOVE_WORDS.chose).toBe("The call moved to ");
    expect(MOVE_WORDS.seeCall).toBe("See my call");
    expect([MOVE_WORDS.over.chosen, MOVE_WORDS.over.none, MOVE_WORDS.over.taken_back("Maya"), MOVE_WORDS.over.ran_out, MOVE_WORDS.over.replaced]).toEqual([
      "A time was chosen, and the call moved.",
      "You said none of these times work. Your call stays as it is.",
      "Maya took back the proposed times. Your call stays as it is.",
      "The time to choose has passed. Your call stays as it is.",
      "These times can no longer be chosen.",
    ]);
    expect([MOVE_WORDS.sentOver.chosen("Sam"), MOVE_WORDS.sentOver.none("Sam"), MOVE_WORDS.sentOver.taken_back, MOVE_WORDS.sentOver.ran_out("Sam"), MOVE_WORDS.sentOver.replaced()]).toEqual([
      "Sam chose a time, and the call moved.",
      "Sam answered that none of the times work. Your call stays as it is.",
      "You took this proposal back. Your call stays as it is.",
      "Sam did not choose in time. Your call stays as it is.",
      "These times can no longer be chosen.",
    ]);
    expect(MOVE_WORDS.noneDone).toBe("Answered: none of the times work. Your call stays as it is.");
    expect(MOVE_WORDS.takenBackDone).toBe("Taken back. Your call stays as it is.");
  });

  it("the messages about a booked call: the old English names say what they always did", () => {
    expect(MOVE_WORDS.sentText("Dec 21, 9:00 AM PST", "Dec 22, 5:00 PM PST")).toBe("Choose by Dec 21, 9:00 AM PST. Until you choose, the call stays at Dec 22, 5:00 PM PST.");
    expect(MOVE_WORDS.movedSubject("Maya", "Dec 23, 5:00 PM PST")).toBe("Your call with Maya moved to Dec 23, 5:00 PM PST");
    expect(MOVE_WORDS.movedText("Dec 22, 5:00 PM PST", null)).toBe("It was at Dec 22, 5:00 PM PST. Everything else stays the same.");
    expect(MOVE_WORDS.movedText("Dec 22, 5:00 PM PST", "$50.00")).toBe("It was at Dec 22, 5:00 PM PST. Everything else stays the same. Your bank may show the earlier $50.00 as pending for a few days. It will not be charged. $50.00 is held again 2 days before the new time.");
    expect(MOVE_WORDS.noneText("Sam")).toBe("Sam answered that none of the times you proposed work. Your call stays as it is.");
    expect(MOVE_WORDS.takenBackText("Maya")).toBe("Maya took back the times proposed for your call. Your call stays as it is.");
    expect(MOVE_WORDS.ranOutSubject("Sam")).toBe("Sam did not choose another time");
    expect(MOVE_WORDS.ranOutText("Sam", "Dec 22, 5:00 PM PST")).toBe("Sam did not choose one of the times you proposed. Your call stays at Dec 22, 5:00 PM PST.");
  });
});
