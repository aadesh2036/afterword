import { useState, useEffect } from 'react';
import { View, Text, ScrollView, useWindowDimensions, BackHandler } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Headphones, Pause, Volume2, X, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useAppLanguage } from '../i18n';
import { tourAudio } from '../constants/playback';
import script from '../assets/guide/script.json';
import { TactilePress } from './Motion';
import { ui, palette as c } from './JournalUI';
import { TourContext, useTour } from './tourContext';
import type { ReactNode } from 'react';

export function TourProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState(-1);
  useEffect(() => {
    if (step < 0) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(-1);
      return true;
    });
    return () => sub.remove();
  }, [step]);
  return <TourContext.Provider value={{ step, setStep }}>{children}</TourContext.Provider>;
}

export function Walkthrough({ onOpen }: { onOpen: () => void }) {
  const { t } = useAppLanguage();
  const { setStep, mark } = useTour();
  return (
    <TactilePress
      accessibilityLabel={t('Audio tour', 'ऑडियो गाइड', 'ऑडिओ गाइड')}
      onPress={() => {
        onOpen();
        setStep(0);
      }}
      style={[
        {
          width: 44,
          height: 44,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 22,
          backgroundColor: c.mist,
        },
        mark(6),
      ]}
    >
      <Headphones size={21} color={c.forest} />
    </TactilePress>
  );
}
export function TourControls() {
  const { step, setStep } = useTour();
  const { locale, t } = useAppLanguage();
  const { height } = useWindowDimensions();
  if (step < 0) return null;
  const steps = script[locale];
  const [title, caption] = steps[step];
  const last = step === steps.length - 1;
  return (
    <View
      accessibilityViewIsModal
      style={{
        backgroundColor: c.paper,
        borderTopWidth: 2,
        borderColor: c.amber,
        paddingHorizontal: 16,
        paddingVertical: 6,
      }}
    >
      <View style={{ maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <View style={ui.row}>
          <Text style={ui.small}>
            {step + 1}/{steps.length}
          </Text>
          <Text style={[ui.label, { flex: 1 }]}>{title}</Text>
          <TactilePress
            accessibilityLabel={t('Close', 'बंद करें', 'बंद करा')}
            onPress={() => setStep(-1)}
            style={{ padding: 11 }}
          >
            <X color={c.ink} size={20} />
          </TactilePress>
        </View>
        <ScrollView key={step} style={{ maxHeight: Math.min(112, height * 0.17) }}>
          <Text accessibilityLiveRegion="polite" style={ui.small}>
            {caption}
          </Text>
        </ScrollView>
        <View style={[ui.row, { justifyContent: 'space-between' }]}>
          <Narration key={step} audio={tourAudio[locale][step]} />
          <View style={ui.row}>
            <TactilePress
              disabled={step === 0}
              accessibilityLabel={t('Previous', 'पिछला', 'मागे')}
              onPress={() => setStep(step - 1)}
              style={{ padding: 11, opacity: step ? 1 : 0.35 }}
            >
              <ChevronLeft color={c.forest} />
            </TactilePress>
            <TactilePress
              onPress={() => setStep(last ? -1 : step + 1)}
              style={[
                ui.row,
                {
                  gap: 2,
                  backgroundColor: c.forest,
                  borderRadius: 22,
                  minHeight: 44,
                  paddingHorizontal: 15,
                },
              ]}
            >
              <Text style={[ui.label, { color: c.paper }]}>
                {last ? t('Done', 'हो गया', 'झाले') : t('Next', 'अगला', 'पुढे')}
              </Text>
              {!last && <ChevronRight size={16} color={c.paper} />}
            </TactilePress>
          </View>
        </View>
      </View>
    </View>
  );
}
export function Narration({ audio }: { audio: number }) {
  const { t } = useAppLanguage();
  const player = useAudioPlayer(audio);
  const status = useAudioPlayerStatus(player);
  useEffect(() => {
    player.play();
  }, [player]);
  async function toggle() {
    if (status.playing) return player.pause();
    if (status.didJustFinish || status.currentTime >= status.duration) await player.seekTo(0);
    player.play();
  }
  return (
    <TactilePress onPress={() => void toggle()} style={[ui.row, { minHeight: 46 }]}>
      {status.playing ? (
        <Pause color={c.forest} size={18} />
      ) : (
        <Volume2 color={c.forest} size={18} />
      )}
      <Text style={ui.label}>
        {status.playing ? t('Pause', 'रोकें', 'थांबवा') : t('Listen', 'सुनें', 'ऐका')}
      </Text>
    </TactilePress>
  );
}
