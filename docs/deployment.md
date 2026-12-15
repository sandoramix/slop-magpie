# Deployment

Target: Raspberry Pi 5 (16 GB, ARM64), Coolify, external SSD, existing PostgreSQL reachable by connection URL.

## 1. Database

On the existing Postgres instance:

```sql
CREATE ROLE magpie LOGIN PASSWORD '<strong password>';
CREATE DATABASE magpie OWNER magpie;
\c magpie
CREATE EXTENSION IF NOT EXISTS pg_trgm;      -- needs a superuser or trusted extension
-- optional, v2 semantic search (only if the instance ships pgvector):
-- CREATE EXTENSION IF NOT EXISTS vector;
```

Check availability:

```sql
SELECT name, default_version, installed_version
FROM pg_available_extensions WHERE name IN ('pg_trgm', 'vector');
```

`DATABASE_URL=postgres://magpie:<pw>@<host>:<port>/magpie` (add `?sslmode=require` if it leaves the host).

pg-boss creates and manages its own schema `pgboss` inside the same database.

## 2. Storage directories

Nothing to prepare by default. Media and cookies live in host directories that default to the home of the user running compose (under Coolify: the user Coolify connects with over SSH):

| Var | Default | Mounted into |
|---|---|---|
| `MEDIA_DIR` | `/opt/magpie/media` | api, worker (`/data/media`) |
| `COOKIES_HOST_DIR` | `/opt/magpie/secrets/cookies` | worker, read-only (`/run/secrets/cookies`) |
| `SESSIONS_HOST_DIR` | `/opt/magpie/secrets/sessions` | worker, writable (`/run/secrets/sessions`) |

Point `MEDIA_DIR` at a big disk (e.g. an SSD mount) for real use. A one-shot `init` service creates missing directories and gives them to uid 1000 (the container user), so no manual `mkdir`/`chown` is needed. Under Coolify it shows as *exited* after it runs; that is expected.

Put per-source cookie files in the cookies dir named `<source-id>.txt`, e.g. `instagram.txt`. `init` makes them `600` and owned by uid 1000 on the next deploy.

