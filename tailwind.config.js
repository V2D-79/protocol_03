/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#14532d', dark: '#0e3b20', light: '#1e6b3a' },
        accent: { DEFAULT: '#b8860b', light: '#d4a52a' },
        cream: '#faf9f6',
      },
      minHeight: { tap: '48px' },
    },
  },
  plugins: [],
};
