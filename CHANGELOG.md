# Changelog

All notable changes to Magpie are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

This file is shown in the app ("What's new") and used as the GitHub release notes, so entries are written for users, not as commit messages. See [docs/releases.md](docs/releases.md).

## [Unreleased]

## [2.4.1] - 2026-12-18
### Fixed

- Sharing a link to an Instagram comment saves the comment text again. It was left empty whenever the post was downloaded through anything but instaloader. For a post already saved without it, download it again.

## [2.4.0] - 2026-12-15
### Added

- Edit the caption of a saved post. Downloading the post again keeps your text.
- Settings shows your storage at the top: used, free and the limit, with a warning when it is nearly full.
- Every text you edit on an item (title, caption, notes, details) shows "Saving…", "Saved" or "Couldn't save · Retry", and saves when you leave the screen.

### Changed

- The item screen is regrouped into About, Organize, Sharing and Details cards. Titles wrap, notes grow as you type and the keyboard no longer hides the field you are in.
- Dates are three boxes with a Today button, durations are hours and minutes, and a number that is not a number says so instead of being ignored.
- After sharing a link, the filing screen shows the downloaded photos and videos and the full caption as soon as the download finishes, not just a preview picture.
- The update card in Settings is its own card instead of sitting inside another one, and the password form is hidden until you ask for it.

### Fixed

- Instagram posts that were deleted or removed are now marked "gone" in your library and are no longer fetched again and again.
- The Instagram browser fallback reads the post through Instagram's own post API, so it works where it found nothing before.

## [2.3.3] - 2026-12-15
### Fixed

- The Instagram browser fallback now finds the post in the page, so saves no longer need instaloader when the session is dead.

### Security

- Updated libraries to clear every known advisory in the dependency audit.

## [2.3.2] - 2026-12-15
### Changed

- When the Instagram browser fallback finds no post, the failure message now says what the page loaded (login wall, API calls seen), so a broken save can be diagnosed.

## [2.3.1] - 2026-12-15
### Changed

- Instagram saves now try the logged-in browser first, so a dead Instagram session no longer holds up downloads.

## [2.3.0] - 2026-12-15
### Added

- Instagram saves have one more fallback: when the usual downloaders fail, the server opens the post in a logged-in browser with your uploaded cookies and reads the pictures and videos the page itself loads.

### Upgrade notes

- Redeploy so the worker image picks up Chromium (about 400 MB more). Upload your Instagram cookies in Settings → Instagram login; without a `sessionid` cookie this fallback stays off. Set `DISABLED_STRATEGIES=instagram-browser` to switch it off.

## [2.2.0] - 2026-10-27
### Added

