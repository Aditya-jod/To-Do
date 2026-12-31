/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/index.html',
    './src/scripts/**/*.js'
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
