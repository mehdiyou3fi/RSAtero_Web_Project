/* ==========================================================================
   RSAtero Unified App Shell (Modern Light/Dark Sidebar, Frosted Header & Ctrl+K Quick Search)
   ========================================================================== */
(function (global) {
  'use strict';

  const RSAtero = (global.RSAtero = global.RSAtero || {});

  const RESEARCHER_NAV = [
    { id: 'dashboard', label: 'داشبورد', href: 'dashboard.html', icon: 'dashboard' },
    { id: 'library', label: 'کتابخانه من', href: 'library.html', icon: 'library' },
    { id: 'paper-form', label: 'افزودن مقاله', href: 'paper-form.html', icon: 'plusCircle' },
    { id: 'notes', label: 'یادداشت‌های شخصی', href: 'notes.html', icon: 'notes' },
    { id: 'shared-with-me', label: 'اشتراکی با من', href: 'shared-with-me.html', icon: 'shared' },
    { id: 'share-management', label: 'مدیریت اشتراک‌ها', href: 'share-management.html', icon: 'shareNodes' }
  ];

  const ADMIN_NAV = [
    { id: 'admin-users', label: 'مدیریت کاربران', href: 'admin-users.html', icon: 'users' },
    { id: 'admin-categories', label: 'دسته‌بندی‌ها', href: 'admin-categories.html', icon: 'categories' },
    { id: 'admin-reports', label: 'گزارش‌های مدیریتی', href: 'admin-reports.html', icon: 'reports' }
  ];

  let cmdKeyBound = false;

  function statusBadgeMeta(status) {
    if (status === 3) return { cls: 'rs-badge-completed', label: 'تکمیل‌شده' };
    if (status === 2) return { cls: 'rs-badge-reading', label: 'در حال مطالعه' };
    return { cls: 'rs-badge-toread', label: 'در صف مطالعه' };
  }

  const Layout = {
    _currentUser: null,

    mount({ activePage, pageTitle, breadcrumbs = [], user }) {
      this._currentUser = user;
      const esc = RSAtero.Validators.escapeHtml;
      const isAdmin = user.Role === 'Admin';
      const navItems = isAdmin ? ADMIN_NAV : RESEARCHER_NAV;
      const roleLabel = isAdmin ? 'مدیر سیستم' : 'پژوهشگر';
      const collapsed = localStorage.getItem('rsatero_sidebar_collapsed') === '1';

      document.body.classList.toggle('sidebar-collapsed', collapsed);

      const sidebarHost = document.getElementById('rs-sidebar-host');
      const headerHost = document.getElementById('rs-header-host');
      const footerHost = document.getElementById('rs-footer-host');

      if (sidebarHost) {
        sidebarHost.innerHTML = `
          <div id="rs-sidebar-backdrop" class="rs-sidebar-backdrop"></div>
          <aside id="rs-sidebar" class="rs-sidebar ${collapsed ? 'is-collapsed' : ''}" aria-label="ناوبری اصلی سامانه">
            <div class="rs-sidebar-header">
              <a href="${isAdmin ? 'admin-users.html' : 'dashboard.html'}" class="rs-sidebar-brand" title="RSAtero — صفحه اصلی">
                <img src="assets/images/logo-mark.svg" alt="نشان RSAtero" class="rs-sidebar-brand-mark rs-logo-light" width="36" height="36" />
                <img src="assets/images/logo-mark-dark.svg" alt="نشان RSAtero" class="rs-sidebar-brand-mark rs-logo-dark" width="36" height="36" />
                <div class="rs-brand-text min-w-0">
                  <div class="font-bold rs-text-heading text-[16.5px] tracking-tight leading-none">
                    RSA<span style="color:var(--rs-primary)">tero</span>
                  </div>
                  <div class="text-[11.5px] mt-1 truncate rs-text-muted">فضای کاری پژوهش</div>
                </div>
              </a>

              <button
                type="button"
                id="rs-collapse-btn"
                class="rs-sidebar-collapse-btn hidden lg:inline-flex"
                aria-expanded="${String(!collapsed)}"
                aria-label="${collapsed ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}"
                title="${collapsed ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}"
              >
                ${RSAtero.Icons.get('collapse', 'w-4 h-4')}
              </button>

              <button
                type="button"
                id="rs-mobile-close-btn"
                class="rs-sidebar-collapse-btn lg:hidden"
                aria-label="بستن منو"
              >
                ${RSAtero.Icons.get('x', 'w-5 h-5')}
              </button>
            </div>

            <div class="rs-sidebar-body">
              <div class="rs-nav-section-title">
                ${isAdmin ? 'بخش مدیریت' : 'فضای کاری پژوهشگر'}
              </div>
              <nav class="space-y-1" aria-label="فهرست صفحات">
                ${navItems
                  .map(
                    (item) => `
                  <a
                    href="${item.href}"
                    class="rs-nav-link ${activePage === item.id ? 'is-active' : ''}"
                    data-tooltip="${esc(item.label)}"
                    ${activePage === item.id ? 'aria-current="page"' : ''}
                  >
                    ${RSAtero.Icons.get(item.icon, 'w-[18px] h-[18px]')}
                    <span class="rs-nav-label truncate">${esc(item.label)}</span>
                  </a>
                `
                  )
                  .join('')}
              </nav>
            </div>

            <div class="rs-sidebar-footer">
              <button
                type="button"
                id="rs-logout-sidebar-btn"
                class="rs-nav-link is-danger w-full text-start"
                data-tooltip="خروج از حساب"
                aria-label="خروج از حساب کاربری"
              >
                ${RSAtero.Icons.get('logout', 'w-[18px] h-[18px]')}
                <span class="rs-nav-label">خروج از حساب</span>
              </button>
            </div>
          </aside>
        `;
      }

      if (headerHost) {
        const crumbHtml = breadcrumbs
          .map((c, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            if (isLast || !c.href) {
              return `<span class="rs-text-body font-medium">${esc(c.label)}</span>`;
            }
            return `<a href="${c.href}" class="rs-text-muted hover:underline transition">${esc(c.label)}</a>`;
          })
          .join('<span class="rs-text-muted mx-1.5 opacity-50">/</span>');

        const quickSearchTitle = isAdmin
          ? 'جست‌وجوی سریع کاربران و دسته‌بندی‌ها (Ctrl+K)'
          : 'جست‌وجوی سریع مقالات و یادداشت‌ها (Ctrl+K)';

        headerHost.innerHTML = `
          <header class="rs-header">
            <div class="flex items-center gap-3 min-w-0">
              <button type="button" id="rs-mobile-menu-btn" class="rs-icon-btn lg:hidden" aria-label="باز کردن منوی ناوبری" aria-expanded="false">
                ${RSAtero.Icons.get('menu', 'w-5 h-5')}
              </button>
              <div class="min-w-0">
                <nav class="text-[12px] flex items-center flex-wrap" aria-label="مسیر صفحه">${crumbHtml}</nav>
                <h1 class="rs-page-title truncate mt-0.5">${esc(pageTitle)}</h1>
              </div>
            </div>

            <div class="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <button
                type="button"
                id="rs-cmd-trigger-btn"
                class="rs-cmd-trigger"
                aria-label="${esc(quickSearchTitle)}"
                title="${esc(quickSearchTitle)}"
              >
                ${RSAtero.Icons.get('search', 'w-4 h-4')}
                <kbd class="rs-kbd hidden sm:inline-flex">Ctrl K</kbd>
              </button>

              <button type="button" id="rs-header-theme-btn" class="rs-theme-btn" aria-label="تغییر تم روشن یا تیره">
                <span data-theme-icon></span>
                <span data-theme-label class="hidden sm:inline">حالت تیره</span>
              </button>

              <div class="relative" id="rs-user-menu-wrap">
                <button type="button" id="rs-user-menu-btn" class="rs-user-trigger" aria-haspopup="menu" aria-expanded="false">
                  <div class="rs-avatar">${esc(user.FullName.slice(0, 1))}</div>
                  <div class="hidden md:block text-start leading-tight">
                    <div class="text-[12.5px] font-semibold rs-text-heading">${esc(user.FullName)}</div>
                    <div class="text-[11.5px] rs-text-accent mt-0.5">${esc(roleLabel)}</div>
                  </div>
                </button>

                <div id="rs-user-dropdown" class="rs-dropdown hidden" role="menu">
                  <div class="px-3 py-2.5 border-b" style="border-color: var(--rs-border-subtle)">
                    <div class="text-[13px] font-bold rs-text-heading">${esc(user.FullName)}</div>
                    <div class="text-[11.5px] rs-text-muted ltr-block mt-0.5 truncate">${esc(user.Email)}</div>
                    <span class="rs-badge ${isAdmin ? 'rs-badge-amber' : 'rs-badge-brand'} mt-2">${esc(roleLabel)}</span>
                  </div>
                  <div class="pt-1.5">
                    <button type="button" data-action="logout" class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-medium rs-text-danger rs-danger-hover transition" role="menuitem">
                      ${RSAtero.Icons.get('logout', 'w-4 h-4')}
                      <span>خروج از حساب کاربری</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </header>
        `;
      }

      if (footerHost) {
        footerHost.innerHTML = `
          <footer class="rs-footer">
            <div><strong class="rs-text-heading">RSAtero</strong> — سامانه مدیریت و مطالعه مقالات علمی</div>
            <div>فضای کاری پژوهش، خلاصه‌نویسی و ارزیابی مقالات</div>
          </footer>
        `;
      }

      this._bindEvents();
      this._initCommandPalette();
    },

    _bindEvents() {
      const sidebar = document.getElementById('rs-sidebar');
      const backdrop = document.getElementById('rs-sidebar-backdrop');
      const collapseBtn = document.getElementById('rs-collapse-btn');
      const mobileMenuBtn = document.getElementById('rs-mobile-menu-btn');
      const mobileCloseBtn = document.getElementById('rs-mobile-close-btn');
      const userMenuBtn = document.getElementById('rs-user-menu-btn');
      const userDropdown = document.getElementById('rs-user-dropdown');
      const themeBtn = document.getElementById('rs-header-theme-btn');
      const cmdTriggerBtn = document.getElementById('rs-cmd-trigger-btn');

      if (themeBtn && RSAtero.Theme) {
        RSAtero.Theme.bindToggle(themeBtn);
      }

      if (cmdTriggerBtn) {
        cmdTriggerBtn.addEventListener('click', () => this.openCommandPalette());
      }

      const closeMobile = () => {
        if (sidebar) sidebar.classList.remove('is-mobile-open');
        if (backdrop) backdrop.classList.remove('is-open');
        if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'false');
      };

      if (collapseBtn && sidebar) {
        collapseBtn.addEventListener('click', () => {
          const next = !sidebar.classList.contains('is-collapsed');
          sidebar.classList.toggle('is-collapsed', next);
          document.body.classList.toggle('sidebar-collapsed', next);
          collapseBtn.setAttribute('aria-expanded', String(!next));
          const tip = next ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری';
          collapseBtn.setAttribute('aria-label', tip);
          collapseBtn.setAttribute('title', tip);
          localStorage.setItem('rsatero_sidebar_collapsed', next ? '1' : '0');
        });
      }

      if (mobileMenuBtn && sidebar && backdrop) {
        mobileMenuBtn.addEventListener('click', () => {
          sidebar.classList.add('is-mobile-open');
          backdrop.classList.add('is-open');
          mobileMenuBtn.setAttribute('aria-expanded', 'true');
        });
      }
      if (mobileCloseBtn) mobileCloseBtn.addEventListener('click', closeMobile);
      if (backdrop) backdrop.addEventListener('click', closeMobile);

      if (userMenuBtn && userDropdown) {
        userMenuBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const willOpen = userDropdown.classList.contains('hidden');
          userDropdown.classList.toggle('hidden');
          userMenuBtn.setAttribute('aria-expanded', String(willOpen));
        });
        document.addEventListener('click', () => {
          userDropdown.classList.add('hidden');
          userMenuBtn.setAttribute('aria-expanded', 'false');
        });
      }

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeMobile();
          if (userDropdown) userDropdown.classList.add('hidden');
          if (userMenuBtn) userMenuBtn.setAttribute('aria-expanded', 'false');
        }
      });

      const logoutSidebarBtn = document.getElementById('rs-logout-sidebar-btn');
      if (logoutSidebarBtn) logoutSidebarBtn.addEventListener('click', () => RSAtero.AuthService.logout());

      if (userDropdown) {
        userDropdown.querySelector('[data-action="logout"]')?.addEventListener('click', () => RSAtero.AuthService.logout());
      }
    },

    _initCommandPalette() {
      // هرگز در صفحه ورود (index.html) یا بدون هدر احراز هویت فعال نشود
      if (!document.getElementById('rs-header-host') || !this._currentUser) return;
      if (cmdKeyBound) return;
      cmdKeyBound = true;
      document.addEventListener('keydown', (e) => {
        if (!document.getElementById('rs-header-host') || !this._currentUser) return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          const existing = document.getElementById('rs-cmd-overlay');
          if (existing) {
            this.closeCommandPalette();
          } else {
            this.openCommandPalette();
          }
        }
      });
    },

    closeCommandPalette() {
      const existing = document.getElementById('rs-cmd-overlay');
      if (existing) existing.remove();
    },

    openCommandPalette() {
      if (!document.getElementById('rs-header-host')) return;
      this.closeCommandPalette();
      const user = this._currentUser || (RSAtero.AuthService && RSAtero.AuthService.getCurrentUser());
      if (!user) return;

      const esc = RSAtero.Validators.escapeHtml;
      const Store = RSAtero.Store;
      const isAdmin = user.Role === 'Admin';
      const db = Store ? Store.getDb() : null;

      // آماده‌سازی داده‌های مجاز بر اساس نقش کاربر (بدون نقض BR-01، BR-02 و BR-04)
      let accessiblePapers = [];
      let myNotes = [];
      if (!isAdmin && db) {
        const myPapers = db.Papers.filter((p) => p.OwnerId === user.Id).map((p) => ({
          ...p,
          _scope: 'کتابخانه من',
          _tags: Store.getPaperTags(p.Id).map((t) => t.Name),
          _status: Store.getUserPaperStatus(user.Id, p.Id)
        }));
        const sharedIds = db.PaperShares.filter((s) => s.SharedWithUserId === user.Id).map((s) => s.PaperId);
        const sharedPapers = db.Papers.filter((p) => sharedIds.includes(p.Id)).map((p) => ({
          ...p,
          _scope: 'اشتراکی با من',
          _tags: Store.getPaperTags(p.Id).map((t) => t.Name),
          _status: Store.getUserPaperStatus(user.Id, p.Id)
        }));
        accessiblePapers = [...myPapers, ...sharedPapers].sort(
          (a, b) => new Date(b.CreatedAt) - new Date(a.CreatedAt)
        );
        myNotes = Store.getMyPersonalNotes(user.Id)
          .slice()
          .sort((a, b) => new Date(b.UpdatedAt) - new Date(a.UpdatedAt));
      }

      const modalTitle = isAdmin
        ? 'جست‌وجوی سریع کاربران و دسته‌بندی‌ها'
        : 'جست‌وجوی سریع مقالات و یادداشت‌ها';

      const placeholderText = isAdmin
        ? 'جست‌وجو در نام یا ایمیل کاربران و عنوان دسته‌بندی‌ها...'
        : 'جست‌وجو در عنوان، نویسندگان، DOI، برچسب‌ها و یادداشت‌های شخصی...';

      const overlay = document.createElement('div');
      overlay.id = 'rs-cmd-overlay';
      overlay.className = 'rs-cmd-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', modalTitle);
      overlay.innerHTML = `
        <div class="rs-cmd-panel">
          <div class="rs-cmd-input-row">
            <span class="rs-text-muted">${RSAtero.Icons.get('search', 'w-5 h-5')}</span>
            <input
              type="text"
              id="rs-cmd-search"
              class="rs-cmd-input"
              placeholder="${esc(placeholderText)}"
              autocomplete="off"
            />
            <kbd class="rs-kbd">ESC</kbd>
          </div>
          <div id="rs-cmd-results" class="rs-cmd-results"></div>
          <div class="rs-cmd-footer">
            <div class="flex items-center gap-3">
              <span><kbd class="rs-kbd">↑</kbd> <kbd class="rs-kbd">↓</kbd> حرکت</span>
              <span><kbd class="rs-kbd">Enter</kbd> باز کردن</span>
            </div>
            <span>${esc(modalTitle)}</span>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);
      const inputEl = overlay.querySelector('#rs-cmd-search');
      const resultsEl = overlay.querySelector('#rs-cmd-results');

      let flatItems = [];
      let selectedIdx = 0;

      const buildResults = (query) => {
        const q = String(query || '').trim().toLowerCase();
        const groups = [];

        if (isAdmin) {
          if (!db) return groups;
          // جست‌وجوی ادمین: فقط کاربران و دسته‌بندی‌ها
          const matchedUsers = db.Users
            .filter((u) => {
              if (!q) return true;
              const roleFa = Store.getUserRole(u.Id) === 'Admin' ? 'مدیر سیستم' : 'پژوهشگر';
              return (
                u.FullName.toLowerCase().includes(q) ||
                u.Email.toLowerCase().includes(q) ||
                roleFa.includes(q)
              );
            })
            .slice(0, q ? 6 : 4)
            .map((u) => {
              const roleFa = Store.getUserRole(u.Id) === 'Admin' ? 'مدیر سیستم' : 'پژوهشگر';
              return {
                label: u.FullName,
                sub: `${u.Email} · ${roleFa}`,
                icon: 'users',
                badge: {
                  cls: u.IsActive ? 'rs-badge-completed' : 'rs-badge-danger',
                  label: u.IsActive ? 'فعال' : 'غیرفعال'
                },
                run: () => { window.location.href = 'admin-users.html'; }
              };
            });
          if (matchedUsers.length) {
            groups.push({ title: q ? 'کاربران منطبق' : 'کاربران سامانه', items: matchedUsers });
          }

          const matchedCats = db.Categories
            .filter((c) => {
              if (!q) return true;
              return (
                c.Name.toLowerCase().includes(q) ||
                (c.Description && c.Description.toLowerCase().includes(q))
              );
            })
            .slice(0, q ? 6 : 4)
            .map((c) => ({
              label: c.Name,
              sub: c.Description || 'دسته‌بندی موضوعی سامانه',
              icon: 'categories',
              badge: {
                cls: c.IsActive ? 'rs-badge-completed' : 'rs-badge-neutral',
                label: c.IsActive ? 'فعال' : 'غیرفعال'
              },
              run: () => { window.location.href = 'admin-categories.html'; }
            }));
          if (matchedCats.length) {
            groups.push({ title: q ? 'دسته‌بندی‌های منطبق' : 'دسته‌بندی‌های موضوعی', items: matchedCats });
          }
          return groups;
        }

        // نقش پژوهشگر (Researcher)
        if (!q) {
          // حالت خالی: فقط دکمه «+ ثبت مقاله جدید» و لیست ۳ مقاله اخیر کاربر
          groups.push({
            title: 'اقدام سریع',
            items: [
              {
                label: '+ ثبت مقاله جدید',
                sub: 'افزودن مقاله و فایل PDF جدید به کتابخانه شخصی',
                icon: 'plusCircle',
                run: () => { window.location.href = 'paper-form.html'; }
              }
            ]
          });

          const recent3 = accessiblePapers.slice(0, 3).map((p) => ({
            label: p.Title,
            sub: `${p._scope} · ${p.PublicationYear}${p.DOI ? ' · ' + p.DOI : ''}`,
            icon: 'filePdf',
            badge: statusBadgeMeta(p._status),
            run: () => { window.location.href = `paper-detail.html?id=${p.Id}`; }
          }));
          if (recent3.length) {
            groups.push({ title: '۳ مقاله اخیر شما', items: recent3 });
          }
          return groups;
        }

        // حالت تایپ: جست‌وجوی همزمان در مقالات (عنوان، نویسندگان، DOI، تگ‌ها) و یادداشت‌های شخصی مجاز
        const matchedPapers = accessiblePapers
          .filter((p) => {
            return (
              p.Title.toLowerCase().includes(q) ||
              p.Authors.toLowerCase().includes(q) ||
              (p.DOI && p.DOI.toLowerCase().includes(q)) ||
              p._tags.some((t) => t.toLowerCase().includes(q))
            );
          })
          .slice(0, 6)
          .map((p) => ({
            label: p.Title,
            sub: `${p.Authors} · ${p.PublicationYear}${p.DOI ? ' · ' + p.DOI : ''}`,
            icon: 'filePdf',
            badge: statusBadgeMeta(p._status),
            run: () => { window.location.href = `paper-detail.html?id=${p.Id}`; }
          }));
        if (matchedPapers.length) {
          groups.push({ title: 'مقالات قابل دسترس', items: matchedPapers });
        }

        const matchedNotes = myNotes
          .filter((n) => {
            const p = db ? db.Papers.find((x) => x.Id === n.PaperId) : null;
            return (
              n.Content.toLowerCase().includes(q) ||
              (p && p.Title.toLowerCase().includes(q))
            );
          })
          .slice(0, 5)
          .map((n) => {
            const p = db ? db.Papers.find((x) => x.Id === n.PaperId) : null;
            const access = Store.getPaperAccess(n.PaperId, user.Id);
            const snippet = n.Content.length > 78 ? n.Content.slice(0, 78) + '…' : n.Content;
            return {
              label: snippet,
              sub: `یادداشت شخصی روی: ${p ? p.Title : 'مقاله حذف‌شده یا لغو اشتراک'}`,
              icon: 'notes',
              badge: access.allowed
                ? statusBadgeMeta(Store.getUserPaperStatus(user.Id, n.PaperId))
                : { cls: 'rs-badge-amber', label: 'یادداشت خصوصی' },
              run: () => {
                window.location.href = access.allowed ? `paper-detail.html?id=${n.PaperId}` : 'notes.html';
              }
            };
          });
        if (matchedNotes.length) {
          groups.push({ title: 'یادداشت‌های شخصی من', items: matchedNotes });
        }

        return groups;
      };

      const renderList = () => {
        const groups = buildResults(inputEl.value);
        flatItems = [];
        if (groups.length === 0) {
          resultsEl.innerHTML = `<div class="py-8 text-center text-xs rs-text-muted">نتیجه‌ای برای «${esc(inputEl.value)}» یافت نشد.</div>`;
          return;
        }
        let html = '';
        groups.forEach((g) => {
          html += `<div class="rs-cmd-group-label">${esc(g.title)}</div>`;
          g.items.forEach((item) => {
            const idx = flatItems.length;
            flatItems.push(item);
            html += `
              <button type="button" class="rs-cmd-item ${idx === selectedIdx ? 'is-selected' : ''}" data-cmd-idx="${idx}">
                <div class="flex items-center gap-2.5 min-w-0 flex-1">
                  <span class="rs-text-muted shrink-0">${RSAtero.Icons.get(item.icon, 'w-4 h-4')}</span>
                  <div class="min-w-0 flex-1">
                    <div class="font-medium truncate">${esc(item.label)}</div>
                    <div class="text-[11px] rs-text-muted truncate">${esc(item.sub)}</div>
                  </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  ${item.badge ? `<span class="rs-badge ${item.badge.cls} text-[10px]">${esc(item.badge.label)}</span>` : ''}
                  <span class="rs-text-muted">${RSAtero.Icons.get('arrowLeft', 'w-3.5 h-3.5')}</span>
                </div>
              </button>
            `;
          });
        });
        if (selectedIdx >= flatItems.length) selectedIdx = 0;
        resultsEl.innerHTML = html;

        resultsEl.querySelectorAll('[data-cmd-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const target = flatItems[Number(btn.dataset.cmdIdx)];
            if (target) target.run();
          });
          btn.addEventListener('mouseenter', () => {
            selectedIdx = Number(btn.dataset.cmdIdx);
            resultsEl.querySelectorAll('[data-cmd-idx]').forEach((b) => {
              b.classList.toggle('is-selected', Number(b.dataset.cmdIdx) === selectedIdx);
            });
          });
        });
      };

      inputEl.addEventListener('input', () => {
        selectedIdx = 0;
        renderList();
      });

      const onKey = (e) => {
        if (!document.getElementById('rs-cmd-overlay')) {
          document.removeEventListener('keydown', onKey);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          this.closeCommandPalette();
          document.removeEventListener('keydown', onKey);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (flatItems.length) {
            selectedIdx = (selectedIdx + 1) % flatItems.length;
            renderList();
            resultsEl.querySelector(`[data-cmd-idx="${selectedIdx}"]`)?.scrollIntoView({ block: 'nearest' });
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (flatItems.length) {
            selectedIdx = (selectedIdx - 1 + flatItems.length) % flatItems.length;
            renderList();
            resultsEl.querySelector(`[data-cmd-idx="${selectedIdx}"]`)?.scrollIntoView({ block: 'nearest' });
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (flatItems[selectedIdx]) {
            flatItems[selectedIdx].run();
          }
        }
      };

      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          this.closeCommandPalette();
          document.removeEventListener('keydown', onKey);
        }
      });

      document.addEventListener('keydown', onKey);
      renderList();
      setTimeout(() => inputEl.focus(), 20);
    }
  };

  RSAtero.Layout = Layout;
})(window);
