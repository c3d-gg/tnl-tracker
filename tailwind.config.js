import tailwindcssAnimate from 'tailwindcss-animate'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {},
  },
  // Provides the `animate-in`, `fade-in`, and `slide-in-from-*` utilities used in App.jsx.
  plugins: [tailwindcssAnimate],
}
