import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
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
  disabled?: boolean;
};

export function LanguagePicker({ value, change, page, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const label = page ? 'Page language' : 'Conversation language';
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
        <Modal transparent animationType="fade" onRequestClose={close}>
          <KeyboardAvoidingView
            style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#132F2570' }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Pressable
              accessibilityLabel="Close language list"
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
                <Text
                  accessibilityRole="header"
                  style={[ui.title, { fontSize: 22, lineHeight: 28, flex: 1 }]}
                >
                  {label}
                </Text>
                <TouchableOpacity
                  onPress={close}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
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
                placeholder="Search 23 languages"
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
                    Speaker icons mark spoken replies. You can speak in all 23 languages.
                  </Text>
                </View>
              )}
              <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
                {!matches.length && (
                  <Text style={ui.body}>No matches. Try the English or local name.</Text>
                )}
                {matches.map((code) => (
                  <TouchableOpacity
                    key={code}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: code === value }}
                    accessibilityLabel={
                      languages[code][0] +
                      (page ? '' : hasVoice(code) ? ', spoken replies' : ', text replies')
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
        </Modal>
      )}
    </>
  );
}
