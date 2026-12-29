'use strict';
const icons = {
  sports: '<path d="M6 4h12v4a6 6 0 0 1-12 0ZM6 5H3v2a3 3 0 0 0 3 3m12-5h3v2a3 3 0 0 1-3 3M12 14v5m-4 2h8"/>',
  iptv: '<rect x="2" y="5" width="20" height="15" rx="3"/><path d="m9 2 3 3 3-3m-5 8v-3l5 3-5 3z"/>',
  refresh: '<path d="M20.3 9a8.7 8.7 0 1 0 .1 6M21 3v6h-6"/>',
  search: '<circle cx="10.7" cy="10.7" r="7.9"/><path d="m16.4 16.4 5 5"/>',
  play: '<path fill="currentColor" stroke="none" d="M5 3.9q0-2 1.9-1L21 11q1.6 1 0 2L6.9 21.1Q5 22 5 20.1Z"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6m0-10v.4"/>',
  gear: '<path d="m9 4 1-2h4l1 2 2 .9 2-.5 2 3.5-1.4 1.7v4.8l1.4 1.7-2 3.5-2-.5-2 .9-1 2h-4l-1-2-2-.9-2 .5-2-3.5 1.4-1.7V9.6L3 7.9l2-3.5 2 .5Z"/><circle cx="12" cy="12" r="3.5"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  x: '<path d="m5 5 14 14M5 19 19 5"/>',
  back: '<path d="M20 12H4l8-8M4 12l8 8"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  prev: '<path d="m15 5-7 7 7 7"/>',
  done: '<path d="m4 12 5 5L20 6"/>',
  out: '<path d="M6 18 18 6M7 6h11v11"/>',
  edit: '<path d="m4 15 12-12 5 5L9 20l-6 1Zm10-10 5 5"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5"/>',
  volume: '<path d="m3 9 4 0 5-5v16l-5-5H3Zm13-1q4 4 0 8m3-11q6 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6"/>',
  home: '<path d="M3 10 12 3l9 7v11h-6v-7H9v7H3Z"/>',
  movie: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 4l3 5m3-5 3 5m2-5 3 5"/>',
  tv: '<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M9 21h6"/>',
  discover: '<circle cx="12" cy="12" r="10"/><path d="M16 8 13.5 13.5 8 16l2.5-5.5Z"/>',
  saved: '<path d="M6 3h12v18l-6-4-6 4Z"/>',
};
function icon(k) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="none">' +
    icons[k] +
    '</svg>'
  );
}
function btn(action, html, cls = '', label = '') {
  return (
    '<button data-act="' +
    esc(action) +
    '" class="' +
    cls +
    '"' +
    (label ? ' aria-label="' + esc(label) + '" title="' + esc(label) + '"' : '') +
    '>' +
    html +
    '</button>'
  );
}
const tool = (act, k, label, cls = '') => btn(act, icon(k), 'round ' + cls, label);
const pill = (act, label, k = '', cls = '') => btn(act, (k ? icon(k) : '') + esc(label), 'pill ' + cls);
const root = $('#app'),
  layer = $('#layer'),
  cinema = $('#cinema');
const brand = '<div class="brand"><img src="art/mark.png" alt="">OTT<span>Pro</span></div>';
let loadedPages = {};
let page = 'profiles',
  draft = null,
  step = 0,
  manage = false,
  editing = -1,
  slide = 0,
  slides = [],
  paused = false,
  heroTimer,
  overlay = '',
  detail = null,
  returnFocus = null,
  query = '',
  genre = '',
  language = '',
  sort = 'Picks',
  noticeTimer,
  onlinePage = 1,
  searchTimer,
  revision = 0,
  modalSeq = 0,
  searchSeq = 0;
