'use strict';
const assert = require('node:assert/strict');
const p = require('../web/players.js');
const url = (kind, id, s, e, pr = 'vidarium') =>
  new URL(p.link(pr, { ...p.identify(kind, id), season: s, episode: e }));
const tv = { ...p.identify('tv', '1396'), season: 1, episode: 2 };
assert.equal(url('movie', 'themoviedb.org/movie/7660076600').pathname, '/embed/movie/7660076600');
assert.equal(
  url('movie', 'https://www.themoviedb.org/movie/76600-avatar').pathname,
  '/embed/movie/76600',
);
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
console.log(
  'PASS Five providers, extra BingeAPI and Mapple commands, ID restrictions and source isolation',
);
