/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './js/**/*.js'
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          500: '#4f46e5',
          600: '#4338ca'
        }
      }
    },
  },
  plugins: [],
};
