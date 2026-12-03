/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#050B18',
        surface: '#0D1526',
        'surface-elevated': '#121D33',
        border: {
          subtle: 'rgba(255, 255, 255, 0.08)',
          strong: 'rgba(255, 255, 255, 0.14)',
        },
        accent: {
          blue: '#3B82F6',
          purple: '#8B5CF6',
          teal: '#2DD4BF',
          coral: '#E8907F',
          mint: '#6EE7B7',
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
        glow: '0 0 24px -4px rgba(59, 130, 246, 0.25)',
        card: '0 8px 32px rgba(2, 6, 23, 0.45)',
      },
    },
  },
  plugins: [],
};

