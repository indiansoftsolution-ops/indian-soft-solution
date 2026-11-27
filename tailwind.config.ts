import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}', // Yeh saare folders (including (site) aur (admin)) ko cover karega
  ],
  theme: {
    extend: {
      colors: {
        maroon: {
          DEFAULT: '#5A1827',
          dark: '#3D0F19',
        },
        gold: {
          DEFAULT: '#EBA834',
        },
      },
    },
  },
  plugins: [],
}
export default config