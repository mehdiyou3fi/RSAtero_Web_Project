/* ==========================================================================
   Page 6 Controller: My Personal Notes (FR-10, BR-01, BR-07)
   ========================================================================== */
(async function () {
  'use strict';

  await window.RSAtero.Store.ready();
  const user = window.RSAtero.AuthService.requireRole('Researcher');
  if (!user) return;

  window.RSAtero.Layout.mount({
    activePage: 'notes',
    pageTitle: 'یادداشت‌های شخصی من',
    breadcrumbs: [
      { label: 'داشبورد', href: 'dashboard.html' },
      { label: 'یادداشت‌های شخصی من' }
    ],
    user
  });

  const Store = window.RSAtero.Store;
  const Validators = window.RSAtero.Validators;
  const esc = Validators.escapeHtml;

  document.getElementById('notes-lock-icon').innerHTML = window.RSAtero.Icons.get('lock', 'w-5 h-5');

  const paperSelect = document.getElementById('notes-paper-select');
  const searchInput = document.getElementById('notes-search');
  const sortSelect = document.getElementById('notes-sort');

  function populateAccessiblePapers() {
    const db = Store.getDb();
    const myPapers = db.Papers.filter((p) => p.OwnerId === user.Id);
    const sharedIds = db.PaperShares.filter((s) => s.SharedWithUserId === user.Id).map((s) => s.PaperId);
    const sharedPapers = db.Papers.filter((p) => sharedIds.includes(p.Id));
    const all = [
      ...myPapers.map((p) => ({ ...p, group: 'مقالات شخصی من' })),
      ...sharedPapers.map((p) => ({ ...p, group: 'مقالات اشتراکی با من' }))
    ];

    if (all.length === 0) {
      paperSelect.innerHTML = '<option value="">مقاله‌ای در دسترس نیست</option>';
      return;
    }
    paperSelect.innerHTML = all
      .map((p) => `<option value="${p.Id}">[${esc(p.group)}] ${esc(p.Title)}</option>`)
      .join('');
  }

  function render() {
    const db = Store.getDb();
    let notes = Store.getMyPersonalNotes(user.Id);
    const q = searchInput.value.trim().toLowerCase();

    if (q) {
      notes = notes.filter((n) => {
        const paper = db.Papers.find((p) => p.Id === n.PaperId);
        return (
          n.Content.toLowerCase().includes(q) ||
          (paper && paper.Title.toLowerCase().includes(q))
        );
      });
    }

    if (sortSelect.value === 'oldest') {
      notes.sort((a, b) => new Date(a.UpdatedAt) - new Date(b.UpdatedAt));
    } else {
      notes.sort((a, b) => new Date(b.UpdatedAt) - new Date(a.UpdatedAt));
    }

    const host = document.getElementById('notes-list');
    if (notes.length === 0) {
      host.innerHTML = `
        <div class="rs-card rs-empty-state">
          <p class="text-sm font-bold text-navy-900">یادداشت شخصی یافت نشد</p>
          <p class="text-xs text-paper-muted mt-1">از فرم کناری اولین یادداشت خصوصی خود را ثبت کنید.</p>
        </div>
      `;
      return;
    }

    host.innerHTML = notes
      .map((n) => {
        const paper = db.Papers.find((p) => p.Id === n.PaperId);
        const access = paper ? Store.getPaperAccess(paper.Id, user.Id) : { allowed: false };
        // BR-07: اگر اشتراک لغو شده باشد، فقط عنوان مقاله و متن یادداشت نمایش داده می‌شود (بدون لینک به مقاله/PDF/خلاصه)
        const titleHtml = access.allowed
          ? `<a href="paper-detail.html?id=${paper.Id}" class="font-bold text-navy-900 hover:text-tealbrand-700 transition text-sm">${esc(paper.Title)}</a>`
          : `<span class="font-bold text-navy-900 text-sm">${esc(paper ? paper.Title : 'مقاله')}</span>`;

        const accessBadge = access.allowed
          ? `<span class="rs-badge ${access.role === 'Owner' ? 'rs-badge-teal' : 'rs-badge-neutral'} text-[10px]">${access.role === 'Owner' ? 'مقاله شخصی من' : 'اشتراک فعال'}</span>`
          : `<span class="rs-badge rs-badge-danger text-[10px]">اشتراک لغو شده — یادداشت شما محفوظ است</span>`;

        return `
        <article class="rs-card p-5 space-y-3">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="space-y-1">
              ${titleHtml}
              <div class="flex flex-wrap items-center gap-2">${accessBadge}</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" data-edit-note="${n.Id}" class="rs-btn rs-btn-secondary rs-btn-sm">ویرایش</button>
              <button type="button" data-del-note="${n.Id}" class="rs-btn rs-btn-danger rs-btn-sm">حذف</button>
            </div>
          </div>
          <p class="text-sm text-paper-ink leading-7 whitespace-pre-line rs-surface-nested rounded-lg p-3.5">${esc(n.Content)}</p>
          <div class="text-[11px] text-paper-muted">آخرین ویرایش: ${Validators.formatDateTime(n.UpdatedAt)}</div>
        </article>
      `;
      })
      .join('');

    host.querySelectorAll('[data-edit-note]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const note = notes.find((x) => x.Id === Number(btn.dataset.editNote));
        if (!note) return;
        window.RSAtero.Modal.open({
          title: 'ویرایش یادداشت شخصی',
          bodyHtml: `
            <form id="edit-note-modal-form" class="space-y-4">
              <textarea id="edit-note-textarea" rows="5" class="rs-textarea leading-7" required>${esc(note.Content)}</textarea>
              <div class="flex justify-end gap-2">
                <button type="button" data-modal-close class="rs-btn rs-btn-secondary">انصراف</button>
                <button type="submit" class="rs-btn rs-btn-primary">ذخیره تغییرات</button>
              </div>
            </form>
          `,
          onMount: (root) => {
            root.querySelector('#edit-note-modal-form').addEventListener('submit', (e) => {
              e.preventDefault();
              try {
                Store.updatePersonalNote(user.Id, note.Id, root.querySelector('#edit-note-textarea').value);
                window.RSAtero.Modal.close();
                window.RSAtero.Toast.success('یادداشت شخصی به‌روزرسانی شد.');
                render();
              } catch (err) {
                window.RSAtero.Toast.error(err.message);
              }
            });
          }
        });
      });
    });

    host.querySelectorAll('[data-del-note]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.delNote);
        window.RSAtero.Modal.confirm({
          title: 'حذف یادداشت شخصی',
          message: 'آیا از حذف این یادداشت خصوصی اطمینان دارید؟',
          confirmText: 'حذف یادداشت',
          danger: true,
          onConfirm: () => {
            Store.deletePersonalNote(user.Id, id);
            window.RSAtero.Toast.success('یادداشت خصوصی حذف شد.');
            render();
          }
        });
      });
    });
  }

  document.getElementById('notes-create-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const paperId = Number(paperSelect.value);
    const contentEl = document.getElementById('notes-content-input');
    try {
      Store.createPersonalNote(user.Id, paperId, contentEl.value);
      contentEl.value = '';
      window.RSAtero.Toast.success('یادداشت شخصی جدید ثبت شد.');
      render();
    } catch (err) {
      window.RSAtero.Toast.error(err.message);
    }
  });

  searchInput.addEventListener('input', render);
  sortSelect.addEventListener('change', render);

  populateAccessiblePapers();
  render();
})();
