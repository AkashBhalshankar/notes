import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { display: ['"Source Serif 4"', 'Georgia', 'serif'] },
      colors: {
        bg: 'var(--bg)',
        card: 'var(--card)',
        paper: 'var(--paper)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        accent: 'var(--accent)',
        onaccent: 'var(--on-accent)',
        line: 'var(--line)',
      },
    },
  },
} satisfies Config;