- Followers and following lists: tap the counts on your profile card in Settings (or on anyone's profile) to see who follows whom. Every row has a one-tap Unfollow, Follow back or Follow button.

## [2.1.0] - 2026-10-27
### Added

- A notifications bell with the unread count in the header of every tab.
- Items can be shown as a list (small picture, title, author, source and date) as well as a grid. Switch with the Grid/List chip on the Library tab, or under Appearance in Settings.

### Changed

- The tabs are Sort, Explore, Library, Folders and Settings. Settings now opens with your profile (name, items, shared, followers, bio, how much of your library is filed), then groups: Activity (notifications, feedback, saved posts, topics, filed for you, public profile, blocked people), Version and updates, Account, Sharing, Appearance, Administration (admins) and a Danger zone.

### Fixed

- Settings opens again: it had become a hidden tab that sent you back to Sort.
## [2.0.1] - 2026-10-27
### Fixed

- Sharing a link to an Instagram comment now saves the comment text. Instagram's long comment ids were being rounded when read, so the comment was never found.
- Instagram carousels keep all their pictures at full size even when the server's Instagram login has expired. The app used to fall back to a single cropped preview image; it now reads the public embed page first.
- App updates: the downloaded file is kept and reused. Backing out of the installer, locking the screen or switching to another app no longer means downloading it again; an interrupted download continues where it stopped, and a finished one shows "Tap to install" (with a "Delete download" option).
- What's new now shows bold text, code, italics and links as formatted text instead of the raw `**` and backtick marks.
### Fixed

- Sharing a link to an Instagram comment now saves the comment text. Instagram's long comment ids were being rounded when read, so the comment was never found.
- Instagram carousels keep all their pictures at full size even when the server's Instagram login has expired. The app used to fall back to a single cropped preview image; it now reads the public embed page first.
- App updates: the downloaded file is kept and reused. Backing out of the installer, locking the screen or switching to another app no longer means downloading it again; an interrupted download continues where it stopped, and a finished one shows "Tap to install" (with a "Delete download" option).
- What's new now shows bold text, code, italics and links as formatted text instead of the raw `**` and backtick marks.

## [2.0.0] - 2026-10-27
### Added

- Share what you save: turn an item public and other people can like it, save it to their own folders and tags, and follow you. A new **Explore** tab shows posts from people you follow, new posts and popular ones, and lets you find people.
- Quick feedback: a few days after you save someone's post the app asks "How did it go?" (worked, meh, didn't work, with optional reasons), or tap "I tried it" yourself. Every shared post shows how it worked out for others.
- A **Me** tab with your progress (how much of your library is filed, streak, shares and saves) and all feedback, either given by you or received on your posts, filterable per post.
- Notifications, shown on the Me tab: new followers, saves and feedback on your posts, and a notice when a post you saved is deleted or made private by its owner (it then disappears from your saved posts).
- After the app files items for you, a banner asks whether to keep or undo it (Review lists them one by one). Undone filing is remembered and not proposed again.
- A Topics view groups your library by what items are about and turns a group into a folder in one tap (Sort tab, "Find topics in my library"). Older items join after "Refresh suggestions".
- Ignored keywords (Settings): words like "recipe" that should never become keywords; adding one clears it from everything already saved.
- Admins can restore hidden posts and suspended accounts from the moderation screen.
- Posts show "More like this" from other people, and Popular ranks posts by saves and how many people said they worked.
- Sign in or sign up with Google, GitHub or Discord, and link them to an existing account in Settings. The buttons are always visible; each one is greyed out until the server you use has it set up. Admins can see reports and create invite codes under Settings.
- Delete your own account from Settings, and see or undo the people you blocked from the Me tab.
- Report and block people. Servers can now allow sign-up from the app (with an invite code from the admin by default).
- Links from TikTok, YouTube, Pinterest, X, Reddit and Facebook are now recognized: duplicates of the same post are caught across URL variants, share and short links are followed, Reddit comments you share are kept, and a blocked site still saves a bookmark with title and preview.

### Changed

- Keywords are smarter: `#SlowCooker`, `#slow_cooker` and "slow cooker" are now the same keyword, phrases that repeat in a caption are kept, and plurals merge with their singular. Use "Refresh suggestions" in the Sort tab once to apply this to items you already saved.

### Upgrade notes

- New server settings, all optional: `REGISTRATION_MODE` (`invite` by default, or `open`), `DISABLED_SOURCES` and `DISABLED_STRATEGIES` (comma lists; every site and download method is on unless listed), `EMBEDDER` (`hash` by default, `transformers`, or `off`), and `GOOGLE_`, `GITHUB_` and `DISCORD_` `CLIENT_ID` / `CLIENT_SECRET` pairs that switch each social login on. Give `DISABLED_SOURCES` the same value on the API and the worker.
- The database gets five additive migrations on startup. Older app builds keep working.
- Items saved before this version get topics and the new keyword spelling after you run "Refresh suggestions" once in the Sort tab.
## [1.8.0] - 2026-10-26
### Changed

- The tag and folder pickers are redesigned: a taller sheet with a fixed header, a scrollable list with checkboxes, and a footer with Done (showing how many you picked) and Create that stays reachable.
- Search and text fields have a clear (X) button.
- Buttons, text fields and chips are larger and rounder, with touch targets of at least 44 dp, so they are easier to hit and read.

