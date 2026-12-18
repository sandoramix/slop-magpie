import { describe, expect, it } from "vitest";
import { findApiComment, parseApiJson } from "./instagram-comments.ts";

const ID = "18012345678901234";

describe("instagram web API comments", () => {
  it("keeps long comment ids exact", () => {
    expect(parseApiJson(`{"comments":[{"pk":${ID}}]}`)).toEqual({ comments: [{ pk: ID }] });
  });

  it("finds the target comment in the first page", async () => {
    const paths: string[] = [];
    const found = await findApiComment(
      (path) => {
        paths.push(path);
        return Promise.resolve({ comments: [{ pk: ID, text: "nice", created_at: 1_700_000_000, comment_like_count: 3, user: { username: "ann" } }] });
      },
      "42",
      ID,
    );
    expect(found).toEqual({ id: ID, text: "nice", authorHandle: "ann", postedAt: new Date(1_700_000_000_000), likeCount: 3 });
    expect(paths).toEqual([`/api/v1/media/42/comments/?can_support_threading=true&permalink_enabled=false&target_comment_id=${ID}`]);
  });

  it("opens reply threads when the reply is not previewed", async () => {
    const found = await findApiComment(
      (path) =>
        Promise.resolve(path.endsWith("/7/child_comments/") ? { child_comments: [{ pk: ID, text: "reply" }] } : { comments: [{ pk: "7", text: "parent", child_comment_count: 4 }] }),
      "42",
      ID,
    );
    expect(found).toEqual({ id: ID, text: "reply" });
  });

  it("returns nothing for an error reply", async () => {
    expect(await findApiComment(() => Promise.resolve({ status: "fail" }), "42", ID)).toBeUndefined();
  });
});
