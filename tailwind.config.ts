import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        cafe: {
          bg: '#FAF7F2',
          card: '#FFFFFF',
          vanilla: '#F4E8D4',
          latte: '#B99A80',
          coffee: '#594437',
          strawberry: '#E9BCC8',
          matcha: '#B9C7A5',
          blueberry: '#D7C8E8',
          mango: '#F5D68A',
          text: '#332D29',
          muted: '#827870',
          border: '#EAE3DB',
        },
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'var(--font-noto-sc)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'var(--font-noto-sc)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        cafe: '0 4px 20px -2px rgba(89, 68, 55, 0.06), 0 2px 6px -1px rgba(89, 68, 55, 0.03)',
        'cafe-hover': '0 10px 30px -4px rgba(89, 68, 55, 0.11), 0 4px 10px -2px rgba(89, 68, 55, 0.05)',
        'cafe-modal': '0 24px 48px -12px rgba(51, 45, 41, 0.18)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
};

export default config;
