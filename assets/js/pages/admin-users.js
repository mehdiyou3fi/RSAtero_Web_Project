/* ==========================================================================
   Page 9 Controller: Admin Users Management (FR-16, BR-08, BR-01)
   ========================================================================== */
(async function () {
  'use strict';

  await window.RSAtero.Store.ready();
  const admin = window.RSAtero.AuthService.requireRole('Admin');
  if (!admin) return;

  window.RSAtero.Layout.mount({
    activePage: 'admin-users',
    pageTitle: 'پنل مدیریت و کاربران',
    breadcrumbs: [{ label: 'پنل مدیریت' }, { label: 'مدیریت حساب کاربران' }],
    user: admin
  });

  const Store = window.RSAtero.Store;
  const Validators = window.RSAtero.Validators;
  const esc = Validators.escapeHtml;

  const searchInput = document.getElementById('au-search');
  const statusFilter = document.getElementById('au-status-filter');
  const roleFilter = document.getElementById('au-role-filter');

  let currentPage = 1;
  const pageSize = 10;

  function render() {
    const db = Store.getDb();
    const allUsers = db.Users.map((u) => ({
      ...u,
      Role: Store.getUserRole(u.Id),
      PapersCount: db.Papers.filter((p) => p.OwnerId === u.Id).length
    }));

    const activeCount = allUsers.filter((u) => u.IsActive).length;
    const inactiveCount = allUsers.filter((u) => !u.IsActive).length;
    const researcherCount = allUsers.filter((u) => u.Role === 'Researcher').length;

    document.getElementById('au-kpis').innerHTML = [
      { label: 'کل کاربران سامانه', value: allUsers.length, sub: 'پژوهشگر و مدیر سیستم', accent: 'rs-kpi-accent-navy' },
      { label: 'پژوهشگران ثبت‌نام‌شده', value: researcherCount, sub: 'حساب‌های پژوهشگر', accent: 'rs-kpi-accent-teal' },
      { label: 'حساب‌های فعال', value: activeCount, sub: 'مجاز به ورود و فعالیت', accent: 'rs-kpi-accent-emerald' },
      { label: 'حساب‌های غیرفعال', value: inactiveCount, sub: 'دسترسی مسدود شده', accent: 'rs-kpi-accent-danger' }
    ]
      .map(
        (k) => `
      <div class="rs-kpi-card ${k.accent}">
        <div class="rs-kpi-label">${esc(k.label)}</div>
        <div class="rs-kpi-value">${k.value}</div>
        <div class="rs-kpi-sub">${esc(k.sub)}</div>
      </div>
    `
      )
      .join('');

    let filtered = [...allUsers];
    const q = searchInput.value.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter(
        (u) => u.FullName.toLowerCase().includes(q) || u.Email.toLowerCase().includes(q)
      );
    }
    if (statusFilter.value === 'active') filtered = filtered.filter((u) => u.IsActive);
    if (statusFilter.value === 'inactive') filtered = filtered.filter((u) => !u.IsActive);
    if (roleFilter.value) filtered = filtered.filter((u) => u.Role === roleFilter.value);

    const totalItems = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;
    const pageItems = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    const tableHost = document.getElementById('au-table-host');
    if (pageItems.length === 0) {
      tableHost.innerHTML = `<div class="rs-empty-state text-sm">کاربری با فیلترهای انتخابی یافت نشد.</div>`;
    } else {
      tableHost.innerHTML = `
        <table class="rs-table">
          <thead>
            <tr>
              <th>نام و نام خانوادگی</th>
              <th>ایمیل</th>
              <th>نقش</th>
              <th>تعداد مقالات ثبت‌شده</th>
              <th>تاریخ عضویت</th>
              <th>وضعیت حساب</th>
              <th>عملیات مدیریت</th>
            </tr>
          </thead>
          <tbody>
            ${pageItems
              .map((u) => {
                const isSelf = u.Id === admin.Id;
                return `
                <tr>
                  <td class="font-bold text-navy-900">${esc(u.FullName)}</td>
                  <td class="ltr-block font-mono text-xs text-paper-muted">${esc(u.Email)}</td>
                  <td>
                    <span class="rs-badge ${u.Role === 'Admin' ? 'rs-badge-amber' : 'rs-badge-teal'}">
                      ${u.Role === 'Admin' ? 'مدیر سیستم' : 'پژوهشگر'}
                    </span>
                  </td>
                  <td class="tabular-nums font-medium">${u.PapersCount}</td>
                  <td class="text-xs text-paper-muted">${Validators.formatDate(u.CreatedAt)}</td>
                  <td>
                    <span class="rs-badge ${u.IsActive ? 'rs-badge-completed' : 'rs-badge-danger'}">
                      ${u.IsActive ? 'فعال' : 'غیرفعال'}
                    </span>
                  </td>
                  <td>
                    ${
                      isSelf
                        ? '<span class="text-xs text-paper-muted">حساب فعلی شما</span>'
                        : `<button type="button" data-toggle-user="${u.Id}" class="rs-btn ${u.IsActive ? 'rs-btn-danger' : 'rs-btn-primary'} rs-btn-sm">
                            ${u.IsActive ? 'غیرفعال‌سازی حساب' : 'فعال‌سازی حساب'}
                          </button>`
                    }
                  </td>
                </tr>
              `;
              })
              .join('')}
          </tbody>
        </table>
      `;

      tableHost.querySelectorAll('[data-toggle-user]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetId = Number(btn.dataset.toggleUser);
          const target = db.Users.find((u) => u.Id === targetId);
          if (!target) return;
          const willDeactivate = target.IsActive;
          window.RSAtero.Modal.confirm({
            title: willDeactivate ? 'غیرفعال‌سازی حساب کاربری' : 'فعال‌سازی مجدد حساب کاربری',
            message: willDeactivate
              ? `آیا از غیرفعال کردن حساب «${target.FullName}» اطمینان دارید؟ کاربر بلافاصله از ورود مجدد منع می‌شود، اما داده‌های تاریخی او (مقالات، خلاصه‌ها و دیدگاه‌ها) و اشتراک‌های فعال حفظ می‌شوند.`
              : `آیا حساب کاربری «${target.FullName}» مجدداً فعال شود؟`,
            confirmText: willDeactivate ? 'غیرفعال‌سازی' : 'فعال‌سازی',
            danger: willDeactivate,
            onConfirm: () => {
              try {
                const updated = Store.toggleUserActive(admin.Id, targetId);
                window.RSAtero.Toast.success(
                  `وضعیت حساب «${updated.FullName}» به «${updated.IsActive ? 'فعال' : 'غیرفعال'}» تغییر یافت و SecurityStamp به‌روزرسانی شد.`
                );
                render();
              } catch (err) {
                window.RSAtero.Toast.error(err.message);
              }
            }
          });
        });
      });
    }

    const pagHost = document.getElementById('au-pagination');
    pagHost.innerHTML = `
      <div class="text-paper-muted">صفحه <strong class="text-navy-900">${currentPage}</strong> از <strong class="text-navy-900">${totalPages}</strong> (مجموع ${totalItems} کاربر)</div>
      <div class="flex items-center gap-1.5">
        <button type="button" id="au-prev" class="rs-btn rs-btn-secondary rs-btn-sm" ${currentPage <= 1 ? 'disabled' : ''}>قبلی</button>
        <button type="button" id="au-next" class="rs-btn rs-btn-secondary rs-btn-sm" ${currentPage >= totalPages ? 'disabled' : ''}>بعدی</button>
      </div>
    `;
    document.getElementById('au-prev')?.addEventListener('click', () => { if (currentPage > 1) { currentPage--; render(); } });
    document.getElementById('au-next')?.addEventListener('click', () => { if (currentPage < totalPages) { currentPage++; render(); } });
  }

  [searchInput, statusFilter, roleFilter].forEach((el) => {
    el.addEventListener('input', () => { currentPage = 1; render(); });
    el.addEventListener('change', () => { currentPage = 1; render(); });
  });

  render();
})();
