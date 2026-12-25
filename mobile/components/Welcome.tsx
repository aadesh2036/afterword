import { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { ArrowRight, RefreshCw, Sparkles } from 'lucide-react-native';
import { Brand, Button, Page, palette as c, ui, useMotionEnabled } from './JournalUI';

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
  const mascotSize = Math.min(width - 72, height < 680 ? 140 : 265);
  const [quoteIndex, setQuoteIndex] = useState(() => Math.floor(Math.random() * quotes.length));
  const [bob] = useState(() => new Animated.Value(0));
  const motion = useMotionEnabled();
  useEffect(() => {
    if (!motion) {
      bob.setValue(0);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: 1,
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 1900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [bob, motion]);

  return (
    <Page
      footer={
        <View style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
          <Button
            title="Let's read"
            icon={<ArrowRight color={c.paper} size={22} />}
            onPress={continueReading}
          />
        </View>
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
          <View
            style={{
              position: 'absolute',
              width: mascotSize * 0.83,
              height: mascotSize * 0.83,
              borderRadius: mascotSize * 0.5,
              backgroundColor: c.mist,
            }}
          />
          <View style={{ position: 'absolute', top: 16, right: 24 }}>
            <Sparkles size={27} strokeWidth={1.65} color={c.amber} />
          </View>
          <Animated.View
            style={{
              transform: [
                { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -9] }) },
                { rotate: bob.interpolate({ inputRange: [0, 1], outputRange: ['-1deg', '1deg'] }) },
              ],
            }}
          >
            <Image
              source={require('../assets/images/reading-owl.png')}
              resizeMode="contain"
              style={{ width: mascotSize, height: mascotSize }}
              accessibilityLabel="A cheerful little owl enjoying a book"
            />
          </Animated.View>
        </View>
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
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Get another reading quote"
              style={{
                width: 48,
                height: 48,
                borderRadius: 15,
                backgroundColor: c.mist,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onPress={() =>
                setQuoteIndex(
                  (current) =>
                    (current + 1 + Math.floor(Math.random() * (quotes.length - 1))) % quotes.length,
                )
              }
            >
              <RefreshCw size={19} color={c.forest} />
            </TouchableOpacity>
          </View>
          <Text
            accessibilityLiveRegion="polite"
            style={[ui.body, { fontSize: 19, lineHeight: 26 }]}
          >
            “{quotes[quoteIndex]}”
          </Text>
        </View>
      </View>
    </Page>
  );
}
