/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: '#081425',
        surface: {
          DEFAULT: '#081425',
          dim: '#081425',
          bright: '#2f3a4c',
          container: {
            DEFAULT: '#152031',
            low: '#111c2d',
            lowest: '#040e1f',
            high: '#1f2a3c',
            highest: '#2a3548',
          },
          variant: '#2a3548',
        },
        'on-surface': '#d8e3fb',
        'on-surface-variant': '#c3c6d7',
        outline: {
          DEFAULT: '#8d90a0',
          variant: '#434655',
        },
        primary: {
          DEFAULT: '#b4c5ff',
          container: '#2563eb',
          fixed: '#dbe1ff',
          'fixed-dim': '#b4c5ff',
        },
        'on-primary': '#002a78',
        'on-primary-container': '#eeefff',
        secondary: {
          DEFAULT: '#ffb3ad',
          container: '#a40217',
        },
        tertiary: {
          DEFAULT: '#ffb95f',
          container: '#996100',
        },
        error: {
          DEFAULT: '#ffb4ab',
          container: '#93000a',
        },
        success: {
          DEFAULT: '#22c55e',
          glow: '#4ade80',
        },
        danger: {
          DEFAULT: '#ffb4ab',
          container: '#93000a',
        },
        warning: {
          DEFAULT: '#ffb95f',
          container: '#996100',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      fontSize: {
        'label-caps': ['12px', { lineHeight: '16px', letterSpacing: '0.1em', fontWeight: '700' }],
        'data-mono': ['14px', { lineHeight: '20px', letterSpacing: '0.02em', fontWeight: '500' }],
        'headline-md': ['24px', { lineHeight: '32px', fontWeight: '600' }],
        'headline-lg-mobile': ['28px', { lineHeight: '36px', fontWeight: '600' }],
      },
      borderRadius: {
        tactical: '4px',
        panel: '8px',
      },
      spacing: {
        gutter: '20px',
        'margin-mobile': '16px',
        'margin-desktop': '32px',
      },
      minHeight: {
        touch: '52px',
      },
      minWidth: {
        touch: '52px',
      },
      boxShadow: {
        glow: '0 0 12px rgba(180, 197, 255, 0.35)',
        'glow-error': '0 0 15px rgba(255, 180, 171, 0.5)',
        'glow-tertiary': '0 0 8px rgba(255, 185, 95, 0.5)',
      },
    },
  },
  plugins: [],
}
