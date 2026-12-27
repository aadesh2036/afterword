import { AppLanguageProvider } from '../i18n';
import '../global.css';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { theme } from '../constants/theme';

export default function Layout() {
  const [loaded, error] = useFonts({
    [theme.fonts.display]: require('../assets/fonts/Lora_500Medium.ttf'),
    [theme.fonts.italic]: require('../assets/fonts/Lora_500Medium_Italic.ttf'),
    [theme.fonts.prose]: require('../assets/fonts/Lora_400Regular.ttf'),
    [theme.fonts.heading]: require('../assets/fonts/Nunito_700Bold.ttf'),
    [theme.fonts.body]: require('../assets/fonts/Nunito_400Regular.ttf'),
  });
  if (error) throw error;
  if (!loaded) return null;

  return (
    <AppLanguageProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: theme.colors.background },
          headerStyle: { backgroundColor: theme.colors.background },
          headerTintColor: theme.colors.primary,
          headerTitleStyle: { fontFamily: theme.fonts.heading },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Protected guard={__DEV__}>
          <Stack.Screen name="smoke" options={{ title: 'Device checks' }} />
        </Stack.Protected>
      </Stack>
    </AppLanguageProvider>
  );
}
