/**
 * The host chooses what Connect does about a chargeback (plans/47-bank-disputes.md, decisions 4 and 5).
 *
 * "Fight it": the app sends the bank its record of the payment. "Give the money back": the app tells
 * the bank it does not contest. That is not a refund: the bank has already taken the money from
 * Connect, and it goes back to the customer through the bank.
 *
 * The first choice stands. The press and the helper's "time is up" both hold the dispute's row and
 * read the clock after they have it, so exactly one of them decides.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Refusal } from "@/lib/home/refusal";
import { DISPUTE_REFUSALS } from "./refusal-words";
import { canChoose } from "./rules";

/**
 * Refused for a reason a person can read. Nothing was changed.
 *
 * A refusal that can know its sentence (plans/171-the-app-in-your-language/04-everything-else.md, piece 4a; part
 * 2, rule 3): one made from an entry of a words object in an area ending "-refusals" and the values of its blanks
 * is said in the reader's language by whoever catches it (`refusalSaid`, src/words/said.ts; `refuseWith` at the
 * phone apps' door). One made from a finished text is shown as it is, in English. The four a host's choice is
 * refused with are entries of the area "dispute-refusals" (./refusal-words.ts; piece 4h).
 */
export class ChoiceError<T extends string = string> extends Refusal<T> {}

export type Choice = "fight" | "give_back";

export async function chooseAnswer(input: { disputeId: string; by: string; choice: string; now?: Date }): Promise<void> {
  if (input.choice !== "fight" && input.choice !== "give_back") throw new ChoiceError(DISPUTE_REFUSALS.chooseOne);
  const choice: Choice = input.choice;
  await db.transaction(async (tx) => {
    const [dispute] = await tx.select().from(schema.disputes).where(eq(schema.disputes.id, input.disputeId)).for("update");
    // Someone else's dispute and one that does not exist are the same answer.
    if (!dispute || dispute.hostId !== input.by) throw new ChoiceError(DISPUTE_REFUSALS.notFound);
    // The clock is read with the row held.
    const now = input.now ?? new Date();
    if (dispute.choice) throw new ChoiceError(DISPUTE_REFUSALS.alreadyChosen);
    if (!canChoose(dispute, now)) throw new ChoiceError(DISPUTE_REFUSALS.nothingToChoose);
    await tx.update(schema.disputes).set({ choice, chosenAs: "host", chosenAt: now }).where(eq(schema.disputes.id, dispute.id));
  });
}
