(() => {
  'use strict';

  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  const isSecure = location.protocol === 'https:' || isLocal;
  const isStandalone = () =>
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;

  let deferredPrompt = null;
  const installBtns = () => Array.from(document.querySelectorAll('[data-pwa-install]'));

  const syncButtons = () => {
    const show = Boolean(deferredPrompt) && !isStandalone();
    installBtns().forEach((btn) => {
      btn.hidden = !show;
    });
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    syncButtons();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    syncButtons();
  });

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest?.('[data-pwa-install]');
    if (!btn || !deferredPrompt) return;
    btn.disabled = true;
    try {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } catch {}
    deferredPrompt = null;
    btn.disabled = false;
    syncButtons();
  });

  window.YigitsozluPWA = {
    isStandalone,
    canInstall: () => Boolean(deferredPrompt) && !isStandalone(),
    promptInstall: async () => {
      if (!deferredPrompt) return false;
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      syncButtons();
      return choice?.outcome === 'accepted';
    }
  };

  if ('serviceWorker' in navigator && isSecure) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch(() => {});
    });
  }
})();
