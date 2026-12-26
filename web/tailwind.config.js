/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#214C3B',
        'forest-soft': '#275141',
        ink: '#1D392E',
        paper: '#FAF8F0',
        ivory: '#FFFEFA',
        sage: '#B3C7A4',
        mist: '#E4ECDB',
        cream: '#F1E8D7',
        clay: '#9C4A38',
        'clay-deep': '#7E392A',
        ochre: '#C68B3C',
        slate: '#344E5C',
        plum: '#4A3142',
        muted: '#526358',
        line: '#E1DFD2',
      },
      fontFamily: {
        sans: ['Nunito', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '22px',
      },
    },
  },
  plugins: [],
};
