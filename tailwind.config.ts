import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
    './lib/**/*.{js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#0057b7',
          light: '#4d8fe5',
          dark: '#003a7d'
        }
      }
    }
  },
  plugins: [require('@tailwindcss/forms')]
};

export default config;
