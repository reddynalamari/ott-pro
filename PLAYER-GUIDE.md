# OTT Pro playback

## Switching players on a TV

Press Up or Down while OTT Pro has focus, or select the gear. If the embedded player has focus, press Back to return to the menu. Exit native full screen first if needed. On an error or a timeout the recovery menu hides the frame. Press OK on **Try** to use the suggested provider or choose **Change player**. A replacement removes the old frame first. A switch never copies optional account tokens, party codes or clipboard permission. It carries the episode and the last known position when supported.

- If you see a verification QR code or an unexpected sign-in prompt, do not scan or complete it. Select **Block** to exit and exclude that provider on this profile, including the VidRift background check. Use **Settings → Blocked players → Reset all** to restore the choices.
- With autoplay on and an observable player, OTT Pro offers help after 16 seconds without a playback signal. It watches for 30 seconds without progress during active playback. The menu never switches sites automatically. On a slow connection use **Use player** to return to the current source.
- A player that reports no timeline can still show a broken page. Open the menu yourself in that case. Only progress reported by a compatible source can be saved. OTT Pro cannot examine the pixels or prompts inside a remote frame. The Android and Windows hosts include a targeted block for requests to the reported QR destination. It cannot prevent a remote site from drawing a QR image.
- Choose **Settings → Default player** to change the preference. Existing profiles keep their selection. Use a listed service via **Where to watch** when an embed fails. Family approval controls the catalogue, not advertising inside external players.

## VidRift audio and quality

Open a movie or show. When VidRift is the default, the app starts a muted, paused menu check for the title or resume episode. Changing season or selecting another episode checks the corresponding episode. Disable this automatic contact in **Settings → Check audio on open**. Known upcoming and cinema-only titles have no online Play button.

