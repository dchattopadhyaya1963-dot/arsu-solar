/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef7f4',
          100: '#d5ede5',
          200: '#addbcb',
          300: '#7bc3ac',
          400: '#49a589',
          500: '#27886d',
          600: '#1c6c56',
          700: '#185746',
          800: '#154639',
          900: '#123a30',
        },
        pcs: {
          50: '#f3f1fd',
          100: '#e7e2fb',
          200: '#d3cbf7',
          300: '#b3a5f0',
          500: '#6e56cf',
          600: '#5b42b8',
          700: '#4b3598',
        },
      },
    },
  },
  plugins: [],
};
