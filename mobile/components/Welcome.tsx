import { useAppLanguage, AppLanguageButton } from '../i18n';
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
import { ArrowRight, RefreshCw, UserRound } from 'lucide-react-native';
import { Brand, Page, palette as c, ui } from './JournalUI';
import { QuoteReveal, SectionRise, SPRING_TACTILE, TactilePress, useSafeMotion } from './Motion';

// Original short prompts, available offline without a model or network call.
export function Welcome({ continueReading }: { continueReading: (signup: boolean) => void }) {
  const { t } = useAppLanguage();
  const { width, height } = useWindowDimensions();
  const compact = height < 710;
  const mascotSize = Math.min(width - 52, height * (compact ? 0.28 : 0.36), 380);
  const size = Math.min(width * 0.102, compact ? 34 : 42);
  const quotes = [
    t(
      'A single page can change the way you see the day.',
      'एक पन्ना भी आपका नज़रिया बदल सकता है।',
      'एक पानही तुमचा दृष्टिकोन बदलू शकते.',
    ),
    t(
      'Read with curiosity. Leave a little room for wonder.',
      'जिज्ञासा से पढ़ें। कुछ नया खोजें।',
      'कुतूहलाने वाचा. काहीतरी नवीन शोधा.',
    ),
    t(
      'Every great idea begins with someone paying attention.',
      'हर अच्छे विचार की शुरुआत ध्यान देने से होती है।',
      'प्रत्येक उत्तम विचाराची सुरुवात बारकाईने पाहण्यातून होते.',
    ),
    t(
      'A few quiet pages today make room for new thoughts tomorrow.',
      'आज सुकून से पढ़े पन्ने कल नए विचार जगाते हैं।',
      'आज शांतपणे वाचलेली पाने उद्या नवे विचार सुचवतात.',
    ),
    t(
      'Take your time. The best parts of a book are worth keeping.',
      'धीरे पढ़ें। किताब के अच्छे हिस्सों को सहेजें।',
      'निवांत वाचा. पुस्तकातले आवडते भाग जपून ठेवा.',
    ),
    t(
      'One good sentence can stay with you for a lifetime.',
      'एक अच्छा वाक्य जीवन भर याद रह सकता है।',
      'एक चांगले वाक्य आयुष्यभर लक्षात राहू शकते.',
    ),
    t(
      'Let the next page surprise you.',
      'अगले पन्ने पर कुछ नया खोजें।',
      'पुढच्या पानावर काहीतरी नवीन शोधा.',
    ),
    t(
      'A small reading habit can open a very big world.',
      'पढ़ने की छोटी सी आदत एक बड़ी दुनिया खोल सकती है।',
      'वाचनाची छोटीशी सवय मोठे जग उघडू शकते.',
    ),
    t(
      'Your thoughts are part of the story, too.',
      'आपके विचार भी कहानी का हिस्सा हैं।',
      'तुमचे विचारही गोष्टीचा भाग आहेत.',
    ),
    t(
      'Carry one idea with you when you close the book.',
      'किताब बंद करते समय एक विचार साथ रखें।',
      'पुस्तक मिटताना एक विचार सोबत ठेवा.',
    ),
  ];

  const [quoteIndex, setQuoteIndex] = useState(() => Math.floor(Math.random() * quotes.length));
  const motion = useSafeMotion();

  const floatY = useSharedValue(0);
  const tilt = useSharedValue(-1.2);
  const wiggle = useSharedValue(0);
  const spin = useSharedValue(0);

  useEffect(() => {
    if (!motion) {
      floatY.value = 0;
      tilt.value = 0;
      return;
    }
    floatY.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 1950, easing: Easing.inOut(Easing.sin) }),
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
  }, [floatY, motion, tilt]);

  const pipStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }, { rotate: `${tilt.value + wiggle.value}deg` }],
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
      (current) => (current + 1 + Math.floor(Math.random() * (quotes.length - 1))) % quotes.length,
    );
  }

  return (
    <Page>
      <Brand>
        <TactilePress
          onPress={() => continueReading(false)}
          style={[
            ui.row,
            {
              minHeight: 48,
              gap: 7,
              borderWidth: 1,
              borderColor: '#97A38D',
              borderRadius: 25,
              paddingHorizontal: 15,
            },
          ]}
        >
          <UserRound size={17} color={c.forest} />
          <Text style={[ui.label, { fontSize: 15 }]}>
            {t('Sign in', 'लॉग इन करें', 'लॉग इन करा')}
          </Text>
        </TactilePress>
      </Brand>
      <View
        style={{
          flexGrow: 1,
          backgroundColor: c.background,
          justifyContent: 'center',
          gap: compact ? 10 : 18,
        }}
      >
        <Pressable
          style={{ alignSelf: 'center', mixBlendMode: 'multiply' }}
          onPress={nudgePip}
          accessibilityRole="imagebutton"
          accessibilityLabel="Pip the reading owl. Tap to say hello."
        >
          <Animated.View style={pipStyle}>
            <Image
              source={require('../assets/images/reading-nook.jpg')}
              resizeMode="contain"
              style={{ width: mascotSize, height: mascotSize * 0.8 }}
            />
          </Animated.View>
        </Pressable>
        <SectionRise delay={60} style={{ gap: 12 }}>
          <Text
            accessibilityRole="header"
            style={[
              ui.title,
              { fontSize: size, lineHeight: size * 1.2, letterSpacing: -1.6, textAlign: 'center' },
            ]}
          >
            {t('A little reading,', 'थोड़ा पढ़ें,', 'थोडं वाचा,')}
            {'\n'}
            <Text style={ui.italic}>
              {t('a lot of wonder.', 'बहुत कुछ जानें।', 'खूप काही जाणून घ्या.')}
            </Text>
          </Text>
          <Text
            style={[
              ui.small,
              {
                textAlign: 'center',
                fontSize: 16,
                lineHeight: 24,
                maxWidth: 350,
                alignSelf: 'center',
              },
            ]}
          >
            {t(
              'Explore tricky passages, capture your thoughts, and remember more of what you read.',
              'अपने विचार लिखें, पढ़ा हुआ याद रखें और कठिन अंश समझें।',
              'तुमचे विचार लिहा, वाचलेले आठवा आणि कठीण उतारे समजून घ्या.',
            )}
          </Text>
        </SectionRise>
        <SectionRise delay={100}>
          <TactilePress style={ui.button} onPress={() => continueReading(true)}>
            <Text style={[ui.label, { color: c.paper }]}>
              {t('Start reading', 'पढ़ना शुरू करें', 'वाचन सुरू करा')}
            </Text>
            <ArrowRight color={c.paper} size={20} />
          </TactilePress>
        </SectionRise>
      </View>
      <View style={{ alignItems: 'center' }}>
        <AppLanguageButton />
      </View>
      <SectionRise delay={130}>
        <View
          style={[ui.panel, ui.row, { backgroundColor: '#EBEFDF', padding: compact ? 13 : 18 }]}
        >
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={ui.eyebrow}>{t('A thought for today', 'आज का विचार', 'आजचा विचार')}</Text>
            <QuoteReveal quoteKey={quoteIndex}>
              <Text
                accessibilityLiveRegion="polite"
                style={[ui.italic, { fontSize: 16, lineHeight: 23, color: c.ink }]}
              >
                “{quotes[quoteIndex]}”
              </Text>
            </QuoteReveal>
          </View>
          <TactilePress
            accessibilityLabel={t('Get another reading quote', 'दूसरा विचार देखें', 'दुसरा विचार पाहा')}
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: '#97A38D',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onPress={nextQuote}
          >
            <Animated.View style={spinStyle}>
              <RefreshCw size={18} color={c.forest} />
            </Animated.View>
          </TactilePress>
        </View>
      </SectionRise>
    </Page>
  );
}
