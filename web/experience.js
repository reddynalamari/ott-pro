'use strict';
// Family has its own library. A rating or an absent adult flag never grants access.
const Family = (() => {
  const member = () => profiles.find((p) => p.family === true);
  const active = () => profile?.family === true;
  function ensure() {
    if (!member()) {
      profiles.push({
        name: 'Family',
        family: true,
        avatar: 2,
        langs: ['te', 'en', 'hi'],
        genres: ['Family', 'Comedy'],
        kind: 'Both',
        saved: [],
        history: [],
        recent: [],
        approved: [],
        remember: true,
        low: true,
        still: false,
      });
      persist();
    }
    const p = member();
    p.approved = (Array.isArray(p.approved) ? p.approved : []).filter(
      (m) => entry(m) && /^[mt]\d+$/.test(m.id),
    );
    p.saved = p.saved.filter((m) => entry(m) && approved(m));
    p.history = p.history.filter((h) => entry(h?.item) && approved(h.item));
  }
  function approved(m) {
    return member()?.approved?.some((x) => x.id === m?.id);
  }
  function allowed(m) {
    return !active() || m === sample || approved(m);
  }
  function button(m) {
    if (active() || !/^[mt]\d+$/.test(m.id)) return '';
    return pill(
      'familyReview',
      approved(m) ? 'Remove from Family' : 'Approve for Family',
      approved(m) ? 'done' : 'plus',
      'reviewBtn',
    );
  }
  function review() {
    const m = detail;
    if (active() || !m || !/^[mt]\d+$/.test(m.id)) return;
    const remove = approved(m);
    openLayer(
      'familyReview',
      '<h2>' +
        esc(m.title) +
        '</h2><p>' +
        (remove
          ? 'Remove this title and its saved progress from Family?'
          : 'Only approve after checking ' +
            (isTV(m) ? 'the entire series' : 'the movie') +
            ' and its trailer for nudity. Approval covers the whole title, including future episodes. Ratings alone cannot verify this.') +
        '</p><div class="actions">' +
        pill('reviewCancel', 'Cancel', '', 'primary') +
        pill('reviewApply', remove ? 'Remove' : 'Reviewed · No nudity', 'done') +
        '</div>',
    );
  }
  function apply() {
    if (active() || overlay !== 'familyReview') return;
    const p = member(),
      m = detail;
    if (approved(m)) {
      p.approved = p.approved.filter((x) => x.id !== m.id);
      p.saved = p.saved.filter((x) => x.id !== m.id);
      p.history = p.history.filter((x) => x.item.id !== m.id);
      for (const k of Object.keys(p.episodes || {})) if (k.startsWith(m.id + '/')) delete p.episodes[k];
    } else p.approved.unshift({ ...m });
    persist();
    showDetails(m);
    notify(approved(m) ? 'Added to Family' : 'Removed from Family');
  }
  function quick() {
    if (!active()) return '';
    return (
      '<div class="familyQuick">' +
      [
        ['iptv', 'Live TV'],
        ['sports', 'Cricket'],
        ['movie', 'Movies'],
        ['tv', 'Series'],
        ['saved', 'My List'],
      ]
        .map(([key, label]) => btn('go:' + key, icon(key) + label, 'quickChoice'))
        .join('') +
      '</div>'
    );
  }
  function empty() {
    return (
      '<section class="familyEmpty"><h2>Your Family library</h2><p>Only reviewed movies and shows appear here. To add a title, open its details in another profile and choose “Approve for Family”. Live broadcasts and external ads are unscreened.</p>' +
      pill('switch', 'Switch profile', 'edit') +
      '</section>'
    );
  }
  return { ensure, active, member, allowed, button, review, apply, quick, empty };
})();

