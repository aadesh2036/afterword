import { PageGuide } from './PageGuide';
import { useAppLanguage } from '../i18n';
import { useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Brand, Button, Field, Heading, Page, palette as c, ui } from './JournalUI';
import { AnimatedMeter, SectionRise, SPRING_TACTILE, TactilePress, useSafeMotion } from './Motion';

type Props = {
  signup: boolean;
  email: string;
  password: string;
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  switchMode: () => void;
  submit: () => void;
  back: () => void;
};

export function AuthView({
  signup,
  email,
  password,
  setEmail,
  setPassword,
  switchMode,
  submit,
  back,
}: Props) {
  const { t } = useAppLanguage();
  const [visible, setVisible] = useState(false);
  const [trackWidth, setTrackWidth] = useState(0);
  const motion = useSafeMotion();
  const thumbIndex = useSharedValue(signup ? 0 : 1);

  useEffect(() => {
    thumbIndex.value = motion ? withSpring(signup ? 0 : 1, SPRING_TACTILE) : signup ? 0 : 1;
  }, [motion, signup, thumbIndex]);

  const thumbWidth = trackWidth > 0 ? (trackWidth - 8) / 2 : 0;
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbIndex.value * (thumbWidth + 0) }],
  }));

  const passwordReady = password.length >= 15;
  const passwordProgress = Math.min(1, password.length / 15);

  return (
    <Page>
      <Brand>
        <TactilePress
          accessibilityLabel={t('Back to welcome', 'स्वागत पृष्ठ पर जाएँ', 'स्वागत पानावर जा')}
          onPress={back}
          style={{
            width: 48,
            height: 48,
            borderRadius: 17,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c.mist,
          }}
        >
          <ArrowLeft size={22} color={c.ink} />
        </TactilePress>
      </Brand>
      <View style={{ alignSelf: 'flex-end' }}>
        <PageGuide page="auth" />
      </View>

      <SectionRise style={{ gap: 8, paddingTop: 10 }}>
        <Heading>
          {signup
            ? t('Make room for reading.', 'पढ़ने के लिए समय निकालें।', 'वाचनासाठी वेळ काढा.')
            : t('Welcome back.', 'फिर से स्वागत है।', 'पुन्हा स्वागत आहे.')}
        </Heading>
        <Text style={ui.body}>
          {signup
            ? t(
                'Create your private book journal.',
                'अपनी निजी रीडिंग डायरी बनाएँ।',
                'तुमची वैयक्तिक वाचन डायरी तयार करा.',
              )
            : t(
                'Sign in to pick up where you left off.',
                'जहाँ छोड़ा था वहाँ से शुरू करने के लिए लॉग इन करें।',
                'वाचन पुढे सुरू ठेवण्यासाठी लॉग इन करा.',
              )}
        </Text>
      </SectionRise>

      {/* Sliding Segmented Toggle */}
      <SectionRise delay={50}>
        <View
          onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
          style={styles.toggleTrack}
        >
          {thumbWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[styles.toggleThumb, { width: thumbWidth }, thumbStyle]}
            />
          )}
          {[true, false].map((mode) => (
            <Pressable
              key={String(mode)}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === signup }}
              onPress={() => {
                if (mode !== signup) {
                  setVisible(false);
                  switchMode();
                }
              }}
              style={styles.toggleTab}
            >
              <Text style={[ui.label, { fontSize: 16, color: mode === signup ? c.paper : c.ink }]}>
                {mode
                  ? t('Create account', 'खाता बनाएँ', 'खाते तयार करा')
                  : t('Sign in', 'लॉग इन करें', 'लॉग इन करा')}
              </Text>
            </Pressable>
          ))}
        </View>
      </SectionRise>

      <SectionRise delay={95} style={{ gap: 14 }}>
        <View style={{ gap: 8, marginTop: 4 }}>
          <Text style={ui.label}>{t('Email', 'ईमेल', 'ईमेल')}</Text>
          <View style={{ justifyContent: 'center' }}>
            <Field
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              style={{ paddingLeft: 47 }}
            />
            <View pointerEvents="none" style={{ position: 'absolute', left: 15 }}>
              <Mail color={c.secondary} size={20} />
            </View>
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={ui.label}>{t('Password', 'पासवर्ड', 'पासवर्ड')}</Text>
          <View style={{ justifyContent: 'center' }}>
            <Field
              value={password}
              onChangeText={setPassword}
              placeholder={t('Password', 'पासवर्ड', 'पासवर्ड')}
              secureTextEntry={!visible}
              autoComplete={signup ? 'new-password' : 'current-password'}
              maxLength={256}
              returnKeyType="done"
              onSubmitEditing={submit}
              style={{ paddingLeft: 47, paddingRight: 54 }}
            />
            <View pointerEvents="none" style={{ position: 'absolute', left: 15 }}>
              <LockKeyhole color={c.secondary} size={20} />
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={
                visible
                  ? t('Hide password', 'पासवर्ड छिपाएँ', 'पासवर्ड लपवा')
                  : t('Show password', 'पासवर्ड दिखाएँ', 'पासवर्ड दाखवा')
              }
              style={{ position: 'absolute', right: 2, padding: 14 }}
              onPress={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={21} color={c.ink} /> : <Eye size={21} color={c.ink} />}
            </TouchableOpacity>
          </View>

          {signup ? (
            <View style={{ gap: 5 }}>
              <AnimatedMeter
                progress={passwordProgress}
                height={4}
                trackColor={c.cream}
                color={passwordReady ? c.forest : c.amber}
              />
              <View style={[ui.row, { gap: 5 }]}>
                {passwordReady && <Check size={14} color={c.forest} strokeWidth={2.5} />}
                <Text
                  style={[
                    ui.small,
                    { fontSize: 13, color: passwordReady ? c.forest : c.secondary },
                  ]}
                >
                  {passwordReady
                    ? t(
                        'Great length — ready to go',
                        'पासवर्ड की लंबाई सही है',
                        'पासवर्डची लांबी योग्य आहे',
                      )
                    : t(
                        `${password.length} / 15 characters minimum`,
                        `${password.length} / कम से कम 15 अक्षर`,
                        `${password.length} / किमान 15 अक्षरे`,
                      )}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={ui.small}>
              {t('Use at least 15 characters.', 'कम से कम 15 अक्षर लिखें।', 'किमान 15 अक्षरे लिहा.')}
            </Text>
          )}
        </View>
      </SectionRise>

      <SectionRise delay={140} style={{ gap: 8 }}>
        <Button
          title={
            signup
              ? t('Create account', 'खाता बनाएँ', 'खाते तयार करा')
              : t('Sign in', 'लॉग इन करें', 'लॉग इन करा')
          }
          onPress={submit}
          icon={<ArrowRight size={21} color={c.paper} />}
        />
        {__DEV__ && (
          <Link href="/smoke" style={[ui.small, { alignSelf: 'center', padding: 12 }]}>
            Device checks
          </Link>
        )}
      </SectionRise>
    </Page>
  );
}

const styles = StyleSheet.create({
  toggleTrack: {
    backgroundColor: c.mist,
    padding: 4,
    borderRadius: 18,
    flexDirection: 'row',
    position: 'relative',
  },
  toggleThumb: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 14,
    backgroundColor: c.forest,
  },
  toggleTab: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
});
