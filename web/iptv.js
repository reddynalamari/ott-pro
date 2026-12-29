'use strict';
const IPTV = (() => {
  const lists = ['index', 'languages/tel', 'countries/in', 'languages/eng'];
  const backupSources = [
    {
      name: 'gnaidu05 India Active',
      url: 'https://raw.githubusercontent.com/gnaidu05/Iptv/main/playlists/india-active.m3u',
      kind: 'india',
    },
    {
      name: 'gnaidu05 Samsung India',
      url: 'https://raw.githubusercontent.com/gnaidu05/Iptv/main/playlists/samsung-india.m3u',
      kind: 'india',
    },
    {
      name: 'Free-TV',
      url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8',
      kind: 'global',
    },
    {
      name: 'FreeCastHub',
      url: 'https://raw.githubusercontent.com/freecasthub/public-iptv/main/playlist.m3u',
      kind: 'global',
    },
  ];
  const labels = ['Telugu', 'India', 'English'];
  const groupDefs = [
    { key: 'fav', label: 'Favourites' },
    { key: 'recent', label: 'Recent' },
    { key: '0', label: 'Telugu' },
    { key: '1', label: 'India' },
    { key: '2', label: 'English' },
    { key: 'all', label: 'All' },
  ];
  const logos = [
    'i.imgur.com',
    'jiotvimages.cdn.jio.com',
    'xstreamcp-assets-msp.streamready.in',
    'dtil.tmsimg.com',
    'upload.wikimedia.org',
    'images.pluto.tv',
    'play-lh.googleusercontent.com',
    'raw.githubusercontent.com',
  ];
  let all = [],
    shown = [],
    category = 'fav',
    selectedGenre = '',
    genreList = [],
    term = '',
    pendingTerm = '',
    pendingCat = '',
    counts = [],
    run = 0,
    busy = false,
    busyPromise = null,
    last = 0,
    state = null,
    partial = false,
    backupCount = 0,
    preview = null;
  const HOME_DEFAULTS = [
    'v6 news',
    'tv9 telugu',
    'ntv',
    'etv news',
    '10tv',
    'sakshi',
    'inews',
    'tv5',
    'etv hd',
    'star maa hd',
    'star maa movies hd',
  ];
  const normName = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/@[a-z0-9._-]+$/i, '')
      .replace(/\s*\(\d{3,4}p\)|\s*\[[^\]]*\]/g, '')
      .replace(/\b(fhd|uhd|hd|sd|4k)\b/g, '')
      .replace(/[^a-z0-9]+/g, '');
  const per = tv ? 30 : 48;
  function secure(raw) {
    if (!validMedia(raw)) return false;
    const u = new URL(raw);
    return u.href.length <= 2400 && !/^(?:localhost|metadata)\./.test(u.hostname);
  }
  function parse(text) {
    const a = [];
    let meta = null;
    for (const r of text.split(/\r?\n/)) {
      const line = r.trim();
      if (line.startsWith('#EXTINF:')) {
        const attr = (k) => line.match(new RegExp(k + '="([^"]*)"', 'i'))?.[1] || '';
        const title = line.slice(line.indexOf(',') + 1).trim();
        const id = attr('tvg-id'),
          logo = attr('tvg-logo'),
          group = attr('group-title').split(';')[0];
        const name = title
          .replace(/\s*\(\d{3,4}p\)|\s*\[(?:Geo-blocked|Not 24\/7)\]/gi, '')
          .trim()
          .slice(0, 100);
        meta = {
          name,
          id: id || name.toLowerCase(),
          group: group.slice(0, 40),
          logo: secure(logo) && logos.includes(new URL(logo).hostname) ? logo : '',
          quality: Number(title.match(/(\d{3,4})p/)?.[1] || 0),
          geo: /geo.blocked/i.test(title),
        };
      } else if (meta && line && !line.startsWith('#')) {
        if (meta.name && !/adult|xxx/i.test(meta.group) && /^https?:\/\//i.test(line))
          a.push({ ...meta, url: secure(line) ? line : '' });
        meta = null;
      }
    }
    return a;
  }
  function join([master, te, india, en], backups = []) {
    const keys = (l) => new Set(l.map((x) => x.id));
    const tel = keys(te),
      eng = keys(en),
      ind = keys(india),
      map = new Map(),
      byName = new Map();
    const indexStation = (station) => {
      const nk = normName(station.name);
      if (nk.length >= 3 && !byName.has(nk)) byName.set(nk, station);
    };
    for (const x of [...master, ...te, ...india, ...en]) {
      const g =
        tel.has(x.id) || /\btelugu\b/i.test(x.name)
          ? 0
          : eng.has(x.id)
            ? 2
            : ind.has(x.id) || /\.in(@|$)/i.test(x.id)
              ? 1
              : -1;
      if (g < 0) continue;
      let station = map.get(x.id);
      if (!station) {
        station = { ...x, g, urls: [] };
        map.set(x.id, station);
        indexStation(station);
      }
      if (x.url && !station.urls.includes(x.url)) station.urls.push(x.url);
      if (x.url && x.quality > station.quality) station.quality = x.quality;
    }
    // Attach verified HTTPS backup URLs from community playlists by tvg-id or normalized name.
    for (const src of backups) {
      for (const x of src.items || []) {
        if (!x.url) continue;
        const baseId = x.id.split('@')[0];
        let station =
          map.get(x.id) ||
          map.get(baseId) ||
          (normName(x.name).length >= 3 ? byName.get(normName(x.name)) : null);
        if (station) {
          // Prefer backup URLs from gnaidu05 India Active ahead of stale links when distinct.
          if (!station.urls.includes(x.url)) {
            if (src.kind === 'india' && x.url.startsWith('https://')) station.urls.push(x.url);
            else station.urls.push(x.url);
          }
          if (!station.logo && x.logo) station.logo = x.logo;
          if (x.quality > station.quality) station.quality = x.quality;
        } else if (src.kind === 'india' || /\btelugu\b/i.test(x.name)) {
          const g = /\btelugu\b/i.test(x.name) || /\btelugu\b/i.test(x.group) ? 0 : 1;
          station = { ...x, g, urls: [x.url] };
          map.set(x.id, station);
          indexStation(station);
        }
      }
    }
    return [...map.values()].sort(
      (a, b) =>
        a.g - b.g ||
        Number(!a.urls.length) - Number(!b.urls.length) ||
        Number(a.geo) - Number(b.geo) ||
        a.name.localeCompare(b.name, 'en', { numeric: true }),
    );
  }
  const layout = () =>
    '<div class="tvheading"><div><span class="kicker">LIVE TV</span><h1>IPTV</h1></div><div class="chSearch">' +
    icon('search') +
    '<input id="channelSearch" type="search" placeholder="Search channels" aria-label="Search channels" maxlength="70">' +
    tool('ch:refresh', 'refresh', 'Update channels') +
    '</div></div><div id="groups" class="chips"></div><div id="chGenres" class="chips genreChips"></div><small id="chStatus" role="status"></small><div id="channelRows"></div>';
  function mount() {
    stopPreview();
    term = pendingTerm.trim().toLowerCase();
    pendingTerm = '';
    selectedGenre = '';
    category = pendingCat || (term ? 'all' : favorites().length ? 'fav' : '0');
    pendingCat = '';
    counts = labels.map(() => per);
    paint();
    if ($('#channelSearch') && term) $('#channelSearch').value = term;
    ensureLoaded();
    if (tv) focusAt($('#groups .chosen'), true);
  }
  function openWithQuery(q = '') {
    pendingTerm = String(q || '').trim();
    pendingCat = '';
    navigate('iptv');
  }
  function openTelugu() {
    pendingTerm = '';
    pendingCat = '0';
    navigate('iptv');
  }
  function homePicks(max = 10) {
    if (!all.length) return [];
    const byId = { get: (id) => all[positions.get(id)] };
    const picks = [];
    const seen = new Set();
    const push = (x) => {
      if (!x || seen.has(x.id) || !x.urls.length) return;
      seen.add(x.id);
      picks.push(x);
    };
    // 1. User favourites FIRST in FIFO order (order they were starred).
    for (const id of favorites()) {
      push(byId.get(id));
      if (picks.length >= max) return picks;
    }
    // 2. Requested default Telugu channels.
    const telugu = all.filter((x) => x.g === 0 && x.urls.length);
    const matchName = (needle) => {
      const n = needle.toLowerCase().replace(/\s+/g, '');
      const exact = telugu.find((x) => x.name.toLowerCase().replace(/\s+/g, '') === n && !seen.has(x.id));
      if (exact) return exact;
      if (needle === 'inews') return telugu.find((x) => /\bi\s*news\b/i.test(x.name) && !seen.has(x.id));
      if (needle === 'etv hd')
        return telugu.find((x) => /\betv\s*(telugu\s*)?hd\b/i.test(x.name) && !seen.has(x.id));
      if (needle === 'ntv') return telugu.find((x) => /\bntv\b/i.test(x.name) && !seen.has(x.id));
      return telugu.find((x) => x.name.toLowerCase().includes(needle) && !seen.has(x.id));
    };
    for (const needle of HOME_DEFAULTS) {
      push(matchName(needle));
      if (picks.length >= max) return picks;
    }
    // 3. Fill remaining slots with other playable Telugu channels if needed.
    for (const x of telugu) {
      push(x);
      if (picks.length >= max) break;
    }
    return picks;
  }
  function homeShelfHTML() {
    const items = homePicks(10);
    const favSet = new Set(favorites());
    const body = items.length
      ? items
          .map((x) => {
            const fav = favSet.has(x.id);
            const initials = x.name
              .split(/\s+/)
              .slice(0, 3)
              .map((p) => p[0])
              .join('')
              .toUpperCase();
            return (
              '<button type="button" data-act="ch:home' +
              esc(encodeURIComponent(x.id)) +
              '" class="tile homeChCard' +
              (fav ? ' isFav' : '') +
              '" aria-label="' +
              esc('Play ' + x.name) +
              '"><span class="stationArt"><span>' +
              esc(initials) +
              '</span>' +
              (x.logo
                ? '<img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="' +
                  esc(x.logo) +
                  '">'
                : '') +
              (fav ? '<em class="favStar" aria-hidden="true">★</em>' : '') +
              '<i class="liveChip">LIVE</i></span><b>' +
              esc(x.name) +
              '</b><small>' +
              esc([x.group || 'Telugu', x.quality ? x.quality + 'p' : ''].filter(Boolean).join(' · ')) +
              '</small></button>'
            );
          })
          .join('')
      : '<div class="homePending">' +
        (busy || shelfRequest ? 'Loading live channels…' : 'No channels loaded yet') +
        '</div>';
    return (
      '<section class="shelf homeIptv"><div class="rowhead"><h2>Live TV · Telugu</h2>' +
      btn('ch:telugu', 'Open' + icon('next'), 'textbtn homeSeeAll') +
      '</div><div class="rail wides">' +
      body +
      '</div></section>'
    );
  }
  function refreshHomeShelf() {
    const el = $('#homeIptvShelf');
    if (el && page === 'home') {
      const before = el.contains(document.activeElement) ? document.activeElement.dataset.act : null;
      const offset = el.querySelector('.rail')?.scrollLeft || 0;
      el.innerHTML = homeShelfHTML();
      el.querySelector('.rail').scrollLeft = offset;
      if (before && !state && !overlay)
        focusAt(
          [...el.querySelectorAll('button')].find((b) => b.dataset.act === before) ||
            el.querySelector('button'),
          true,
        );
    }
  }
  function stopPreview() {
    if (!preview) return;
    clearTimeout(preview.delay);
    clearTimeout(preview.auto);
    if (preview.frame) preview.frame.remove();
    if (preview.note) preview.note.remove();
    if (preview.card) preview.card.classList.remove('isPreviewing');
    preview = null;
  }
  function schedulePreview(button) {
    if (!tv || page !== 'iptv' || state || overlay || document.hidden) return;
    const act = button?.dataset?.act || '';
    if (!act.startsWith('ch:watch')) return;
    const x = all[+act.slice(8)];
    if (!x?.urls?.length) return;
    if (preview?.button === button) return;
    stopPreview();
    const s = (preview = { button, x, card: button.closest('.stationWrap') || button });
    s.delay = setTimeout(() => {
      if (preview !== s || !tv || page !== 'iptv' || state || overlay || document.hidden) return;
      const art = button.querySelector('.stationArt');
      if (!art) return;
      const frame = document.createElement('iframe');
      frame.className = 'miniLiveFrame';
      frame.src = 'live.html';
      frame.title = x.name + ' preview';
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('allow', 'autoplay');
      frame.onload = () => {
        if (preview === s)
          frame.contentWindow?.postMessage(
            { type: 'iptv', cmd: 'open', urls: x.urls, muted: true, lite: profile.low, native: tv },
            location.origin,
          );
      };
      const note = document.createElement('i');
      note.className = 'previewBar';
      note.innerHTML = '<span></span>';
      s.frame = frame;
      s.note = note;
      s.card.classList.add('isPreviewing');
      art.append(frame, note);
    }, 3000);
    s.auto = setTimeout(() => {
      if (preview !== s || !tv || page !== 'iptv' || state || overlay || document.hidden) return;
      if (!button.isConnected || button !== document.activeElement) return stopPreview();
      stopPreview();
      launch(x);
    }, 10000);
  }
  // An IndexedDB snapshot is never trusted as a list of playback URLs.
  // Drop signed/temporary URLs and re-validate the rest before any use.
  const positions = new Map();
  function install(rows) {
    all = rows;
    positions.clear();
    rows.forEach((x, n) => positions.set(x.id, n));
  }
  async function snapshot(rows) {
    if (!window.indexedDB) return;
    return new Promise((resolve) => {
      const db = indexedDB.open('ott-channels', 1);
      db.onupgradeneeded = () => db.result.createObjectStore('public');
      db.onerror = db.onblocked = () => resolve();
      db.onsuccess = () => {
        try {
          const tx = db.result.transaction('public', rows ? 'readwrite' : 'readonly');
          const store = tx.objectStore('public');
          const req = rows
            ? store.put(
                {
                  at: last,
                  rows: rows
                    .map((x) => ({
                      id: x.id,
                      g: x.g,
                      name: x.name,
                      group: x.group,
                      quality: x.quality,
                      geo: x.geo,
                      logo: x.logo.includes('?') ? '' : x.logo,
                      urls: x.urls.filter((u) => !u.includes('?')),
                    }))
                    .filter((x) => x.urls.length),
                },
                'stations',
              )
            : store.get('stations');
          req.onsuccess = () => resolve(req.result);
          req.onerror = tx.onabort = () => resolve();
          db.result.close();
        } catch {
          db.result.close();
          resolve();
        }
      };
    });
  }
  // A fresh Lite Home only needs the Telugu shelf. Search and the full
  // channel browser request the complete playlists, including backups.
  let restoring,
    shelfRequest,
    shelfAt = 0,
    shelfRows = [];
  async function loadHome() {
    if (!profile?.low || busy || (all.length && Date.now() - last < 600000)) return ensureLoaded();
    if (shelfRequest) return shelfRequest;
    if (all.length && Date.now() - shelfAt < 600000 && favorites().every((id) => positions.has(id))) return;
    const generation = run;
    shelfRequest = (async () => {
      try {
        const rows = await fetchPlaylist('https://iptv-org.github.io/iptv/' + lists[1] + '.m3u', 8000);
        if (run !== generation || !profile) return;
        shelfRows = rows;
        shelfAt = Date.now();
        const fast = join([[], rows, [], []]);
        if (!fast.some((x) => x.urls.length)) throw Error();
        const fresh = new Set(fast.map((x) => x.id));
        install([...fast, ...all.filter((x) => !fresh.has(x.id))]);
        refreshHomeShelf();
        if (favorites().some((id) => !positions.has(id))) return ensureLoaded();
      } catch {
        if (page === 'home' && profile && run === generation) return ensureLoaded();
      } finally {
        shelfRequest = null;
      }
    })();
    refreshHomeShelf();
    return shelfRequest;
  }
  async function ensureLoaded() {
    if (!restoring)
      restoring = Promise.race([snapshot(), new Promise((done) => setTimeout(done, 300))])
        .then((data) => {
          if (!all.length && Array.isArray(data?.rows) && Date.now() - data.at < 86400000) {
            const rows = data.rows.filter(
              (x) =>
                x &&
                typeof x.id === 'string' &&
                typeof x.name === 'string' &&
                typeof x.group === 'string' &&
                [0, 1, 2].includes(x.g) &&
                Array.isArray(x.urls) &&
                x.urls.length &&
                x.urls.every(secure) &&
                (!x.logo || (secure(x.logo) && logos.includes(new URL(x.logo).hostname))),
            );
            if (rows.length) {
              install(rows);
              refreshHomeShelf();
              if (page === 'iptv') paint();
              if (page === 'search') Library.refreshIPTV();
            }
          }
        })
        .catch(() => {});
    await restoring;
    if (all.length && Date.now() - last <= 600000) return Promise.resolve(all);
    return update();
  }
  async function fetchPlaylist(url, ms = 14000) {
    const ctl = new AbortController(),
      timer = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, {
        credentials: 'omit',
        cache: 'no-store',
        signal: ctl.signal,
        redirect: 'error',
      });
      if (!r.ok || Number(r.headers.get('Content-Length')) > 8500000) throw Error();
      const t = await r.text();
      if (t.length > 8500000 || !t.trimStart().startsWith('#EXTM3U')) throw Error();
      const data = parse(t);
      if (!data.length) throw Error();
      return data;
    } finally {
      clearTimeout(timer);
    }
  }
  function update() {
    if (busy && busyPromise) return busyPromise;
    busy = true;
    const id = ++run;
    if (page === 'iptv') paint();
    busyPromise = (async () => {
      try {
        const primaryResults = Array(lists.length),
          backupResults = [];
        const jobs = [1, 2, 3, 0].map((i) => async () => {
          try {
            const value =
              i === 1 && shelfRows.length && Date.now() - shelfAt < 120000
                ? shelfRows
                : await fetchPlaylist('https://iptv-org.github.io/iptv/' + lists[i] + '.m3u', 16000);
            primaryResults[i] = { status: 'fulfilled', value };
            if (i === 1 && !all.length && run === id && value.length) {
              install(join([[], value, [], []]));
              refreshHomeShelf();
              if (page === 'iptv') paint();
              if (page === 'search') Library.refreshIPTV();
            }
          } catch {
            primaryResults[i] = { status: 'rejected' };
          }
        });
        backupSources.forEach((source, i) =>
          jobs.push(async () => {
            try {
              backupResults[i] = {
                status: 'fulfilled',
                value: { ...source, items: await fetchPlaylist(source.url, 13000) },
              };
            } catch {
              backupResults[i] = { status: 'rejected' };
            }
          }),
        );
        await Promise.all(
          Array.from({ length: profile?.low ? 2 : 5 }, async () => {
            while (jobs.length) await jobs.shift()();
          }),
        );
        if (run !== id) return all;
        busy = false;
        busyPromise = null;
        partial = primaryResults.some((x) => x.status === 'rejected');
        const backups = backupResults.filter((x) => x.status === 'fulfilled').map((x) => x.value);
        backupCount = backups.length;
        const merged = join(
          primaryResults.map((x) => x.value || []),
          backups,
        );
        if (merged.length) {
          if (partial && all.length) {
            const ids = new Set(merged.map((x) => x.id));
            merged.push(...all.filter((x) => !ids.has(x.id)));
          }
          install(merged);
          last = Date.now();
          if (!partial) snapshot(merged).catch(() => {});
        }
        if (page === 'iptv') paint();
        if (page === 'search') Library.refreshIPTV();
        if (page === 'home') refreshHomeShelf();
        return all;
      } catch {
        if (run === id) {
          busy = false;
          busyPromise = null;
        }
        return all;
      }
    })();
    return busyPromise;
  }
  function search(v) {
    term = v.trim().toLowerCase();
    counts = labels.map(() => per);
    paint();
  }
  const favorites = () => profile?.channels || [];
  function sortFavFirst(items, favoritesSet) {
    return items.slice().sort((a, b) => Number(!favoritesSet.has(a.id)) - Number(!favoritesSet.has(b.id)));
  }
  function matchesQuery(x, q) {
    if (!q) return true;
    const hay = (x.name + ' ' + x.group + ' ' + labels[x.g]).toLowerCase();
    return hay.includes(q);
  }
  function find(rawQuery, limit = 18) {
    const q = String(rawQuery || '')
      .trim()
      .toLowerCase();
    if (!q || !all.length) return { items: [], total: 0 };
    const favSet = new Set(favorites());
    const ranked = all
      .filter((x) => matchesQuery(x, q))
      .sort((a, b) => {
        const fa = Number(!favSet.has(a.id)) - Number(!favSet.has(b.id));
        if (fa) return fa;
        const ua = Number(!a.urls.length) - Number(!b.urls.length);
        if (ua) return ua;
        const sa = Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q));
        if (sa) return sa;
        return a.g - b.g || a.name.localeCompare(b.name, 'en', { numeric: true });
      });
    return { items: ranked.slice(0, limit), total: ranked.length };
  }
  function cardHTML(x, favoritesSet) {
    const n = positions.get(x.id),
      fav = favoritesSet.has(x.id);
    return (
      '<div data-channel="' +
      esc(x.id) +
      '" class="stationWrap' +
      (fav ? ' isFav' : '') +
      '">' +
      btn(
        'ch:watch' + n,
        '<span class="stationArt"><span>' +
          esc(
            x.name
              .split(/\s+/)
              .slice(0, 3)
              .map((p) => p[0])
              .join('')
              .toUpperCase(),
          ) +
          '</span>' +
          (x.logo
            ? '<img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="' +
              esc(x.logo) +
              '">'
            : '') +
          (fav ? '<em class="favStar" aria-label="Favourite">★</em>' : '') +
          '</span><b>' +
          esc(x.name) +
          '</b><small>' +
          esc(
            !x.urls.length
              ? 'No HTTPS stream'
              : [labels[x.g], x.group, x.quality ? x.quality + 'p' : '', x.geo ? 'Regional' : '']
                  .filter(Boolean)
                  .join(' · ') || 'Live',
          ) +
          '</small>',
        'station ' + (x.urls.length ? '' : 'blocked'),
        x.name,
      ) +
      btn(
        'ch:fav' + n,
        fav ? '★' : '☆',
        'stationFavBtn' + (fav ? ' active' : ''),
        (fav ? 'Remove ' : 'Add ') + x.name + (fav ? ' from favourites' : ' to favourites'),
      ) +
      '</div>'
    );
  }
  function toggleFav(x) {
    if (!x || !profile) return false;
    const set = new Set(favorites());
    let added = false;
    if (set.has(x.id)) set.delete(x.id);
    else {
      set.add(x.id);
      added = true;
    }
    profile.channels = [...set];
    persist();
    return added;
  }
  function paint() {
    if (!$('#channelRows')) return;
    const active = document.activeElement?.dataset.act;
    const priorId = document.activeElement?.closest('.stationWrap')?.dataset.channel;
    const original =
      $('#channelRows').contains(document.activeElement) ||
      $('#groups').contains(document.activeElement) ||
      $('#chGenres')?.contains(document.activeElement);
    const favoritesSet = new Set(favorites());
    $('#groups').innerHTML = groupDefs
      .map((g, i) => btn('ch:group' + i, esc(g.label), 'chip ' + (category === g.key ? 'chosen' : '')))
      .join('');
    const inTab = (x) =>
      category === 'all' ||
      (category === 'recent' && profile.lastChannels?.includes(x.id)) ||
      (category === 'fav' && favoritesSet.has(x.id)) ||
      String(x.g) === category;
    const tabItems = all.filter((x) => inTab(x) && matchesQuery(x, term));
    // Collect actual genres from this tab sorted by frequency.
    const gCounts = new Map();
    for (const x of tabItems) {
      const g = String(x.group || '').trim();
      if (!g) continue;
      gCounts.set(g, (gCounts.get(g) || 0) + 1);
    }
    genreList = [...gCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 16)
      .map(([g]) => g);
    if (selectedGenre && !gCounts.has(selectedGenre)) selectedGenre = '';
    const gHolder = $('#chGenres');
    if (gHolder) {
      gHolder.innerHTML = genreList.length
        ? btn('ch:genre0', 'All genres', 'chip ' + (!selectedGenre ? 'chosen' : '')) +
          genreList
            .map((g, i) => btn('ch:genre' + (i + 1), esc(g), 'chip ' + (selectedGenre === g ? 'chosen' : '')))
            .join('')
        : '';
    }
    shown = sortFavFirst(
      selectedGenre ? tabItems.filter((x) => x.group === selectedGenre) : tabItems,
      favoritesSet,
    );
    $('#chStatus').textContent = busy
      ? 'Refreshing channel lists…'
      : (partial ? 'Partial update · ' : '') +
        shown.length.toLocaleString('en-IN') +
        ' channels · iptv-org' +
        (backupCount ? ' + ' + backupCount + ' backup' + (backupCount === 1 ? '' : 's') : '');
    const sectionHTML = (label, channels, countKey) => {
      if (!channels.length) return '';
      const ordered = category === 'recent' ? channels : sortFavFirst(channels, favoritesSet);
      const limit = countKey != null ? counts[countKey] : ordered.length;
      return (
        '<section><h2>' +
        label +
        ' <small>' +
        ordered.length +
        '</small></h2><div class="chGrid">' +
        ordered
          .slice(0, limit)
          .map((x) => cardHTML(x, favoritesSet))
          .join('') +
        '</div>' +
        (countKey != null && ordered.length > limit
          ? pill('ch:more' + countKey, 'More ' + label + ' channels', 'plus', 'moreCh')
          : '') +
        '</section>'
      );
    };
    let html = '';
    if (category === 'recent') {
      shown.sort((a, b) => profile.lastChannels.indexOf(a.id) - profile.lastChannels.indexOf(b.id));
      html = sectionHTML('Recently watched', shown, null);
    } else if (category === 'fav') {
      html = sectionHTML('Favourites', shown, null);
    } else if (category === 'all') {
      html = labels
        .map((label, g) =>
          sectionHTML(
            label,
            shown.filter((x) => x.g === g),
            g,
          ),
        )
        .join('');
    } else {
      const g = Number(category);
      html = sectionHTML(labels[g], shown, g);
    }
    $('#channelRows').innerHTML =
      html ||
      (busy
        ? '<div class="pulse"></div>'
        : '<p class="empty">' +
          (!all.length
            ? 'Could not load the lists. Use refresh to retry.'
            : category === 'fav'
              ? 'Star any channel to pin it to Favourites and the top of every tab.'
              : 'No matching channels.') +
          '</p>');
    if (original && active && /^ch:\w+$/.test(active))
      focusAt(
        $('[data-act="' + (priorId ? active.replace(/\d+$/, positions.get(priorId)) : active) + '"]') ||
          $('#groups .chosen'),
        true,
      );
  }
  function launch(x) {
    stopPreview();
    if (!x?.urls.length) return notify('No public HTTPS stream is listed for this channel.');
    if (state) close(false);
    const s = (state = { x, prior: document.activeElement, paused: false, muted: false });
    root.inert = true;
    document.body.classList.add('playing');
    cinema.className = 'liveMode';
    cinema.innerHTML =
      '<iframe id="liveFrame" src="live.html" title="Live TV" allow="autoplay; fullscreen" tabindex="-1"></iframe><div class="liveBar">' +
      tool('ch:exit', 'back', 'Back to channels') +
      '<div><b>' +
      esc(x.name) +
      '</b><small id="liveStatus" role="status">Connecting…</small></div>' +
      btn('ch:star', favorites().includes(x.id) ? '★' : '☆', 'round', 'Toggle favourite') +
      tool('ch:prev', 'prev', 'Previous channel') +
      tool('ch:toggle', 'pause', 'Pause') +
      tool('ch:next', 'next', 'Next channel') +
      tool('ch:mute', 'volume', 'Mute') +
      (mobile ? tool('ch:expand', 'expand', 'Full screen') : '') +
      tool('ch:retry', 'refresh', 'Retry stream') +
      '</div>';
    const frame = $('#liveFrame');
    frame.onload = () => {
      if (s === state) send('open', { urls: x.urls, lite: profile.low, native: tv });
    };
    cinema.onpointermove = wake;
    cinema.onclick = (e) => {
      if (!e.target.closest('button')) wake();
    };
    focusAt($('[data-act="ch:toggle"]'), true);
    wake();
  }
  function wake() {
    const s = state;
    if (!s) return;
    cinema.classList.remove('sleep');
    clearTimeout(s.timer);
    s.timer = setTimeout(() => {
      if (s === state && s.playing && !s.paused) cinema.classList.add('sleep');
    }, 3600);
  }
  function send(cmd, data = {}) {
    $('#liveFrame')?.contentWindow?.postMessage({ type: 'iptv', cmd, ...data }, location.origin);
  }
  window.addEventListener('message', (e) => {
    const s = state;
    if (
      !s ||
      e.origin !== location.origin ||
      e.source !== $('#liveFrame')?.contentWindow ||
      e.data?.type !== 'liveStatus'
    )
      return;
    const m = e.data;
    if (m.playing && !s.recorded && profile.remember) {
      s.recorded = true;
      profile.lastChannels = [s.x.id, ...(profile.lastChannels || []).filter((k) => k !== s.x.id)].slice(
        0,
        20,
      );
      persist();
    }
    if (m.status) $('#liveStatus').textContent = String(m.status).slice(0, 105);
    if (m.paused != null) s.paused = !!m.paused;
    if (m.muted != null) s.muted = !!m.muted;
    s.playing = !!m.playing;
    $('[data-act="ch:toggle"]').innerHTML = icon(s.paused ? 'play' : 'pause');
    $('[data-act="ch:mute"]').innerHTML = icon(s.muted ? 'mute' : 'volume');
    wake();
  });
  let returningFromPlayer = false;
  function close(redraw = true) {
    if (!state) return;
    const { timer, prior } = state;
    clearTimeout(timer);
    state = null;
    cinema.onpointermove = cinema.onclick = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (mobile) {
      try {
        screen.orientation?.unlock?.();
      } catch {}
    }
    cinema.replaceChildren();
    cinema.className = '';
    root.inert = false;
    document.body.classList.remove('playing');
    if (redraw) {
      if (page === 'iptv') paint();
      if (page === 'search') Library.refreshIPTV();
      if (page === 'home') refreshHomeShelf();
      const id = prior?.closest('.stationWrap')?.dataset.channel;
      const target = id && positions.has(id) ? 'ch:watch' + positions.get(id) : prior?.dataset.act;
      const back = [...root.querySelectorAll('button')].find((b) => b.dataset.act === target);
      // Back restores the card, but does not start a fresh countdown until the user moves.
      returningFromPlayer = true;
      try {
        if (back || $('.station')) place(back || $('.station'));
        else focusAt($('#homeIptvShelf button'), true);
      } finally {
        returningFromPlayer = false;
      }
    }
  }
  function control(cmd) {
    if (!state) return;
    wake();
    const x = state.x;
    if (cmd === 'exit') return close();
    if (cmd === 'expand') {
      const entering = !document.fullscreenElement;
      const promise = entering ? cinema.requestFullscreen?.() : document.exitFullscreen?.();
      if (mobile) {
        if (entering) {
          promise?.then?.(() => screen.orientation?.lock?.('landscape')?.catch?.(() => {})).catch(() => {});
          if (!promise) screen.orientation?.lock?.('landscape')?.catch?.(() => {});
        } else {
          try {
            screen.orientation?.unlock?.();
          } catch {}
        }
      } else promise?.catch(() => {});
      return;
    }
    if (cmd === 'next' || cmd === 'prev') {
      const candidates = shown.filter((a) => a.urls.length);
      const i = candidates.findIndex((a) => a.id === x.id);
      const prior = state.prior;
      if (candidates.length) {
        launch(candidates[(i + (cmd === 'next' ? 1 : -1) + candidates.length) % candidates.length]);
        state.prior = prior;
      }
      return;
    }
    if (cmd === 'star') {
      const added = toggleFav(x);
      $('[data-act="ch:star"]').textContent = added ? '★' : '☆';
      return;
    }
    if (cmd === 'toggle') cmd = state.paused ? 'play' : 'pause';
    send(cmd);
  }
  function action(v) {
    if (v === 'refresh') return update();
    if (v.startsWith('home')) {
      shown = homePicks(10);
      return launch(shown.find((x) => encodeURIComponent(x.id) === v.slice(4)));
    }
    if (v === 'telugu') return openTelugu();
    if (v.startsWith('group')) {
      stopPreview();
      const def = groupDefs[+v.slice(5)];
      if (def) category = def.key;
      selectedGenre = '';
      counts = labels.map(() => per);
      paint();
      return;
    }
    if (v.startsWith('genre')) {
      const idx = +v.slice(5);
      selectedGenre = idx === 0 ? '' : genreList[idx - 1] || '';
      counts = labels.map(() => per);
      paint();
      return;
    }
    if (v.startsWith('fav')) {
      const x = all[+v.slice(3)];
      const added = toggleFav(x);
      notify(added ? 'Added ' + x.name + ' to Favourites' : 'Removed ' + x.name + ' from Favourites');
      if (page === 'iptv') paint();
      if (page === 'search') Library.refreshIPTV();
      return;
    }
    if (v.startsWith('watch')) {
      const x = all[+v.slice(5)];
      if (page === 'search' && typeof query === 'string') {
        remember(query);
        drawRecent();
        const found = find(query, all.length).items.filter((a) => a.urls.length);
        if (found.length) shown = found;
      }
      return launch(x);
    }
    if (v.startsWith('more')) {
      const g = +v.slice(4),
        ordered = sortFavFirst(
          shown.filter((x) => x.g === g),
          new Set(favorites()),
        ),
        first = ordered[counts[g]];
      counts[g] += per;
      paint();
      place($('[data-act="ch:watch' + all.indexOf(first) + '"]'));
      return;
    }
    control(v);
  }
  function key(e) {
    if (e.key === 'Enter' && cinema.classList.contains('sleep')) {
      e.preventDefault();
      wake();
      focusAt($('[data-act="ch:toggle"]'), true);
      return true;
    }
    wake();
    const cmd = { ' ': 'toggle', MediaPlayPause: 'toggle', ArrowUp: 'prev', ArrowDown: 'next' }[e.key];
    if (cmd) {
      e.preventDefault();
      control(cmd);
      return true;
    }
    return false;
  }
  document.addEventListener('focusin', (e) => {
    if (!tv) return;
    const b = e.target?.closest?.('button[data-act^="ch:watch"]');
    if (b && !returningFromPlayer) schedulePreview(b);
    else stopPreview();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopPreview();
  });
  document.addEventListener(
    'error',
    (e) => {
      if (e.target?.closest?.('.stationArt')) e.target.remove();
    },
    true,
  );
  return {
    mount,
    layout,
    search,
    action,
    active: () => !!state,
    control,
    key,
    parse,
    join,
    ensureLoaded,
    loadHome,
    find,
    cardHTML,
    openWithQuery,
    openTelugu,
    homeShelfHTML,
    refreshHomeShelf,
    stopPreview,
    favorites,
    isBusy: () => busy,
    loadedCount: () => all.length,
  };
})();
