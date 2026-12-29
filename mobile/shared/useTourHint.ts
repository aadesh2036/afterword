import { useCallback, useEffect, useRef, useState } from 'react';
import type { Translate } from './account';

type Screen = 'setup' | 'home' | null;
type Hint = 'welcome' | 'firstHome' | 'waiting' | 'idle' | 'done';
const idleDelay = 30_000;

// Keep the hint state across tabs. Leaving Home counts as dismissing a visible hint.
export function useTourHint(screen: Screen, t: Translate) {
  const [hint, setHint] = useState<Hint>('waiting');
  const [previous, setPrevious] = useState<Screen>(null);
  if (screen !== previous) {
    setPrevious(screen);
    if (previous === 'home' && hint !== 'waiting') setHint('done');
  }
  const [active, setActive] = useState(true);
  const lastActivity = useRef(0);
  const activity = useCallback(() => {
    lastActivity.current = Date.now();
  }, []);

  useEffect(() => {
    if (!active || screen !== 'home' || hint !== 'waiting') return;
    activity();
    let timer = setTimeout(check, idleDelay);
    function check() {
      const remaining = idleDelay - (Date.now() - lastActivity.current);
      if (remaining > 0) timer = setTimeout(check, remaining);
      else setHint('idle');
    }
    return () => clearTimeout(timer);
  }, [screen, hint, active, activity]);

  const setup = screen === 'setup';
  // Pause the timer while away, but keep an existing hint in the layout while scrolling.
  const visible = setup
    ? hint === 'welcome'
    : screen === 'home' && (hint === 'welcome' || hint === 'firstHome' || hint === 'idle');

  return {
    activity,
    setActive,
    begin: (newReader: boolean) => setHint(newReader ? 'welcome' : 'waiting'),
    dismiss: () => setHint(setup ? 'firstHome' : 'done'),
    message: !visible
      ? null
      : setup
        ? t(
            'Tap the headphones for help starting your first journal.',
            'पहली डायरी बनाने में मदद के लिए हेडफ़ोन दबाएँ।',
            'पहिली दैनंदिनी तयार करण्यासाठी हेडफोनवर टॅप करा.',
          )
        : hint === 'idle'
          ? t(
              'Need a hand? Tap the headphones for a quick tour.',
              'मदद चाहिए? गाइड सुनने के लिए हेडफ़ोन दबाएँ।',
              'मदत हवी आहे? मार्गदर्शनासाठी हेडफोनवर टॅप करा.',
            )
          : t(
              'Tap the headphones for a quick tour with Pip.',
              'पिप के साथ ऐप जानने के लिए हेडफ़ोन दबाएँ।',
              'पिपसोबत ॲप समजून घेण्यासाठी हेडफोनवर टॅप करा.',
            ),
  };
}
