import { access, readFile } from "node:fs/promises";
import puppeteer, { type CookieData, type HTTPResponse, type Page } from "puppeteer-core";
import { z } from "zod";
import { PostGoneError } from "./errors.ts";
import { downloadMedia, HttpStatusError } from "./download.ts";
import { type EmbeddedPost, mediaFrom, mediaUrls } from "./instagram-embed.ts";
import { findApiComment, parseApiJson } from "./instagram-comments.ts";
import { type FetchedComment, type FetchedFile, type FetchResult, kindOf, type Strategy, type StrategyContext, USER_AGENT } from "./types.ts";

// Technique from mifi/SimpleInstaBot (instauto): drive a real, logged-in browser and read the JSON Instagram's own
// web app loads (graphql / api/v1) instead of scraping markup. Nothing is clicked; the page is only opened.
const SHORTCODE = /instagram\.com\/(?:[^/]+\/)?(?:p|reels?|tv)\/([A-Za-z0-9_-]+)/;
const API_JSON = /\/graphql\/query|\/api\/graphql|\/api\/v1\/(?:media|clips)\//;
// the page may only talk to Instagram and its CDNs; media bytes are fetched later through the SSRF guard
const ALLOWED_HOST = /(?:^|\.)(?:instagram\.com|cdninstagram\.com|fbcdn\.net|facebook\.com)$/;
const BLOCKED_RESOURCES = new Set(["image", "media", "font", "stylesheet"]);
const MAX_JSON_BYTES = 4 * 1024 * 1024;
const MAX_DEPTH = 60;
const PAGE_TIMEOUT_MS = 45_000;

// Instagram sends explicit nulls ("carousel_media": null on a single photo), so every optional field is nullish
const Candidate = z.looseObject({ url: z.string(), width: z.number().nullish() });
const Versions = z.looseObject({ candidates: z.array(Candidate).nullish() });
const Who = z.looseObject({ username: z.string().nullish(), full_name: z.string().nullish() });
const ApiMedia = z.looseObject({
  code: z.string(),
  taken_at: z.number().nullish(),
  image_versions2: Versions.nullish(),
  video_versions: z.array(Candidate).nullish(),
  carousel_media: z.array(z.looseObject({ image_versions2: Versions.nullish(), video_versions: z.array(Candidate).nullish() })).nullish(),
  caption: z.looseObject({ text: z.string().nullish() }).nullish(),
  user: Who.nullish(),
  owner: Who.nullish(),
});
type ApiMedia = z.infer<typeof ApiMedia>;

export interface BrowserPost {
  media: { url: string; video: boolean }[];
  caption?: string;
  handle?: string;
  name?: string;
  postedAt?: Date;
}

function widest(list: readonly z.infer<typeof Candidate>[] | null | undefined): string | undefined {
  let best: z.infer<typeof Candidate> | undefined;
  for (const c of list ?? []) if (!best || (c.width ?? 0) > (best.width ?? 0)) best = c;
  return best?.url;
}

/** The `api/v1` item with this shortcode, wherever it sits in the JSON (graphql wraps it in `xdt_*` keys). */
function findApiMedia(value: unknown, shortcode: string, depth = 0): ApiMedia | null {
  if (!value || typeof value !== "object" || depth > MAX_DEPTH) return null;
  // the page nests the post inside Relay wrappers (require > bbox > result > data ...) well past a dozen levels
  if ((value as Record<string, unknown>).code === shortcode) {
    const parsed = ApiMedia.safeParse(value);
    if (parsed.success && (parsed.data.image_versions2 || parsed.data.video_versions || parsed.data.carousel_media)) return parsed.data;
  }
  for (const child of Object.values(value)) {
    const found = findApiMedia(child, shortcode, depth + 1);
    if (found) return found;
  }
  return null;
}

/** Why the first object carrying this shortcode did not parse as a post, for the error message. */
export function explainMiss(json: unknown, shortcode: string, depth = 0): string | null {
  if (!json || typeof json !== "object" || depth > MAX_DEPTH) return null;
  if ((json as Record<string, unknown>).code === shortcode) {
    const parsed = ApiMedia.safeParse(json);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return `${issue?.path.join(".") ?? "?"}: ${issue?.message ?? "invalid"}`;
    }
    if (!(parsed.data.image_versions2 || parsed.data.video_versions || parsed.data.carousel_media)) return `no media fields; keys: ${Object.keys(json).slice(0, 14).join(",")}`;
  }
  for (const child of Object.values(json)) {
    const found = explainMiss(child, shortcode, depth + 1);
    if (found) return found;
  }
  return null;
}

