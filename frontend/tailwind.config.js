/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          main: '#0B0F14',
          surface: '#151B23',
          elevated: '#1D2630',
        },
        accent: {
          DEFAULT: '#B5F23D',
          hover: '#A3E02A',
          muted: 'rgba(181, 242, 61, 0.14)',
        },
        text: {
          primary: '#F8FAFC',
          secondary: '#94A3B8',
        },
        danger: '#EF4444',
        border: {
          subtle: 'rgba(148, 163, 184, 0.14)',
          strong: 'rgba(148, 163, 184, 0.28)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl: '14px',
        '2xl': '18px',
      },
    },
  },
  plugins: [],
};
