(() => {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  let deferredInstallPrompt = null;

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(err => {
        console.warn('Service worker registration failed:', err);
      });
    });
  }

  function showStandaloneSplash() {
    if (!isStandalone || document.querySelector('.app-startup-splash')) return;

    const splash = document.createElement('div');
    splash.className = 'app-startup-splash';
    splash.setAttribute('role', 'status');
    splash.setAttribute('aria-label', 'Opening Safety Reporting System');
    splash.innerHTML = `
      <div class="startup-splash-inner">
        <img src="icon-192.png" alt="" class="startup-splash-icon">
        <strong>Safety Reporting System</strong>
        <span>Report. Act. Prevent.</span>
      </div>`;
    document.body.appendChild(splash);

    window.setTimeout(() => {
      splash.classList.add('is-hiding');
      window.setTimeout(() => splash.remove(), 280);
    }, 650);
  }

  function setupInstallUI() {
    const installWrap = document.getElementById('installAppPanel');
    const installBtn = document.getElementById('installAppButton');
    const installNote = document.getElementById('installAppNote');

    if (isStandalone) {
      if (installWrap) installWrap.hidden = true;
      return;
    }

    const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();
      deferredInstallPrompt = event;
      if (installWrap) installWrap.hidden = false;
      if (installBtn) installBtn.hidden = false;
      if (installNote) installNote.textContent = 'Install this web app on your device for quick access and standalone app mode.';
    });

    if (isIOS && installWrap) {
      installWrap.hidden = false;
      if (installBtn) installBtn.hidden = true;
      if (installNote) installNote.textContent = 'On iPhone/iPad: open the Share menu in Safari, then choose “Add to Home Screen”.';
    }

    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        installBtn.disabled = true;
        deferredInstallPrompt.prompt();
        try {
          await deferredInstallPrompt.userChoice;
        } finally {
          deferredInstallPrompt = null;
          installBtn.disabled = false;
          if (installWrap) installWrap.hidden = true;
        }
      });
    }

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (installWrap) installWrap.hidden = true;
    });
  }

  function setupOfflineIndicator() {
    const badge = document.createElement('div');
    badge.className = 'offline-badge';
    badge.setAttribute('role', 'status');
    badge.textContent = 'Offline mode';
    document.body.appendChild(badge);

    const refresh = () => badge.classList.toggle('is-visible', !navigator.onLine);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    refresh();
  }

  registerServiceWorker();
  showStandaloneSplash();
  setupInstallUI();
  setupOfflineIndicator();
})();
