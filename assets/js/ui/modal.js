/* ==========================================================================
   RSAtero Reusable Modal Component (Confirmations, Forms & Transparent File Simulation)
   - Never generates fake text files with .pdf/.docx/.png/.jpg extensions
   - Never exposes internal storage paths to the user
   ========================================================================== */
(function (global) {
  'use strict';

  const RSAtero = (global.RSAtero = global.RSAtero || {});

  const Modal = {
    open({ title, bodyHtml, footerHtml = '', maxWidth = '540px', onMount }) {
      this.close();
      const overlay = document.createElement('div');
      overlay.id = 'rs-modal-root';
      overlay.className = 'rs-modal-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.innerHTML = `
        <div class="rs-modal-panel" style="max-width: ${maxWidth}">
          <div class="rs-modal-header">
            <h3 class="text-[15.5px] font-bold rs-text-heading">${RSAtero.Validators.escapeHtml(title)}</h3>
            <button type="button" data-modal-close class="rs-icon-btn w-8 h-8 border-0 bg-transparent" aria-label="بستن پنجره">
              ${RSAtero.Icons.get('x', 'w-4 h-4')}
            </button>
          </div>
          <div class="p-5">${bodyHtml}</div>
          ${footerHtml ? `<div class="rs-modal-footer">${footerHtml}</div>` : ''}
        </div>
      `;

      const cleanupEsc = () => document.removeEventListener('keydown', onEsc);
      const onEsc = (e) => {
        if (e.key === 'Escape') {
          this.close();
          cleanupEsc();
        }
      };

      overlay.addEventListener('click', (e) => {
        if (e.target === overlay || e.target.closest('[data-modal-close]')) {
          this.close();
          cleanupEsc();
        }
      });

      document.addEventListener('keydown', onEsc);
      document.body.appendChild(overlay);
      if (typeof onMount === 'function') onMount(overlay);
      return overlay;
    },

    close() {
      const existing = document.getElementById('rs-modal-root');
      if (existing) existing.remove();
    },

    confirm({ title, message, confirmText = 'تأیید', cancelText = 'انصراف', danger = false, onConfirm }) {
      const btnClass = danger ? 'rs-btn rs-btn-danger-solid' : 'rs-btn rs-btn-primary';
      this.open({
        title,
        maxWidth: '460px',
        bodyHtml: `<p class="text-sm rs-text-body leading-7">${RSAtero.Validators.escapeHtml(message)}</p>`,
        footerHtml: `
          <button type="button" data-modal-close class="rs-btn rs-btn-secondary">${RSAtero.Validators.escapeHtml(cancelText)}</button>
          <button type="button" id="rs-modal-confirm-btn" class="${btnClass}">${RSAtero.Validators.escapeHtml(confirmText)}</button>
        `,
        onMount: (root) => {
          root.querySelector('#rs-modal-confirm-btn').addEventListener('click', () => {
            this.close();
            if (typeof onConfirm === 'function') onConfirm();
          });
        }
      });
    },

    openFilePreview({ fileName, sizeBytes, contentType = 'application/pdf', accessLabel = 'مجاز', title = 'پیش‌نمایش و دریافت فایل' }) {
      const esc = RSAtero.Validators.escapeHtml;
      this.open({
        title,
        maxWidth: '520px',
        bodyHtml: `
          <div class="rs-surface-subtle rounded-xl p-4 space-y-4">
            <div class="flex items-start gap-3">
              <div class="w-11 h-11 rounded-lg flex items-center justify-center shrink-0" style="background:var(--rs-teal-600); color:#FFFFFF;">
                ${RSAtero.Icons.get('filePdf', 'w-5 h-5')}
              </div>
              <div class="min-w-0 flex-1">
                <div class="font-bold rs-text-heading text-sm break-all ltr-block">${esc(fileName)}</div>
                <div class="text-xs rs-text-muted mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                  <span>حجم فایل: <strong class="rs-text-heading tabular-nums">${RSAtero.Validators.formatBytes(sizeBytes)}</strong></span>
                  <span>قالب: <span class="font-mono-code">${esc(contentType)}</span></span>
                </div>
              </div>
            </div>

            <div class="rs-surface rounded-lg p-3.5 text-xs rs-text-body leading-6 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold rs-text-heading">وضعیت دسترسی</span>
                <span class="rs-badge rs-badge-completed">${esc(accessLabel)}</span>
              </div>
              <p class="rs-text-muted">
                در نسخه فعلی (رابط کاربری با داده‌های نمونه)، فایل فیزیکی روی سرور ذخیره نشده است. دریافت فایل در این مرحله به‌صورت شفاف شبیه‌سازی می‌شود و پس از اتصال به سرور، فایل اصلی با بررسی مجوز دسترسی تحویل خواهد شد.
              </p>
            </div>
          </div>
        `,
        footerHtml: `
          <button type="button" data-modal-close class="rs-btn rs-btn-secondary">بستن</button>
          <button type="button" id="rs-sim-download-btn" class="rs-btn rs-btn-accent">
            ${RSAtero.Icons.get('download', 'w-4 h-4')}
            <span>شبیه‌سازی دریافت فایل</span>
          </button>
        `,
        onMount: (root) => {
          root.querySelector('#rs-sim-download-btn').addEventListener('click', () => {
            RSAtero.Toast.info(`درخواست دریافت «${fileName}» شبیه‌سازی شد. فایل اصلی در نسخه متصل به سرور ارائه می‌شود.`);
            this.close();
          });
        }
      });
    }
  };

  RSAtero.Modal = Modal;
})(window);
