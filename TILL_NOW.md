# afterword. — project handoff

*a companion for the curious mind*

**Snapshot:** December 25, 2026 · Sarvam AI Year-End Hackathon · Read More Books track

Use this document at the start of a new coding session to recover the product decisions, implementation history and current state. [PRD.md](PRD.md) describes the original product plan. [README.md](README.md) contains the current product preview, installation guide, API contract and network troubleshooting. Where the PRD and this handoff differ, the latest user decisions and actual source code take precedence.

## 1. Product and user intent

afterword. is an AI-powered reading companion for people reading physical books. The idea came from the difficulty of understanding complex passages and vocabulary, forgetting key learnings, and losing useful insights across disconnected AI conversations.

The product cycle is **Read & Understand → Reflect → Recall → Repeat**.

- **Read & Understand:** photograph or paste a passage, discuss interpretations in a preferred language and capture a short personal takeaway.
- **Reflect:** speak or write what stayed with the reader and review the resulting note.
- **Recall:** revisit personally meaningful saved ideas before returning to the book.
- **Repeat:** make reading and remembering easy without turning it into homework.

Each book has its own journal. The reader can choose chapter-based organization or chapter-free entries by date.

### Essential product decisions

- Human-first is the central requirement. Ask what the reader thinks before giving an interpretation. Respect their own ideas, uncertainty, disagreement and personal connections.
- If the reader already understands, allow them to record or type the takeaway directly via Reflect.
- The AI should feel like a warm one-to-one reading companion. It can explore related ideas and answer questions naturally, using the passage as helpful context.
- The user explicitly asked to roll back an earlier overly restrictive grounding prompt. Do not reintroduce a rule requiring every reply to cite the passage or forbidding all outside context.
- The user explicitly removed a fixed three-turn conversation limit. Let the AI recognize understanding, then close naturally. The reader can also finish early or continue when the AI ends too soon.
- Automatically draft a concise first-person reflection at the end of discussion. Use only the reader's statements and any unsent draft. Save only after the reader reviews and approves the text.
- Prioritize the polished reading experience for the hackathon. Keep interactions optional, low-friction and simple.

## 2. Current repository

Workspace on the user's Fedora laptop:

```text
/run/media/aadesh/New Volume D/afterword
```

Git remote is the user's afterword repository on GitHub, branch main. The checkpoint when this handoff was written was `6ddfd0d update readme`. Check current Git status and history at the start of the next session. Preserve the existing repository and user edits. Obtain the user's approval before committing or pushing.

```text
afterword/
├── README.md              Branded overview, screenshots and setup guide
├── PRD.md                 Original product requirements
├── TILL_NOW.md            This handoff
├── docs/
│   ├── branding/          Original SVG logo variants and README lockup
│   └── preview/           Six app preview screenshots
├── mobile/
│   ├── app/               Expo Router layout, main app and device smoke checks
│   ├── components/        Welcome, authentication, journal, reading and voice UI
│   ├── constants/         Brand theme and supported languages
│   ├── hooks/             Audio playback and TTS cache
│   ├── services/          API, live socket, streaming discussion, upload helpers
│   └── assets/            Supplied book mark, Nunito fonts and Pip mascot
└── backend/
    ├── src/               Express, authentication, models and Sarvam integrations
    └── test/api.test.js   Isolated integration tests
```

### Technology

| Layer | Technology |
| --- | --- |
| Mobile | Expo SDK 58 (~58.1.5), React Native 0.88.2, React 19.3, TypeScript, Expo Router |
| UI | NativeWind 4, native StyleSheet-based components, Lucide icons, React Native Reanimated, Animated |
| Native I/O | expo-audio, expo-camera, expo-image-picker, expo-image-manipulator, expo-file-system |
| Client security | expo-secure-store |
| Backend | Node.js 24 LTS, Express 5, Zod, Mongoose 9, Multer, ws |
| Database | MongoDB Atlas (replica set transactions required) |
| Authentication | Argon2id passwords and opaque, revocable bearer sessions |
| Development | npm, Fedora Linux, VS Code, physical Android phone with Expo Go |

No Android Studio, USB connection, prebuild or eject is required for the normal Expo Go workflow.

## 3. Branding and UI

