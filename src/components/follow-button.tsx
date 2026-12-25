import { followAction, unfollowAction } from "@/app/following/actions";
import { warm } from "@/components/warm-ui";
import type { Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";

/** A quiet outline wherever it stands: a page's main button ("See open times" on a host's page) is the one that stands out. */
const quiet = `${warm.secondary} ${warm.quiet}`;

/**
 * The Follow button, the same on every page that has it (plans/30, decision 3). `state` is the
 * viewer's own. Whether to draw it at all (never on one's own page, never for someone who has
 * blocked this host, never for someone who is not signed in) is the page's decision; it never
 * depends on whether the host has blocked the viewer.
 *
 * `language`: the reader's, for the button's own words (plans/171, piece 2e). A page whose own sentences have not
 * been moved yet hands English. Drawn on the server only: it reads the words itself.
 */
export function FollowButton(props: { state: "following" | "ended" | "none"; hostId: string; handle: string; name: string; back: string; language: Language }) {
  const said = words(props.language, "host-page");
  if (props.state === "following") {
    return (
      <form action={unfollowAction} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <input type="hidden" name="hostId" value={props.hostId} />
        <input type="hidden" name="back" value={props.back} />
        <span className="font-semibold">{said.following}</span>
        <button type="submit" className="inline-flex min-h-11 items-center underline underline-offset-2 opacity-70" title={say(said.unfollowHint, { name: props.name }, props.language)}>
          {said.unfollow}
        </button>
      </form>
    );
  }
  return (
    <form action={followAction}>
      <input type="hidden" name="handle" value={props.handle} />
      <input type="hidden" name="back" value={props.back} />
      <button type="submit" className={quiet} title={say(said.followHint, { name: props.name }, props.language)}>
        {said.follow}
      </button>
    </form>
  );
}
