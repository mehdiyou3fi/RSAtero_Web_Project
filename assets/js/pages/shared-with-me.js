/* ==========================================================================
   Page 7 Controller: Shared With Me (FR-06, FR-07, FR-08, FR-13, BR-02, BR-04)
   Modern Paper Cards + One-click Copy DOI + Skeleton Shimmer on filter
   ========================================================================== */
(async function () {
  'use strict';

  await window.RSAtero.Store.ready();
  const user = window.RSAtero.AuthService.requireRole('Researcher');
  if (!user) return;

  window.RSAtero.Layout.mount({
    activePage: 'shared-with-me',
    pageTitle: 'مقالات اشتراکی با من',
    breadcrumbs: [
      { label: 'داشبورد', href: 'dashboard.html' },
      { label: 'مقالات اشتراکی با من' }
    ],
    user
  });

  const Store = window.RSAtero.Store;
  const Validators = window.RSAtero.Validators;
  const Icons = window.RSAtero.Icons;
  const esc = Validators.escapeHtml;

  const searchInput = document.getElementById('swm-search');
  const categorySelect = document.getElementById('swm-category');
  const statusSelect = document.getElementById('swm-status');
  const yearSelect = document.getElementById('swm-year');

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
    const host = document.getElementById('swm-table-host');
    host.innerHTML = [0, 1]
      .map(
        () => `
        <div class="rs-paper-card space-y-3" style="animation:none">
          <div class="flex items-center gap-2">
            <div class="rs-skeleton h-5 w-24 rounded-full"></div>
            <div class="rs-skeleton h-5 w-28 rounded-full"></div>
          </div>
          <div class="rs-skeleton h-5 w-3/4"></div>
          <div class="rs-skeleton h-3.5 w-1/2"></div>
        </div>
      `
      )
      .join('');
  }

  function populateFilters() {
    const db = Store.getDb();
    const shares = db.PaperShares.filter((s) => s.SharedWithUserId === user.Id);
    const sharedPapers = shares
      .map((s) => db.Papers.find((p) => p.Id === s.PaperId))
      .filter(Boolean);

    categorySelect.innerHTML =
      '<option value="">همه دسته‌بندی‌ها</option>' +
      db.Categories.map((c) => `<option value="${c.Id}">${esc(c.Name)}</option>`).join('');

    const years = [...new Set(sharedPapers.map((p) => p.PublicationYear))].sort((a, b) => b - a);
    yearSelect.innerHTML =
      '<option value="">همه سال‌ها</option>' +
      years.map((y) => `<option value="${y}">${y}</option>`).join('');
  }

  function render() {
    const db = Store.getDb();
    const myShares = db.PaperShares.filter((s) => s.SharedWithUserId === user.Id);
    let rows = myShares
      .map((sh) => {
        const paper = db.Papers.find((p) => p.Id === sh.PaperId);
        if (!paper) return null;
        const owner = Store.getUserById(paper.OwnerId);
        return { share: sh, paper, owner };
      })
      .filter(Boolean);

    const q = searchInput.value.trim().toLowerCase();
    const catId = categorySelect.value ? Number(categorySelect.value) : null;
    const stVal = statusSelect.value ? Number(statusSelect.value) : null;
    const yearVal = yearSelect.value ? Number(yearSelect.value) : null;

    if (q) {
      rows = rows.filter(({ paper, owner }) => {
        return (
          paper.Title.toLowerCase().includes(q) ||
          paper.Authors.toLowerCase().includes(q) ||
          (paper.DOI && paper.DOI.toLowerCase().includes(q)) ||
          (owner && owner.FullName.toLowerCase().includes(q))
        );
      });
    }
    if (catId) rows = rows.filter(({ paper }) => paper.CategoryId === catId);
    if (stVal) rows = rows.filter(({ paper }) => Store.getUserPaperStatus(user.Id, paper.Id) === stVal);
    if (yearVal) rows = rows.filter(({ paper }) => paper.PublicationYear === yearVal);

    rows.sort((a, b) => new Date(b.share.SharedAt) - new Date(a.share.SharedAt));

    const totalItems = rows.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;
    const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    document.getElementById('swm-subtitle').textContent = `${totalItems} مقاله اشتراکی فعال با دسترسی فقط‌خواندنی`;

    const tableHost = document.getElementById('swm-table-host');
    if (pageRows.length === 0) {
      tableHost.innerHTML = `
        <div class="rs-card rs-empty-state">
          <p class="text-sm font-bold rs-text-heading">مقاله اشتراکی با این مشخصات یافت نشد</p>
          <p class="text-xs rs-text-muted mt-1">وقتی سایر پژوهشگران مقاله‌ای را با ایمیل شما به اشتراک بگذارند، در این فهرست نمایش داده می‌شود.</p>
        </div>
      `;
    } else {
      tableHost.innerHTML = pageRows
        .map(({ share, paper, owner }, idx) => {
          const cat = Store.getCategoryById(paper.CategoryId);
          const status = Store.getUserPaperStatus(user.Id, paper.Id);
          const badge = statusBadgeMeta(status);
          return `
          <article class="rs-paper-card" style="animation-delay:${idx * 45}ms">
            <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div class="min-w-0 flex-1 space-y-2.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rs-badge ${badge.cls}">${badge.label}</span>
                  <span class="rs-badge rs-badge-neutral">${esc(cat ? cat.Name : '—')}</span>
                  <span class="rs-badge rs-badge-neutral tabular-nums">${paper.PublicationYear}</span>
                  <span class="rs-badge rs-badge-amber">مالک: ${esc(owner ? owner.FullName : '—')}</span>
                </div>

                <div>
                  <a href="paper-detail.html?id=${paper.Id}" class="text-[15px] sm:text-base font-bold rs-text-heading hover:text-brand-600 transition leading-snug block">
                    ${esc(paper.Title)}
                  </a>
                  <p class="text-xs rs-text-muted mt-1">
                    ${esc(paper.Authors)} · اشتراک‌گذاری: ${Validators.formatDate(share.SharedAt)}
                  </p>
                </div>

                <div class="flex flex-wrap items-center gap-2 pt-0.5">
                  ${
                    paper.DOI
                      ? `<span class="rs-doi-chip">
                           <span class="truncate max-w-[220px] sm:max-w-[300px]">DOI: ${esc(paper.DOI)}</span>
                           <button type="button" class="rs-doi-copy-btn" data-copy-doi="${esc(paper.DOI)}" title="کپی شناسه DOI" aria-label="کپی شناسه DOI">
                             ${Icons.get('copy', 'w-3.5 h-3.5')}
                           </button>
                         </span>`
                      : '<span class="text-[11px] rs-text-subtle">بدون شناسه DOI</span>'
                  }
                </div>
              </div>

              <div class="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-2.5 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0" style="border-color:var(--rs-border-subtle);">
                <select data-swm-status="${paper.Id}" class="rs-select py-1.5 text-xs w-full sm:w-40" aria-label="وضعیت مطالعه شخصی">
                  <option value="1" ${status === 1 ? 'selected' : ''}>در صف مطالعه</option>
                  <option value="2" ${status === 2 ? 'selected' : ''}>در حال مطالعه</option>
                  <option value="3" ${status === 3 ? 'selected' : ''}>تکمیل‌شده</option>
                </select>

                <a href="paper-detail.html?id=${paper.Id}" class="rs-btn rs-btn-secondary rs-btn-sm">
                  ${Icons.get('eye', 'w-3.5 h-3.5')}
                  <span>مشاهده فقط‌خواندنی</span>
                </a>
              </div>
            </div>
          </article>
        `;
        })
        .join('');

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

      tableHost.querySelectorAll('[data-swm-status]').forEach((sel) => {
        sel.addEventListener('change', () => {
          try {
            Store.updateReadingStatus(user.Id, Number(sel.dataset.swmStatus), Number(sel.value));
            window.RSAtero.Toast.success('وضعیت مطالعه شما ذخیره شد.');
            render();
          } catch (err) {
            window.RSAtero.Toast.error(err.message);
          }
        });
      });
    }

    const pagHost = document.getElementById('swm-pagination');
    pagHost.innerHTML = `
      <div class="rs-text-muted">صفحه <strong class="rs-text-heading tabular-nums">${currentPage}</strong> از <strong class="rs-text-heading tabular-nums">${totalPages}</strong> (مجموع ${totalItems} مورد)</div>
      <div class="flex items-center gap-1.5">
        <button type="button" id="swm-prev" class="rs-btn rs-btn-secondary rs-btn-sm" ${currentPage <= 1 ? 'disabled' : ''}>قبلی</button>
        <button type="button" id="swm-next" class="rs-btn rs-btn-secondary rs-btn-sm" ${currentPage >= totalPages ? 'disabled' : ''}>بعدی</button>
      </div>
    `;
    document.getElementById('swm-prev')?.addEventListener('click', () => { if (currentPage > 1) { currentPage--; render(); } });
    document.getElementById('swm-next')?.addEventListener('click', () => { if (currentPage < totalPages) { currentPage++; render(); } });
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
  [categorySelect, statusSelect, yearSelect].forEach((el) => {
    el.addEventListener('change', scheduleFilteredRender);
  });

  populateFilters();
  render();
})();
