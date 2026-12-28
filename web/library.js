'use strict';
const Library = (() => {
  const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const streaming = (x) => ['flatrate', 'free', 'ads'].some((k) => x?.[k]?.length);
  const badge = (m) =>
    '<em data-badge="' +
    esc(m.id) +
    '" class="availability ' +
    (m.availability === 'OTT' ? 'streaming' : '') +
    '">' +
    esc(m.availability || (m.ott ? 'OTT' : 'Checking…')) +
    '</em>';
  const norm = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/([aeiou])\1+/g, '$1')
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
  const match = (m, q) =>
    Math.max(
      ...[m.title, m.alternate]
        .map(norm)
        .map((t) =>
          !t || !q ? 0 : t === q ? 4 : t.startsWith(q) ? 3 : t.includes(q) && q.length >= 3 ? 1 : 0,
        ),
    );
  const image = (path, w = 'w300') =>
    /^\/[\w-]+\.(jpg|png)$/.test(path) ? 'https://image.tmdb.org/t/p/' + w + path : '';
  const fmt = (date) => (date ? releaseLabel({ date }) : '');
  let current = null,
    seasonSeq = 0,
    expandSearch = null,
    trailerState = null;

  function stopTrailer() {
    if (!trailerState) return;
    clearTimeout(trailerState.delay);
    clearInterval(trailerState.fade);
    trailerState.frame?.remove();
    trailerState.controls?.remove();
    $('.detailpic')?.classList.remove('hasTrailer');
    trailerState = null;
  }
  function ytCmd(frame, func, args = []) {
    try {
      frame?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube-nocookie.com',
      );
    } catch {}
  }
  function startTrailer(key, seq) {
    stopTrailer();
    if (!/^[\w-]{11}$/.test(key) || profile?.still || document.hidden || seq !== modalSeq) return;
    const hero = $('.detailpic');
    if (!hero) return;
    const s = (trailerState = { key, seq, muted: false, vol: 0, frame: null, controls: null });
    s.delay = setTimeout(() => {
      if (trailerState !== s || seq !== modalSeq || document.hidden || !$('.detailpic')) return;
      const frame = document.createElement('iframe');
      frame.className = 'detailTrailer';
      frame.title = 'Trailer preview';
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      frame.allow = 'autoplay; encrypted-media; picture-in-picture';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      const params = new URLSearchParams({
        autoplay: '1',
        mute: '1',
        enablejsapi: '1',
        controls: '0',
        rel: '0',
        modestbranding: '1',
        playsinline: '1',
        loop: '1',
        playlist: key,
        iv_load_policy: '3',
        origin: location.origin,
      });
      frame.src = 'https://www.youtube-nocookie.com/embed/' + key + '?' + params.toString();
      const controls = document.createElement('div');
      controls.className = 'trailerControls';
      controls.innerHTML =
        tool('lib:trailermute', 'volume', 'Mute or unmute trailer') +
        tool('lib:trailerstop', 'x', 'Close trailer');
      s.frame = frame;
      s.controls = controls;
      frame.addEventListener('load', () => {
        if (trailerState !== s) return;
        hero.classList.add('hasTrailer');
        // Slow smooth audio fade-in from 0 to 85 over ~4.25s.
        setTimeout(() => {
          if (trailerState !== s || s.muted) return;
          ytCmd(frame, 'setVolume', [0]);
          ytCmd(frame, 'unMute', []);
          ytCmd(frame, 'playVideo', []);
          s.fade = setInterval(() => {
            if (trailerState !== s || s.muted || document.hidden) {
              clearInterval(s.fade);
              return;
            }
            s.vol = Math.min(85, s.vol + 5);
            ytCmd(frame, 'setVolume', [s.vol]);
            if (s.vol >= 85) clearInterval(s.fade);
          }, 250);
        }, 700);
      });
      hero.insertBefore(frame, hero.querySelector('.wordmark, h1'));
      hero.append(controls);
    }, 2000);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopTrailer();
  });
  function classify(m, d) {
    const source = d['watch/providers']?.results?.IN;
    if (streaming(source)) return 'OTT';
    if (source?.rent?.length || source?.buy?.length) return 'Rent or buy';
    const dates = d.release_dates?.results?.find((x) => x.iso_3166_1 === 'IN')?.release_dates || [];
    const cinemas = dates
      .filter((x) => [2, 3].includes(x.type))
      .map((x) => String(x.release_date).slice(0, 10))
      .sort();
    const past = cinemas.filter((x) => x <= today()).pop();
    if ((m.date && m.date > today()) || (!past && cinemas[0] > today())) return 'Upcoming';
    if (dates.some((x) => x.type === 4 && x.release_date?.slice(0, 10) <= today()))
      return 'Digital release';
    if (past && Date.parse(today()) - Date.parse(past) <= 60 * 86400000) return 'In cinemas';
    if (m.ott) return 'OTT';
    return 'OTT unconfirmed';
  }
  function mark(m, label) {
    m.availability = label;
    for (const b of $$('[data-badge="' + m.id + '"]')) {
      b.textContent = label;
      b.classList.toggle('streaming', label === 'OTT');
    }
  }
  async function availability(items, seq) {
    const queue = items.filter((m) => !m.ott && /^[mt]\d+$/.test(m.id));
    async function one() {
      while (queue.length && seq === searchSeq) {
        const m = queue.shift();
        try {
          const d = await api(keyOf(m), {
            append_to_response: isTV(m)
              ? 'watch/providers,external_ids'
              : 'watch/providers,external_ids,release_dates',
          });
          if (seq !== searchSeq) return;
          mark(m, classify(m, d));
          if (d.external_ids?.imdb_id) m.imdbId = d.external_ids.imdb_id;
        } catch {
          if (seq === searchSeq) mark(m, 'OTT unconfirmed');
        }
      }
    }
    await Promise.all([one(), one(), one()]);
    if (seq === searchSeq) Feed.enrich(items.slice(0, 10));
  }
  function refreshIPTV() {
    const holder = $('#iptvSearchResults');
    if (!holder || page !== 'search') return;
    const term = query.trim();
    if (!term || /^tt\d{5,12}$/i.test(term)) {
      holder.innerHTML = '';
      return;
    }
    const active = document.activeElement?.dataset.act;
    const hadFocus = holder.contains(document.activeElement);
    if (!IPTV.loadedCount()) {
      holder.innerHTML = IPTV.isBusy()
        ? '<section class="searchIptv"><h2>Live TV (IPTV)</h2><small class="lookup" role="status">Loading live TV channels…</small></section>'
        : '';
      return;
    }
    const { items, total } = IPTV.find(term, tv ? 6 : 12);
    if (!items.length) {
      holder.innerHTML = '';
      return;
    }
    const favSet = new Set(IPTV.favorites());
    holder.innerHTML =
      '<section class="searchIptv"><h2>Live TV (IPTV) <small>' +
      total +
      '</small></h2><div class="chGrid">' +
      items.map((x) => IPTV.cardHTML(x, favSet)).join('') +
      '</div>' +
      (total > items.length
        ? pill('lib:iptvsearch', 'Show all ' + total + ' channels in IPTV', 'iptv', 'moreCh')
        : '') +
      '</section>';
    if (hadFocus && active)
      focusAt(holder.querySelector('[data-act="' + active + '"]') || holder.querySelector('.station'), true);
  }
  function drawGenres() {
    const holder = $('#searchGenres');
    if (!holder || page !== 'search') return;
    holder.innerHTML = ['', ...interests]
      .map((g) =>
        btn('lib:sgenre:' + g, esc(g || 'All genres'), 'chip ' + (genre === g ? 'chosen' : '')),
      )
      .join('');
  }
  function search() {
    clearTimeout(searchTimer);
    drawGenres();
    const term = query.trim(),
      q = norm(term),
      selectedGenre = genre,
      id = ++searchSeq;
    const imdb = /^tt\d{5,12}$/i.test(term);
    const matchesSelectedGenre = (m) => !selectedGenre || matchesGenre(m, selectedGenre);
    const local = term
      ? uniqById([...ranking(), ...profile.saved, ...profile.history.map((h) => h.item)]).filter(
          (m) => (imdb ? m.imdbId === q : match(m, q)) && matchesSelectedGenre(m),
        )
      : ranking().filter(matchesSelectedGenre).slice(0, selectedGenre ? 32 : 16);
    function draw(items, note = '') {
      if (page !== 'search' || id !== searchSeq) return;
      const was = document.activeElement?.dataset.act;
      $('#results').innerHTML =
        '<h2>' +
        (term
          ? 'Search results' + (selectedGenre ? ' · ' + esc(selectedGenre) : '')
          : selectedGenre
            ? esc(selectedGenre) + ' in India'
            : 'Streaming in India') +
        '</h2>' +
        (note ? '<small class="lookup" role="status">' + esc(note) + '</small>' : '') +
        (!items.length && note ? '' : grid(items)) +
        '<div id="iptvSearchResults"></div>';
      refreshIPTV();
      if (!overlay && was?.startsWith('details:')) focusAt($('#results [data-act="' + was + '"]'), true);
    }
    if (!sessionToken) for (const m of local) if (!m.availability && !m.ott) m.availability = 'Saved';
    draw(local, q && sessionToken ? 'Searching…' : '');
    if (term && !imdb && !IPTV.loadedCount()) IPTV.ensureLoaded();
    if (!term || !sessionToken || !q) return;
    searchTimer = setTimeout(async () => {
      try {
        let items = [];
        if (imdb) {
          const d = await api('find/' + q, { external_source: 'imdb_id' });
          if (id !== searchSeq) return;
          for (const k of ['movie', 'tv'])
            items.push(...(d[k + '_results'] || []).map((x) => normalize(x, k)));
        } else {
          // Dedicated title endpoints avoid cast filmographies. Rank only matching displayed or original titles.
          const variants = [term],
            short = term.replace(/([aeiou])\1+/gi, '$1');
          if (short !== term) variants.push(short);
          const req = await Promise.allSettled(
            variants.flatMap((t) =>
              ['movie', 'tv'].map(async (kind) => {
                const res = await api('search/' + kind, { query: t, include_adult: 'false' });
                return { kind, rows: res.results };
              }),
            ),
          );
          if (id !== searchSeq) return;
          if (!req.some((x) => x.status === 'fulfilled')) throw Error();
          for (const { value: v } of req)
            if (v)
              for (const r of v.rows || []) {
                const m = normalize(r, v.kind);
                if (m && match(m, q)) items.push(m);
              }
        }
        items = uniqById([...local, ...items])
          .filter(matchesSelectedGenre)
          .sort(
            (a, b) =>
              match(b, q) - match(a, q) ||
              Number(!!(b.back || b.poster)) - Number(!!(a.back || a.poster)) ||
              (b.popularity || 0) - (a.popularity || 0),
          );
        const starts = items.filter((m) => match(m, q) >= 3);
        if (!imdb && starts.length >= 2 && starts.length < items.length) {
          draw(starts);
          availability(starts, id);
          const extra = $('#iptvSearchResults');
          const moreBtn = pill('lib:other', 'Show ' + (items.length - starts.length) + ' more title matches', 'plus');
          if (extra) extra.insertAdjacentHTML('beforebegin', moreBtn);
          else $('#results').insertAdjacentHTML('beforeend', moreBtn);
          expandSearch = () => {
            if (id !== searchSeq) return;
            draw(items);
            availability(
              items.filter((m) => !starts.includes(m)),
              id,
            );
            focusAt($$('#results [data-act^="details:"]')[starts.length], true);
          };
        } else {
          draw(items);
          availability(items, id);
        }
      } catch {
        draw(local, 'Live search unavailable. Showing saved matches.');
      }
    }, 320);
  }
  function loading() {
    const active = sessionToken && (Feed.running || Feed.info.startsWith('Refreshing'));
    return (
      '<section class="waitHero"><div><span class="kicker">OTT PRO &nbsp; / &nbsp; INDIA</span><h1>' +
      (active
        ? 'Finding your next watch'
        : sessionToken
          ? 'No streaming titles loaded'
          : 'Live discovery is off') +
      '</h1><p>' +
      (active
        ? 'Checking streaming services in your languages…'
        : sessionToken
          ? 'Refresh to try again or explore live TV.'
          : 'Turn on live discovery for Indian streaming releases.') +
      '</p>' +
      (active
        ? '<i class="pulse"></i>'
        : sessionToken
          ? pill('refresh', 'Try again', 'refresh', 'primary')
          : pill('network', 'Turn on', 'done', 'primary')) +
      '</div></section>'
    );
  }
  const unavailable = (m) => ['In cinemas', 'Upcoming'].includes(m.availability);
  function mainAction(m, s, e) {
    const h = profile.history.find((x) => x.item.id === m.id && x.online);
    if (unavailable(m)) return '<b class="pendingTitle">' + esc(m.availability) + '</b>';
    const season = s ?? h?.online.season ?? 1,
      episode = e ?? h?.online.episode ?? 1;
    const resume = h && (!isTV(m) || (season === h.online.season && episode === h.online.episode));
    return (
      pill(
        'lib:play',
        (resume ? 'Resume' : 'Play') + (isTV(m) ? ' S' + season + ' E' + episode : ''),
        'play',
        'primary',
      ) +
      btn(
        'online:configure',
        esc(Players.providers[profile.online?.provider]?.name || 'VidRift') + icon('next'),
        'pill providerChoice',
        'Choose player',
      )
    );
  }
  function details(m) {
    const tmdb = /^[mt]\d+$/.test(m.id),
      videos = streams(m),
      h = profile.history.find((x) => x.item.id === m.id && x.online);
    const direct = videos
      .map((x, i) => pill('stream:' + i, videos.length > 1 ? x.label : 'Play my copy', 'play', 'primary'))
      .join('');
    const selected = Players.providers[profile.online?.provider]?.name || 'VidRift';
    openLayer(
      'details',
      '<div class="detailpic"><img class="cover" src="' +
        artwork(m, false, true) +
        '" alt="">' +
        logo(m, true) +
        '</div><div class="detailbody">' +
        meta(m) +
        '<div class="actions">' +
        direct +
        (m === sample ? '' : '<span id="mainAction">' + mainAction(m) + '</span>') +
        '<span id="savebox">' +
        saveBtn(m) +
        '</span><span id="trailer">' +
        trailerLink(m.trailer) +
        '</span></div>' +
        (m === sample ? '' : '<div id="tracks"></div><div id="probe"></div><div id="spoken"></div>') +
        '<p class="story">' +
        esc(m.plot) +
        '</p><div id="facts"></div><div id="episodes"></div><div id="cast"></div><div id="providers"></div>' +
        (m === sample
          ? ''
          : '<div class="actions">' +
            (tmdb
              ? outside('https://www.themoviedb.org/' + keyOf(m) + '/watch?locale=IN', 'Where to watch')
              : '') +
            pill('link', 'Play my copy', 'play') +
            '</div><small>' +
            esc(selected) +
            ' is an external player. It may show ads and use its own storage.</small>') +
        '</div>',
    );
    const seq = modalSeq;
    current = { m, seq, s: h?.online.season ?? 1, e: h?.online.episode ?? 1, h, selected };
    if (!tmdb || !sessionToken) return;
    if (!unavailable(m)) probe(false);
    api(keyOf(m), {
      append_to_response:
        'watch/providers,videos,credits,external_ids' + (!isTV(m) ? ',release_dates' : ''),
    })
      .then((d) => {
        if (seq !== modalSeq) return;
        Feed.details(m, d);
        const old = unavailable(m);
        mark(m, classify(m, d));
        if (old !== unavailable(m)) $('#mainAction').innerHTML = mainAction(m);
        if (unavailable(m)) {
          Tracks.stop();
          $('#tracks').innerHTML = '';
        } else if (old) probe();
        const ind = d['watch/providers']?.results?.IN;
        const services = new Map();
        for (const [k, label] of [
          ['flatrate', 'Stream'],
          ['free', 'Free'],
          ['ads', 'With ads'],
          ['rent', 'Rent'],
          ['buy', 'Buy'],
        ])
          for (const provider of ind?.[k] || [])
            if (!services.has(provider.provider_name))
              services.set(provider.provider_name, { label, img: image(provider.logo_path, 'w92') });
        $('#providers').innerHTML =
          '<h3>Where to watch in India</h3><div class="services">' +
          ([...services]
            .map(
              ([n, x]) =>
                '<span>' +
                (x.img ? '<img loading="lazy" src="' + x.img + '" alt="">' : '') +
                '<b>' +
                esc(n) +
                '<small>' +
                x.label +
                '</small></b></span>',
            )
            .join('') || 'No streaming providers confirmed.') +
          '</div><small>Availability powered by JustWatch</small>';
        const results = d.videos?.results || [];
        const video =
          results.find((x) => x.site === 'YouTube' && x.type === 'Trailer' && x.official) ||
          results.find((x) => x.site === 'YouTube' && x.type === 'Trailer') ||
          results.find((x) => x.site === 'YouTube' && x.type === 'Teaser');
        if (video) {
          $('#trailer').innerHTML = trailerLink(video.key);
          startTrailer(video.key, seq);
        }
        const spoken = (d.spoken_languages || []).map((x) => x.english_name || x.name).filter(Boolean);
        $('#spoken').innerHTML = spoken.length
          ? '<small>Spoken in the title · ' + esc(spoken.join(' · ')) + '</small>'
          : '';
        const cast = (d.credits?.cast || []).slice(0, 24);
        $('#cast').innerHTML = cast.length
          ? '<div class="castHeading"><h3>Cast</h3><div>' +
            tool('lib:castleft', 'prev', 'Previous cast members') +
            tool('lib:castright', 'next', 'More cast members') +
            '</div></div><div class="faces">' +
            cast
              .map((a) => {
                const url = image(a.profile_path, 'w185');
                return (
                  '<div class="actor"><div class="portrait"><span>' +
                  esc(a.name?.[0]) +
                  '</span>' +
                  (url ? '<img src="' + url + '" alt="" loading="lazy">' : '') +
                  '</div><b>' +
                  esc(a.name) +
                  '</b><small>' +
                  esc(a.character) +
                  '</small></div>'
                );
              })
              .join('') +
            '</div>'
          : '';
        if (cast.length) {
          const portraits = $('#cast .faces');
          const adjust = () => {
            if (seq === modalSeq)
              $('#cast .castHeading>div').hidden = portraits.scrollWidth <= portraits.clientWidth + 1;
          };
          adjust();
        }
        const facts = [
          ['Status', d.status],
          ['Original language', languages[m.lang] || m.lang],
          [isTV(m) ? 'First aired' : 'Released', releaseLabel(m)],
          ...(isTV(m)
            ? [
                [
                  'Episodes',
                  d.number_of_episodes
                    ? d.number_of_episodes +
                      ' · ' +
                      d.number_of_seasons +
                      ' season' +
                      (d.number_of_seasons === 1 ? '' : 's')
                    : '',
                ],
                ['Network', d.networks?.[0]?.name],
              ]
            : [
                ['Runtime', d.runtime ? d.runtime + ' min' : ''],
                ['Studio', d.production_companies?.[0]?.name],
              ]),
        ];
        $('#facts').innerHTML = facts
          .filter((x) => x[1])
          .map(([k, v]) => '<div><small>' + k + '</small><b>' + esc(v) + '</b></div>')
          .join('');
        if (isTV(m)) {
          const seasons = (d.seasons || []).filter(
            (x) => Number.isInteger(x.season_number) && x.season_number > 0,
          );
          if (seasons.length) {
            if (!seasons.some((x) => x.season_number === current.s)) {
              current.s = seasons[0].season_number;
              current.e = 1;
              probe();
            }
            $('#episodes').innerHTML =
              '<div class="epsHeading"><h2>Episodes</h2><select id="season" aria-label="Season">' +
              seasons
                .map(
                  (x) =>
                    '<option value="' +
                    x.season_number +
                    '" ' +
                    (x.season_number === current.s ? 'selected' : '') +
                    '>Season ' +
                    x.season_number +
                    '</option>',
                )
                .join('') +
              '</select></div><div id="episodeList"></div>';
            $('#season').onchange = (e) => {
              current.pending = null;
              current.s = Number(e.target.value);
              current.e = current.h?.online.season === current.s ? current.h.online.episode || 1 : 1;
              loadEpisodes();
              probe();
            };
            loadEpisodes();
          }
        }
      })
      .catch(() => {
        if (seq === modalSeq) {
          $('#providers').textContent = 'Could not load details. Check your connection.';
        }
      });
  }
  function probe(update = true) {
    const { m, s, e, selected } = current;
    if (update) $('#mainAction').innerHTML = mainAction(m, s, e);
    if (
      profile.skipChecks ||
      selected !== 'VidRift' ||
      unavailable(m) ||
      !sessionToken ||
      !/^[mt]\d+$/.test(m.id)
    )
      return;
    const c = Players.fromKey(m.id);
    if (isTV(m)) Object.assign(c, { season: s, episode: e });
    Tracks.start(c);
  }
  async function loadEpisodes() {
    const { m, s, seq, h } = current,
      id = ++seasonSeq;
    const list = $('#episodeList');
    list.innerHTML = '<p>Loading episodes…</p>';
    try {
      const d = await api(keyOf(m) + '/season/' + s);
      if (seq !== modalSeq || id !== seasonSeq) return;
      const upcoming = d.episodes.find((x) => x.episode_number === current.e && x.air_date > today());
      if (upcoming) {
        Tracks.stop();
        $('#tracks').innerHTML = '';
        $('#mainAction').innerHTML = '<b class="pendingTitle">Airs ' + esc(fmt(upcoming.air_date)) + '</b>';
        current.pending = null;
      }
      list.innerHTML =
        d.episodes
          .filter((x) => Number.isInteger(x.episode_number) && x.episode_number > 0)
          .map((x) => {
            const e = x.episode_number,
              url = image(x.still_path) || image(m.back),
              future = x.air_date > today();
            const watched = h && h.online.season === s && h.online.episode === e;
            const active = e === current.e;
            const info = [
              future
                ? 'Airs ' + fmt(x.air_date)
                : watched
                  ? 'Resume at ' + clock(h.time)
                  : active
                    ? 'Up next'
                    : '',
              x.runtime ? x.runtime + ' min' : '',
              !future ? fmt(x.air_date) : '',
            ]
              .filter(Boolean)
              .join(' · ');
            const content =
              '<span class="epthumb">' +
              (url ? '<img loading="lazy" src="' + url + '" alt="">' : icon('tv')) +
              (watched ? '<i style="width:' + Math.min(100, (100 * h.time) / h.duration) + '%"></i>' : '') +
              '</span><span class="epText"><b>' +
              e +
              '. ' +
              esc(x.name || 'Episode ' + e) +
              '</b><small>' +
              esc(info) +
              '</small><span>' +
              esc(x.overview || '') +
              '</span></span>' +
              icon(future ? 'info' : 'play');
            return future
              ? '<div class="episodeRow future">' + content + '</div>'
              : btn('lib:ep' + e, content, 'episodeRow ' + (active ? 'upnext' : ''));
          })
          .join('') || '<p>No published episodes in this season.</p>';
      list.scrollTop = 0;
    } catch {
      if (seq === modalSeq && id === seasonSeq)
        list.innerHTML = pill('lib:retry', 'Retry episodes', 'refresh');
    }
  }
  async function action(v) {
    if (/^track\d+$/.test(v)) return Tracks.choose(Number(v.slice(5)));
    if (/^qual\d+$/.test(v)) return Tracks.chooseQuality(Number(v.slice(4)));
    if (v === 'trailermute' && trailerState?.frame) {
      trailerState.muted = !trailerState.muted;
      clearInterval(trailerState.fade);
      ytCmd(trailerState.frame, trailerState.muted ? 'mute' : 'unMute', []);
      if (!trailerState.muted) ytCmd(trailerState.frame, 'setVolume', [85]);
      const mb = $('[data-act="lib:trailermute"]');
      if (mb) mb.innerHTML = icon(trailerState.muted ? 'mute' : 'volume');
      return;
    }
    if (v === 'trailerstop') return stopTrailer();
    if (v.startsWith('sgenre:')) {
      genre = v.slice(7);
      search();
      focusAt($('#searchGenres [data-act="lib:sgenre:' + genre + '"]'), true);
      return;
    }
    if (v === 'iptvsearch') return IPTV.openWithQuery(query);
    if (v === 'castleft' || v === 'castright') {
      const strip = $('#cast .faces');
      return strip?.scrollBy({
        left: (v === 'castleft' ? -1 : 1) * strip.clientWidth * 0.78,
        behavior: profile.low ? 'auto' : 'smooth',
      });
    }
    if (v === 'other') return expandSearch?.();
    if (v === 'retry') return loadEpisodes();
    if (!current || unavailable(detail) || (v !== 'play' && !/^ep\d+$/.test(v))) return;
    const selected = current;
    if (/^ep\d+$/.test(v)) {
      const ep = Number(v.slice(2));
      selected.pending = null;
      selected.e = ep;
      probe(true);
      for (const row of $$('.episodeRow'))
        row.classList.toggle('upnext', row.dataset.act === 'lib:ep' + ep);
      const playBtn = $('[data-act="lib:play"]');
      if (playBtn) {
        playBtn.scrollIntoView({ block: 'center', behavior: profile.still ? 'auto' : 'smooth' });
        if (tv) focusAt(playBtn, true);
      }
      return;
    }
    const ep = selected.e;
    if (selected.pending === ep) return;
    selected.pending = ep;
    const button = $('[data-act="lib:play"]');
    if (button) button.textContent = 'Preparing…';
    await Tracks.waitForMenu();
    if (
      current !== selected ||
      selected.seq !== modalSeq ||
      selected.pending !== ep ||
      unavailable(selected.m)
    )
      return;
    if (document.hidden) {
      selected.pending = null;
      $('#mainAction').innerHTML = mainAction(selected.m, selected.s, selected.e);
      return;
    }
    stopTrailer();
    Online.quick(selected.m, selected.s, ep);
  }
  return {
    action,
    loading,
    badge,
    details,
    search,
    refreshIPTV,
    cancelCheck() {
      stopTrailer();
      Tracks.stop();
    },
    clear() {
      stopTrailer();
      current = null;
      Tracks.clear();
    },
    match,
    norm,
    classify,
  };
})();
