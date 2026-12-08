/* ==========================================================================
   RSAtero Input & File Validators (NFR-02, BR-06, FR-01..FR-18)
   ========================================================================== */
(function (global) {
  'use strict';

  const RSAtero = (global.RSAtero = global.RSAtero || {});

  const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB (NFR-02)
  const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB (FR-09 / NFR-02)
  const ALLOWED_ATTACHMENT_EXTS = ['pdf', 'docx', 'png', 'jpg', 'jpeg'];
  const ALLOWED_ATTACHMENT_MIMES = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/png',
    'image/jpeg'
  ];

  const Validators = {
    MAX_PDF_BYTES,
    MAX_ATTACHMENT_BYTES,

    normalizeText(value) {
      return String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
    },

    normalizeDOI(doi) {
      const cleaned = String(doi || '')
        .trim()
        .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
        .trim()
        .toLowerCase();
      return cleaned === '' ? null : cleaned;
    },

    isValidEmail(email) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
    },

    validatePassword(password) {
      const val = String(password || '');
      if (val.length < 8) {
        return 'رمز عبور باید حداقل ۸ کاراکتر باشد.';
      }
      if (!/[A-Za-z]/.test(val) || !/\d/.test(val)) {
        return 'رمز عبور باید ترکیبی از حروف انگلیسی و عدد باشد.';
      }
      return null;
    },

    validateDOI(doi) {
      if (!doi || !String(doi).trim()) return null; // DOI اختیاری است (UC-02)
      const normalized = this.normalizeDOI(doi);
      if (!/^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/i.test(normalized)) {
        return 'فرمت شناسه DOI معتبر نیست (مثال: 10.1109/CSICC.2024.104512).';
      }
      return null;
    },

    validatePublicationYear(year) {
      const num = Number(year);
      const currentYear = new Date().getFullYear() + 1;
      if (!Number.isInteger(num) || num < 1900 || num > currentYear) {
        return `سال انتشار باید عددی بین ۱۹۰۰ تا ${currentYear} باشد.`;
      }
      return null;
    },

    /**
     * بررسی سه‌لایه فایل PDF مقاله (پسوند، MIME Type، حجم حداکثر ۲۰MB و امضای بایتی %PDF-)
     */
    async validatePdfFile(file) {
      if (!file) return { valid: false, error: 'لطفاً فایل PDF مقاله را انتخاب کنید.' };
      const ext = file.name.split('.').pop().toLowerCase();
      if (ext !== 'pdf') {
        return { valid: false, error: 'تنها فایل‌هایی با پسوند .pdf مجاز هستند.' };
      }
      if (file.type && file.type !== 'application/pdf') {
        return { valid: false, error: 'نوع محتوای فایل (MIME Type) باید application/pdf باشد.' };
      }
      if (file.size > MAX_PDF_BYTES) {
        return { valid: false, error: 'حجم فایل PDF نباید بیشتر از ۲۰ مگابایت باشد.' };
      }
      // بررسی امضای بایتی (Magic Bytes: 25 50 44 46 2D -> %PDF-)
      try {
        const buffer = await file.slice(0, 5).arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const isPdfMagic =
          bytes.length >= 5 &&
          bytes[0] === 0x25 &&
          bytes[1] === 0x50 &&
          bytes[2] === 0x44 &&
          bytes[3] === 0x46 &&
          bytes[4] === 0x2d;
        if (!isPdfMagic) {
          return {
            valid: false,
            error: 'ساختار فایل انتخاب‌شده با قالب معتبر PDF مطابقت ندارد.'
          };
        }
      } catch (_) {
        // در صورت عدم پشتیبانی مرورگر، فقط پسوند و حجم بررسی می‌شود
      }
      return { valid: true, error: null };
    },

    /**
     * بررسی فایل ضمیمه خلاصه (.pdf, .docx, .png, .jpg تا سقف ۵ مگابایت) - FR-09 / NFR-02
     */
    async validateAttachmentFile(file) {
      if (!file) return { valid: false, error: 'لطفاً یک فایل ضمیمه انتخاب کنید.' };
      const ext = file.name.split('.').pop().toLowerCase();
      if (!ALLOWED_ATTACHMENT_EXTS.includes(ext)) {
        return {
          valid: false,
          error: 'قالب‌های مجاز ضمیمه فقط pdf، docx، png و jpg هستند.'
        };
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        return {
          valid: false,
          error: 'حجم فایل ضمیمه نباید از ۵ مگابایت بیشتر باشد.'
        };
      }
      if (file.type && !ALLOWED_ATTACHMENT_MIMES.includes(file.type)) {
        return {
          valid: false,
          error: 'نوع محتوای فایل ضمیمه با فرمت‌های مجاز مطابقت ندارد.'
        };
      }
      try {
        const buffer = await file.slice(0, 8).arrayBuffer();
        const b = new Uint8Array(buffer);
        const matchPdf = b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d;
        const matchPng =
          b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
          b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a;
        const matchJpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
        const matchZip = b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;

        const ok =
          (ext === 'pdf' && matchPdf) ||
          (ext === 'png' && matchPng) ||
          ((ext === 'jpg' || ext === 'jpeg') && matchJpg) ||
          (ext === 'docx' && matchZip);

        if (!ok) {
          return {
            valid: false,
            error: 'محتوای فایل ضمیمه با پسوند آن هم‌خوانی ندارد.'
          };
        }
      } catch (_) {}
      return { valid: true, error: null };
    },

    escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    formatBytes(bytes) {
      const val = Number(bytes || 0);
      if (val < 1024) return `${val} بایت`;
      if (val < 1024 * 1024) return `${(val / 1024).toFixed(1)} کیلوبایت`;
      return `${(val / (1024 * 1024)).toFixed(2)} مگابایت`;
    },

    formatDate(isoString) {
      if (!isoString) return '—';
      try {
        const d = new Date(isoString);
        return new Intl.DateTimeFormat('fa-IR', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        }).format(d);
      } catch (_) {
        return isoString.slice(0, 10);
      }
    },

    formatDateTime(isoString) {
      if (!isoString) return '—';
      try {
        const d = new Date(isoString);
        return new Intl.DateTimeFormat('fa-IR', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }).format(d);
      } catch (_) {
        return isoString;
      }
    }
  };

  RSAtero.Validators = Validators;
})(window);
