import { describe, expect, it } from "vitest";
import { payoutCameBackWords, reasonInWords } from "./payout-came-back-words";

describe("what a host is told when her bank sends a payment back", () => {
  it("names the amount and the bank's reason, says nothing is lost, and says where to look", () => {
    const told = payoutCameBackWords({ amount: "$39.75", failureCode: "no_account", supportEmail: "support@connect.example" });
    expect(told.subject).toBe("A payment to your bank came back");
    expect(told.text).toBe(
      "Stripe paid $39.75 from your payout account to your bank, and your bank sent the payment back. The reason Stripe gives: the bank could not find an account with these details. Nothing is lost: Stripe put the money back into your Stripe payout account.\n\n" +
        'Stripe cannot pay your bank until your bank details there are right. Please check them: on your host page, under "Getting paid", open Stripe\'s form and look at your bank account. Once they are right, Stripe pays the money to your bank on one of its next payout days. You do not need to press "Collect earnings" again. If you cannot open the form, write to us at support@connect.example.',
    );
  });

  it("gives no reason when Stripe gave none it knows: it does not guess one", () => {
    expect(reasonInWords(null)).toBeNull();
    expect(reasonInWords("could_not_process")).toBeNull();
    expect(reasonInWords("constructor")).toBeNull();
    expect(reasonInWords("account_closed")).toBe("the bank account is closed");
    const told = payoutCameBackWords({ amount: "£31.20", failureCode: "could_not_process", supportEmail: "support@connect.example" });
    expect(told.text).toContain("and your bank sent the payment back. Nothing is lost:");
    expect(told.text).not.toContain("The reason");
  });

  it("a host who can no longer sign in is sent to the support address, and to no page", () => {
    const told = payoutCameBackWords({ amount: "$39.75", failureCode: "account_closed", cannotSignIn: true, supportEmail: "support@connect.example" });
    expect(told.text).toContain("Please write to us at support@connect.example, and we will help you put them right.");
    expect(told.text).not.toMatch(/host page|Getting paid|Collect earnings/);
  });

  it("names the earlier payout account, and its own button, after a move to another country", () => {
    const told = payoutCameBackWords({ amount: "£31.20", failureCode: "account_closed", earlier: true, supportEmail: "support@connect.example" });
    expect(told.text).toContain("from the payout account you had before you moved");
    expect(told.text).toContain(`press "Update its bank details at Stripe" below your earlier payout account`);
    expect(told.text).toContain("Stripe put the money back into that Stripe payout account.");
  });

  it("asks for no postal address", () => {
    for (const cannotSignIn of [false, true]) {
      expect(payoutCameBackWords({ amount: "$1.00", failureCode: null, cannotSignIn, supportEmail: "s@e.example" }).text).not.toMatch(/postal|street|home address|where you live/i);
    }
  });
});
