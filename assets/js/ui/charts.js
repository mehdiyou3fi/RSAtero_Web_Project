/* ==========================================================================
   RSAtero Pure SVG Animated Charts (Theme-Aware via CSS Variables, RTL-native)
   ========================================================================== */
(function (global) {
  'use strict';

  const RSAtero = (global.RSAtero = global.RSAtero || {});

  const Charts = {
    renderDonut(container, segments, centerLabel, centerValue) {
      if (!container) return;
      const total = segments.reduce((sum, s) => sum + (Number(s.value) || 0), 0);
      const radius = 56;
      const circumference = 2 * Math.PI * radius;
      let offset = 0;

      const arcMeta = [];
      const circles = total === 0
        ? `<circle cx="72" cy="72" r="${radius}" fill="none" stroke="var(--rs-chart-track)" stroke-width="13" />`
        : segments
            .filter((s) => s.value > 0)
            .map((seg, idx) => {
              const frac = seg.value / total;
              const dash = frac * circumference;
              const gap = circumference - dash;
              const currentOffset = -offset;
              arcMeta.push({ idx, dash: dash.toFixed(2), gap: gap.toFixed(2), offset: currentOffset.toFixed(2) });
              offset += dash;
              return `
                <circle
                  data-donut-arc="${idx}"
                  cx="72" cy="72" r="${radius}"
                  fill="none"
                  stroke="${seg.color}"
                  stroke-width="13"
                  stroke-dasharray="0 ${circumference.toFixed(2)}"
                  stroke-dashoffset="0"
                  stroke-linecap="butt"
                  transform="rotate(-90 72 72)"
                  style="transition: stroke-dasharray 680ms cubic-bezier(0.22, 1, 0.36, 1), stroke-dashoffset 680ms cubic-bezier(0.22, 1, 0.36, 1);"
                />
              `;
            })
            .join('');

      const legendHtml = segments
        .map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return `
            <div class="flex items-center justify-between gap-3 py-2.5 border-b last:border-0" style="border-color: var(--rs-border-subtle)">
              <div class="flex items-center gap-2.5 text-xs font-medium rs-text-body">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${seg.color}"></span>
                <span>${RSAtero.Validators.escapeHtml(seg.label)}</span>
              </div>
              <div class="text-xs font-bold rs-text-heading tabular-nums">
                ${seg.value} <span class="rs-text-muted font-normal">(${pct}٪)</span>
              </div>
            </div>
          `;
        })
        .join('');

      container.innerHTML = `
        <div class="flex flex-col sm:flex-row items-center gap-6">
          <div class="relative w-40 h-40 shrink-0">
            <svg viewBox="0 0 144 144" class="w-full h-full drop-shadow-sm">
              <circle cx="72" cy="72" r="${radius}" fill="none" stroke="var(--rs-chart-track)" stroke-width="13" />
              ${circles}
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span class="text-2xl font-bold rs-text-heading tabular-nums">${centerValue}</span>
              <span class="text-[11px] rs-text-muted mt-0.5">${RSAtero.Validators.escapeHtml(centerLabel)}</span>
            </div>
          </div>
          <div class="flex-1 w-full">${legendHtml}</div>
        </div>
      `;

      // اجرای انیمیشن نرم حلقه‌ها روی فریم بعدی
      if (arcMeta.length > 0) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            arcMeta.forEach((m) => {
              const el = container.querySelector(`[data-donut-arc="${m.idx}"]`);
              if (el) {
                el.setAttribute('stroke-dasharray', `${m.dash} ${m.gap}`);
                el.setAttribute('stroke-dashoffset', m.offset);
              }
            });
          });
        });
      }
    },

    renderHorizontalBars(container, items, { valueFormatter = (v) => String(v), color = 'var(--rs-primary)', emptyText = 'داده‌ای برای نمایش در نمودار وجود ندارد.' } = {}) {
      if (!container) return;
      if (!items || items.length === 0) {
        container.innerHTML = `<div class="text-center py-8 text-xs rs-text-muted">${RSAtero.Validators.escapeHtml(emptyText)}</div>`;
        return;
      }
      const maxVal = Math.max(...items.map((i) => Number(i.value) || 0), 1);
      container.innerHTML = `
        <div class="space-y-3.5">
          ${items
            .map((item) => {
              const pct = Math.max(4, Math.round(((Number(item.value) || 0) / maxVal) * 100));
              return `
                <div>
                  <div class="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span class="font-semibold rs-text-heading truncate" title="${RSAtero.Validators.escapeHtml(item.label)}">${RSAtero.Validators.escapeHtml(item.label)}</span>
                    <span class="font-bold rs-text-body tabular-nums shrink-0">${RSAtero.Validators.escapeHtml(valueFormatter(item.value))}</span>
                  </div>
                  <div class="w-full h-2.5 rounded-full overflow-hidden" style="background:var(--rs-chart-track)">
                    <div class="h-full rounded-full transition-all duration-500 ease-out" style="width:${pct}%; background:${item.color || color}"></div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    },

    renderStackedStatusBars(container, rows) {
      if (!container) return;
      if (!rows || rows.length === 0) {
        container.innerHTML = `<div class="text-center py-8 text-xs rs-text-muted">رکوردی برای این بازه یا دسته‌بندی یافت نشد.</div>`;
        return;
      }
      container.innerHTML = `
        <div class="space-y-4">
          <div class="flex flex-wrap items-center gap-4 text-xs rs-text-muted pb-1">
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:var(--rs-chart-completed)"></span>تکمیل‌شده</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:var(--rs-chart-reading)"></span>در حال مطالعه</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style="background:var(--rs-chart-toread)"></span>در صف مطالعه</span>
          </div>
          ${rows
            .map((r) => `
              <div>
                <div class="flex items-center justify-between text-xs mb-1.5">
                  <span class="font-semibold rs-text-heading">${RSAtero.Validators.escapeHtml(r.CategoryName)}</span>
                  <span class="rs-text-muted tabular-nums">${r.TotalRecords} وضعیت (${r.CompletedPct}٪ تکمیل‌شده)</span>
                </div>
                <div class="w-full h-3 rounded-full overflow-hidden flex" style="background:var(--rs-chart-track)">
                  <div style="width:${r.CompletedPct}%; background:var(--rs-chart-completed)" class="h-full transition-all duration-500" title="تکمیل‌شده: ${r.CompletedCount} (${r.CompletedPct}٪)"></div>
                  <div style="width:${r.ReadingPct}%; background:var(--rs-chart-reading)" class="h-full transition-all duration-500" title="در حال مطالعه: ${r.ReadingCount} (${r.ReadingPct}٪)"></div>
                  <div style="width:${r.ToReadPct}%; background:var(--rs-chart-toread)" class="h-full transition-all duration-500" title="در صف مطالعه: ${r.ToReadCount} (${r.ToReadPct}٪)"></div>
                </div>
              </div>
            `)
            .join('')}
        </div>
      `;
    }
  };

  RSAtero.Charts = Charts;
})(window);
