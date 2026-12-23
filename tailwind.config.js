/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Phone-readable type, matching the design scale: body (text-sm) is 16px,
      // small (text-xs) is 14px; the few 12px caps labels are the floor.
      fontSize: {
        xs: ['0.875rem', { lineHeight: '1.25rem' }],
        sm: ['1rem', { lineHeight: '1.5rem' }],
      },
    },
  },
  plugins: [],
};
