/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Core QSR Brand Tokens (ASIA CAFE Spec)
        brandRed: {
          DEFAULT: '#DC2626',
          hover: '#B91C1C',
          dark: '#991B1B',
          light: '#FEE2E2',
        },
        brandGold: {
          DEFAULT: '#F59E0B',
          hover: '#D97706',
          light: '#FEF3C7',
        },
        slateBrand: {
          DEFAULT: '#0F172A',
          card: '#1E293B',
          border: '#334155',
        },
        // Backward-compatible semantic tokens mapped to Brand Palette
        primary: {
          DEFAULT: '#0F172A',
          dark: '#090F1D',
          surface: '#1E293B',
          card: '#1E293B',
          border: '#334155',
          borderLight: '#475569',
        },
        cream: {
          DEFAULT: '#FFFFFF',
          soft: '#F8FAFC',
          border: '#E2E8F0',
          dark: '#E2E8F0',
          muted: '#64748B',
        },
        gold: {
          DEFAULT: '#F59E0B',
          hover: '#D97706',
          light: '#FEF3C7',
          accent: '#FBBF24',
          glow: 'rgba(245, 158, 11, 0.35)',
        },
        tomato: {
          DEFAULT: '#DC2626',
          hover: '#B91C1C',
          light: '#FEE2E2',
          accent: '#EF4444',
          glow: 'rgba(220, 38, 38, 0.35)',
        },
        dark: {
          DEFAULT: '#0F172A',
          bg: '#0F172A',
          charcoal: '#1E293B',
          card: '#1E293B',
          surface: '#1E293B',
          border: '#334155',
          muted: '#475569',
        },
        brand: {
          red: {
            DEFAULT: '#DC2626',
            hover: '#B91C1C',
            dark: '#991B1B',
            light: '#FEE2E2',
            glow: 'rgba(220, 38, 38, 0.35)',
          },
          yellow: {
            DEFAULT: '#F59E0B',
            hover: '#D97706',
            light: '#FEF3C7',
            accent: '#F59E0B',
          },
          dark: {
            DEFAULT: '#0F172A',
            surface: '#1E293B',
            border: '#334155',
            muted: '#94A3B8',
          }
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        body: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'Playfair Display', 'sans-serif'],
        heading: ['Outfit', 'Playfair Display', 'sans-serif'],
        serif: ['Playfair Display', 'Georgia', 'serif'],
      },
      boxShadow: {
        'gold-glow': '0 0 25px rgba(245, 158, 11, 0.35)',
        'gold-glow-lg': '0 0 40px rgba(245, 158, 11, 0.45)',
        'tomato-glow': '0 0 25px rgba(220, 38, 38, 0.35)',
        'card-premium': '0 12px 32px -12px rgba(15, 23, 42, 0.25)',
      }
    },
  },
  plugins: [],
};
