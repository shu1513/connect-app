import type { ResultPost } from "@/lib/posts/results";

/**
 * One of her posts with how it did (plans/161-post-results.md, part 5, choice C): its title and day first, under
 * them in bold "6 requests · 4 from new people", and quieter "540 views · 61 opened your page (11%)". A line with
 * nothing to say is left out. On her page "Insights" and, for the posts that brought requests, on her home page.
 */
export function PostResult({ post }: { post: Pick<ResultPost, "words" | "day" | "requests" | "views"> }) {
  return (
    <li className="break-words" data-result-post>
      <span className="font-medium" dir="auto">{post.words}</span> <span className="whitespace-nowrap text-[#57534e]">· {post.day}</span>
      {post.requests && (
        <span className="block font-bold" data-result-requests>
          {post.requests}
        </span>
      )}
      {post.views && (
        <span className="block text-[#57534e]" data-result-views>
          {post.views}
        </span>
      )}
    </li>
  );
}
