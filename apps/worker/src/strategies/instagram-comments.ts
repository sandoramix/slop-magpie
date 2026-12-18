import { z } from "zod";
import type { FetchedComment } from "./types.ts";

// Comment shapes of Instagram's web API (`/api/v1/media/<id>/comments/` and `.../child_comments/`)
const ApiComment = z.looseObject({
  pk: z.union([z.string(), z.number()]),
  text: z.string().nullish(),
  created_at: z.number().nullish(),
  comment_like_count: z.number().nullish(),
  child_comment_count: z.number().nullish(),
  user: z.looseObject({ username: z.string().nullish() }).nullish(),
  preview_child_comments: z.array(z.unknown()).nullish(),
});
const Page = z.looseObject({ comments: z.array(z.unknown()).nullish(), child_comments: z.array(z.unknown()).nullish() });

// a reply missing from the previews costs one request per thread, so only the first threads are opened
const MAX_THREADS = 5;

/** Ids have more digits than a JavaScript number holds exactly, so they are quoted before parsing. */
export function parseApiJson(text: string): unknown {
  return JSON.parse(text.replace(/("(?:pk|id)"\s*:\s*)(\d+)/g, '$1"$2"')) as unknown;
}

function search(list: readonly unknown[], commentId: string): FetchedComment | undefined {
  for (const entry of list) {
    const parsed = ApiComment.safeParse(entry);
    if (!parsed.success) continue;
    const c = parsed.data;
    if (String(c.pk) === commentId && c.text) {
      return {
        id: commentId,
        text: c.text,
        ...(c.user?.username ? { authorHandle: c.user.username } : {}),
        ...(c.created_at ? { postedAt: new Date(c.created_at * 1000) } : {}),
        ...(typeof c.comment_like_count === "number" ? { likeCount: c.comment_like_count } : {}),
      };
    }
    const reply = search(c.preview_child_comments ?? [], commentId);
    if (reply) return reply;
  }
  return undefined;
}

/**
 * Finds one comment or reply of a post. `get` requests a web API path and returns the parsed JSON.
 * `target_comment_id` makes Instagram put the linked comment's thread in the first page.
 */
export async function findApiComment(get: (path: string) => Promise<unknown>, mediaId: string, commentId: string): Promise<FetchedComment | undefined> {
  const base = `/api/v1/media/${mediaId}/comments/`;
  const first = Page.safeParse(await get(`${base}?can_support_threading=true&permalink_enabled=false&target_comment_id=${commentId}`));
  const comments = first.success ? (first.data.comments ?? []) : [];
  const found = search(comments, commentId);
  if (found) return found;

  const threads = comments.flatMap((entry) => {
    const parsed = ApiComment.safeParse(entry);
    return parsed.success && parsed.data.child_comment_count ? [String(parsed.data.pk)] : [];
  });
  for (const parent of threads.slice(0, MAX_THREADS)) {
    const page = Page.safeParse(await get(`${base}${parent}/child_comments/`));
    const reply = page.success ? search(page.data.child_comments ?? [], commentId) : undefined;
    if (reply) return reply;
  }
  return undefined;
}
