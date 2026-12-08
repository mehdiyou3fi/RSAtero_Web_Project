/* ==========================================================================
   RSAtero Mock Fetch API Client & Persistence Layer
   - Loads initial seed via Fetch API from ./data/mock-db.json
   - Falls back cleanly to window.__RSATERO_SEED__ if opened via file://
   - Persists mutations in LocalStorage and simulates RequestVerificationToken (NFR-04)
   ========================================================================== */
(function (global) {
  'use strict';

  const RSAtero = (global.RSAtero = global.RSAtero || {});
  const DB_STORAGE_KEY = 'rsatero_mock_db_v1';
  const SESSION_KEY = 'rsatero_session_v1';
  const CSRF_TOKEN = 'rsatero-antiforgery-' + Math.random().toString(36).slice(2, 12);

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  const ApiClient = {
    STORAGE_KEY: DB_STORAGE_KEY,
    SESSION_KEY: SESSION_KEY,

    getAntiForgeryToken() {
      return CSRF_TOKEN;
    },

    /**
     * شبیه‌سازی ارسال هدر ضدجعل CSRF در درخواست‌های تغییردهنده داده (NFR-04)
     */
    buildMutationHeaders() {
      return {
        'Content-Type': 'application/json',
        RequestVerificationToken: this.getAntiForgeryToken()
      };
    },

    async loadInitialSeed() {
      try {
        const response = await fetch('./data/mock-db.json', { cache: 'no-store' });
        if (response.ok) {
          const data = await response.json();
          return data;
        }
      } catch (_) {
        // در حالت باز کردن مستقیم فایل (file://) از نسخه Fallback یکسان استفاده می‌شود
      }
      if (global.__RSATERO_SEED__) {
        return clone(global.__RSATERO_SEED__);
      }
      throw new Error('بارگذاری فایل داده اولیه (data/mock-db.json) ناموفق بود.');
    },

    async initDatabase() {
      const cached = localStorage.getItem(DB_STORAGE_KEY);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed && Array.isArray(parsed.Users) && Array.isArray(parsed.Papers)) {
            return parsed;
          }
        } catch (_) {
          localStorage.removeItem(DB_STORAGE_KEY);
        }
      }
      const seed = await this.loadInitialSeed();
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    },

    readDatabase() {
      const raw = localStorage.getItem(DB_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    },

    writeDatabase(db) {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
      return db;
    },

    async resetDatabase() {
      localStorage.removeItem(DB_STORAGE_KEY);
      const seed = await this.loadInitialSeed();
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    },

    getSession() {
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (_) {
        return null;
      }
    },

    setSession(session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    },

    clearSession() {
      localStorage.removeItem(SESSION_KEY);
    }
  };

  RSAtero.ApiClient = ApiClient;
})(window);
