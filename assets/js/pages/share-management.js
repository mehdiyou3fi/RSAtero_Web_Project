/* ==========================================================================
   Page 8 Controller: Share Management (FR-11, FR-12, BR-02, BR-05, BR-07, BR-08)
   ========================================================================== */
(async function () {
  'use strict';

  await window.RSAtero.Store.ready();
  const user = window.RSAtero.AuthService.requireRole('Researcher');
  if (!user) return;

  window.RSAtero.Layout.mount({
    activePage: 'share-management',
    pageTitle: 'مدیریت اشتراک‌های مقاله',
    breadcrumbs: [
      { label: 'داشبورد', href: 'dashboard.html' },
      { label: 'مدیریت اشتراک‌های مقاله' }
    ],
    user
  });

  const Store = window.RSAtero.Store;
  const Validators = window.RSAtero.Validators;
  const esc = Validators.escapeHtml;

  const paperSelect = document.getElementById('sm-paper-select');
  const emailInput = document.getElementById('sm-email-input');
  const addBtn = document.getElementById('sm-add-share-btn');
  const errBox = document.getElementById('sm-error');

  const urlParams = new URLSearchParams(window.location.search);
  const initialPaperId = urlParams.get('paperId') ? Number(urlParams.get('paperId')) : null;

  function loadOwnedPapers() {
    const db = Store.getDb();
    const myPapers = db.Papers.filter((p) => p.OwnerId === user.Id);
    if (myPapers.length === 0) {
      paperSelect.innerHTML = '<option value="">شما هنوز مقاله‌ای در کتابخانه ندارید</option>';
      addBtn.disabled = true;
      return;
    }
    addBtn.disabled = false;
    paperSelect.innerHTML = myPapers
      .map((p) => `<option value="${p.Id}">${esc(p.Title)} (${p.PublicationYear})</option>`)
      .join('');
    if (initialPaperId && myPapers.some((p) => p.Id === initialPaperId)) {
      paperSelect.value = String(initialPaperId);
    }
  }

  function render() {
    const db = Store.getDb();
    const paperId = Number(paperSelect.value);
    const paper = db.Papers.find((p) => p.Id === paperId && p.OwnerId === user.Id);
    const host = document.getElementById('sm-recipients-host');
    const titleEl = document.getElementById('sm-selected-paper-title');
    const countEl = document.getElementById('sm-share-count');

    if (!paper) {
      titleEl.textContent = 'مقاله‌ای انتخاب نشده است.';
      countEl.textContent = '۰ اشتراک فعال';
      host.innerHTML = `<div class="rs-empty-state text-xs">ابتدا یک مقاله در کتابخانه شخصی خود ثبت کنید.</div>`;
      return;
    }

    titleEl.textContent = paper.Title;
    const shares = db.PaperShares
      .filter((s) => s.PaperId === paper.Id)
      .sort((a, b) => new Date(b.SharedAt) - new Date(a.SharedAt));
    countEl.textContent = `${shares.length} اشتراک فعال`;

    if (shares.length === 0) {
      host.innerHTML = `
        <div class="rs-empty-state">
          <p class="text-sm font-bold text-navy-900">این مقاله هنوز با کسی به اشتراک گذاشته نشده است</p>
          <p class="text-xs text-paper-muted mt-1">این مقاله در حال حاضر کاملاً خصوصی است. با وارد کردن ایمیل پژوهشگر فعال، دسترسی فقط‌خواندنی اعطا کنید.</p>
        </div>
      `;
      return;
    }

    host.innerHTML = `
      <table class="rs-table">
        <thead>
          <tr>
            <th>نام پژوهشگر</th>
            <th>ایمیل</th>
            <th>وضعیت اشتراک</th>
            <th>تاریخ اشتراک‌گذاری</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
          ${shares
            .map((sh) => {
              const target = Store.getUserById(sh.SharedWithUserId);
              return `
              <tr>
                <td class="font-bold text-navy-900">${esc(target ? target.FullName : '—')}</td>
                <td class="ltr-block font-mono text-xs text-paper-muted">${esc(target ? target.Email : '—')}</td>
                <td>
                  <span class="rs-badge rs-badge-teal">فعال (فقط‌خواندنی + دیدگاه)</span>
                </td>
                <td class="text-xs text-paper-muted">${Validators.formatDateTime(sh.SharedAt)}</td>
                <td>
                  <button type="button" data-revoke-share="${sh.Id}" data-target-name="${esc(target ? target.FullName : '')}" class="rs-btn rs-btn-danger rs-btn-sm">
                    لغو اشتراک (Revoke)
                  </button>
                </td>
              </tr>
            `;
            })
            .join('')}
        </tbody>
      </table>
    `;

    host.querySelectorAll('[data-revoke-share]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const shareId = Number(btn.dataset.revokeShare);
        const targetName = btn.dataset.targetName;
        window.RSAtero.Modal.confirm({
          title: 'تأیید لغو اشتراک مقاله',
          message: `آیا از لغو اشتراک «${targetName}» اطمینان دارید؟ دسترسی او به مقاله، PDF، خلاصه و ثبت دیدگاه جدید بلافاصله قطع می‌شود، اما دیدگاه‌های قبلی و یادداشت‌های شخصی او محفوظ می‌مانند.`,
          confirmText: 'لغو اشتراک',
          danger: true,
          onConfirm: () => {
            try {
              Store.revokeShare(user.Id, shareId);
              window.RSAtero.Toast.success(`اشتراک «${targetName}» با موفقیت لغو شد.`);
              render();
            } catch (err) {
              window.RSAtero.Toast.error(err.message);
            }
          }
        });
      });
    });
  }

  addBtn.addEventListener('click', () => {
    errBox.classList.add('hidden');
    const paperId = Number(paperSelect.value);
    const email = emailInput.value.trim();
    if (!Validators.isValidEmail(email)) {
      const msg = 'لطفاً یک آدرس ایمیل معتبر وارد کنید.';
      errBox.textContent = msg;
      errBox.classList.remove('hidden');
      window.RSAtero.Toast.error(msg);
      return;
    }
    try {
      const { targetUser } = Store.sharePaper(user.Id, paperId, email);
      emailInput.value = '';
      window.RSAtero.Toast.success(`مقاله با دسترسی فقط‌خواندنی با «${targetUser.FullName}» به اشتراک گذاشته شد.`);
      render();
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
      window.RSAtero.Toast.error(err.message);
    }
  });

  emailInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addBtn.click();
    }
  });

  paperSelect.addEventListener('change', () => {
    errBox.classList.add('hidden');
    render();
  });

  loadOwnedPapers();
  render();
})();
