/* ==========================================================================
   Page 11 Controller: Admin Reports — Strictly the 4 Phase-1 Reports (FR-17, UC-11)
   1. Active Users  2. Most Shared Papers  3. Storage Usage  4. Reading Status Distribution
   ========================================================================== */
(async function () {
  'use strict';

  await window.RSAtero.Store.ready();
  const admin = window.RSAtero.AuthService.requireRole('Admin');
  if (!admin) return;

  window.RSAtero.Layout.mount({
    activePage: 'admin-reports',
    pageTitle: 'گزارش‌های مدیریتی',
    breadcrumbs: [
      { label: 'پنل مدیریت', href: 'admin-users.html' },
      { label: 'گزارش‌های مدیریتی' }
    ],
    user: admin
  });

  const Store = window.RSAtero.Store;
  const Validators = window.RSAtero.Validators;
  const Charts = window.RSAtero.Charts;
  const esc = Validators.escapeHtml;

  const startInput = document.getElementById('rep-start');
  const endInput = document.getElementById('rep-end');
  const catSelect = document.getElementById('rep-category');
  const errBox = document.getElementById('rep-error');
  const tabs = document.querySelectorAll('[data-report-tab]');

  let activeTab = 'activeUsers';

  // پر کردن فهرست دسته‌بندی‌ها برای گزارش ۴
  const db = Store.getDb();
  catSelect.innerHTML =
    '<option value="">کل سامانه (همه دسته‌بندی‌ها)</option>' +
    db.Categories.map((c) => `<option value="${c.Id}">${esc(c.Name)}</option>`).join('');

  function updateTabStyles() {
    tabs.forEach((btn) => {
      const isSelected = btn.dataset.reportTab === activeTab;
      btn.className = isSelected
        ? 'rs-btn rs-btn-primary text-xs justify-start'
        : 'rs-btn rs-btn-secondary text-xs justify-start';
    });
  }

  function render() {
    errBox.classList.add('hidden');
    updateTabStyles();

    let reports;
    try {
      reports = Store.getAdminReports(admin.Id, {
        startDate: startInput.value || null,
        endDate: endInput.value || null,
        categoryId: catSelect.value ? Number(catSelect.value) : null
      });
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
      window.RSAtero.Toast.error(err.message);
      return;
    }

    const chartTitle = document.getElementById('rep-chart-title');
    const chartSubtitle = document.getElementById('rep-chart-subtitle');
    const chartHost = document.getElementById('rep-chart-host');
    const tableTitle = document.getElementById('rep-table-title');
    const rowsBadge = document.getElementById('rep-rows-badge');
    const tableHost = document.getElementById('rep-table-host');

    if (activeTab === 'activeUsers') {
      const rows = reports.activeUsersReport;
      chartTitle.textContent = 'نمودار مجموع فعالیت پژوهشگران فعال';
      chartSubtitle.textContent = 'شمارش جداگانه مقالات، خلاصه‌ها و دیدگاه‌ها در بازه زمانی انتخابی';
      tableTitle.textContent = '۱. گزارش کاربران فعال';
      rowsBadge.textContent = `${rows.length} پژوهشگر فعال`;

      Charts.renderHorizontalBars(
        chartHost,
        rows.map((r) => ({ label: r.FullName, value: r.TotalActivity })),
        { valueFormatter: (v) => `${v} فعالیت`, color: 'var(--rs-primary)' }
      );

      tableHost.innerHTML = rows.length === 0
        ? '<div class="rs-empty-state text-xs">در این بازه زمانی کاربر فعالی یافت نشد.</div>'
        : `
        <table class="rs-table">
          <thead>
            <tr>
              <th>نام کامل و ایمیل</th>
              <th>وضعیت</th>
              <th>مقالات</th>
              <th>خلاصه‌ها</th>
              <th>دیدگاه‌ها</th>
              <th>مجموع</th>
              <th>آخرین فعالیت</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <td>
                  <div class="font-bold rs-text-heading">${esc(r.FullName)}</div>
                  <div class="text-[11px] rs-text-muted ltr-block font-mono">${esc(r.Email)}</div>
                </td>
                <td><span class="rs-badge ${r.IsActive ? 'rs-badge-completed' : 'rs-badge-danger'}">${r.IsActive ? 'فعال' : 'غیرفعال'}</span></td>
                <td class="tabular-nums">${r.PapersCount}</td>
                <td class="tabular-nums">${r.SummariesCount}</td>
                <td class="tabular-nums">${r.CommentsCount}</td>
                <td class="tabular-nums font-extrabold rs-text-accent">${r.TotalActivity}</td>
                <td class="text-xs rs-text-muted">${Validators.formatDate(r.LastActivity)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `;
    } else if (activeTab === 'mostShared') {
      const rows = reports.mostSharedReport;
      chartTitle.textContent = 'نمودار مقالات با بیشترین اشتراک فعال';
      chartSubtitle.textContent = 'مرتب‌سازی نزولی بر اساس تعداد اشتراک فعال و سپس تعداد دیدگاه';
      tableTitle.textContent = '۲. گزارش مقالات پراشتراک';
      rowsBadge.textContent = `${rows.length} مقاله اشتراکی`;

      Charts.renderHorizontalBars(
        chartHost,
        rows.map((r) => ({ label: r.Title, value: r.ActiveSharesCount })),
        { valueFormatter: (v) => `${v} اشتراک`, color: 'var(--rs-chart-completed)' }
      );

      tableHost.innerHTML = rows.length === 0
        ? '<div class="rs-empty-state text-xs">مقاله‌ای با اشتراک فعال در این بازه زمانی وجود ندارد.</div>'
        : `
        <table class="rs-table">
          <thead>
            <tr>
              <th>عنوان مقاله</th>
              <th>مالک</th>
              <th>دسته‌بندی</th>
              <th>سال</th>
              <th>اشتراک فعال</th>
              <th>دیدگاه‌ها</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <td class="font-bold rs-text-heading max-w-xs">${esc(r.Title)}</td>
                <td class="text-xs rs-text-body">${esc(r.OwnerName)}</td>
                <td><span class="rs-badge rs-badge-neutral">${esc(r.CategoryName)}</span></td>
                <td class="tabular-nums">${r.PublicationYear}</td>
                <td class="tabular-nums font-extrabold rs-text-accent">${r.ActiveSharesCount}</td>
                <td class="tabular-nums">${r.CommentsCount}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `;
    } else if (activeTab === 'storage') {
      const rows = reports.storageReport;
      const totalMb = (rows.reduce((acc, r) => acc + r.TotalBytes, 0) / (1024 * 1024)).toFixed(2);
      chartTitle.textContent = `مصرف فضای دیسک به تفکیک کاربران (کل سامانه: ${totalMb} MB)`;
      chartSubtitle.textContent = 'تجمیع مستقل حجم PDF مقالات و حجم ضمیمه‌های خلاصه بدون شمارش تکراری';
      tableTitle.textContent = '۳. گزارش حجم داده‌ها و فضای مصرفی';
      rowsBadge.textContent = `${rows.length} کاربر`;

      Charts.renderHorizontalBars(
        chartHost,
        rows.map((r) => ({
          label: r.FullName,
          value: Number((r.TotalBytes / (1024 * 1024)).toFixed(2))
        })),
        { valueFormatter: (v) => `${v} MB`, color: 'var(--rs-chart-reading)' }
      );

      tableHost.innerHTML = `
        <table class="rs-table">
          <thead>
            <tr>
              <th>کاربر و ایمیل</th>
              <th>تعداد مقالات</th>
              <th>حجم PDF (MB)</th>
              <th>ضمیمه‌ها (تعداد / MB)</th>
              <th>کل فضای مصرفی</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <td>
                  <div class="font-bold rs-text-heading">${esc(r.FullName)}</div>
                  <div class="text-[11px] rs-text-muted ltr-block font-mono">${esc(r.Email)}</div>
                </td>
                <td class="tabular-nums">${r.PapersCount}</td>
                <td class="tabular-nums">${(r.PdfBytes / (1024 * 1024)).toFixed(2)}</td>
                <td class="tabular-nums">${r.AttachmentsCount} فایل (${(r.AttachmentsBytes / (1024 * 1024)).toFixed(2)})</td>
                <td class="tabular-nums font-extrabold rs-text-heading">${(r.TotalBytes / (1024 * 1024)).toFixed(2)} MB</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `;
    } else if (activeTab === 'statusDist') {
      const rows = reports.statusDistReport;
      chartTitle.textContent = 'نمودار توزیع وضعیت مطالعه به تفکیک دسته‌بندی';
      chartSubtitle.textContent = 'محاسبه‌شده بر اساس رکوردهای UserPaperStatuses (نه تعداد مقالات یکتا)';
      tableTitle.textContent = '۴. گزارش توزیع وضعیت مطالعه';
      rowsBadge.textContent = `${rows.length} دسته‌بندی`;

      Charts.renderStackedStatusBars(chartHost, rows);

      tableHost.innerHTML = rows.length === 0
        ? '<div class="rs-empty-state text-xs">رکورد وضعیت مطالعه‌ای در این بازه یافت نشد.</div>'
        : `
        <table class="rs-table">
          <thead>
            <tr>
              <th>دسته‌بندی موضوعی</th>
              <th>کل رکوردها</th>
              <th>در صف مطالعه</th>
              <th>در حال مطالعه</th>
              <th>تکمیل‌شده</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <td class="font-bold rs-text-heading">${esc(r.CategoryName)}</td>
                <td class="tabular-nums font-bold">${r.TotalRecords}</td>
                <td class="tabular-nums">${r.ToReadCount} <span class="rs-text-muted text-xs">(${r.ToReadPct}٪)</span></td>
                <td class="tabular-nums">${r.ReadingCount} <span class="rs-text-muted text-xs">(${r.ReadingPct}٪)</span></td>
                <td class="tabular-nums font-bold" style="color:var(--rs-success-fg);">${r.CompletedCount} <span class="text-xs">(${r.CompletedPct}٪)</span></td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `;
    }
  }

  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.reportTab;
      render();
    });
  });

  document.getElementById('rep-apply-btn').addEventListener('click', render);
  catSelect.addEventListener('change', render);

  render();
})();
