'use strict';
// Only this document loads the HLS engine. No profiles, keys or catalogue scripts here.
const video = document.querySelector('video');
let urls = [],
  index = 0,
  hls,
  watchdog,
  active = 0,
  recovered = false,
  playing = false,
  manual = false,
  preferNative = false,
  lite = false,
  lastReason = '';
function safe(value) {
  try {
    const u = new URL(value);
    const h = u.hostname.toLowerCase().replace(/\.$/, '');
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      h.includes('.') &&
      !h.startsWith('[') &&
      !/^[0-9.]+$/.test(h) &&
      !/(^|\.)(local|localhost|internal|lan|home|test|invalid|example)$/.test(h) &&
      !['appassets.androidplatform.net', 'api.themoviedb.org', 'metadata.google.internal'].includes(h)
    );
  } catch {
    return false;
  }
}
function report(status) {
  parent.postMessage(
    { type: 'liveStatus', playing, status, paused: video.paused, muted: video.muted },
    location.origin,
  );
}
function stop() {
  active++;
  clearTimeout(watchdog);
  for (const k of [
    'onplaying',
    'onwaiting',
    'onerror',
    'onpause',
    'onended',
    'onstalled',
    'ontimeupdate',
    'oncanplay',
  ])
    video[k] = null;
  if (hls) {
    hls.destroy();
    hls = null;
  }
  video.pause();
  video.removeAttribute('src');
  video.load();
  playing = false;
}
function attempt(i, native = preferNative, second = false) {
  stop();
  index = i;
  manual = false;
  recovered = false;
  const url = urls[i],
    id = active;
  if (!url) {
    report(
      (lastReason ? 'Stream offline (' + lastReason + ').' : 'Stream unavailable.') +
        ' Retry or choose another channel.',
    );
    return;
  }
  const isHls = !/\.(mp4|webm)(\?|$)/i.test(url);
  const useHls = isHls && !native && window.Hls && Hls.isSupported();
  const fail = (reason = '') => {
    if (id !== active) return;
    if (reason) lastReason = reason;
    if (!second && isHls && native && window.Hls?.isSupported()) attempt(i, false, true);
    else if (!second && useHls && video.canPlayType('application/vnd.apple.mpegurl')) attempt(i, true, true);
    else attempt(i + 1);
  };
  function timed() {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => fail('timeout'), 10000);
  }
  report(
    i
      ? (lastReason ? 'Feed ' + i + ' failed (' + lastReason + ') · ' : '') +
          'Trying backup ' +
          (i + 1) +
          ' of ' +
          urls.length +
          '…'
      : 'Connecting…',
  );
  timed();
  video.onplaying = () => {
    clearTimeout(watchdog);
    playing = true;
    report('Live' + (video.videoHeight ? ' · ' + video.videoHeight + 'p' : ''));
  };
  video.onwaiting = video.onstalled = () => {
    if (!manual && video.readyState < 3) {
      playing = false;
      report('Buffering…');
      timed();
    }
  };
  video.ontimeupdate = () => {
    if (!video.paused && video.readyState >= 3) clearTimeout(watchdog);
  };
  video.onpause = () => {
    if (manual) {
      clearTimeout(watchdog);
      playing = false;
      report('Paused');
    }
  };
  video.onerror = video.onended = () => fail('stream ended or unsupported');
  const play = () => {
    if (manual || id !== active) return;
    video.play().catch((e) => {
      if (id !== active || e.name === 'AbortError') return;
      if (e.name === 'NotAllowedError') {
        clearTimeout(watchdog);
        report('Press Play to start');
      } else fail();
    });
  };
  if (useHls) {
    class SecureLoader extends Hls.DefaultConfig.loader {
      load(ctx, config, callbacks) {
        if (!safe(ctx.url))
          return callbacks.onError({ code: 0, text: 'Unsupported URL' }, ctx, null, this.stats);
        return super.load(ctx, config, callbacks);
      }
    }
    hls = new Hls({
      loader: SecureLoader,
      enableWorker: false,
      lowLatencyMode: false,
      maxBufferLength: lite ? 10 : 18,
      maxMaxBufferLength: lite ? 18 : 35,
      backBufferLength: lite ? 3 : 10,
      liveSyncDurationCount: 3,
      liveMaxLatencyDurationCount: 8,
      capLevelToPlayerSize: true,
      startLevel: -1,
      xhrSetup: (x) => {
        x.withCredentials = false;
      },
    });
    hls.on(Hls.Events.ERROR, (_, e) => {
      if (id !== active) return;
      const code = Number(e?.response?.code || 0);
      const reason =
        code >= 400
          ? 'HTTP ' + code
          : e.type === Hls.ErrorTypes.NETWORK_ERROR
            ? 'network/CORS'
            : e.type === Hls.ErrorTypes.MEDIA_ERROR
              ? 'codec error'
              : '';
      // Fail over immediately on dead HTTP 4xx playlists/segments instead of hanging on "Buffering…".
      if (code === 403 || code === 404 || code === 410 || code === 451) {
        fail(reason);
        return;
      }
      if (!e.fatal) return;
      if (e.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
        recovered = true;
        hls.recoverMediaError();
        timed();
      } else fail(reason);
    });
    hls.on(Hls.Events.MANIFEST_PARSED, play);
    hls.loadSource(url);
    hls.attachMedia(video);
  } else {
    video.src = url;
    play();
  }
}
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.source !== parent || e.data?.type !== 'iptv') return;
  const d = e.data;
  if (d.cmd === 'open' && Array.isArray(d.urls)) {
    preferNative = !!d.native && !!video.canPlayType('application/vnd.apple.mpegurl');
    lite = !!d.lite;
    urls = d.urls.filter(safe);
    lastReason = '';
    video.muted = !!d.muted;
    attempt(0);
  }
  if (d.cmd === 'pause') {
    manual = true;
    video.pause();
    clearTimeout(watchdog);
    report('Paused');
  }
  if (d.cmd === 'play') {
    manual = false;
    if (index >= urls.length) attempt(0);
    else video.play().catch(() => attempt(index));
  }
  if (d.cmd === 'mute') {
    video.muted = !video.muted;
    report(video.muted ? 'Muted' : 'Sound on');
  }
  if (d.cmd === 'retry') {
    lastReason = '';
    attempt(0);
  }
});
window.addEventListener('pagehide', stop);