- The app queries the [VidRift embed protocol](https://vidrift.net/docs/) and requests each server it reports in sequence. One temporary frame runs at a time. It is removed when the check ends or you leave the card, before any visible player starts.
- Only a server marked `ready` contributes menu entries. Failed or unconfirmed servers stay out of OTT Pro’s audio list. The provider controls its own menus. A server that worked during discovery can fail later.
- The audio chips group labelled tracks with resolutions reported by the same server. An unlabeled track stays unlabelled. **Auto** means no fixed resolution was reported. The separate *Spoken in the title* line comes from TMDB. It is not evidence of an available dub.
- The first matching profile language wins, then the highest reported resolution for that language. For example, Telugu first chooses 1080p Telugu even if English is available in 4K. You can tap another language on the card. This affects the current title check only.
- If you press Play during discovery, OTT Pro waits briefly for menu responses, up to 5.5 seconds. It asks the visible player for the chosen server, re-reads that server's current track and quality identifiers and requests playback. The player can adapt the effective quality or require a click inside the frame. If no menu is confirmed, use its own controls.
- VidRift may return an empty audio menu for single-track media, require a click before accepting commands, or change sources. No hidden click is attempted. Server checks use menu messages, without scraping stream URLs. A complete track list and successful playback cannot be guaranteed.

## Controls

The embedded player supplies the visible timeline. The small gear opens playback options, including Change player and Exit video. Escape or Android Back closes a menu or returns to the app. With the TV remote on the app surface, Left and Right seek, Up and Down open options and OK toggles playback for supported players. Choose Use player for controls inside a player. Provider or device gesture requirements still apply.

Select the player name on a title for one-time settings. Use **Settings → Default player** for future plays. There is no per-play advertising checkbox. The separate Vidarium token approval is only for explicitly sharing account tokens.

### Open an ID directly

Use **Discover → Play by ID** or **Settings → Play by ID**. The TMDB API token is optional. The app reads identifiers from recognised title links and constructs a new player URL. It never navigates to arbitrary input.

| Selection | Example input | Episode fields |
| --- | --- | --- |
| Movie | `76600`, `themoviedb.org/movie/76600` or `tt1630029` | None |
| TV series | `1396` or `tt0903747` | Season 1, episode 2. Set start time to 90 for the supplied example. |
| Anime · AniList | `21` or `anilist.co/anime/21` | Optional episode |
| Anime · MyAnimeList | `myanimelist.net/anime/21` | Optional episode. OTT Pro sends `mal=1`. |

Select Movie or TV before entering an IMDb ID. Vidarium accepts bare TV IDs, season-only URLs and full episode URLs. Other providers use season 1 and episode 1 when required. IDs are kept exactly as entered, so `7660076600` and `76600` are two different requests. Numeric validation does not establish that a title exists.

## Vidarium

All 22 launch options from the supplied protocol are mapped as follows.

| Controls | URL parameters |
| --- | --- |
| Accent colour, corners and hidden controls | `color`, `radius`, `hide` |
| Playback, starting position and volume | `autoplay`, `t`, `muted`, `resume`, `seek` |
| Episode list, automation and replays | `autonext`, `episodes`, `autoskip`, `replays` |
| Subtitle size, colour and language | `subsize`, `subcolor`, `lang` |
| Quality, screen fill, source and exit | `quality`, `fill`, `server`, `back` |
| One-time party and account fields | `party`, `febbox`, `torbox` |

Colours use six hex digits with an optional #. Try `a78bfa`, subtitle colour `facc15`, subtitle size `130`, language `te`, seek step `15` or hidden controls `pip,lock,servers`. Server and language availability depend on the provider. Turning off the embedded episode list leaves OTT Pro’s own episode controls available.

- The keyboard and remote controller support `play`, `pause`, `seek` and `mute`. **Playback options** sends `episode`, `quality`, `subtitles`, `speed`, `volume` and `server`. Select **Refresh state** for `state` or **Start watch party** for `party`. To join an existing room, enter its party code before launch. The player manages the room.
- OTT Pro listens for `play`, `pause`, `time`, `seeking`, `seeked`, `ended`, `ready`, `volume`, `speed`, `episode`, `server`, `close`, `skip`, `error` and `ack`. It also accepts state snapshots. These messages update playback state and local history.
- The controller queues commands while waiting for readiness. The provider can refuse a command or fail to answer. Try a click inside the video, then use **Change player** if needed. New episode requests wait for a player update before changing the label.

## Provider differences

| Origin | Supported integration |
| --- | --- |
| `https://vidarium.st` | TMDB, IMDb, AniList and MyAnimeList. Uses the full Vidarium controls above. |
| `https://embed.cinelite.st` | TMDB and AniList. Colour, start/reset, quality, pause suggestions, optional Channel controls, episode and progress events, theatre and exit. Use Channel controls for play and pause. |
| `https://embed.vidrift.net` | TMDB and AniList. Larger TV controls, subtitles, quality, speed, seek, episode changes, state, fullscreen and progress. Its supplied documentation discloses a public ad and requires an unsandboxed frame. Only servers reporting ready contribute menu options. |
| `https://bingeapi.st` | TMDB or IMDb movies and series. Start position after handshake, server preference, subtitle language, volume, mute, seek and progress. Choose episodes through OTT Pro so progress stays tied to the right episode. |
| `https://mapple.fun` | TMDB movies and series. Start time, theme, next episode option, party code and progress events. Use the provider’s on-screen playback controls. |
| `https://player.anthra.to` | TMDB film and TV routes and AniList episodes. Uses the version 1 hello, state, episode, completion, error, play, pause, volume, mute and seek messages. Start time is limited to 48 hours. |
| `https://web.nxsha.app` | Movie and TV embeds. Language and subtitle hints depend on the source. The version 1 history bridge uses the parent origin, title, session and sequence with TMDB IDs when Remember activity is enabled. Unsupported nested sources have their own controls. |
| `https://4movie.in` | TMDB films and episodes. Uses in-frame controls. No verified playback or resume API is assumed. |

## Privacy and troubleshooting

Vidarium, CineLite, Nxsha and 4Movie run in sandboxed frames. Anthra, VidRift, BingeAPI and Mapple run without the iframe sandbox. The app filters navigation, denies new windows in the native hosts and validates event senders. External players can display ads, load additional resources and recognise a device across profiles. A public embed may be unavailable or incompatible with your WebView.

Avoid adding account tokens. The optional FebBox and TorBox fields send secrets to Vidarium in its URL and may expose them in provider logs. They are excluded from the saved profile. Clipboard writing is a separate one-time Vidarium option subject to host restrictions. No clipboard reading permission is granted.

Use a listed service via **Where to watch** if your chosen player fails. A TMDB availability record indicates a regional listing only. The APK and executable include no commercial media files, subscription credentials or DRM bypass.
