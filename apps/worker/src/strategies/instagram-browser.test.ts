import { describe, expect, it } from "vitest";
import { explainMiss, inlinePost, mediaIdOf, parseNetscapeCookies, parseWebJson } from "./instagram-browser.ts";

describe("instagram browser strategy", () => {
  it("reads an api/v1 carousel wrapped in graphql keys, picking the widest candidate and videos first", () => {
    const json = {
      data: {
        xdt_api__v1__media__shortcode__web_info: {
          items: [
            {
              code: "Cabc",
              taken_at: 1760000000,
              caption: { text: " Focaccia " },
              user: { username: "chef", full_name: "Chef Anna" },
              carousel_media: [
                { image_versions2: { candidates: [{ url: "https://cdn.test/small.jpg", width: 320 }, { url: "https://cdn.test/big.jpg", width: 1080 }] } },
                { image_versions2: { candidates: [{ url: "https://cdn.test/cover.jpg", width: 1080 }] }, video_versions: [{ url: "https://cdn.test/v.mp4", width: 720 }] },
              ],
            },
          ],
        },
      },
    };
    const post = parseWebJson(json, "Cabc");
    expect(post?.media).toEqual([
      { url: "https://cdn.test/big.jpg", video: false },
      { url: "https://cdn.test/v.mp4", video: true },
    ]);
    expect(post).toMatchObject({ caption: "Focaccia", handle: "chef", name: "Chef Anna" });
  });

  it("finds a post nested deep inside Relay wrappers, as the server-rendered page has it", () => {
    const item = { code: "Cabc", image_versions2: { candidates: [{ url: "https://cdn.test/a.jpg", width: 640 }] }, user: { username: "chef" } };
    let wrapped: unknown = { data: { xdt_api__v1__media__shortcode__web_info: { items: [item] } } };
    for (let i = 0; i < 6; i++) wrapped = { require: [["RelayPrefetchedStreamCache", "next", [], [{ __bbox: { complete: true, result: wrapped } }]]] };
    expect(parseWebJson(wrapped, "Cabc")?.media).toEqual([{ url: "https://cdn.test/a.jpg", video: false }]);
    const html = `<script type="application/json" data-sjs>${JSON.stringify(wrapped)}</script>`;
    expect(inlinePost(html, "Cabc")?.handle).toBe("chef");
  });

  it("accepts explicit nulls on a single photo, as Instagram sends them", () => {
    const item = {
      code: "Cabc", taken_at: null, carousel_media: null, video_versions: null, caption: null, owner: null,
      user: { username: "chef", full_name: null },
      image_versions2: { candidates: [{ url: "https://cdn.test/a.jpg", width: null }] },
    };
    expect(parseWebJson({ items: [item] }, "Cabc")).toMatchObject({ media: [{ url: "https://cdn.test/a.jpg", video: false }], handle: "chef" });
  });

  it("says why a post with the right code did not parse", () => {
    expect(explainMiss({ items: [{ code: "Cabc", taken_at: "yesterday" }] }, "Cabc")).toContain("taken_at");
    expect(explainMiss({ code: "Cabc", pk: 1 }, "Cabc")).toContain("no media fields");
    expect(explainMiss({ code: "Other" }, "Cabc")).toBeNull();
  });

  it("turns a shortcode into its numeric media id", () => {
    // pair seen in a real gallery-dl log line: /api/v1/media/4043195683116945165/info/
    expect(mediaIdOf("DgcUQ1RlA8N")).toBe("4043195683116945165");
    expect(() => mediaIdOf("bad code!")).toThrow();
  });

  it("reads the media info reply: items[0] with versions, caption and user", () => {
    const reply = {
      status: "ok",
      items: [{ code: "Cabc", taken_at: 1760000000, caption: { text: "hi" }, user: { username: "chef" }, video_versions: [{ url: "https://cdn.test/v.mp4", width: 720 }], image_versions2: { candidates: [{ url: "https://cdn.test/c.jpg" }] }, carousel_media: null }],
    };
    expect(parseWebJson(reply, "Cabc")).toMatchObject({ media: [{ url: "https://cdn.test/v.mp4", video: true }], caption: "hi", handle: "chef" });
  });

  it("ignores other posts and unrelated JSON", () => {
    expect(parseWebJson({ code: "Zzz", image_versions2: { candidates: [{ url: "https://cdn.test/a.jpg" }] } }, "Cabc")).toBeNull();
    expect(parseWebJson({ hello: "world" }, "Cabc")).toBeNull();
  });

  it("converts Instagram cookies from a Netscape file and drops other sites", () => {
    const text = [
      "# Netscape HTTP Cookie File",
      "#HttpOnly_.instagram.com\tTRUE\t/\tTRUE\t1893456000\tsessionid\tabc%3A123",
      ".instagram.com\tTRUE\t/\tTRUE\t0\tcsrftoken\ttok",
      ".example.com\tTRUE\t/\tFALSE\t0\tother\tx",
    ].join("\n");
    const cookies = parseNetscapeCookies(text);
    expect(cookies.map((c) => c.name)).toEqual(["sessionid", "csrftoken"]);
    expect(cookies[0]).toMatchObject({ httpOnly: true, secure: true, expires: 1893456000, value: "abc%3A123" });
    expect(cookies[1]).not.toHaveProperty("expires");
  });
});
