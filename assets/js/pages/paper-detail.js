/* ==========================================================================
   Page 5 Controller: Paper Detail, Summary, Private Notes & Comments
   Enforces FR-05, FR-08, FR-09, FR-10, FR-13, FR-14, FR-15 & BR-01..04, BR-07, BR-09
   Upgraded with Zen Mode toggle, Sticky Warm Personal Notebook & Copy DOI
   ========================================================================== */
(async function () {
  'use strict';

  await window.RSAtero.Store.ready();
  const user = window.RSAtero.AuthService.requireRole('Researcher');
  if (!user) return;

  const Store = window.RSAtero.Store;
  const Validators = window.RSAtero.Validators;
  const Icons = window.RSAtero.Icons;
  const esc = Validators.escapeHtml;

  const urlParams = new URLSearchParams(window.location.search);
  const paperId = Number(urlParams.get('id'));

  const initialAccess = Store.getPaperAccess(paperId, user.Id);

  window.RSAtero.Layout.mount({
    activePage: initialAccess.role === 'Recipient' ? 'shared-with-me' : 'library',
    pageTitle: 'جزئیات مقاله و خلاصه',
    breadcrumbs: [
      { label: 'داشبورد', href: 'dashboard.html' },
      {
        label: initialAccess.role === 'Recipient' ? 'مقالات اشتراکی با من' : 'کتابخانه مقالات من',
        href: initialAccess.role === 'Recipient' ? 'shared-with-me.html' : 'library.html'
      },
      { label: 'جزئیات مقاله' }
    ],
    user
  });

  if (!initialAccess.allowed || !initialAccess.paper) {
    document.getElementById('pd-forbidden').classList.remove('hidden');
    return;
  }

  document.getElementById('pd-content').classList.remove('hidden');
  document.getElementById('pd-pdf-icon').innerHTML = Icons.get('filePdf', 'w-4 h-4');
  const lockIconEl = document.getElementById('pd-notebook-lock-icon');
  if (lockIconEl) lockIconEl.innerHTML = Icons.get('lock', 'w-4 h-4');

  // حالت تمرکز (Zen Mode)
  const zenBtn = document.getElementById('pd-zen-toggle-btn');
  const zenIcon = document.getElementById('pd-zen-icon');
  const zenLabel = document.getElementById('pd-zen-label');
  function syncZenUI() {
    const active = document.body.classList.contains('rs-zen-mode');
    if (zenBtn) {
      zenBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
      zenBtn.classList.toggle('rs-btn-primary', active);
      zenBtn.classList.toggle('rs-btn-secondary', !active);
    }
    if (zenIcon) zenIcon.innerHTML = Icons.get(active ? 'minimize' : 'maximize', 'w-3.5 h-3.5');
    if (zenLabel) zenLabel.textContent = active ? 'خروج از حالت تمرکز' : 'حالت تمرکز (Zen Mode)';
  }
  syncZenUI();
  zenBtn?.addEventListener('click', () => {
    document.body.classList.toggle('rs-zen-mode');
    syncZenUI();
  });
  document.addEventListener('keydown', (e) => {
    if (
      e.key === 'Escape' &&
      document.body.classList.contains('rs-zen-mode') &&
      !document.getElementById('rs-cmd-overlay') &&
      !document.querySelector('.rs-modal-overlay')
    ) {
      document.body.classList.remove('rs-zen-mode');
      syncZenUI();
    }
  });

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

  let editingSummary = false;

  function render() {
    const db = Store.getDb();
    const access = Store.getPaperAccess(paperId, user.Id);
    if (!access.allowed || !access.paper) {
      document.getElementById('pd-content').classList.add('hidden');
      document.getElementById('pd-forbidden').classList.remove('hidden');
      return;
    }

    const paper = access.paper;
    const isOwner = access.role === 'Owner';
    const ownerUser = Store.getUserById(paper.OwnerId);
    const category = Store.getCategoryById(paper.CategoryId);
    const tags = Store.getPaperTags(paper.Id);
    const myStatus = Store.getUserPaperStatus(user.Id, paper.Id);
    const summary = db.PaperSummaries.find((s) => s.PaperId === paper.Id) || null;
    const attachments = summary
      ? db.SummaryAttachments.filter((a) => a.SummaryId === summary.Id)
      : [];

    document.getElementById('pd-readonly-banner').classList.toggle('hidden', isOwner);

    // برچسب‌ها و نشان‌ها
    document.getElementById('pd-badges').innerHTML = `
      <span class="rs-badge ${isOwner ? 'rs-badge-teal' : 'rs-badge-amber'}">${isOwner ? 'مالک مقاله' : 'اشتراک‌گذاری‌شده با من (فقط‌خواندنی)'}</span>
      <span class="rs-badge rs-badge-neutral">${esc(category ? category.Name : '—')}</span>
      ${tags.map((t) => `<span class="text-[11px] px-2 py-0.5 rounded-full font-medium" style="background:var(--rs-primary-soft); color:var(--rs-primary);">#${esc(t.Name)}</span>`).join('')}
    `;

    document.getElementById('pd-title').textContent = paper.Title;
    document.getElementById('pd-authors').textContent = `نویسندگان: ${paper.Authors}`;

    // عملیات مالک (فقط در حالت مالک فعال)
    const ownerActions = document.getElementById('pd-owner-actions');
    if (isOwner) {
      ownerActions.innerHTML = `
        <a href="paper-form.html?id=${paper.Id}" class="rs-btn rs-btn-secondary rs-btn-sm">
          ${Icons.get('edit', 'w-3.5 h-3.5')}
          <span>ویرایش</span>
        </a>
        <a href="share-management.html?paperId=${paper.Id}" class="rs-btn rs-btn-secondary rs-btn-sm">
          ${Icons.get('shareNodes', 'w-3.5 h-3.5')}
          <span>اشتراک‌گذاری</span>
        </a>
        <button type="button" id="pd-delete-paper-btn" class="rs-btn rs-btn-danger rs-btn-sm">
          ${Icons.get('trash', 'w-3.5 h-3.5')}
          <span>حذف مقاله</span>
        </button>
      `;
      document.getElementById('pd-delete-paper-btn').addEventListener('click', () => {
        window.RSAtero.Modal.confirm({
          title: 'تأیید حذف مقاله',
          message: `آیا از حذف مقاله «${paper.Title}» اطمینان دارید؟ تمام خلاصه‌ها، ضمیمه‌ها، اشتراک‌ها و دیدگاه‌های مرتبط نیز حذف می‌شوند.`,
          confirmText: 'حذف دائمی',
          danger: true,
          onConfirm: () => {
            try {
              Store.deletePaper(user.Id, paper.Id);
              window.RSAtero.Toast.success('مقاله با موفقیت حذف شد.');
              setTimeout(() => { window.location.href = 'library.html'; }, 350);
            } catch (err) {
              window.RSAtero.Toast.error(err.message);
            }
          }
        });
      });
    } else {
      ownerActions.innerHTML = '';
    }

    // متادیتای کتابشناختی
    const metaGrid = document.getElementById('pd-meta-grid');
    metaGrid.innerHTML = `
      <div class="rs-meta-tile">
        <div class="rs-text-muted">سال انتشار</div>
        <div class="font-bold rs-text-heading mt-0.5 tabular-nums">${paper.PublicationYear}</div>
      </div>
      <div class="rs-meta-tile">
        <div class="rs-text-muted">ژورنال / کنفرانس</div>
        <div class="font-bold rs-text-heading mt-0.5">${esc(paper.Venue || '—')}</div>
      </div>
      <div class="rs-meta-tile">
        <div class="rs-text-muted flex items-center justify-between gap-1">
          <span>شناسه DOI</span>
          ${paper.DOI ? `<button type="button" id="pd-copy-doi-btn" class="rs-doi-copy-btn" title="کپی DOI" aria-label="کپی DOI">${Icons.get('copy', 'w-3.5 h-3.5')}</button>` : ''}
        </div>
        <div class="font-bold rs-text-heading mt-0.5 ltr-block font-mono text-[11px] break-all">${esc(paper.DOI || 'ثبت نشده')}</div>
      </div>
      <div class="rs-meta-tile">
        <div class="rs-text-muted">مالک و تاریخ ثبت</div>
        <div class="font-bold rs-text-heading mt-0.5">${esc(ownerUser ? ownerUser.FullName : '—')} · ${Validators.formatDate(paper.CreatedAt)}</div>
      </div>
    `;
    document.getElementById('pd-copy-doi-btn')?.addEventListener('click', () => {
      copyToClipboard(paper.DOI).then(() => {
        window.RSAtero.Toast.success(`شناسه DOI کپی شد: ${paper.DOI}`);
      });
    });

    document.getElementById('pd-abstract').textContent = paper.Abstract || 'چکیده‌ای برای این مقاله ثبت نشده است.';

    const pdfName = paper.PdfFilePath.split('/').pop();
    document.getElementById('pd-pdf-meta').textContent = `${pdfName} (${Validators.formatBytes(paper.FileSizeInBytes)})`;
    document.getElementById('pd-view-pdf-btn').onclick = () => {
      window.RSAtero.Modal.openFilePreview({
        fileName: pdfName,
        sizeBytes: paper.FileSizeInBytes,
        contentType: 'application/pdf',
        accessLabel: isOwner ? 'مالک مقاله' : 'دریافت‌کننده اشتراک فعال (فقط‌خواندنی)',
        title: 'مشاهده و دانلود فایل PDF مقاله'
      });
    };

    const statusSelect = document.getElementById('pd-status-select');
    statusSelect.value = String(myStatus);
    statusSelect.onchange = () => {
      try {
        Store.updateReadingStatus(user.Id, paper.Id, Number(statusSelect.value));
        window.RSAtero.Toast.success('وضعیت مطالعه شما به‌روزرسانی شد.');
      } catch (err) {
        window.RSAtero.Toast.error(err.message);
      }
    };

    // رندر بخش خلاصه مقاله (FR-09 / FR-13)
    const sumActions = document.getElementById('pd-summary-actions');
    const sumBody = document.getElementById('pd-summary-body');

    if (isOwner && editingSummary) {
      sumActions.innerHTML = '';
      sumBody.innerHTML = `
        <form id="pd-summary-form" class="space-y-3">
          <textarea id="pd-summary-textarea" rows="7" class="rs-textarea text-sm leading-7" placeholder="خلاصه علمی مقاله را بنویسید...">${esc(summary ? summary.Content : '')}</textarea>
          <div class="flex items-center justify-end gap-2">
            <button type="button" id="pd-summary-cancel" class="rs-btn rs-btn-secondary rs-btn-sm">انصراف</button>
            <button type="submit" class="rs-btn rs-btn-primary rs-btn-sm">ذخیره خلاصه</button>
          </div>
        </form>
      `;
      document.getElementById('pd-summary-cancel').onclick = () => { editingSummary = false; render(); };
      document.getElementById('pd-summary-form').onsubmit = (e) => {
        e.preventDefault();
        try {
          Store.saveSummary(user.Id, paper.Id, document.getElementById('pd-summary-textarea').value);
          editingSummary = false;
          window.RSAtero.Toast.success('خلاصه مقاله با موفقیت ذخیره شد.');
          render();
        } catch (err) {
          window.RSAtero.Toast.error(err.message);
        }
      };
    } else if (summary) {
      sumActions.innerHTML = isOwner
        ? `
          <button type="button" id="pd-edit-summary-btn" class="rs-btn rs-btn-secondary rs-btn-sm">ویرایش خلاصه</button>
          <button type="button" id="pd-del-summary-btn" class="rs-btn rs-btn-danger rs-btn-sm">حذف</button>
        `
        : `<span class="rs-badge rs-badge-neutral text-[10px]">فقط‌خواندنی</span>`;

      sumBody.innerHTML = `
        <div class="text-sm rs-text-body leading-8 whitespace-pre-line rs-surface-nested rounded-xl p-4">${esc(summary.Content)}</div>
        <div class="text-[11px] rs-text-muted mt-2">آخرین به‌روزرسانی خلاصه: ${Validators.formatDateTime(summary.UpdatedAt)}</div>
      `;

      if (isOwner) {
        document.getElementById('pd-edit-summary-btn').onclick = () => { editingSummary = true; render(); };
        document.getElementById('pd-del-summary-btn').onclick = () => {
          window.RSAtero.Modal.confirm({
            title: 'حذف خلاصه مقاله',
            message: 'با حذف خلاصه، فایل‌های ضمیمه آن نیز حذف می‌شوند. ادامه می‌دهید؟',
            confirmText: 'حذف خلاصه',
            danger: true,
            onConfirm: () => {
              Store.deleteSummary(user.Id, paper.Id);
              window.RSAtero.Toast.success('خلاصه مقاله حذف شد.');
              render();
            }
          });
        };
      }
    } else {
      sumActions.innerHTML = isOwner
        ? `<button type="button" id="pd-create-summary-btn" class="rs-btn rs-btn-primary rs-btn-sm">نگارش خلاصه</button>`
        : '';
      sumBody.innerHTML = `<div class="rs-empty-state py-6 text-xs">هنوز خلاصه‌ای توسط مالک برای این مقاله ثبت نشده است.</div>`;
      if (isOwner) {
        document.getElementById('pd-create-summary-btn').onclick = () => { editingSummary = true; render(); };
      }
    }

    // ضمیمه‌های خلاصه (FR-09 / NFR-02)
    const attList = document.getElementById('pd-attachments-list');
    const attUploadWrap = document.getElementById('pd-attachment-upload-wrap');
    attUploadWrap.classList.toggle('hidden', !(isOwner && summary));

    if (attachments.length === 0) {
      attList.innerHTML = `<div class="text-xs rs-text-muted">فایل ضمیمه‌ای پیوست نشده است.</div>`;
    } else {
      attList.innerHTML = attachments
        .map(
          (a) => `
        <div class="flex items-center justify-between gap-3 p-2.5 rounded-xl rs-surface text-xs">
          <div class="flex items-center gap-2 min-w-0">
            <span class="rs-text-accent">${Icons.get('paperclip', 'w-4 h-4')}</span>
            <span class="ltr-inline font-mono truncate font-medium rs-text-heading">${esc(a.OriginalFileName)}</span>
            <span class="rs-text-muted shrink-0">(${Validators.formatBytes(a.FileSizeInBytes)})</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" data-dl-att="${a.Id}" class="rs-btn rs-btn-secondary rs-btn-sm text-[11px]">دانلود</button>
            ${isOwner ? `<button type="button" data-del-att="${a.Id}" class="rs-btn rs-btn-ghost rs-btn-sm rs-text-danger rs-danger-hover" title="حذف ضمیمه">${Icons.get('trash', 'w-3.5 h-3.5')}</button>` : ''}
          </div>
        </div>
      `
        )
        .join('');

      attList.querySelectorAll('[data-dl-att]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const att = attachments.find((x) => x.Id === Number(btn.dataset.dlAtt));
          if (!att) return;
          window.RSAtero.Modal.openFilePreview({
            fileName: att.OriginalFileName,
            sizeBytes: att.FileSizeInBytes,
            contentType: att.ContentType,
            accessLabel: isOwner ? 'مالک مقاله' : 'دریافت‌کننده اشتراک فعال (فقط‌خواندنی)',
            title: 'دانلود فایل ضمیمه خلاصه'
          });
        });
      });

      attList.querySelectorAll('[data-del-att]').forEach((btn) => {
        btn.addEventListener('click', () => {
          try {
            Store.deleteSummaryAttachment(user.Id, Number(btn.dataset.delAtt));
            window.RSAtero.Toast.success('فایل ضمیمه حذف شد.');
            render();
          } catch (err) {
            window.RSAtero.Toast.error(err.message);
          }
        });
      });
    }

    // یادداشت‌های شخصی کاربر روی همین مقاله (دفترچه گرم و خصوصی)
    const myNotes = Store.getMyPersonalNotes(user.Id, paper.Id);
    const notesList = document.getElementById('pd-notes-list');
    if (myNotes.length === 0) {
      notesList.innerHTML = `<div class="text-xs rs-text-muted text-center py-5">یادداشت خصوصی روی این مقاله ثبت نکرده‌اید.</div>`;
    } else {
      notesList.innerHTML = myNotes
        .map(
          (n) => `
        <div class="rs-notes-notebook-item space-y-2">
          <p class="text-xs rs-text-heading leading-6 whitespace-pre-line">${esc(n.Content)}</p>
          <div class="flex items-center justify-between text-[11px] rs-text-muted">
            <span>${Validators.formatDateTime(n.UpdatedAt)}</span>
            <button type="button" data-del-note="${n.Id}" class="rs-text-danger hover:underline font-medium">حذف</button>
          </div>
        </div>
      `
        )
        .join('');
      notesList.querySelectorAll('[data-del-note]').forEach((btn) => {
        btn.addEventListener('click', () => {
          Store.deletePersonalNote(user.Id, Number(btn.dataset.delNote));
          window.RSAtero.Toast.success('یادداشت خصوصی حذف شد.');
          render();
        });
      });
    }

    // دیدگاه‌ها (FR-14, FR-15)
    const comments = db.PaperComments
      .filter((c) => c.PaperId === paper.Id)
      .sort((a, b) => new Date(b.CreatedAt) - new Date(a.CreatedAt));
    document.getElementById('pd-comments-count').textContent = `${comments.length} دیدگاه`;
    const commentsList = document.getElementById('pd-comments-list');

    if (comments.length === 0) {
      commentsList.innerHTML = `<div class="rs-empty-state py-6 text-xs">هنوز دیدگاهی ثبت نشده است. اولین دیدگاه علمی را بنویسید.</div>`;
    } else {
      commentsList.innerHTML = comments
        .map((c) => {
          const author = Store.getUserById(c.UserId);
          const isPaperOwnerAuthor = c.UserId === paper.OwnerId;
          const canDelete = isOwner || c.UserId === user.Id;
          return `
          <div class="py-4 flex items-start justify-between gap-3">
            <div class="space-y-1.5 min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <strong class="rs-text-heading">${esc(author ? author.FullName : 'کاربر')}</strong>
                ${isPaperOwnerAuthor ? '<span class="rs-badge rs-badge-teal text-[10px]">مالک مقاله</span>' : '<span class="rs-badge rs-badge-neutral text-[10px]">پژوهشگر</span>'}
                <span class="rs-text-muted">${Validators.formatDateTime(c.CreatedAt)}</span>
              </div>
              <p class="text-sm rs-text-body leading-7 whitespace-pre-line">${esc(c.Content)}</p>
            </div>
            ${canDelete ? `<button type="button" data-del-comment="${c.Id}" class="rs-btn rs-btn-ghost rs-btn-sm rs-text-danger rs-danger-hover shrink-0" title="حذف دیدگاه">${Icons.get('trash', 'w-4 h-4')}</button>` : ''}
          </div>
        `;
        })
        .join('');

      commentsList.querySelectorAll('[data-del-comment]').forEach((btn) => {
        btn.addEventListener('click', () => {
          try {
            Store.deleteComment(user.Id, Number(btn.dataset.delComment));
            window.RSAtero.Toast.success('دیدگاه با موفقیت حذف شد.');
            render();
          } catch (err) {
            window.RSAtero.Toast.error(err.message);
          }
        });
      });
    }
  }

  // آپلود فایل ضمیمه (با بررسی NFR-02)
  document.getElementById('pd-att-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const check = await Validators.validateAttachmentFile(file);
    if (!check.valid) {
      window.RSAtero.Toast.error(check.error);
      e.target.value = '';
      return;
    }
    try {
      Store.addSummaryAttachment(user.Id, paperId, {
        OriginalFileName: file.name,
        ContentType: file.type,
        FileSizeInBytes: file.size
      });
      e.target.value = '';
      window.RSAtero.Toast.success('فایل ضمیمه با موفقیت به خلاصه پیوست شد.');
      render();
    } catch (err) {
      window.RSAtero.Toast.error(err.message);
    }
  });

  document.getElementById('pd-att-sample-btn').addEventListener('click', () => {
    try {
      Store.addSummaryAttachment(user.Id, paperId, {
        OriginalFileName: `Summary_Diagram_${Date.now().toString().slice(-3)}.png`,
        ContentType: 'image/png',
        FileSizeInBytes: 512400
      });
      window.RSAtero.Toast.success('فایل ضمیمه نمونه با موفقیت پیوست شد.');
      render();
    } catch (err) {
      window.RSAtero.Toast.error(err.message);
    }
  });

  // ثبت یادداشت خصوصی
  document.getElementById('pd-note-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('pd-note-input');
    try {
      Store.createPersonalNote(user.Id, paperId, input.value);
      input.value = '';
      window.RSAtero.Toast.success('یادداشت خصوصی شما ذخیره شد.');
      render();
    } catch (err) {
      window.RSAtero.Toast.error(err.message);
    }
  });

  // ثبت دیدگاه
  document.getElementById('pd-comment-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('pd-comment-input');
    try {
      Store.addComment(user.Id, paperId, input.value);
      input.value = '';
      window.RSAtero.Toast.success('دیدگاه شما با موفقیت ثبت شد.');
      render();
    } catch (err) {
      window.RSAtero.Toast.error(err.message);
    }
  });

  render();
})();
