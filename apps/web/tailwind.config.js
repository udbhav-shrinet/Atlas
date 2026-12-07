/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // DEFCON ATLAS Terminal Theme
        terminal: {
          bg: '#0a0a0a',
          'bg-elevated': '#111111',
          border: '#1a1a1a',
          fg: '#e8e8e8',
          'fg-muted': '#888888',
          accent: '#ffb000',      // Amber
          'accent-dim': '#cc8800',
          secondary: '#00d4aa',   // Cyan
          'secondary-dim': '#00aa88',
          danger: '#ff3333',
          'danger-dim': '#cc2222',
          success: '#00cc66',
          warning: '#ffaa00',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'IBM Plex Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        sans: ['IBM Plex Sans', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'xs': ['0.7rem', { lineHeight: '1.4' }],
        'sm': ['0.8rem', { lineHeight: '1.5' }],
        'base': ['0.9rem', { lineHeight: '1.6' }],
        'lg': ['1rem', { lineHeight: '1.6' }],
        'xl': ['1.125rem', { lineHeight: '1.5' }],
        '2xl': ['1.25rem', { lineHeight: '1.4' }],
        '3xl': ['1.5rem', { lineHeight: '1.3' }],
        '4xl': ['2rem', { lineHeight: '1.2' }],
        '5xl': ['3rem', { lineHeight: '1.1' }],
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      borderRadius: {
        'none': '0',
        'sm': '2px',
        'DEFAULT': '4px',
        'lg': '6px',
      },
      boxShadow: {
        'terminal': '0 0 0 1px #1a1a1a, 0 4px 12px rgba(0,0,0,0.4)',
        'terminal-lg': '0 0 0 1px #1a1a1a, 0 8px 24px rgba(0,0,0,0.5)',
        'glow-amber': '0 0 12px rgba(255, 176, 0, 0.3)',
        'glow-cyan': '0 0 12px rgba(0, 212, 170, 0.3)',
      },
      animation: {
        'ticker': 'ticker 30s linear infinite',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'blink': 'blink 1s step-end infinite',
        'scanline': 'scanline 8s linear infinite',
      },
      keyframes: {
        ticker: {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(-100%)' },
        },
        blink: {
          '0%, 50%': { opacity: '1' },
          '51%, 100%': { opacity: '0' },
        },
        scanline: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100vh)' },
        },
      },
      backgroundImage: {
        'grid-pattern': 'linear-gradient(rgba(255,176,0,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,176,0,0.03) 1px, transparent 1px)',
        'scanlines': 'repeating-linear-gradient(0deg, rgba(0,0,0,0.1), rgba(0,0,0,0.1) 1px, transparent 1px, transparent 3px)',
      },
      backgroundSize: {
        'grid': '24px 24px',
      },
    },
  },
  plugins: [],
};