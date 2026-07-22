/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: 'var(--color-bg)',
        panel: 'var(--color-panel)',
        panelSoft: 'var(--color-panel-soft)',
        input: 'var(--color-input)',
        ink: 'var(--color-ink)',
        muted: 'var(--color-muted)',
        accent: 'var(--color-accent)',
        dark: 'var(--color-dark)',
        sidebar: 'var(--color-sidebar)',
        sidebarSoft: 'var(--color-sidebar-soft)',
        link: 'var(--color-link)',
        border: 'var(--color-border)',
      },
      borderRadius: { card: '20px', field: '10px' },
    },
  },
  plugins: [],
};