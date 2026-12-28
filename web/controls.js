'use strict';
let current = null,
  hideTimer,
  lastSaved = 0;
const clock = (n) => new Date(Math.max(0, n || 0) * 1000).toISOString().slice(n >= 3600 ? 11 : 14, 19);
function updateProgress(force = false) {
  if (!current) return;
  const { video: v, m, index, source } = current;
  if (!Number.isFinite(v.duration) || !v.duration) return;
  $('#seek').max = v.duration;
  $('#seek').value = v.currentTime;
  $('#time').textContent = clock(v.currentTime) + ' / ' + clock(v.duration);
  if (!profile.remember || (!force && Math.abs(lastSaved - v.currentTime) < 2)) return;
  lastSaved = v.currentTime;
  if (v.currentTime < 0.5 && !v.ended) return;
  profile.history = profile.history.filter((r) => r.item.id !== m.id);
  if (!v.ended && v.currentTime / v.duration < 0.985)
    profile.history.unshift({
      item: m,
      label: source.label,
      index,
      time: v.currentTime,
      duration: v.duration,
    });
  profile.history = profile.history.slice(0, 60);
  persist();
}
function reveal() {
  cinema.classList.remove('idle');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    if (current && !current.video.paused) cinema.classList.add('idle');
  }, 3200);
}
function startPlayer(m, index) {
  const source = streams(m)[index];
  if (!source) return;
  if (overlay) closeLayer();
  const pos = profile.history.find((h) => h.item.id === m.id && h.index === index)?.time || 0;
  const priorFocus = document.activeElement;
  root.inert = true;
  document.body.classList.add('playing');
  cinema.innerHTML =
    '<video playsinline disablepictureinpicture disableremoteplayback></video>' +
    '<div class="playtop">' +
    tool('media:exit', 'back', 'Back') +
    '<b>' +
    esc(m.title) +
    ' · ' +
    esc(source.label) +
    '</b></div>' +
    '<div id="playerstate" role="status">Loading…</div>' +
    '<div class="controls"><input type="range" id="seek" value="0" min="0" max="1" step=".1" aria-label="Seek video"><div class="transport">' +
    tool('media:toggle', 'play', 'Play or pause', 'primary') +
    btn('media:rewind', '−10', 'round', 'Back ten seconds') +
    btn('media:forward', '+10', 'round', 'Forward ten seconds') +
    '<small id="time"></small>' +
    tool('media:mute', 'volume', 'Mute or unmute') +
    btn('media:speed', '1×', 'round', 'Playback speed') +
    btn('media:fit', 'Fit', 'round', 'Toggle fit and fill') +
    (tv ? '' : tool('media:expand', 'expand', 'Full screen')) +
    '</div></div>';
  const video = $('video');
  current = { video, m, index, source, priorFocus };
  lastSaved = 0;
  video.addEventListener('loadedmetadata', () => {
    if (!current) return;
    if (Number.isFinite(video.duration) && pos > 0 && pos < video.duration - 0.5) video.currentTime = pos;
    updateProgress();
  });
  video.ontimeupdate = () => updateProgress();
  video.onended = () => {
    updateProgress(true);
    media('exit');
  };
  video.onplay = () => {
    $('.transport .primary').innerHTML = icon('pause');
    reveal();
  };
  video.onplaying = () => {
    $('#playerstate').textContent = '';
  };
  video.onwaiting = () => {
    $('#playerstate').textContent = 'Buffering…';
  };
  video.onpause = () => {
    updateProgress(true);
    $('.transport .primary').innerHTML = icon('play');
    reveal();
  };
  video.onclick = () => media('toggle');
  video.onerror = () => {
    $('#playerstate').textContent =
      'Unable to play this video. Check the link and try an HTTPS H.264 MP4 file.';
    reveal();
  };
  $('#seek').oninput = (e) => {
    video.currentTime = Number(e.target.value);
    reveal();
  };
  cinema.onpointermove = reveal;
  video.src = source.url;
  focusAt($('.transport .primary'), true);
  video.play().catch(() => {
    if (current && !video.error) $('#playerstate').textContent = 'Press Play to start.';
  });
  reveal();
}
function media(cmd) {
  if (IPTV.active()) return IPTV.control(cmd);
  if (Online.active()) return Online.transport(cmd);
  if (!current) return;
  const v = current.video;
  reveal();
  if (cmd === 'exit') {
    updateProgress(true);
    const { priorFocus } = current;
    v.onpause = v.onended = v.onwaiting = v.onerror = v.ontimeupdate = v.onplay = v.onplaying = null;
    v.pause();
    v.removeAttribute('src');
    v.load();
    current = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (mobile) {
      try {
        screen.orientation?.unlock?.();
      } catch {}
    }
    cinema.innerHTML = '';
    root.inert = false;
    document.body.classList.remove('playing');
    if ($('#feature') || page === 'saved') {
      const y = scrollY,
        idx = slide;
      navigate(page);
      if ($('#feature')) displaySlide(idx);
      scrollTo(0, y);
      if (priorFocus?.dataset?.act?.startsWith('details:')) {
        const restored = $('[data-act="' + priorFocus.dataset.act + '"]');
        if (restored) place(restored);
      }
    } else focusAt(priorFocus);
    return;
  }
  if (cmd === 'play' || (cmd === 'toggle' && v.paused)) {
    v.play().catch(() => {});
    return;
  }
  if (cmd === 'pause' || cmd === 'toggle') {
    v.pause();
    return;
  }
  if (cmd === 'rewind' || cmd === 'forward') {
    if (Number.isFinite(v.duration))
      v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + (cmd === 'forward' ? 10 : -10)));
    return;
  }
  if (cmd === 'speed') {
    const rates = [1, 1.25, 1.5, 1.75, 2, 0.5, 0.75];
    v.playbackRate = rates[(rates.indexOf(v.playbackRate) + 1) % rates.length];
    $('[data-act="media:speed"]').textContent = v.playbackRate + '×';
  }
  if (cmd === 'mute') {
    v.muted = !v.muted;
    $('[data-act="media:mute"]').innerHTML = icon(v.muted ? 'mute' : 'volume');
  }
  if (cmd === 'fit') $('[data-act="media:fit"]').textContent = v.classList.toggle('fill') ? 'Fill' : 'Fit';
  if (cmd === 'expand') {
    const entering = !document.fullscreenElement;
    const promise = entering ? cinema.requestFullscreen?.() : document.exitFullscreen?.();
    if (mobile) {
      if (entering) {
        promise?.then?.(() => screen.orientation?.lock?.('landscape')?.catch?.(() => {})).catch(() => notify('Full screen unavailable.'));
        if (!promise) screen.orientation?.lock?.('landscape')?.catch?.(() => {});
      } else {
        try {
          screen.orientation?.unlock?.();
        } catch {}
      }
    } else promise?.catch(() => notify('Use F11 for full screen.'));
  }
}
window.velaMedia = media;
window.velaBack = () => {
  if (IPTV.active()) {
    IPTV.control('exit');
    return true;
  }
  if (Sports.active()) {
    Sports.close();
    return true;
  }
  if (Online.active()) {
    Online.back();
    return true;
  }
  if (overlay === 'onlineForm') {
    Online.discard();
    closeLayer();
    return true;
  }
  if (current) media('exit');
  else if (overlay) {
    if (overlay === 'link') showDetails(detail);
    else closeLayer();
  } else if (page === 'setup') {
    if (mobile) {
      if (step > 1) {
        step--;
        drawSetup();
      } else if (editing >= 0 && profile) navigate('settings');
      else return false;
    } else if (step) {
      step--;
      drawSetup();
    } else showProfiles();
  } else if (page === 'profiles') {
    if (!manage) return false;
    manage = false;
    drawProfiles();
  } else if (page !== 'home') navigate('home');
  else if (scrollY > 100) {
    scrollTo(0, 0);
    focusAt($('[data-act="watch"]'));
  } else if (mobile) return false;
  else showProfiles();
  return true;
};
function candidates() {
  const scope = IPTV.active() || Sports.active()
    ? cinema
    : Online.active()
      ? Online.scope()
      : current
        ? cinema
        : overlay
          ? layer
          : root;
  return Array.from(scope.querySelectorAll('button:not(:disabled),a[href],input,select')).filter(
    (e) => e.offsetWidth && e.offsetHeight,
  );
}
function place(el) {
  if (!el) return;
  el.focus({ preventScroll: true });
  if (!el.closest('header')) el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
  if (el.closest('.mainbar') && !overlay) scrollTo(0, 0);
}
// Score spatial neighbours, keeping horizontal movement in a single rail.
function move(key) {
  const origin = document.activeElement,
    list = candidates();
  if (!list.includes(origin)) {
    place(list[0]);
    return;
  }
  const horiz = ['ArrowRight', 'ArrowLeft'].includes(key);
  const sign = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
  const rail = origin.closest('.rail');
  if (horiz && rail) {
    place(sign > 0 ? origin.nextElementSibling : origin.previousElementSibling);
    return;
  }
  // Use the whole label as the hit area. A checkbox alone is too small for spatial focus.
  const panel = origin.closest('.onlineForm, .odrawer');
  const bounds = (item) => ((panel && item.closest('.otick')) || item).getBoundingClientRect();
  const box = bounds(origin);
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  let best = Infinity,
    choice;
  for (const el of list) {
    if (el === origin) continue;
    const r = bounds(el);
    const dx = r.x + r.width / 2 - x,
      dy = r.y + r.height / 2 - y;
    const primary = sign * (horiz ? dx : dy),
      side = Math.abs(horiz ? dy : dx);
    if (primary < 3) continue;
    if (!horiz && rail && el.closest('.rail') === rail) continue;
    if (!horiz && origin.closest('header') && el.closest('header')) continue;
    if (horiz && side > Math.max(22, Math.min(r.height, box.height) * 0.72)) continue;
    if (!horiz && el.closest('.rail') && (r.left > innerWidth - 35 || r.right < 35)) continue;
    const overlap = Math.min(r.right, box.right) - Math.max(r.left, box.left);
    if (panel && !horiz && primary < Math.min(box.height, r.height) * 0.5) continue;
    const score =
      panel && !horiz && overlap > 0 ? primary : primary + side * (horiz ? 3 : overlap > 0 ? 0.26 : 1.7);
    if (score < best) {
      best = score;
      choice = el;
    }
  }
  if (!choice && key === 'ArrowUp' && root.contains(origin) && !origin.closest('header'))
    choice = $('header .active') || $('header button');
  place(choice);
}
document.addEventListener('pointerdown', () => {
  if (!tv) document.body.classList.remove('keys');
});
document.addEventListener('keydown', (e) => {
  const k = e.key,
    el = document.activeElement,
    input = el?.tagName === 'INPUT' || el?.tagName === 'SELECT';
  if (!e.altKey && !e.ctrlKey && !e.metaKey) document.body.classList.add('keys');
  if (k === 'Escape' || k === 'BrowserBack' || (k === 'Backspace' && !input)) {
    e.preventDefault();
    window.velaBack();
    return;
  }
  if (IPTV.active() && IPTV.key(e)) return;
  if (Online.active() && Online.key(e)) return;
  if (el?.id === 'season' && ['ArrowLeft', 'ArrowRight'].includes(k)) {
    e.preventDefault();
    el.selectedIndex = Math.min(
      el.options.length - 1,
      Math.max(0, el.selectedIndex + (k === 'ArrowLeft' ? -1 : 1)),
    );
    el.dispatchEvent(new Event('change'));
    return;
  }
  if (k === 'Tab' && (overlay || current || IPTV.active() || Online.active())) {
    const ls = candidates(),
      pos = ls.indexOf(el);
    place(ls[(ls.length + pos + (e.shiftKey ? -1 : 1)) % ls.length]);
    e.preventDefault();
    return;
  }
  if (current) {
    const idle = cinema.classList.contains('idle');
    reveal();
    if (k === ' ' || k === 'MediaPlayPause' || (idle && k === 'Enter')) {
      e.preventDefault();
      media('toggle');
      return;
    }
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      if (!tv || idle || el.id === 'seek') {
        e.preventDefault();
        media(k === 'ArrowLeft' ? 'rewind' : 'forward');
        return;
      }
    }
    if (k.toLowerCase() === 'f') {
      media('expand');
      return;
    }
  }
  if (input && k === 'Enter' && ['token', 'name', 'streamurl'].includes(el.id)) {
    e.preventDefault();
    el.blur();
    (overlay ? layer : root).querySelector('.primary')?.click();
    return;
  }
  if (k === 'Enter' && el?.type === 'checkbox') {
    e.preventDefault();
    el.click();
    return;
  }
  if (k.startsWith('Arrow')) {
    if (input && el.type !== 'checkbox' && el.id !== 'seek' && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      const remoteField = tv && el.closest('.onlineForm, .odrawer');
      if (!remoteField) return;
      // On TV let arrows leave an edit box at the edge, so every column is reachable.
      if (el.type === 'text' || el.type === 'password') {
        if (k === 'ArrowLeft' ? el.selectionStart > 0 : el.selectionEnd < el.value.length) return;
      }
    }
    e.preventDefault();
    move(k);
    return;
  }
  if (!input && !current && !Online.active() && !overlay && profile && k === '/') {
    e.preventDefault();
    navigate('search');
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) Tracks.stop();
  if (document.hidden) media('pause');
});
window.addEventListener('pagehide', () => updateProgress(true));
if (mobile) {
  if (profiles.length) signIn(profiles[0]);
  else setup(-1);
} else showProfiles();
