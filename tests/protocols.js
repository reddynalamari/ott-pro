'use strict';
const assert = require('node:assert/strict');
const p = require('../web/players.js');
const url = (kind, id, s, e, pr = 'vidarium') =>
  new URL(p.link(pr, { ...p.identify(kind, id), season: s, episode: e }));
const tv = { ...p.identify('tv', '1396'), season: 1, episode: 2 };
assert.equal(url('movie', 'themoviedb.org/movie/7660076600').pathname, '/embed/movie/7660076600');
assert.equal(url('movie', 'https://www.themoviedb.org/movie/76600-avatar').pathname, '/embed/movie/76600');
assert.equal(url('movie', 'tt1630029').pathname, '/embed/movie/tt1630029');
assert.equal(url('tv', 'https://imdb.com/title/tt0903747/', 1, 2).pathname, '/embed/tv/tt0903747/1/2');
assert.equal(url('tv', '1396').pathname, '/embed/tv/1396');
assert.equal(url('tv', '1396', 1).pathname, '/embed/tv/1396/1');
assert.equal(url('tv', '1396', 1, 2).pathname, '/embed/tv/1396/1/2');
assert.equal(url('anime', 'https://anilist.co/anime/154587/').pathname, '/embed/anime/154587');
assert.equal(url('anime', '21', null, 150).pathname, '/embed/anime/21/150');
assert.equal(url('mal', 'https://myanimelist.net/anime/21', null, 14).searchParams.get('mal'), '1');
assert.equal(url('tv', '1396', 1, 2, 'cinelite').pathname, '/tv/1396/1/2');
assert.equal(url('anime', '21', null, 150, 'cinelite').pathname, '/anime/21/150');
assert.equal(url('anime', '21', null, 150, 'vidrift').pathname, '/embed/anilist/21/150');
assert.equal(url('movie', '157336', null, null, 'vidrift').hostname, 'embed.vidrift.net');
assert.throws(() => url('movie', 'https://bad.example/movie/21'));
assert.throws(() => url('movie', '81?bar=12'));
assert.throws(() => url('tv', '1', 1, -1));
assert.throws(() => url('movie', 'tt1630029', null, null, 'cinelite'));
assert.throws(() => p.link('vidarium', tv, {}, { torbox: 'TEST_ONLY' }));
assert.throws(() => p.link('vidarium', tv, { color: 'wrong' }));
assert.throws(() => p.link('vidarium', tv, { lang: 'a&b' }));
const options = {
  color: '#a78bfa',
  autoplay: 0,
  autonext: false,
  episodes: 0,
  radius: 12,
  hide: 'pip,lock,servers',
  muted: 1,
  subsize: 130,
  subcolor: 'facc15',
  lang: 'ja',
  resume: false,
  quality: '1080',
  autoskip: 1,
  seek: 15,
  replays: 1,
  fill: 1,
  server: 'hemera',
  back: 'close',
};
const once = { t: 90, party: 'demo123', febbox: 'ONLY.TEST.ABC', torbox: 'TEST_ONLY', consent: true };
const parsed = new URL(p.link('vidarium', tv, options, once));
assert.deepEqual(Object.fromEntries(parsed.searchParams), {
  color: 'a78bfa',
  autoplay: '0',
  t: '90',
  autonext: '0',
  episodes: '0',
  radius: '12',
  hide: 'pip,lock,servers',
  muted: '1',
  subsize: '130',
  subcolor: 'facc15',
  lang: 'ja',
  resume: '0',
  quality: '1080',
  autoskip: '1',
  seek: '15',
  replays: '1',
  fill: '1',
  server: 'hemera',
  back: 'close',
  party: 'demo123',
  febbox: 'ONLY.TEST.ABC',
  torbox: 'TEST_ONLY',
});
assert.equal(p.options({ ...options, ...once }).torbox, undefined);
const vals = {
  play: undefined,
  pause: undefined,
  seek: 90,
  volume: 0.5,
  mute: true,
  episode: { season: 1, episode: 3 },
  quality: 1080,
  subtitles: 'en',
  speed: 1.5,
  server: 'hemera',
  state: undefined,
  party: 'start',
};
for (const cmd of Object.keys(vals)) {
  const msg = p.command('vidarium', cmd, vals[cmd]);
  assert.equal(msg.type, 'vidarium');
  assert.equal(msg.cmd, cmd);
  assert.deepEqual(msg.value, vals[cmd]);
}
assert.equal(Object.keys(vals).length, 12);
assert.throws(() => p.command('vidarium', 'seek', NaN));
assert.throws(() => p.command('vidarium', 'volume', 2));
assert.throws(() => p.command('vidarium', 'untrusted', 1));
const good = {},
  bad = {};
