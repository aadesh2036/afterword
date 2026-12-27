import { useEffect, useState } from 'react';
import drawing from './pip.json';

const smile = drawing
  .replace('id="pipEyes"', 'id="pipEyes" opacity="0"')
  .replace('id="pipSmile" opacity="0"', 'id="pipSmile"');

const copy = {
  en: [
    'One page counts!',
    'Another page together?',
    'Find a line you love.',
    'Five minutes to read?',
    'Read at your pace.',
  ],
  hi: [
    'एक पन्ना भी काफ़ी है!',
    'एक और पन्ना पढ़ें?',
    'कोई प्यारी सी पंक्ति ढूँढें।',
    'पाँच मिनट पढ़ें?',
    'आराम से पढ़ें।',
  ],
  mr: [
    'एक पानही पुरेसं आहे!',
    'आणखी एक पान वाचूया?',
    'आवडती ओळ शोधूया.',
    'पाच मिनिटं वाचूया?',
    'निवांत वाचा.',
  ],
};
export function usePip(locale: keyof typeof copy) {
  const [turn, setTurn] = useState(0);
  const [looking, setLooking] = useState(false);
  useEffect(() => {
    if (!looking) return;
    const reset = setTimeout(() => setLooking(false), 950);
    return () => clearTimeout(reset);
  }, [looking]);
  function greet() {
    setLooking(true);
    setTurn((i) => (i + 1) % copy[locale].length);
  }
  return { looking, svg: looking ? smile : drawing, greet, message: copy[locale][turn] };
}
export const pipLabels = {
  en: 'Another reading tip from Pip',
  hi: 'पिप से एक और सुझाव लें',
  mr: 'पिपकडून आणखी एक सूचना घ्या',
};