### Fixed

- The tag and folder picker now lifts above the keyboard, so the list is visible while you search or add a tag.
- The picker list scrolls, so you can reach and confirm every choice.

## [1.7.0] - 2026-10-24
### Added

- Sharing a link to an Instagram comment now saves the post together with that comment (its text, author, date and likes), shown on the item. Sharing a different comment of a post you already saved adds it to that item.

### Changed

- The quick filing sheet after sharing now shows the preview picture, title and description of what you saved, with the download progress (Link saved, Downloading, Preview ready), and updates by itself as the download finishes.

## [1.6.1] - 2026-10-24
### Added

- Admins can also replace the Instagram session or cookies from a browser on a PC: open `https://<your server>/admin`, type the admin token, and upload. The token is kept only in that tab, never stored, and forgotten after 10 idle minutes.

## [1.6.0] - 2026-10-24
### Added

- **Sort** is now the first tab. "Start sorting" walks through your unsorted saves one at a time: the suggested tags and folders are already selected, tap to drop or add more, then say what the item is for (To try, Keep or Done) and move on.
- "Retry all failed" in the Failed list downloads every failed save again, and "Refresh suggestions" works out new suggestions for your whole library.
- While sorting, after you file an item the app offers to give the same tags and folders to unsorted saves that look similar.
- After sharing a link and choosing "Organize now", a quick sheet shows your most used tags and folders to tap, plus what the item is for, instead of opening the full item page.
- Admins can replace the Instagram session or cookies from the app (Settings → Instagram login) and see whether the server's Instagram session still works, without logging in to the server.

### Changed

- Statuses are renamed so they make sense: Inbox is now **To sort**, Reference is **Keep**, and each status has a one-line explanation. Failed and removed lists explain what they mean.
- Suggestions are recomputed every night for items you have not organized yet.
- Suggestions are smarter: a hashtag or word that matches the name of one of your tags or folders is suggested right away, and posts by an author you have already filed are suggested into the same places.

## [1.5.0] - 2026-10-24
### Fixed

- Instagram saves no longer fail while the server's Instagram session is down: the post is kept with its caption, author and preview image, and the full media is fetched automatically once the session is back.

### Changed

- The server now checks its Instagram session every few hours, renews it when it can, and fetches again what was saved while it was down.
- The download tools (yt-dlp, gallery-dl, instaloader) update themselves daily, so site changes are picked up without a new release.

## [1.4.4] - 2026-10-20
### Changed

- `INSTAGRAM_PASSWORD` is now optional. Without it the server never signs in to Instagram itself and only reuses a session file you imported, which avoids Instagram's login checkpoint.


## [1.4.3] - 2026-10-20
### Fixed

- Instagram posts, carousels and reels are now downloaded with a logged-in session that the server keeps and reuses. It signs in only when the session has died, so you no longer upload a cookie file every day.

### Upgrade notes

- Set `INSTAGRAM_USERNAME` and `INSTAGRAM_PASSWORD` on the worker (a dedicated account without 2FA) and redeploy. The first sign-in may ask you to confirm "it was me" in the Instagram app.

## [1.4.2] - 2026-10-20
### Fixed

- Instagram's automatic sign-in now works through Instagram's own web login. The previous method no longer exists, so it never signed in.

## [1.4.1] - 2026-10-20
### Fixed

- Instagram saves that failed with a login-page error now trigger the automatic sign-in and a retry, instead of failing for good.

## [1.4.0] - 2026-10-20
### Added

- Instagram saves no longer need a cookie file uploaded by hand. The server can sign in to a spare Instagram account itself and renews the session when it expires.

### Upgrade notes

- Optional: set `INSTAGRAM_USERNAME` and `INSTAGRAM_PASSWORD` on the worker (a spare account without 2FA). Without them nothing changes and `instagram.txt` keeps working.

## [1.3.0] - 2026-10-17
### Added

- Tap a photo (or start pinching it) to open it full screen. There you can pinch or double-tap to zoom, drag to look around, and swipe to the next photo or video.