const Experience = (() => {
  let searchKind = 'all';
  const episodeKey = (id, s, e) => [id, s || 1, e || 1].join('/');
  const progress = (id, s, e) => profile?.episodes?.[episodeKey(id, s, e)];
  function record(s) {
    if (s.content.kind !== 'tv' || !s.content.episode || !s.duration) return;
    const log = profile.episodes || (profile.episodes = {});
    const k = episodeKey(s.item.id, s.content.season, s.content.episode);
    delete log[k];
    log[k] = { time: s.time, duration: s.duration, done: s.completed || s.time / s.duration >= 0.985 };
    const keys = Object.keys(log);
    if (keys.length > 400) delete log[keys[0]];
  }
  function filters() {
    return (
      '<div id="searchTypes" class="chips">' +
      [
        ['all', 'All'],
        ['movie', 'Movies'],
        ['tv', 'Series'],
        ['channel', 'Live TV'],
        ['people', 'Cast & crew'],
      ]
        .filter(([key]) => key !== 'people' || !Family.active())
        .map(([key, label]) =>
          btn('searchType:' + key, label, 'chip ' + (searchKind === key ? 'chosen' : '')),
        )
        .join('') +
      '</div>'
    );
  }
  function select(k) {
    searchKind = k;
    $('#searchTypes').outerHTML = filters();
    Library.search();
    focusAt($('[data-act="searchType:' + k + '"]'));
  }
  function mode() {
    if (!tv) return '';
    return (
      '<h2>TV performance</h2><div class="performance">' +
      [
        ['lite', 'Lite', 'Less motion, smaller images and fewer background requests'],
        ['max', 'Max', 'Full effects and high-resolution artwork'],
      ]
        .map(([v, title, hint]) =>
          btn(
            'performance:' + v,
            '<b>' + title + '</b><small>' + hint + '</small>',
            'modeChoice ' + (!!profile.low === (v === 'lite') ? 'chosen' : ''),
          ),
        )
        .join('') +
      '</div>'
    );
  }
  function setMode(mode) {
    profile.low = mode === 'lite';
    paused = profile.low || profile.still || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (profile.low) $('#ambient').style.backgroundImage = '';
    applyPrefs();
    persist();
    navigate('settings');
    place($('[data-act="performance:' + mode + '"]'));
  }
  // In Lite mode only keep nearby shelf cards mounted. A sentinel expands the
  // next row before it receives focus. Max keeps the full cinematic rail.
  let observer;
  function shelves() {
    observer?.disconnect();
    if (!profile?.low || !('IntersectionObserver' in window)) return;
    observer = new IntersectionObserver(
      (entries) => {
        for (const hit of entries) {
          const rail = hit.target;
          if (!rail.isConnected || rail.contains(document.activeElement)) continue;
          if (hit.isIntersecting) hydrate(rail);
          else if (rail.childElementCount && rail.getBoundingClientRect().height) {
            rail.style.height = rail.offsetHeight + 'px';
            rail.dataset.offset = String(rail.scrollLeft);
            rail.replaceChildren();
          }
        }
      },
      { rootMargin: '75% 0px' },
    );
    for (const rail of $$('.rail[data-shelf]')) observer.observe(rail);
  }
  function hydrate(rail) {
    if (!rail?.dataset.shelf || rail.childElementCount) return;
    const mode = rail.dataset.mode;
    rail.innerHTML = rail.dataset.shelf
      .split(',')
      .map((id, i) => {
        const m = catalogue.get(id);
        return m && Family.allowed(m) ? card(m, i, mode) : '';
      })
      .join('');
    rail.style.height = '';
    rail.scrollLeft = Number(rail.dataset.offset || 0);
  }
  function restoreRail(id) {
    if (!id) return;
    const key = id.split(':')[1];
    for (const rail of $$('.rail[data-shelf]'))
      if (rail.dataset.shelf.split(',').includes(key)) hydrate(rail);
  }
  return {
    progress,
    record,
    filters,
    select,
    mode,
    setMode,
    shelves,
    hydrate,
    restoreRail,
    get kind() {
      return searchKind;
    },
    reset() {
      searchKind = 'all';
      observer?.disconnect();
    },
  };
})();
