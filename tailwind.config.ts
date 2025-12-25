import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          50: '#fdfcfa',
          100: '#f9f6f1',
          200: '#f2ebe0',
          300: '#e8dcc9',
          400: '#d4c4a8',
          500: '#b9a077',
          600: '#9a7d54',
          700: '#7a6043',
          800: '#5c4a38',
          900: '#3d3126',
        },
        ink: {
          50: '#f7f7f6',
          100: '#e3e3e1',
          200: '#c7c7c3',
          300: '#a4a49e',
          400: '#81817a',
          500: '#666660',
          600: '#51514c',
          700: '#42423e',
          800: '#363633',
          900: '#1f1f1d',
          950: '#121211',
        },
        accent: {
          DEFAULT: '#c45d3a',
          light: '#e8956f',
          dark: '#8b3f25',
        }
      },
      fontFamily: {
        serif: ['Merriweather', 'Georgia', 'Cambria', 'serif'],
        sans: ['Source Sans 3', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out forwards',
        'slide-up': 'slideUp 0.4s ease-out forwards',
        'scale-in': 'scaleIn 0.3s ease-out forwards',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
}
export default config
