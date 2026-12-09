/* ==========================================================================
   Page 3 Controller: My Paper Library (FR-05, FR-06, FR-07, FR-08, BR-03)
   Modern Paper Cards + One-click Copy DOI + Skeleton Shimmer on filter
   ========================================================================== */
(async function () {
  'use strict';

  await window.RSAtero.Store.ready();
  const user = window.RSAtero.AuthService.requireRole('Researcher');
  if (!user) return;

  window.RSAtero.Layout.mount({
    activePage: 'library',
    pageTitle: 'کتابخانه مقالات من',
    breadcrumbs: [
      { label: 'داشبورد', href: 'dashboard.html' },
      { label: 'کتابخانه مقالات من' }
    ],
    user
  });

  const esc = window.RSAtero.Validators.escapeHtml;
  const Store = window.RSAtero.Store;
  const Icons = window.RSAtero.Icons;

  document.getElementById('lib-add-icon').innerHTML = Icons.get('plusCircle', 'w-4 h-4');

  const searchInput = document.getElementById('lib-search');
  const categorySelect = document.getElementById('lib-category');
  const statusSelect = document.getElementById('lib-status');
  const yearSelect = document.getElementById('lib-year');
  const sortSelect = document.getElementById('lib-sort');

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('status')) {
    statusSelect.value = urlParams.get('status');
  }

  let currentPage = 1;
  const pageSize = 5;
  let filterTimer = null;

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return fallbackCopy(text);
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    document.body.removeChild(ta);
    return Promise.resolve();
  }

  function statusBadgeMeta(status) {
    if (status === 3) return { cls: 'rs-badge-completed', label: 'تکمیل‌شده' };
    if (status === 2) return { cls: 'rs-badge-reading', label: 'در حال مطالعه' };
    return { cls: 'rs-badge-toread', label: 'در صف مطالعه' };
  }

  function renderSkeleton() {
    const host = document.getElementById('lib-table-host');
    host.innerHTML = [0, 1, 2]
      .map(
        () => `
        <div class="rs-paper-card space-y-3" style="animation:none">
          <div class="flex items-center gap-2">
            <div class="rs-skeleton h-5 w-20 rounded-full"></div>
            <div class="rs-skeleton h-5 w-28 rounded-full"></div>
          </div>
          <div class="rs-skeleton h-5 w-3/4"></div>
          <div class="rs-skeleton h-3.5 w-1/2"></div>
          <div class="flex items-center justify-between pt-2">
            <div class="rs-skeleton h-6 w-40"></div>
            <div class="rs-skeleton h-8 w-36"></div>
          </div>
        </div>
      `
      )
      .join('');
  }

  function populateFilters() {
    const db = Store.getDb();
    const myPapers = db.Papers.filter((p) => p.OwnerId === user.Id);

    const prevCat = categorySelect.value;
    categorySelect.innerHTML =
      '<option value="">همه دسته‌بندی‌ها</option>' +
      db.Categories.map((c) => `<option value="${c.Id}">${esc(c.Name)}</option>`).join('');
    categorySelect.value = prevCat;

    const years = [...new Set(myPapers.map((p) => p.PublicationYear))].sort((a, b) => b - a);
    const prevYear = yearSelect.value;
    yearSelect.innerHTML =
      '<option value="">همه</option>' +
      years.map((y) => `<option value="${y}">${y}</option>`).join('');
    yearSelect.value = prevYear;
  }

  function render() {
    const db = Store.getDb();
    let papers = db.Papers.filter((p) => p.OwnerId === user.Id);

    const q = searchInput.value.trim().toLowerCase();
    const catId = categorySelect.value ? Number(categorySelect.value) : null;
    const statusVal = statusSelect.value ? Number(statusSelect.value) : null;
    const yearVal = yearSelect.value ? Number(yearSelect.value) : null;
    const sortVal = sortSelect.value;

    if (q) {
      papers = papers.filter((p) => {
        const tags = Store.getPaperTags(p.Id).map((t) => t.Name.toLowerCase());
        return (
          p.Title.toLowerCase().includes(q) ||
          p.Authors.toLowerCase().includes(q) ||
          (p.DOI && p.DOI.toLowerCase().includes(q)) ||
          tags.some((t) => t.includes(q))
        );
      });
    }
    if (catId) papers = papers.filter((p) => p.CategoryId === catId);
    if (statusVal) papers = papers.filter((p) => Store.getUserPaperStatus(user.Id, p.Id) === statusVal);
    if (yearVal) papers = papers.filter((p) => p.PublicationYear === yearVal);

    if (sortVal === 'newest') papers.sort((a, b) => new Date(b.CreatedAt) - new Date(a.CreatedAt));
    else if (sortVal === 'oldest') papers.sort((a, b) => new Date(a.CreatedAt) - new Date(b.CreatedAt));
    else if (sortVal === 'year_desc') papers.sort((a, b) => b.PublicationYear - a.PublicationYear);
    else if (sortVal === 'title_asc') papers.sort((a, b) => a.Title.localeCompare(b.Title, 'fa'));

    const totalItems = papers.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * pageSize;
    const pageItems = papers.slice(startIdx, startIdx + pageSize);

    document.getElementById('lib-count-subtitle').textContent = `${totalItems} مقاله در کتابخانه شخصی شما یافت شد`;

    const tableHost = document.getElementById('lib-table-host');
    if (pageItems.length === 0) {
      tableHost.innerHTML = `
        <div class="rs-card rs-empty-state">
          <div class="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3" style="background:var(--rs-surface-subtle); color:var(--rs-ink-muted);">
            ${Icons.get('search', 'w-6 h-6')}
          </div>
          <p class="text-sm font-bold rs-text-heading">مقاله‌ای با این مشخصات یافت نشد</p>
          <p class="text-xs rs-text-muted mt-1">عبارت جست‌وجو یا فیلترها را تغییر دهید یا مقاله جدیدی اضافه کنید.</p>
        </div>
      `;
    } else {
      tableHost.innerHTML = pageItems
        .map((p, idx) => {
          const cat = Store.getCategoryById(p.CategoryId);
          const tags = Store.getPaperTags(p.Id);
          const status = Store.getUserPaperStatus(user.Id, p.Id);
          const badge = statusBadgeMeta(status);
          const shareCount = db.PaperShares.filter((s) => s.PaperId === p.Id).length;
          return `
          <article class="rs-paper-card" style="animation-delay:${idx * 45}ms">
            <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div class="min-w-0 flex-1 space-y-2.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rs-badge ${badge.cls}">${badge.label}</span>
                  <span class="rs-badge rs-badge-neutral">${esc(cat ? cat.Name : '—')}</span>
                  <span class="rs-badge rs-badge-neutral tabular-nums">${p.PublicationYear}</span>
                  ${shareCount > 0 ? `<span class="rs-badge rs-badge-teal">${shareCount} اشتراک فعال</span>` : ''}
                </div>

                <div>
                  <a href="paper-detail.html?id=${p.Id}" class="text-[15px] sm:text-base font-bold rs-text-heading hover:text-brand-600 transition leading-snug block">
                    ${esc(p.Title)}
                  </a>
                  <p class="text-xs rs-text-muted mt-1">
                    ${esc(p.Authors)}${p.Venue ? ` · <span>${esc(p.Venue)}</span>` : ''}
                  </p>
                </div>

                <div class="flex flex-wrap items-center gap-2 pt-0.5">
                  ${
                    p.DOI
                      ? `<span class="rs-doi-chip">
                           <span class="truncate max-w-[220px] sm:max-w-[300px]">DOI: ${esc(p.DOI)}</span>
                           <button type="button" class="rs-doi-copy-btn" data-copy-doi="${esc(p.DOI)}" title="کپی شناسه DOI" aria-label="کپی شناسه DOI">
                             ${Icons.get('copy', 'w-3.5 h-3.5')}
                           </button>
                         </span>`
                      : '<span class="text-[11px] rs-text-subtle">بدون شناسه DOI</span>'
                  }
                  ${tags
                    .map(
                      (t) =>
                        `<span class="text-[11px] px-2 py-0.5 rounded-full font-medium" style="background:var(--rs-primary-soft); color:var(--rs-primary);">#${esc(t.Name)}</span>`
                    )
                    .join('')}
                </div>
              </div>

              <div class="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-2.5 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0" style="border-color:var(--rs-border-subtle);">
                <select data-status-paper="${p.Id}" class="rs-select py-1.5 text-xs w-full sm:w-40" aria-label="وضعیت مطالعه">
                  <option value="1" ${status === 1 ? 'selected' : ''}>در صف مطالعه</option>
                  <option value="2" ${status === 2 ? 'selected' : ''}>در حال مطالعه</option>
                  <option value="3" ${status === 3 ? 'selected' : ''}>تکمیل‌شده</option>
                </select>

                <div class="flex items-center justify-end gap-1.5">
                  <a href="paper-detail.html?id=${p.Id}" class="rs-btn rs-btn-secondary rs-btn-sm" title="مشاهده جزئیات و خلاصه">
                    ${Icons.get('eye', 'w-3.5 h-3.5')}
                    <span>جزئیات</span>
                  </a>
                  <a href="paper-form.html?id=${p.Id}" class="rs-btn rs-btn-ghost rs-btn-sm" title="ویرایش مقاله" aria-label="ویرایش مقاله">
                    ${Icons.get('edit', 'w-4 h-4')}
                  </a>
                  <a href="share-management.html?paperId=${p.Id}" class="rs-btn rs-btn-ghost rs-btn-sm" title="مدیریت اشتراک‌گذاری" aria-label="مدیریت اشتراک‌گذاری">
                    ${Icons.get('shareNodes', 'w-4 h-4')}
                  </a>
                  <button type="button" data-delete-paper="${p.Id}" class="rs-btn rs-btn-ghost rs-btn-sm rs-text-danger rs-danger-hover" title="حذف مقاله" aria-label="حذف مقاله">
                    ${Icons.get('trash', 'w-4 h-4')}
                  </button>
                </div>
              </div>
            </div>
          </article>
        `;
        })
        .join('');

      // کپی یک‌کلیک DOI
      tableHost.querySelectorAll('[data-copy-doi]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const doi = btn.dataset.copyDoi;
          copyToClipboard(doi).then(() => {
            window.RSAtero.Toast.success(`شناسه DOI کپی شد: ${doi}`);
          });
        });
      });

      // تغییر وضعیت مطالعه
      tableHost.querySelectorAll('[data-status-paper]').forEach((sel) => {
        sel.addEventListener('change', () => {
          try {
            Store.updateReadingStatus(user.Id, Number(sel.dataset.statusPaper), Number(sel.value));
            window.RSAtero.Toast.success('وضعیت مطالعه شما به‌روزرسانی شد.');
            render();
          } catch (err) {
            window.RSAtero.Toast.error(err.message);
          }
        });
      });

      // حذف آبشاری مقاله با تأیید (FR-05 / BR-03)
      tableHost.querySelectorAll('[data-delete-paper]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.deletePaper);
          const paper = db.Papers.find((p) => p.Id === id);
          window.RSAtero.Modal.confirm({
            title: 'تأیید حذف مقاله',
            message: `آیا از حذف مقاله «${paper ? paper.Title : ''}» اطمینان دارید؟ با حذف این مقاله، خلاصه، ضمیمه‌ها، اشتراک‌ها، دیدگاه‌ها و یادداشت‌های مرتبط نیز به‌صورت کامل حذف خواهند شد.`,
            confirmText: 'حذف دائمی مقاله',
            danger: true,
            onConfirm: () => {
              try {
                Store.deletePaper(user.Id, id);
                window.RSAtero.Toast.success('مقاله و کلیه رکوردهای وابسته با موفقیت حذف شدند.');
                populateFilters();
                render();
              } catch (err) {
                window.RSAtero.Toast.error(err.message);
              }
            }
          });
        });
      });
    }

    // صفحه‌بندی
    const pagHost = document.getElementById('lib-pagination');
    pagHost.innerHTML = `
      <div class="rs-text-muted">صفحه <strong class="rs-text-heading tabular-nums">${currentPage}</strong> از <strong class="rs-text-heading tabular-nums">${totalPages}</strong> (مجموع ${totalItems} مورد)</div>
      <div class="flex items-center gap-1.5">
        <button type="button" id="lib-prev-btn" class="rs-btn rs-btn-secondary rs-btn-sm" ${currentPage <= 1 ? 'disabled' : ''}>صفحه قبلی</button>
        <button type="button" id="lib-next-btn" class="rs-btn rs-btn-secondary rs-btn-sm" ${currentPage >= totalPages ? 'disabled' : ''}>صفحه بعدی</button>
      </div>
    `;
    document.getElementById('lib-prev-btn')?.addEventListener('click', () => {
      if (currentPage > 1) { currentPage--; render(); }
    });
    document.getElementById('lib-next-btn')?.addEventListener('click', () => {
      if (currentPage < totalPages) { currentPage++; render(); }
    });
  }

  function scheduleFilteredRender() {
    currentPage = 1;
    clearTimeout(filterTimer);
    renderSkeleton();
    filterTimer = setTimeout(() => {
      render();
    }, 140);
  }

  searchInput.addEventListener('input', scheduleFilteredRender);
  [categorySelect, statusSelect, yearSelect, sortSelect].forEach((el) => {
    el.addEventListener('change', scheduleFilteredRender);
  });

  populateFilters();
  render();
})();
