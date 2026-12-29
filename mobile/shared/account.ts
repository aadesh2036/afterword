import { useEffect, useState } from 'react';
import { progress, type Activity } from './progress';

export type Translate = (en: string, hi: string, mr: string) => string;
export type Request = <T>(
  path: string,
  token: string,
  body?: object,
  method?: string,
  signal?: AbortSignal,
) => Promise<T>;
type Profile = { email: string; name?: string; weeklyGoal?: number };
export type AccountProps<R extends Profile> = {
  reader: R;
  token: string;
  update: (reader: R) => void;
  exit: (revoked: boolean) => Promise<void>;
  back: () => void;
};

export function useAccount<R extends Profile>(
  { reader, token, update, exit }: AccountProps<R>,
  request: Request,
  t: Translate,
) {
  const [activity, setActivity] = useState<Activity>();
  const [failed, setFailed] = useState(false);
  const [revision, refresh] = useState(0);
  const [name, setName] = useState(reader.name ?? '');
  const [goal, setGoal] = useState(reader.weeklyGoal ?? 4);
  const [action, setAction] = useState<'email' | 'password' | 'delete'>();
  const [current, setCurrent] = useState('');
  const [value, setValue] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    request<Activity>('/me/progress', token, undefined, 'GET', controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setActivity(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(() => refresh((v) => v + 1), midnight.getTime() - Date.now() + 100);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [token, revision, request]);

  const labels = {
    email: t('Change email', 'ईमेल बदलें', 'ईमेल बदला'),
    password: t('Change password', 'पासवर्ड बदलें', 'पासवर्ड बदला'),
    delete: t('Delete account', 'खाता हटाएँ', 'खाते हटवा'),
    warning: t(
      'Permanently delete your account, books, reflections, connections and words? This cannot be undone.',
      'खाता, किताबें, विचार, संबंध और शब्द हमेशा के लिए हटाएँ? इसे वापस नहीं ला सकते।',
      'खाते, पुस्तके, विचार, दुवे आणि शब्द कायमचे हटवायचे? हे पूर्ववत करता येणार नाही.',
    ),
    current: t('Current password', 'मौजूदा पासवर्ड', 'सध्याचा पासवर्ड'),
    next:
      action === 'email'
        ? t('New email', 'नया ईमेल', 'नवीन ईमेल')
        : t(
            'New password · 15+ characters',
            'नया पासवर्ड · कम से कम 15 अक्षर',
            'नवीन पासवर्ड · किमान 15 अक्षरे',
          ),
    repeat: t('Confirm password', 'पासवर्ड दोहराएँ', 'पासवर्ड पुन्हा लिहा'),
    signIn: t(
      'Sign in again after saving.',
      'बदलने के बाद फिर साइन इन करें।',
      'बदलानंतर पुन्हा लॉग इन करा.',
    ),
    name: t('Display name', 'आपका नाम', 'तुमचे नाव'),
    goal: t('Weekly goal in days', 'साप्ताहिक लक्ष्य (दिन)', 'साप्ताहिक ध्येय (दिवस)'),
    save: t('Save changes', 'बदलाव सहेजें', 'बदल जतन करा'),
    cancel: t('Cancel', 'रद्द करें', 'रद्द करा'),
    saved: t('Changes saved', 'बदलाव सहेजे गए', 'बदल जतन केले'),
    streak: t('Daily streak', 'लगातार दिन', 'सलग दिवस'),
    best: t('Best streak', 'सबसे लंबे सिलसिले के दिन', 'सर्वाधिक सलग दिवस'),
    reflections: t('Reflections', 'विचार', 'विचार'),
    words: t('Words', 'शब्द', 'शब्द'),
    week: t('Last 7 days', 'पिछले 7 दिन', 'मागील 7 दिवस'),
    retry: t('Retry progress', 'प्रगति फिर से लोड करें', 'प्रगती पुन्हा लोड करा'),
    settings: t('Account settings', 'खाता सेटिंग', 'खाते सेटिंग'),
    security: t('Sign-in & security', 'साइन इन और सुरक्षा', 'लॉग इन आणि सुरक्षा'),
  };
  function switchAction(next?: typeof action) {
    setAction(next);
    setError('');
    setSaved(false);
    setCurrent('');
    setValue('');
    setRepeat('');
  }
  const changed = name.trim() !== (reader.name ?? '') || goal !== (reader.weeklyGoal ?? 4);
  async function save() {
    if (busy) return;
    if (action === 'password' && (value.length < 15 || value !== repeat)) {
      return setError(
        t(
          'Use 15 or more characters and match both passwords.',
          'कम से कम 15 अक्षर लिखें और दोनों पासवर्ड मिलाएँ।',
          'किमान 15 अक्षरे लिहा आणि दोन्ही पासवर्ड जुळवा.',
        ),
      );
    }
    if (
      action === 'email' &&
      (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim()) ||
        value.trim().toLowerCase() === reader.email)
    ) {
      return setError(
        t('Enter a different valid email.', 'दूसरा सही ईमेल लिखें।', 'दुसरा वैध ईमेल लिहा.'),
      );
    }
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      if (!action) {
        update(await request<R>('/me', token, { name: name.trim(), weeklyGoal: goal }, 'PATCH'));
        setSaved(true);
      } else {
        const change = action === 'delete' ? { confirm: true } : { [action]: value };
        await request('/auth/account', token, { action, current, ...change });
        await exit(true);
      }
    } catch (e) {
      const status = (e as { status?: number }).status;
      setError(
        status === 403
          ? t('Incorrect current password.', 'मौजूदा पासवर्ड गलत है।', 'सध्याचा पासवर्ड चुकीचा आहे.')
          : status === 409
            ? t('This email is unavailable.', 'यह ईमेल उपलब्ध नहीं है।', 'हा ईमेल उपलब्ध नाही.')
            : e instanceof Error
              ? e.message
              : t('Please try again.', 'फिर कोशिश करें।', 'पुन्हा प्रयत्न करा.'),
      );
    } finally {
      setBusy(false);
    }
  }
  const stats = activity && progress(activity);
  const goalLabel =
    stats && stats.active >= (reader.weeklyGoal ?? 4)
      ? t('Goal met', 'लक्ष्य पूरा', 'ध्येय पूर्ण') + ' · ' + stats.active + ' ' + t('days', 'दिन', 'दिवस')
      : (stats?.active ?? 0) + ' / ' + (reader.weeklyGoal ?? 4) + ' ' + t('days', 'दिन', 'दिवस');
  const hint = stats?.today
    ? t('Your reflection for today is saved.', 'आज का विचार सहेज लिया।', 'आजचा विचार जतन केला.')
    : t(
        'Save a reflection in any book to count today.',
        'आज का दिन जोड़ने के लिए कोई विचार सहेजें।',
        'आजचा दिवस मोजण्यासाठी एखादा विचार जतन करा.',
      );
  return {
    stats,
    hint,
    goalLabel,
    failed,
    retry: () => {
      setFailed(false);
      refresh((v) => v + 1);
    },
    labels,
    name,
    setName,
    goal,
    setGoal,
    changed,
    action,
    switchAction,
    current,
    setCurrent,
    value,
    setValue,
    repeat,
    setRepeat,
    busy,
    error,
    saved,
    save,
  };
}
