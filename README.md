# OTT Pro 1.3

The complete source and three personal builds are included. Start with [START-HERE.txt](START-HERE.txt). The supplied TMDB v3 key is embedded in `web/config.js` and both APKs. Anyone who receives a copy can extract it. Keep these files private.

## Run the included builds

Extract the entire archive to a folder you control. No developer tools or credential entry are needed to run the included builds.

| Platform | Open or install | Requirements |
| --- | --- | --- |
| Windows | `OTT-Pro.exe` | Updated Windows 10 or 11 x64 and [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Keep `web/` and `WebView2Loader.dll` next to the executable. |
| Android phone or tablet | `OTT-Pro-Android.apk` | Android 9+ and an updated Android System WebView |
| Android TV or Google TV | `OTT-Pro-TV.apk` | Android TV 9+ with Leanback and an updated Android System WebView |

The supplied Android apps keep the corresponding Vela 1.2 package names and signing certificate. Use the matching APK to update without uninstalling. Windows uses the existing profile folder. Save any customised `web/sources.js` before changing folders.

The Android builds use separate package names. Install the one for your device. Some managed devices block installation from outside the store. Use your standard package installer and respect device policy. Use the native launchers. Local file URLs do not reproduce the HTTPS origin used for live TV.

Windows has no publisher signature. The Android builds use a self-signed certificate for personal installation. The private signing key is excluded. A rebuild signed with your own key cannot update the included Android build in place. Uninstalling erases that installation’s local profiles. For ongoing development, begin with your own signed build and keep that key private.

## Discover and play

1. Choose a local profile or create one. Select your languages in order, then your viewing preferences. VidRift is the initial player. A previously selected provider stays selected. Change it in Settings → Default player.
2. Home refreshes when you open a profile. The refresh button checks again. Results can stay the same when the data has not changed. Home, Movies, TV and Discover request Indian subscription, free and ad-supported streaming listings from TMDB. Trending is limited to matching catalogue entries. My List and Continue watching retain your own records.
3. A saved snapshot of prior discovery results helps during outages. There are no preloaded commercial films, TV shows or title-specific search overrides. The only included video is the original silent test short *Afterglow*, accessible from Settings. Screenshots in `previews` are documentation only.
4. Ranking considers release or first-air date, language order, genre, title type, vote volume and ratings. The app looks up IMDb ratings for a limited group of titles and keeps them for a day. TMDB scores carry their own label. Dates describe original release or first air, which may precede streaming availability.
5. Search accepts a movie or show title or IMDb ID. It compares the displayed and original titles, folds Latin accents and repeated vowels and keeps people’s filmographies out. If several titles start with the query, additional substring matches appear behind a separate button. **In cinemas** uses a recent Indian theatrical release within 60 days without a listed streaming, rent, buy or digital release. It does not check local showtimes. Uncertain records stay unconfirmed.
6. Open a card for cast photos, release details, provider links and the episode browser. TV episodes display stills, duration, synopsis, progress or air date when provided. A future episode cannot be launched from its row. Select a different season with the dropdown or Left and Right on the focused selector.
7. The [player guide](PLAYER-GUIDE.md) explains server checks, audio priority, overrides and the five integrations. The app supplies no streaming rights or subscriptions. Only use sources you have permission to access.

## IPTV

Open **IPTV** in the main navigation. The app loads the [master M3U](https://iptv-org.github.io/iptv/index.m3u) and the corresponding [Telugu](https://iptv-org.github.io/iptv/languages/tel.m3u), [India](https://iptv-org.github.io/iptv/countries/in.m3u) and [English](https://iptv-org.github.io/iptv/languages/eng.m3u) playlists. It groups Telugu first, then other Indian stations, then English including English stations from India. Language and country tags depend on playlist maintainers. Adult-labelled groups are filtered. Stations are combined by channel ID or name and their alternative HTTPS feeds are retained.

Search all matching stations or choose a group. Use the star during playback to save a station to that profile. On TV, Up and Down switch stations. Back returns to the channel list. Lists load in batches for lower memory use. Refresh to request the latest listings.

Adaptive HLS uses hls.js with a native fallback where available. The player tries alternative URLs for the same channel after failures. A listing alone does not verify playback. HTTP-only channels are labelled and blocked. Region limits, broadcaster downtime, CORS, codecs, WebView support and network speed can prevent playback.

### Configure your own media

For a one-time video, choose a title and use **Play my copy**. A direct HTTPS H.264 MP4 with AAC audio and byte-range support works best. Use the normal HTTPS port and a public DNS hostname. The player rejects plain HTTP, local file paths, IP literals, credentials in the URL and common local host suffixes. Use only hosts you trust. A website, embed page or subscription service link will not work as a video. Codec and seeking support depend on the device. This version does not implement DRM or a universal HLS/DASH player.

For sources you are allowed to redistribute, edit the object in `web/sources.js`. Use the TMDB numeric ID with an m prefix for films and t for TV. Replace the example URLs below. Never ship tokens, personal links or passwords in that file. Anyone who receives the package can read its contents.

```js
const SOURCES = Object.freeze({
  m579974: [{label: "Movie", url: "https://example.org/licensed-film.mp4"}],
  t200946: [
    {label: "S1 E1", url: "https://example.org/licensed-episode-1.mp4"},
    {label: "S1 E2", url: "https://example.org/licensed-episode-2.mp4"}
  ]
});
```

Windows loads the edited file when relaunched. Rebuild Android to include changes. The latest watched episode and position are remembered per title. If you edit an episode list, keep its order stable or clear watch history.

### Direct player controls

- **TV** uses arrows, OK, Back, Play/Pause, Fast Forward and Rewind. In the player, select the −10 or +10 buttons or focus the seek bar. Left and right also seek while the controls are hidden. Use Settings → Simpler graphics on slower TVs.
- **Desktop** supports mouse, Tab, arrows, Enter, Escape and / for search. During playback, Space toggles pause, the arrow keys seek and F switches full screen.
- **Phone** supports taps, swiping shelves and landscape rotation. Tap the video to pause or resume. The player also offers speed, fit/fill and mute controls.

## Privacy and boundaries

- Profiles are local convenience profiles, not locked accounts. Someone with access to this installation can select another profile. There is no cloud sync, PIN or encrypted profile vault.
- Names, preferences, lists, recent searches and progress use local WebView storage. Turn **Remember activity** off to stop new history and search entries. Use the two clear buttons for existing data. Deleting a profile removes its saved records from the app. WebView caches can persist independently.
- Android requests only `android.permission.INTERNET`. File and content access are disabled. It uses packaged assets at an intercepted HTTPS origin, disables Android application backup and cleartext traffic, rejects browser permission requests and supplies no JavaScript-to-native object.
- Windows is a conventional desktop application that runs under the current user. It reads the bundled UI and uses the WebView2 profile in `%LOCALAPPDATA%\VelaMovies`. It does not scan drives or media libraries, read the clipboard or require administrator access. It does not have a separate Windows AppContainer policy. Protect the extracted folder from modification by other users.
- Opening a card with VidRift checks enabled sends a title identifier to the player and may load media data before playback. To opt out, use **Settings → Check audio on open**. Live discovery has a separate device-wide switch. The TMDB override token stays in memory for the current profile session. Discovery shares searches and requests with TMDB. IMDb IDs go to Agregarr. IPTV loads public lists, station logos and the selected broadcaster's streams.
- The catalogue UI includes no advertising or analytics SDKs. Embedded providers and broadcasters can show their own ads, log requests and use separate storage. The host limits player frame navigation and checks message sources and origins. External code inside frames is outside the app's control.
- This build has no independent security audit. Only use trusted sources. Trailer and provider links open externally. Never enter account passwords in a player.

## Source and rebuild

| Path | Purpose |
| --- | --- |
| `web/` | Shared vanilla JavaScript, styles, TMDB client, live discovery, track selection, episode browser, IPTV and players |
| `android/` | Java WebView host, manifest template and launcher graphics |
| `windows/` | C++ Win32 host, resources, Microsoft WebView2 header and licence |
| `tools/` | Android and Windows build scripts, checksums and original animation source |
| `tests/` | Playwright UI regression tests and package checks |

The shared UI runs in Android System WebView and Microsoft Edge WebView2. No local web server or JavaScript package installation is required.

### One-command rebuild on Windows

Install Python 3.10+, a full JDK 17 or 21 with Java and keytool on PATH, Android SDK Platform 35 and Build Tools 35.0.0, and Visual Studio Build Tools with Desktop development with C++ and a recent Windows SDK. From an **x64 Native Tools Command Prompt** in the extracted directory, run the following. Adjust ANDROID_HOME if your SDK is elsewhere.

```bat
set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
Build-All.cmd
```

The Windows build uses the included WebView2 SDK header and x64 loader from [Microsoft.Web.WebView2 1.0.3650.58](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3650.58). A Linux host can cross-compile the Windows executable with MinGW-w64 x64. Android can build independently using the official SDK. Only the rebuild needs development tools.

```sh
python3 tools/windows.py
python3 tools/android.py
python3 tools/checksums.py
```

The Android script uses AAPT2, javac, D8, zipalign and apksigner. It reads ANDROID_HOME or ANDROID_SDK_ROOT. BUILD_TOOLS and ANDROID_JAR can override individual paths. On first local build it creates a signing key and a separate password file under the user's .vela-build directory. Restrict access to this directory and back it up privately. To use an existing signing key, set VELA_KEYSTORE and VELA_PASS securely in the build environment. The script expects one signing alias and the same key and store password.

### Verification

```sh
python3 tests/package.py
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/smoke.py
python3 tests/online.py
python3 tests/feed.py
node tests/protocols.js
```

The protocol suite uses Node.js 18+ with no npm install. The embedded-player tests use simulated origins with network requests intercepted. The UI tests need FFmpeg on PATH and an H.264-capable Chromium. Set CHROME to an appropriate browser executable if the default Playwright browser lacks that codec. The tests simulate TMDB responses and exercise the original sample without a user token. To regenerate the original silent video with a C++17 compiler and FFmpeg on Linux, run the following.

```sh
g++ -std=c++17 -O3 -ffast-math tools/afterglow.cpp -o /tmp/ott-render
/tmp/ott-render | ffmpeg -f rawvideo -pixel_format rgb24 -video_size 1280x720 -framerate 24 -i - -c:v libx264 -threads 4 -preset veryfast -crf 18 -pix_fmt yuv420p -movflags +faststart web/art/afterglow.mp4
```

**Build verification performed** — Cross-compiled the Win32 x64 executable with MinGW-w64. Compiled and signed both APKs using Android SDK 35. Checked APK signatures, alignment, permissions, launcher metadata, packaged asset parity, Windows executable structure and shared UI behaviour in Chromium. See TEST-RESULTS.txt. A separate Chromium check loaded authenticated TMDB results, artwork and IMDb scores. Physical Windows, Android and TV launches, real provider playback, token and party services, third-party link handling and the Visual Studio build path remain unverified.

## Credits and source documentation

This product uses the TMDB API but is not endorsed or certified by TMDB. Availability information is powered by JustWatch. See [TMDB attribution and non-commercial terms](https://developer.themoviedb.org/docs/faq), [authentication](https://developer.themoviedb.org/docs/authentication-application), [discovery](https://developer.themoviedb.org/reference/discover-movie) and [provider documentation](https://developer.themoviedb.org/reference/movie-watch-providers).

IMDb ratings are retrieved through [Agregarr](https://agregarr.org/docs/imdb-ratings/). Channel listings come from [iptv-org](https://github.com/iptv-org/iptv). See [VidRift's player messages](https://vidrift.net/docs/) for the server, audio, quality and click requirements.

The HLS engine is the bundled distribution of [hls.js 1.7.5](https://www.npmjs.com/package/hls.js/v/1.7.5). See `web/hls-LICENSE.txt` and `Apache-2.0.txt`. Third-party artwork and trademarks belong to their respective owners. The package is for personal, non-commercial use.

Manrope and Outfit are bundled locally under the SIL Open Font License. See the licence files in web/art. The WebView2 loader and SDK header are covered by the Microsoft notices in windows/.

Platform references include [Android TV app setup](https://developer.android.com/training/tv/get-started/create), [TV navigation](https://developer.android.com/training/tv/get-started/navigation), [Android WebView file access guidance](https://developer.android.com/privacy-and-security/risks/webview-unsafe-file-inclusion), [WebView2 security](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/security) and [WebView2 deployment](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution).