const ID_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** The numeric media id behind a shortcode: the shortcode is that number written in base 64. */
export function mediaIdOf(shortcode: string): string {
  let id = 0n;
  for (const ch of shortcode) {
    const digit = ID_ALPHABET.indexOf(ch);
    if (digit < 0) throw new Error("not an Instagram shortcode");
    id = id * 64n + BigInt(digit);
  }
  return id.toString();
}

const ApiReply = z.object({ status: z.number(), body: z.string() });

/** A web API GET made by the page itself; `note` says what came back when it is not JSON. */
async function apiGet(page: Page, path: string, csrf: string): Promise<{ json: unknown; note: string }> {
  const headers = { "x-ig-app-id": "936619743392459", "x-csrftoken": csrf, "x-requested-with": "XMLHttpRequest", accept: "*/*" };
  // a string, because this file has no DOM types; it runs in the page
  const script = `(async () => {
    const r = await fetch(${JSON.stringify(path)}, { credentials: "include", headers: ${JSON.stringify(headers)} });
    return { status: r.status, body: await r.text() };
  })()`;
  const reply = ApiReply.safeParse(await page.evaluate(script));
  if (!reply.success) return { json: null, note: "no reply" };
  try {
    return { json: parseApiJson(reply.data.body), note: `HTTP ${reply.data.status}` };
  } catch {
    return { json: null, note: `HTTP ${reply.data.status}, not JSON: ${reply.data.body.slice(0, 80).replace(/\s+/g, " ")}` };
  }
}

/** The linked comment, asked from inside the logged-in page. Never throws: a comment must not cost the post. */
async function pageComment(ctx: StrategyContext, page: Page, shortcode: string, csrf: string): Promise<FetchedComment | undefined> {
  const commentId = ctx.commentId;
  if (!commentId) return undefined;
  const notes: string[] = [];
  try {
    const get = async (path: string) => {
      const reply = await apiGet(page, path, csrf);
      notes.push(reply.note);
      return reply.json;
    };
    const found = await findApiComment(get, mediaIdOf(shortcode), commentId);
    if (!found) ctx.log.warn({ commentId, replies: notes }, "instagram-browser did not find the shared comment");
    return found;
  } catch (error) {
    ctx.log.warn({ err: error, commentId }, "instagram-browser could not read the shared comment");
    return undefined;
  }
}

/** A post out of one JSON response, in either of the shapes Instagram's web app uses; null when it holds no post. */
export function parseWebJson(json: unknown, shortcode: string): BrowserPost | null {
  const api = findApiMedia(json, shortcode);
  if (api) {
    const nodes = api.carousel_media?.length ? api.carousel_media : [api];
    const media = nodes.flatMap((n): { url: string; video: boolean }[] => {
      const video = widest(n.video_versions);
      if (video) return [{ url: video, video: true }];
      const image = widest(n.image_versions2?.candidates);
      return image ? [{ url: image, video: false }] : [];
    });
    const who = api.user ?? api.owner;
    return {
      media,
      ...(api.caption?.text?.trim() ? { caption: api.caption.text.trim() } : {}),
      ...(who?.username ? { handle: who.username } : {}),
      ...(who?.full_name ? { name: who.full_name } : {}),
      ...(api.taken_at ? { postedAt: new Date(api.taken_at * 1000) } : {}),
    };
  }
  const legacy: EmbeddedPost | null = mediaFrom({ shortcode_media: findKey(json, "shortcode_media") ?? findKey(json, "xdt_shortcode_media") });
  if (!legacy) return null;
  const caption = legacy.edge_media_to_caption?.edges[0]?.node.text?.trim();
  return {
    media: mediaUrls(legacy),
    ...(caption ? { caption } : {}),
    ...(legacy.owner?.username ? { handle: legacy.owner.username } : {}),
    ...(legacy.owner?.full_name ? { name: legacy.owner.full_name } : {}),
    ...(legacy.taken_at_timestamp ? { postedAt: new Date(legacy.taken_at_timestamp * 1000) } : {}),
  };
}

