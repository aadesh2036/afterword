import { useState } from 'react';
import { Link } from 'expo-router';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react-native';
import { Text, TouchableOpacity, View } from 'react-native';
import { Brand, Button, Field, Heading, Page, palette as c, ui } from './JournalUI';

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
  const [visible, setVisible] = useState(false);
  return (
    <Page>
      <Brand>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back to welcome"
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
        </TouchableOpacity>
      </Brand>
      <View style={{ gap: 8, paddingTop: 10 }}>
        <Heading>{signup ? 'Make room for reading.' : 'Welcome back.'}</Heading>
        <Text style={ui.body}>
          {signup ? 'Create your private book journal.' : 'Sign in to pick up where you left off.'}
        </Text>
      </View>
      <View
        style={{
          backgroundColor: c.mist,
          padding: 4,
          borderRadius: 18,
          flexDirection: 'row',
          gap: 4,
        }}
      >
        {[true, false].map((mode) => (
          <TouchableOpacity
            key={String(mode)}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === signup }}
            onPress={() => {
              if (mode !== signup) {
                setVisible(false);
                switchMode();
              }
            }}
            style={{
              flex: 1,
              minHeight: 48,
              borderRadius: 15,
              backgroundColor: mode === signup ? c.forest : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 8,
            }}
          >
            <Text style={[ui.label, { fontSize: 16, color: mode === signup ? c.paper : c.ink }]}>
              {mode ? 'Create account' : 'Sign in'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={{ gap: 8, marginTop: 4 }}>
        <Text style={ui.label}>Email</Text>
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
        <Text style={ui.label}>Password</Text>
        <View style={{ justifyContent: 'center' }}>
          <Field
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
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
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            style={{ position: 'absolute', right: 2, padding: 14 }}
            onPress={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={21} color={c.ink} /> : <Eye size={21} color={c.ink} />}
          </TouchableOpacity>
        </View>
        <Text style={ui.small}>Use at least 15 characters.</Text>
      </View>
      <Button
        title={signup ? 'Create account' : 'Sign in'}
        onPress={submit}
        icon={<ArrowRight size={21} color={c.paper} />}
      />
      {__DEV__ && (
        <Link href="/smoke" style={[ui.small, { alignSelf: 'center', padding: 12 }]}>
          Device checks
        </Link>
      )}
    </Page>
  );
}
