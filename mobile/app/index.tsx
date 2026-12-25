import * as SecureStore from 'expo-secure-store';
import { UserRound } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, TouchableOpacity, Modal, Text, View } from 'react-native';
import { BookInfo, Brand, Heading, Page, ui, palette as c } from '../components/JournalUI';
import { Dashboard, Navigation, Recall, type Tab } from '../components/JournalHome';
import {
  Account,
  CreateBook,
  EntryDetails,
  JournalEntries,
  LibraryShelf,
} from '../components/LibraryViews';
import { AuthView } from '../components/AuthView';
import { Welcome } from '../components/Welcome';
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
  const [welcome, setWelcome] = useState(true);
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
        if (token) {
          setData(await library(token));
          setSignup(false);
        }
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

  if (welcome) return <Welcome continueReading={() => setWelcome(false)} />;
  if (busy)
    return (
      <Page>
        <Brand />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
          <ActivityIndicator size="large" color={c.forest} />
          <Text accessibilityLiveRegion="polite" style={ui.body}>
            Opening your journal…
          </Text>
        </View>
      </Page>
    );

  if (!data)
    return (
      <AuthView
        signup={signup}
        email={email}
        password={password}
        setEmail={setEmail}
        setPassword={setPassword}
        switchMode={() => setSignup(!signup)}
        submit={submit}
        back={() => setWelcome(true)}
      />
    );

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
          <UserRound color={c.forest} size={26} />
        </TouchableOpacity>
      </Brand>
      {profile ? (
        <Account
          reader={data.reader}
          back={() => setProfile(false)}
          signOut={() =>
            run(async () => {
              await request('/auth/logout', data.token, {}, 'POST');
              await SecureStore.deleteItemAsync(key);
              setTitle('');
              setAuthor('');
              setSelected(undefined);
              go('Home');
              setData(undefined);
            })
          }
        />
      ) : creating ? (
        <CreateBook
          title={title}
          author={author}
          chapters={chapters}
          setTitle={setTitle}
          setAuthor={setAuthor}
          setChapters={setChapters}
          create={() => run(() => choose())}
          cancel={book ? () => setAdding(false) : undefined}
        />
      ) : tab === 'Home' ? (
        <Dashboard book={book} count={data.entries.length} go={go} start={setMode} />
      ) : tab === 'Library' ? (
        <LibraryShelf
          books={data.books}
          current={book}
          add={() => setAdding(true)}
          choose={(id) => run(() => choose(id))}
        />
      ) : tab === 'Recall' ? (
        <>
          <Heading>Recall</Heading>
          <BookInfo book={book} compact />
          <Recall entries={data.entries} reflect={() => setMode('direct')} open={setSelected} />
        </>
      ) : (
        <JournalEntries
          book={book}
          entries={data.entries}
          reflect={() => setMode('direct')}
          open={setSelected}
        />
      )}
      {mode && book && (
        <Reading
          token={data.token}
          book={book}
          guided={mode === 'guided'}
          language={data.reader.language}
          chapters={[
            ...new Set(data.entries.flatMap((entry) => (entry.chapter ? [entry.chapter] : []))),
          ]}
          close={() => setMode(undefined)}
          saved={(entry, language) => {
            setMode(undefined);
            go('Journal');
            setData({
              ...data,
              reader: { ...data.reader, language },
              entries: [entry, ...data.entries.filter((existing) => existing._id !== entry._id)],
            });
          }}
        />
      )}
      {selected && book && (
        <Modal onRequestClose={() => setSelected(undefined)} animationType="fade">
          <Page>
            <EntryDetails
              book={book}
              entry={selected}
              tab={tab}
              back={() => setSelected(undefined)}
            />
          </Page>
        </Modal>
      )}
    </Page>
  );
}
