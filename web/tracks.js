'use strict';
// Read only the provider's documented menu messages. Never request its source URLs.
const Tracks = (() => {
  const aliases = {
    te: ['telugu', 'te', 'tel', 'తెలుగు'],
    hi: ['hindi', 'hi', 'hin', 'हिन्दी', 'हिंदी'],
    en: ['english', 'en', 'eng'],
    ta: ['tamil', 'ta', 'tam', 'தமிழ்'],
    ml: ['malayalam', 'ml', 'mal', 'മലയാളം'],
    kn: ['kannada', 'kn', 'kan', 'ಕನ್ನಡ'],
  };
  let scan = null,
    menuView = null;
  const languageName = (x) => (x.lang ? languages[x.lang] : x.track?.label || 'Unlabelled audio');
  const key = (c) => [c.kind, c.id, c.season ?? 1, c.episode ?? 1].join('/');
  const cache = new Map();
  function desiredSubtitle(audioLang, item, userLangs) {
    const defaultLang = String(userLangs?.[0] || '').toLowerCase();
    const origLang = String(item?.lang || '').toLowerCase();
    const audio = String(audioLang || '').toLowerCase();
    if (!audio) return origLang ? 'en' : '';
    const isNonDefault = !!defaultLang && audio !== defaultLang;
    const isOriginal = !!origLang && audio === origLang;
    return isNonDefault || isOriginal ? 'en' : '';
  }
  const formatQuality = (h) => (h === 2160 ? '4K' : h === 4320 ? '8K' : h > 0 ? h + 'p' : 'Auto');
  const list = (a) =>
    Array.isArray(a)
      ? a
          .slice(0, 120)
          .filter(
            (x) =>
              x &&
              ['number', 'string'].includes(typeof x.value) &&
              String(x.value).length <= 120 &&
              typeof x.label === 'string',
          )
          .map((x) => ({ value: x.value, label: x.label.slice(0, 100), state: x.state }))
      : [];
  const resolution = (q) => {
    const s = String(q.label) + ' ' + String(q.value);
    if (/\b8k\b/i.test(s)) return 4320;
    if (/\b4k\b|\buhd\b/i.test(s)) return 2160;
    return Number(
      s.match(/(?:^|\D)(4320|2160|1440|1080|900|720|576|540|480|360|240|144)(?:p|\D|$)/i)?.[1] || 0,
    );
  };
  const code = (a) => {
    const words = String(a.label || '')
      .toLowerCase()
      .split(/[^\p{L}\p{M}]+/u);
    return (
      Object.keys(aliases).find((k) =>
        aliases[k].some((n) => words.includes(n) || String(a.value).toLowerCase() === n),
      ) || ''
    );
  };
  const bestAudio = (a, langs) => {
    for (const l of langs) {
      const x = a.find((t) => code(t) === l);
      if (x) return x;
    }
    return null;
  };
  function parse(d) {
    return {
      server: String(d.server ?? ''),
      servers: list(d.servers),
      audios: list(d.audios),
      subtitles: list(d.subtitles || d.captions),
      qualities: list(d.qualities)
        .map((q) => ({ ...q, height: resolution(q) }))
        .filter((q) => q.height)
        .sort((a, b) => b.height - a.height),
      duration: Number(d.duration) || 0,
    };
  }
  function plans(c, langs) {
    const results = cache.get(key(c));
    if (!results || Date.now() - results.time > 900000) return [];
    const picks = [];
    for (const choice of results.good.values()) {
      for (const track of choice.audios.length ? choice.audios : [null]) {
        const lang = track ? code(track) : '';
        const rank = langs.indexOf(lang);
        picks.push({ ...choice, track, lang, rank: rank < 0 ? langs.length + (track ? 0 : 1) : rank });
      }
    }
    const manual = results.selected;
    const manualQ = results.selectedQuality;
    picks.sort(
      (a, b) =>
        Number(languageName(b) === manual) - Number(languageName(a) === manual) ||
        a.rank - b.rank ||
        (manualQ != null
          ? Number(b.qualities.some((q) => q.height === manualQ)) -
            Number(a.qualities.some((q) => q.height === manualQ))
          : 0) ||
        (b.qualities[0]?.height || 0) - (a.qualities[0]?.height || 0),
    );
    return picks.map((p) => ({
      ...p,
      targetQuality:
        manualQ != null && p.qualities.some((q) => q.height === manualQ)
          ? manualQ
          : p.qualities[0]?.height || 0,
    }));
  }
  function accept(c, d) {
    const k = key(c);
    let r = cache.get(k);
    if (!r) {
      r = { good: new Map(), time: Date.now() };
      cache.set(k, r);
      if (cache.size > 36) cache.delete(cache.keys().next().value);
    }
    const menu = parse(d);
    for (const srv of menu.servers) if (srv.state === 'failed') r.good.delete(String(srv.value));
    const selected = menu.servers.find((x) => String(x.value) === menu.server);
    if (selected?.state === 'ready') {
      r.good.set(menu.server, { ...menu, label: selected.label });
      r.time = Date.now();
    }
    return menu;
  }
  function render(c, note = '') {
    const out = $('#tracks');
    if (!out) return;
    const choices = plans(c, profile.langs),
      group = new Map();
    for (const x of choices) {
      const name = languageName(x);
      if (!group.has(name)) group.set(name, new Set());
      x.qualities.forEach((q) => group.get(name).add(q.height));
    }
    const focus = out.contains(document.activeElement) ? document.activeElement.dataset.act : '';
    const record = cache.get(key(c));
    const chosen = record?.selected;
    const activePlan = choices[0];
    const activeName = activePlan ? languageName(activePlan) : '';
    const activeHeights = activeName ? [...(group.get(activeName) || [])].sort((a, b) => b - a) : [];
    const activeQuality =
      record?.selectedQuality != null && activeHeights.includes(record.selectedQuality)
        ? record.selectedQuality
        : activeHeights[0] || 0;
    const item = typeof detail !== 'undefined' && detail?.id === c.key ? detail : catalogue.get(c.key);
    const subMode = desiredSubtitle(activePlan?.lang || item?.lang || '', item, profile.langs);
    menuView = { c, note, names: [...group.keys()], qualities: activeHeights };
    const ep = c.kind === 'tv' ? ' · S' + Number(c.season ?? 1) + ' E' + Number(c.episode ?? 1) : '';
    const status =
      chosen && chosen === menuView.names[0] && note === 'Best match selected' ? 'Audio selected' : note;
    const subNote =
      activePlan && subMode === 'en'
        ? '<span class="subBadge">English subtitles: On</span>'
        : activePlan
          ? '<span class="subBadge off">Subtitles: Off (dubbed)</span>'
          : '';
    out.innerHTML =
      '<div class="tracktitle"><b>VidRift audio & quality' +
      ep +
      '</b><small role="status">' +
      esc(status) +
      '</small>' +
      subNote +
      '</div>' +
      (group.size
        ? '<div class="trackRow"><small class="trackLabel">Language</small><div class="langs">' +
          [...group]
            .map(([n, hs], i) => {
              const qualities =
                [...hs]
                  .sort((a, b) => b - a)
                  .map(formatQuality)
                  .join(' · ') || 'Auto';
              return (
                '<button type="button" data-act="lib:track' +
                i +
                '" aria-pressed="' +
                !i +
                '" class="track ' +
                (!i ? 'best' : '') +
                '">' +
                (!i ? icon('done') : '') +
                esc(n) +
                '<small>' +
                qualities +
                '</small></button>'
              );
            })
            .join('') +
          '</div></div>'
        : '') +
      (activeHeights.length
        ? '<div class="trackRow"><small class="trackLabel">Quality</small><div class="langs qualities">' +
          activeHeights
            .map((h) => {
              const selectedQ = h === activeQuality;
              return (
                '<button type="button" data-act="lib:qual' +
                h +
                '" aria-pressed="' +
                selectedQ +
                '" class="track ' +
                (selectedQ ? 'best' : '') +
                '">' +
                (selectedQ ? icon('done') : '') +
                esc(formatQuality(h)) +
                '</button>'
              );
            })
            .join('') +
          '</div></div>'
        : '');
    if (focus) focusAt(out.querySelector('[data-act="' + focus + '"]') || out.querySelector('button'), true);
  }
  function choose(i) {
    if (!menuView) return;
    const { c, note, names } = menuView,
      record = cache.get(key(c));
    if (!names[i] || !record) return;
    record.selected = names[i];
    record.selectedQuality = null;
    render(c, note);
    focusAt($('#tracks [data-act="lib:track0"]') || $('#tracks .best'), true);
  }
  function chooseQuality(h) {
    if (!menuView) return;
    const { c, note } = menuView,
      record = cache.get(key(c));
    if (!record) return;
    record.selectedQuality = h;
    render(c, note);
    focusAt($('#tracks [data-act="lib:qual' + h + '"]'), true);
  }
  function stop() {
    if (!scan) return;
    clearTimeout(scan.timer);
    clearTimeout(scan.settle);
    scan.frame.remove();
    scan.resolve();
    scan = null;
  }
  function start(c) {
    stop();
    if (profile.blockedPlayers?.includes('vidrift') || !$('#tracks') || !sessionToken) return;
    if (profile.low && plans(c, profile.langs).length) return render(c, 'Recently checked');
    const box = $('#probe');
    if (!box) return;
    const frame = document.createElement('iframe');
    const s = (scan = {
      c,
      frame,
      seen: new Set(),
      queue: [],
      target: '',
      last: '',
      menu: null,
      failed: new Set(),
    });
    s.finished = new Promise((resolve) => (s.resolve = resolve));
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    const origin = Players.provider('vidrift').origin;
    const post = (d) => {
      if (scan === s) frame.contentWindow?.postMessage(d, origin);
    };
    const state = () => post({ type: 'vidrift:get-state' });
    frame.title = 'VidRift audio and resolution check';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.setAttribute(
      'allow',
      "autoplay 'none'; camera 'none'; microphone 'none'; clipboard-read 'none'; clipboard-write 'none'; geolocation 'none'; payment 'none'",
    );
    frame.src = Players.link(
      'vidrift',
      c,
      { ...profile.online?.options, autoplay: false, autonext: false, muted: true, server: '' },
      { tv },
    );
    cache.delete(key(c));
    const status = (msg) => {
      if (scan === s) render(c, msg);
    };
    function finish(msg) {
      if (scan !== s) return;
      status(msg || (plans(c, profile.langs).length ? 'Best match selected' : 'No confirmed tracks yet'));
      stop();
    }
    function wait(ms) {
      clearTimeout(s.timer);
      s.timer = setTimeout(next, ms);
    }
    function next() {
      if (scan !== s) return;
      clearTimeout(s.timer);
      clearTimeout(s.settle);
      s.settle = null;
      const target = s.queue.find((x) => !s.seen.has(x) && !s.failed.has(x));
      if (!target) {
        finish();
        return;
      }
      s.target = target;
      s.seen.add(target);
      s.last = '';
      status('Checking server ' + s.seen.size + ' of ' + s.queue.length + '…');
      post({ type: 'vidrift:set', server: target });
      state();
      wait(4800);
    }
    s.handle = (e) => {
      const msg = Players.receive('vidrift', c, frame.contentWindow, e);
      if (!msg) return;
      if (
        (msg.episode != null && msg.episode !== (c.episode ?? 1)) ||
        (msg.season != null && msg.season !== (c.season ?? 1))
      )
        return;
      if (msg.name === 'error') {
        if (msg.reason === 'click-required') return finish('Open the player to continue checking');
        if (e.data.type === 'vidrift:unreleased' || e.data.type === 'vidrift:wont-play') {
          cache.delete(key(c));
          return finish('No streams confirmed');
        }
        if (msg.command === 'server' || e.data.field === 'server' || e.data.key === 'server') {
          s.failed.add(s.target);
          cache.get(key(c))?.good.delete(s.target);
          next();
        }
        return;
      }
      if (msg.name === 'play') post({ type: 'vidrift:pause' });
      if (msg.name !== 'state') return;
      const m = parse(e.data);
      for (const a of m.servers) {
        const val = String(a.value);
        if (a.state === 'failed') {
          s.failed.add(val);
          cache.get(key(c))?.good.delete(val);
        } else if (val && !s.queue.includes(val)) s.queue.push(val);
      }
      if (!m.server) {
        if (!s.target && s.queue.length) next();
        else if (s.failed.has(s.target)) next();
        return;
      }
      if (!s.target) {
        s.target = m.server;
        s.seen.add(m.server);
      }
      if (m.server !== s.target) {
        if (s.failed.has(s.target)) next();
        return;
      }
      if (s.failed.has(m.server)) return next();
      if (m.servers.some((x) => String(x.value) === m.server && x.state === 'failed')) return next();
      if (!m.servers.some((a) => String(a.value) === m.server && a.state === 'ready')) {
        if (!s.settle && m.servers.some((a) => String(a.value) !== m.server && a.state === 'ready'))
          s.settle = setTimeout(next, 1500);
        return;
      }
      const stamp = JSON.stringify([
        m.server,
        m.audios,
        m.qualities,
        m.duration > 0,
        m.servers.find((x) => String(x.value) === m.server)?.state,
      ]);
      if (stamp === s.last) return;
      s.last = stamp;
      accept(c, e.data);
      status('Checking server ' + s.seen.size + ' of ' + Math.max(s.seen.size, s.queue.length) + '…');
      if (cache.get(key(c))?.good.has(m.server)) {
        clearTimeout(s.settle);
        s.settle = setTimeout(next, m.audios.length && m.qualities.length ? 650 : 1450);
      }
    };
    status('Checking servers…');
    frame.addEventListener('load', state);
    box.replaceChildren(frame);
    wait(11000);
  }
  window.addEventListener('message', (e) => scan?.handle(e));
  // Apply track IDs from this actual server, never reuse an audio index across servers.
  function steer(s, d, post) {
    const m = accept(s.content, d),
      choice = s.preferred;
    if (!s.smart) return;
    const options = plans(s.content, profile.langs);
    if (choice && m.servers.some((a) => String(a.value) === choice.server && a.state === 'failed')) {
      s.preferred = options[0];
      s.requested = null;
      s.done = false;
      s.setAudio = s.setQuality = null;
    }
    if (s.done) return;
    const best = s.preferred;
    if (
      best &&
      m.server !== best.server &&
      m.servers.some((a) => String(a.value) === best.server && a.state !== 'failed')
    ) {
      if (!s.requested) {
        s.requested = best.server;
        post({ type: 'vidrift:set', server: best.server });
      }
      return;
    }
    if (!m.server || (!m.qualities.length && !m.audios.length)) return;
    const chosen = best && m.server === best.server ? best.track : null;
    const track =
      (chosen && m.audios.find((a) => a.label === chosen.label)) ||
      (best?.lang && m.audios.find((a) => code(a) === best.lang)) ||
      bestAudio(m.audios, profile.langs);
    const wantedQ = best?.targetQuality > 0 ? m.qualities.find((q) => q.height === best.targetQuality) : null;
    const hi = wantedQ || m.qualities[0];
    const activeAudioLang = track ? code(track) : best?.lang || s.item?.lang || '';
    const subLang = desiredSubtitle(activeAudioLang, s.item, profile.langs);
    s.desiredSub = subLang;
    const enSub =
      subLang === 'en'
        ? m.subtitles.find((sub) => code(sub) === 'en' && !/\boff\b|\bnone\b/i.test(sub.label))
        : null;
    const targetSub = subLang === 'en' ? (enSub ? enSub.value : 'en') : null;
    const subKey = m.server + ':' + activeAudioLang;
    const settings = { type: 'vidrift:set' };
    if (track && String(d.audio) !== String(track.value) && s.setAudio !== m.server) {
      settings.audio = track.value;
      s.setAudio = m.server;
    }
    if (hi && String(d.quality) !== String(hi.value) && s.setQuality !== m.server) {
      settings.quality = hi.value;
      s.setQuality = m.server;
    }
    if (targetSub != null && String(d.subtitle) !== String(targetSub) && s.setSub !== subKey) {
      settings.subtitle = targetSub;
      s.setSub = subKey;
    }
    if (track && hi && (targetSub == null || s.setSub === subKey || String(d.subtitle) === String(targetSub)))
      s.done = true;
    if ('audio' in settings || 'quality' in settings || 'subtitle' in settings) post(settings);
  }
  // A fast Play tap gives the current menu a short head start. Never stall on an unresponsive embed.
  function waitForMenu() {
    if (!scan) return Promise.resolve();
    const s = scan;
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, 5500);
      const noResponse = setTimeout(() => {
        if (!s.queue.length) resolve();
      }, 1900);
      s.finished.then(() => {
        clearTimeout(timer);
        clearTimeout(noResponse);
        resolve();
      });
    });
  }
  return {
    plans,
    start,
    stop,
    accept,
    steer,
    choose,
    chooseQuality,
    desiredSubtitle,
    waitForMenu,
    clear() {
      stop();
      menuView = null;
      cache.clear();
    },
  };
})();
