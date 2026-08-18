(() => {
  // Guard against double-injection
  if (window.__uwzoom_loaded) return;
  window.__uwzoom_loaded = true;

  const state = {
    enabled: false,
    zoom: 1.5,
    panX: 0,
    panY: 0,
    video: null,
    clippingBackup: [],
    zIndexBackup: []
  };

  // Platform-specific video selectors — tried in order, first match wins.
  // Each entry also lists known clipping container selectors to target directly
  // in addition to the generic DOM-walk approach.
  const PLATFORMS = [
    // Netflix
    { host: 'netflix.com',       video: '.watch-video--player-view video, video' },
    // YouTube (includes embeds)
    { host: 'youtube.com',       video: 'video.html5-main-video, video' },
    { host: 'youtu.be',          video: 'video' },
    // Disney+
    { host: 'disneyplus.com',    video: 'video' },
    // Hulu
    { host: 'hulu.com',          video: 'video' },
    // Amazon Prime Video
    { host: 'primevideo.com',    video: 'video' },
    { host: 'amazon.com',        video: 'video' },
    // Max (HBO Max)
    { host: 'max.com',           video: 'video' },
    { host: 'hbomax.com',        video: 'video' },
    // Apple TV+
    { host: 'tv.apple.com',      video: 'video' },
    // Peacock
    { host: 'peacocktv.com',     video: 'video' },
    // Paramount+
    { host: 'paramountplus.com', video: 'video' },
    // Crunchyroll
    { host: 'crunchyroll.com',   video: 'video' },
    // Funimation / Wakanim
    { host: 'funimation.com',    video: 'video' },
    // Twitch
    { host: 'twitch.tv',         video: 'video' },
    // Vimeo
    { host: 'vimeo.com',         video: '.vp-video-wrapper video, video' },
    // Tubi
    { host: 'tubitv.com',        video: 'video' },
    // Pluto TV
    { host: 'pluto.tv',          video: 'video' },
    // ESPN+
    { host: 'espn.com',          video: 'video' },
    // DAZN
    { host: 'dazn.com',          video: 'video' },
    // Discovery+
    { host: 'discoveryplus.com', video: 'video' },
    // Mubi
    { host: 'mubi.com',          video: 'video' },
    // Shudder
    { host: 'shudder.com',       video: 'video' },
    // Plex
    { host: 'plex.tv',           video: 'video' },
    // FuboTV
    { host: 'fubo.tv',           video: 'video' },
    // Sling TV
    { host: 'sling.com',         video: 'video' },
    // DirecTV Stream
    { host: 'directv.com',       video: 'video' },
    // Philo
    { host: 'philo.com',         video: 'video' },
    // Criterion Channel
    { host: 'criterion.com',     video: 'video' },
    // Kanopy
    { host: 'kanopy.com',        video: 'video' },
    // CuriosityStream
    { host: 'curiositystream.com', video: 'video' },
    // BritBox
    { host: 'britbox.com',       video: 'video' },
    // Acorn TV
    { host: 'acorn.tv',          video: 'video' },
    // MHZTV
    { host: 'mhz.tv',            video: 'video' },
    // Network broadcaster catch-alls
    { host: 'cbs.com',           video: 'video' },
    { host: 'nbc.com',           video: 'video' },
    { host: 'abc.com',           video: 'video' },
    { host: 'fox.com',           video: 'video' },
    { host: 'thecw.com',         video: 'video' },
    { host: 'aetv.com',          video: 'video' },
    { host: 'history.com',       video: 'video' },
    { host: 'fxnetworks.com',    video: 'video' },
    { host: 'bravo.com',         video: 'video' },
    { host: 'usanetwork.com',    video: 'video' },
  ];

  function getVideoSelector() {
    const host = window.location.hostname;
    const match = PLATFORMS.find(p => host.includes(p.host));
    return match ? match.video : 'video';
  }

  // Find the best (largest, playing/has-src) video on the page
  function findVideo() {
    const sel = getVideoSelector();
    const candidates = Array.from(document.querySelectorAll(sel));

    if (!candidates.length) {
      // Absolute fallback: any video anywhere in the DOM
      const all = Array.from(document.querySelectorAll('video'));
      if (!all.length) return null;
      candidates.push(...all);
    }

    // Prefer videos that are visible and have content
    return candidates
      .filter(v => v.offsetWidth > 0 && v.offsetHeight > 0)
      .sort((a, b) => (b.offsetWidth * b.offsetHeight) - (a.offsetWidth * a.offsetHeight))[0]
      || candidates[0];
  }

  // Walk up the DOM and neutralize any overflow/clip that would clip the scaled video.
  // Also remove clip-path which some sites (Disney+) use.
  function suppressClipping(video) {
    const backup = [];
    let el = video.parentElement;
    let depth = 0;

    while (el && el !== document.documentElement && depth < 20) {
      const cs = getComputedStyle(el);
      const needsFix =
        cs.overflow   !== 'visible' ||
        cs.overflowX  !== 'visible' ||
        cs.overflowY  !== 'visible' ||
        (cs.clipPath && cs.clipPath !== 'none');

      if (needsFix) {
        backup.push({
          el,
          overflow:  el.style.overflow,
          overflowX: el.style.overflowX,
          overflowY: el.style.overflowY,
          clipPath:  el.style.clipPath
        });
        el.style.setProperty('overflow',   'visible', 'important');
        el.style.setProperty('overflow-x', 'visible', 'important');
        el.style.setProperty('overflow-y', 'visible', 'important');
        if (cs.clipPath && cs.clipPath !== 'none') {
          el.style.setProperty('clip-path', 'none', 'important');
        }
      }

      el = el.parentElement;
      depth++;
    }

    return backup;
  }

  function restoreClipping(backup) {
    for (const { el, overflow, overflowX, overflowY, clipPath } of backup) {
      el.style.overflow  = overflow;
      el.style.overflowX = overflowX;
      el.style.overflowY = overflowY;
      el.style.clipPath  = clipPath;
    }
  }

  function buildTransform() {
    // translate is in screen-space (applied after scale conceptually but written first in the string)
    // to keep pan values independent of zoom level, divide pan by zoom so the
    // visual offset stays consistent regardless of scale.
    const tx = state.panX / state.zoom;
    const ty = state.panY / state.zoom;
    return `scale(${state.zoom}) translate(${tx}%, ${ty}%)`;
  }

  function applyZoom() {
    if (!state.video || !document.contains(state.video)) {
      state.video = findVideo();
    }
    if (!state.video) return false;

    if (state.enabled) {
      state.video.style.setProperty('transform',        buildTransform(), 'important');
      state.video.style.setProperty('transform-origin', '50% 50%',        'important');
      state.video.style.setProperty('transition',       'transform 0.12s ease', 'important');

      if (!state.clippingBackup.length) {
        state.clippingBackup = suppressClipping(state.video);
      }
    } else {
      state.video.style.removeProperty('transform');
      state.video.style.removeProperty('transform-origin');
      state.video.style.removeProperty('transition');
      restoreClipping(state.clippingBackup);
      state.clippingBackup = [];
    }

    return true;
  }

  // Compute zoom needed to fill the screen width with the video content
  function computeSmartFill() {
    const video = state.video || findVideo();
    if (!video) return 1.5;

    const screenW = window.screen.width;
    const screenH = window.screen.height;
    const screenRatio = screenW / screenH;

    const vw = video.videoWidth  || video.offsetWidth;
    const vh = video.videoHeight || video.offsetHeight;
    if (!vw || !vh) return 1.5;

    const videoRatio = vw / vh;

    // Fill the full width of the screen (useful for ultrawide + standard content)
    const fillWidth  = screenRatio / videoRatio;
    // Fill the full height
    const fillHeight = videoRatio / screenRatio;

    // Return whichever axis needs more zoom to fully cover the screen
    return Math.max(fillWidth, fillHeight, 1);
  }

  chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
    switch (msg.type) {
      case 'GET_STATE': {
        const video = state.video || findVideo();
        respond({
          enabled:  state.enabled,
          zoom:     state.zoom,
          panX:     state.panX,
          panY:     state.panY,
          hasVideo: !!video
        });
        break;
      }

      case 'SET_STATE': {
        Object.assign(state, msg.payload);
        const ok = applyZoom();
        respond({ success: ok, hasVideo: !!state.video });
        break;
      }

      case 'SMART_FILL': {
        state.video = state.video || findVideo();
        const zoom = computeSmartFill();
        state.zoom    = parseFloat(zoom.toFixed(2));
        state.panX    = 0;
        state.panY    = 0;
        state.enabled = true;
        const ok = applyZoom();
        respond({ success: ok, zoom: state.zoom, hasVideo: !!state.video });
        break;
      }

      case 'RESET': {
        state.zoom    = 1;
        state.panX    = 0;
        state.panY    = 0;
        state.enabled = false;
        applyZoom();
        respond({ success: true });
        break;
      }
    }
    return true; // keep channel open for async respond
  });
})();
