/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // DE-Employmint brand red (main site primary is #FF0000).
        // 600 is a touch deeper so white text on buttons stays readable.
        brand: {
          50: '#fff1f1',
          100: '#ffdfdf',
          200: '#ffc4c4',
          300: '#ff9a9a',
          400: '#ff5c5c',
          500: '#ff0000',
          600: '#e00000',
          700: '#bb0000',
          800: '#9a0303',
          900: '#7f0909',
          950: '#460000',
        },
        // Brand secondary yellow (main site secondary is #FFCA28)
        accent: {
          100: '#fff4cf',
          400: '#ffca28',
          700: '#8a6100',
        },
      },
    },
  },
  plugins: [],
}
