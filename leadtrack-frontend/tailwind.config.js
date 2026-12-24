/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#2457A6',
          'primary-hover': '#1E4A8F',
          navy: '#17365D',
          'navy-deep': '#102744',
          soft: '#EAF1FB',
          border: '#D6E2F2',
        },
        surface: {
          bg: '#F5F7FA',
          card: '#FFFFFF',
          muted: '#F0F3F7',
        },
        ink: {
          main: '#1D2939',
          secondary: '#667085',
          muted: '#98A2B3',
        },
        status: {
          success: '#18865A',
          'success-bg': '#ECFDF3',
          warning: '#D99A32',
          'warning-bg': '#FFFAEB',
          danger: '#D34D4D',
          'danger-bg': '#FEF3F2',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 40, 0.05), 0 1px 3px rgba(16, 24, 40, 0.04)',
        elevated: '0 4px 12px rgba(16, 24, 40, 0.08)',
        modal: '0 20px 25px -5px rgba(16, 24, 40, 0.12), 0 8px 10px -6px rgba(16, 24, 40, 0.08)',
      },
    },
  },
  plugins: [],
};
