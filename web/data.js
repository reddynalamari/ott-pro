'use strict';
const $ = (q) => document.querySelector(q),
  $$ = (q) => Array.from(document.querySelectorAll(q));
const tv = new URLSearchParams(location.search).get('tv') === '1';
const mobile = new URLSearchParams(location.search).get('mobile') === '1';
document.documentElement.classList.toggle('television', tv);
document.body.classList.toggle('tv', tv);
document.body.classList.toggle('mobile', mobile);
const languages = {
  te: 'Telugu',
  en: 'English',
  hi: 'Hindi',
  ta: 'Tamil',
  ml: 'Malayalam',
  kn: 'Kannada',
};
const scriptNames = ['తెలుగు', 'English', 'हिन्दी', 'தமிழ்', 'മലയാളം', 'ಕನ್ನಡ'];
const genreTable = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Science Fiction',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
  10759: 'Action & Adventure',
  10762: 'Kids',
  10765: 'Sci-Fi & Fantasy',
  10764: 'Reality',
  10768: 'War & Politics',
};
const interests = [
  'Action',
  'Comedy',
  'Drama',
  'Romance',
  'Thriller',
  'Science Fiction',
  'Family',
  'Crime',
  'Mystery',
  'Animation',
  'Fantasy',
  'Adventure',
];
const esc = (x) =>
  String(x ?? '').replace(
    /[<>&"']/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c],
  );
const isTV = (m) => m.id[0] === 't',
  type = (m) => (/^[al]/.test(m.id) ? 'Anime' : isTV(m) ? 'Show' : m.id === 'sample' ? 'Short' : 'Movie');
const isId = (id) => /^(?:[tm](?:tt\d{5,12}|\d{1,12})|[al]\d{1,12}|sample)$/.test(id);
const entry = (m) => isId(m?.id) && typeof m.title === 'string' && Array.isArray(m.genres);
const uniqById = (items) => Array.from(new Map(items.filter(entry).map((m) => [m.id, m])).values());
const original = new Set(STARTER.map((m) => m.id));
const sample = STARTER.find((m) => m.id === 'sample');
const catalogue = new Map(STARTER.map((m) => [m.id, m]));
let sessionToken = '',
  live = [],
  direct = {},
  pending = new Set();
let profileStoreIntact = true;
function restore() {
  try {
    // One-time migration from legacy vela.* storage keys.
    if (localStorage.getItem('ottpro.1') === null && localStorage.getItem('vela.1') !== null) {
      localStorage.setItem('ottpro.1', localStorage.getItem('vela.1'));
    }
    if (localStorage.getItem('ottpro.offline') === null && localStorage.getItem('vela.offline') !== null) {
      localStorage.setItem('ottpro.offline', localStorage.getItem('vela.offline'));
    }
    const all = JSON.parse(localStorage.getItem('ottpro.1') || '[]');
    const valid = all.filter(
      (p) =>
        typeof p?.name === 'string' &&
        Array.isArray(p.langs) &&
        p.langs.length &&
        Array.isArray(p.genres) &&
        Array.isArray(p.saved) &&
        Array.isArray(p.recent) &&
        Array.isArray(p.history),
    );
    if (valid.length !== all.length) profileStoreIntact = false;
    return valid;
  } catch {
    profileStoreIntact = false;
    return [];
  }
}
let profiles = restore(),
  profile = null;
function persist() {
  if (!profileStoreIntact) {
    notify('Could not load all profiles. Changes will stay in this session to protect saved data.');
    return;
  }
  try {
    localStorage.setItem('ottpro.1', JSON.stringify(profiles));
  } catch {
    notify('Storage unavailable. Changes will last only for this session.');
  }
}
function validMedia(url) {
  try {
    const u = new URL(url),
      h = u.hostname.toLowerCase().replace(/\.$/, '');
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      h.includes('.') &&
      !h.startsWith('[') &&
      !/^[0-9.]+$/.test(h) &&
      !/\.(local|localhost|internal|lan|home|test|invalid)$/.test(h) &&
      !['appassets.androidplatform.net', 'ottpro.example', 'api.themoviedb.org'].includes(h)
    );
  } catch {
    return false;
  }
}
function streams(m) {
  if (m.id === 'sample') return [{ label: 'Short', url: 'art/afterglow.mp4' }];
  return (direct[m.id] || SOURCES[m.id] || []).filter((s) => validMedia(s.url));
}
function artwork(m, poster = false, big = false) {
  if (!m) return 'art/sample-wide.jpg';
  if (original.has(m.id)) return 'art/' + m.id + (poster ? '' : '-wide') + '.jpg';
  const f = poster ? m.poster || m.back : m.back || m.poster;
  if (sessionToken && /^\/[A-Za-z0-9_-]+\.(jpg|png)$/.test(f))
    return (
      'https://image.tmdb.org/t/p/' +
      (poster
        ? profile?.low
          ? 'w185'
          : 'w342'
        : big && !mobile && !profile?.low
          ? 'w1280'
          : !big && (mobile || profile?.low)
            ? 'w500'
            : 'w780') +
      f
    );
  return 'art/mark.png';
}
function matchesGenre(m, g) {
  return m.genres.some(
    (s) => s === g || s.split(' & ').includes(g) || (g === 'Science Fiction' && s === 'Sci-Fi & Fantasy'),
  );
}
const keyOf = (m) => (isTV(m) ? 'tv/' : 'movie/') + m.id.slice(1);
function normalize(r, kind) {
  if (r.adult || !Number.isSafeInteger(r.id) || r.id <= 0 || !['tv', 'movie'].includes(kind)) return null;
  const id = kind[0] + r.id;
  if (Family.active() && !Family.allowed({ id })) return null;
  const stored = catalogue.get(id);
  const date = String(r.release_date || r.first_air_date || '');
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date));
  const item = {
    id,
    title: String(r.title || r.name || 'Untitled').slice(0, 130),
    year: validDate ? date.slice(0, 4) : stored?.year || '',
    date: validDate ? date : stored?.date || '',
    alternate: String(r.original_title || r.original_name || '').slice(0, 130),
    votes: Number(r.vote_count) || 0,
    popularity: Math.max(0, Number(r.popularity) || 0),
    lang: String(r.original_language || ''),
    genres: (r.genre_ids || []).map((i) => genreTable[i]).filter(Boolean),
    score: Math.round((Number(r.vote_average) || 0) * 10) / 10,
    plot: String(r.overview || '').slice(0, 850),
    poster: r.poster_path,
    back: r.backdrop_path,
    cast: '',
    length: '',
    trailer: '',
  };
  if (stored?.ott) item.ott = true;
  if (stored?.availability) item.availability = stored.availability;
  Feed.decorate(item);
  catalogue.set(id, item);
  return item;
}
async function api(path, params = {}, token = sessionToken) {
  if (!token) throw Error('Offline catalogue');
  const ctrl = new AbortController(),
    timeout = setTimeout(() => ctrl.abort(), 11500);
  pending.add(ctrl);
  try {
    const query = new URLSearchParams({ language: 'en-US', ...params });
    const keyAuth = /^[a-f0-9]{32}$/i.test(token);
    if (keyAuth) query.set('api_key', token);
    const reply = await fetch('https://api.themoviedb.org/3/' + path + '?' + query, {
      headers: keyAuth
        ? { Accept: 'application/json' }
        : { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      cache: 'no-store',
      signal: ctrl.signal,
    });
    if (!reply.ok)
      throw Error(
        reply.status === 401
          ? 'Check your TMDB read access token.'
          : reply.status === 429
            ? 'TMDB is busy. Try again later.'
            : 'TMDB could not return results.',
      );
    return await reply.json();
  } catch (e) {
    if (e.name === 'TypeError' || e.name === 'AbortError')
      throw Error('Unable to reach TMDB. Check your connection.');
    throw e;
  } finally {
    pending.delete(ctrl);
    clearTimeout(timeout);
  }
}
function disconnect() {
  Feed.clear();
  for (const m of STARTER) catalogue.set(m.id, m);
  pending.forEach((c) => c.abort());
  sessionToken = '';
  live = [];
  for (const id of catalogue.keys()) if (!original.has(id)) catalogue.delete(id);
  if (profile) registerSaved();
}
function registerSaved() {
  [...profile.saved, ...profile.history.map((i) => i.item)].filter(entry).forEach((m) => {
    if (!original.has(m.id)) catalogue.set(m.id, m);
  });
}
async function discoverRemote(kind, lang, page = 1, token = sessionToken) {
  const data = await api(
    'discover/' + kind,
    {
      ...OTT_FILTER,
      include_adult: 'false',
      sort_by: 'popularity.desc',
      with_original_language: lang,
      page: String(page),
    },
    token,
  );
  return data.results
    .map((r) => normalize(r, kind))
    .filter((m) => m && Feed.available(m))
    .map(asOTT);
}
const OTT_FILTER = Object.freeze({
  watch_region: 'IN',
  with_watch_monetization_types: 'flatrate|free|ads',
});
function asOTT(m) {
  m.ott = true;
  m.availability = 'OTT';
  return m;
}
function ranking() {
  if (Family.active())
    return Feed.rank(
      profile.approved
        .filter((m) => m.ott || m.availability === 'OTT')
        .map((m) => Feed.decorate(catalogue.get(m.id) || m)),
    );
  return Feed.rank(
    uniqById(live)
      .filter((m) => m.ott && Feed.available(m))
      .map(Feed.decorate),
  );
}
function remember(term) {
  term = term.trim().slice(0, 90);
  if (!term || !profile.remember) return;
  profile.recent = [term, ...profile.recent.filter((v) => v.toLowerCase() !== term.toLowerCase())].slice(
    0,
    8,
  );
  persist();
}
