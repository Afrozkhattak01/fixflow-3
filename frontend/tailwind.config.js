/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        burgundy: '#461C2C',
        wine: '#702D43',
        rose: '#A65368',
        champagne: '#D9B99B',
        ivory: '#FAF5EF',
        ink: '#30252A',
        muted: '#82747A',
        borderWarm: '#E9DFDA',
      },
      boxShadow: {
        card: '0 1px 3px rgba(48, 37, 42, 0.06), 0 4px 12px rgba(70, 28, 44, 0.04)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
