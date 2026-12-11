/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--bg)',
        surface: 'var(--surface)',
        'surface-elevated': 'var(--surface-2)',
        ink: 'var(--text)',
        'ink-muted': 'var(--text-muted)',
        hovertint: 'var(--hover-tint)',
        today: {
          bg: 'var(--today-bg)',
          row: 'var(--today-row)',
          text: 'var(--today-text)',
        },
        border: {
          subtle: 'var(--border)',
          strong: 'var(--border-strong)',
        },
        accent: {
          blue: 'var(--accent-blue)',
          purple: 'var(--accent-purple)',
          teal: 'var(--accent-teal)',
          coral: 'var(--accent-coral)',
          mint: 'var(--accent-mint)',
        },
        status: {
          success: 'var(--success)',
          warning: 'var(--warning)',
          danger: 'var(--danger)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1rem',
      },
      boxShadow: {
        glow: 'var(--glow)',
        card: 'var(--card-shadow)',
      },
    },
  },
  plugins: [],
};
