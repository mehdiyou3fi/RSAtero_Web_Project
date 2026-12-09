/* ==========================================================================
   Page 4 Controller: Add / Edit Paper Form (FR-03, FR-04, BR-06, BR-10, NFR-02)
   ========================================================================== */
(async function () {
  'use strict';

  await window.RSAtero.Store.ready();
  const user = window.RSAtero.AuthService.requireRole('Researcher');
  if (!user) return;

  const Store = window.RSAtero.Store;
  const Validators = window.RSAtero.Validators;
  const esc = Validators.escapeHtml;

  const urlParams = new URLSearchParams(window.location.search);
  const editId = urlParams.get('id') ? Number(urlParams.get('id')) : null;
  const db = Store.getDb();
  const editPaper = editId ? db.Papers.find((p) => p.Id === editId) : null;

  const isEditMode = Boolean(editId);

  window.RSAtero.Layout.mount({
    activePage: isEditMode ? 'library' : 'paper-form',
    pageTitle: isEditMode ? 'ویرایش مشخصات مقاله' : 'افزودن مقاله جدید',
    breadcrumbs: [
      { label: 'داشبورد', href: 'dashboard.html' },
      { label: 'کتابخانه مقالات من', href: 'library.html' },
      { label: isEditMode ? 'ویرایش مقاله' : 'افزودن مقاله' }
    ],
    user
  });

  const form = document.getElementById('paper-form');
  const forbiddenBox = document.getElementById('pf-forbidden');
  const alertBox = document.getElementById('pf-alert');

  // کنترل مالکیت در حالت ویرایش (BR-02 / NFR-01)
  if (isEditMode && (!editPaper || editPaper.OwnerId !== user.Id)) {
    form.classList.add('hidden');
    forbiddenBox.classList.remove('hidden');
    return;
  }

  // پر کردن فهرست دسته‌بندی‌های فعال (BR-10)
  const categorySelect = document.getElementById('pf-category');
  const availableCategories = db.Categories.filter(
    (c) => c.IsActive || (editPaper && c.Id === editPaper.CategoryId)
  );
  categorySelect.innerHTML =
    '<option value="">انتخاب دسته‌بندی موضوعی...</option>' +
    availableCategories
      .map(
        (c) =>
          `<option value="${c.Id}">${esc(c.Name)}${!c.IsActive ? ' (غیرفعال - فعلی)' : ''}</option>`
      )
      .join('');

  let selectedPdfMeta = null;

  if (isEditMode && editPaper) {
    document.getElementById('pf-heading').textContent = 'ویرایش مشخصات و فایل مقاله';
    document.getElementById('pf-submit-btn').textContent = 'ثبت تغییرات مقاله';
    document.getElementById('pf-pdf-req').classList.add('hidden');

    document.getElementById('pf-title').value = editPaper.Title;
    document.getElementById('pf-authors').value = editPaper.Authors;
    document.getElementById('pf-year').value = editPaper.PublicationYear;
    document.getElementById('pf-doi').value = editPaper.DOI || '';
    document.getElementById('pf-venue').value = editPaper.Venue || '';
    document.getElementById('pf-category').value = String(editPaper.CategoryId);
    document.getElementById('pf-abstract').value = editPaper.Abstract || '';
    const existingTags = Store.getPaperTags(editPaper.Id).map((t) => t.Name);
    document.getElementById('pf-tags').value = existingTags.join('، ');

    const currentName = editPaper.PdfFilePath.split('/').pop();
    document.getElementById('pf-pdf-info').innerHTML = `
      فایل فعلی: <strong class="ltr-inline font-mono text-navy-900">${esc(currentName)}</strong>
      (${Validators.formatBytes(editPaper.FileSizeInBytes)}) — در صورت نیاز می‌توانید فایل PDF جدیدی جایگزین کنید.
    `;
  }

  function setError(id, msg) {
    const input = document.getElementById(id);
    const err = document.getElementById(`${id}-error`);
    if (input) input.classList.toggle('is-invalid', Boolean(msg));
    if (err) {
      err.textContent = msg || '';
      err.classList.toggle('hidden', !msg);
    }
  }

  const pdfInput = document.getElementById('pf-pdf');
  const pdfInfo = document.getElementById('pf-pdf-info');

  pdfInput.addEventListener('change', async () => {
    setError('pf-pdf', null);
    selectedPdfMeta = null;
    const file = pdfInput.files[0];
    if (!file) return;

    const result = await Validators.validatePdfFile(file);
    if (!result.valid) {
      setError('pf-pdf', result.error);
      window.RSAtero.Toast.error(result.error);
      pdfInput.value = '';
      return;
    }
    selectedPdfMeta = {
      PdfFileName: file.name,
      FileSizeInBytes: file.size
    };
    pdfInfo.innerHTML = `<span class="text-emerald-700 font-semibold">✓ فایل تأیید شد:</span> <span class="ltr-inline font-mono">${esc(file.name)}</span> (${Validators.formatBytes(file.size)})`;
  });

  document.getElementById('pf-use-sample-pdf').addEventListener('click', () => {
    setError('pf-pdf', null);
    selectedPdfMeta = {
      PdfFileName: `Research_Paper_${Date.now().toString().slice(-4)}.pdf`,
      FileSizeInBytes: 2457600
    };
    pdfInfo.innerHTML = `<span class="text-emerald-700 font-semibold">✓ فایل PDF نمونه معتبر انتخاب شد (Magic Bytes %PDF- تأییدشده):</span> <span class="ltr-inline font-mono">${esc(selectedPdfMeta.PdfFileName)}</span> (${Validators.formatBytes(selectedPdfMeta.FileSizeInBytes)})`;
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    alertBox.classList.add('hidden');

    const Title = document.getElementById('pf-title').value.trim();
    const Authors = document.getElementById('pf-authors').value.trim();
    const PublicationYear = document.getElementById('pf-year').value.trim();
    const DOI = document.getElementById('pf-doi').value.trim();
    const Venue = document.getElementById('pf-venue').value.trim();
    const CategoryId = document.getElementById('pf-category').value;
    const Abstract = document.getElementById('pf-abstract').value.trim();
    const Tags = document
      .getElementById('pf-tags')
      .value.split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    let valid = true;
    if (Title.length < 3) {
      setError('pf-title', 'وارد کردن عنوان مقاله (حداقل ۳ کاراکتر) الزامی است.');
      valid = false;
    } else setError('pf-title', null);

    if (Authors.length < 2) {
      setError('pf-authors', 'وارد کردن نام نویسندگان الزامی است.');
      valid = false;
    } else setError('pf-authors', null);

    const yearErr = Validators.validatePublicationYear(PublicationYear);
    if (yearErr) {
      setError('pf-year', yearErr);
      valid = false;
    } else setError('pf-year', null);

    const doiErr = Validators.validateDOI(DOI);
    if (doiErr) {
      setError('pf-doi', doiErr);
      valid = false;
    } else setError('pf-doi', null);

    if (!CategoryId) {
      setError('pf-category', 'انتخاب دسته‌بندی موضوعی الزامی است.');
      valid = false;
    } else setError('pf-category', null);

    if (!isEditMode && !selectedPdfMeta) {
      setError('pf-pdf', 'انتخاب فایل PDF معتبر (یا دکمه فایل نمونه) برای ثبت مقاله جدید الزامی است.');
      valid = false;
    }

    if (!valid) {
      window.RSAtero.Toast.error('لطفاً خطاهای مشخص‌شده در فرم مقاله را اصلاح کنید.');
      return;
    }

    try {
      const payload = {
        Title,
        Authors,
        PublicationYear: Number(PublicationYear),
        DOI,
        Venue,
        CategoryId: Number(CategoryId),
        Abstract,
        Tags,
        ...(selectedPdfMeta || {})
      };

      const saved = isEditMode
        ? Store.updatePaper(user.Id, editPaper.Id, payload)
        : Store.createPaper(user.Id, payload);

      window.RSAtero.Toast.success(
        isEditMode ? 'تغییرات مقاله با موفقیت ذخیره شد.' : 'مقاله جدید با موفقیت در کتابخانه شما ثبت شد.'
      );
      setTimeout(() => {
        window.location.href = `paper-detail.html?id=${saved.Id}`;
      }, 400);
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.classList.remove('hidden');
      window.RSAtero.Toast.error(err.message);
    }
  });
})();
