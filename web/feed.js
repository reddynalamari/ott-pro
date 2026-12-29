'use strict';
// Only public title metadata is cached. Profiles and API credentials never go to the ratings service.
const Feed = (() => {
  const DAY = 86400000,
    TTL = DAY,
    maxEntries = 500;
  let epoch = 0,
    lastAt = 0,
    status = '',
    running = false,
    featured = -1,
    busyRatings = new Map(),
    trending = [];
  let dirty = false,
    hiddenAt = 0;
  const checkedAt = new Map();
  const checkable = (m) => Date.now() - (checkedAt.get(m.id) || 0) > 600000;
  const read = (key, def) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? def;
    } catch {
      return def;
    }
  };
  const write = (key, data) => {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {}
  };
  const notes = read('ott.metadata.3', {});
  const date = (ms = Date.now()) => new Date(ms + 19800000).toISOString().slice(0, 10);
  const byDate = (a, b) =>
    (b.date || b.year || '').localeCompare(a.date || a.year || '') || (b.imdb || 0) - (a.imdb || 0);
  const byIMDb = (a, b) =>
    (b.imdb || 0) - (a.imdb || 0) || (b.imdbVotes || 0) - (a.imdbVotes || 0) || byDate(a, b);
  const validIMDb = (x) => /^tt\d{5,12}$/.test(x);
  const imagePath = (x) => typeof x === 'string' && /^\/[a-zA-Z0-9_-]+\.(jpg|png)$/.test(x);
  const enabled = () => read('ottpro.offline', 0) !== 1;
  const available = (m) => !m.date || m.date <= date();
  function rank(items) {
    const today = Date.now();
    const score = (m) => {
      const lang = profile.langs.indexOf(m.lang);
      const age = m.date ? Math.max(0, (today - Date.parse(m.date)) / DAY) : 1000;
      const n = m.imdb ? m.imdbVotes : m.votes;
      const weight = Math.max(0, Number(n) || 0) / (Math.max(0, Number(n) || 0) + (m.imdb ? 200 : 35));
      const rating = (m.imdb || m.score || 6) * weight + 6 * (1 - weight);
      return (
        (lang < 0 ? 0 : 36 - lang * 4) +
        profile.genres.filter((g) => matchesGenre(m, g)).length * 4 +
        (profile.kind === type(m) ? 10 : 0) +
        Math.exp(-age / 180) * 30 +
        rating * 6 +
        (m.imdb ? 3 : 0) +
        Math.min(6, Math.log1p(m.popularity || 0)) +
        (m.back || original.has(m.id) ? 5 : 0)
      );
    };
    const scores = new Map(items.map((m) => [m.id, score(m)]));
    return items.sort((a, b) => scores.get(b.id) - scores.get(a.id) || byDate(a, b));
  }
  function decorate(m) {
    const n = notes[m.id];
    if (!n) return m;
    if (validIMDb(n.imdbId)) m.imdbId = n.imdbId;
    if (n.imdb > 0 && n.imdb <= 10 && Number.isFinite(n.imdb)) {
      m.imdb = n.imdb;
      m.imdbVotes = n.imdbVotes;
    }
    if (imagePath(n.logo)) m.liveLogo = n.logo;
    return m;
  }
  function saveNotes() {
    const ids = Object.keys(notes).sort((a, b) => notes[b].at - notes[a].at);
    for (const k of ids.slice(maxEntries)) delete notes[k];
    write('ott.metadata.3', notes);
  }
  function rememberId(m, extra) {
    const id = extra.external_ids?.imdb_id || extra.imdb_id;
    const logo = extra.images?.logos?.find(
      (x) => imagePath(x.file_path) && x.file_path.endsWith('.png'),
    )?.file_path;
    const n = (notes[m.id] ??= {});
    if (validIMDb(id)) n.imdbId = id;
    if (logo) n.logo = logo;
    n.at = Date.now();
    if (extra.images) n.logoAt = n.at;
    decorate(m);
  }
  async function ratings(items, gen) {
    if (gen !== epoch || !sessionToken) return;
    const map = new Map();
    for (const m of items) {
      decorate(m);
      if (validIMDb(m.imdbId) && !(Date.now() - (notes[m.id]?.ratedAt || 0) < TTL)) map.set(m.imdbId, m);
    }
    if (!map.size) return;
    if (map.size > 6) {
      const all = [...map.values()],
        chunks = [];
      while (all.length) chunks.push(all.splice(0, 6));
      await pool(chunks, (chunk) => ratings(chunk, gen), 2);
      return;
    }
    const q = new URLSearchParams();
    for (const k of map.keys()) q.append('id', k);
    const ctrl = new AbortController(),
      timer = setTimeout(() => ctrl.abort(), 7400);
    pending.add(ctrl);
    try {
      const r = await fetch('https://api.agregarr.org/api/ratings?' + q, {
        signal: ctrl.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        cache: 'no-store',
      });
      if (!r.ok) return;
      const rows = await r.json();
      if (gen !== epoch || !Array.isArray(rows)) return;
      for (const row of rows) {
        const m = map.get(row?.imdbId);
        if (!m || !Number.isFinite(row.rating) || row.rating <= 0 || row.rating > 10) continue;
        const n = (notes[m.id] ??= {});
        Object.assign(n, {
          imdbId: m.imdbId,
          imdb: row.rating,
          imdbVotes: Number.isSafeInteger(row.votes) ? row.votes : 0,
          ratedAt: Date.now(),
          at: Date.now(),
        });
        decorate(m);
        const active = catalogue.get(m.id);
        if (active) decorate(active);
      }
      saveNotes();
    } catch {
    } finally {
      clearTimeout(timer);
      pending.delete(ctrl);
    }
  }
  async function pool(items, fn, limit = 4) {
    if (profile?.low) limit = Math.min(2, limit);
    const queue = items.slice();
    await Promise.all(
      Array.from({ length: Math.min(items.length, limit) }, async () => {
        while (queue.length) {
          try {
            await fn(queue.shift());
          } catch {}
        }
      }),
    );
  }
  async function enrich(items, gen = epoch, hero = false) {
    const list = uniqById(items)
      .filter((m) => /^[mt]\d+$/.test(m.id))
      .slice(0, 40);
    for (const m of list) checkedAt.set(m.id, Date.now());
    await pool(list, async (m) => {
      if (gen !== epoch || !sessionToken) return;
      decorate(m);
      const needsLogo =
        hero &&
        list.indexOf(m) < 7 &&
        !original.has(m.id) &&
        !m.liveLogo &&
        Date.now() - (notes[m.id]?.logoAt || 0) > 7 * DAY;
      if (validIMDb(m.imdbId) && !needsLogo) return;
      if (!busyRatings.has(m.id)) {
        const op = (
          needsLogo
            ? api(keyOf(m), {
                append_to_response: 'external_ids,images',
                include_image_language: 'en,null',
              })
            : api(keyOf(m) + '/external_ids')
        )
          .then((d) => {
            if (gen === epoch) rememberId(m, d);
          })
          .finally(() => {
            if (gen === epoch) busyRatings.delete(m.id);
          });
        busyRatings.set(m.id, op);
      }
      await busyRatings.get(m.id);
      decorate(m);
    });
    if (gen !== epoch) return;
    saveNotes();
    await ratings(list, gen);
    if (gen === epoch) paintRatings();
  }
  function paintRatings() {
    for (const el of $$('[data-score]')) {
      const m = catalogue.get(el.dataset.score);
      if (m) el.innerHTML = scoreLabel(m);
    }
  }
  async function details(m, d) {
    if (!sessionToken) return;
    rememberId(m, d);
    saveNotes();
    const gen = epoch;
    await ratings([m], gen);
    if (gen === epoch) paintRatings();
  }
  function setStatus(value) {
    status = value;
    const light = $('.signal');
    if (light) {
      light.classList.toggle('pending', running);
      light.classList.toggle('outage', /retry|Partial/.test(value));
    }
    const el = $('#feedText');
    if (el) el.textContent = value;
    const b = $('[data-act="refresh"]');
    if (b) {
      b.classList.toggle('spinning', running);
      b.setAttribute('aria-busy', String(running));
    }
  }
  function paint() {
    if (!profile || !['home', 'tv', 'movie', 'discover'].includes(page)) return;
    if (overlay || cinema.firstChild || scrollY > 100 || document.activeElement?.closest('.shelf')) {
      dirty = true;
      return;
    }
    dirty = false;
    if (page === 'discover') {
      discover();
      return;
    }
    const wasQuick = document.activeElement?.classList.contains('quickChoice');
    const active = document.activeElement?.dataset.act;
    const preserve =
      (paused || (tv && document.activeElement?.closest('.hero')) || active?.startsWith('slide:')) &&
      slides[slide]?.id;
    const keep = active && /^[a-zA-Z0-9:-]+$/.test(active);
    const holder = $('#feed');
    if (!holder) return;
    holder.innerHTML = homeContent();
    Experience.shelves();
    document.body.classList.toggle('subpage', !$('#feature'));
    const target = preserve ? slides.findIndex((m) => m.id === preserve) : 0;
    displaySlide(Math.max(0, target));
    if (tv && active === 'go:home' && $('#feature') && !Family.active()) focusAt($('[data-act=watch]'));
    else if (keep)
      focusAt(
        $((wasQuick ? '.familyQuick ' : '') + '[data-act="' + active + '"]') || $('[data-act="watch"]'),
        true,
      );
    else if (tv && document.activeElement === document.body) focusAt($('[data-act="watch"]'));
    setStatus(status);
  }
  function flush() {
    if (dirty && !overlay && !cinema.firstChild && scrollY <= 100) paint();
  }
  function clear() {
    ++epoch;
    busyRatings = new Map();
    status = '';
    running = false;
    dirty = false;
    lastAt = 0;
    trending = [];
    featured = -1;
  }
  function begin() {
    clear();
    if (!enabled() || !TMDB_CREDENTIAL) {
      setStatus('Offline collection');
      return;
    }
    sessionToken = TMDB_CREDENTIAL;
    featured = Number(profile.openCount || 0);
    profile.openCount = (featured + 1) % 100000;
    persist();
    if (Family.active()) {
      setStatus('Reviewed titles only');
      return;
    }
    const snap = read('ott.home.in.3.' + profile.langs.join(), null) || read('ott.home.in.3', null);
    if (snap?.langs === profile.langs.join() && Array.isArray(snap.items)) {
      live = snap.items
        .filter(
          (m) =>
            entry(m) &&
            m.ott === true &&
            /^[mt]\d+$/.test(m.id) &&
            typeof m.lang === 'string' &&
            typeof m.score === 'number',
        )
        .map(decorate);
      live.forEach((m) => catalogue.set(m.id, m));
    }
    setStatus('Refreshing releases…');
  }
  function select(picks) {
    if (featured < 0) return picks.slice(0, 5);
    const preferred = picks.filter((m) => (original.has(m.id) || imagePath(m.back)) && m.title && m.plot);
    const list = uniqById([...preferred, ...picks]).slice(0, 5);
    if (page === 'home' && list.length > 1) {
      const i = featured % list.length;
      return [...list.slice(i), ...list.slice(0, i)];
    }
    return list;
  }
  async function refresh(manual = false) {
    if (!sessionToken || !profile || running) return;
    const gen = ++epoch,
      langs = [...profile.langs],
      today = date(),
      recent = date(Date.now() - 180 * DAY);
    busyRatings = new Map();
    running = true;
    lastAt = Date.now();
    setStatus('Refreshing releases…');
    if (manual) {
      featured++;
      profile.openCount = (featured + 1) % 100000;
      persist();
    }
    if (Family.active()) {
      const owner = profile;
      await pool(
        owner.approved,
        async (m) => {
          if (gen !== epoch || profile !== owner) return;
          const details = await api(keyOf(m), { append_to_response: 'watch/providers' });
          if (gen !== epoch || profile !== owner) return;
          const providers = details['watch/providers']?.results?.IN;
          m.ott = ['free', 'ads', 'flatrate'].some((k) => providers?.[k]?.length > 0);
          m.availability = m.ott ? 'OTT' : 'OTT unconfirmed';
          catalogue.set(m.id, m);
        },
        2,
      );
      if (gen === epoch) {
        running = false;
        persist();
        setStatus('Reviewed titles only');
        paint();
      }
      return;
    }
    const jobs = [];
    for (const lg of langs) {
      for (const kind of ['movie', 'tv']) {
        const d = kind === 'movie' ? 'primary_release_date' : 'first_air_date';
        const params = {
          ...OTT_FILTER,
          include_adult: 'false',
          sort_by: 'popularity.desc',
          with_original_language: lg,
          [d + '.lte']: today,
        };
        jobs.push({ path: 'discover/' + kind, kind, params });
        if (kind === 'movie' || lg === langs[0])
          jobs.push({ path: 'discover/' + kind, kind, params: { ...params, [d + '.gte']: recent } });
      }
    }
    jobs.push({ path: 'trending/all/day', params: {} });
    let failures = 0;
    const groups = [];
    const firstPage = !live.length;
    await pool(
      jobs,
      async (job) => {
        if (gen !== epoch) return;
        try {
          const r = await api(job.path, job.params);
          if (gen !== epoch) return;
          const list = r.results
            .map((x) => normalize(x, job.kind || x.media_type))
            .filter((m) => m && available(m));
          if (job.kind) groups[jobs.indexOf(job)] = list.map(asOTT);
          else trending = list;
          if (job.kind) loadedPages[job.params.with_original_language] = 1;
          // Render the first language as soon as it arrives, without waiting for the rest.
          if (
            firstPage &&
            !live.length &&
            job.kind &&
            job.params.with_original_language === langs[0] &&
            list.length
          ) {
            live = groups[jobs.indexOf(job)].slice();
            live.forEach((x) => catalogue.set(x.id, x));
            paint();
          }
        } catch {
          failures++;
        }
      },
      5,
    );
    if (gen !== epoch) return;
    const found = uniqById(groups.flat());
    if (failures && found.length) found.push(...live.filter((m) => !found.some((x) => x.id === m.id)));
    if (found.length) {
      live = found;
      const known = new Map(live.map((x) => [x.id, x]));
      trending = trending.map((x) => known.get(x.id)).filter(Boolean);
      live.forEach((x) => catalogue.set(x.id, x));
      // Keep a bounded, public-only snapshot for the next cold launch.
      const snapKey = 'ott.home.in.3.' + langs.join();
      const keys = [
        snapKey,
        ...read('ott.snapshots', []).filter(
          (k) => typeof k === 'string' && k.startsWith('ott.home.in.3.') && k !== snapKey,
        ),
      ];
      for (const k of keys.slice(3))
        try {
          localStorage.removeItem(k);
        } catch {}
      write('ott.snapshots', keys.slice(0, 3));
      write(snapKey, { langs: langs.join(), items: live.slice(0, 225) });
      setStatus('Updating IMDb ratings…');
      paint();
      const picks = ranking(),
        eligible = picks.filter((m) => langs.includes(m.lang));
      const candidates = uniqById([
        ...picks.slice(0, 7),
        ...eligible.filter((m) => !isTV(m)).slice(0, 10),
        ...eligible.filter(isTV).slice(0, 6),
        ...eligible.slice().sort(byDate).slice(0, 7),
        ...trending.slice(0, 5),
      ]);
      await enrich(candidates.slice(0, profile?.low ? 8 : 24), gen, true);
      if (gen !== epoch) return;
    }
    running = false;
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setStatus(
      !found.length
        ? live.length
          ? 'Saved catalogue · retry'
          : 'Offline collection · retry'
        : (failures ? 'Partial update · ' : 'Updated ') + stamp,
    );
    paint();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (profile && !cinema.firstChild && hiddenAt && Date.now() - hiddenAt > 30000) refresh(true);
  });
  window.addEventListener('online', () => {
    if (profile && !cinema.firstChild) refresh();
  });
  document.addEventListener('scroll', flush, { passive: true });
  document.addEventListener('focusin', (e) => {
    if (dirty && !e.target.closest('.shelf')) requestAnimationFrame(flush);
  });
  return {
    begin,
    refresh,
    select,
    clear,
    flush,
    rank,
    decorate,
    details,
    enrich,
    byDate,
    byIMDb,
    available,
    enabled,
    checkable,
    get info() {
      return status;
    },
    get running() {
      return running;
    },
    get trending() {
      return trending;
    },
    get lastAt() {
      return lastAt;
    },
  };
})();
