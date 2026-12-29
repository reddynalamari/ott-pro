'use strict';
// Online players are created only after an intentional launch. All messages remain in this module.
const Online = (() => {
  let form = null,
    session = null;
  const name = (p) => Players.provider(p).name;
  const picker = (id, label, values, selected) =>
    '<label class="ofield">' +
    esc(label) +
    '<select id="' +
    id +
    '">' +
    values
      .map(
        ([k, v]) =>
          '<option value="' +
          esc(k) +
          '"' +
          (String(k) === String(selected) ? ' selected' : '') +
          '>' +
          esc(v) +
          '</option>',
      )
      .join('') +
    '</select></label>';
  const field = (id, label, value = '', placeholder = '', type = 'text', extra = '') =>
    '<label class="ofield">' +
    esc(label) +
    '<input type="' +
    type +
    '" id="' +
    id +
    '" placeholder="' +
    esc(placeholder) +
    '" autocomplete="off" autocapitalize="none" spellcheck="false" value="' +
    esc(value) +
    '" ' +
    extra +
    '></label>';
  const tick = (id, title, on = false) =>
    '<label class="otick"><input type="checkbox" id="' +
    id +
    '" ' +
    (on ? 'checked' : '') +
    '><span>' +
    esc(title) +
    '</span></label>';
  const val = (id) => $('#' + id)?.value.trim() || '';
  const checked = (id) => !!$('#' + id)?.checked;
  const htmlChoices = (id, label, arr, x) =>
    picker(
      id,
      label,
      arr.map((k) => [k, k]),
      x,
    );
  const qualities = [
    ['', 'Player default'],
    ['auto', 'Auto'],
    ['2160', '4K'],
    ['1080', '1080p'],
    ['720', '720p'],
    ['480', '480p'],
    ['360', '360p'],
  ];
  const num = (id, label, v, ph = '') =>
    field(id, label, v, ph, 'number', 'min="0" max="604800" step="1" inputmode="numeric"');
  function configure(item = null, record = null, mode = 'title') {
    const history = record || profile.history.find((h) => h.item.id === item?.id && h.online);
    const prior = history?.online;
    let provider = profile.online?.provider || prior?.provider || 'vidrift';
    if (!Object.hasOwn(Players.providers, provider)) provider = 'vidrift';
    const content = item ? Players.fromKey(item.id) : null;
    if (content?.mal || (content?.id.startsWith('tt') && provider !== 'binge')) provider = 'vidarium';
    const kind = content?.mal ? 'mal' : content?.kind || 'movie';
    const o = Players.options(profile.online?.options);
    form = { item, mode, provider, history: prior ? history : null };
    const prefs = mode === 'prefs',
      manual = mode === 'manual';
    const episodeBox =
      '<div class="ofields" id="episodeBox"><div id="oseasonBox">' +
      num('oseason', 'Season', prior?.season ?? '', '1') +
      '</div>' +
      num('oepisode', 'Episode', prior?.episode ?? '', '1') +
      '</div>';
    openLayer(
      'onlineForm',
      '<small class="oeyebrow">ONLINE PLAYER</small><h2>' +
        esc(prefs ? 'Playback preferences' : manual ? 'Play by ID' : item.title) +
        '</h2>' +
        (manual
          ? '<div class="ofields">' +
            picker(
              'okind',
              'Type',
              [
                ['movie', 'Movie'],
                ['tv', 'TV series'],
                ['anime', 'Anime · AniList'],
                ['mal', 'Anime · MyAnimeList'],
              ],
              kind,
            ) +
            field('oid', 'Title ID or link', '', '76600 or tt1630029', 'text', 'maxlength="350"') +
            '</div>'
          : '') +
        '<div class="oproviders">' +
        Object.entries(Players.providers)
          .map(([k, v]) => btn('online:' + k, esc(v.name), 'osource'))
          .join('') +
        '</div>' +
        '<div id="odisclosure"></div>' +
        (!prefs
          ? episodeBox +
            '<div class="ofields">' +
            num(
              'ostart',
              'Start at · seconds',
              '',
              prior && o.resume ? 'Resume at ' + clock(history.time) : 'Player default',
            ) +
            '<div data-only="vidarium mapple">' +
            field('oparty', 'Watch party code', '', 'Optional') +
            '</div><div data-only="binge">' +
            field('obinge', 'Server order', '', '81,96,86') +
            '</div></div>'
          : '') +
        btn('online:options', '<span>Playback & appearance</span>' + icon('next'), 'otoggle') +
        '<div class="osection" id="oplayerOptions" ' +
        (prefs ? '' : 'hidden') +
        '>' +
        '<div class="ofields">' +
        '<div data-only="vidarium vidrift cinelite">' +
        picker('oquality', 'Starting quality', qualities, o.quality) +
        '</div>' +
        field('ocolor', 'Accent colour', o.color, 'a78bfa') +
        '<div data-only="vidarium vidrift binge">' +
        field('olang', 'Subtitle language', o.lang, 'te, en, hi…') +
        '</div>' +
        '<div data-only="vidarium vidrift">' +
        field('oserver', 'Server', o.server, 'Player default') +
        '</div>' +
        '<div data-only="vidarium vidrift">' +
        num('osubsize', 'Subtitle size · %', o.subsize) +
        '</div>' +
        '<div data-only="vidarium vidrift">' +
        field('osubcolor', 'Subtitle colour', o.subcolor, 'ffffff') +
        '</div>' +
        '<div data-only="vidarium vidrift binge">' +
        num('oseek', 'Seek step · seconds', o.seek) +
        '</div>' +
        '<div data-only="vidarium">' +
        num('oradius', 'Corner radius · px', o.radius) +
        '</div>' +
        '</div><div data-only="vidarium vidrift">' +
        field('ohide', 'Hide player controls', o.hide, 'pip,lock,servers') +
        '</div>' +
        '<div class="ochecks">' +
        [
          ['resume', 'Resume playback', ''],
          ['autoplay', 'Autoplay', 'vidarium vidrift binge mapple'],
          ['autonext', 'Next episode automatically', 'vidarium vidrift binge mapple'],
          ['episodes', 'Episode list', 'vidarium vidrift binge mapple'],
          ['muted', 'Start muted', 'vidarium vidrift'],
          ['autoskip', 'Skip known intros', 'vidarium vidrift'],
          ['replays', 'Replay controls', 'vidarium'],
          ['fill', 'Fill screen', 'vidarium'],
          ['back', 'Player Back closes video', 'vidarium'],
          ['suggestionui', 'Pause suggestions', 'cinelite'],
          ['channel', 'Channel controls', 'cinelite'],
          ['dub', 'Anime English dub', 'vidrift'],
        ]
          .map(
            ([k, title, only]) =>
              '<div ' +
              (only ? 'data-only="' + only + '"' : '') +
              '>' +
              tick('o' + k, title, o[k]) +
              '</div>',
          )
          .join('') +
        '</div></div>' +
        (!prefs
          ? '<div data-only="vidarium">' +
            tick('owrite', 'Allow clipboard writes for party links this time') +
            btn('online:tokens', '<span>Optional account tokens</span>' + icon('next'), 'otoggle') +
            '<div id="ocredentials" class="osection" hidden><small>Vidarium receives these secrets in its URL. A provider, WebView or network log may retain them. Leave blank unless you trust this service. OTT Pro never saves them to your profile.</small>' +
            field('ofebbox', 'FebBox token', '', 'Optional', 'password', 'maxlength="4096"') +
            field('otorbox', 'TorBox token', '', 'Optional', 'password', 'maxlength="4096"') +
            tick('oconsent', 'Send these tokens to Vidarium for this launch') +
            '</div></div>'
          : '') +
        (prefs
          ? '<small>Preferences apply to this profile. Start time, room codes and tokens are never stored as defaults.</small>'
          : '<small>Only play titles you have permission to watch. This provider receives the title ID and your network address. Its own storage and advertising policies apply.</small>') +
        '<div class="ofooter">' +
        pill(
          'online:submit',
          prefs ? 'Save preferences' : 'Start player',
          prefs ? 'done' : 'play',
          'primary',
        ) +
        pill('close', 'Cancel') +
        '</div>',
    );
    refresh();
    if (manual) {
      const updateType = () => {
        try {
          const parsed = Players.identify(val('okind'), val('oid'));
          $('#okind').value = parsed.mal ? 'mal' : parsed.kind;
        } catch {}
        refresh();
      };
      $('#okind').onchange = updateType;
      $('#oid').oninput = updateType;
    }
    if (tv || (!manual && document.body.classList.contains('keys')))
      focusAt($('[data-act="online:' + form.provider + '"]'), true);
    else if (manual && !mobile) focusAt($('#oid'), true);
    else document.activeElement?.blur();
  }
  function refresh() {
    const kind = val('okind') || (form.item ? Players.fromKey(form.item.id).kind : 'movie');
    if ($('#episodeBox')) {
      $('#episodeBox').hidden = kind === 'movie';
      $('#oseasonBox').hidden = kind !== 'tv';
    }
    const imdb =
      /^tt\d/i.test(val('oid')) || /imdb\.com\//i.test(val('oid')) || /^[mt]tt/.test(form.item?.id || '');
    const mal = kind === 'mal' || /^l/.test(form.item?.id || '');
    const allowed = (k) =>
      mal
        ? k === 'vidarium'
        : imdb
          ? ['vidarium', 'binge'].includes(k)
          : kind === 'anime'
            ? !['binge', 'mapple'].includes(k)
            : true;
    if (!allowed(form.provider)) form.provider = 'vidarium';
    const p = form.provider;
    $$('.osource').forEach((b) => {
      const key = b.dataset.act.split(':')[1];
      b.disabled = !allowed(key);
      b.classList.toggle('chosen', key === p);
      b.setAttribute('aria-pressed', String(key === p));
    });
    $$('[data-only]').forEach((e) => (e.hidden = !e.dataset.only.split(' ').includes(p)));
    const info = Players.provider(p);
    const warning =
      (p === 'vidrift' ? 'VidRift discloses advertising. ' : '') +
      info.name +
      ' opens an external frame without sandbox restrictions.';
    $('#odisclosure').innerHTML =
      '<small>' + (info.confirm ? warning : esc(info.origin.slice(8))) + '</small>';
    if (p !== 'vidarium') {
      const room = val('oparty');
      clearSecrets();
      if (p === 'mapple' && $('#oparty')) $('#oparty').value = room;
    }
    for (const [key, id] of [
      ['options', 'oplayerOptions'],
      ['tokens', 'ocredentials'],
    ]) {
      const b = $('[data-act="online:' + key + '"]');
      if (b) b.setAttribute('aria-expanded', String(!$('#' + id).hidden));
    }
  }
  function clearSecrets() {
    for (const id of ['ofebbox', 'otorbox', 'oparty']) if ($('#' + id)) $('#' + id).value = '';
    for (const id of ['oconsent', 'owrite']) if ($('#' + id)) $('#' + id).checked = false;
  }
  function discard() {
    clearSecrets();
    form = null;
  }
  function readOptions() {
    const opt = {};
    for (const k of Object.keys(Players.defaults)) {
      const el = $('#o' + k);
      opt[k] =
        k === 'back' ? (el.checked ? 'close' : '') : el.type === 'checkbox' ? el.checked : el.value.trim();
    }
    return Players.options(opt);
  }
  function quick(item, season, episode) {
    if (!Family.allowed(item)) return;
    const c = Players.fromKey(item.id);
    let provider = profile.online?.provider || 'vidrift';
    if (
      c.mal ||
      (c.id.startsWith('tt') && provider !== 'binge') ||
      (c.kind === 'anime' && ['mapple', 'binge'].includes(provider))
    )
      provider = 'vidarium';
    const o = Players.options(profile.online?.options);
    const h = profile.history.find((x) => x.online && x.item.id === item.id);
    if (c.kind === 'tv') c.season = season ?? h?.online.season ?? 1;
    if (c.kind !== 'movie') c.episode = episode ?? h?.online.episode ?? 1;
    const resume =
      h &&
      o.resume &&
      (h.online.season ?? 1) === (c.season ?? 1) &&
      (h.online.episode ?? 1) === (c.episode ?? 1);
    const position = c.kind === 'tv' && o.resume ? Experience.progress(item.id, c.season, c.episode) : null;
    const t = position ? (position.done ? 0 : Math.floor(position.time)) : resume ? Math.floor(h.time) : 0;
    const preferred = provider === 'vidrift' ? Tracks.plans(c, profile.langs)[0] : null;
    const audioLang = preferred ? preferred.lang : item.lang;
    const desiredSub = Tracks.desiredSubtitle(audioLang, item, profile.langs);
    const sessionOpts = desiredSub ? { ...o, lang: desiredSub } : o;
    const launchOpts = { ...sessionOpts, autoplay: preferred ? false : o.autoplay };
    const src = Players.link(provider, c, launchOpts, { tv, t });
    const fromDetails = overlay === 'details';
    if (overlay) closeLayer();
    launch(provider, c, item, sessionOpts, src, t, false, provider === 'vidrift', preferred, desiredSub);
    session.fromDetails = fromDetails;
  }
  function submit() {
    const o = readOptions(),
      p = form.provider;
    if (form.mode === 'prefs') {
      profile.online = { provider: p, options: o };
      persist();
      discard();
      closeLayer();
      if (page === 'settings') navigate('settings');
      notify('Playback preferences saved.');
      return;
    }
    const c = form.item ? Players.fromKey(form.item.id) : Players.identify(val('okind'), val('oid'));
    const ep = Players.episodeNumbers({
      season: c.kind === 'tv' ? val('oseason') : '',
      episode: c.kind === 'movie' ? '' : val('oepisode'),
    });
    Object.assign(c, ep);
    const history = form.history || profile.history.find((h) => h.item.id === c.key && h.online);
    const prev = history?.online,
      manualT = val('ostart');
    if (o.resume && prev && c.kind !== 'movie' && c.season == null && c.episode == null) {
      if (c.kind === 'tv') c.season = prev.season;
      c.episode = prev.episode;
    }
    const same = prev && (c.season ?? 1) === (prev.season ?? 1) && (c.episode ?? 1) === (prev.episode ?? 1);
    const time = manualT !== '' ? manualT : o.resume && same ? Math.floor(history.time) : null;
    const autoSub =
      !o.lang && form.item ? Tracks.desiredSubtitle(form.item.lang, form.item, profile.langs) : '';
    const launchOpts = autoSub ? { ...o, lang: autoSub } : o;
    const src = Players.link(p, c, launchOpts, {
      tv,
      t: time,
      party: val('oparty'),
      servers: val('obinge').replace(/\s+/g, ''),
      febbox: val('ofebbox'),
      torbox: val('otorbox'),
      consent: checked('oconsent'),
    });
    const title = form.item ||
      catalogue.get(c.key) || {
        id: c.key,
        title:
          (c.mal ? 'MyAnimeList' : c.kind === 'anime' ? 'AniList' : c.kind === 'tv' ? 'TV' : 'Movie') +
          ' · ' +
          c.id,
        cast: '',
        year: '',
        lang: '',
        genres: [],
        score: 0,
        plot: 'Opened by ID',
        length: '',
      };
    catalogue.set(c.key, title);
    const clipboard = p === 'vidarium' && checked('owrite');
    discard();
    closeLayer();
    launch(p, c, title, launchOpts, src, time, clipboard, false, null, autoSub);
  }
  function action(v, b) {
    if (v === 'manual' || v === 'prefs') {
      configure(null, null, v);
      return;
    }
    if (v === 'configure') {
      configure(detail);
      return;
    }
    if (v === 'submit') {
      submit();
      return;
    }
    if (v === 'options' || v === 'tokens') {
      const panel = $(v === 'options' ? '#oplayerOptions' : '#ocredentials');
      panel.hidden = !panel.hidden;
      b.setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden) b.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (Object.hasOwn(Players.providers, v)) {
      if (form.provider !== v) clearSecrets();
      form.provider = v;
      refresh();
      return;
    }
    if (!session) return;
    if (v === 'leave') {
      exit();
      return;
    }
    if (v === 'retry') {
      const m = session.item;
      session.fromDetails = false;
      exit();
      configure(m);
      return;
    }
    if (v === 'expand' && session.drawer) drawer();
    if (v === 'drawer') {
      drawer();
      return;
    }
    if (v === 'apply') {
      applyRemote();
      return;
    }
    if (v === 'party') {
      send('party', 'start');
      return;
    }
    if (v === 'state') {
      send('state');
      return;
    }
    if (v === 'episode') {
      episode();
      return;
    }
    if (v === 'focus') {
      if (session.drawer) drawer();
      $('#onlineFrame').focus();
      return;
    }
    transport(v);
  }

  function status(text) {
    if ($('#ostatus')) $('#ostatus').textContent = text;
    if ($('#drawerStatus')) $('#drawerStatus').textContent = text;
  }
  function launch(
    provider,
    content,
    item,
    options,
    src,
    time,
    clipboard,
    smart = false,
    preferred = null,
    desiredSub = '',
  ) {
    if (!Family.allowed(item)) return;
    Tracks.stop();
    clearTimeout(noticeTimer);
    $('#notice').classList.remove('on');
    const prior = document.activeElement;
    root.inert = true;
    document.body.classList.add('playing');
    const s = (session = {
      provider,
      smart,
      preferred,
      desiredSub,
      content,
      item,
      options,
      prior,
      time: Number(time ?? 0),
      duration: 0,
      paused: !options.autoplay,
      muted: options.muted,
      volume: 1,
      speed: 1,
      server: options.server,
      ready: false,
      queue: [],
      pending: new Map(),
      lastSave: -1,
      completed: false,
      drawer: false,
      loaded: false,
    });
    cinema.className = 'onlineMode';
    cinema.onpointermove = null;
    cinema.innerHTML =
      '<div class="oscreen"><div class="oframebox"></div>' +
      '<div class="playerMenu">' +
      (mobile ? tool('online:leave', 'back', 'Back') + tool('online:expand', 'expand', 'Full screen') : '') +
      tool('online:drawer', 'gear', 'Playback options') +
      '</div>' +
      '<div hidden><b id="oname"></b><small id="ostatus" role="status"></small><span id="ometrics"></span></div>' +
      '<div class="odrawer" hidden></div></div>';
    renderState();
    const frame = document.createElement('iframe');
    s.frame = frame;
    frame.id = 'onlineFrame';
    frame.title = name(provider) + ' · ' + item.title;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allowFullscreen = true;
    frame.setAttribute(
      'allow',
      "autoplay; fullscreen; encrypted-media; picture-in-picture; presentation; camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write" +
        (clipboard ? '' : " 'none'") +
        "; payment 'none'; usb 'none'",
    );
    if (!Players.provider(provider).confirm)
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
    frame.style.borderRadius = options.radius + 'px';
    frame.addEventListener('load', () => {
      if (s !== session) return;
      const first = !s.loaded;
      s.loaded = true;
      if (provider === 'vidrift') {
        if (s.preferred && options.autoplay && first) {
          s.kick = setTimeout(() => {
            if (session === s && !s.kicked) {
              s.kicked = true;
              post({ type: 'vidrift:play' });
            }
          }, 4200);
        }
        post({ type: 'vidrift:get-state' });
        post({ type: 'vidrift:fullscreen-state', on: cinema.classList.contains('owide') });
        if (first && time != null) post(Players.command(provider, 'seek', Number(time)));
        if (!smart && options.quality) post(Players.command(provider, 'quality', options.quality));
        if (s.desiredSub === 'en') post(Players.command(provider, 'subtitles', 'en'));
        post({
          type: 'vidrift:set',
          subtitleStyle: { size: options.subsize, color: '#' + options.subcolor },
        });
        if (!smart && options.server) post(Players.command(provider, 'server', options.server));
      }
      if (!['vidarium', 'binge'].includes(provider) && !s.ready) {
        markReady();
        status('Player loaded · use its controls if prompted');
      }
    });
    s.timer = setTimeout(() => {
      if (session !== s) return;
      if (!s.ready || !s.activity) {
        status('No playback signal yet. Try another player.');
        if (tv && !s.drawer) drawer();
        else notify('No playback signal. Open playback options to try another player.');
      }
    }, 16000);
    if (provider === 'binge' && time != null) s.queue.push({ command: 'seek', value: Number(time) });
    frame.src = src;
    $('.oframebox').append(frame);
    if (tv) {
      cinema.tabIndex = -1;
      cinema.focus({ preventScroll: true });
    } else document.activeElement?.blur();
  }
  function post(packet) {
    if (!session) return;
    session.frame.contentWindow?.postMessage(packet, Players.provider(session.provider).origin);
  }
  function send(command, value) {
    const s = session;
    if (!s) return;
    const packet = Players.command(s.provider, command, value);
    if (!s.ready) {
      s.queue = s.queue.filter(
        (x) =>
          x.command !== command &&
          !(['play', 'pause'].includes(command) && ['play', 'pause'].includes(x.command)),
      );
      s.queue.push({ command, value });
      status('Waiting for the player to be ready…');
      return;
    }
    post(packet);
    if (s.provider === 'vidarium') {
      clearTimeout(s.pending.get(command));
      s.pending.set(
        command,
        setTimeout(() => {
          if (session !== s) return;
          s.pending.delete(command);
          status('No confirmation for ' + command + '. Try the controls inside the video.');
        }, 6000),
      );
    }
  }
  function markReady() {
    const s = session;
    if (!s || s.ready) return;
    s.ready = true;
    status('Ready · ' + name(s.provider));
    for (const task of s.queue.splice(0)) send(task.command, task.value);
  }
  function renderState() {
    const s = session;
    if (!s) return;
    const label =
      s.content.kind === 'tv'
        ? 'S' + (s.content.season ?? 1) + ' E' + (s.content.episode ?? 1)
        : s.content.kind === 'anime'
          ? 'Episode ' + (s.content.episode ?? 1)
          : 'Movie';
    s.label = label;
    $('#oname').textContent = s.item.title + ' · ' + label;
    $('#ometrics').textContent =
      clock(s.time) + (s.duration ? ' / ' + clock(s.duration) : '') + '  ·  ' + s.speed + '×';
    const mute = $('[data-act="online:mute"]'),
      toggle = $('[data-act="online:toggle"]');
    if (mute) mute.innerHTML = icon(s.muted ? 'mute' : 'volume');
    if (toggle) toggle.innerHTML = icon(s.paused ? 'play' : 'pause');
    if ($('#odiagnostic'))
      $('#odiagnostic').textContent = [
        name(s.provider),
        s.server,
        s.quality,
        s.subtitle,
        s.muted ? 'Muted' : Math.round(s.volume * 100) + '%',
        s.lastAck,
      ]
        .filter(Boolean)
        .join(' · ');
  }
  function save(force = false) {
    const s = session;
    if (
      !s ||
      !profile?.remember ||
      !s.activity ||
      (!force && s.lastSave >= 0 && Math.abs(s.lastSave - s.time) < (profile.low ? 8 : 3))
    )
      return;
    if (!s.completed && !(s.duration > 0 && s.time > 0.25 && s.time <= s.duration + 2)) return;
    s.lastSave = s.time;
    Experience.record(s);
    profile.history = profile.history.filter((h) => h.item.id !== s.item.id);
    if (!s.completed && s.time / s.duration < 0.985) {
      const online = { provider: s.provider, season: s.content.season, episode: s.content.episode };
      profile.history.unshift({
        item: s.item,
        label: s.label,
        time: s.time,
        duration: s.duration,
        online,
      });
    }
    profile.history = profile.history.slice(0, 60);
    persist();
  }
  function moveEpisode(season, episode) {
    const s = session;
    if (s.content.kind === 'movie' || !episode) return;
    if (s.content.kind === 'anime') season = null;
    else season = season ?? s.content.season ?? 1;
    if (s.content.episode === episode && s.content.season === season) return;
    // The previous title may have reached the end. Never apply its timestamp to the next one.
    save(true);
    s.content.episode = episode;
    s.content.season = season;
    // Keep an open episode picker in sync without overwriting a pending edit.
    for (const [id, n] of [
      ['rseason', season],
      ['repisode', episode],
    ]) {
      const input = $('#' + id);
      if (input && input.value === input.dataset.start && input !== document.activeElement) {
        input.dataset.start = input.value = String(n);
      }
    }
    if (s.smart) {
      s.preferred = null;
      s.setAudio = null;
      s.setQuality = null;
      s.setSub = null;
      s.done = false;
      s.requested = null;
    }
    s.time = 0;
    s.duration = 0;
    s.lastSave = -1;
    s.completed = false;
    s.activity = false;
    status('Episode ' + episode);
    renderState();
  }
  function onMessage(e) {
    const s = session;
    if (!s) return;
    const msg = Players.receive(s.provider, s.content, s.frame.contentWindow, e);
    if (!msg) return;
    const event = msg.name;
    if (
      s.provider === 'vidrift' &&
      event === 'state' &&
      (s.content.kind !== 'tv' ||
        ((msg.season == null || msg.season === (s.content.season ?? 1)) &&
          (msg.episode == null || msg.episode === (s.content.episode ?? 1))))
    ) {
      Tracks.steer(s, e.data, post);
      if (s.preferred && s.options.autoplay && !s.kicked && (s.done || s.setQuality || s.setAudio)) {
        s.kicked = true;
        post({ type: 'vidrift:play' });
      }
    }
    if (s.provider === 'vidrift' && event === 'error' && msg.reason === 'click-required' && tv && !s.drawer)
      s.frame.focus();
    if (s.provider === 'binge' && event !== 'error') markReady();
    if (event === 'buffering') {
      status(msg.on ? 'Buffering…' : 'Connected');
      return;
    }
    if (event === 'close') {
      const sameEpisode =
        (msg.episode == null || msg.episode === (s.content.episode ?? 1)) &&
        (msg.season == null || msg.season === (s.content.season ?? 1));
      if (sameEpisode && !s.completed && msg.time != null) {
        if (msg.duration > 0) s.duration = msg.duration;
        if (s.duration && msg.time <= s.duration + 2) {
          s.time = msg.time;
          s.activity = true;
        }
      }
      exit();
      return;
    }
    if (event === 'error') {
      clearTimeout(s.timer);
      const reason = msg.reason || msg.command || 'No playable source';
      status('Playback issue · ' + reason);
      if (reason !== 'click-required') {
        notify('Unable to play. Try another player.');
        if (tv && !s.drawer) drawer();
      }
      return;
    }
    if (event === 'ack') {
      if (!s.pending.has(msg.cmd)) return;
      clearTimeout(s.pending.get(msg.cmd));
      s.pending.delete(msg.cmd);
      s.lastAck = msg.cmd + (msg.ok ? ' accepted' : ' refused');
      if (!msg.ok) notify('Player refused ' + msg.cmd + '.');
      status(s.lastAck);
      renderState();
      return;
    }
    if (event === 'fullscreen' || event === 'theatre') {
      expand(!!msg.on, !!msg.fill);
      return;
    }
    if (event === 'ambient' || event === 'hidden' || event === 'visible' || event === 'nextup') return;
    if (['play', 'pause', 'ready', 'state', 'time', 'episode', 'seeked'].includes(event)) markReady();
    if (msg.episode != null) {
      if (!s.content.episode || ['time', 'state', 'episode', 'ready', 'play'].includes(event))
        moveEpisode(msg.season, msg.episode);
      else if (
        s.content.episode !== msg.episode ||
        (msg.season != null && s.content.kind === 'tv' && (s.content.season ?? 1) !== msg.season)
      )
        return;
    }
    if (event === 'episode') s.completed = false;
    if (event === 'play') {
      s.paused = false;
      s.completed = false;
      status('Playing · ' + name(s.provider));
    }
    if (event === 'pause') {
      s.paused = true;
      status('Paused');
    }
    if (event === 'skip') status('Skipped ' + (msg.part || 'video segment'));
    if (event === 'server') status('Server · ' + (msg.server || name(s.provider)));
    if (event === 'seeking') status('Seeking…');
    if (event === 'seeked') status('At ' + clock(msg.time ?? s.time));
    if (event === 'ended') {
      s.completed = true;
      s.paused = true;
      status('Playback finished');
    }
    for (const k of ['paused', 'muted', 'volume', 'speed', 'server', 'quality', 'subtitle'])
      if (msg[k] != null) s[k] = msg[k];
    if (msg.duration > 0) s.duration = msg.duration;
    // A new episode starts its own timeline. Ignore the outgoing episode's time during the change.
    if (msg.time != null && event !== 'seeking' && event !== 'episode') s.time = msg.time;
    if (['time', 'play', 'pause', 'seeked', 'ended', 'state', 'skip'].includes(event)) s.activity = true;
    renderState();
    save(['pause', 'seeked', 'ended'].includes(event));
  }
  function drawer() {
    const s = session;
    if (!s) return;
    s.drawer = !s.drawer;
    const el = $('.odrawer');
    el.hidden = !s.drawer;
    if (!s.drawer) {
      el.innerHTML = '';
      if (tv) cinema.focus({ preventScroll: true });
      else focusAt($('[data-act="online:drawer"]'), true);
      return;
    }
    const vid = s.provider === 'vidarium',
      cine = s.provider === 'cinelite',
      binge = s.provider === 'binge',
      mapple = s.provider === 'mapple',
      ep = s.content.kind !== 'movie';
    const speed = htmlChoices(
      'rspeed',
      'Playback speed',
      [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4],
      s.speed,
    );
    el.innerHTML =
      '<div class="orow"><h2>Playback options</h2>' +
      tool('online:drawer', 'x', 'Close controls') +
      '</div><b>' +
      esc(s.item.title) +
      '</b><small id="odiagnostic"></small><small id="drawerStatus" role="status">' +
      esc($('#ostatus')?.textContent) +
      '</small><div class="actions">' +
      pill('online:leave', 'Back', 'back') +
      pill('online:retry', 'Change player') +
      pill('online:expand', 'Full screen', 'expand') +
      '</div>' +
      (ep
        ? '<h3>Choose episode</h3><div class="ofields">' +
          (s.content.kind === 'tv' ? num('rseason', 'Season', s.content.season ?? 1) : '') +
          num('repisode', 'Episode', s.content.episode ?? 1) +
          '</div>' +
          pill('online:episode', 'Go to episode', 'next')
        : '') +
      (mapple
        ? ''
        : '<h3>Playback</h3><div class="ofields">' +
          (binge ? '' : picker('rquality', 'Quality', qualities, s.options.quality)) +
          (cine
            ? ''
            : (binge ? '' : speed) +
              num('rtime', 'Go to second', '', Math.floor(s.time)) +
              num('rvolume', 'Volume · %', Math.round(s.volume * 100)) +
              (binge
                ? ''
                : field('rsub', 'Subtitles', s.subtitle || s.options.lang, 'te, en, off') +
                  field('rserver', 'Server', s.server, 'Player default'))) +
          '</div>' +
          pill('online:apply', 'Apply changes', 'done', 'primary')) +
      '<div class="actions">' +
      (cine || mapple || binge ? '' : pill('online:state', 'Refresh state')) +
      (vid ? pill('online:party', 'Start watch party') : '') +
      pill('online:focus', 'Focus video') +
      '</div><small>Available languages, servers and quality depend on the video. Use the player itself for any controls it does not expose.</small>';
    el.querySelectorAll('input,select').forEach((x) => (x.dataset.start = x.value));
    renderState();
    focusAt(el.querySelector('button'), true);
  }
  function applyRemote() {
    const s = session;
    const tasks = [];
    const changed = (id) => $('#' + id) && $('#' + id).dataset.start !== val(id);
    if (changed('rquality')) tasks.push(['quality', val('rquality') || 'auto']);
    if (changed('rspeed')) tasks.push(['speed', val('rspeed')]);
    if (val('rtime')) tasks.push(['seek', val('rtime')]);
    if (changed('rvolume')) tasks.push(['volume', Players.number(val('rvolume'), 0, 100, 'Volume') / 100]);
    if (changed('rsub')) tasks.push(['subtitles', val('rsub') || 'off']);
    if (changed('rserver') && val('rserver')) tasks.push(['server', val('rserver')]);
    for (const t of tasks) Players.command(s.provider, ...t);
    for (const t of tasks) send(...t);
    if (tasks.length) status('Sent changes to ' + name(s.provider));
    drawer();
  }
  function episode() {
    const s = session,
      pos = Players.episodeNumbers({ season: val('rseason'), episode: val('repisode') });
    if (!pos.episode) throw Error('Enter an episode number.');
    if (s.provider === 'vidarium') {
      send('episode', { season: pos.season ?? 1, episode: pos.episode });
      status('Episode requested.');
      drawer();
      return;
    }
    // Providers without an absolute episode command open the requested episode in a new frame.
    const c = { ...s.content, ...pos };
    const src = Players.link(s.provider, c, s.options, { tv, t: 0 });
    exit(false);
    launch(s.provider, c, s.item, s.options, src, 0, false);
  }
  function expand(on, windowOnly = false) {
    const s = session;
    if (!s) return;
    cinema.classList.toggle('owide', on);
    if (!windowOnly && !tv) {
      const promise = on
        ? cinema.requestFullscreen?.()
        : document.fullscreenElement
          ? document.exitFullscreen()
          : null;
      if (mobile) {
        if (on) {
          promise?.then?.(() => screen.orientation?.lock?.('landscape')?.catch?.(() => {})).catch(() => {});
          if (!promise) screen.orientation?.lock?.('landscape')?.catch?.(() => {});
        } else {
          try {
            screen.orientation?.unlock?.();
          } catch {}
        }
      } else promise?.catch(() => {});
    }
    if (s.provider === 'vidrift') post({ type: 'vidrift:fullscreen-state', on });
    if (s.provider === 'cinelite') post({ type: 'CINELITE_THEATRE_STATE', on });
  }
  function transport(cmd) {
    const s = session;
    if (!s) return;
    if (cmd === 'exit') {
      exit();
      return;
    }
    if (cmd === 'expand') {
      expand(!cinema.classList.contains('owide'));
      return;
    }
    if (s.provider === 'mapple') {
      status('Use the video controls inside Mapple.');
      return;
    }
    if (cmd === 'toggle') cmd = s.paused ? 'play' : 'pause';
    if (s.provider === 'cinelite' && !s.options.channel && ['play', 'pause'].includes(cmd)) {
      status('Use CineLite’s play button or turn on Channel controls.');
      return;
    }
    if (['play', 'pause'].includes(cmd)) send(cmd);
    if (cmd === 'mute') send('mute', !s.muted);
    if (['rewind', 'forward'].includes(cmd)) {
      const delta = (cmd === 'forward' ? 1 : -1) * s.options.seek;
      if (s.provider === 'vidrift') post({ type: 'vidrift:skip', seconds: delta });
      else if (s.provider === 'cinelite') status('Seek inside CineLite.');
      else send('seek', Math.max(0, Math.min(s.duration || 604800, s.time + delta)));
    }
  }
  function back() {
    if (document.activeElement === session.frame && tv) {
      cinema.focus({ preventScroll: true });
      drawer();
    } else if (session.drawer) drawer();
    else if (cinema.classList.contains('owide')) expand(false);
    else exit();
  }
  function exit(repaint = true) {
    if (!session) return;
    const s = session;
    save(true);
    session = null;
    clearTimeout(s.timer);
    clearTimeout(s.kick);
    s.pending.forEach((t) => clearTimeout(t));
    s.queue.length = 0;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (mobile) {
      try {
        screen.orientation?.unlock?.();
      } catch {}
    }
    s.frame.remove();
    cinema.replaceChildren();
    cinema.className = '';
    document.body.classList.remove('playing');
    root.inert = false;
    if (repaint && ['home', 'movie', 'tv', 'saved'].includes(page)) {
      const y = scrollY,
        index = slide;
      navigate(page);
      if ($('#feature')) displaySlide(index);
      scrollTo(0, y);
      const act = s.prior?.dataset.act;
      Experience.restoreRail(act);
      if (act && /^[a-z0-9:-]+$/i.test(act)) focusAt($('[data-act="' + act + '"]'));
    } else if (repaint) focusAt(s.prior, true);
    if (repaint && s.fromDetails && s.content.kind === 'tv') {
      detail = s.item;
      Library.details(s.item, s.content);
    }
  }
  function key(e) {
    if (session.drawer) return false;
    if (tv && document.activeElement?.closest('.playerMenu')) {
      if (e.key === 'Enter') return false;
      if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        cinema.focus({ preventScroll: true });
        return true;
      }
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') drawer();
      else transport(e.key === 'ArrowLeft' ? 'rewind' : 'forward');
      return true;
    }
    if (
      (tv && e.key === 'Enter' && document.activeElement !== $('.playerMenu button')) ||
      e.key === ' ' ||
      e.key === 'MediaPlayPause'
    ) {
      e.preventDefault();
      transport('toggle');
      return true;
    }
    if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      transport('expand');
      return true;
    }
    return false;
  }
  window.addEventListener('message', onMessage);
  window.addEventListener('pagehide', () => {
    if (session) exit(false);
    discard();
  });
  document.addEventListener('fullscreenchange', () => {
    if (session && !document.fullscreenElement && cinema.classList.contains('owide')) expand(false, true);
  });
  return {
    action,
    configure,
    quick,
    discard,
    transport,
    back,
    key,
    active: () => !!session,
    scope: () => (session?.drawer ? $('.odrawer') : cinema),
  };
})();
