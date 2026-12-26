import type { Metadata } from "next";
import { LocalTime } from "@/components/local-time";
import { allIntroVideos } from "@/lib/intro/intro";
import { INTRO_WORDS } from "@/lib/intro/words";
import { readNotice } from "@/lib/notice";
import { failingSources } from "@/lib/posts/jobs";
import { postAddress, POSTS } from "@/lib/posts/rules";
import { allTextPosts, hostsStoppedPosting, textPostsTakenDown, textPostsWaiting } from "@/lib/posts/text";
import { allPosts, NETWORK_NAMES } from "@/lib/posts/views";
import { requireAdmin } from "@/lib/session";
import { AdminFrame } from "../admin-frame";
import { hideVideoPostAction, letPostAgainAction, removeIntroVideoAction } from "../reports/actions";
import { TextPostRow } from "../reports/text-post-row";

export const metadata: Metadata = { title: "Posts" };
export const dynamic = "force-dynamic";

/**
 * What hosts show on their pages without anybody reading it first (plans/178-admin-for-a-support-team.md, part 2):
 * their videos kept as posts, their text posts and their intro videos. The three lists stood on "Reports and safety";
 * each row and each action is the one it was. Their switches are under "Settings", and what each button does is in
 * docs/admin-handbook.md, not on the page.
 */
export default async function AdminPostsPage(props: PageProps<"/admin/posts">) {
  await requireAdmin();
  const query = await props.searchParams;
  const notice = readNotice("/admin/posts", query);
  // The answer to a press in the section "Hosts' text posts" is shown in that section, and the page comes back to it.
  const textPostsNotice = readNotice("/admin/posts#text-posts", query);
  // Hosts' videos as posts (plans/103-new-videos-as-posts.md): the newest kept, and the sources that cannot be read.
  // Hosts' text posts (plans/144-text-posts-by-hosts.md): first the ones that wait, then the newest that are shown,
  // then every one that is taken down, then the hosts whose posting is stopped.
  const [videoPosts, videosFailing, introVideos, textPostsWaitingNow, textPosts, textPostsDown, hostsStopped] = await Promise.all([
    allPosts(50),
    failingSources(new Date()),
    allIntroVideos(500),
    textPostsWaiting(),
    allTextPosts(),
    textPostsTakenDown(),
    hostsStoppedPosting(),
  ]);
  const button = "rounded border border-neutral-500 px-3 py-1.5";
  const link = "underline underline-offset-2";

  return (
    <AdminFrame>
      <h1 className="text-2xl font-semibold">Posts</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {/* Hosts' short text posts: the posts that wait, the newest that are shown, the ones that are taken down, and the
          hosts who cannot post. Each row says where its post stands, and the answer after a press says what it did. */}
      <h2 id="text-posts" className="mt-8 scroll-mt-4 text-lg font-semibold">
        Hosts&apos; text posts
      </h2>
      {textPostsNotice && (
        <p role="status" className="mt-2 rounded border border-neutral-400 p-3 text-sm" data-text-posts-notice>
          {textPostsNotice}
        </p>
      )}
      {[
        { title: "Waiting", posts: textPostsWaitingNow, mark: "waiting" },
        { title: "Newest posts", posts: textPosts, mark: "newest" },
        { title: "Taken down", posts: textPostsDown, mark: "taken-down" },
      ].map(
        (list) =>
          list.posts.length > 0 && (
            <div key={list.mark} data-admin-text-posts={list.mark}>
              <h3 className="mt-4 text-sm font-semibold">
                {list.title} ({list.posts.length})
              </h3>
              <ul className="mt-2 space-y-2 text-sm">
                {list.posts.map((post) => (
                  <TextPostRow key={post.id} post={post} />
                ))}
              </ul>
            </div>
          ),
      )}
      {hostsStopped.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold">Cannot post ({hostsStopped.length})</h3>
          <ul className="mt-2 space-y-2 text-sm" data-admin-text-posts-stopped>
            {hostsStopped.map((host) => (
              <li key={host.userId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 break-words">
                  @{host.handle}, since <LocalTime iso={host.stoppedAt.toISOString()} />
                </span>
                <form action={letPostAgainAction}>
                  <input type="hidden" name="hostUserId" value={host.userId} />
                  <input type="hidden" name="since" value={host.stoppedAt.toISOString()} />
                  <button type="submit" className={button}>
                    Let her post again
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 id="video-posts" className="mt-10 scroll-mt-4 text-lg font-semibold">
        Hosts&apos; videos as posts ({videoPosts.length})
      </h2>
      {videosFailing.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm" data-videos-failing>
          {videosFailing.map((failing) => (
            <li key={`${failing.userId}:${failing.network}`}>
              Could not be read for {POSTS.failingDays} days or longer: {NETWORK_NAMES[failing.network as keyof typeof NETWORK_NAMES] ?? failing.network} @{failing.nameKey}, since{" "}
              <LocalTime iso={failing.failingSince.toISOString()} dateOnly />.
            </li>
          ))}
        </ul>
      )}
      {videoPosts.length > 0 && (
        <ul className="mt-2 space-y-2 text-sm" data-admin-video-posts>
          {videoPosts.map((post) => (
            <li key={post.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="min-w-0 break-words">
                @{post.handle}:{" "}
                <a href={post.address} target="_blank" rel="noopener noreferrer nofollow" className={link}>
                  {post.words || "(no title)"}
                </a>{" "}
                ({post.networkName}, <LocalTime iso={post.publishedAt.toISOString()} dateOnly />
                {post.state === "hidden" ? ", hidden by her" : post.state === "held" ? ", held back by a rule" : ""})
              </span>
              <form action={hideVideoPostAction}>
                <input type="hidden" name="postId" value={post.id} />
                {/* The same button stands on a report: this one's answer is shown here (back-to.ts). */}
                <input type="hidden" name="from" value="/admin/posts" />
                <button type="submit" className={button}>
                  Hide
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      {/* Hosts' intro videos (plans/136-host-intro-video.md, rule 10): nobody looks at one before it shows, so staff can take one off. */}
      <h2 id="intro-videos" className="mt-10 scroll-mt-4 text-lg font-semibold">
        {INTRO_WORDS.staffTitle} ({introVideos.length})
      </h2>
      {introVideos.length > 0 && (
        <ul className="mt-2 space-y-2 text-sm" data-admin-intro-videos>
          {introVideos.map((video) => (
            <li key={video.hostUserId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="min-w-0 break-words">
                @{video.handle} ({video.displayName}):{" "}
                <a href={postAddress("youtube", video.videoKey) ?? undefined} target="_blank" rel="noopener noreferrer nofollow" className={link}>
                  the video at YouTube
                </a>
                {video.setAt && (
                  <>
                    , saved <LocalTime iso={video.setAt.toISOString()} dateOnly />
                  </>
                )}
              </span>
              <form action={removeIntroVideoAction}>
                <input type="hidden" name="hostUserId" value={video.hostUserId} />
                <input type="hidden" name="videoKey" value={video.videoKey} />
                <button type="submit" className={button}>
                  {INTRO_WORDS.remove}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </AdminFrame>
  );
}
