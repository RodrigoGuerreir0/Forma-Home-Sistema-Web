/** @type {import('tailwindcss').Config} */
module.exports = {
    // `overline` is a Tailwind utility; without this an app's own eyebrow-label class draws a line above the text.
    blocklist: ["overline"],
    darkMode: ["class"],
    content: [
    "./src/**/*.{js,jsx,ts,tsx}"
  ],
  theme: {
    extend: {
      borderRadius: {
        xl: 'calc(var(--radius) + 4px)',
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)'
      },
      colors: {
        // Paleta Forma Home: cobalto + grafite (tokens semânticos em globals.css)
        brand: { 50: '#EEF1FC', 100: '#E0E6FA', 200: '#C3CEF4', 300: '#9AACEB', 400: '#6D85DE', 500: '#4462D4', 600: '#2B4ACB', 700: '#233DAE', 800: '#1D338C', 900: '#1A2C6E', 950: '#111C45' },
        neutro: { 50: '#F7F6F3', 100: '#EDEBE5', 200: '#E2DFD7', 300: '#CBC7BE', 400: '#94979F', 500: '#5F6470', 600: '#4A4F5A', 700: '#353A44', 800: '#23272F', 900: '#16181D', 950: '#0E1015' },
        argila: { 50: '#FBEEE7', 100: '#F6DCCD', 200: '#EDB99C', 300: '#E3966B', 400: '#D67B4F', 500: '#C8693F', 600: '#A9532F', 700: '#8A4226', 800: '#6B331E', 900: '#4E2516' },
        lateral: { DEFAULT: '#121826', ativo: '#1F2840', texto: '#9AA3B5', borda: '#232C40' },
        green: { 50: '#E5F3EC', 100: '#CDE8DA', 200: '#A9D6BF', 300: '#7CBF9E', 400: '#4FA67D', 500: '#2D9467', 600: '#1F8A5B', 700: '#1F7A52', 800: '#186142', 900: '#134D35', 950: '#0B2F20' },
        red: { 50: '#FCE8EA', 100: '#F9D3D7', 200: '#F2AEB5', 300: '#E7808B', 400: '#D9566A', 500: '#C93A4C', 600: '#C42B3A', 700: '#B42233', 800: '#8F1B29', 900: '#6E1620', 950: '#420C13' },
        amber: { 50: '#FBF1DD', 100: '#F7E3BC', 200: '#EFCF8E', 300: '#E3B45C', 400: '#D69A35', 500: '#C1821F', 600: '#A86E14', 700: '#8A5A10', 800: '#6E470E', 900: '#553710', 950: '#33200A' },
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))'
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))'
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))'
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))'
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))'
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))'
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))'
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        chart: {
          '1': 'hsl(var(--chart-1))',
          '2': 'hsl(var(--chart-2))',
          '3': 'hsl(var(--chart-3))',
          '4': 'hsl(var(--chart-4))',
          '5': 'hsl(var(--chart-5))'
        }
      },
      keyframes: {
        'accordion-down': {
          from: {
            height: '0'
          },
          to: {
            height: 'var(--radix-accordion-content-height)'
          }
        },
        'accordion-up': {
          from: {
            height: 'var(--radix-accordion-content-height)'
          },
          to: {
            height: '0'
          }
        }
     ,
        brilho: { '100%': { transform: 'translateX(100%)' } },
        imprimir: { '0%': { transform: 'scaleY(1)' }, '60%, 100%': { transform: 'scaleY(0)' } },
        tremer: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-6px)' },
          '40%, 80%': { transform: 'translateX(6px)' }
        }
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        tremer: 'tremer 0.4s ease-in-out',
        brilho: 'brilho 1.6s ease-in-out infinite'
      }
    }
  },
  plugins: [require("tailwindcss-animate")],
};