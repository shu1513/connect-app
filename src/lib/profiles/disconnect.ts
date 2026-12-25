/**
 * "Unlink" beside a connected account of someone with no host profile, in "My photo"
 * (plans/129-customers-connect-accounts.md, plans/137-disconnect-an-account.md): one step for the website's
 * Account page and for the phone app's photo screen.
 */
import { ACCOUNTS_WORDS, type AccountsWords } from "@/lib/home/accounts-words";
import { ownPhotoState } from "./photo";
import { removeSocialName } from "./profiles";

/**
 * Takes the account away. A photo taken from it goes with it (plans/29), which is the one thing said: the answer
 * is that sentence, or empty, since the account's line is gone and nothing else needs saying.
 *
 * An error means nothing was changed (a `ProfileError` carries a sentence for the person). Should only the second
 * look at the photo fail, the sentence is left out: the account is gone by then, so "Nothing was changed" would be
 * untrue, and the page shows what is there.
 *
 * `said`: the area "accounts" in the reader's language (plans/171, piece 3e); English when left out.
 */
export async function disconnectOwn(userId: string, id: string, said: Pick<AccountsWords, "photoWentToo"> = ACCOUNTS_WORDS): Promise<string> {
  const before = (await ownPhotoState(userId)).photo;
  await removeSocialName(userId, id);
  if (!before || before.network === "upload") return "";
  const gone = await ownPhotoState(userId).then(
    (state) => !state.photo,
    () => false,
  );
  return gone ? said.photoWentToo : "";
}