- Application name **afterword.**
- Tagline **a companion for the curious mind**
- Primary Deep Forest `#26372F`, Paper background `#F1EFE6`, Muted Forest secondary text `#536359`.
- Nunito Bold for headings and Nunito Regular for body text. The fonts are bundled with their license.
- The original brand kit was supplied as `/home/aadesh/Downloads/afterword-brand-kit.zip`, with separate SVG/PNG logo uploads. Required assets are already copied into the repository. Prefer the supplied open-book mark and outlined SVG paths.
- Pip is the illustrated owl with glasses holding a book, stored at `mobile/assets/images/reading-owl.png`. The welcome screen has a randomly selected original motivational reading quote, quote refresh and a subtle floating animation.
- The design uses rounded solid-color cards, generous spacing, visible actions, readable labels and dark forest/sage/cream surfaces. Use the existing palette and shared controls. Most button touch targets are at least 48 dp, with primary actions generally 54 dp.
- The original user-supplied interface concept showed a current-book dashboard, understand, reflect and recall screens and bottom navigation. The implemented UI follows that general direction.
- Preserve reduced-motion support, safe areas, permission/error feedback and compact phone layouts.
- README screenshots are simulated mobile previews of the implemented screens, using illustrative reading data and mock AI responses.

## 4. Implemented app experience

### Onboarding and accounts

The initial welcome screen shows Pip and a quote, then opens sign-in/sign-up. Account forms have explicit mode switching, visible submit buttons, password visibility and validation. The password minimum is 15 characters. A development-only Device checks route exercises camera, audio, gallery and backend health.

The app restores a secure session where available. Account view supports signing out. The backend already implements secure password storage and bearer authentication, so future features should use the existing session token and ownership checks.

### Books and navigation

Home prominently displays the current book, number of saved reflections, book switching and three actions. Bottom navigation offers Home, Library, Journal and Recall. Create Book supports title, optional author, and chapter/date grouping. Journal entries can be opened to see saved notes, original reader words and passage. Chapter names can be reused from prior entries or supplied when saving.

### Read & Understand (current main feature)

1. Choose a book, open Read & Understand.
2. Select printed language and photograph pages, select from the gallery (up to five total) or paste text. Images are compressed to JPEG and capped at 4 MB per upload. Extract text using Document AI, then correct the passage manually.
3. Tap Use this passage. Choose conversation language independently of printed language using the searchable language picker.
4. The companion begins by asking what the passage means to the reader.
5. Send text, a recorded voice message (up to 28 seconds), or start Live for hands-free discussion.
6. Conversational responses stream into the chat. Each response uses the passage and the eight most recent reader/assistant exchanges. The full set of reader turns remains available locally for the reflection. The conversation itself is not persisted as a separate chat record.
7. When the AI recognizes that the reader understands, it gives a closing thought and the app drafts a short reflection. Finish early, Keep discussing, and Use my words provide manual control.
8. Review the note, edit it, optionally select or name a chapter, then save. The entry includes the passage, the reader's original words and the approved note. The UI caps the reviewed note at 800 characters.

The AI completion protocol is described below. There is no fixed number of turns. The total reader input currently has a 12,000-character limit, and the passage limit is 20,000 characters.

### Live conversation

Tap Live, grant permission and wait for Listening. The app streams mono 16-bit PCM at 16 kHz through the authenticated backend WebSocket to Saaras. The app displays partial captions, automatically detects the end of an utterance using Sarvam VAD, sends the final transcript to the chat model and plays the spoken reply through Bulbul in supported languages. The mic stops during AI playback to avoid feedback and restarts afterward. Interrupt allows the reader to take the next turn early. End requests the reflection early. Back exits live mode into chat. Backgrounding the app cancels live mode. Silence for about 20 seconds stops listening. Text/voice message fallback is available, and partial text can be recovered for retry.

The live UI has a waveform driven by actual microphone samples, and playback samples when device-supported. Green indicates listening and terracotta indicates speaking. The animation respects reduced motion.

### Reflect

A direct, chapter/date journal flow for readers who already know what they want to capture. Type or record up to 28 seconds per clip, transcribe, edit and append further clips if needed. Review the reader's text and save it. Direct Reflect currently uses the reader's text for the reviewed note; the discussion-based AI reflection drafting is in Read & Understand.

### Recall

Basic reveal-based review works for existing saved entries in the selected book. The reader sees the source passage or recall prompt and can reveal the saved reflection. Previous/next navigation supports revisiting entries. This is the current foundation for knowledge retention. Personalized AI recall questions, vocabulary flashcards, audio recaps and active spaced-repetition scheduling remain future work.

## 5. Sarvam integrations

The user's API key is already configured locally in the backend environment, and credits were limited during development. Avoid unnecessary live calls. Prefer mocks for routine validation and use real API calls sparingly.

