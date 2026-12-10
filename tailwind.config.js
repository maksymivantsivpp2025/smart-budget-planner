/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './*.html',
    './js/**/*.js',
  ],
  theme: {
    extend: {
      colors: {
        'brand-bg': '#f8fafc',
        'brand-surface': '#ffffff',
        'brand-dark': '#020617',
        'brand-card': '#0f172a',
        'brand-emerald': '#047857',
        'brand-mint': '#10b981',
        'brand-gold': '#d97706',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'soft-card': '0 10px 30px -12px rgba(15, 23, 42, 0.12)',
        'dark-card': '0 14px 36px -12px rgba(0, 0, 0, 0.55)',
        'emerald-glow': '0 0 24px rgba(16, 185, 129, 0.28)',
      },
    },
  },
  plugins: [],
};
