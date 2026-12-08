/* ==========================================================================
   Page 2 Controller: Researcher Dashboard (FR-06, FR-08)
   Bento Grid + Animated SVG Donut Progress + Activity Timeline
   ========================================================================== */
(async function () {
  'use strict';

  await window.RSAtero.Store.ready();
  const user = window.RSAtero.AuthService.requireRole('Researcher');
  if (!user) return;

  window.RSAtero.Layout.mount({
    activePage: 'dashboard',
    pageTitle: 'داشبورد پژوهشگر',
    breadcrumbs: [{ label: 'RSAtero' }, { label: 'داشبورد پژوهشگر' }],
    user
  });

  const esc = window.RSAtero.Validators.escapeHtml;
  const Store = window.RSAtero.Store;

  document.getElementById('dash-greeting').textContent = `سلام ${user.FullName}، فضای کاری پژوهشی شما آماده است`;
  document.getElementById('dash-add-icon').innerHTML = window.RSAtero.Icons.get('plusCircle', 'w-4 h-4');

  function render() {
    const db = Store.getDb();
    const myPapers = db.Papers.filter((p) => p.OwnerId === user.Id);
    const sharedIds = db.PaperShares.filter((s) => s.SharedWithUserId === user.Id).map((s) => s.PaperId);
    const sharedPapers = db.Papers.filter((p) => sharedIds.includes(p.Id));
    const accessiblePapers = [...myPapers, ...sharedPapers];

    let toReadCount = 0;
    let readingCount = 0;
    let completedCount = 0;

    accessiblePapers.forEach((p) => {
      const st = Store.getUserPaperStatus(user.Id, p.Id);
      if (st === 1) toReadCount++;
      else if (st === 2) readingCount++;
      else if (st === 3) completedCount++;
    });

    // کارت‌های KPI
    const kpis = [
      { label: 'کل مقالات شخصی', value: myPapers.length, sub: 'در کتابخانه شما', accent: 'rs-kpi-accent-navy', href: 'library.html' },
      { label: 'در صف مطالعه', value: toReadCount, sub: 'در انتظار مطالعه', accent: 'rs-kpi-accent-slate', href: 'library.html?status=1' },
      { label: 'در حال مطالعه', value: readingCount, sub: 'در حال بررسی', accent: 'rs-kpi-accent-amber', href: 'library.html?status=2' },
      { label: 'تکمیل‌شده', value: completedCount, sub: 'مطالعه تکمیل شده', accent: 'rs-kpi-accent-teal', href: 'library.html?status=3' },
      { label: 'مقالات اشتراکی با من', value: sharedPapers.length, sub: 'دسترسی فقط‌خواندنی', accent: 'rs-kpi-accent-navy', href: 'shared-with-me.html' }
    ];

    document.getElementById('dash-kpis').innerHTML = kpis
      .map(
        (k) => `
      <a href="${k.href}" class="rs-kpi-card ${k.accent}">
        <div class="rs-kpi-label">${esc(k.label)}</div>
        <div class="rs-kpi-value">${k.value}</div>
        <div class="rs-kpi-sub">${esc(k.sub)}</div>
      </a>
    `
      )
      .join('');

    // نمودار پیشرفت مطالعه (متحرک SVG)
    const completionPct = accessiblePapers.length
      ? Math.round((completedCount / accessiblePapers.length) * 100)
      : 0;
    window.RSAtero.Charts.renderDonut(
      document.getElementById('dash-progress-chart'),
      [
        { label: 'تکمیل‌شده', value: completedCount, color: 'var(--rs-chart-completed)' },
        { label: 'در حال مطالعه', value: readingCount, color: 'var(--rs-chart-reading)' },
        { label: 'در صف مطالعه', value: toReadCount, color: 'var(--rs-chart-toread)' }
      ],
      'نرخ تکمیل',
      `${completionPct}٪`
    );

    // تایم‌لاین فعالیت‌های اخیر
    const activities = [];
    myPapers.forEach((p) => {
      activities.push({
        type: 'مقاله جدید',
        badge: 'rs-badge-brand',
        dotColor: 'var(--rs-primary)',
        text: `ثبت مقاله «${p.Title}» در کتابخانه شخصی`,
        date: p.CreatedAt,
        href: `paper-detail.html?id=${p.Id}`
      });
    });
    Store.getMyPersonalNotes(user.Id).forEach((n) => {
      const paper = db.Papers.find((p) => p.Id === n.PaperId);
      activities.push({
        type: 'یادداشت خصوصی',
        badge: 'rs-badge-amber',
        dotColor: 'var(--rs-amber-500)',
        text: `ثبت یادداشت شخصی روی «${paper ? paper.Title : 'مقاله'}»`,
        date: n.UpdatedAt,
        href: 'notes.html'
      });
    });
    db.PaperComments.filter((c) => c.UserId === user.Id).forEach((c) => {
      const paper = db.Papers.find((p) => p.Id === c.PaperId);
      const canOpen = paper && Store.getPaperAccess(paper.Id, user.Id).allowed;
      activities.push({
        type: 'دیدگاه علمی',
        badge: 'rs-badge-completed',
        dotColor: 'var(--rs-chart-completed)',
        text: `ثبت دیدگاه علمی در مقاله «${paper ? paper.Title : 'مقاله'}»`,
        date: c.CreatedAt,
        href: canOpen ? `paper-detail.html?id=${paper.Id}` : null
      });
    });

    activities.sort((a, b) => new Date(b.date) - new Date(a.date));
    const actEl = document.getElementById('dash-activities');
    if (activities.length === 0) {
      actEl.innerHTML = `<div class="rs-empty-state py-8 text-xs">هنوز فعالیتی ثبت نشده است. با افزودن اولین مقاله شروع کنید.</div>`;
    } else {
      actEl.innerHTML = `
        <div class="rs-timeline">
          ${activities
            .slice(0, 6)
            .map(
              (a) => `
            <div class="rs-timeline-item">
              <span class="rs-timeline-dot" style="background:${a.dotColor}"></span>
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 space-y-1">
                  <span class="rs-badge ${a.badge} text-[11px]">${esc(a.type)}</span>
                  <div class="text-xs sm:text-[13.5px] rs-text-heading font-medium leading-6">
                    ${a.href ? `<a href="${a.href}" class="hover:text-brand-600 transition">${esc(a.text)}</a>` : esc(a.text)}
                  </div>
                </div>
                <span class="text-[11px] rs-text-muted shrink-0 tabular-nums mt-1">${window.RSAtero.Validators.formatDate(a.date)}</span>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    }

    // آخرین مقالات اضافه‌شده
    const recentPapers = [...myPapers].sort((a, b) => new Date(b.CreatedAt) - new Date(a.CreatedAt)).slice(0, 5);
    const tableHost = document.getElementById('dash-recent-papers');
    if (recentPapers.length === 0) {
      tableHost.innerHTML = `
        <div class="rs-empty-state">
          <p class="text-sm font-semibold rs-text-heading">کتابخانه شخصی شما هنوز خالی است</p>
          <p class="text-xs rs-text-muted mt-1">اولین مقاله علمی خود را همراه با فایل PDF و متادیتا ثبت کنید.</p>
          <a href="paper-form.html" class="rs-btn rs-btn-primary rs-btn-sm mt-4">افزودن مقاله جدید</a>
        </div>
      `;
    } else {
      tableHost.innerHTML = `
        <table class="rs-table">
          <thead>
            <tr>
              <th>عنوان مقاله</th>
              <th>دسته‌بندی</th>
              <th>سال</th>
              <th>وضعیت مطالعه من</th>
              <th>عملیات</th>
            </tr>
          </thead>
          <tbody>
            ${recentPapers
              .map((p) => {
                const cat = Store.getCategoryById(p.CategoryId);
                const status = Store.getUserPaperStatus(user.Id, p.Id);
                return `
                <tr>
                  <td class="max-w-md">
                    <a href="paper-detail.html?id=${p.Id}" class="font-bold rs-text-heading hover:text-brand-600 transition block truncate">${esc(p.Title)}</a>
                    <div class="text-xs rs-text-muted truncate mt-0.5">${esc(p.Authors)}</div>
                  </td>
                  <td><span class="rs-badge rs-badge-neutral">${esc(cat ? cat.Name : '—')}</span></td>
                  <td class="tabular-nums font-medium">${p.PublicationYear}</td>
                  <td>
                    <select data-dash-status="${p.Id}" class="rs-select py-1 text-xs w-36" aria-label="تغییر وضعیت مطالعه">
                      <option value="1" ${status === 1 ? 'selected' : ''}>در صف مطالعه</option>
                      <option value="2" ${status === 2 ? 'selected' : ''}>در حال مطالعه</option>
                      <option value="3" ${status === 3 ? 'selected' : ''}>تکمیل‌شده</option>
                    </select>
                  </td>
                  <td>
                    <a href="paper-detail.html?id=${p.Id}" class="rs-btn rs-btn-secondary rs-btn-sm">جزئیات و خلاصه</a>
                  </td>
                </tr>
              `;
              })
              .join('')}
          </tbody>
        </table>
      `;

      tableHost.querySelectorAll('[data-dash-status]').forEach((sel) => {
        sel.addEventListener('change', () => {
          try {
            Store.updateReadingStatus(user.Id, Number(sel.dataset.dashStatus), Number(sel.value));
            window.RSAtero.Toast.success('وضعیت مطالعه شما با موفقیت به‌روزرسانی شد.');
            render();
          } catch (err) {
            window.RSAtero.Toast.error(err.message);
          }
        });
      });
    }
  }

  render();
})();
