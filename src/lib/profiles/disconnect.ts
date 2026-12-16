/**
 * "Disconnect" beside a connected account of someone with no host profile, in "Your photo"
 * (plans/129-customers-connect-accounts.md, plans/137-disconnect-an-account.md): one step for the website's
 * Account page and for the phone app's photo screen.
 */
import { ACCOUNT_WORDS } from "./hosting-words";
import { ownPhotoState } from "./photo";
import { removeSocialName } from "./profiles";

/**
 * Takes the account away. A photo taken from it goes with it (plans/29), which is the one thing said: the answer
 * is that sentence, or empty, since the account's line is gone and nothing else needs saying.
 *
 * An error means nothing was changed (a `ProfileError` carries a sentence for the person). Should only the second
 * look at the photo fail, the sentence is left out: the account is gone by then, so "Nothing was changed" would be
 * untrue, and the page shows what is there.
 */
export async function disconnectOwn(userId: string, id: string): Promise<string> {
  const before = (await ownPhotoState(userId)).photo;
  await removeSocialName(userId, id);
  if (!before || before.network === "upload") return "";
  const gone = await ownPhotoState(userId).then(
    (state) => !state.photo,
    () => false,
  );
  return gone ? ACCOUNT_WORDS.photoWentToo : "";
}
