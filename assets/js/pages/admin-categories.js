/* ==========================================================================
   Page 10 Controller: Admin Categories Management (FR-18, BR-10, UC-10)
   Allowed operations strictly per FR-18: Create, View, Edit, Activate/Deactivate
   ========================================================================== */
(async function () {
  'use strict';

  await window.RSAtero.Store.ready();
  const admin = window.RSAtero.AuthService.requireRole('Admin');
  if (!admin) return;

  window.RSAtero.Layout.mount({
    activePage: 'admin-categories',
    pageTitle: 'مدیریت دسته‌بندی‌ها',
    breadcrumbs: [
      { label: 'پنل مدیریت', href: 'admin-users.html' },
      { label: 'مدیریت دسته‌بندی‌ها' }
    ],
    user: admin
  });

  const Store = window.RSAtero.Store;
  const esc = window.RSAtero.Validators.escapeHtml;

  const createForm = document.getElementById('ac-create-form');
  const errBox = document.getElementById('ac-error');

  function render() {
    const db = Store.getDb();
    document.getElementById('ac-count-badge').textContent = `${db.Categories.length} دسته‌بندی`;
    const host = document.getElementById('ac-table-host');

    if (db.Categories.length === 0) {
      host.innerHTML = `<div class="rs-empty-state text-sm">هیچ دسته‌بندی ثبت نشده است.</div>`;
      return;
    }

    host.innerHTML = `
      <table class="rs-table">
        <thead>
          <tr>
            <th>عنوان و توضیحات</th>
            <th>تعداد مقالات</th>
            <th>وضعیت</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
          ${db.Categories.map((cat) => {
            const paperCount = db.Papers.filter((p) => p.CategoryId === cat.Id).length;
            return `
            <tr>
              <td class="min-w-[220px]">
                <div class="font-bold text-navy-900">${esc(cat.Name)}</div>
                <div class="text-xs text-paper-muted mt-0.5 leading-5">${esc(cat.Description || 'بدون توضیحات')}</div>
              </td>
              <td class="tabular-nums font-bold text-navy-900">${paperCount} مقاله</td>
              <td>
                <span class="rs-badge ${cat.IsActive ? 'rs-badge-completed' : 'rs-badge-danger'}">
                  ${cat.IsActive ? 'فعال' : 'غیرفعال'}
                </span>
              </td>
              <td>
                <div class="flex flex-wrap items-center gap-1.5">
                  <button type="button" data-edit-cat="${cat.Id}" class="rs-btn rs-btn-secondary rs-btn-sm">ویرایش</button>
                  <button type="button" data-toggle-cat="${cat.Id}" class="rs-btn ${cat.IsActive ? 'rs-btn-danger' : 'rs-btn-primary'} rs-btn-sm">
                    ${cat.IsActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                  </button>
                </div>
              </td>
            </tr>
          `;
          }).join('')}
        </tbody>
      </table>
    `;

    host.querySelectorAll('[data-edit-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = db.Categories.find((c) => c.Id === Number(btn.dataset.editCat));
        if (!cat) return;
        window.RSAtero.Modal.open({
          title: 'ویرایش دسته‌بندی موضوعی',
          bodyHtml: `
            <form id="ac-edit-modal-form" class="space-y-4">
              <div>
                <label class="rs-label">عنوان دسته‌بندی</label>
                <input id="ac-edit-name" type="text" class="rs-input" value="${esc(cat.Name)}" required />
              </div>
              <div>
                <label class="rs-label">توضیحات</label>
                <textarea id="ac-edit-desc" rows="3" class="rs-textarea leading-6">${esc(cat.Description || '')}</textarea>
              </div>
              <div class="flex justify-end gap-2">
                <button type="button" data-modal-close class="rs-btn rs-btn-secondary">انصراف</button>
                <button type="submit" class="rs-btn rs-btn-primary">ذخیره تغییرات</button>
              </div>
            </form>
          `,
          onMount: (root) => {
            root.querySelector('#ac-edit-modal-form').addEventListener('submit', (e) => {
              e.preventDefault();
              try {
                Store.updateCategory(admin.Id, cat.Id, {
                  Name: root.querySelector('#ac-edit-name').value,
                  Description: root.querySelector('#ac-edit-desc').value
                });
                window.RSAtero.Modal.close();
                window.RSAtero.Toast.success('دسته‌بندی با موفقیت ویرایش شد.');
                render();
              } catch (err) {
                window.RSAtero.Toast.error(err.message);
              }
            });
          }
        });
      });
    });

    host.querySelectorAll('[data-toggle-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        try {
          const updated = Store.toggleCategoryActive(admin.Id, Number(btn.dataset.toggleCat));
          window.RSAtero.Toast.success(
            `دسته‌بندی «${updated.Name}» ${updated.IsActive ? 'فعال' : 'غیرفعال'} شد.`
          );
          render();
        } catch (err) {
          window.RSAtero.Toast.error(err.message);
        }
      });
    });
  }

  createForm.addEventListener('submit', (e) => {
    e.preventDefault();
    errBox.classList.add('hidden');
    const nameEl = document.getElementById('ac-name');
    const descEl = document.getElementById('ac-desc');
    try {
      Store.createCategory(admin.Id, { Name: nameEl.value, Description: descEl.value });
      nameEl.value = '';
      descEl.value = '';
      window.RSAtero.Toast.success('دسته‌بندی موضوعی جدید با موفقیت ایجاد شد.');
      render();
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
      window.RSAtero.Toast.error(err.message);
    }
  });

  render();
})();
