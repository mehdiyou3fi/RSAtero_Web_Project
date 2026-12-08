/* ==========================================================================
   RSAtero Toast Notification Component (Light & Dark Token Native)
   ========================================================================== */
(function (global) {
  'use strict';

  const RSAtero = (global.RSAtero = global.RSAtero || {});

  function ensureContainer() {
    let el = document.getElementById('rs-toast-container');
    if (!el) {
      el = document.createElement('div');
      el.id = 'rs-toast-container';
      el.className = 'rs-toast-container';
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    return el;
  }

  const STYLES = {
    success: {
      iconBg: 'background:var(--rs-status-completed-bg); color:var(--rs-status-completed-fg);',
      border: 'border-color:var(--rs-info-border);',
      icon: 'check'
    },
    error: {
      iconBg: 'background:var(--rs-danger-bg); color:var(--rs-danger-fg);',
      border: 'border-color:var(--rs-danger-border);',
      icon: 'alert'
    },
    warning: {
      iconBg: 'background:var(--rs-warning-bg); color:var(--rs-warning-fg);',
      border: 'border-color:var(--rs-warning-border);',
      icon: 'alert'
    },
    info: {
      iconBg: 'background:var(--rs-info-bg); color:var(--rs-info-fg);',
      border: 'border-color:var(--rs-info-border);',
      icon: 'info'
    }
  };

  const Toast = {
    show(message, type = 'info', duration = 3800) {
      const container = ensureContainer();
      const style = STYLES[type] || STYLES.info;
      const toast = document.createElement('div');
      toast.className = 'rs-toast rs-toast-enter';
      toast.setAttribute('style', style.border);
      toast.innerHTML = `
        <div class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style="${style.iconBg}">
          ${RSAtero.Icons.get(style.icon, 'w-4 h-4')}
        </div>
        <div class="flex-1 rs-text-heading leading-6">${RSAtero.Validators.escapeHtml(message)}</div>
        <button type="button" class="rs-text-muted hover:opacity-80 p-0.5 rounded" aria-label="بستن اعلان">
          ${RSAtero.Icons.get('x', 'w-4 h-4')}
        </button>
      `;

      const closeBtn = toast.querySelector('button');
      const remove = () => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-10px)';
        toast.style.transition = 'opacity 150ms ease, transform 150ms ease';
        setTimeout(() => toast.remove(), 160);
      };

      closeBtn.addEventListener('click', remove);
      container.appendChild(toast);
      if (duration > 0) setTimeout(remove, duration);
    },

    success(msg) { this.show(msg, 'success'); },
    error(msg) { this.show(msg, 'error', 4800); },
    warning(msg) { this.show(msg, 'warning', 4200); },
    info(msg) { this.show(msg, 'info'); }
  };

  RSAtero.Toast = Toast;
})(window);
