import {
  ArrowLeft,
  Check,
  ChevronRight,
  Flame,
  LogOut,
  Mail,
  KeyRound,
  Trash2,
} from 'lucide-react-native';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { useAccount, type AccountProps } from '../shared/account';
import { AppLanguageButton, useAppLanguage } from '../i18n';
import { request, type Reader } from '../services/journal';
import { Button, Field, Heading, palette as c, ui } from './JournalUI';
import { AnimatedMeter, SectionRise, TactilePress } from './Motion';

export function Account(props: AccountProps<Reader>) {
  const { t, locale } = useAppLanguage();
  const a = useAccount(props, request, t);
  const { labels: l, stats, action, busy } = a;
  const { reader, back, exit } = props;
  const goal = reader.weeklyGoal ?? 4;
  const identity = reader.name || reader.email.split('@')[0];
  const message = a.error ? (
    <Text accessibilityRole="alert" style={[ui.small, { color: '#933625' }]}>
      {a.error}
    </Text>
  ) : null;
  const security = [
    ['email', Mail],
    ['password', KeyRound],
    ['delete', Trash2],
  ] as const;
  function save() {
    if (action === 'delete') {
      Alert.alert(l.delete, l.warning, [
        { text: l.cancel, style: 'cancel' },
        { text: l.delete, style: 'destructive', onPress: () => void a.save() },
      ]);
    } else void a.save();
  }
  return (
    <>
      <View style={ui.row}>
        <TactilePress
          accessibilityLabel={t('Back', 'वापस', 'मागे')}
          onPress={back}
          style={{ padding: 11, backgroundColor: c.mist, borderRadius: 24 }}
        >
          <ArrowLeft color={c.ink} size={22} />
        </TactilePress>
        <Heading>{t('Account', 'खाता', 'खाते')}</Heading>
      </View>
      <SectionRise style={[ui.panel, { backgroundColor: c.forest, borderRadius: 26, gap: 14 }]}>
        <View style={ui.row}>
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 24,
              backgroundColor: '#F7D69F',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={ui.label}>{Array.from(identity)[0]?.toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[ui.label, { color: c.paper, fontSize: 20 }]}>{identity}</Text>
            <Text style={[ui.small, { color: c.mist }]}>{reader.email}</Text>
          </View>
        </View>
        {stats ? (
          <>
            <View style={ui.row}>
              <Flame color="#F7CD89" size={28} />
              <Text style={[ui.label, { fontSize: 42, color: c.paper }]}>{stats.streak}</Text>
              <Text style={[ui.label, { color: c.paper, flex: 1 }]}>{l.streak}</Text>
            </View>
            <Text style={[ui.small, { color: c.mist }]}>{a.hint}</Text>
            <View style={[ui.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
              <Text style={[ui.small, { color: c.paper }]}>{l.week}</Text>
              <Text style={[ui.small, { color: c.paper }]}>{a.goalLabel}</Text>
            </View>
            <AnimatedMeter progress={stats.active / goal} color="#F7CD89" trackColor="#50705E" />
            <View style={[ui.row, { gap: 2 }]}>
              {stats.week.map(({ date, count }, i) => (
                <View
                  key={date.getTime()}
                  accessible
                  accessibilityLabel={
                    date.toLocaleDateString(locale) + ' · ' + count + ' ' + l.reflections
                  }
                  style={{ flex: 1, alignItems: 'center', gap: 6 }}
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[ui.small, { color: c.mist, fontSize: 12 }]}
                  >
                    {date.toLocaleDateString(locale, { weekday: 'short' })}
                  </Text>
                  <View
                    style={{
                      height: 30,
                      width: 30,
                      borderRadius: 15,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: count ? '#CDE4AD' : '#385F4E',
                      borderWidth: i === 6 ? 1.5 : 0,
                      borderColor: '#F7CD89',
                    }}
                  >
                    {count ? (
                      <Check size={16} color={c.forest} />
                    ) : (
                      <Text style={[ui.small, { color: c.paper }]}>{date.getDate()}</Text>
                    )}
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : a.failed ? (
          <Button light title={l.retry} onPress={a.retry} />
        ) : (
          <ActivityIndicator color={c.paper} />
        )}
      </SectionRise>
      {stats && (
        <SectionRise
          delay={35}
          style={[ui.panel, ui.row, { alignItems: 'flex-start', gap: 4, paddingHorizontal: 8 }]}
        >
          {[
            [stats.best, l.best],
            [stats.total, l.reflections],
            [stats.words, l.words],
          ].map(([n, label]) => (
            <View key={label} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={[ui.label, { fontSize: 24 }]}>{n}</Text>
              <Text style={[ui.small, { textAlign: 'center', fontSize: 13 }]}>{label}</Text>
            </View>
          ))}
        </SectionRise>
      )}
      <SectionRise delay={65} style={ui.panel}>
        <Text style={[ui.label, { fontSize: 20 }]}>{l.settings}</Text>
        <Text style={ui.small}>{l.name}</Text>
        <Field
          accessibilityLabel={l.name}
          value={a.name}
          maxLength={60}
          editable={!busy && !action}
          onChangeText={a.setName}
        />
        <Text style={ui.small}>{l.goal}</Text>
        <View style={[ui.row, { gap: 4 }]}>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <TactilePress
              key={n}
              disabled={busy || !!action}
              accessibilityState={{ selected: n === a.goal }}
              onPress={() => a.setGoal(n)}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: a.goal === n ? c.forest : c.mist,
              }}
            >
              <Text style={[ui.label, { color: a.goal === n ? c.paper : c.ink }]}>{n}</Text>
            </TactilePress>
          ))}
        </View>
        {!action && message}
        <Button
          title={busy && !action ? '…' : a.saved && !a.changed ? l.saved : l.save}
          disabled={busy || !a.changed || !!action}
          onPress={save}
        />
        <AppLanguageButton />
      </SectionRise>
      <SectionRise delay={90} style={ui.panel}>
        <Text style={[ui.label, { fontSize: 20 }]}>{l.security}</Text>
        {!action ? (
          security.map(([key, Icon]) => (
            <TactilePress
              key={key}
              disabled={busy}
              style={[ui.row, { minHeight: 48 }]}
              onPress={() => a.switchAction(key)}
            >
              <Icon size={19} color={c.forest} />
              <Text style={[ui.label, { flex: 1 }]}>{l[key]}</Text>
              <ChevronRight size={17} color={c.forest} />
            </TactilePress>
          ))
        ) : (
          <>
            <Text style={ui.label}>{l[action]}</Text>
            <Text style={ui.small}>{action === 'delete' ? l.warning : l.signIn}</Text>
            <Field
              secureTextEntry
              autoComplete="current-password"
              maxLength={256}
              placeholder={l.current}
              value={a.current}
              onChangeText={a.setCurrent}
            />
            {action !== 'delete' && (
              <>
                <Text style={ui.small}>{l.next}</Text>
                <Field
                  autoCapitalize="none"
                  autoCorrect={false}
                  accessibilityLabel={l.next}
                  secureTextEntry={action === 'password'}
                  autoComplete={action === 'email' ? 'email' : 'new-password'}
                  keyboardType={action === 'email' ? 'email-address' : 'default'}
                  maxLength={action === 'email' ? 254 : 256}
                  value={a.value}
                  onChangeText={a.setValue}
                />
              </>
            )}
            {action === 'password' && (
              <Field
                secureTextEntry
                placeholder={l.repeat}
                maxLength={256}
                value={a.repeat}
                onChangeText={a.setRepeat}
              />
            )}
            {message}
            <Button disabled={busy || !a.current} title={busy ? '…' : l[action]} onPress={save} />
            <Button light disabled={busy} title={l.cancel} onPress={() => a.switchAction()} />
          </>
        )}
      </SectionRise>
      <Button
        light
        disabled={busy}
        title={t('Sign out', 'लॉग आउट करें', 'लॉग आउट करा')}
        icon={<LogOut size={18} color={c.forest} />}
        onPress={() => void exit(false)}
      />
    </>
  );
}