function findKey(value: unknown, key: string, depth = 0): unknown {
  if (!value || typeof value !== "object" || depth > MAX_DEPTH) return undefined;
  const record = value as Record<string, unknown>;
  if (key in record) return record[key];
  for (const child of Object.values(record)) {
    const found = findKey(child, key, depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** Netscape `cookies.txt` (what the app's cookie upload stores) as browser cookies, Instagram's only. */
export function parseNetscapeCookies(text: string): CookieData[] {
  return text.split(/\r?\n/).flatMap((raw): CookieData[] => {
    const httpOnly = raw.startsWith("#HttpOnly_");
    const line = httpOnly ? raw.slice("#HttpOnly_".length) : raw;
    if (!line.trim() || line.startsWith("#")) return [];
    const [domain, , cookiePath, secure, expires, name, ...rest] = line.split("\t");
    if (!domain || !name || !domain.replace(/^\./, "").endsWith("instagram.com")) return [];
    const exp = Number(expires);
    return [{
      name,
      value: rest.join("\t"),
      domain,
      path: cookiePath || "/",
      secure: secure === "TRUE",
      httpOnly,
      ...(Number.isFinite(exp) && exp > 0 ? { expires: exp } : {}),
    }];
  });
}

/** What was wrong with the page JSON that held the shortcode, when no post came out of it. */
function inlineMiss(html: string, shortcode: string): string {
  for (const match of html.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const text = match[1];
    if (!text?.includes(shortcode)) continue;
    try {
      const why = explainMiss(JSON.parse(text) as unknown, shortcode);
      if (why) return why;
    } catch {
      // not JSON
    }
  }
  return "no object with the shortcode as its code";
}

/** The post out of the `<script type="application/json">` blocks of a server-rendered page. */
export function inlinePost(html: string, shortcode: string): BrowserPost | null {
  for (const match of html.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const text = match[1];
    if (!text?.includes(shortcode)) continue;
    try {
      const post = parseWebJson(JSON.parse(text) as unknown, shortcode);
      if (post?.media.length) return post;
    } catch {
      // not JSON we can use
    }
  }
  return null;
}

const exists = (file: string) => access(file).then(() => true, () => false);

/** A logged-in Chromium page, limited to Instagram's hosts, for the duration of `use`. */
async function withPage<T>(ctx: StrategyContext, use: (page: Page, csrf: string) => Promise<T>): Promise<T> {
  const executablePath = ctx.browserPath;
  if (!executablePath || !(await exists(executablePath))) throw new Error("instagram-browser: no Chromium installed (CHROMIUM_PATH)");
  if (!ctx.cookiesFile) throw new Error("instagram-browser: no Instagram cookies (upload them in Settings → Instagram login)");
  const cookies = parseNetscapeCookies(await readFile(ctx.cookiesFile, "utf8"));
  if (!cookies.some((c) => c.name === "sessionid")) throw new Error("instagram-browser: the cookies hold no logged-in session");

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    // the container has no user namespaces for the sandbox; the page only reaches Instagram hosts (see below)
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--disable-features=VizDisplayCompositor"],
  });
  const onAbort = () => void browser.close();
  ctx.signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const page = await browser.newPage();
    await page.setUserAgent({ userAgent: USER_AGENT });
    await browser.setCookie(...cookies);
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      const host = new URL(request.url()).hostname;
      if (!ALLOWED_HOST.test(host) || BLOCKED_RESOURCES.has(request.resourceType())) void request.abort();
      else void request.continue();
    });
    return await use(page, cookies.find((c) => c.name === "csrftoken")?.value ?? "");
  } finally {
    ctx.signal?.removeEventListener("abort", onAbort);
    await browser.close().catch(() => undefined);
  }
}

async function gotoPost(page: Page, shortcode: string): Promise<void> {
  await page.goto(`https://www.instagram.com/p/${shortcode}/?hl=en`, { waitUntil: "networkidle2", timeout: PAGE_TIMEOUT_MS });
  if (page.url().includes("/accounts/login")) throw new Error("instagram-browser: login required (session cookies are dead)");
}