## [1.2.0] - 2026-10-17
### Added

- Each account now has a storage limit (50 GB by default). Settings shows how much you use; the admin can see everyone's usage and change or remove a limit under Accounts → Storage limit. At the limit, saving new links is refused and downloads that would not fit fail with a clear message.

### Changed

- When a new version is available, the app now asks once per launch whether to update, instead of only showing a banner.

## [1.1.0] - 2026-10-17
### Added

- Posts with several photos or videos now open as a swipeable slideshow with a counter and page dots, like Instagram.

## [1.0.7] - 2026-10-17
### Changed

- The cookies folder on the server now defaults to `/opt/magpie/secrets/cookies`.

### Upgrade notes

- Put `instagram.txt` in `/opt/magpie/secrets/cookies/` (or set `COOKIES_HOST_DIR`).

## [1.0.6] - 2026-10-17
### Fixed

- Saved media is now stored in `/opt/magpie/media` on the server by default, for the same reason as the cookies folder.

### Upgrade notes

- Existing media stays in the old folder. Before redeploying, copy it over (for Coolify: `sudo cp -a /data/coolify/applications/<uuid>/magpie/media/. /opt/magpie/media/`), or set `MEDIA_DIR` to the old path.

## [1.0.5] - 2026-10-16
### Fixed

- Instagram cookies are now read from `/opt/magpie/cookies` on the server (Coolify moved the old `~/magpie/cookies` default into its own folder, so the worker never saw your `instagram.txt`).

### Upgrade notes

- Put `instagram.txt` in `/opt/magpie/cookies/` on the server, or set `COOKIES_HOST_DIR` to where it is.

## [1.0.4] - 2026-10-16
### Changed

- Server logs are now one readable line per event (set `LOG_FORMAT=json` for the old format), with the reason each download method failed.
- Server-only releases no longer build a new app; the app only updates when it actually changed.

### Fixed

- Instagram posts that cannot be downloaded fail with a clear error again, instead of showing up as an empty item.

## [1.0.3] - 2026-10-16
### Changed

- A failed save now shows the error from every download method that was tried, not just the first.
- Instagram posts that cannot be downloaded now still save their preview image and caption instead of failing.

## [1.0.2] - 2026-10-16
### Changed

- Deleting an account now takes a warning and then typing the username (one confirmation fewer).
- The invite message and the page it opens are reworded: clearer steps, and what to do if you do not have the app yet.
- A new release only becomes the one the app offers once its APK is attached, so the app never offers an update that cannot be installed yet.


## [1.0.1] - 2026-10-16
### Changed

- Releases build faster behind the scenes: the Android build caches now carry over from one release to the next.

## [1.0.0] - 2026-10-16
### Added

- Two entries in Android's share sheet: **Magpie** (open the item and organize it now) and **Magpie: save for later** (saves the link to your Inbox and takes you straight back to the app you came from). Settings > Sharing chooses what plain "Magpie" does: organize now, or ask each time.
- Invite links are now ordinary `https://` links, so WhatsApp and other chats make them tappable. The page they open has an "Open in Magpie" button and a link to get the app.
- Admins can share an invite again for an account that has not signed in yet ("Invite" on the Users screen). It issues a fresh token, so the earlier invite stops working.
- Admins can delete an account from Users: two confirmations and typing the username. The person is told their account was deleted the next time they open the app, and it is removed from their phone.
- App updates show a progress bar with the size, can be cancelled, and the same progress shows on the Library and Settings screens.
- Magpie is now open source under the MIT license.

### Changed

- Every dialog can be closed with the back button or by tapping outside it, and menus with more than three actions open in a sheet with a close button. This also brings back the admin menu entries (such as delete) that Android was hiding.
- An update is only offered once the release's APK is attached, instead of sending you to the GitHub page.

### Upgrade notes

- The server migrates the database on start (one new `deleted_tokens` table). Older app builds keep working. Update the server first: invite links and the "account deleted" notice need the new server, and the new app's Users screen shows "Invite" only once the server reports which accounts are still pending.

