import { MotionModal } from './Motion';
import { useState } from 'react';
import { Keyboard, Pressable, ScrollView, Text, View } from 'react-native';
import { Headphones, Check } from 'lucide-react-native';
import { useAppLanguage } from '../i18n';
import { pageAudio } from '../constants/pageAudio';
import pages from '../assets/guide/pages.json';
import { Narration } from './Walkthrough';
import { ui, palette as c } from './JournalUI';

export function PageGuide({
  page,
  quiet = false,
  beforeOpen,
}: {
  page: keyof typeof pages;
  quiet?: boolean;
  beforeOpen?: () => void;
}) {
  const { locale, t } = useAppLanguage();
  const [open, setOpen] = useState(false);
  const label = t('Page walkthrough', 'इस पेज की जानकारी', 'या पानाची माहिती');
  const close = () => setOpen(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          Keyboard.dismiss();
          beforeOpen?.();
          setOpen(true);
        }}
        style={{
          width: 44,
          height: 44,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.mist,
          borderRadius: 22,
        }}
      >
        <Headphones color={c.forest} size={21} />
      </Pressable>
      {open && (
        <MotionModal transparent animationType="fade" onRequestClose={close}>
          <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#10281C55' }}>
            <Pressable accessible={false} style={{ flex: 1 }} onPress={close} />
            <ScrollView
              style={{
                maxHeight: '70%',
                flexGrow: 0,
                backgroundColor: c.paper,
                borderTopLeftRadius: 26,
                borderTopRightRadius: 26,
              }}
              contentContainerStyle={{ padding: 22, paddingBottom: 42 }}
            >
              <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', gap: 14 }}>
                <Text accessibilityRole="header" style={[ui.title, { fontSize: 24 }]}>
                  {label}
                </Text>
                {(pages[page][locale].match(/[^.।?]+[.।?]?/g) ?? []).map((line, i) => (
                  <View key={i} style={[ui.row, { alignItems: 'flex-start' }]}>
                    <Text
                      style={[
                        ui.label,
                        {
                          backgroundColor: c.mist,
                          textAlign: 'center',
                          borderRadius: 15,
                          minWidth: 30,
                          lineHeight: 30,
                        },
                      ]}
                    >
                      {i + 1}
                    </Text>
                    <Text style={[ui.body, { flex: 1 }]}>{line.trim()}</Text>
                  </View>
                ))}
                <View style={[ui.row, { justifyContent: 'space-between' }]}>
                  {!quiet && <Narration key={page} audio={pageAudio[page][locale]} />}
                  <Pressable
                    accessibilityRole="button"
                    onPress={close}
                    style={[ui.button, { paddingHorizontal: 24 }]}
                  >
                    <Check color={c.paper} size={18} />
                    <Text style={[ui.label, { color: c.paper }]}>{t('Done', 'हो गया', 'झाले')}</Text>
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          </View>
        </MotionModal>
      )}
    </>
  );
}
