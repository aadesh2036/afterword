import { PageGuide } from './PageGuide';
import { useAppLanguage } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import {
  Modal,
  ScrollView,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  FadeIn,
  ReduceMotion,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import {
  Captions,
  CaptionsOff,
  Gauge,
  Mic,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import type { SpeechPace } from '../hooks/useSpeech';
import { theme } from '../constants/theme';
import { palette as c, ui } from './JournalUI';
import { SPRING_SNAP, TactilePress } from './Motion';

const STOPS = [0, 0.25, 0.5, 0.75, 1];

export function AudioMixer({
  visible,
  onClose,
  volume,
  setVolume,
  muted,
  setMuted,
  pace,
  setPace,
  voiceSupported,
  showCaptions,
  setShowCaptions,
  autoSpeak,
  setAutoSpeak,
  liveListening,
  micLevel,
  playing,
}: {
  visible: boolean;
  onClose: () => void;
  volume: number;
  setVolume: (next: number) => void;
  muted: boolean;
  setMuted: (next: boolean) => void;
  pace: SpeechPace;
  setPace: (next: SpeechPace) => void;
  voiceSupported: boolean;
  showCaptions: boolean;
  setShowCaptions: (next: boolean) => void;
  autoSpeak: boolean;
  setAutoSpeak: (next: boolean) => void;
  liveListening: boolean;
  micLevel?: SharedValue<number>;
  playing?: boolean;
}) {
  const { t } = useAppLanguage();
  const PACE_OPTIONS: { value: SpeechPace; label: string; hint: string }[] = [
    { value: 1, label: '1×', hint: t('Steady', 'स्थिर', 'स्थिर') },
    { value: 1.1, label: '1.1×', hint: t('Natural', 'सहज', 'सहज') },
    { value: 1.25, label: '1.25×', hint: t('Brisk', 'तेज़', 'जलद') },
  ];

  const [trackWidth, setTrackWidth] = useState(0);
  const [sliderActive, setSliderActive] = useState(false);
  const trackWidthRef = useRef(0);
  const displayVolume = muted ? 0 : volume;
  const thumbScale = useSharedValue(1);

  const onTrackLayout = (event: LayoutChangeEvent) => {
    const w = event.nativeEvent.layout.width;
    trackWidthRef.current = w;
    setTrackWidth(w);
  };

  function applyFromX(x: number) {
    const width = trackWidthRef.current;
    if (!width) return;
    const clampedX = Math.max(0, Math.min(width, x));
    const snapped = Math.round((clampedX / width) * 20) / 20;
    setVolume(snapped);
    if (snapped === 0) setMuted(true);
    else if (muted) setMuted(false);
  }

  useEffect(() => {
    thumbScale.set(withSpring(sliderActive ? 1.18 : 1, SPRING_SNAP));
  }, [sliderActive, thumbScale]);

  const thumbAnimated = useAnimatedStyle(() => ({
    transform: [{ scale: thumbScale.value }],
  }));

  const micMeterStyle = useAnimatedStyle(() => ({
    width: `${Math.max(4, Math.min(100, (micLevel?.value ?? 0) * 100))}%`,
  }));

  if (!visible) return null;

  const VolumeIcon =
    muted || displayVolume === 0 ? VolumeX : displayVolume < 0.5 ? Volume1 : Volume2;
  const percent = Math.round(displayVolume * 100);
  const activePaceIdx = Math.max(
    0,
    PACE_OPTIONS.findIndex((p) => p.value === pace),
  );

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <Animated.View
        entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)}
        style={styles.backdrop}
      >
        <Pressable
          accessibilityLabel={t('Close audio mixer', 'आवाज़ की सेटिंग बंद करें', 'आवाजाची सेटिंग बंद करा')}
          style={{ flex: 1 }}
          onPress={onClose}
        />
        <Animated.View
          entering={SlideInDown.duration(260)
            .springify()
            .damping(22)
            .stiffness(240)
            .reduceMotion(ReduceMotion.System)}
          style={styles.sheet}
        >
          <ScrollView contentContainerStyle={{ gap: 12 }}>
            <View style={styles.handle} />
            <View style={ui.row}>
              <PageGuide page="mixer" quiet={liveListening} />
              <View style={{ flex: 1 }}>
                <Text accessibilityRole="header" style={styles.title}>
                  {t('Voice & sound', 'आवाज़ और ध्वनि', 'आवाज आणि ध्वनी')}
                </Text>
                <Text style={ui.small}>
                  {t(
                    'Tune volume, pace, and live captions.',
                    'आवाज़, गति और लाइव कैप्शन तय करें।',
                    'आवाज, वेग आणि लाइव्ह कॅप्शन निवडा.',
                  )}
                </Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t('Close mixer', 'बंद करें', 'बंद करा')}
                onPress={onClose}
                style={styles.closeBtn}
              >
                <X color={c.ink} size={21} />
              </TouchableOpacity>
            </View>

            {/* Companion Speaker Volume */}
            {voiceSupported && (
              <View style={styles.card}>
                <View style={[ui.row, { justifyContent: 'space-between' }]}>
                  <View style={[ui.row, { gap: 10, flex: 1 }]}>
                    <TactilePress
                      accessibilityLabel={
                        muted
                          ? t('Unmute companion voice', 'आवाज़ चालू करें', 'आवाज सुरू करा')
                          : t('Mute companion voice', 'आवाज़ बंद करें', 'आवाज बंद करा')
                      }
                      onPress={() => {
                        if (muted && volume === 0) setVolume(0.75);
                        setMuted(!muted);
                      }}
                      style={[styles.muteBtn, muted && { backgroundColor: '#F3DFDA' }]}
                    >
                      <VolumeIcon color={muted ? '#903E32' : c.forest} size={21} />
                    </TactilePress>
                    <View style={{ flex: 1 }}>
                      <Text style={ui.label}>
                        {t('Companion volume', 'आवाज़ का स्तर', 'आवाजाची पातळी')}
                      </Text>
                      <Text style={[ui.small, { fontSize: 12 }]}>
                        {muted
                          ? t('Muted — replies stay written', 'सिर्फ़ लिखित जवाब', 'फक्त लेखी उत्तरे')
                          : playing
                            ? t('Adjusting live playback', 'आवाज़ बदलें', 'आवाज बदला')
                            : t('Spoken reply level', 'बोले गए जवाब की आवाज़', 'उत्तराचा आवाज')}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.percentBadge, muted && { backgroundColor: '#F3DFDA' }]}>
                    <Text style={[styles.percentText, muted && { color: '#903E32' }]}>
                      {muted ? t('Mute', 'बंद', 'बंद') : `${percent}%`}
                    </Text>
                  </View>
                </View>

                {/* Draggable Slider */}
                <View
                  style={styles.sliderTouch}
                  onLayout={onTrackLayout}
                  accessibilityRole="adjustable"
                  accessibilityLabel={t('Companion voice volume', 'आवाज़ का स्तर', 'आवाजाची पातळी')}
                  accessibilityValue={{ min: 0, max: 100, now: percent }}
                  onStartShouldSetResponder={() => true}
                  onMoveShouldSetResponder={() => true}
                  onResponderGrant={(event) => {
                    setSliderActive(true);
                    applyFromX(event.nativeEvent.locationX);
                  }}
                  onResponderMove={(event) => {
                    applyFromX(event.nativeEvent.locationX);
                  }}
                  onResponderRelease={() => setSliderActive(false)}
                  onResponderTerminate={() => setSliderActive(false)}
                >
                  <View pointerEvents="none" style={styles.track}>
                    <View
                      style={[
                        styles.trackFill,
                        {
                          width: `${percent}%`,
                          backgroundColor: muted ? '#B99891' : c.forest,
                        },
                      ]}
                    />
                    {STOPS.map((stop) => (
                      <View
                        key={stop}
                        style={[
                          styles.stopDot,
                          {
                            left: `${stop * 100}%`,
                            backgroundColor: stop * 100 <= percent ? '#FFFFFF88' : '#C9C6B8',
                          },
                        ]}
                      />
                    ))}
                  </View>
                  {trackWidth > 0 && (
                    <Animated.View
                      pointerEvents="none"
                      style={[
                        styles.thumb,
                        {
                          left: Math.max(
                            0,
                            Math.min(trackWidth - 26, (percent / 100) * trackWidth - 13),
                          ),
                          backgroundColor: muted ? '#903E32' : c.forest,
                        },
                        thumbAnimated,
                      ]}
                    />
                  )}
                </View>

                {/* Quick preset buttons */}
                <View style={[ui.row, { gap: 6 }]}>
                  {[
                    { label: t('Quiet', 'धीमी', 'कमी'), v: 0.3 },
                    { label: t('Normal', 'सामान्य', 'सामान्य'), v: 0.7 },
                    { label: t('Full', 'पूरी', 'पूर्ण'), v: 1 },
                  ].map((preset) => {
                    const active = !muted && Math.abs(volume - preset.v) < 0.08;
                    return (
                      <TactilePress
                        key={preset.label}
                        onPress={() => {
                          setVolume(preset.v);
                          setMuted(false);
                        }}
                        style={[styles.presetPill, active && styles.presetPillActive]}
                      >
                        <Text style={[styles.presetText, active && { color: c.paper }]}>
                          {preset.label}
                        </Text>
                      </TactilePress>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Speech Pace Selector */}
            {voiceSupported && (
              <View style={styles.card}>
                <View style={[ui.row, { gap: 8 }]}>
                  <Gauge color={c.forest} size={19} />
                  <Text style={ui.label}>{t('Speaking pace', 'बोलने की गति', 'बोलण्याचा वेग')}</Text>
                </View>
                <View style={styles.segmentTrack}>
                  {PACE_OPTIONS.map((option, idx) => {
                    const active = idx === activePaceIdx;
                    return (
                      <TactilePress
                        key={option.value}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                        onPress={() => setPace(option.value)}
                        style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                      >
                        <Text style={[styles.segmentValue, active && { color: c.paper }]}>
                          {option.label}
                        </Text>
                        <Text style={[styles.segmentHint, active && { color: c.mist }]}>
                          {option.hint}
                        </Text>
                      </TactilePress>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Live Microphone Monitor */}
            <View style={styles.card}>
              <View style={[ui.row, { justifyContent: 'space-between' }]}>
                <View style={[ui.row, { gap: 8 }]}>
                  <Mic color={liveListening ? c.forest : c.secondary} size={19} />
                  <Text style={ui.label}>{t('Microphone check', 'माइक जाँचें', 'माइक तपासा')}</Text>
                </View>
                <Text
                  style={[
                    ui.small,
                    { fontSize: 12, color: liveListening ? c.forest : c.secondary },
                  ]}
                >
                  {liveListening
                    ? t('Live input active', 'माइक चालू', 'माइक सुरू')
                    : t('Active during Live', 'लाइव में चालू', 'लाइव्हमध्ये सुरू')}
                </Text>
              </View>
              <View style={styles.meterTrack}>
                {liveListening && micLevel ? (
                  <Animated.View style={[styles.meterFill, micMeterStyle]} />
                ) : (
                  <View style={[styles.meterFill, { width: '6%', backgroundColor: '#C5CEBD' }]} />
                )}
              </View>
            </View>

            {/* Captions and auto-speak */}
            <View style={[ui.row, { gap: 8 }]}>
              <TactilePress
                accessibilityRole="switch"
                accessibilityState={{ checked: showCaptions }}
                onPress={() => setShowCaptions(!showCaptions)}
                style={[styles.toggleCard, showCaptions && styles.toggleCardActive]}
              >
                {showCaptions ? (
                  <Captions color={c.forest} size={20} />
                ) : (
                  <CaptionsOff color={c.secondary} size={20} />
                )}
                <Text style={[ui.label, { fontSize: 14 }]}>
                  {t('Live captions', 'लाइव कैप्शन', 'लाइव्ह कॅप्शन')}
                </Text>
                <Text style={[ui.small, { fontSize: 12 }]}>
                  {showCaptions
                    ? t('Shown', 'दिख रहे हैं', 'दिसत आहेत')
                    : t('Hidden', 'छिपे हैं', 'लपवले आहेत')}
                </Text>
              </TactilePress>

              {voiceSupported && (
                <TactilePress
                  accessibilityRole="switch"
                  accessibilityState={{ checked: autoSpeak }}
                  onPress={() => setAutoSpeak(!autoSpeak)}
                  style={[styles.toggleCard, autoSpeak && styles.toggleCardActive]}
                >
                  {autoSpeak ? (
                    <Volume2 color={c.forest} size={20} />
                  ) : (
                    <VolumeX color={c.secondary} size={20} />
                  )}
                  <Text style={[ui.label, { fontSize: 14 }]}>
                    {t('Auto-speak', 'जवाब सुनाएँ', 'उत्तर ऐकवा')}
                  </Text>
                  <Text style={[ui.small, { fontSize: 12 }]}>
                    {autoSpeak
                      ? t('Replies aloud', 'आवाज़ में', 'आवाजात')
                      : t('Text only', 'सिर्फ़ टेक्स्ट', 'फक्त मजकूर')}
                  </Text>
                </TactilePress>
              )}
            </View>
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#132F2570',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '94%',
    backgroundColor: c.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 12,
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBCBB8',
    marginBottom: 4,
  },
  title: { fontFamily: theme.fonts.heading, fontSize: 22, color: c.ink },
  closeBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: c.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: c.paper,
    borderRadius: 20,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2DED0',
  },
  muteBtn: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: c.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: c.mist,
  },
  percentText: { fontFamily: theme.fonts.heading, fontSize: 14, color: c.forest },
  sliderTouch: {
    height: 44,
    justifyContent: 'center',
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E5E1D4',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  trackFill: {
    height: 8,
    borderRadius: 4,
  },
  stopDot: {
    position: 'absolute',
    width: 4,
    height: 4,
    marginLeft: -2,
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    borderColor: c.paper,
    elevation: 4,
    shadowColor: '#132F25',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  presetPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: 11,
    backgroundColor: c.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetPillActive: { backgroundColor: c.forest },
  presetText: { fontFamily: theme.fonts.heading, fontSize: 13, color: c.ink },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: c.cream,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  segmentBtnActive: { backgroundColor: c.forest },
  segmentValue: { fontFamily: theme.fonts.heading, fontSize: 15, color: c.ink },
  segmentHint: { fontFamily: theme.fonts.body, fontSize: 11, color: c.secondary },
  meterTrack: {
    height: 10,
    borderRadius: 6,
    backgroundColor: c.cream,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  meterFill: {
    height: 10,
    borderRadius: 6,
    backgroundColor: c.forest,
  },
  toggleCard: {
    flex: 1,
    minHeight: 74,
    borderRadius: 18,
    padding: 12,
    gap: 3,
    backgroundColor: c.paper,
    borderWidth: 1.5,
    borderColor: '#E2DED0',
    justifyContent: 'center',
  },
  toggleCardActive: {
    backgroundColor: c.mist,
    borderColor: c.forest,
  },
});
