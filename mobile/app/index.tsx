import { Link } from 'expo-router';
import { Image, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../constants/theme';

export default function Welcome() {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View className="flex-1 items-center justify-center px-5">
        <Image source={require('../assets/images/afterword-icon.png')} className="h-24 w-24" />
        <Text accessibilityRole="header" className="font-heading text-[48px] text-primary">
          {theme.name}
        </Text>
        <Text className="text-center font-body text-base text-secondary">{theme.tagline}</Text>
      </View>
      {__DEV__ && (
        <Link href="/smoke" className="self-center p-4 font-heading text-secondary underline">
          Device checks
        </Link>
      )}
    </SafeAreaView>
  );
}