async function openPost(ctx: StrategyContext, page: Page, shortcode: string, csrf: string): Promise<BrowserPost> {
    let found: BrowserPost | null = null;
    // what the page did load, so a miss says why (login wall, other endpoint, other JSON shape)
    const seen: string[] = [];
    const pending = new Set<Promise<void>>();
    const onResponse = (response: HTTPResponse) => {
      if (found?.media.length) return;
      if (!API_JSON.test(response.url())) {
        if (/instagram\.com\/(?:api|graphql)\//.test(response.url()) && seen.length < 8) seen.push(`${response.status()} ${new URL(response.url()).pathname}`);
        return;
      }
      const task = response
        .text()
        .then((text) => {
          if (text.length > MAX_JSON_BYTES) return;
          const post = parseWebJson(JSON.parse(text) as unknown, shortcode);
          if (post?.media.length) found = post;
          else if (seen.length < 8) seen.push(`${response.status()} ${new URL(response.url()).pathname} (no post in ${Object.keys(JSON.parse(text) as object).slice(0, 4).join(",")})`);
        })
        .catch(() => undefined)
        .finally(() => void pending.delete(task));
      pending.add(task);
    };
    page.on("response", onResponse);

    await gotoPost(page, shortcode);
    await Promise.allSettled([...pending]);

    // the page also embeds the post as inline JSON when it was server-rendered
    const html = await page.content();
    found ??= inlinePost(html, shortcode);
    // logged in (checked above) and still "Page not found": the post was deleted or removed, not rate limited
    if (!found && /^page not found/i.test(await page.title())) throw new PostGoneError("This post is no longer available on Instagram (deleted or removed)");
    // The page itself does not carry the post in a shape we can rely on, so ask the web API the page uses, from inside
    // the logged-in page (same origin, session cookies). Same endpoint and app id that instauto and gallery-dl use.
    let apiNote = "";
    if (!found) {
      const reply = await apiGet(page, `/api/v1/media/${mediaIdOf(shortcode)}/info/`, csrf);
      found = reply.json ? parseWebJson(reply.json, shortcode) : null;
      if (!found?.media.length) {
        found = null;
        apiNote = `, media info: ${reply.note}`;
      }
    }
    if (!found) {
      const scripts = html.match(/<script type="application\/json"/g)?.length ?? 0;
      const path = new URL(page.url()).pathname;
      throw new Error(`instagram-browser: no post data. page ${path}, title "${(await page.title()).slice(0, 60)}", ${scripts} inline JSON blocks, shortcode in html: ${html.includes(shortcode)}, mismatch: ${inlineMiss(html, shortcode)}, api calls: ${seen.join("; ") || "none"}${apiNote}`);
    }
    return found;
}

/**
 * Logged-in browser read of one Instagram post, after the CLI tools failed. Heavy (a Chromium process), so it sits
 * late in the chain; it needs the uploaded cookies and a Chromium (`CHROMIUM_PATH`).
 */
export const instagramBrowser: Strategy = {
  id: "instagram-browser",

  async fetch(ctx): Promise<FetchResult> {
    const shortcode = SHORTCODE.exec(ctx.url)?.[1];
    if (!shortcode) throw new Error("not an Instagram post URL");
    const { post, comment } = await withPage(ctx, async (page, csrf) => {
      const post = await openPost(ctx, page, shortcode, csrf);
      return { post, comment: await pageComment(ctx, page, shortcode, csrf) };
    });

    const files: FetchedFile[] = [];
    for (const [i, m] of post.media.entries()) {
      try {
        files.push(await downloadMedia(ctx, m.url, `ig-browser-${String(i).padStart(2, "0")}`));
      } catch (error) {
        ctx.log.debug({ err: error, status: error instanceof HttpStatusError ? error.status : undefined }, "instagram browser media download failed");
      }
      if (files.length >= ctx.options.maxItems) break;
    }
    return {
      kind: kindOf(files),
      sourceItemId: shortcode,
      ...(post.handle || post.name ? { author: { ...(post.handle ? { handle: post.handle } : {}), ...(post.name ? { name: post.name } : {}) } } : {}),
      ...(post.caption ? { caption: post.caption } : {}),
      ...(post.postedAt ? { postedAt: post.postedAt } : {}),
      ...(comment ? { comment } : {}),
      files,
      rawMeta: { shortcode, via: "browser", files: files.length },
    };
  },

  async readComment(ctx) {
    const shortcode = SHORTCODE.exec(ctx.url)?.[1];
    if (!shortcode) return undefined;
    return withPage(ctx, async (page, csrf) => {
      await gotoPost(page, shortcode);
      return pageComment(ctx, page, shortcode, csrf);
    });
  },

  // a browser launch is too heavy for a bulk existence check
  probe() {
    return Promise.resolve("unknown");
  },
};