const accept = (data, source = good, origin = 'https://vidarium.st') =>
  p.receive('vidarium', tv, good, { source, origin, data });
for (const event of p.events) {
  const e = {
    type: 'vidarium',
    event,
    id: 1396,
    kind: 'tv',
    season: 1,
    episode: 2,
    time: 45,
    duration: 180,
    cmd: 'pause',
    ok: true,
  };
  assert.equal(accept(e).name, event);
  assert.equal(accept(e, bad), null);
  assert.equal(accept(e, good, 'https://vidarium.st.fake.example'), null);
  assert.equal(accept({ ...e, id: 123 }), null);
  assert.equal(accept({ ...e, time: NaN }), null);
  assert.equal(accept({ ...e, episode: -7 }), null);
}
assert.equal(accept({ type: 'vidarium', event: 'time', time: 2000, duration: 100 }), null);
assert.equal(accept({ type: 'vidarium', event: 'ack', cmd: 'seek', ok: true }).ok, true);
assert.equal(accept({ type: 'vidarium', event: 'play' }).name, 'play');
assert.equal(accept({ type: 'vidarium', event: 'fake' }), null);
assert.equal(p.command('vidrift', 'subtitles', 'te').subtitle, 'te');
assert.equal(p.command('cinelite', 'quality', 1080).preferredQuality, '1080p');
console.log(
  'PASS Base providers, movie/series/anime routes, all 22 Vidarium settings, 12 commands, 15 events and state responses, malformed input and sender checks.',
);

assert.equal(url('tv', 'tt0903747', 2, 1, 'binge').pathname, '/embed/tv/tt0903747/2/1');
assert.equal(url('tv', '1396', 1, 2, 'mapple').pathname, '/watch/tv/1396-1-2');
assert.throws(() => url('anime', '21', null, 14, 'binge'));
assert.throws(() => url('movie', 'tt1630029', null, null, 'mapple'));
assert.throws(() => url('tv', '1396', 0, 1, 'binge'));
assert.equal(p.command('binge', 'mute', false).command, 'unmute');
assert.throws(() => p.command('mapple', 'volume', 0.8));
for (const [pr, data] of [
  ['binge', { source: 'bingeapi_player', event: 'time', info: 45 }],
  [
    'mapple',
    { type: 'PLAYER_EVENT', data: { tmdbId: 1396, event: 'timeupdate', currentTime: 45, duration: 90 } },
  ],
]) {
  const origin = p.provider(pr).origin;
  assert.equal(p.receive(pr, tv, good, { source: good, origin, data }).time, 45);
  assert.equal(p.receive(pr, tv, good, { source: bad, origin, data }), null);
  assert.equal(p.receive(pr, tv, good, { source: good, origin: origin + '.invalid', data }), null);
}
console.log('PASS Five providers, extra BingeAPI and Mapple commands, ID restrictions and source isolation');

