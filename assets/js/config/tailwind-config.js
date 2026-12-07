/* پیکربندی اختصاصی Tailwind CSS برای سامانه پژوهشی RSAtero */
window.tailwind = window.tailwind || {};
window.tailwind.config = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['Vazirmatn', 'Tahoma', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
      },
      colors: {
        brand: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          300: '#A5B4FC',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
          900: '#312E81'
        },
        navy: {
          50: '#F8FAFC',
          100: '#F1F5F9',
          200: '#E2E8F0',
          300: '#CBD5E1',
          400: '#94A3B8',
          500: '#64748B',
          600: '#475569',
          700: '#334155',
          800: '#1E293B',
          900: '#0F172A',
          950: '#0B1120'
        },
        tealbrand: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          300: '#A5B4FC',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
          900: '#312E81'
        },
        amberaccent: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          200: '#FDE68A',
          300: '#FCD34D',
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309'
        },
        paper: {
          bg: 'var(--rs-bg)',
          card: 'var(--rs-surface)',
          subtle: 'var(--rs-surface-subtle)',
          border: 'var(--rs-border)',
          ink: 'var(--rs-ink-body)',
          muted: 'var(--rs-ink-muted)'
        }
      },
      boxShadow: {
        'editorial-xs': 'var(--rs-shadow-xs)',
        'editorial-sm': 'var(--rs-shadow-sm)',
        'editorial-md': 'var(--rs-shadow-md)',
        'editorial-lg': 'var(--rs-shadow-lg)'
      },
      borderRadius: {
        card: '14px',
        control: '10px'
      }
    }
  }
};
