/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#172B4D',
          light: '#243B63',
        },
        qblue: {
          DEFAULT: '#3978C6',
          hover: '#2E66AC',
          soft: '#EEF4FC',
        },
        qteal: {
          DEFAULT: '#35B8A5',
          soft: '#EBF8F6',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          secondary: '#F5F7FA',
          sidebar: '#F8FAFC',
        },
        borderc: '#E2E8F0',
        ink: {
          DEFAULT: '#1E293B',
          muted: '#64748B',
        },
        status: {
          success: '#16A34A',
          warning: '#D97706',
          error: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
}