{
  const content = { ...p.identify('tv', '84958'), season: 2, episode: 3 };
  const frame = {};
  const receive = (k, d, source = frame, origin = p.provider(k).origin) =>
    p.receive(k, content, frame, { source, origin, data: d });
  const play = new URL(
    p.link('anthra', content, { color: 'F0F1F3' }, { t: 125, torbox: 'do-not-send', party: 'abc' }),
  );
  assert.equal(play.origin, 'https://player.anthra.to');
  assert.equal(play.pathname, '/tv/84958/2/3');
  assert.deepEqual([...play.searchParams.keys()].sort(), ['autoplay', 'color', 't']);
  assert.equal(play.searchParams.get('t'), '125');
  assert.equal(url('anime', '16498', null, null, 'anthra').pathname, '/anime/16498/1');
  assert.equal(url('movie', '550', null, null, 'anthra').pathname, '/movie/550');
  assert.equal(url('movie', '550', null, null, 'nxsha').pathname, '/embed/movie/550');
  assert.equal(url('tv', '84958', 2, 3, 'fourmovie').href, 'https://4movie.in/embed/tv/84958/2/3');
  assert.equal(p.link('fourmovie', p.identify('movie', '872585')), 'https://4movie.in/embed/movie/872585');
  assert.equal(
    new URL(p.link('anthra', content, { autoplay: false, resume: false })).searchParams.get('t'),
    '0',
  );
  assert.throws(() => p.link('anthra', content, {}, { t: 172801 }));
  for (const k of ['anthra', 'nxsha', 'fourmovie']) {
    assert.throws(() => url('tv', '123', 0, 2, k));
    assert.throws(() => url('mal', '22', null, 1, k));
  }
  for (const k of ['nxsha', 'fourmovie']) {
    assert.throws(() => url('anime', '16498', null, 2, k));
    assert.throws(() => p.command(k, 'play'));
  }
  assert.equal(p.command('anthra', 'state').type, 'hello');
  assert.deepEqual(p.command('anthra', 'seek', 125), {
    source: 'anthra-host',
    v: 1,
    type: 'seek',
    time: 125,
  });
  assert.equal(p.command('anthra', 'mute', true).muted, true);
  assert.equal(p.command('anthra', 'volume', 0.7).volume, 0.7);
  assert.throws(() => p.command('anthra', 'episode', { season: 1, episode: 1 }));
  const state = {
    v: 1,
    source: 'anthra',
    type: 'state',
    tmdbId: 84958,
    seasonNumber: 2,
    episodeNumber: 3,
    paused: false,
    currentTime: 960,
    duration: 1000,
    completed: true,
  };
  const parsed = receive('anthra', state);
  assert.equal(parsed.time, 960);
  assert.equal(parsed.completed, true);
  assert.equal(parsed.episode, 3);
  assert.equal(receive('anthra', state, {}), null);
  assert.equal(receive('anthra', state, frame, 'https://player.anthra.to.example.org'), null);
  for (const diff of [
    { source: 'other' },
    { type: 'other' },
    { v: 2 },
    { currentTime: Infinity },
    { duration: -1 },
    { seasonNumber: 0 },
    { episodeNumber: 1.5 },
    { tmdbId: 1 },
  ])
    assert.equal(receive('anthra', { ...state, ...diff }), null);
  const nx = {
    type: 'nxsha:history',
    version: 1,
    event: 'progress',
    historyId: 'ottpro:t84958',
    sessionId: 'abc',
    sequence: 3,
    media: { type: 'tv', id: '84958', season: 2, episode: 3 },
    playback: { currentTime: 114, duration: 250, paused: false },
  };
  assert.equal(receive('nxsha', nx).time, 114);
  for (const diff of [
    { media: { ...nx.media, id: '4321' } },
    { historyId: 'other' },
    { sessionId: '' },
    { sequence: 0 },
    { playback: null },
    { playback: { ...nx.playback, currentTime: 300 } },
  ])
    assert.equal(receive('nxsha', { ...nx, ...diff }), null);
  assert.equal(receive('nxsha', nx, {}), null);
  assert.equal(receive('nxsha', nx, frame, 'https://nxsha.space'), null);
  assert.equal(receive('fourmovie', nx), null);
  assert(!p.link('nxsha', content, {}, { parent: 'https://bad.test/path' }).includes('history'));
  console.log(
    'PASS Anthra, Nxsha and 4Movie routes, command limits, time validation, secret isolation and sender checks.',
  );
}
