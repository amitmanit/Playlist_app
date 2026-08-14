/**
 * Chhat Puja Radio — Main Application
 * Orchestrates loading, initialization, and component coordination
 */

document.addEventListener('DOMContentLoaded', () => {
  const loadingScreen = document.getElementById('loadingScreen');
  const app = document.getElementById('app');
  const heroBg = document.getElementById('heroBg');

  let playerReady = false;
  let imageLoaded = false;

  /**
   * Show the main app and hide loading screen
   */
  function revealApp() {
    if (!imageLoaded) return;

    // Small delay for a smooth feel
    setTimeout(() => {
      loadingScreen?.classList.add('hidden');
      app?.classList.remove('hidden');
      app?.classList.add('visible');

      // Initialize particles after reveal
      if (window.initParticles) {
        window.initParticles();
      }
    }, 600);
  }

  /**
   * Image load handler
   */
  if (heroBg) {
    if (heroBg.complete && heroBg.naturalHeight !== 0) {
      imageLoaded = true;
      revealApp();
    } else {
      heroBg.addEventListener('load', () => {
        imageLoaded = true;
        revealApp();
      });
      heroBg.addEventListener('error', () => {
        // Even if image fails, show the app
        imageLoaded = true;
        revealApp();
      });
    }
  } else {
    imageLoaded = true;
  }

  /**
   * Player ready handler
   */
  window.addEventListener('playerReady', () => {
    playerReady = true;
    revealApp();
  });

  /**
   * Fallback: if player takes too long, show app anyway
   */
  setTimeout(() => {
    if (!app?.classList.contains('visible')) {
      imageLoaded = true;
      revealApp();
    }
  }, 4000);

  /**
   * Initialize all components
   */
  // Player controls
  if (window.playerEngine) {
    window.playerEngine.initPlayerControls();
  }

  // Playlist drawer
  if (window.playlistDrawer) {
    window.playlistDrawer.init();
  }
});
