import { useState } from 'react';
import type { Request, Translate } from './account';
import { reflectionDraft, reflectionUpdate, type Entry } from './reflections';

export type ReflectionProps = {
  entry: Entry;
  title: string;
  token: string;
  close: () => void;
  changed: (updated: Entry | null, message: string) => void;
};

export function useReflection(
  { entry, token, changed }: ReflectionProps,
  request: Request,
  t: Translate,
) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => reflectionDraft(entry));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const update = reflectionUpdate(entry, draft);
  const labels = {
    edit: t('Edit reflection', 'विचार बदलें', 'विचार बदला'),
    remove: t('Delete reflection', 'विचार हटाएँ', 'विचार हटवा'),
    warning: t(
      'Permanently delete this reflection and its recall cards and connections?',
      'यह विचार, इसके रिविज़न कार्ड और संबंध हमेशा के लिए हटाएँ?',
      'हा विचार, त्याची उजळणी कार्डे आणि दुवे कायमचे हटवायचे?',
    ),
    save: t('Save changes', 'बदलाव सहेजें', 'बदल जतन करा'),
    cancel: t('Cancel', 'रद्द करें', 'रद्द करा'),
    refresh: t(
      'Discard draft and load latest',
      'ड्राफ़्ट छोड़कर नया संस्करण खोलें',
      'मसुदा सोडून नवीन आवृत्ती उघडा',
    ),
    note: t('My reflection', 'मेरा विचार', 'माझा विचार'),
    original: t('My words', 'मेरे शब्द', 'माझे शब्द'),
    chapter: t('Chapter (optional)', 'अध्याय (वैकल्पिक)', 'प्रकरण (ऐच्छिक)'),
    passage: t('Passage', 'अंश', 'उतारा'),
    hint: t(
      'Saving rebuilds recall cards and connections for this reflection.',
      'सहेजने पर इस विचार के रिविज़न कार्ड और संबंध फिर से बनेंगे।',
      'जतन केल्यावर या विचाराची उजळणी कार्डे आणि दुवे पुन्हा तयार होतील.',
    ),
  };
  const fields = (['note', 'original', 'passage', 'chapter'] as const)
    .filter((key) => {
      if (key === 'note') return !!entry.approved?.note;
      if (key === 'passage') return !!entry.passage;
      return true;
    })
    .map((key) => ({
      key,
      label: key === 'original' && !entry.approved?.note ? labels.note : labels[key],
      value: draft[key],
      maxLength: key === 'chapter' ? 120 : key === 'passage' ? 20000 : 12000,
      change: (value: string) => setDraft((prev) => ({ ...prev, [key]: value })),
    }));
  function toggleEdit() {
    setDraft(reflectionDraft(entry));
    setEditing(!editing);
    setError('');
    setConflict(false);
  }
  async function submit(method: 'PUT' | 'DELETE' | 'GET') {
    if (busy || (method === 'PUT' && !update)) return;
    setBusy(true);
    setError('');
    try {
      const result = await request<Entry>(
        `/books/${entry.book}/items/${entry._id}`,
        token,
        method === 'PUT' ? (update ?? undefined) : undefined,
        method,
      );
      if (method === 'DELETE')
        changed(null, t('Reflection deleted', 'विचार हटा दिया', 'विचार हटवला'));
      else
        changed(
          result,
          method === 'GET'
            ? t('Latest reflection loaded', 'नया विचार लोड हुआ', 'नवीन विचार उघडला')
            : t('Reflection updated', 'विचार बदल गया', 'विचार बदलला'),
        );
    } catch (err) {
      const status = err && typeof err === 'object' && 'status' in err ? err.status : undefined;
      if (status === 409) {
        setConflict(true);
        setError(
          t(
            'This reflection changed elsewhere. Copy your edits before loading the latest version.',
            'यह विचार कहीं और बदल गया है। नया संस्करण खोलने से पहले अपने बदलाव कॉपी करें।',
            'हा विचार इतरत्र बदलला आहे. नवीन आवृत्ती उघडण्यापूर्वी तुमचे बदल कॉपी करा.',
          ),
        );
      } else if (status === 404) {
        changed(
          null,
          t(
            'This reflection no longer exists.',
            'यह विचार अब उपलब्ध नहीं है।',
            'हा विचार आता उपलब्ध नाही.',
          ),
        );
      } else
        setError(
          t(
            'Could not complete the request. Please try again.',
            'अनुरोध पूरा नहीं हुआ। फिर कोशिश करें।',
            'विनंती पूर्ण झाली नाही. पुन्हा प्रयत्न करा.',
          ),
        );
    } finally {
      setBusy(false);
    }
  }
  return {
    labels,
    fields,
    busy,
    error,
    conflict,
    editing,
    toggleEdit,
    submit,
    canSave: !!update && !busy && !conflict,
  };
}
