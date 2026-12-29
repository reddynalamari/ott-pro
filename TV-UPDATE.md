# OTT Pro • Family and TV update

This source update targets reddynalamari/ott-pro at commit `79e6bd59717fef15b88e4173625b86b837d71d52`. These notes supersede the older interface descriptions in the original release notes and screenshots.

## Install from an existing checkout

1. Put **import.py** and **OTT-Pro-Update.zip** in the project's **reference** folder. Leave the ZIP intact.
2. In the repository root run `py reference\import.py` on Windows. Use `python3 reference/import.py` on Linux or macOS. Python 3.8 or newer is sufficient. From inside the reference folder, `py import.py` works too.
3. Rebuild with your existing process. The importer changes local source only. It never commits, pushes, publishes, signs or installs apps. For the existing GitHub workflow, confirmed changes pushed to main or master trigger release builds. Keep your usual signing key, version sequence, TMDB configuration and optional cricket credential.

Optional checks and recovery

- `py reference\import.py --check` validates the ZIP and checks target files without writing.
- `py reference\import.py --rollback` restores the most recent backup for this particular ZIP. Keep the ZIP and the script for rollback. It refuses conflicting subsequent edits.
- Backups are under `reference/ott-backups/`. An interrupted update can be rolled back before retrying. Running a completed update again is safe.
- On a file conflict, preserve the local changes. Compare the named files with the updated sources in the archive. There is no force mode.
- The ZIP also contains a complete source tree in `ott-pro/` for inspection. It excludes generated credentials, personal keys and compiled installers. The app uses the existing config generator. A clean checkout needs its own configuration.
- Changing code back does not roll back on-device data. Family approvals, favourites and progress stay local to each installation. Clearing the app's storage removes them.

## Start with Family

Family is the first profile and starts in Lite. Pick it with OK. The first large shortcut opens Live TV. Cricket opens India Cricket. The words in the menus remain in English. Telugu is the first content and audio preference, followed by English and Hindi. Change this order under Settings.

The Family movie and series library starts empty. In another profile, open a title that you have personally checked, choose **Approve for Family**, then confirm the review. Use **Remove from Family** there to revoke it. Only approve a series if you accept the entire show, including future episodes. Review the trailer too. Family hides manual title entry and limits ordinary movie and series search to approved items. The bundled silent test clip remains available in Settings.

This is a local allowlist. It does not inspect frames, classify nudity, authenticate adults or lock other profiles. Third-party players, their advertising, trailers, live TV, sports and external destinations can change independently. No app-level filter can promise that these sources remain suitable. Do not approve a title when unsure.

## Using a basic TV remote

| Screen | Action |
| --- | --- |
| Home | Select a Live TV card with OK for immediate playback. Open enters the full Telugu channel browser. |
| Channel browser | Stay on a playable card for 3 seconds for a muted preview. At 10 seconds it automatically opens. Changing focus cancels the countdown. Press OK to start immediately. |
| Live player | Up and Down change channels. Left and Right move through controls. OK reveals hidden controls or activates the focused item. Back returns to the card without immediately restarting the countdown. |
| Movie or show | For supported players, OK toggles playback, Left and Right seek, and Up or Down opens options. Third-party frames may require their own controls. Back closes a focused player menu before leaving the player. |
| Episodes | Use Up and Down in the narrow season column, OK to load, Right to enter episodes and Left to return. Select an episode with OK. Unreleased episodes are informational. |
| Sports | Choose an event, then Player controls for the external frame. Android Back returns to the sports controls. |
| System | Home, launcher and volume remain with Android. Find the built-in guide in Settings. |

## Performance and feature notes

- Each TV profile can switch between Lite and Max. Family starts in Lite. Other profiles retain their saved graphics preference. Max retains automatic trailer playback when available and motion is enabled. Lite starts trailers on demand. Player checks and trailers may run together.
- Lite requests the Telugu shelf first. Missing favourites and fetch failures can trigger the full set of lists. Opening Live TV or searching channels loads the full directory. Cached lists exclude query-string URLs. Live playback still depends on the stream, device, codecs, region and network.
- Lite uses smaller images, reduces effects and parallel requests, removes distant shelf contents, and reuses recently checked audio menus. The TV player tries built-in WebView HLS when advertised and falls back to hls.js. This is the existing WebView architecture.
- Preference order and the highest reported available quality guide VidRift when it reports tracks. Player availability, resolution and language are provider-controlled. The app adds no advertising SDK. External players and broadcasters may include ads.
- Search supports movie, series, live TV and cast filters, IMDb IDs and title plus year. Cast search is outside Family. The sports view prioritises India cricket and can refresh scores while visible when configured.
- Tests in `tests/` exercise simulated services. The smoke suite decodes a local sample through HLS. To reproduce, install Playwright with Chromium, FFmpeg and Node, then run `node tests/protocols.js`, `python tests/feed.py`, `python tests/online.py` and `python tests/smoke.py`. Set CHROME to a Chromium executable if needed. After building all targets, run `python tests/package.py` in a build tree without private keys or a local .env file.
- Before a family rollout on actual hardware, check cold launch, channel change, the 3/10-second countdown, repeated Back presses, 30 minutes of playback, background and resume, and a network interruption. Compare Lite and Max on the same Wi-Fi connection. Browser tests do not establish Xiaomi RAM use, frame rate or start time.