## [0.3.0] - 2026-10-16
### Added

- An "Add link" button (+) at the top of every tab. Paste or type one link or many (one per line, or a whole block of text), optionally pick folders and tags and add notes, and see for each link whether it was saved, was already in your library, or why it failed. It starts from the link on your clipboard.
- When an admin creates an account (or resets one), the app builds an invite with the server address, the username and the access token: share it, copy it, or edit the server address first. Opening the invite link on the new phone adds the account after one confirmation, and "Paste invite" does the same from the welcome screen.

### Changed

- The "+ Paste link" chip on the Library screen is replaced by the Add link button.

## [0.2.0] - 2026-10-16
### Added

- Accounts: the admin can create accounts from the app (Settings, Manage users), each with its own private library of items, folders, tags, fields and smart folders. The admin can also open any account's library to help out; those changes are logged.
- Sign in with your generated access token the first time, then choose a password; after that the token stops working and you sign in with your username and password on any device. If you forget it, the admin resets your account and gives you a new token.
- Accounts get a role, user or admin, when they are created; admins can manage accounts and open other libraries, and can promote or demote others later. The built-in admin keeps using the server's admin token, alone or together with a password.
- You can change the name that is shown for you (your username stays the same).
- Several servers or accounts can be saved on the phone, with a switcher in the Library header and a first-launch screen to connect.
- Existing items stay with the admin account, so nothing is lost when upgrading.

### Upgrade notes

- The server migrates the database on start (new `users` and `sessions` tables, `user_id` on existing tables). Older app versions keep working: their token is the admin token.

### Changed

- Updates download inside the app (with progress) and open Android's installer, instead of sending you to the GitHub page. The first time, Android asks you to allow Magpie to install apps.
- A tag created from an item's tag picker is added to that item immediately.

### Fixed

- Screens and pickers no longer extend under the Android system navigation buttons.

## [0.1.3] - 2026-10-16
### Changed

- The Android APK works on all devices again (64-bit and 32-bit ARM, x86); the arm64-only build from 0.1.1 is reverted.

## [0.1.2] - 2026-10-16
### Fixed

- The server now redeploys automatically after each release (the deploy trigger was rejected by Coolify).

## [0.1.1] - 2026-10-16
### Changed

- The Android APK now targets 64-bit ARM phones only, which makes the download smaller. Releases appear on GitHub right away and the APK is attached a few minutes later.

## [0.1.0] - 2026-10-16
### Added

- Save any public link; saving the same post again (even through a different link) finds the existing item instead of making a copy.
- Organize items with nested folders (an item can be in several), tags, keywords, notes, favorites, ratings, a status (inbox, to try, done, reference) and your own custom fields.
- Search with free text, typo tolerance and filters such as `tag:`, `folder:`, `is:fav`, `from:@author`, `source:`, `kind:`, `saved:>2026-01-01` and `field:minutes<20`.
- Smart folders that save a search.
- Saved links are archived in the background: video, images and carousels (Instagram first, any other site through a generic fetcher), with a thumbnail, caption, author and keywords. Pages without media are kept as bookmarks with a preview image.
- Folder and tag suggestions learned from how you file items; confident ones are applied automatically, the rest wait for you to accept or dismiss.
- Items whose original post was removed are detected by a weekly check.
- Android app: share any link to Magpie from another app to save it, or paste one from the clipboard.
- Browse your library as a grid of thumbnails with search, favorites and type filters; pull to refresh, long-press to select several items and favorite, file, tag, refetch or delete them together.
- Open an item to watch the video or flip through the images, edit its title, notes, rating, status and custom fields, and file it into folders and tags.
- Inbox tab for new items, suggestions waiting for you, failed downloads and removed posts, with one-tap accept or retry.
- Folders, smart folders and tags tab with counts; create and delete them from the app.
- The app checks GitHub for a newer release and offers the APK download in Settings and on the library screen.
- Light, dark or system theme, 1 to 3 grid columns, and a What's new screen that opens after each update.
