/* ==========================================================================
   RSAtero Theme Manager (Light / Dark Mode via CSS Variables)
   - Default: light
   - Persisted in localStorage under 'rsatero_theme'
   ========================================================================== */
(function (global) {
  'use strict';

  const RSAtero = (global.RSAtero = global.RSAtero || {});
  const THEME_STORAGE_KEY = 'rsatero_theme';

  const Theme = {
    STORAGE_KEY: THEME_STORAGE_KEY,

    getCurrent() {
      try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        return saved === 'dark' ? 'dark' : 'light';
      } catch (_) {
        return 'light';
      }
    },

    apply(themeName) {
      const normalized = themeName === 'dark' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', normalized);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, normalized);
      } catch (_) {}
      this.syncToggleButtons(normalized);
      return normalized;
    },

    toggle() {
      const next = this.getCurrent() === 'dark' ? 'light' : 'dark';
      return this.apply(next);
    },

    syncToggleButtons(themeName) {
      const isDark = themeName === 'dark';
      document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
        btn.setAttribute('aria-pressed', String(isDark));
        btn.setAttribute('title', isDark ? 'تغییر به حالت روشن' : 'تغییر به حالت تیره');
        const iconHost = btn.querySelector('[data-theme-icon]');
        const labelHost = btn.querySelector('[data-theme-label]');
        if (iconHost && RSAtero.Icons) {
          iconHost.innerHTML = RSAtero.Icons.get(isDark ? 'sun' : 'moon', 'w-4 h-4');
        }
        if (labelHost) {
          labelHost.textContent = isDark ? 'حالت روشن' : 'حالت تیره';
        }
      });
    },

    bindToggle(buttonEl) {
      if (!buttonEl || buttonEl.dataset.themeBound === '1') return;
      buttonEl.dataset.themeBound = '1';
      buttonEl.setAttribute('data-theme-toggle', '1');
      buttonEl.addEventListener('click', () => {
        this.toggle();
      });
      this.syncToggleButtons(this.getCurrent());
    },

    init() {
      this.apply(this.getCurrent());
    }
  };

  // اعمال فوری تم پیش از رندر کامل صفحه جهت جلوگیری از پرش رنگی
  Theme.init();

  RSAtero.Theme = Theme;
})(window);