To skip the manual upload for Instagram, set `INSTAGRAM_USERNAME` and `INSTAGRAM_PASSWORD` (a secondary account **without 2FA**). The worker (through `instaloader`) logs in itself, keeps the session in the sessions dir and logs in again only when it dies; see [sources.md](sources.md#automatic-login). Redeploying keeps the session; deleting `instagram.session` from the sessions dir forces a fresh login. If Instagram answers the server's login with a checkpoint, leave `INSTAGRAM_PASSWORD` unset and create the session on a PC instead: log in to the account in Firefox, run `instaloader --load-cookies firefox --sessionfile instagram.session`, and copy the file into the sessions dir. The worker then only reuses it and never signs in.

## 3. Coolify

Create a **Docker Compose** resource from this Git repo using `docker-compose.yml`.

Services:
- `api` — exposed through Coolify proxy on your domain, HTTPS. Runs migrations on start, then serves.
- `worker` — no ports.

- `init` — one-shot, fixes ownership of the host directories, then exits.

Volumes: bind mounts from `MEDIA_DIR` and `COOKIES_HOST_DIR` (see above).

Redeploys can be triggered from GitHub Actions (the **Deploy** workflow, also run at the end of every release); it calls the resource's deploy webhook. Setup in [releases.md](releases.md#3-coolify-deploy-webhook).

Coolify builds the `api` and `worker` images on the Pi from the Dockerfiles; releases do not publish prebuilt images. See [releases.md](releases.md).

## 4. Environment

See `.env.example`. Validated at startup by t3-env — the container exits with a clear error if anything is missing. Required:

| Var | Used by | Example |
|---|---|---|
| `DATABASE_URL` | api, worker | `postgres://magpie:...@host:5432/magpie` |
| `API_TOKEN` | api | `openssl rand -base64 48` (the **admin** credential; accounts get their own tokens from the app) |
| `MEDIA_SIGNING_SECRET` | api, worker | `openssl rand -base64 48` |
| `PUBLIC_BASE_URL` | api, worker | `https://magpie.example.com` |
| `STORAGE_DRIVER` | api, worker | `local` |
| `STORAGE_LOCAL_ROOT` | api, worker | `/data/media` |
| `COOKIES_DIR` | worker | `/run/secrets/cookies` |

Optional: `CHROMIUM_PATH` (worker; set to `/usr/bin/chromium` in the image), `INSTAGRAM_USERNAME`, `INSTAGRAM_PASSWORD`, `SESSIONS_DIR` (worker, default `./secrets/sessions`; compose sets `/run/secrets/sessions`), `LOG_LEVEL`, `LOG_FORMAT` (`pretty` default, `json` for log shippers), `MAX_VIDEO_MB`, `MAX_DOWNLOAD_MB`, `AUTO_ASSIGN_THRESHOLD`, `WORKER_TMP_DIR`, `WORKER_CONCURRENCY`, `CORS_ORIGINS`, `MEDIA_URL_TTL_SECONDS`.

`ADMIN_WEB_UI` (api, default `true`): serves `https://<server>/admin`, a static page where the admin token is typed in to replace the Instagram session or cookies from any browser. Set `false` to remove it; the underlying `/api/v1/sources/instagram/credentials` routes stay admin-only either way. Use it over HTTPS only.

`EMBEDDER` (worker, `hash` | `transformers` | `off`, default `hash`): how items become vectors for topic clusters; see [worker-pipeline.md](worker-pipeline.md#embeddings-and-topics).

`DISABLED_SOURCES` (api and worker, default empty): comma list of sites to switch off (`instagram,tiktok,youtube,pinterest,x,reddit,facebook`). Everything is on by default; a disabled site saves as `generic`. Give both services the same value. `DISABLED_STRATEGIES` (worker, default empty): strategies to skip everywhere (`instaloader,yt-dlp,gallery-dl,opengraph,direct,oembed,reddit-json,fxtwitter`). See [sources.md](sources.md#disabling-a-source-or-a-strategy).

`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`, `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` (api, optional): switch on social login per provider; setting only one half leaves it off. Register `<PUBLIC_BASE_URL>/api/v1/auth/oauth/<provider>/callback` as the redirect URI. See [security.md](security.md#social-login).

`REGISTRATION_MODE` (api, `invite` | `open`, default `invite`): who may create an account with `POST /auth/signup`. `invite` needs a single-use code from `POST /invites` (admin); `open` needs none. Signups are limited to 5 per IP per hour. Switch to `open` only after reading the moderation notes in [social.md](social.md).

`TRUST_PROXY` (api, default `false`; `docker-compose.yml` sets `true`): take the client IP from the last `X-Forwarded-For` hop. Enable only behind a proxy that sets that header (Coolify's does), otherwise clients can spoof their IP and dodge the failed-auth rate limit.

Compose-only: `MEDIA_DIR` (default `/opt/magpie/media`), `COOKIES_HOST_DIR` (default `/opt/magpie/secrets/cookies`) and `SESSIONS_HOST_DIR` (default `/opt/magpie/secrets/sessions`); see step 2.

Containers run as the `node` user (uid 1000) with a read-only root filesystem; only the media volume, the sessions volume (worker) and `/tmp` (tmpfs) are writable.

## 5. Mobile app

CNG workflow: native projects are generated, never committed.

- **Dev:** `pnpm --filter @magpie/mobile android` → runs `expo prebuild` + installs a dev build (`expo-dev-client`) on the connected device/emulator. Then `start` for Metro.
- **Release APK:** built by GitHub Actions on a `v*` tag and attached to the GitHub release ([releases.md](releases.md)).
  - Local test build: `npx expo prebuild --clean && npx expo run:android --variant release` (needs Android SDK + JDK 17).
- Install by sideloading the APK. In app Settings: server URL + API token.
- JS-only changes can ship via `eas update` (optional) without reinstalling.
- Signing keystore: in GitHub repository secrets for CI, backed up outside the repo (never committed).

## Updating fetch tools

When fetches for a site start failing: redeploy the worker (rebuild pulls the latest `yt-dlp` / `gallery-dl`).
