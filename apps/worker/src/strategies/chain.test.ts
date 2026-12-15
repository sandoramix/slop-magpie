import { describe, expect, it } from "vitest";
import { runChain } from "./chain.ts";
import { PostGoneError } from "./errors.ts";
import type { FetchResult, Strategy, StrategyContext } from "./types.ts";

const noop = () => undefined;
const ctx = { url: "https://www.instagram.com/p/AbC_d-1/", log: { debug: noop, info: noop, warn: noop, error: noop } } as unknown as StrategyContext;

const preview: FetchResult = { kind: "link", caption: "still has a preview", files: [], rawMeta: {} };
const strategy = (id: Strategy["id"], fetch: Strategy["fetch"]): Strategy => ({ id, fetch, probe: () => Promise.resolve("unknown") });

describe("runChain", () => {
  it("stops at a confirmed deletion and reports the item gone, without trying the rest", async () => {
    let later = 0;
    const outcome = await runChain(
      [
        strategy("instagram-browser", () => Promise.reject(new PostGoneError("This post is no longer available on Instagram"))),
        strategy("opengraph", () => {
          later++;
          return Promise.resolve(preview);
        }),
      ],
      ctx,
    );
    expect(outcome).toMatchObject({ ok: false, errorClass: "gone" });
    expect(later).toBe(0);
  });

  it("still falls through on an ordinary failure and keeps the preview", async () => {
    const outcome = await runChain(
      [strategy("instagram-browser", () => Promise.reject(new Error("no post data"))), strategy("opengraph", () => Promise.resolve(preview))],
      ctx,
    );
    expect(outcome).toMatchObject({ ok: true, strategy: "opengraph" });
  });
});
