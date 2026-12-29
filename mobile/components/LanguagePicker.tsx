import { MotionModal } from './Motion';
import { PageGuide } from './PageGuide';
import { useAppLanguage } from '../i18n';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, ChevronDown, Languages, Volume2, X } from 'lucide-react-native';
import { hasVoice, languages, type Language } from '../constants/languages';
import { Field, palette as c, ui } from './JournalUI';

type Props = {
  value: Language;
  change: (language: Language) => void;
  page?: boolean;
  title?: string;
  disabled?: boolean;
};

export function LanguagePicker({ value, change, page, disabled, title }: Props) {
  const { t } = useAppLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const label =
    title ??
    (page
      ? t('Page language', 'पन्ने की भाषा', 'पानाची भाषा')
      : t('Conversation language', 'बातचीत की भाषा', 'संवादाची भाषा'));
  const matches = (Object.keys(languages) as Language[]).filter((code) =>
    languages[code].slice(0, 2).join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  function close() {
    setOpen(false);
    setSearching(false);
    setQuery('');
  }
  return (
    <>
      <TouchableOpacity
        accessibilityLabel={label + ', ' + languages[value][0]}
        accessibilityRole="button"
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          ui.row,
          {
            minHeight: 48,
            backgroundColor: c.paper,
            borderRadius: 16,
            paddingHorizontal: 12,
            gap: 7,
          },
        ]}
      >
        <Languages size={19} color={c.ink} />
        <Text numberOfLines={1} style={[ui.label, { flex: 1, fontSize: 16 }]}>
          {languages[value][0]}
        </Text>
        <ChevronDown size={18} color={c.ink} />
      </TouchableOpacity>
      {open && (
        <MotionModal transparent animationType="fade" onRequestClose={close}>
          <KeyboardAvoidingView
            style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#132F2570' }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Pressable
              accessibilityLabel={t('Close language list', 'भाषा सूची बंद करें', 'भाषा यादी बंद करा')}
              style={{ flex: 1 }}
              onPress={close}
            />
            <View
              style={{
                maxHeight: searching ? '98%' : '85%',
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                padding: searching ? 12 : 18,
                paddingBottom: 26,
                backgroundColor: c.background,
                gap: 10,
              }}
            >
              <View style={ui.row}>
                <PageGuide page="language" />
                <Text
                  accessibilityRole="header"
                  style={[ui.title, { fontSize: 22, lineHeight: 28, flex: 1 }]}
                >
                  {label}
                </Text>
                <TouchableOpacity
                  onPress={close}
                  accessibilityRole="button"
                  accessibilityLabel={t('Close', 'बंद करें', 'बंद करा')}
                  style={{
                    width: 48,
                    height: 48,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: c.mist,
                    borderRadius: 24,
                  }}
                >
                  <X color={c.ink} />
                </TouchableOpacity>
              </View>
              <Field
                placeholder={t('Search 23 languages', '23 भाषाओं में खोजें', '23 भाषांमध्ये शोधा')}
                value={query}
                autoCorrect={false}
                onFocus={() => setSearching(true)}
                onBlur={() => setSearching(false)}
                onChangeText={setQuery}
              />
              {!page && !searching && (
                <View style={[ui.row, { gap: 6 }]}>
                  <Volume2 size={17} color={c.secondary} />
                  <Text style={[ui.small, { flex: 1 }]}>
                    {t(
                      'Speaker icons mark spoken replies. You can speak in all 23 languages.',
                      'स्पीकर के निशान वाली भाषाओं में आप जवाब सुन सकते हैं। आप सभी 23 भाषाओं में बोल सकते हैं।',
                      'स्पीकरचे चिन्ह असलेल्या भाषांत उत्तर ऐकता येते. तुम्ही सर्व 23 भाषांत बोलू शकता.',
                    )}
                  </Text>
                </View>
              )}
              <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
                {!matches.length && (
                  <Text style={ui.body}>
                    {t(
                      'No matches. Try the English or local name.',
                      'भाषा नहीं मिली। अंग्रेज़ी या स्थानीय नाम लिखें।',
                      'भाषा सापडली नाही. इंग्रजी किंवा स्थानिक नाव लिहा.',
                    )}
                  </Text>
                )}
                {matches.map((code) => (
                  <TouchableOpacity
                    key={code}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: code === value }}
                    accessibilityLabel={
                      languages[code][0] +
                      (page
                        ? ''
                        : hasVoice(code)
                          ? t(', spoken replies', ', बोलकर जवाब', ', बोलून उत्तर')
                          : t(', text replies', ', लिखकर जवाब', ', लिखित उत्तर'))
                    }
                    onPress={() => {
                      change(code);
                      close();
                    }}
                    style={[
                      ui.row,
                      {
                        minHeight: 56,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        gap: 8,
                        backgroundColor: code === value ? c.mist : 'transparent',
                        borderRadius: 14,
                      },
                    ]}
                  >
                    <Text style={[ui.label, { flex: 1 }]}>{languages[code][0]}</Text>
                    {code !== 'en' && (
                      <Text style={{ color: c.secondary, fontSize: 16, flexShrink: 1 }}>
                        {languages[code][1]}
                      </Text>
                    )}
                    {!page && hasVoice(code) && <Volume2 size={18} color={c.secondary} />}
                    {code === value && <Check size={18} color={c.ink} />}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </MotionModal>
      )}
    </>
  );
}
