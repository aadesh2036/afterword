/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#193C2F',
        'forest-soft': '#275141',
        ink: '#132F25',
        paper: '#F1EFE6',
        ivory: '#FFFCF4',
        sage: '#B3C7A4',
        mist: '#DCE5D1',
        cream: '#EAE3D2',
        clay: '#9C4A38',
        'clay-deep': '#7E392A',
        ochre: '#C68B3C',
        slate: '#344E5C',
        plum: '#4A3142',
        muted: '#536359',
        line: '#DDDCCE',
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
