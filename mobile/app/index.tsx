import { Link } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import {
  ArrowRight,
  BookPlus,
  CalendarDays,
  ChevronRight,
  Eye,
  EyeOff,
  List,
  LogOut,
  Mic,
  UserRound,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, TouchableOpacity, Modal, Text, View } from 'react-native';
import {
  BookInfo,
  Brand,
  Button,
  Copy,
  Field,
  Heading,
  Page,
  ui,
  palette as c,
} from '../components/JournalUI';
import { Dashboard, Navigation, Recall, type Tab } from '../components/JournalHome';
import { Reading } from '../components/Reading';
import { ApiError, list, request, type Book, type Entry, type Reader } from '../services/journal';

const key = 'afterword.session';
type Library = { token: string; books: Book[]; reader: Reader; book?: Book; entries: Entry[] };

async function library(token: string): Promise<Library> {
  const [reader, books] = await Promise.all([
    request<Reader>('/me', token),
    list<Book>('/books', token),
  ]);
  const book = books.find((b) => b._id === reader.currentBook) ?? books[0];
  const entries = book
    ? await list<Entry>('/books/' + book._id + '/items?kind=reflection', token)
    : [];
  return { token, reader, books, book, entries };
}

export default function Home() {
  const [data, setData] = useState<Library>();
  const [busy, setBusy] = useState(true);
  const [signup, setSignup] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tab, setTab] = useState<Tab>('Home');
  const [adding, setAdding] = useState(false);
  const [visible, setVisible] = useState(false);
  const [profile, setProfile] = useState(false);
  function go(next: Tab) {
    setTab(next);
    setAdding(false);
    setProfile(false);
  }
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [chapters, setChapters] = useState(false);
  const [mode, setMode] = useState<'direct' | 'guided'>();
  const [selected, setSelected] = useState<Entry>();
  const book = data?.book;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await SecureStore.deleteItemAsync(key);
        setData(undefined);
      }
      Alert.alert('Journal', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    SecureStore.getItemAsync(key)
      .then(async (token) => {
        if (token) setData(await library(token));
      })
      .catch(async (error) => {
        if (error instanceof ApiError && error.status === 401)
          await SecureStore.deleteItemAsync(key);
        else Alert.alert('Could not open journal', error.message);
      })
      .finally(() => setBusy(false));
  }, []);

  async function enter() {
    const credentials = { email: email.trim(), password };
    if (signup) await request('/auth/register', '', credentials);
    const { token } = await request<{ token: string }>('/auth/login', '', credentials);
    setPassword('');
    setSignup(false);
    setVisible(false);
    await SecureStore.setItemAsync(key, token);
    setData(await library(token));
  }

  async function choose(id?: string) {
    if (!data) return;
    if (!id && !title.trim()) return Alert.alert('Enter a book title');
    if (id) await request('/me', data.token, { currentBook: id }, 'PATCH');
    else
      await request('/books', data.token, {
        title,
        author: author.trim() || undefined,
        organization: chapters ? 'chapter' : 'date',
      });
    setTitle('');
    setAuthor('');
    go('Home');
    setData(await library(data.token));
  }

  function submit() {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      Alert.alert('Check your email', 'Enter a valid email address.');
      return;
    }
    if (password.length < 15) {
      Alert.alert('Check your password', 'Use at least 15 characters.');
      return;
    }
    void run(enter);
  }

  if (busy)
    return (
      <Page>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={c.forest} />
        </View>
      </Page>
    );
  if (!data)
    return (
      <Page>
        <Brand />
        <View style={{ gap: 6, marginTop: 12 }}>
          <Heading>{signup ? 'Start your reading journal' : 'Welcome back'}</Heading>
          <Text style={ui.small}>a companion for the curious mind</Text>
        </View>
        <View style={{ gap: 8 }}>
          <Text style={ui.label}>Email</Text>
          <Field
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
        </View>
        <View style={{ gap: 8 }}>
          <Text style={ui.label}>Password</Text>
          <View style={{ justifyContent: 'center' }}>
            <Field
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              secureTextEntry={!visible}
              style={{ paddingRight: 55 }}
              autoComplete={signup ? 'new-password' : 'current-password'}
              maxLength={256}
              returnKeyType="done"
              onSubmitEditing={submit}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={visible ? 'Hide password' : 'Show password'}
              style={{ position: 'absolute', right: 2, padding: 14 }}
              onPress={() => setVisible(!visible)}
            >
              {visible ? <EyeOff color={c.ink} /> : <Eye color={c.ink} />}
            </TouchableOpacity>
          </View>
          <Text style={ui.small}>Use at least 15 characters.</Text>
        </View>
        <Button
          title={signup ? 'Create account' : 'Sign in'}
          icon={<ArrowRight color={c.paper} />}
          onPress={submit}
        />
        <Button
          light
          title={signup ? 'Sign in instead' : 'Create an account'}
          onPress={() => {
            setVisible(false);
            setSignup(!signup);
          }}
        />
        {__DEV__ && (
          <Link href="/smoke" style={[ui.small, { textAlign: 'center', padding: 10 }]}>
            Device checks
          </Link>
        )}
      </Page>
    );

  const groups = new Map<string, Entry[]>();
  for (const entry of data.entries) {
    const label =
      entry.chapter ||
      new Date(entry.createdAt).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    groups.set(label, [...(groups.get(label) ?? []), entry]);
  }
  const creating = adding || !book;
  return (
    <Page
      key={profile ? 'profile' : creating ? 'create' : tab}
      footer={book && !profile && !adding ? <Navigation tab={tab} go={go} /> : undefined}
    >
      <Brand>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Profile"
          onPress={() => setProfile(!profile)}
          style={{
            width: 48,
            height: 48,
            backgroundColor: c.sage,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <UserRound color={c.forest} size={27} />
        </TouchableOpacity>
      </Brand>
      {profile ? (
        <>
          <Heading>Account</Heading>
          <Copy>{data.reader.email}</Copy>
          <Button light title="Back" onPress={() => setProfile(false)} />
          <Button
            icon={<LogOut color={c.paper} />}
            title="Sign out"
            onPress={() =>
              run(async () => {
                await request('/auth/logout', data.token, {}, 'POST');
                await SecureStore.deleteItemAsync(key);
                setTitle('');
                setAuthor('');
                go('Home');
                setData(undefined);
              })
            }
          />
        </>
      ) : creating ? (
        <>
          <Heading>Start a book journal</Heading>
          <Field placeholder="Book title" value={title} maxLength={300} onChangeText={setTitle} />
          <Field
            placeholder="Author (optional)"
            value={author}
            maxLength={200}
            onChangeText={setAuthor}
          />
          <Text style={ui.label}>Group entries by</Text>
          <View style={ui.row}>
            <View style={{ flex: 1 }}>
              <Button
                light={chapters}
                title="Date"
                icon={<CalendarDays size={19} color={chapters ? c.ink : c.paper} />}
                onPress={() => setChapters(false)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                light={!chapters}
                title="Chapter"
                icon={<List size={19} color={chapters ? c.paper : c.ink} />}
                onPress={() => setChapters(true)}
              />
            </View>
          </View>
          <Button
            title="Create journal"
            icon={<BookPlus color={c.paper} />}
            onPress={() => run(() => choose())}
          />
          {book && <Button light title="Cancel" onPress={() => setAdding(false)} />}
        </>
      ) : tab === 'Home' ? (
        <Dashboard book={book} count={data.entries.length} go={go} start={setMode} />
      ) : tab === 'Library' ? (
        <>
          <Heading>Library</Heading>
          <Button
            icon={<BookPlus color={c.paper} />}
            title="Add a book"
            onPress={() => setAdding(true)}
          />
          {data.books.map((b) => (
            <TouchableOpacity
              accessibilityRole="button"
              key={b._id}
              onPress={() => run(() => choose(b._id))}
              style={[ui.panel, b._id === book._id && { backgroundColor: c.mist }]}
            >
              <BookInfo compact book={b}>
                {b._id === book._id && <Text style={ui.small}>Currently reading</Text>}
              </BookInfo>
            </TouchableOpacity>
          ))}
        </>
      ) : (
        <>
          <Heading>{tab}</Heading>
          <BookInfo book={book} compact />
          {tab === 'Recall' ? (
            <Recall entries={data.entries} reflect={() => setMode('direct')} open={setSelected} />
          ) : (
            <>
              <Button
                title="New reflection"
                icon={<Mic color={c.paper} />}
                onPress={() => setMode('direct')}
              />
              {!groups.size && <Copy>Your first reflection will appear here.</Copy>}
              {[...groups].map(([label, entries]) => (
                <View key={label} style={{ gap: 10 }}>
                  <Text style={ui.label}>{label}</Text>
                  {entries.map((entry) => (
                    <TouchableOpacity
                      accessibilityRole="button"
                      key={entry._id}
                      onPress={() => setSelected(entry)}
                      style={[ui.panel, ui.row]}
                    >
                      <Text style={[ui.body, { flex: 1 }]} numberOfLines={4}>
                        {entry.approved?.note || entry.original}
                      </Text>
                      <ChevronRight color={c.ink} />
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </>
          )}
        </>
      )}
      {mode && book && (
        <Reading
          token={data.token}
          book={book}
          guided={mode === 'guided'}
          language={data.reader.language}
          chapters={[...new Set(data.entries.flatMap((e) => (e.chapter ? [e.chapter] : [])))]}
          close={() => setMode(undefined)}
          saved={(entry, language) => {
            setMode(undefined);
            go('Journal');
            setData({
              ...data,
              reader: { ...data.reader, language },
              entries: [entry, ...data.entries.filter((e) => e._id !== entry._id)],
            });
          }}
        />
      )}
      {selected && book && (
        <Modal onRequestClose={() => setSelected(undefined)}>
          <Page>
            <Button light title={'Back to ' + tab} onPress={() => setSelected(undefined)} />
            <Heading>{selected.chapter || book.title}</Heading>
            <Text style={ui.small}>{new Date(selected.createdAt).toLocaleString()}</Text>
            {!!selected.approved?.note && (
              <View style={[ui.panel, { backgroundColor: c.mist }]}>
                <Text style={ui.label}>Short note</Text>
                <Copy>{selected.approved.note}</Copy>
              </View>
            )}
            <Text style={ui.label}>My words</Text>
            <Copy>{selected.original}</Copy>
            {!!selected.passage && (
              <>
                <Text style={ui.label}>Passage</Text>
                <Copy>{selected.passage}</Copy>
              </>
            )}
          </Page>
        </Modal>
      )}
    </Page>
  );
}
