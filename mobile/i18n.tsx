import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { ArrowRight, Check, Languages, X } from 'lucide-react-native';
import { theme } from './constants/theme';

const storageKey = 'afterword.appLanguage';
const names = { en: 'English', hi: 'हिन्दी', mr: 'मराठी' } as const;
type Locale = keyof typeof names;
const locales = Object.keys(names) as Locale[];
const Language = createContext<{ locale: Locale; choose: (code: Locale) => void }>({
  locale: 'en',
  choose: () => {},
});
const { colors, fonts } = theme;

export function useAppLanguage() {
  const { locale } = useContext(Language);
  function t(en: string, hi: string, mr: string) {
    return { en, hi, mr }[locale];
  }
  return { locale, t };
}

function Choices({
  onSelect,
  current,
  close,
}: {
  onSelect: (language: Locale) => void;
  current?: Locale;
  close?: () => void;
}) {
  const { t } = useAppLanguage();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {close && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Close', 'बंद करें', 'बंद करा')}
          onPress={close}
          style={{ alignSelf: 'flex-end', padding: 16 }}
        >
          <X color={colors.primary} />
        </Pressable>
      )}
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          padding: 24,
          alignItems: 'center',
        }}
      >
        <View style={{ width: '100%', maxWidth: 440, gap: 14 }}>
          {!current && (
            <Image
              source={require('./assets/images/reading-nook.jpg')}
              style={{ alignSelf: 'center', width: 190, height: 152, mixBlendMode: 'multiply' }}
            />
          )}
          <Text
            accessibilityRole="header"
            style={{
              textAlign: 'center',
              color: colors.primary,
              fontFamily: fonts.display,
              fontSize: 29,
            }}
          >
            {t('Choose your app language', 'ऐप की भाषा चुनें', 'ॲपची भाषा निवडा')}
          </Text>
          {!current && (
            <Text
              style={{
                textAlign: 'center',
                fontSize: 17,
                color: colors.secondary,
                marginBottom: 16,
              }}
            >
              ऐप की भाषा चुनें · ॲपची भाषा निवडा
            </Text>
          )}
          {locales.map((code) => (
            <Pressable
              key={code}
              accessibilityRole="button"
              accessibilityLanguage={code}
              accessibilityState={{ selected: code === current }}
              onPress={() => onSelect(code)}
              style={({ pressed }) => ({
                backgroundColor: pressed || code === current ? '#E4ECDB' : '#FFFEFA',
                borderRadius: 20,
                padding: 21,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              })}
            >
              <Text style={{ fontFamily: fonts.heading, fontSize: 21, color: colors.primary }}>
                {names[code]}
              </Text>
              {current === code ? (
                <Check color={colors.primary} />
              ) : (
                <ArrowRight color={colors.primary} />
              )}
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function AppLanguageButton() {
  const [open, setOpen] = useState(false);
  const { locale, choose } = useContext(Language);
  const { t } = useAppLanguage();
  const close = () => setOpen(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 }}
        onPress={() => setOpen(true)}
      >
        <Languages size={21} color={colors.primary} />
        <Text
          style={{ fontFamily: fonts.heading, fontSize: 17, color: colors.primary, flexShrink: 1 }}
        >
          {t('App language', 'ऐप की भाषा', 'ॲपची भाषा')} · {names[locale]}
        </Text>
      </Pressable>
      <Modal visible={open} onRequestClose={close} animationType="slide">
        <Choices
          current={locale}
          close={close}
          onSelect={(code) => {
            choose(code);
            close();
          }}
        />
      </Modal>
    </>
  );
}

export function AppLanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale | null>();
  useEffect(() => {
    SecureStore.getItemAsync(storageKey)
      .then((saved) => setLocale(locales.find((code) => code === saved) ?? null))
      .catch(() => setLocale(null));
  }, []);
  function choose(code: Locale) {
    setLocale(code);
    SecureStore.setItemAsync(storageKey, code).catch(() => {
      /* Continue in memory. */
    });
  }
  if (locale === undefined) return null;
  return (
    <Language.Provider value={{ locale: locale ?? 'en', choose }}>
      {locale ? children : <Choices onSelect={choose} />}
    </Language.Provider>
  );
}
