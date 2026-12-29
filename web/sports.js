'use strict';
const Sports = (() => {
  const ALLOWED_EMBED_HOSTS = new Set([
    'streamer.st',
    'play.aurasportsplayer.cfd',
    'streamfree.top',
    'strmfree.st',
  ]);
  const ALLOWED_IMG_HOSTS = new Set([
    'static.ppvservices.st',
    'thumbs.poocloud.in',
    'a.espncdn.com',
    'test-pics.pages.dev',
    'api.bigballsdata.com',
    'streamfree.top',
  ]);
  const INDIA_RE =
    /\b(india|ind|mumbai indians|mi|chennai super kings|csk|royal challengers|rcb|sunrisers|srh|kolkata knight riders|kkr|delhi capitals|rajasthan royals|punjab kings|lucknow super giants|gujarat titans|ipl|wpl|bcci|ranji|syed mushtaq|vijay hazare|duleep)\b/i;
  const tabDefs = [
    { key: 'india', label: 'India Cricket' },
    { key: 'cricket', label: 'Cricket' },
    { key: 'live', label: 'Live Now' },
    { key: 'football', label: 'Football' },
    { key: 'basketball', label: 'Basketball' },
    { key: 'hockey', label: 'Hockey' },
    { key: 'nfl', label: 'American Football' },
    { key: 'tennis', label: 'Tennis' },
    { key: 'combat', label: 'Combat' },
    { key: '247', label: '24/7' },
    { key: 'all', label: 'All' },
  ];
  let events = [],
    scores = [],
    sourceStatus = [],
    category = 'india',
    term = '',
    busy = false,
    last = 0,
    run = 0,
    state = null;

  function safeUrl(raw, hostSet) {
    try {
      const u = new URL(String(raw || ''));
      if (u.protocol !== 'https:' || u.username || u.password) return '';
      if (hostSet && !hostSet.has(u.hostname.toLowerCase())) return '';
      return u.href;
    } catch {
      return '';
    }
  }
  const safeEmbed = (raw) => safeUrl(raw, ALLOWED_EMBED_HOSTS);
  const safeImg = (raw) => safeUrl(raw, ALLOWED_IMG_HOSTS);
  function normalizeCat(raw) {
    const c = String(raw || '').toLowerCase();
    if (/cricket|ipl|wpl|bbl|psl|t20|odi|test/.test(c)) return 'cricket';
    if (/24\/7|channel/.test(c)) return '247';
    if (/american football|\bnfl\b|\bcfb\b|\bncaa\b/.test(c)) return 'nfl';
    if (/soccer|football|\bepl\b|fifa|premier|la liga|serie a|bundesliga|champions|mls/.test(c))
      return 'football';
    if (/basket|\bnba\b|\bwnba\b/.test(c)) return 'basketball';
    if (/hockey|\bnhl\b/.test(c)) return 'hockey';
    if (/tennis|\batp\b|\bwta\b/.test(c)) return 'tennis';
    if (/combat|wrestl|ufc|mma|box|dart|fight/.test(c)) return 'combat';
    return 'other';
  }
  function isIndiaMatch(text) {
    return INDIA_RE.test(String(text || ''));
  }
  function formatTime(ms) {
    if (!ms || !Number.isFinite(ms)) return '';
    try {
      return new Date(ms).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        timeZoneName: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  }
  async function getJSON(url, opts = {}, timeoutMs = 11000) {
    const ctl = new AbortController(),
      timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(url, {
        credentials: 'omit',
        cache: 'no-store',
        signal: ctl.signal,
        ...opts,
      });
      if (!r.ok) throw Error('HTTP ' + r.status);
      return await r.json();
    } finally {
      clearTimeout(timer);
    }
  }
  async function loadPPV() {
    let data = null;
    try {
      data = await getJSON('https://api.ppv.st/api/streams', {}, 10000);
    } catch {
      try {
        const ping = await getJSON('https://api.ppv.st/api/ping', {}, 6000);
        for (const dom of ping?.domains || []) {
          try {
            if (!/^[a-z0-9.-]+$/i.test(dom)) continue;
            data = await getJSON('https://' + dom + '/api/streams', {}, 9000);
            if (data?.streams) break;
          } catch {}
        }
      } catch {}
    }
    if (!data?.streams) throw Error('PPV unavailable');
    const now = Date.now(),
      out = [];
    for (const grp of data.streams) {
      for (const s of grp.streams || []) {
        const embed = safeEmbed(s.iframe);
        const startMs = s.starts_at ? s.starts_at * 1000 : 0;
        const endMs = s.ends_at ? s.ends_at * 1000 : 0;
        const always = s.always_live === 1;
        const isLive = always || (startMs && startMs <= now && (!endMs || endMs >= now));
        const cat =
          always && grp.category === '24/7 Streams' ? '247' : normalizeCat(s.category_name || grp.category);
        const label = String(s.name || 'Live event').slice(0, 140);
        const india = cat === 'cricket' && isIndiaMatch(label + ' ' + (s.tag || ''));
        out.push({
          id: 'ppv:' + (s.id || s.uri_name || label),
          title: label,
          league: String(s.category_name || grp.category || s.tag || '').slice(0, 60),
          cat,
          source: 'PPV',
          status: always ? '24/7' : isLive ? 'live' : startMs > now ? 'upcoming' : 'recent',
          startMs,
          poster: safeImg(s.poster),
          india,
          sources: embed ? [{ label: s.tag || 'Main', url: embed }] : [],
        });
      }
    }
    return out;
  }
  async function loadAURA() {
    let data = null;
    for (const url of ['https://aurasports.live/api/schedule', 'https://aurasports.xyz/api/schedule']) {
      try {
        data = await getJSON(url, {}, 10000);
        if (Array.isArray(data) || Array.isArray(data?.schedule)) break;
      } catch {}
    }
    const groups = Array.isArray(data) ? data : data?.categories || [];
    if (!groups.length && !Array.isArray(data?.schedule)) throw Error('AURA unavailable');
    const list = groups.length ? groups : [{ category_name: 'sports', schedule: data.schedule }];
    const out = [];
    for (const grp of list) {
      for (const m of grp.schedule || []) {
        const embed = safeEmbed(m.iframeUrl);
        const cat = normalizeCat(m.category || grp.category_name || m.league_name);
        const title = String(m.title || 'Live match').slice(0, 140);
        const startMs = Number(m.date) || (m.date_iso ? Date.parse(m.date_iso) : 0);
        const st = String(m.status || '').toLowerCase();
        const status = /live|in.?progress/.test(st)
          ? 'live'
          : /sched|upcoming/.test(st)
            ? 'upcoming'
            : /final|finish|ended/.test(st)
              ? 'final'
              : 'upcoming';
        const sources = [];
        if (embed) sources.push({ label: 'AURA HD', url: embed });
        if (Array.isArray(m.sources)) {
          for (const extra of m.sources) {
            const u = safeEmbed(extra?.iframeUrl || extra?.url);
            if (u && !sources.some((x) => x.url === u))
              sources.push({ label: String(extra?.name || extra?.quality || 'Backup').slice(0, 32), url: u });
          }
        }
        out.push({
          id: 'aura:' + (m.id || m.match_id || title),
          title,
          league: String(m.league_name || grp.category_name || '')
            .toUpperCase()
            .slice(0, 50),
          cat,
          source: 'AURA',
          status,
          startMs,
          poster: safeImg(m.thumbnail) || safeImg(m.league_icon),
          india: cat === 'cricket' && isIndiaMatch(title + ' ' + (m.league_name || '')),
          sources,
        });
      }
    }
    return out;
  }
  async function loadStreamFree() {
    const data = await getJSON('https://streamfree.top/api/v1/streams', {}, 8000);
    const rows = Array.isArray(data?.streams) ? data.streams : [];
    return rows.map((s) => {
      const cat = normalizeCat(s.category || s.league);
      const sources = [];
      const main = safeEmbed(s.iframe);
      if (main) sources.push({ label: 'Main', url: main });
      for (const extra of s.additional_sources || []) {
        const u = safeEmbed(extra?.url);
        if (u && !sources.some((x) => x.url === u)) {
          sources.push({
            label: String(extra.quality || 'Alt') + (extra.live ? '' : ' (pending)'),
            url: u,
          });
        }
      }
      const title = String(s.name || 'Live stream').slice(0, 140);
      return {
        id: 'sf:' + (s.stream_key || title),
        title,
        league: String(s.league || s.category || '').slice(0, 60),
        cat,
        source: 'StreamFree',
        status: 'live',
        startMs: s.match_timestamp ? s.match_timestamp * 1000 : 0,
        poster: safeImg(s.thumbnail_url),
        india: cat === 'cricket' && isIndiaMatch(title + ' ' + (s.league || '')),
        sources,
      };
    });
  }
  async function loadCricketScores() {
    if (typeof CRICKET_KEY !== 'string' || !CRICKET_KEY) throw Error('No cricket key');
    const data = await getJSON(
      'https://api.bigballsdata.com/v1/matches?sport=cricket&limit=50',
      { headers: { Authorization: 'Bearer ' + CRICKET_KEY, Accept: 'application/json' } },
      10000,
    );
    const rows = Array.isArray(data?.data) ? data.data : [];
    return rows.map((m) => {
      const home = String(m.home?.name || 'TBA');
      const away = String(m.away?.name || 'TBA');
      const homeShort = String(m.home?.short_name || home.slice(0, 3).toUpperCase());
      const awayShort = String(m.away?.short_name || away.slice(0, 3).toUpperCase());
      const title = home + ' vs ' + away;
      const league = String(m.league || 'Cricket');
      const st = String(m.status || '').toLowerCase();
      const status = st === 'live' ? 'live' : st === 'scheduled' ? 'upcoming' : 'final';
      return {
        id: 'bbs:' + (m.id || title),
        title,
        league,
        cat: 'cricket',
        source: 'Cricket API',
        status,
        startMs: m.kickoff_utc ? Date.parse(m.kickoff_utc) : 0,
        home: { name: home, short: homeShort, logo: safeImg(m.home?.logo_url), score: m.score?.home },
        away: { name: away, short: awayShort, logo: safeImg(m.away?.logo_url), score: m.score?.away },
        india: isIndiaMatch(title + ' ' + league),
      };
    });
  }
  function findMatchingStream(scoreItem) {
    const words = (s) =>
      String(s || '')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3 && !['the', 'and', 'cricket', 'team', 'club', 'xi'].includes(w));
    const hw = words(scoreItem.home.name),
      aw = words(scoreItem.away.name);
    return (
      events.find((e) => {
        if (!e.sources.length) return false;
        const t = e.title.toLowerCase();
        return hw.some((w) => t.includes(w)) && aw.some((w) => t.includes(w));
      }) || null
    );
  }
  const layout = () =>
    '<div class="tvheading"><div><span class="kicker">LIVE &amp; SCORES</span><h1>Sports</h1></div><div class="chSearch">' +
    icon('search') +
    '<input id="sportsSearch" type="search" placeholder="Search teams, leagues or India" aria-label="Search sports" maxlength="70">' +
    tool('sp:refresh', 'refresh', 'Refresh sports') +
    '</div></div><div id="sportsGroups" class="chips"></div><div id="sportsStatusBar" class="sportsMeta" role="status"></div><div id="sportsContent"></div>';

  let tick = 0,
    checking = false;
  async function refreshScores() {
    if (page !== 'sports' || state || document.hidden || overlay || busy || checking || !CRICKET_KEY) return;
    checking = true;
    try {
      const latest = await loadCricketScores();
      if (page === 'sports' && !state && !overlay && JSON.stringify(latest) !== JSON.stringify(scores)) {
        scores = latest;
        paint();
      }
    } catch {
    } finally {
      checking = false;
    }
  }
  function stopClock() {
    clearInterval(tick);
    tick = 0;
  }
  function mount() {
    stopClock();
    if (CRICKET_KEY) tick = setInterval(refreshScores, profile.low ? 60000 : 30000);
    term = '';
    category = 'india';
    paint();
    if (tv) focusAt($('#sportsGroups .chosen'), true);
    if ((!events.length && !scores.length) || Date.now() - last > 90000) update();
  }
  async function update() {
    if (busy) return;
    busy = true;
    const id = ++run;
    if (page === 'sports') paint();
    const res = await Promise.allSettled([loadPPV(), loadAURA(), loadStreamFree(), loadCricketScores()]);
    if (run !== id) return;
    busy = false;
    const names = ['PPV', 'AURA', 'StreamFree', 'Cricket API'];
    const merged = [];
    sourceStatus = [];
    res.forEach((r, idx) => {
      if (r.status === 'fulfilled') {
        if (idx === 3) scores = r.value;
        else merged.push(...r.value);
        sourceStatus.push({ name: names[idx], ok: true, count: r.value.length });
      } else {
        sourceStatus.push({ name: names[idx], ok: false, count: 0 });
      }
    });
    if (res.slice(0, 3).some((r) => r.status === 'fulfilled')) events = merged;
    if (merged.length || scores.length) last = Date.now();
    if (page === 'sports') paint();
  }
  function filterEvents(cat) {
    const rank = { live: 0, '24/7': 1, upcoming: 2, recent: 3, final: 4 };
    const q = term.trim().toLowerCase();
    return events
      .filter((e) => {
        if (cat === 'india' && !e.india) return false;
        else if (cat === 'live' && e.status !== 'live' && e.status !== '24/7') return false;
        else if (!['india', 'live', 'all'].includes(cat) && e.cat !== cat) return false;
        if (q && !(e.title + ' ' + e.league + ' ' + e.source + ' ' + e.cat).toLowerCase().includes(q))
          return false;
        return true;
      })
      .sort(
        (a, b) =>
          (rank[a.status] ?? 9) - (rank[b.status] ?? 9) ||
          Number(b.india) - Number(a.india) ||
          Number(!a.sources.length) - Number(!b.sources.length) ||
          (a.startMs || 9e15) - (b.startMs || 9e15),
      );
  }
  function filterScores(cat) {
    if (!['india', 'cricket', 'live', 'all'].includes(cat)) return [];
    const rank = { live: 0, upcoming: 1, final: 2 };
    const q = term.trim().toLowerCase();
    return scores
      .filter((m) => {
        if (cat === 'india' && !m.india) return false;
        if (cat === 'live' && m.status !== 'live') return false;
        if (q && !(m.title + ' ' + m.league).toLowerCase().includes(q)) return false;
        return true;
      })
      .sort(
        (a, b) =>
          (rank[a.status] ?? 9) - (rank[b.status] ?? 9) ||
          Number(b.india) - Number(a.india) ||
          (a.status === 'upcoming' ? 1 : -1) * ((a.startMs || 0) - (b.startMs || 0)),
      );
  }
  function scoreCardHTML(m) {
    const matchStream = findMatchingStream(m);
    const hasScore = m.home.score != null || m.away.score != null;
    const cls = m.status === 'live' ? 'live' : m.status === 'upcoming' ? 'upcoming' : 'final';
    const act = matchStream ? 'sp:watch:' + esc(matchStream.id) : 'sp:score:' + esc(m.id);
    return (
      '<button type="button" data-act="' +
      act +
      '" class="scoreCard' +
      (m.india ? ' isIndia' : '') +
      '">' +
      '<div class="scoreTop"><span class="spBadge ' +
      cls +
      '">' +
      (m.status === 'live' ? '● LIVE' : m.status === 'upcoming' ? 'UPCOMING' : 'FINAL') +
      '</span><small>' +
      esc((m.india ? 'IN · ' : '') + m.league) +
      '</small></div>' +
      '<div class="scoreTeams">' +
      '<div>' +
      (m.home.logo ? '<img loading="lazy" alt="" src="' + esc(m.home.logo) + '">' : '') +
      '<b>' +
      esc(m.home.name) +
      '</b>' +
      (hasScore ? '<strong>' + esc(m.home.score ?? '-') + '</strong>' : '') +
      '</div>' +
      '<div>' +
      (m.away.logo ? '<img loading="lazy" alt="" src="' + esc(m.away.logo) + '">' : '') +
      '<b>' +
      esc(m.away.name) +
      '</b>' +
      (hasScore ? '<strong>' + esc(m.away.score ?? '-') + '</strong>' : '') +
      '</div>' +
      '</div>' +
      '<div class="scoreFoot"><small>' +
      esc(formatTime(m.startMs)) +
      '</small>' +
      (matchStream ? '<em class="watchNow">Watch Live ▶</em>' : '<em>Match info</em>') +
      '</div></button>'
    );
  }
  function eventCardHTML(e) {
    const cls =
      e.status === 'live'
        ? 'live'
        : e.status === '24/7'
          ? 'always'
          : e.status === 'upcoming'
            ? 'upcoming'
            : 'final';
    const badgeText =
      e.status === 'live'
        ? '● LIVE'
        : e.status === '24/7'
          ? '24/7'
          : e.status === 'upcoming'
            ? 'UPCOMING'
            : 'REPLAY';
    return (
      '<button type="button" data-act="sp:watch:' +
      esc(e.id) +
      '" class="sportCard' +
      (e.india ? ' isIndia' : '') +
      (e.sources.length ? '' : ' blocked') +
      '">' +
      '<span class="sportArt">' +
      (e.poster
        ? '<img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="' +
          esc(e.poster) +
          '">'
        : '<span>' + esc(e.league || e.cat.toUpperCase()) + '</span>') +
      '<em class="spBadge ' +
      cls +
      '">' +
      badgeText +
      '</em>' +
      '<i class="spSource">' +
      esc(e.source) +
      (e.sources.length > 1 ? ' · ' + e.sources.length + ' feeds' : '') +
      '</i></span>' +
      '<b>' +
      esc(e.title) +
      '</b><small>' +
      esc(
        [e.india ? 'India' : '', e.league, e.startMs ? formatTime(e.startMs) : '']
          .filter(Boolean)
          .join(' · '),
      ) +
      '</small></button>'
    );
  }
  function paint() {
    const groupsEl = $('#sportsGroups'),
      contentEl = $('#sportsContent'),
      statusEl = $('#sportsStatusBar');
    if (!groupsEl || !contentEl) return;
    const was = document.activeElement?.dataset.act;
    groupsEl.innerHTML = tabDefs
      .map((t) => btn('sp:cat:' + t.key, esc(t.label), 'chip ' + (category === t.key ? 'chosen' : '')))
      .join('');
    if (statusEl) {
      statusEl.innerHTML = busy
        ? '<span>Loading live sports &amp; cricket scores…</span>'
        : sourceStatus
            .map(
              (s) =>
                '<span class="spStat ' +
                (s.ok ? 'ok' : 'down') +
                '">' +
                esc(s.name + (s.ok ? ' · ' + s.count : ' · offline')) +
                '</span>',
            )
            .join('');
    }
    const evList = filterEvents(category);
    const scList = filterScores(category);
    const crichdBar =
      category === 'india' || category === 'cricket'
        ? '<div class="cricketBanner"><div><b>India Cricket Live</b><small>Scores from Cricket API · streams from PPV, AURA &amp; StreamFree</small></div>' +
          outside('https://crichd.es/cricket', 'Open CricHD Cricket') +
          '</div>'
        : '';
    let html = '';
    if (scList.length) {
      html +=
        '<section><h2>' +
        (category === 'india' ? 'India Cricket Scoreboard' : 'Cricket Scores') +
        ' <small>' +
        scList.length +
        '</small></h2><div class="scoreGrid">' +
        scList.slice(0, 24).map(scoreCardHTML).join('') +
        '</div></section>';
    }
    if (evList.length) {
      html +=
        '<section><h2>' +
        (category === 'live' ? 'Live Streams' : 'Matches &amp; Channels') +
        ' <small>' +
        evList.length +
        '</small></h2><div class="spGrid">' +
        evList.slice(0, 72).map(eventCardHTML).join('') +
        '</div></section>';
    }
    if (!scList.length && !evList.length) {
      html += busy
        ? '<div class="pulse"></div>'
        : '<p class="empty">' +
          (category === 'india'
            ? 'No India cricket matches listed right now. Choose Cricket for other matches.'
            : 'No matching sports events right now. Tap refresh to check again.') +
          '</p>';
    }
    contentEl.innerHTML = html + crichdBar;
    if (!state && !overlay && was?.startsWith('sp:')) {
      const node = [...root.querySelectorAll('[data-act]')].find((b) => b.dataset.act === was);
      focusAt(node || $('#sportsGroups .chosen'), true);
    }
  }
  function search(v) {
    term = String(v || '');
    paint();
  }
  function launch(ev, sourceIndex = 0) {
    const src = ev?.sources?.[sourceIndex];
    if (!src?.url) return notify('No embed stream available for this event yet.');
    const prior = state?.prior || document.activeElement;
    if (state) close(false);
    const s = (state = { ev, sourceIndex, prior });
    root.inert = true;
    document.body.classList.add('playing');
    cinema.className = 'sportsMode';
    const feedButtons =
      ev.sources.length > 1
        ? '<div class="spFeeds">' +
          ev.sources
            .map((f, i) =>
              btn('sp:feed:' + i, esc(f.label), 'spFeedBtn' + (i === sourceIndex ? ' active' : '')),
            )
            .join('') +
          '</div>'
        : '';
    cinema.innerHTML =
      '<div class="spScreen"><iframe id="sportsFrame" title="' +
      esc(ev.title) +
      '" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" src="' +
      esc(src.url) +
      '"></iframe><div class="spBar">' +
      tool('sp:exit', 'back', 'Back to Sports') +
      '<div class="spBarTitle"><b>' +
      esc(ev.title) +
      '</b><small>' +
      esc(ev.source + ' · ' + src.label) +
      '</small></div>' +
      (tv ? btn('sp:focus', 'Player controls', 'spFeedBtn') : '') +
      feedButtons +
      tool('sp:reload', 'refresh', 'Reload stream') +
      tool('sp:expand', 'expand', 'Full screen') +
      '</div></div>';
    if (tv) focusAt($('[data-act="sp:exit"]'), true);
  }
  function close(redraw = true) {
    if (!state) return;
    const prior = state.prior;
    state = null;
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
      const target = prior?.isConnected
        ? prior
        : [...root.querySelectorAll('.sportCard')].find((b) => b.dataset.act === prior?.dataset.act);
      focusAt(target || $('#sportsGroups .chosen'), true);
    }
  }
  function expand() {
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
    } else promise?.catch?.(() => {});
  }
  function action(v) {
    if (v === 'refresh') return update();
    if (v === 'focus' && state) return $('#sportsFrame')?.focus();
    if (v === 'exit') return close();
    if (v === 'expand') return expand();
    if (v === 'reload' && state) return launch(state.ev, state.sourceIndex);
    if (v.startsWith('feed:') && state) return launch(state.ev, Number(v.slice(5)));
    if (v.startsWith('cat:')) {
      category = v.slice(4);
      paint();
      return;
    }
    if (v.startsWith('watch:')) {
      const id = v.slice(6);
      const ev = events.find((e) => e.id === id);
      return launch(ev, 0);
    }
    if (v.startsWith('score:')) {
      const id = v.slice(6);
      const m = scores.find((x) => x.id === id);
      if (!m) return;
      openLayer(
        'credits',
        '<h2>' +
          esc(m.title) +
          '</h2><p>' +
          esc(m.league + (m.startMs ? ' · ' + formatTime(m.startMs) : '')) +
          '</p>' +
          (m.home.score != null || m.away.score != null
            ? '<p><b>' +
              esc(m.home.name + ': ' + (m.home.score ?? '-')) +
              '</b><br><b>' +
              esc(m.away.name + ': ' + (m.away.score ?? '-')) +
              '</b></p>'
            : '<p>No live stream matched automatically yet.</p>') +
          '<div class="actions">' +
          outside('https://crichd.es/cricket', 'Check CricHD Cricket') +
          pill('close', 'Close', '', 'primary') +
          '</div>',
      );
    }
  }
  document.addEventListener(
    'error',
    (e) => {
      if (e.target?.closest?.('.sportArt,.scoreTeams')) e.target.remove();
    },
    true,
  );
  return {
    layout,
    mount,
    stopClock,
    update,
    search,
    action,
    active: () => !!state,
    close,
    isIndiaMatch,
    normalizeCat,
    safeEmbed,
  };
})();
