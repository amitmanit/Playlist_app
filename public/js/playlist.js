/**
 * Playlist Drawer — Manages the playlist UI and track rendering
 */

(function () {
const drawerEl = document.getElementById('playlistDrawer');
const overlayEl = document.getElementById('playlistOverlay');
const playlistTracksContainer = document.getElementById('playlistTracks');
const playlistCountEl = document.getElementById('playlistCount');
const playlistCloseBtn = document.getElementById('playlistCloseBtn');
const playlistToggleBtn = document.getElementById('playlistToggleBtn');
const navPlaylistBtn = document.getElementById('navPlaylistBtn');

let isDrawerOpen = false;
let currentActiveIndex = -1;
let renderedVideoIds = [];

/**
 * Open/Close Drawer
 */
function openDrawer() {
  isDrawerOpen = true;
  drawerEl?.classList.add('open');
  overlayEl?.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeDrawer() {
  isDrawerOpen = false;
  drawerEl?.classList.remove('open');
  overlayEl?.classList.remove('active');
  document.body.style.overflow = '';
}

function toggleDrawer() {
  if (isDrawerOpen) closeDrawer();
  else openDrawer();
}

/**
 * Render playlist tracks
 */
function renderPlaylist(videoIds, activeIndex) {
  if (!playlistTracksContainer) return;
  renderedVideoIds = videoIds;
  currentActiveIndex = activeIndex;

  if (!videoIds || videoIds.length === 0) {
    playlistTracksContainer.innerHTML = `
      <div class="playlist-loading">
        <div class="playlist-loading-spinner"></div>
        <span>Loading playlist...</span>
      </div>`;
    return;
  }

  playlistCountEl.textContent = `${videoIds.length} songs`;

  let html = '';
  videoIds.forEach((videoId, index) => {
    const isActive = index === activeIndex;
    const thumbUrl = `https://img.youtube.com/vi/${videoId}/default.jpg`;

    html += `
      <div class="track-item ${isActive ? 'active' : ''}" data-index="${index}" data-video-id="${videoId}">
        <img class="track-item-thumb" src="${thumbUrl}" alt="" loading="lazy">
        <div class="track-item-info">
          <div class="track-item-title" id="trackTitle_${index}">Song ${index + 1}</div>
          <div class="track-item-artist">Chhat Puja Playlist</div>
        </div>
        <button class="track-item-play" type="button" aria-label="Play song ${index + 1}">
          ${isActive
            ? `<div class="eq-bars">
                <div class="eq-bar"></div>
                <div class="eq-bar"></div>
                <div class="eq-bar"></div>
                <div class="eq-bar"></div>
              </div>`
            : `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`
          }
        </button>
      </div>`;
  });

  playlistTracksContainer.innerHTML = html;

  // Click handlers
  playlistTracksContainer.querySelectorAll('.track-item').forEach((item) => {
    item.addEventListener('click', () => {
      const idx = parseInt(item.dataset.index, 10);
      if (window.playerEngine) {
        window.playerEngine.playByIndex(idx);
      }
    });
  });

  // Fetch titles via oEmbed (no API key needed)
  videoIds.forEach((videoId, index) => {
    fetchVideoTitle(videoId, index);
  });

  // Scroll active into view
  scrollToActive();
}

/**
 * Fetch video title using YouTube oEmbed (no API key required)
 */
async function fetchVideoTitle(videoId, index) {
  try {
    const resp = await fetch(
      `https://noembed.com/embed?url=https://www.youtube.com/watch?v=${videoId}`
    );
    if (!resp.ok) return;
    const data = await resp.json();
    const titleEl = document.getElementById(`trackTitle_${index}`);
    if (titleEl && data.title) {
      titleEl.textContent = data.title;
    }
    // Also update artist if available
    if (data.author_name) {
      const item = titleEl?.closest('.track-item');
      const artistEl = item?.querySelector('.track-item-artist');
      if (artistEl) {
        artistEl.textContent = data.author_name;
      }
    }
  } catch (_) {
    // Silently fail — title will show "Song N"
  }
}

/**
 * Update active track in the playlist UI
 */
function updateActiveTrack(index) {
  if (currentActiveIndex === index) return;
  currentActiveIndex = index;

  const items = playlistTracksContainer?.querySelectorAll('.track-item');
  if (!items) return;

  items.forEach((item, i) => {
    const isActive = i === index;
    item.classList.toggle('active', isActive);

    const playBtn = item.querySelector('.track-item-play');
    if (playBtn) {
      playBtn.innerHTML = isActive
        ? `<div class="eq-bars">
            <div class="eq-bar"></div>
            <div class="eq-bar"></div>
            <div class="eq-bar"></div>
            <div class="eq-bar"></div>
          </div>`
        : `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`;
    }
  });

  scrollToActive();
}

/**
 * Scroll active track into view
 */
function scrollToActive() {
  setTimeout(() => {
    const active = playlistTracksContainer?.querySelector('.track-item.active');
    if (active) {
      active.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, 100);
}

/**
 * Initialize drawer event listeners
 */
function initPlaylistDrawer() {
  playlistCloseBtn?.addEventListener('click', closeDrawer);
  overlayEl?.addEventListener('click', closeDrawer);
  playlistToggleBtn?.addEventListener('click', toggleDrawer);
  navPlaylistBtn?.addEventListener('click', toggleDrawer);

  // Close on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isDrawerOpen) {
      closeDrawer();
    }
  });

  // Listen for playlist loaded event from player
  window.addEventListener('playlistLoaded', (e) => {
    const { videoIds, currentIndex } = e.detail;
    if (renderedVideoIds.length === 0 || renderedVideoIds.length !== videoIds.length) {
      renderPlaylist(videoIds, currentIndex);
    }
  });

  // Listen for track changes
  window.addEventListener('trackChanged', (e) => {
    const { index } = e.detail;
    updateActiveTrack(index);
  });
}

// Export
window.playlistDrawer = {
  init: initPlaylistDrawer,
  open: openDrawer,
  close: closeDrawer,
  toggle: toggleDrawer,
};
})();
