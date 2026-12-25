/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // OMR answer sheet: rose printing ink on white, answers filled in black pen
      colors: {
        pen: '#1B1D28', muted: '#555868', line: '#DDDDE4', desk: '#F3F3F6',
        omr: { DEFAULT: '#B8174F', dark: '#950F3E', line: '#E6A9BF', tint: '#FCF0F4' },
        // landing page
        ink: '#0B1220', faint: '#64748B',
        brand: { DEFAULT: '#0E7490', tint: '#ECFEFF', edge: '#A5F3FC' },
        alert: { DEFAULT: '#DC2626', tint: '#FEF2F2' },
        ver: { B: '#7C3AED' },
        ok: { DEFAULT: '#1B6E48', tint: '#EAF5EF' },
        warn: { DEFAULT: '#8A4B08', tint: '#FDF4E3' },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
}
