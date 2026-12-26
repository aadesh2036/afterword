import { useEffect, useState } from 'react';
import { Image, Pressable, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ArrowRight, RefreshCw, Sparkles } from 'lucide-react-native';
import { Brand, Button, Page, palette as c, ui } from './JournalUI';
import { QuoteReveal, SectionRise, SPRING_TACTILE, TactilePress, useSafeMotion } from './Motion';

// Original short prompts, available offline without a model or network call.
const quotes = [
  'A single page can change the way you see the day.',
  'Read with curiosity. Leave a little room for wonder.',
  'Every great idea begins with someone paying attention.',
  'A few quiet pages today make room for new thoughts tomorrow.',
  'Take your time. The best parts of a book are worth keeping.',
  'One good sentence can stay with you for a lifetime.',
  'Let the next page surprise you.',
  'A small reading habit can open a very big world.',
  'Your thoughts are part of the story, too.',
  'Carry one idea with you when you close the book.',
];

export function Welcome({ continueReading }: { continueReading: () => void }) {
  const { width, height } = useWindowDimensions();
  const mascotSize = Math.min(width - 72, height < 680 ? 140 : 258);
  const [quoteIndex, setQuoteIndex] = useState(() => Math.floor(Math.random() * quotes.length));
  const motion = useSafeMotion();

  const floatY = useSharedValue(0);
  const tilt = useSharedValue(-1.2);
  const wiggle = useSharedValue(0);
  const halo = useSharedValue(1);
  const spin = useSharedValue(0);

  useEffect(() => {
    if (!motion) {
      floatY.value = 0;
      tilt.value = 0;
      halo.value = 1;
      return;
    }
    floatY.value = withRepeat(
      withSequence(
        withTiming(-10, { duration: 1950, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1950, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    tilt.value = withRepeat(
      withSequence(
        withTiming(1.4, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        withTiming(-1.2, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    halo.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 2100, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.97, { duration: 2100, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [floatY, halo, motion, tilt]);

  const pipStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: floatY.value },
      { rotate: `${tilt.value + wiggle.value}deg` },
    ],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: halo.value }],
  }));

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  function nudgePip() {
    if (!motion) return;
    wiggle.value = withSequence(
      withTiming(-7, { duration: 75 }),
      withTiming(7, { duration: 95 }),
      withTiming(-4, { duration: 85 }),
      withSpring(0, SPRING_TACTILE),
    );
  }

  function nextQuote() {
    if (motion) {
      spin.value = withTiming(spin.value + 360, {
        duration: 420,
        easing: Easing.out(Easing.cubic),
      });
    }
    setQuoteIndex(
      (current) =>
        (current + 1 + Math.floor(Math.random() * (quotes.length - 1))) % quotes.length,
    );
  }

  return (
    <Page
      footer={
        <SectionRise delay={180} style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
          <Button
            title="Let's read"
            icon={<ArrowRight color={c.paper} size={22} />}
            onPress={continueReading}
          />
        </SectionRise>
      }
    >
      <Brand />
      <View
        style={{ flex: 1, justifyContent: 'center', gap: height < 680 ? 8 : 14, paddingTop: 6 }}
      >
        <View
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: mascotSize + (height < 680 ? 8 : 18),
          }}
        >
          <Animated.View
            style={[
              {
                position: 'absolute',
                width: mascotSize * 0.83,
                height: mascotSize * 0.83,
                borderRadius: mascotSize * 0.5,
                backgroundColor: c.mist,
              },
              haloStyle,
            ]}
          />
          <View style={{ position: 'absolute', top: 14, right: 24 }}>
            <Sparkles size={27} strokeWidth={1.65} color={c.amber} />
          </View>
          <Pressable
            onPress={nudgePip}
            accessibilityRole="imagebutton"
            accessibilityLabel="Pip the reading owl. Tap to say hello."
          >
            <Animated.View style={pipStyle}>
              <Image
                source={require('../assets/images/reading-owl.png')}
                resizeMode="contain"
                style={{ width: mascotSize, height: mascotSize }}
                accessibilityLabel="A cheerful little owl enjoying a book"
              />
            </Animated.View>
          </Pressable>
        </View>

        <SectionRise delay={60} style={{ gap: 6 }}>
          <Text
            accessibilityRole="header"
            style={[
              ui.title,
              {
                fontSize: height < 680 ? 27 : 34,
                lineHeight: height < 680 ? 32 : 40,
                textAlign: 'center',
              },
            ]}
          >
            A little reading,{'\n'}a lot of wonder.
          </Text>
          <Text style={[ui.small, { textAlign: 'center' }]}>
            Meet Pip, your curious reading companion.
          </Text>
        </SectionRise>

        <SectionRise delay={130}>
          <View
            style={[
              ui.panel,
              {
                backgroundColor: c.cream,
                paddingVertical: height < 680 ? 10 : 16,
                paddingHorizontal: 18,
                gap: 8,
              },
            ]}
          >
            <View style={[ui.row, { justifyContent: 'space-between' }]}>
              <Text style={[ui.label, { fontSize: 15 }]}>A thought for today</Text>
              <TactilePress
                accessibilityLabel="Get another reading quote"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 15,
                  backgroundColor: c.mist,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={nextQuote}
              >
                <Animated.View style={spinStyle}>
                  <RefreshCw size={19} color={c.forest} />
                </Animated.View>
              </TactilePress>
            </View>
            <QuoteReveal quoteKey={quoteIndex}>
              <Text
                accessibilityLiveRegion="polite"
                style={[ui.body, { fontSize: 19, lineHeight: 26 }]}
              >
                “{quotes[quoteIndex]}”
              </Text>
            </QuoteReveal>
          </View>
        </SectionRise>
      </View>
    </Page>
  );
}
