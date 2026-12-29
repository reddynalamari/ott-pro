'use strict';
// Provider protocols. No remote scripts, credentials, network requests or DOM dependencies here.
const Players = (() => {
  const providers = Object.freeze({
    vidarium: { name: 'Vidarium', origin: 'https://vidarium.st' },
    cinelite: { name: 'CineLite', origin: 'https://embed.cinelite.st' },
    vidrift: { name: 'VidRift', origin: 'https://embed.vidrift.net', confirm: true },
    binge: { name: 'BingeAPI', origin: 'https://bingeapi.st', confirm: true },
    anthra: { name: 'Anthra', origin: 'https://player.anthra.to', confirm: true },
    nxsha: { name: 'Nxsha', origin: 'https://web.nxsha.app' },
    fourmovie: { name: '4Movie', origin: 'https://4movie.in' },
    mapple: { name: 'Mapple', origin: 'https://mapple.fun', confirm: true },
  });
  const commands = [
    'play',
    'pause',
    'seek',
    'volume',
    'mute',
    'episode',
    'quality',
    'subtitles',
    'speed',
    'server',
    'state',
    'party',
  ];
  const events = [
    'play',
    'pause',
    'time',
    'seeking',
    'seeked',
    'ended',
    'ready',
    'volume',
    'speed',
    'episode',
    'server',
    'close',
    'skip',
    'error',
    'ack',
    'state',
  ];
  const bools = [
    'autoplay',
    'autonext',
    'episodes',
    'muted',
    'resume',
    'autoskip',
    'replays',
    'fill',
    'suggestionui',
    'channel',
    'dub',
  ];
  const defaults = {
    color: '34e5ca',
    autoplay: true,
    autonext: true,
    episodes: true,
    radius: 0,
    hide: '',
    muted: false,
    subsize: 100,
    subcolor: 'ffffff',
    lang: '',
    resume: true,
    quality: '',
    autoskip: false,
    seek: 10,
    replays: false,
    fill: false,
    server: '',
    back: 'close',
    suggestionui: false,
    channel: true,
    dub: false,
  };
  const provider = (p) => {
    if (!Object.prototype.hasOwnProperty.call(providers, p)) throw Error('Choose a valid player.');
    return providers[p];
  };
  function number(x, min, max, label = 'Value', whole = true) {
    const n = Number(x);
    if (
      x == null ||
      typeof x === 'boolean' ||
      String(x).trim() === '' ||
      !Number.isFinite(n) ||
      (whole && !Number.isInteger(n)) ||
      n < min ||
      n > max
    )
      throw Error(label + ' must be ' + min + '–' + max + '.');
    return n;
  }
  function token(s, re, label) {
    s = String(s ?? '').trim();
    if (!re.test(s)) throw Error('Check ' + label + '.');
    return s;
  }
  const integer = (v, label) => number(v, 1, 99999, label);
  const hex = (s, label) => token(String(s).replace(/^#/, ''), /^[\da-f]{6}$/i, label).toLowerCase();
  const server = (s) => token(s, /^[a-z0-9][a-z0-9 _.-]{0,49}$/i, 'the server name');
  const subtitle = (s) => token(s, /^[a-zA-Z]{2,3}([-_][a-zA-Z0-9]{2,8})?$/, 'the subtitle language');
  function quality(x) {
    if (x === 'auto' || x === '') return x;
    return String(number(String(x).replace(/p$/i, '').replace(/^4k$/i, '2160'), 144, 4320, 'Quality'));
  }
  function options(raw = {}) {
    const v = { ...defaults, ...raw },
      o = {};
    for (const k of bools) {
      if (![true, false, 1, 0, '0', '1'].includes(v[k])) throw Error('Check ' + k + '.');
      o[k] = [true, 1, '1'].includes(v[k]);
    }
    o.color = hex(v.color, 'the accent colour');
    o.subcolor = hex(v.subcolor, 'the subtitle colour');
    o.subsize = number(v.subsize, 50, 200, 'Subtitle size');
    o.radius = number(v.radius, 0, 100, 'Corner radius');
    o.seek = number(v.seek, 1, 600, 'Seek interval');
    o.lang = v.lang ? subtitle(v.lang) : '';
    o.quality = quality(v.quality);
    o.server = v.server ? server(v.server) : '';
    o.hide = token(
      String(v.hide).replace(/\s/g, ''),
      /^$|^[a-z0-9_-]+(,[a-z0-9_-]+){0,31}$/i,
      'the hidden buttons',
    ).slice(0, 250);
    o.back = token(v.back, /^(close|)$/, 'the back action');
    return o;
  }
  // Only known public title URLs are parsed. Never navigate to the submitted text.
  function identify(kind, raw) {
    let id = String(raw).trim();
    if (!['movie', 'tv', 'anime', 'mal'].includes(kind)) throw Error('Choose a content type.');
    if (/^(?:https?:\/\/|www\.|themoviedb\.org|anilist\.co|imdb\.com|myanimelist\.net)/i.test(id)) {
      let u;
      try {
        u = new URL(/^https?:\/\//i.test(id) ? id : 'https://' + id);
      } catch {
        throw Error('Check the title link.');
      }
      const host = u.hostname.replace(/^www\./, '');
      const bits = u.pathname.split('/').filter(Boolean);
      if (host === 'themoviedb.org' && ['movie', 'tv'].includes(bits[0])) {
        kind = bits[0];
        id = (bits[1] || '').split('-')[0];
      } else if (host === 'imdb.com' && bits[0] === 'title' && ['movie', 'tv'].includes(kind)) {
        id = bits[1];
      } else if (['anilist.co', 'myanimelist.net'].includes(host) && bits[0] === 'anime') {
        id = bits[1];
        kind = host === 'anilist.co' ? 'anime' : 'mal';
      } else throw Error('Use a TMDB, IMDb, AniList or MyAnimeList title link.');
    }
    const anime = ['anime', 'mal'].includes(kind);
    id = token(
      id,
      anime ? /^[1-9]\d{0,11}$/ : /^(?:[1-9]\d{0,11}|tt\d{5,12})$/i,
      anime ? 'the anime ID' : 'the TMDB or IMDb ID',
    ).toLowerCase();
    return {
      id,
      kind: anime ? 'anime' : kind,
      mal: kind === 'mal',
      key: (kind === 'mal' ? 'l' : kind[0]) + id,
    };
  }
  function fromKey(key) {
    const kind = { m: 'movie', t: 'tv', a: 'anime', l: 'mal' }[key[0]];
    return identify(kind, key.slice(1));
  }
  function episodeNumbers(content) {
    const s =
      content.season == null || content.season === '' ? null : number(content.season, 0, 9999, 'Season');
    const ep = content.episode == null || content.episode === '' ? null : integer(content.episode, 'Episode');
    return { season: s, episode: ep };
  }
  const cineQuality = (q) => (q === '2160' ? '4k' : q === 'auto' ? 'auto' : q + 'p');
  function supports(p, content) {
    if (!Object.hasOwn(providers, p)) return false;
    if (!content) return true;
    if (content.mal || content.kind === 'mal') return p === 'vidarium';
    if (String(content.id).startsWith('tt'))
      return (String(content.season) === '0' ? ['vidarium'] : ['vidarium', 'binge', 'nxsha']).includes(p);
    if (content.kind === 'anime') return ['vidarium', 'vidrift', 'cinelite', 'anthra'].includes(p);
    if (content.kind === 'tv' && String(content.season) === '0')
      return ['vidarium', 'vidrift', 'cinelite'].includes(p);
    return ['tv', 'movie'].includes(content.kind);
  }
  function link(p, content, raw = {}, once = {}) {
    const base = provider(p).origin;
    const { id, mal, kind } = identify(content.mal ? 'mal' : content.kind, content.id);
    if (!supports(p, { id, mal, kind, season: content.season }))
      throw Error('This player does not support that ID, season or media type.');
    const o = options(raw),
      { season, episode } = episodeNumbers(content);
    const part = p === 'vidrift' && kind === 'anime' ? 'anilist' : kind;
    let path = (['cinelite', 'anthra'].includes(p) ? '/' : '/embed/') + part + '/' + id;
    if (kind === 'tv') {
      if (season != null || episode != null || p !== 'vidarium') path += '/' + (season ?? 1);
      if (episode != null || p !== 'vidarium') path += '/' + (episode ?? 1);
    }
    if (kind === 'anime' && (episode != null || ['vidrift', 'anthra'].includes(p)))
      path += '/' + (episode ?? 1);
    if (['binge', 'mapple', 'anthra', 'nxsha', 'fourmovie'].includes(p) && kind === 'tv' && season === 0)
      throw Error('Choose season 1 or later.');
    if (p === 'mapple')
      path = '/watch/' + kind + '/' + id + (kind === 'tv' ? '-' + (season ?? 1) + '-' + (episode ?? 1) : '');
    const u = new URL(path, base),
      add = (k, x) => {
        if (x !== '' && x != null)
          u.searchParams.set(k, typeof x === 'boolean' ? (x ? '1' : '0') : String(x));
      };
    const t = once.t == null || once.t === '' ? null : number(once.t, 0, 604800, 'Start time');
    if (p === 'fourmovie') return u.href;
    if (p === 'anthra') {
      add('color', o.color);
      if (o.autoplay) add('autoplay', 1);
      if (t != null && t > 172800) throw Error('Anthra supports start times up to 48 hours.');
      add('t', t ?? (o.resume ? null : 0));
      return u.href;
    }
    if (p === 'nxsha') {
      if (!o.autoplay) add('autoplay', 'off');
      if (o.muted) add('muted', 'true');
      if (kind === 'tv' && o.autonext) add('autoplayNext', 'true');
      if (/^[a-z]{2}$/.test(once.audio)) add('lang', once.audio);
      if (/^[a-z]{2}$/.test(o.lang)) add('sub', o.lang);
      if (o.color) add('color', '#' + o.color);
      add('disable_dl_button', 'true');
      add('disable_app_ad', 'true');
      // Only the packaged HTTPS app can opt into the history protocol. No remote SDK.
      if (
        !id.startsWith('tt') &&
        once.parent?.startsWith('https://') &&
        new URL(once.parent).origin === once.parent
      ) {
        add('history', 1);
        add('parent_origin', once.parent);
        add('history_id', 'ottpro:' + kind[0] + id);
      }
      return u.href;
    }
    if (p === 'binge') {
      add('autoplay', o.autoplay);
      add('autonext', o.autonext);
      add('episodes', o.episodes);
      add('color', o.color);
      add('resume', o.resume && t == null);
      add('sub_lang', o.lang);
      add('theme', 'dark');
      add('right_click', 0);
      if (once.servers) add('servers', token(once.servers, /^\d{1,3}(,\d{1,3}){0,15}$/, 'server numbers'));
    } else if (p === 'mapple') {
      add('autoPlay', String(o.autoplay));
      add('theme', o.color);
      add('startAt', t ?? (o.resume ? null : 0));
      if (kind === 'tv') {
        add('autoNext', String(o.autonext && o.autoplay));
        add('nextButton', String(o.episodes));
      }
      add('watchParty', 'true');
      if (once.party) add('partyId', token(once.party, /^[A-Za-z0-9_-]{1,100}$/, 'the party code'));
    } else if (p === 'vidarium') {
      if (mal) add('mal', 1);
      for (const k of [
        'color',
        'autoplay',
        'autonext',
        'episodes',
        'radius',
        'hide',
        'muted',
        'subsize',
        'subcolor',
        'lang',
        'resume',
        'quality',
        'autoskip',
        'seek',
        'replays',
        'fill',
        'server',
        'back',
      ])
        add(k, o[k]);
      add('t', t);
      if (once.party) add('party', token(once.party, /^[A-Za-z0-9_-]{1,100}$/, 'the party code'));
      for (const k of ['febbox', 'torbox'])
        if (once[k]) {
          if (once.consent !== true) throw Error('Confirm sharing the token with Vidarium for this play.');
          add(k, token(once[k], /^[a-zA-Z0-9_.~+/=-]{1,4096}$/, k + ' token'));
        }
    } else if (p === 'cinelite') {
      add('color', o.color);
      add('t', t);
      if (!o.resume && t == null) add('reset', 1);
      if (o.quality) add('quality', cineQuality(o.quality));
      add('suggestionui', o.suggestionui);
      if (o.channel) add('ui', 'channel');
    } else {
      add('brandColor', o.color);
      add('exit', 1);
      add('fs', 'parent');
      add('mobileSheets', 'fullscreen');
      add('uiScale', once.tv ? 1.5 : 1);
      add('controlBg', 'solid');
      for (const k of ['autoplay', 'muted', 'autonext', 'autoskip']) add(k, o[k]);
      add('sub', o.lang);
      if (kind === 'anime' && o.dub) add('dub', 1);
      const hide = o.hide
        .split(',')
        .filter(Boolean)
        .map((x) => (x === 'servers' ? 'server' : x));
      if (!o.episodes) hide.push('episodes');
      add('hide', [...new Set(hide)].join(','));
    }
    return u.href;
  }
  function command(p, cmd, value) {
    provider(p);
    if (!commands.includes(cmd)) throw Error('Unknown player command.');
    switch (cmd) {
      case 'seek':
        value = number(value, 0, 604800, 'Seek time', false);
        break;
      case 'volume':
        value = number(value, 0, 1, 'Volume', false);
        break;
      case 'speed':
        value = number(value, 0.25, 4, 'Speed', false);
        break;
      case 'mute':
        if (typeof value !== 'boolean') throw Error('Choose mute or unmute.');
        break;
      case 'quality':
        value = quality(value);
        if (!value) throw Error('Choose a quality.');
        if (value !== 'auto') value = Number(value);
        break;
      case 'subtitles':
        value = subtitle(value);
        break;
      case 'server':
        value = server(value);
        break;
      case 'party':
        if (value !== 'start') throw Error('Unknown party action.');
        break;
      case 'episode':
        value = {
          season: number(value?.season, 0, 9999, 'Season'),
          episode: integer(value?.episode, 'Episode'),
        };
        break;
      default:
        value = undefined;
    }
    if (p === 'anthra') {
      const type = {
        play: 'play',
        pause: 'pause',
        seek: 'seek',
        volume: 'setVolume',
        mute: 'setMuted',
        state: 'hello',
      }[cmd];
      if (!type) throw Error('Use Anthra’s video controls.');
      const result = { v: 1, source: 'anthra-host', type };
      if (cmd === 'seek') result.time = value;
      if (cmd === 'volume') result.volume = value;
      if (cmd === 'mute') result.muted = value;
      return result;
    }
    if (['nxsha', 'fourmovie'].includes(p)) throw Error('Use the controls inside the video.');
    if (p === 'binge') {
      if (!['play', 'pause', 'volume', 'seek', 'mute'].includes(cmd))
        throw Error('Use BingeAPI’s video controls.');
      return {
        source: 'bingeapi_player_command',
        command: cmd === 'mute' && !value ? 'unmute' : cmd,
        ...(['seek', 'volume'].includes(cmd) ? { value } : {}),
      };
    }
    if (p === 'mapple') throw Error('Use the controls inside Mapple.');
    if (p === 'vidarium') return { type: 'vidarium', cmd, ...(value === undefined ? {} : { value }) };
    if (p === 'cinelite') {
      if (['play', 'pause'].includes(cmd)) return { type: 'CINELITE_CMD', action: cmd };
      if (cmd === 'quality')
        return { type: 'CINELITE_SYNC_SETTINGS', preferredQuality: cineQuality(String(value)) };
      throw Error('Use CineLite’s on-screen controls.');
    }
    if (cmd === 'play' || cmd === 'pause') return { type: 'vidrift:' + cmd };
    if (cmd === 'state') return { type: 'vidrift:get-state' };
    if (cmd === 'seek') return { type: 'vidrift:resume', currentTime: value };
    if (['volume', 'speed', 'server', 'quality', 'mute', 'subtitles'].includes(cmd)) {
      const field = { mute: 'muted', subtitles: 'subtitle' }[cmd] || cmd;
      return {
        type: 'vidrift:set',
        [field]: cmd === 'quality' && typeof value === 'number' ? value + 'p' : value,
      };
    }
    throw Error('This player does not accept that command.');
  }
  // Translate only events for the active frame, active provider and active title.
  function receive(p, content, frame, event) {
    if (!frame || event.source !== frame || event.origin !== provider(p).origin) return null;
    const d = event.data;
    if (!d || typeof d !== 'object' || Array.isArray(d) || (p !== 'binge' && typeof d.type !== 'string'))
      return null;
    let name,
      src = d,
      id,
      kind;
    let nx;
    if (p === 'fourmovie') return null;
    if (p === 'anthra') {
      if (
        d.v !== 1 ||
        d.source !== 'anthra' ||
        !['ready', 'episode', 'state', 'ended', 'error'].includes(d.type)
      )
        return null;
      name = d.type;
      const anime = content.kind === 'anime';
      id = anime ? d.anilistId : d.tmdbId;
      if (name === 'episode' && id == null) return null;
      if (!anime && d.titleId != null && d.titleId !== content.kind + '-' + content.id) return null;
      if (content.kind === 'movie' && (d.seasonNumber != null || d.episodeNumber != null)) return null;
      if (
        name === 'state' &&
        (typeof d.paused !== 'boolean' || typeof d.currentTime !== 'number' || typeof d.duration !== 'number')
      )
        return null;
      if (
        content.kind === 'tv' &&
        (name === 'episode' || d.episodeNumber != null || d.seasonNumber != null) &&
        !(d.seasonNumber >= 1 && d.episodeNumber >= 1)
      )
        return null;
      if (name === 'episode' && content.kind === 'movie') name = 'ready';
      src = {
        currentTime: d.currentTime,
        duration: d.duration,
        paused: d.paused,
        completed: d.completed,
        reason: d.message,
        season: anime ? undefined : d.seasonNumber,
        episode: anime ? d.anilistEpisode : d.episodeNumber,
      };
    } else if (p === 'nxsha') {
      const m = d.media,
        a = d.playback;
      if (
        d.type !== 'nxsha:history' ||
        d.version !== 1 ||
        d.historyId !== 'ottpro:' + content.key ||
        typeof d.sessionId !== 'string' ||
        !/^[a-zA-Z0-9._:-]{1,128}$/.test(d.sessionId) ||
        !Number.isSafeInteger(d.sequence) ||
        d.sequence < 1 ||
        !['ready', 'unsupported', 'progress', 'play', 'pause', 'seeked', 'ended'].includes(d.event) ||
        !m ||
        m.type !== content.kind ||
        String(m.id) !== content.id ||
        (m.type === 'tv' && !(m.season >= 1 && m.episode >= 1))
      )
        return null;
      if (
        a != null &&
        !(
          typeof a.currentTime === 'number' &&
          typeof a.duration === 'number' &&
          a.duration > 0 &&
          a.currentTime <= a.duration &&
          typeof a.paused === 'boolean'
        )
      )
        return null;
      if (!['ready', 'unsupported'].includes(d.event) && !a) return null;
      name = d.event === 'progress' ? 'time' : d.event;
      src = {
        currentTime: a?.currentTime,
        duration: a?.duration,
        paused: a?.paused,
        season: m.season,
        episode: m.episode,
      };
      nx = { session: d.sessionId, sequence: d.sequence, seek: d.capabilities?.seek === true };
    } else if (p === 'binge') {
      if (d.source !== 'bingeapi_player' || typeof d.event !== 'string') return null;
      const v = d.info;
      name = {
        play: 'play',
        pause: 'pause',
        ended: 'ended',
        time: 'time',
        duration: 'duration',
        seek: 'seeked',
        volume: 'volume',
        mute: 'volume',
        unmute: 'volume',
        buffering: 'buffering',
        fullscreen: 'fullscreen',
        exitfullscreen: 'fullscreen',
        serverchange: 'server',
        error: 'error',
      }[d.event];
      if (typeof name !== 'string') return null;
      src = {};
      if (name === 'duration') src.duration = v;
      if (name === 'time' || name === 'seeked') src.time = v;
      if (d.event === 'volume') src.volume = v;
      if (d.event === 'mute' || d.event === 'unmute') src.muted = d.event === 'mute';
      if (name === 'fullscreen') {
        src.on = d.event === 'fullscreen';
        src.fill = true;
      }
      if (name === 'buffering') src.on = v === true;
      if (name === 'server') src.server = v;
      if (name === 'error') src.reason = v;
    } else if (p === 'mapple') {
      if (d.type !== 'PLAYER_EVENT' || !d.data || typeof d.data !== 'object') return null;
      src = d.data;
      id = src.tmdbId;
      kind = src.mediaType;
      name = { timeupdate: 'time', play: 'play', pause: 'pause', seeked: 'seeked', ended: 'ended' }[
        src.event
      ];
      if (typeof name !== 'string') return null;
    } else if (p === 'vidarium') {
      if (d.type !== 'vidarium' || !events.includes(d.event)) return null;
      name = d.event;
      id = d.id;
      kind = d.kind;
      if (name === 'ack' && (!commands.includes(d.cmd) || typeof d.ok !== 'boolean')) return null;
    } else if (p === 'cinelite') {
      name = {
        CINELITE_PLAYBACK_PROGRESS: 'time',
        CINELITE_EXIT_PLAYER: 'close',
        CINELITE_PLAYER_STATE: 'state',
        CINELITE_EPISODE_CHANGED: 'episode',
        CINELITE_MEDIA_CHANGED: 'media',
        CINELITE_THEATRE: 'theatre',
        CINELITE_AMBIENT: 'ambient',
      }[d.type];
      if (typeof name !== 'string') return null;
      src = d.payload || d;
      if (!src || typeof src !== 'object') return null;
      id = src.mediaId ?? src.id;
      kind = src.kind;
      if (name === 'time' && src.completed === true) name = 'ended';
      if (name === 'state') name = src.playing ? 'play' : 'pause';
    } else {
      if (!d.type.startsWith('vidrift:')) return null;
      name = {
        progress: 'time',
        paused: 'pause',
        unpaused: 'play',
        episode: 'episode',
        ended: 'ended',
        exit: 'close',
        'wont-play': 'error',
        unreleased: 'error',
        'command-error': 'error',
        state: 'state',
        fullscreen: 'fullscreen',
        'ui-visible': 'visible',
        'ui-hidden': 'hidden',
        nextup: 'nextup',
      }[d.type.slice(8)];
      if (typeof name !== 'string') return null;
      id = content.kind === 'anime' ? d.anilist?.id : d.tmdbId;
      kind = content.kind === 'anime' ? 'anime' : d.mediaType;
    }
    if (id != null && String(id) !== content.id) return null;
    if (kind != null && kind !== content.kind) return null;
    const out = nx ? { name, nx } : { name };
    if (p === 'anthra' && name === 'state' && src.completed === true) out.completed = true;
    const take = (k, val, min, max, int = false) => {
      if (val == null) return;
      if (
        typeof val !== 'number' ||
        !Number.isFinite(val) ||
        val < min ||
        val > max ||
        (int && !Number.isInteger(val))
      )
        throw Error();
      out[k] = val;
    };
    try {
      take('time', src.time ?? src.currentTime, 0, 604800);
      take('duration', src.duration, 0, 604800);
      take('volume', src.volume, 0, 1);
      take('speed', src.speed, 0.25, 4);
      if (content.kind !== 'movie') {
        take('season', src.season, 0, 9999, true);
        take(
          'episode',
          p === 'vidrift' && content.kind === 'anime' ? (src.anilist?.episode ?? src.episode) : src.episode,
          1,
          99999,
          true,
        );
      }
    } catch {
      return null;
    }
    for (const k of ['paused', 'muted', 'on', 'fill', 'ok']) if (typeof src[k] === 'boolean') out[k] = src[k];
    for (const k of ['server', 'reason', 'part', 'cmd', 'command', 'quality', 'subtitle'])
      if (typeof src[k] === 'string') out[k] = src[k].slice(0, 90);
    if (name === 'time' && out.time == null) return null;
    if (name === 'episode' && out.episode == null) return null;
    if (out.duration > 0 && out.time > out.duration + 2) return null;
    return out;
  }
  return {
    providers,
    supports,
    provider,
    identify,
    fromKey,
    options,
    defaults,
    commands,
    events,
    link,
    command,
    receive,
    episodeNumbers,
    number,
  };
})();
if (typeof module !== 'undefined') module.exports = Players;
