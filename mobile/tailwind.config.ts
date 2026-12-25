import type { Config } from 'tailwindcss';
import { theme } from './constants/theme';

export default {
  content: ['./{app,components}/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: theme.colors,
      fontFamily: {
        heading: [theme.fonts.heading],
        body: [theme.fonts.body],
      },
    },
  },
} satisfies Config;