const tabs = {
  home: 'Home',
  movie: 'Movies',
  tv: 'Series',
  iptv: 'Live TV',
  sports: 'Sports',
  discover: 'Discover',
  saved: 'My List',
};
function notify(msg) {
  const n = $('#notice');
  n.textContent = msg;
  n.classList.add('on');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => n.classList.remove('on'), 3600);
}
function focusAt(el, force = false) {
  if (el && (tv || force || document.body.classList.contains('keys'))) el.focus({ preventScroll: true });
}
function activatePage() {
  document.body.classList.toggle('inside', !!profile);
  document.body.classList.toggle('subpage', !!profile && !$('#feature'));
  scrollTo(0, 0);
  document.body.classList.remove('scrolled');
  const start =
    $('.familyQuick .quickChoice') || (page === 'home' && !$('#feature') ? $('.mainbar .active') : null);
  focusAt(
    start || root.querySelector('.primary, .choice, .person, .chip, .tile') || root.querySelector('button'),
  );
}
function avatar(index) {
  const palette = [
    '#315882,#63c3d2',
    '#aa4539,#ffab64',
    '#8452a8,#d09cf4',
    '#205147,#57cc96',
    '#b06128,#ffda67',
    '#414789,#9db0ff',
  ];
  const i = Number(index) % 6 || 0;
  return (
    '<span aria-hidden="true" class="avatar" style="background:linear-gradient(30deg,' +
    palette[i] +
    ')"><svg viewBox="0 0 100 100">' +
    '<g fill="#14151c"><ellipse cx="34" cy="43" rx="5" ry="8"/>' +
    (i % 2
      ? '<path stroke="#14151c" stroke-width="5" fill="none" stroke-linecap="round" d="M58 44q7-10 14 0"/>'
      : '<ellipse cx="66" cy="43" rx="5" ry="8"/>') +
    (i % 3 === 2
      ? '<circle cx="50" cy="66" r="8"/>'
      : '<path d="M32 61Q50 79 68 61" fill="none" stroke="#14151c" stroke-width="5" stroke-linecap="round"/>') +
    (i === 3 || i === 4 ? '<path d="M18 32h64q-2 25-18 25T50 42Q45 57 34 57T18 32"/>' : '') +
    '</g></svg></span>'
  );
}
function showProfiles() {
  Sports.stopClock();
  clearInterval(heroTimer);
  clearTimeout(searchTimer);
  revision++;
  searchSeq++;
  if (typeof IPTV !== 'undefined') IPTV.stopPreview();
  if (overlay) closeLayer();
  Library.clear();
  profile = null;
  disconnect();
  direct = {};
  loadedPages = {};
  page = 'profiles';
  manage = false;
  document.body.classList.remove('low', 'still', 'family');
  $('#ambient').style.backgroundImage = '';
  drawProfiles();
}
function drawProfiles() {
  Family.ensure();
  root.innerHTML =
    '<header class="bare">' +
    brand +
    '</header><main class="center"><div><h1>Who’s watching?</h1>' +
    '<p class="muted">' +
    (profiles.length
      ? 'Choose a profile for your own picks and watch history.'
      : 'Create your first profile to get started.') +
    '</p>' +
    '<div class="people">' +
    (manage
      ? ''
      : btn(
          'family',
          avatar(Family.member().avatar) + '<b>Family</b><small>Reviewed titles</small>',
          'person familyProfile',
        )) +
    profiles
      .map((p, i) =>
        p.family
          ? ''
          : btn(
              'user:' + i,
              avatar(p.avatar) + '<b>' + esc(p.name) + '</b>' + (manage ? icon('edit') : ''),
              'person',
            ),
      )
      .join('') +
    (!manage
      ? btn('create', '<span class="avatar add">' + icon('plus') + '</span><b>Add profile</b>', 'person')
      : '') +
    '</div>' +
    (profiles.length > 1 || manage
      ? pill('manage', manage ? 'Done' : 'Manage profiles', manage ? 'done' : 'edit')
      : '') +
    '</div></main>';
  activatePage();
}
function setup(i = -1) {
  editing = i;
  step = profiles[i]?.family ? 1 : 0;
  page = 'setup';
  draft =
    i >= 0
      ? JSON.parse(JSON.stringify(profiles[i]))
      : {
          name: 'User ' + profiles.length,
          avatar: profiles.length % 6,
          langs: [],
          genres: [],
          kind: 'Both',
          saved: [],
          history: [],
          recent: [],
          remember: true,
          still: false,
          low: false,
        };
  drawSetup();
}
function drawSetup(action) {
  const titles = [
    editing < 0 ? 'Create a profile' : 'Edit profile',
    'What do you watch?',
    'Pick your favourites',
  ];
  let body;
  if (step === 0) {
    body =
      '<p class="muted">Choose a face and a name.</p><div class="faces">' +
      Array.from({ length: 6 }, (_, i) =>
        btn('face:' + i, avatar(i), 'choice ' + (draft.avatar === i ? 'chosen' : ''), 'Avatar ' + (i + 1)),
      ).join('') +
      '</div><label class="field">Profile name<input id="name" autocomplete="off" maxlength="24" value="' +
      esc(draft.name) +
      '"></label>';
  } else if (step === 1) {
    body =
      '<p class="muted">Choose languages in order. Your first choice gets priority on Home and for VidRift audio.</p><div class="languages">' +
      Object.entries(languages)
        .map(([k, v], i) =>
          btn(
            'lang:' + k,
            '<span>' +
              esc(draft.family ? k.toUpperCase() : scriptNames[i]) +
              '</span><b>' +
              v +
              '</b>' +
              (draft.langs.includes(k) ? icon('done') : ''),
            'choice glass ' + (draft.langs.includes(k) ? 'chosen' : ''),
          ),
        )
        .join('') +
      '</div>';
  } else {
    body =
      '<p class="muted">Choose a few genres or leave them open.</p><div class="chips">' +
      interests
        .map((g) => btn('genre:' + g, g, 'chip ' + (draft.genres.includes(g) ? 'chosen' : '')))
        .join('') +
      '</div><h3>What should we show first?</h3><div class="chips">' +
      ['Movie', 'Show', 'Both']
        .map((k) =>
          btn(
            'kind:' + k,
            k === 'Both' ? 'Both' : k === 'Movie' ? 'Movies' : 'TV shows',
            'chip ' + (draft.kind === k ? 'chosen' : ''),
          ),
        )
        .join('') +
      '</div><h3>Default player</h3><div class="chips playerchoices">' +
      Object.entries(Players.providers)
        .filter(([p]) => !draft.blockedPlayers?.includes(p))
        .map(([k, x]) =>
          btn(
            'preferred:' + k,
            esc(x.name),
            'chip ' + ((draft.online?.provider || 'vidrift') === k ? 'chosen' : ''),
          ),
        )
        .join('') +
      '</div><small>VidRift checks audio when you open a title. You can turn this off in Settings. External players may include ads.</small>';
  }
  const stepDots = draft.family ? [1, 2] : [0, 1, 2];
  const showBack = true;
  root.innerHTML =
    '<header class="bare">' +
    brand +
    '</header><main class="center"><section class="wizard"><div class="steps">' +
    stepDots.map((i) => '<i class="' + (i <= step ? 'lit' : '') + '"></i>').join('') +
    '</div><h1>' +
    titles[step] +
    '</h1>' +
    body +
    '<div class="actions">' +
    (showBack ? pill('setupback', 'Back', 'back') : '') +
    (editing >= 0 && step === 0 ? pill('remove', 'Delete', '', 'danger') : '') +
    pill(
      'continue',
      step === 2 ? (editing < 0 ? 'Start watching' : 'Save changes') : 'Continue',
      step === 2 ? 'done' : 'next',
      'primary',
    ) +
    '</div></section></main>';
  activatePage();
  if (action) focusAt($('[data-act="' + action + '"]'));
}
function nextStep() {
  if (!step) {
    draft.name = $('#name').value.trim();
    if (!draft.name) return notify('Choose a profile name.');
    if (profiles.some((p, i) => i !== editing && p.name.toLowerCase() === draft.name.toLowerCase()))
      return notify('That name is already in use.');
  }
  if (step === 1 && !draft.langs.length) return notify('Pick at least one language.');
  if (step < 2) {
    step++;
    drawSetup();
    return;
  }
  if (editing >= 0) profiles[editing] = draft;
  else profiles.splice(profiles.indexOf(Family.member()), 0, draft);
  persist();
  signIn(draft);
}
function signIn(p) {
  if (!p.online?.provider) {
    p.online = { ...p.online, provider: 'vidrift' };
    persist();
  }
  profile = p;
  registerSaved();
  if (p.family) for (const m of p.approved) catalogue.set(m.id, m);
  paused = p.still || (tv && p.low) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  applyPrefs();
  Feed.begin();
  navigate('home');
  Feed.refresh();
}
function applyPrefs() {
  document.body.classList.toggle('family', Family.active());
  document.body.classList.toggle('low', !!profile.low);
  document.body.classList.toggle('still', !!profile.still);
}
function header() {
  return (
    '<header class="mainbar">' +
    brand +
    '<nav>' +
    Object.entries(tabs)
      .map(([k, v]) => btn('go:' + k, icon(k) + v, page === k ? 'active' : ''))
      .join('') +
    '</nav><div class="tools">' +
    (sessionToken && ['home', 'movie', 'tv', 'discover'].includes(page)
      ? tool('refresh', 'refresh', 'Refresh catalogue', Feed.running ? 'spinning' : '')
      : '') +
    tool('go:search', 'search', 'Search', page === 'search' ? 'active' : '') +
    tool('go:settings', 'gear', 'Settings', page === 'settings' ? 'active' : '') +
    (mobile ? '' : btn('switch', avatar(profile.avatar), 'who', 'Switch profile · ' + profile.name)) +
    '</div></header>'
  );
}
function scoreLabel(m) {
  if (m.imdb > 0) return '<b class="imdbMark">IMDb</b> ' + Number(m.imdb).toFixed(1);
  return m.score ? '<i>★</i> ' + Number(m.score).toFixed(1) + ' <small class="tmdbLabel">TMDB</small>' : '';
}
function star(m) {
  return m === sample
    ? ''
    : '<span class="rating" data-score="' + esc(m.id) + '">' + scoreLabel(m) + '</span>';
}
function releaseLabel(m) {
  return m.date && Number.isFinite(Date.parse(m.date))
    ? new Date(m.date + 'T00:00:00Z').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : m.year;
}
function meta(m) {
  return (
    '<div class="meta">' +
    star(m) +
    [releaseLabel(m), type(m), ...m.genres.slice(0, 2)]
      .filter(Boolean)
      .map((v) => '<span>' + esc(v) + '</span>')
      .join('') +
    '</div>'
  );
}
function logo(m, hero = false) {
  if (m.logo && original.has(m.id))
    return (
      '<img class="wordmark ' +
      (hero ? 'big' : '') +
      '" ' +
      (hero ? '' : 'loading="lazy"') +
      ' src="art/' +
      m.id +
      '-logo.png" alt="' +
      esc(m.title) +
      '">'
    );
  if (sessionToken && /^\/[A-Za-z0-9_-]+\.png$/.test(m.liveLogo))
    return (
      (hero ? '<h1 class="logoFallback">' + esc(m.title) + '</h1>' : '') +
      '<img class="wordmark ' +
      (hero ? 'big waitsForArt' : '') +
      '" loading="' +
      (hero ? 'eager' : 'lazy') +
      '" src="https://image.tmdb.org/t/p/' +
      (hero ? 'w500' : 'w300') +
      m.liveLogo +
      '" alt="' +
      esc(m.title) +
      '">'
    );
  return hero ? '<h1>' + esc(m.title) + '</h1>' : '';
}
function card(m, i, mode = 'wide') {
  if (!Family.allowed(m)) return '';
  const rank = mode === 'top',
    h = mode === 'resume' ? profile.history.find((r) => r.item.id === m.id) : null;
  const pct = h ? Math.max(1, Math.min(99, Math.round((100 * h.time) / h.duration))) : 0;
  return btn(
    (h ? 'resume:' : 'details:') + m.id,
    (rank ? '<strong class="number">' + (i + 1) + '</strong>' : '') +
      '<span class="stillpic"><img class="cover" loading="lazy" decoding="async" src="' +
      artwork(m, rank) +
      '" alt="">' +
      (h
        ? '<span class="progressinfo"><b>' +
          esc(m.title) +
          '</b><small>' +
          esc(h.label) +
          ' · ' +
          pct +
          '%</small></span><i class="progress" style="width:' +
          pct +
          '%"></i>'
        : rank
          ? '<em class="tag">' + esc(languages[m.lang] || type(m)) + '</em>'
          : logo(m)) +
      (page === 'search' && query.trim() && !h ? Library.badge(m) : '') +
      (m === sample && !h ? '<em class="tag">Play offline</em>' : '') +
      '</span>' +
      (!rank && !h
        ? '<b>' +
          esc(m.title) +
          '</b><small>' +
          star(m) +
          esc(m.year) +
          ' &nbsp; ' +
          esc(type(m)) +
          '</small>'
        : ''),
    'tile ' + mode,
    m.title,
  );
}
function row(title, items, mode = 'wide') {
  if (!items.length) return '';
  return (
    '<section class="shelf"><div class="rowhead"><h2>' +
    esc(title) +
    '</h2>' +
    (mode === 'resume' ? btn('clearhistory', 'Clear history', 'textbtn') : '') +
    (items.length > 3
      ? '<div class="arrows">' +
        tool('left', 'prev', 'Scroll left') +
        tool('right', 'next', 'Scroll right') +
        '</div>'
      : '') +
    '</div><div class="rail ' +
    mode +
    's"' +
    (profile.low
      ? ' data-mode="' + mode + '" data-shelf="' + esc(items.map((m) => m.id).join(',')) + '"'
      : '') +
    '>' +
    items.map((m, i) => card(m, i, mode)).join('') +
    '</div></section>'
  );
}
function grid(items) {
  return items.length
    ? '<div class="grid">' + items.map((m, i) => card(m, i)).join('') + '</div>'
    : '<p class="empty">No matching titles. Try another search or filter.</p>';
}
function heroHTML() {
  return (
    '<section class="hero"><div id="feature"></div><div class="strip">' +
    slides
      .map((m, i) => btn('slide:' + i, '<img src="' + artwork(m) + '" alt=""><i></i>', 'preview', m.title))
      .join('') +
    tool('pause', paused ? 'play' : 'pause', paused ? 'Start slideshow' : 'Pause slideshow') +
    '</div></section>'
  );
}
function displaySlide(n) {
  clearInterval(heroTimer);
  if (!slides.length) return;
  slide = n % slides.length;
  const m = slides[slide];
  if (!m || !$('#feature')) return;
  const prev = document.activeElement?.dataset.act;
  if (!profile.low) $('#ambient').style.backgroundImage = 'url("' + artwork(m) + '")';
  $('#feature').innerHTML =
    '<img class="cover" fetchpriority="high" src="' +
    artwork(m, false, true) +
    '" alt=""><div class="featuretext">' +
    logo(m, true) +
    '<div class="pick"><span>TOP<b>10</b></span>' +
    (m.pickRank && m.pickRank <= 10 ? '#' + m.pickRank + ' in your picks' : 'Featured for you') +
    '</div>' +
    meta(m) +
    '<p>' +
    esc(m.plot) +
    '</p><div class="actions">' +
    pill('watch', 'Play', 'play', 'primary') +
    pill('more', 'More info', 'info') +
    '</div></div>';
  $$('.preview').forEach((el, i) => el.classList.toggle('current', i === slide));
  $('.strip').classList.toggle('paused', paused);
  if (prev === 'watch' || prev === 'more') focusAt($('[data-act="' + prev + '"]'));
  if (!paused && slides.length > 1)
    heroTimer = setInterval(() => {
      if (
        !overlay &&
        !cinema.firstChild &&
        !document.hidden &&
        scrollY < 120 &&
        !(tv && document.activeElement?.closest('.hero'))
      )
        displaySlide(slide + 1);
    }, 9500);
}
function homeContent() {
  const picks = ranking().filter((m) => page === 'home' || (page === 'tv') === isTV(m));
  picks.forEach((m, i) => (m.pickRank = i + 1));
  slides = Feed.select(picks);
  slide = 0;
  const resumes = profile.history
    .map((h) => h.item)
    .filter((m) => page === 'home' || (page === 'tv') === isTV(m));
  const chosen = picks.filter((m) => profile.langs.includes(m.lang));
  const pool = chosen.length ? chosen : picks;
  const newest = pool
    .filter((m) => m.date && Feed.available(m))
    .sort(Feed.byDate)
    .slice(0, 16);
  const now = Feed.trending.filter(
    (m) => Family.allowed(m) && (page === 'home' || (page === 'tv') === isTV(m)),
  );
  let html =
    (page === 'home' ? Family.quick() : '') +
    (slides.length ? heroHTML() : Family.active() ? Family.empty() : Library.loading()) +
    (sessionToken
      ? '<div class="feedline"><span class="signal ' +
        (Feed.running ? 'pending' : '') +
        '"></span><span id="feedText" role="status">' +
        esc(Feed.info) +
        '</span></div>'
      : '') +
    row('Continue watching', resumes, 'resume') +
    (page === 'home' ? '<div id="homeIptvShelf">' + IPTV.homeShelfHTML() + '</div>' : '') +
    row('Top 10 for ' + profile.name, picks.slice(0, 10), 'top');
  const playable = picks.filter((m) => streams(m).length);
  if (page === 'home' && !sessionToken) html += row('Ready to play', playable);
  html +=
    row('Latest releases', newest) +
    row(
      'Highest rated on IMDb',
      pool
        .filter((m) => m.imdb > 0)
        .sort(Feed.byIMDb)
        .slice(0, 12),
    ) +
    row('Trending today', now.slice(0, 14));
  if (page === 'home' && sessionToken) html += row('Ready to play', playable);
  if (page !== 'tv') {
    for (const lg of new Set([...profile.langs, 'te', 'en', 'hi'])) {
      html += row(languages[lg] + ' movies', picks.filter((m) => m.lang === lg && !isTV(m)).slice(0, 16));
    }
  }
  if (page !== 'movie') html += row('Series to start', picks.filter(isTV).slice(0, 14));
  for (const g of new Set([...profile.genres, 'Drama', 'Comedy', 'Thriller'])) {
    const group = picks.filter((m) => matchesGenre(m, g)).slice(0, 12);
    if (group.length >= 2) html += row(g + (page === 'tv' ? ' TV' : ''), group);
  }
  return html;
}
function navigate(to, reset = true) {
  if (!profile) return;
  Sports.stopClock();
  clearInterval(heroTimer);
  clearTimeout(searchTimer);
  revision++;
  searchSeq++;
  if (typeof IPTV !== 'undefined') IPTV.stopPreview();
  if (overlay) closeLayer();
  Experience.reset();
  page = to;
  if (reset) {
    query = '';
    genre = '';
    language = '';
    sort = 'Picks';
    onlinePage = 1;
  }
  let html = '';
  if (['home', 'movie', 'tv'].includes(page)) html = '<div id="feed">' + homeContent() + '</div>';
  if (page === 'search')
    html =
      '<form id="searchform"><div class="searchfield">' +
      icon('search') +
      '<input type="search" maxlength="90" autocomplete="off" placeholder="Title, year, person or channel" aria-label="Search movies, shows, IPTV channels or IMDb ID" id="query"></div></form><div id="recent"></div>' +
      Experience.filters() +
      '<div id="searchGenres" class="chips"></div><div id="results"></div>';
  if (page === 'saved')
    html =
      '<h1>My List</h1>' +
      (profile.saved.length
        ? grid(profile.saved)
        : '<p class="empty">Open a title and choose “My List” to save it here.</p>' +
          pill('go:discover', 'Discover titles', 'discover', 'primary')) +
      row(
        'Continue watching',
        profile.history.map((h) => h.item),
        'resume',
      );
  if (page === 'discover')
    html =
      '<div class="discoverhead"><h1>Discover</h1>' +
      (Family.active() ? '' : pill('online:manual', 'Play by ID', 'play')) +
      ' </div><div id="filters"></div><div id="results"></div>';
  if (page === 'settings') html = settingsHTML();
  if (page === 'iptv') html = IPTV.layout();
  if (page === 'sports') html = Sports.layout();
  root.innerHTML =
    header() +
    '<main class="content ' +
    page +
    '">' +
    html +
    '<footer>' +
    btn('credits', 'About OTT Pro · TMDB & JustWatch', 'textbtn') +
    '</footer></main>';
  if ($('#feature')) displaySlide(0);
  else if (!profile.low) $('#ambient').style.backgroundImage = 'url("' + artwork(ranking()[0]) + '")';
  if (page === 'search') {
    genre = '';
    drawRecent();
    searchResults();
    $('#query').focus({ preventScroll: true });
  }
  if (page === 'discover') discover();
  activatePage();
  Experience.shelves();
  if (page === 'home') IPTV.loadHome();
  if (page === 'iptv') IPTV.mount();
  if (page === 'sports') Sports.mount();
  if (page === 'search') $('#query').focus({ preventScroll: true });
}
function drawRecent() {
  $('#recent').innerHTML =
    '<div class="chips">' +
    profile.recent
      .map(
        (v, i) =>
          '<span class="recent">' +
          btn('recall:' + i, esc(v)) +
          tool('forget:' + i, 'x', 'Remove search') +
          '</span>',
      )
      .join('') +
    '</div>';
}
function searchResults() {
  Library.search();
}
function discover(action) {
  const chips = (a, values, chosen) =>
    '<div class="chips">' +
    values.map(([k, v]) => btn(a + ':' + k, esc(v), 'chip ' + (chosen === k ? 'chosen' : ''))).join('') +
    '</div>';
  $('#filters').innerHTML =
    chips('language', [['', 'All languages'], ...Object.entries(languages)], language) +
    chips(
      'filter',
      ['', ...interests].map((g) => [g, g || 'All genres']),
      genre,
    ) +
    chips(
      'sort',
      ['Picks', 'Newest', 'IMDb rating', 'TMDB rating'].map((v) => [v, v]),
      sort,
    );
  onlinePage = (loadedPages[language || profile.langs[0]] || 0) + 1;
  let items = ranking().filter(
    (m) => (!language || m.lang === language) && (!genre || matchesGenre(m, genre)),
  );
  if (sort === 'Newest') items.sort(Feed.byDate);
  const canCheck = sessionToken && sort === 'IMDb rating' && items.some((m) => !m.imdb && Feed.checkable(m));
  if (sort === 'IMDb rating') items = items.filter((m) => m.imdb > 0).sort(Feed.byIMDb);
  if (sort === 'TMDB rating') items.sort((a, b) => b.score - a.score);
  $('#results').innerHTML =
    '<h2>' +
    items.length +
    (sort === 'IMDb rating' ? ' titles with IMDb scores</h2>' : ' titles</h2>') +
    (canCheck ? pill('checkratings', 'Get more IMDb scores', 'refresh', 'moreIMDb') : '') +
    grid(items) +
    (!Family.active() && sessionToken
      ? pill('load', 'Load more ' + languages[language || profile.langs[0]], 'plus')
      : '');
  if (action) focusAt($('[data-act="' + action + '"]'));
}
function settingsHTML() {
  const setting = (a, title, sub, label) =>
    btn(
      a,
      '<span><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span><em>' + esc(label) + '</em>',
      'setting',
    );
  return (
    '<h1>Settings</h1><section class="options"><h2>' +
    esc(mobile ? 'Preferences' : profile.name) +
    '</h2>' +
    setting(
      'edit',
      mobile ? 'Languages & preferences' : 'Profile and preferences',
      profile.langs.map((k) => languages[k]).join(' · '),
      'Edit',
    ) +
    setting('switch', 'Who’s watching?', 'Switch or create a profile', 'Switch') +
    Experience.mode() +
    setting('still', 'Reduce motion', 'Stop automatic slides and transitions', profile.still ? 'On' : 'Off') +
    (tv
      ? ''
      : setting(
          'low',
          'Simpler graphics',
          'Disable the ambient glow and blur on slower TVs',
          profile.low ? 'On' : 'Off',
        )) +
    (tv ? setting('remoteHelp', 'Using the remote', 'Playback, channels and episodes', 'Guide') : '') +
    '<h2>Playback & discovery</h2>' +
    setting(
      'online:prefs',
      'Default player',
      'Playback settings for ' + profile.name,
      profile.blockedPlayers?.includes(profile.online?.provider)
        ? 'Blocked'
        : Players.providers[profile.online?.provider]?.name || 'VidRift',
    ) +
    (profile.blockedPlayers?.length
      ? setting(
          'online:restore',
          'Blocked players',
          profile.blockedPlayers
            .map((key) => Players.providers[key]?.name)
            .filter(Boolean)
            .join(', '),
          'Reset all',
        )
      : '') +
    setting(
      'scan',
      'Check audio on open',
      'Connect to VidRift when you open a title to find audio and quality options.',
      profile.skipChecks ? 'Off' : 'On',
    ) +
    (Family.active() ? '' : setting('online:manual', 'Play by ID', 'Movie, series or anime', 'Open')) +
    setting('details:sample', 'Afterglow', 'Play the included 30-second silent short', 'Open') +
    setting(
      'network',
      'Live discovery',
      'Refresh on profile open. TMDB receives searches and Agregarr receives IMDb IDs. Applies to all profiles.',
      Feed.enabled() ? 'On' : 'Off',
    ) +
    (sessionToken
      ? setting('refresh', 'Refresh catalogue', 'Load the latest movies, series and ratings', 'Refresh')
      : '') +
    setting(
      'connect',
      'Temporary TMDB token',
      sessionToken && sessionToken !== TMDB_CREDENTIAL
        ? 'Use the bundled key again'
        : 'Override the built-in key until you leave this profile',
      sessionToken && sessionToken !== TMDB_CREDENTIAL ? 'Reset' : 'Change',
    ) +
    '<h2>Privacy</h2>' +
    setting(
      'remember',
      'Remember activity',
      'Save searches and viewing progress on this device',
      profile.remember ? 'On' : 'Off',
    ) +
    setting('clearhistory', 'Clear watch history', 'Remove all resume positions for this profile', 'Clear') +
    setting(
      'clearsearch',
      'Clear recent searches',
      'Remove all saved search terms for this profile',
      'Clear',
    ) +
    setting('credits', 'About OTT Pro', 'Privacy, data sources and credits', 'View') +
    '</section>'
  );
}

