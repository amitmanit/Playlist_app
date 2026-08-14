/**
 * YouTube Player Engine
 * Handles all YouTube IFrame API interactions, state management,
 * progress tracking, and volume control.
 */

(function () {
const PLAYLIST_ID = 'PLN5k8Sg87cI8';

// Player state
let ytPlayer = null;
let isPlaying = false;
let isMuted = false;
let currentVolume = 80;
let progressTimer = null;
let currentVideoIndex = -1;
let playlistVideoIds = [];
let trackDataCache = {};

// DOM references
const $ = (id) => document.getElementById(id);

/**
 * Format seconds to M:SS
 */
function formatTime(value) {
  const s = Number(value);
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec < 10 ? '0' : ''}${sec}`;
}

/**
 * YouTube IFrame API Ready Callback (global)
 */
window.onYouTubeIframeAPIReady = function () {
  ytPlayer = new YT.Player('youtubeBridge', {
    height: '100',
    width: '100',
    playerVars: {
      listType: 'playlist',
      list: PLAYLIST_ID,
      autoplay: 0,
      controls: 0,
      enablejsapi: 1,
      playsinline: 1,
      rel: 0,
      origin: window.location.origin,
    },
    events: {
      onReady: onPlayerReady,
      onStateChange: onPlayerStateChange,
      onError: onPlayerError,
    },
  });
};

function onPlayerReady(e) {
  try {
    e.target.setVolume(currentVolume);
  } catch (_) {}

  updateTrackData();
  updateProgress();

  // Notify app that player is ready
  window.dispatchEvent(new CustomEvent('playerReady'));

  // Try to get playlist data after short delay
  setTimeout(() => {
    extractPlaylistData();
  }, 1000);
}

function onPlayerStateChange(e) {
  if (e.data === YT.PlayerState.PLAYING) {
    isPlaying = true;
    updatePlayUI(true);
    updateTrackData();
    startProgressMonitor();
    extractPlaylistData();
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'playing';
    }
  } else if (e.data === YT.PlayerState.PAUSED) {
    isPlaying = false;
    updatePlayUI(false);
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'paused';
    }
  } else if (e.data === YT.PlayerState.ENDED) {
    nextTrack();
  } else if (e.data === YT.PlayerState.CUED || e.data === YT.PlayerState.UNSTARTED) {
    setTimeout(updateTrackData, 400);
  }
}

function onPlayerError(e) {
  console.warn('YouTube player error:', e.data);
  updatePlayUI(false);
  // Try next track on error
  setTimeout(() => nextTrack(), 2000);
}

/**
 * Update Play/Pause button UI
 */
function updatePlayUI(playing) {
  const playIcon = $('playIcon');
  const coverPlayIcon = $('coverPlayIcon');

  if (playIcon) {
    playIcon.innerHTML = playing
      ? '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>'
      : '<path d="M8 5v14l11-7z"/>';
  }

  if (coverPlayIcon) {
    coverPlayIcon.querySelector('svg').innerHTML = playing
      ? '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>'
      : '<path d="M8 5v14l11-7z"/>';
  }

  const playBtn = $('playButton');
  if (playBtn) {
    playBtn.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
  }

  // Dispatch for playlist to update active indicators
  window.dispatchEvent(new CustomEvent('playStateChanged', { detail: { playing } }));
}

/**
 * Update track metadata (title, thumbnail)
 */
function updateTrackData() {
  if (!ytPlayer || typeof ytPlayer.getVideoData !== 'function') return;

  try {
    const data = ytPlayer.getVideoData();
    const trackNameEl = $('trackName');
    const coverBtn = $('coverButton');

    if (data && data.title && data.title.trim()) {
      trackNameEl.textContent = data.title;
      document.title = `${data.title} — Chhat Puja Radio`;
      updateMediaSession(data);
    }

    if (data && data.video_id) {
      coverBtn.style.backgroundImage = `url("https://img.youtube.com/vi/${data.video_id}/hqdefault.jpg")`;
    }

    // Get current playlist index
    if (typeof ytPlayer.getPlaylistIndex === 'function') {
      currentVideoIndex = ytPlayer.getPlaylistIndex();
      window.dispatchEvent(
        new CustomEvent('trackChanged', {
          detail: {
            index: currentVideoIndex,
            title: data?.title,
            videoId: data?.video_id,
          },
        })
      );
    }
  } catch (_) {}
}

/**
 * Update Web Media Session API for lock screen controls & background playback
 */
function updateMediaSession(data) {
  if (!('mediaSession' in navigator)) return;

  try {
    const title = (data && data.title && data.title.trim()) ? data.title : 'Chhat Puja Special';
    const videoId = data && data.video_id;
    const thumbUrl = videoId
      ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
      : '/bg-mobile.jpg';

    navigator.mediaSession.metadata = new MediaMetadata({
      title: title,
      artist: 'Chhat Puja Playlist • छठ गीत',
      album: 'Chhat Puja Devotional Radio',
      artwork: [
        { src: thumbUrl, sizes: '480x360', type: 'image/jpeg' },
        { src: thumbUrl, sizes: '640x480', type: 'image/jpeg' },
      ],
    });

    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  } catch (_) {}
}

/**
 * Register Web Media Session OS action handlers
 */
function initMediaSessionHandlers() {
  if (!('mediaSession' in navigator)) return;

  try {
    navigator.mediaSession.setActionHandler('play', () => togglePlay());
    navigator.mediaSession.setActionHandler('pause', () => togglePlay());
    navigator.mediaSession.setActionHandler('previoustrack', () => previousTrack());
    navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack());
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime && ytPlayer?.seekTo) {
        ytPlayer.seekTo(details.seekTime, true);
        updateProgress();
      }
    });
  } catch (_) {}
}

/**
 * Extract playlist video IDs from the YouTube player
 */
function extractPlaylistData() {
  if (!ytPlayer || typeof ytPlayer.getPlaylist !== 'function') return;

  try {
    const playlist = ytPlayer.getPlaylist();
    if (playlist && playlist.length > 0) {
      playlistVideoIds = playlist;
      window.dispatchEvent(
        new CustomEvent('playlistLoaded', {
          detail: {
            videoIds: playlistVideoIds,
            currentIndex: ytPlayer.getPlaylistIndex?.() ?? 0,
          },
        })
      );
    }
  } catch (_) {}
}

/**
 * Progress bar update
 */
function updateProgress() {
  if (!ytPlayer) return;
  try {
    const cur = ytPlayer.getCurrentTime?.() || 0;
    const dur = ytPlayer.getDuration?.() || 0;
    const pct = dur > 0 ? (cur / dur) * 100 : 0;

    $('timeNow').textContent = formatTime(cur);
    $('timeTotal').textContent = formatTime(dur);
    $('progressFill').style.width = `${Math.max(0, Math.min(100, pct))}%`;
    $('progressThumb').style.left = `${Math.max(0, Math.min(100, pct))}%`;
    $('progressBar').setAttribute('aria-valuenow', String(Math.round(pct)));
  } catch (_) {}
}

function startProgressMonitor() {
  clearInterval(progressTimer);
  progressTimer = setInterval(() => {
    updateProgress();
    // Periodically refresh track data
    updateTrackData();
  }, 500);
}

/**
 * Player Controls
 */
function togglePlay() {
  if (!ytPlayer) return;
  try {
    if (isPlaying) {
      ytPlayer.pauseVideo();
    } else {
      ytPlayer.playVideo();
    }
  } catch (err) {
    console.warn('Play toggle error:', err);
  }
}

function nextTrack() {
  if (!ytPlayer?.nextVideo) return;
  try {
    ytPlayer.nextVideo();
    setTimeout(updateTrackData, 500);
  } catch (_) {}
}

function previousTrack() {
  if (!ytPlayer?.previousVideo) return;
  try {
    ytPlayer.previousVideo();
    setTimeout(updateTrackData, 500);
  } catch (_) {}
}

function seekTo(clientX) {
  if (!ytPlayer?.getDuration) return;
  const bar = $('progressBar');
  const rect = bar.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const duration = ytPlayer.getDuration() || 0;
  if (duration > 0) {
    ytPlayer.seekTo(ratio * duration, true);
    updateProgress();
  }
}

function setVolume(vol) {
  currentVolume = vol;
  if (!ytPlayer?.setVolume) return;
  try {
    ytPlayer.setVolume(vol);
    if (vol > 0 && isMuted) {
      ytPlayer.unMute();
      isMuted = false;
    }
    updateVolumeIcon();
  } catch (_) {}
}

function toggleMute() {
  if (!ytPlayer) return;
  try {
    if (isMuted) {
      ytPlayer.unMute();
      ytPlayer.setVolume(currentVolume || 80);
      isMuted = false;
    } else {
      ytPlayer.mute();
      isMuted = true;
    }
    updateVolumeIcon();
  } catch (_) {}
}

function updateVolumeIcon() {
  const icon = $('volumeIcon');
  if (!icon) return;

  if (isMuted || currentVolume === 0) {
    icon.innerHTML =
      '<path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>';
  } else if (currentVolume < 50) {
    icon.innerHTML =
      '<path d="M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z"/>';
  } else {
    icon.innerHTML =
      '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>';
  }
}

/**
 * Play a specific video by index in the playlist
 */
function playByIndex(index) {
  if (!ytPlayer?.playVideoAt) return;
  try {
    ytPlayer.playVideoAt(index);
    setTimeout(updateTrackData, 500);
  } catch (_) {}
}

/**
 * Initialize player controls (event listeners)
 */
function initPlayerControls() {
  const coverBtn = $('coverButton');
  const playBtn = $('playButton');
  const prevBtn = $('prevButton');
  const nextBtn = $('nextButton');
  const muteBtn = $('muteButton');
  const volumeSlider = $('volumeSlider');
  const progressBar = $('progressBar');

  coverBtn?.addEventListener('click', togglePlay);
  playBtn?.addEventListener('click', togglePlay);
  prevBtn?.addEventListener('click', previousTrack);
  nextBtn?.addEventListener('click', nextTrack);
  muteBtn?.addEventListener('click', toggleMute);

  volumeSlider?.addEventListener('input', (e) => {
    setVolume(parseInt(e.target.value, 10));
  });

  // Progress bar click
  progressBar?.addEventListener('click', (e) => seekTo(e.clientX));

  // Progress bar keyboard
  progressBar?.addEventListener('keydown', (e) => {
    if (!ytPlayer?.getDuration || !ytPlayer?.getCurrentTime) return;
    const dur = ytPlayer.getDuration() || 0;
    const cur = ytPlayer.getCurrentTime() || 0;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      ytPlayer.seekTo(Math.min(dur, cur + 5), true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      ytPlayer.seekTo(Math.max(0, cur - 5), true);
    }
  });

  // Spacebar global play/pause
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      togglePlay();
    }
  });

  // Media Session OS Lock Screen Controls
  initMediaSessionHandlers();

  // Background Visibility Sync (ensure state stays synced when app/tab goes to background or foreground)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ytPlayer && isPlaying) {
      updateProgress();
      updateTrackData();
    }
  });
}

// Export functions for other modules
window.playerEngine = {
  togglePlay,
  nextTrack,
  previousTrack,
  seekTo,
  setVolume,
  toggleMute,
  playByIndex,
  initPlayerControls,
  get isPlaying() { return isPlaying; },
  get currentIndex() { return currentVideoIndex; },
  get playlistIds() { return playlistVideoIds; },
};

// Cleanup
window.addEventListener('beforeunload', () => clearInterval(progressTimer));
})();
