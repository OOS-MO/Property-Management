/** OOS Rental — Light ERP tokens (Hallmark floor: every colour through the token block below) */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        surface2: 'var(--surface2)',
        surface3: 'var(--surface3)',
        line: 'var(--border)',
        line2: 'var(--border2)',
        ink: 'var(--text)',
        ink2: 'var(--text2)',
        ink3: 'var(--text3)',
        accent: {
          DEFAULT: 'var(--accent)',
          deep: 'var(--accent2)',
          fade: 'var(--accentfade)',
        },
        green: 'var(--green)',
        red: 'var(--red)',
        blue: 'var(--blue)',
        orange: 'var(--orange)',
        purple: 'var(--purple)',
        teal: 'var(--teal)',
        amber: 'var(--amber)',
        cyan: 'var(--cyan)',
      },
      fontFamily: {
        sans: ['IBM Plex Sans', 'Cairo', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '10px',
        lg: '16px',
        xl: '16px',
      },
      boxShadow: {
        card: 'var(--shadow)',
        pop: 'var(--shadow-lg)',
        ring: 'var(--shadow-glow)',
      },
    },
  },
  plugins: [],
};