function openLayer(name, body) {
  Library.cancelCheck();
  if (!overlay) returnFocus = document.activeElement;
  overlay = name;
  modalSeq++;
  root.inert = true;
  layer.innerHTML =
    '<div class="shade"><section role="dialog" aria-modal="true" aria-label="OTT Pro" class="dialog ' +
    name +
    '">' +
    tool('close', 'x', 'Close') +
    body +
    '</section></div>';
  document.body.classList.add('modal');
  if (name === 'onlineForm') return;
  focusAt(layer.querySelector('input, .primary') || layer.querySelector('button'), true);
}
function closeLayer() {
  Library.cancelCheck();
  overlay = '';
  modalSeq++;
  layer.innerHTML = '';
  root.inert = false;
  document.body.classList.remove('modal');
  if (layer.dataset.refreshList && page === 'saved') {
    delete layer.dataset.refreshList;
    navigate('saved');
    return;
  }
  focusAt(returnFocus);
  setTimeout(Feed.flush, 0);
}
function confirmBox(name, msg, button) {
  openLayer(
    'confirm',
    '<h2>' +
      esc(msg) +
      '</h2><div class="actions">' +
      pill('close', 'Cancel', '', 'primary') +
      pill('confirm:' + name, button, '', 'danger') +
      '</div>',
  );
}
function saved(m) {
  return profile.saved.some((s) => m.id === s.id);
}
function saveBtn(m) {
  return pill('save', saved(m) ? 'In My List' : 'My List', saved(m) ? 'done' : 'plus');
}
function outside(url, title) {
  return '<a rel="noreferrer" href="' + esc(url) + '" class="pill">' + esc(title) + icon('out') + '</a>';
}
function trailerLink(key) {
  return /^[\w-]{11}$/.test(key) ? outside('https://www.youtube.com/watch?v=' + key, 'YouTube') : '';
}
function showDetails(m) {
  if (!m || !Family.allowed(m)) return;
  detail = m;
  Library.details(m);
}
function connectDialog() {
  openLayer(
    'connect',
    '<h2>Connect TMDB</h2><p>Paste your TMDB API Read Access Token. OTT Pro forgets it when you switch profiles or close the app.</p><label class="field">Read access token<input id="token" type="password" autocomplete="off" spellcheck="false" maxlength="1600"></label><small>TMDB will receive catalogue requests, including your searches and selected titles.</small><div class="actions">' +
      pill('authorize', 'Connect', '', 'primary') +
      pill('close', 'Cancel') +
      '</div>',
  );
}
async function loadRemote(button, first = false) {
  const seq = modalSeq,
    rev = revision,
    lg = language || profile.langs[0];
  const token = first
    ? $('#token')
        .value.trim()
        .replace(/^Bearer\s+/i, '')
    : sessionToken;
  if (!token) return notify('Enter your TMDB API Read Access Token.');
  button.disabled = true;
  button.textContent = 'Connecting…';

  try {
    let results;
    if (first) {
      const data = await api(
        'discover/movie',
        { ...OTT_FILTER, with_original_language: lg, include_adult: 'false', sort_by: 'popularity.desc' },
        token,
      );
      if (seq !== modalSeq || rev !== revision) return;
      results = data.results
        .map((r) => normalize(r, 'movie'))
        .filter((m) => m && Feed.available(m))
        .map(asOTT);
    } else results = await discoverRemote('movie', lg, onlinePage);
    if (rev !== revision || seq !== modalSeq) return;
    const other = await Promise.allSettled([discoverRemote('tv', lg, first ? 1 : onlinePage, token)]);
    if (rev !== revision || seq !== modalSeq) return;
    if (first) {
      Feed.clear();
      sessionToken = token;
    }
    loadedPages[lg] = first ? 1 : onlinePage;
    live = uniqById([...live, ...results, ...(other[0].value || [])]);
    if (first) {
      closeLayer();
      navigate('home');
      notify('Connected to TMDB for this session.');
      Feed.refresh();
    } else {
      onlinePage++;
      const more = uniqById([...results, ...(other[0].value || [])]);
      if (sort === 'IMDb rating') await Feed.enrich(more);
      if (page !== 'discover' || rev !== revision) return;
      discover();
      notify('Catalogue updated.');
    }
  } catch (err) {
    if (rev === revision && seq === modalSeq) {
      if (first) sessionToken = Feed.enabled() ? TMDB_CREDENTIAL : '';
      button.disabled = false;
      button.textContent = first ? 'Connect' : 'Load more';
      notify(err.message);
    }
  }
}
function credits() {
  openLayer(
    'credits',
    '<h2>OTT Pro</h2><p>Family &amp; TV update · Personal edition</p><p>Profiles, lists and history stay on this device. Anyone using this app can switch profiles. There are no ad or analytics SDKs.</p><p>Live discovery uses the bundled TMDB key. Agregarr provides IMDb scores from public title IDs. You can turn off Live discovery in Settings. Direct playback contacts your video host. Opening a title with VidRift audio checks on sends its ID to the player before you press Play. External players see network details. They can display ads, access their own storage and process data under their own policies.</p><img class="tmdb" alt="TMDB" src="art/tmdb.svg"><p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p><p>Availability data powered by JustWatch. Scores are out of 10. IPTV uses iptv-org playlists. Streams contact broadcasters directly. Home ranks reflect preferences, not a live chart.</p><p>Manrope and Outfit fonts · SIL Open Font License</p>' +
      pill('close', 'Done', '', 'primary'),
  );
}
function chooseLink() {
  openLayer(
    'link',
    '<h2>Play your copy</h2><p>' +
      esc(detail.title) +
      '</p><label class="field">Direct HTTPS video URL<input id="streamurl" placeholder="https://…" type="url" autocomplete="off" spellcheck="false" maxlength="4000"></label><small>Use a trusted MP4 link you have permission to play. The host sees your connection. Links stay in memory until you leave this profile. Web pages and subscription links cannot play here.</small><div class="actions">' +
      pill('openurl', 'Play', 'play', 'primary') +
      pill('details:' + detail.id, 'Back') +
      '</div>',
  );
}
async function act(button) {
  const [a, v] = button.dataset.act.split(':');
  const i = Number(v),
    action = button.dataset.act;
  if (a === 'family') return signIn(Family.member());
  if (a === 'remoteHelp')
    return openLayer(
      'familyReviewHelp',
      '<h2>Using the remote</h2><p><b>OK</b> opens a card. On a movie, use OK to play or pause. Left and Right seek. Up or Down opens playback options. If you see a verification QR code, leave it alone. Choose Block player or press Back to exit.</p><p><b>Live TV</b> · Use Up or Down to change channels and Right or Left to select a control. Press OK to reveal hidden controls.</p><p><b>Episodes</b> · Select a season with OK. Press Right to choose an episode or Left to return to seasons.</p><p><b>Back</b> closes the current view. Home and Volume work as usual.</p>' +
        pill('close', 'Got it', 'done', 'primary'),
    );
  if (a === 'performance') return Experience.setMode(v);
  if (a === 'searchType') return Experience.select(v);
  if (a === 'familyReview') return Family.review();
  if (a === 'reviewApply') return Family.apply();
  if (a === 'reviewCancel') return showDetails(detail);
  if (Family.active() && (a === 'link' || a === 'openurl' || action === 'online:manual' || a === 'load'))
    return;
  if (a === 'ch') return IPTV.action(v, button);
  if (a === 'sp') return Sports.action(button.dataset.act.slice(3));
  if (a === 'lib') return Library.action(action.slice(4), button);
  if (page === 'setup' && step === 0 && $('#name')) draft.name = $('#name').value;
  if (a === 'preferred' && draft && Object.hasOwn(Players.providers, v)) {
    draft.online = { ...draft.online, provider: v };
    drawSetup(action);
    return;
  }
  if (a === 'checkratings') {
    const list = ranking()
      .filter(
        (m) =>
          !m.imdb &&
          Feed.checkable(m) &&
          (!language || m.lang === language) &&
          (!genre || matchesGenre(m, genre)),
      )
      .slice(0, 24);
    const rev = revision;
    button.disabled = true;
    button.textContent = 'Checking IMDb…';
    await Feed.enrich(list);
    if (rev === revision && page === 'discover') {
      const n = list.filter((m) => m.imdb).length;
      discover();
      focusAt($('[data-act="checkratings"]') || $('[data-act="sort:IMDb rating"]'));
      notify(n ? n + ' more IMDb scores loaded.' : 'No additional scores returned. Try again later.');
    }
    return;
  }
  if (a === 'refresh') {
    if (Feed.running) return notify('Refresh already in progress.');
    if (sessionToken) {
      if (page === 'settings') navigate('home');
      Feed.refresh(true);
    } else notify('Turn on live discovery in Settings.');
    return;
  }
  if (a === 'network') {
    const on = !Feed.enabled();
    try {
      localStorage.setItem('ottpro.offline', on ? '0' : '1');
    } catch {
      return notify('Unable to save device settings.');
    }
    disconnect();
    loadedPages = {};
    Feed.begin();
    navigate('settings');
    if (on) Feed.refresh();
    notify(on ? 'Automatic discovery is on.' : 'Live discovery is off.');
    return;
  }
  if (a === 'online') {
    try {
      Online.action(v, button);
    } catch (e) {
      notify(e.message);
    }
    return;
  }
  if (a === 'go') {
    navigate(v);
    return;
  }
  if (a === 'user') {
    manage ? setup(i) : signIn(profiles[i]);
    return;
  }
  if (a === 'manage') {
    manage = !manage;
    drawProfiles();
    return;
  }
  if (a === 'switch') {
    showProfiles();
    return;
  }
  if (a === 'create' || a === 'edit') {
    if (a === 'edit') {
      const ix = profiles.indexOf(profile);
      if (profile.family) setup(ix);
      else {
        showProfiles();
        setup(ix);
      }
    } else setup();
    return;
  }
  if (['face', 'lang', 'genre', 'kind'].includes(a)) {
    if (a === 'face') draft.avatar = i;
    else if (a === 'kind') draft.kind = v;
    else {
      const ls = a === 'lang' ? draft.langs : draft.genres;
      if (ls.includes(v)) ls.splice(ls.indexOf(v), 1);
      else ls.push(v);
    }
    drawSetup(action);
    return;
  }
  if (a === 'setupback') return window.ottBack();
  if (a === 'continue') {
    nextStep();
    return;
  }
  if (a === 'slide') {
    displaySlide(i);
    return;
  }
  if (a === 'pause') {
    paused = !paused;
    button.innerHTML = icon(paused ? 'play' : 'pause');
    const label = paused ? 'Start slideshow' : 'Pause slideshow';
    button.title = label;
    button.setAttribute('aria-label', label);
    displaySlide(slide);
    return;
  }
  if (a === 'left' || a === 'right') {
    const rail = button.closest('.shelf').querySelector('.rail');
    rail.scrollBy({
      left: (a === 'left' ? -1 : 1) * rail.clientWidth * 0.8,
      behavior: profile.still ? 'auto' : 'smooth',
    });
    return;
  }
  if (a === 'recall') {
    query = $('#query').value = profile.recent[i];
    searchResults();
    $('#query').focus();
    return;
  }
  if (a === 'forget') {
    profile.recent.splice(i, 1);
    persist();
    drawRecent();
    focusAt($('#query'));
    return;
  }
  if (['language', 'filter', 'sort'].includes(a)) {
    if (a === 'language') {
      language = v;
      onlinePage = 1;
    }
    if (a === 'filter') genre = v;
    if (a === 'sort') sort = v;
    discover(action);
    return;
  }
  if (a === 'watch' || a === 'more') {
    const picked = slides[slide];
    if (
      a === 'watch' &&
      picked &&
      Family.allowed(picked) &&
      /^[mt]\d+$/.test(picked.id) &&
      !['Upcoming', 'In cinemas'].includes(picked.availability)
    )
      return Online.quick(picked);
    showDetails(picked);
    return;
  }
  if (a === 'details' || a === 'resume') {
    if (page === 'search') {
      remember(query);
      drawRecent();
    }
    const m = catalogue.get(v);
    if (a === 'resume' && m && Family.allowed(m) && profile.history.some((h) => h.item.id === v && h.online))
      return Online.quick(m);
    showDetails(m);
    return;
  }
  if (a === 'close') {
    if (overlay === 'onlineForm') Online.discard();
    closeLayer();
    return;
  }
  if (a === 'save') {
    if (saved(detail)) profile.saved = profile.saved.filter((x) => x.id !== detail.id);
    else profile.saved.unshift(detail);
    persist();
    $('#savebox').innerHTML = saveBtn(detail);
    focusAt($('#savebox button'));
    if (page === 'saved') {
      // Repaint the list after closing the dialog, keeping the open panel intact.
      layer.dataset.refreshList = 'yes';
    }
    notify(saved(detail) ? 'Added to My List' : 'Removed from My List');
    return;
  }
  if (a === 'stream') {
    startPlayer(detail, i);
    return;
  }
  if (a === 'link') {
    chooseLink();
    return;
  }
  if (a === 'openurl') {
    const url = $('#streamurl').value.trim();
    if (!validMedia(url)) return notify('Use a public HTTPS video link without embedded credentials.');
    direct[detail.id] = [{ url, label: type(detail) }];
    startPlayer(detail, 0);
    return;
  }
  if (a === 'remove') {
    confirmBox(a, 'Delete this profile and its local history?', 'Delete profile');
    return;
  }
  if (a === 'clearhistory' || a === 'clearsearch') {
    confirmBox(
      a,
      a === 'clearhistory' ? 'Clear watch history for this profile?' : 'Clear all recent searches?',
      'Clear',
    );
    return;
  }
  if (a === 'confirm') {
    closeLayer();
    if (v === 'remove') {
      if (profiles[editing]?.family) return;
      profiles.splice(editing, 1);
      persist();
      showProfiles();
      return;
    }
    if (v === 'clearhistory') {
      profile.history = [];
      profile.episodes = {};
      profile.lastChannels = [];
    } else profile.recent = [];
    persist();
    navigate(page);
    return;
  }
  if (a === 'scan') {
    profile.skipChecks = !profile.skipChecks;
    if (profile.skipChecks) Tracks.clear();
    persist();
    button.querySelector('em').textContent = profile.skipChecks ? 'Off' : 'On';
    return;
  }
  if (['still', 'remember', 'low'].includes(a)) {
    profile[a] = !profile[a];
    applyPrefs();
    if (a === 'still') paused = profile.still || (tv && profile.low);
    persist();
    button.querySelector('em').textContent = profile[a] ? 'On' : 'Off';
    return;
  }
  if (a === 'credits') {
    credits();
    return;
  }
  if (a === 'connect') {
    if (sessionToken && sessionToken !== TMDB_CREDENTIAL) {
      disconnect();
      Feed.begin();
      Feed.refresh();
      loadedPages = {};
      navigate('settings');
      notify('Temporary TMDB token removed.');
    } else connectDialog();
    return;
  }
  if (a === 'authorize' || a === 'load') {
    await loadRemote(button, a === 'authorize');
    return;
  }
  if (a === 'media') media(v);
}
document.addEventListener('click', (ev) => {
  if (ev.target.classList.contains('shade')) {
    if (overlay === 'onlineForm') Online.discard();
    closeLayer();
    return;
  }
  const button = ev.target.closest('button[data-act]');
  if (button) act(button).catch(() => notify('Could not finish that action. Try again.'));
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'channelSearch') IPTV.search(ev.target.value);
  if (ev.target.id === 'sportsSearch') Sports.search(ev.target.value);
  if (ev.target.id === 'query') {
    query = ev.target.value;
    searchResults();
  }
});
document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (ev.target.id === 'searchform') {
    remember(query);
    drawRecent();
    $('#query').blur();
    focusAt($('#results button'));
  }
});
document.addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 18), {
  passive: true,
});

document.addEventListener(
  'error',
  (e) => {
    const img = e.target;
    if (img.tagName !== 'IMG' || !img.src.startsWith('https://image.tmdb.org/')) return;
    if (img.classList.contains('waitsForArt')) {
      img.remove();
      return;
    }
    if (img.classList.contains('wordmark')) {
      if (img.classList.contains('big')) {
        const h = document.createElement('h1');
        h.textContent = img.alt;
        img.replaceWith(h);
      } else img.remove();
    } else if (img.closest('.portrait,.epthumb,.services')) img.remove();
    else {
      img.src = 'art/mark.png';
      img.classList.add('noArt');
    }
  },
  true,
);

document.addEventListener(
  'load',
  (e) => {
    const img = e.target;
    if (img.tagName !== 'IMG' || !img.classList.contains('waitsForArt')) return;
    if (img.previousElementSibling?.classList.contains('logoFallback')) img.previousElementSibling.remove();
    img.classList.remove('waitsForArt');
  },
  true,
);