| Sarvam product | Integration | Usage |
| --- | --- | --- |
| Sarvam 105B | `sarvam-105b-conversations`, POST `/v2/chat/completions` | Contextual chat and concise first-person reflection |
| Token Factory | LLM inference for Sarvam 105B | Hackathon submission product |
| Saaras | `saaras:v4`, POST `/speech-to-text` | M4A clip transcription |
| Saaras real-time | `saaras:v4`, `wss://api.sarvam.ai/speech-to-text-realtime/ws` | Live PCM transcription, partials and final utterances |
| Bulbul | `bulbul:v4-flash`, POST `/text-to-speech` | Conversational spoken replies and prompt playback |
| Document AI | POST `/doc-ai/v1/job/parse`, status polling and results | Ordered passage text from photographed pages |

**Hackathon product selection:** Sarvam 105B, Token Factory, Saaras, Bulbul, Document AI. Saaras real-time is the same Saaras product. Dictate has not been integrated. Neither Voice Agents nor standalone Sarvam Translate/Mayura has been integrated.

Official documentation references:

- [Sarvam API index](https://docs.sarvam.ai/)
- [Document AI parse](https://docs.sarvam.ai/api-reference/doc-ai/job/parse)
- [Speech transcription](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe)
- [Real-time transcription](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe/realtime/ws)
- [Text-to-speech](https://docs.sarvam.ai/api-reference/text-to-speech/convert)
- [Voice catalog](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices)

Consult official docs before changing model names, payloads or language support.

### Languages and speech quality

Both mobile and server define the 23 supported language codes. Keep `mobile/constants/languages.ts` and `backend/src/languages.js` in sync.

Bulbul supports spoken replies in Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. Also available for scan/transcription and text replies are Assamese, Bodo, Dogri, Kashmiri, Konkani, Maithili, Manipuri, Nepali, Sanskrit, Santali, Sindhi and Urdu. The picker shows local language names and speaker icons. For languages with written replies only, Live displays the text and offers My turn.

Odia uses `od-IN` for standard transcription/TTS and `or-IN` for real-time transcription. The Odia speaker IDs also use the `or` tag.

The original default Bulbul voice sounded slow and unnatural to the user. The implementation selects language-specific conversational/companion voices, uses temperature 0.35, preprocessing, 24 kHz WAV and adjustable pace of 1×, 1.1× (default), or 1.25×. Replies are short in voice mode. Each message has a replay control where spoken output is supported. Audio is cached by text, language and pace during the entry to reduce credits.

## 6. Important implementation details

### Mobile files

| File | Responsibility |
| --- | --- |
| `app/index.tsx` | App state, authentication, loading books/entries, tabs and reading modal |
| `components/Reading.tsx` | Passage capture, clip transcription, typed/live chat, reflection drafting, review and save |
| `components/LiveTalk.tsx` | Live conversation lifecycle, permissions, automatic listening/playback turns, interruption and cancellation |
| `services/live.ts` | Authenticated socket, PCM input, partial/final transcript messages |
| `components/VoiceWave.tsx` | Volume-responsive waveform of mic/audio |
| `hooks/useSpeech.ts` | Audio player, native playback completion, voice request, pace and temporary file cache |
| `services/journal.ts` | API calls, pagination, types, abortable streamed discussion parsing |
| `services/upload.ts` | Binary multipart upload body construction for Expo Go |
| `services/api.ts` | API base URL, trusted LAN HTTP policy and authenticated WebSocket URL |
| `components/LanguagePicker.tsx` | Searchable language dropdown |
| `components/JournalHome.tsx` | Dashboard, bottom navigation and basic recall |
| `components/LibraryViews.tsx` | Library, create book, journal entries, account and entry detail |
| `components/JournalUI.tsx` | Shared controls, palette, motion and responsive page |
| `components/Welcome.tsx`, `AuthView.tsx` | Onboarding and account access |
| `constants/theme.ts`, `constants/languages.ts` | Brand and language configuration |

### Backend files and API

- `src/server.js` connects to Atlas, verifies transaction topology, creates indexes, starts Express and attaches the WebSocket server.
- `src/app.js` creates Express, checks HTTP/HTTPS transport, validates inputs, authenticates private routes and implements books/profile/items.
- `src/auth.js` handles registration, login, session lookup and revocation.
- `src/models.js` owns the Mongoose schemas and indexes.
- `src/reading.js` implements Sarvam parse, transcribe, speak and discuss. It holds the active conversational and reflection system prompts.
- `src/live.js` authenticates WebSocket upgrades, handles one utterance per connection, relays PCM and captions with limits and closes upstream when the client disconnects.
- `src/languages.js` holds language names and Bulbul speaker mappings.

HTTP routes include `/health`, `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/logout-all`, `/me`, `/books`, `/books/:book/items` and item detail/edit/delete. AI routes are `POST /reading/parse`, `/reading/transcribe`, `/reading/speak` and `/reading/discuss`. Socket path is `/reading/live/:language`. All private routes require a bearer token.

### Automatic conversation completion

The backend asks the conversational model to respond naturally and decide when understanding seems clear, irrespective of turn count. If appropriate, it prefixes its closing reply with the exact marker `[[UNDERSTOOD]]`. The server strips that leading control marker, including when it arrives across streamed tokens, and sends NDJSON deltas followed by `{"done":true,"understood":true}`. Normal ongoing replies end with `understood:false`. The marker should never appear in the UI or audio.

`streamDiscussion` returns `{ assistant, last }`. `Reading.tsx` records the final exchange and requests a draft only after the last reader turn is available and live playback has ended or been interrupted. For drafting, call the same discuss route with action `polish` and concatenate reader messages plus any unsent thought. The assistant's interpretations are excluded from the input. The separate writer prompt preserves uncertainty and the reader's voice in up to 60 words. Review remains mandatory before persistence.

The entire chat is held in screen state, so use the existing state lifecycle when extending these flows. Closing based on understanding is a model judgment and must be tested with varied real conversations.

### MongoDB models and security

| Model | Main fields and purpose |
| --- | --- |
| Reader | Unique lowercased email, private password hash, preferred language, currentBook |
| Session | Reader owner, unique SHA-256 token digest, seven-day absolute expiry and TTL |
| Book | Immutable owner, title, author, organization (date/chapter), hidden revision |
| Item | Immutable owner/book/clientId/kind, original words, language, optional chapter/page/passage/word, approved content, optional recall prompt, dueOn and stage |

Supported item kinds are quote, vocabulary, insight and reflection. The current mobile reading flow saves reflection items. Fields for explanation, example, translation, note, learning and personalInsight exist in the approved subdocument. The prompt and scheduling fields provide groundwork for later Recall.

Ownership is checked on server-side queries, not trusted from the mobile payload. Writes use Zod schemas, immutable identifiers and parent contention/transactions. Book removal cascades child removal and clears the active book. Client-generated UUIDs make retries idempotent. Item edits use optimistic concurrency and reset any obsolete recall metadata. Credentials are hashed using Argon2id. Session tokens are opaque random values stored on the client via SecureStore; only digests are persisted in MongoDB. Login and AI routes are rate-limited.

## 7. Run locally on Fedora and physical Android

Node 24 LTS and npm are expected. Run `npm ci` in both backend and mobile if dependencies are missing. Existing local environment files should be preserved.

Backend `backend/.env` variable names:

```ini
MONGODB_URI=<MongoDB Atlas connection string>
SARVAM_API_KEY=<server-side Sarvam key>
PORT=3000
ALLOW_LAN_HTTP=true
```

Optional `MONGODB_DB` overrides the default `afterword` database. Never put either provider secret into the mobile app, README, handoff or Git. They are already configured locally by the user. Environment examples and Git ignore rules are tracked.

Mobile `mobile/.env`:

```ini
EXPO_PUBLIC_API_URL=http://YOUR_LAPTOP_IP:3000
EXPO_PUBLIC_ALLOW_LAN_HTTP=true
```

Replace the placeholder with the current Wi-Fi IPv4 address, obtained with `ip -4 -brief address show up`. It was previously 192.168.1.35, but may change. The app needs the laptop IP instead of localhost on a phone. Use a trusted Wi-Fi network and put the laptop and phone on the same network.

Terminal 1 (from repository root):

```bash
cd backend
npm run dev
```

Terminal 2:

```bash
cd mobile
npm start -- --clear
```

Scan the QR code using the matching Expo Go SDK. npm start launches Expo Go without USB. Restart/reload after backend or mobile changes. The user previously encountered stale code because Expo Go had not reloaded.

Check `/health` at the laptop LAN URL and Metro's `/status` from the phone browser. Default ports are 3000 and 8081. If the phone cannot reach one, check VPN/client isolation, IP, and Fedora firewalld's active Wi-Fi zone. See README for the exact temporary firewall commands. If using a deployed API, set an HTTPS URL, disable the LAN flags and ensure the reverse proxy forwards WebSocket upgrades and Authorization. The backend always requires HTTPS for production private routes. LAN cleartext is an explicit trusted-network development setting.

## 8. Past issues and fixes to retain

| Symptom | Cause/fix |
| --- | --- |
| Invisible sign-up button and poor layouts | Redesigned the native UI with visible styled controls, clear form modes, compact layouts and sticky primary actions. |
| Unsupported FormDataPart when parsing pages | Expo Go rejected URI-backed multipart parts. Implemented binary multipart construction in `services/upload.ts`; keep it for image and M4A uploads. User confirmed it worked after reloading. |
| Sarvam could not complete polish/follow-up | Original reasoning-heavy request hit token limits. Switched to `sarvam-105b-conversations`, checked completion status, provided actionable errors and streamed the reply. |
| Voice reply sounded slow/drunk | Explicit conversational Bulbul personas and adjustable pace, preprocessing, steadier temperature and short voice turns. |
| USB-only workflow | Standard npm start now launches Expo Go with LAN HTTP API configuration. |
| Fixed conversation endpoint | Replaced the three-turn rule with the model's understanding-based closing signal. |
| Overly restrictive conversation | Restored warm, flexible discussion with gentle grounding. |

## 9. Verification performed and limits

During earlier sessions the user confirmed page extraction and the original corrected discussion/polish worked after reloading. MongoDB Atlas startup and LAN health were checked against the configured backend and returned ready. The real Sarvam real-time WebSocket handshake returned `session.begin` without audio payload. The following are historical validation results and should be rerun after new implementation changes.

- Backend suite passed 10/10 tests, using a temporary replica set and mocked REST/WS Sarvam providers. Includes authentication/revocation, ownership, idempotent writes, HTTPS/LAN policy, throttling, multilingual voice settings, streamed control markers and live PCM relay.
- Mobile TypeScript and ESLint passed after the adaptive completion change.
- Android Expo/Hermes exports passed during the prior live voice/reflection iterations. After the latest adaptive completion change, TypeScript, lint and simulated UI flows were checked. Run export again when bundling future changes.
- Expo Doctor previously passed 20/20 before subsequent feature updates.
- Browser-based simulated mobile previews tested onboarding, language switching, voice/typed chat, interruption, early finish, automatic reflection, five-turn completion, resume/continue, saving, recall and multiple screen sizes. These previews used mocks and do not prove physical microphone/speaker behavior.
- The current README previews were refreshed from simulated app screens. Their SVG sources and image paths were validated.

Recommended commands:

```bash
cd backend
npm test
```

```bash
cd mobile
npm run typecheck
npm run lint
npx expo install --check
npx expo-doctor@latest
npx expo export --platform android
```

The backend tests require local sockets and a disposable MongoDB replica-set binary. They do not need real Atlas credentials or Sarvam credits. A sandbox may require approval to bind local ports.

Still requiring physical-device verification: camera and gallery after allowing/denying permissions, real live mic and playback latency, pronunciation and pace, native waveform on supported devices, model understanding-based stop judgment (including cases where it stops too early), all non-English voices and scripts, network interruption, and end-to-end save/reopen persistence for the newest flow.

## 10. Remaining product work

The PRD contains wider ambitions. Use it as the backlog, and confirm the next priority with the user. The current focus is the Read & Understand feature and its hackathon demo polish.

- Test real speech naturalness and multilingual behavior. Tune prompt or voices if needed with minimal credit usage.
- Improve the direct Reflect feature with optional structured AI drafting, where requested.
- Build personalized Recall questions, vocabulary saving/flashcards, self-rating, spaced repetition and audio recaps from approved notes. The current recall screen is basic reveal-based browsing and the database has preparatory fields.
- Separate dedicated vocabulary and quote capture, pronunciation, and richer saved-item management remain areas to implement or verify. Model/API fields alone do not establish an implemented user-facing feature.
- Account recovery, email verification, production deployment, distributed throttling and durable cross-device synchronization remain future work. The project currently targets the hackathon demo.

## 11. Collaboration preferences for the next session

The user values implementation and direct fixes, followed by concise instructions for testing. They strongly prefer Expo Go on a physical Android phone, UI controls that are easy to find, and the established brand. Prefer using the local code and actual project state over making assumptions from the early PRD. Do not replace the existing working AI stack, introduce fixed turn limits, or change the human-first product approach without a request. Preserve their environment files, private credentials and existing Git repository. Use agents only when requested, and keep live provider usage economical.

