import { BlockSure } from "@/components/block-sure";
import { LocalTime } from "@/components/local-time";
import type { StaffTextPost } from "@/lib/posts/text";
import { firstWords, TEXT_POSTS } from "@/lib/posts/text-rules";
import { letTextPostGoAction, showTextPostAgainAction, takeDownTextPostAction } from "./actions";

const button = "rounded border border-neutral-500 px-3 py-1.5";

/**
 * "Take down" on a host's text post (plans/144-text-posts-by-hosts.md): one small button. The box the site has for a
 * step that asks first opens, with the start of the post and the line "Which rule (she reads this)", which must be
 * filled: she reads those words under her post.
 */
export function TakeDown({ postId, words, label = "Take down" }: { postId: string; words: string; label?: string }) {
  return (
    <form action={takeDownTextPostAction}>
      <input type="hidden" name="postId" value={postId} />
      <BlockSure
        label={label}
        className={button}
        quote={firstWords(words)}
        field={{ name: "note", label: "Which rule (she reads this)", maxLength: TEXT_POSTS.noteMax }}
        sure={{ title: "Take down this post?", yes: "Take down", no: "Keep it" }}
      />
    </form>
  );
}

/** A step on one post that needs no more than its press: "Restore" and "Let it go". */
function Press({ action, postId, label }: { action: (formData: FormData) => Promise<void>; postId: string; label: string }) {
  return (
    <form action={action}>
      <input type="hidden" name="postId" value={postId} />
      <button type="submit" className={button}>
        {label}
      </button>
    </form>
  );
}

/** The founder's "Restore": a post that was taken down, or that three reports have hidden, is shown to everyone again. */
export function Restore({ postId }: { postId: string }) {
  return <Press action={showTextPostAgainAction} postId={postId} label="Restore" />;
}

/**
 * One text post in the founder's lists, the same row in each of them: whose post, when, where it stands, its words
 * (plain words, never a link), and the buttons that fit where it stands. The buttons stand together after the words,
 * and go under the words together when the row is too narrow.
 */
export function TextPostRow({ post }: { post: StaffTextPost }) {
  const stands = post.state === "waiting" ? ", hidden by reports" : post.state === "withdrawn" ? ", deleted by her while reported" : post.state === "taken_down" ? `, taken down: ${post.note ?? ""}` : "";
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1" data-admin-text-post={post.state}>
      <span className="min-w-0 break-words whitespace-pre-line">
        <span className="opacity-70">
          @{post.handle}, <LocalTime iso={post.createdAt.toISOString()} />
          {stands}
          {post.reports > 0 && (
            <>
              ,{" "}
              <a href="/admin/reports#open-reports" className="underline underline-offset-2">
                {post.reports} open {post.reports === 1 ? "report" : "reports"}
              </a>
            </>
          )}
          :
        </span>{" "}
        {post.words}
      </span>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-row-buttons>
        {post.state === "waiting" && <Restore postId={post.id} />}
        {post.state === "withdrawn" && <Press action={letTextPostGoAction} postId={post.id} label="Let it go" />}
        {post.state === "taken_down" ? <Restore postId={post.id} /> : <TakeDown postId={post.id} words={post.words} />}
      </div>
    </li>
  );
}
