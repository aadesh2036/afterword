# afterword. — project handoff

*a companion for the curious mind*

**Updated December 29, 2026** · Sarvam AI Year-End Hackathon · Read More Books track

Use this handoff to recover the product decisions, implementation, deployment and recent verification at the beginning of a coding session. The [PRD](PRD.md) is the original product plan. The latest user instructions and actual source code take precedence. The [README](README.md) is the public overview and setup guide. It includes the latest interface previews and feature SVG icons.

## December 29 local changes

The previous deployment described below predates these changes. Deploy the updated API before releasing the clients. No new environment variables, paid model calls or dependencies are needed.

- Both clients now have an Account tab with name, app language, weekly reflection goal, progress and sign-in controls. Email and password changes require the current password and end the active session. Confirmed deletion removes the reader, sessions, books, entries, connections and personal word library in a transaction. The shared vocabulary cache and provider usage accounting remain separate.
- A streak counts distinct local days with at least one saved reflection across all books. Yesterday's streak stays active until today ends. Removing the last reflection on a date removes that day. The default goal is four active days in a rolling seven-day window.
- Digital Brain opens from Home and Journal. Each reflection has a node, including reflections awaiting analysis. Edges come from existing, undismissed Connections. The graph projects up to 48 nodes at once. Search, previous/next navigation and the complete Markdown export cover the full paginated collection. A thread includes one idea and its direct connections. Briefs distinguish AI summaries from reflection excerpts of up to 450 characters. Mobile also offers text sharing.
- Shared code for the local calendar, account controls, 3D projection and exports is in `mobile/shared/`. Run `TZ=America/New_York node mobile/test/reader.test.mjs` with Node 24 for calendar and graph tests. Native touch gestures, folder picking and sharing still need a physical-device check.

## 1. Product direction

afterword. is a reading companion for people who read physical books. Readers should feel at home, with very little friction between opening a book, thinking about it and remembering what they learned.

**Core cycle — Read → Reflect → Recall → Repeat.**

- Reflect is the main entry point at the end of a reading day. Capture long thoughts naturally through Dictate or writing, review and save.
- Recall is the second core action. Revisit ideas in the reader's own words.
- Scan a page (Read & understand) is an optional, Google Lens-like reading aid for understanding difficult passages while reading. Difficult word is a separate optional Home action for vocabulary.
- Each book has its own journal by date or chapter. Connections link meaningful ideas from different books.
- Keep reader agency central. AI should be friendly and curious, can discuss related ideas naturally, and should respect uncertainty and disagreement.
- Earlier user decisions removed strict passage-only grounding and a fixed three-turn limit. Preserve natural conversation. Model understanding markers can help signal completion, with manual control available.
- The user explicitly removed reflection from the Understand flow. Ending passage chat returns to Home. Reflection happens separately at the end of the day. Save only the reader-approved reflection.
- User requested a multilingual app, step-by-step scanner, large language choices, WhatsApp-like hold-to-speak chat and clear spoken recovery if mobile live playback fails.

## 2. Current repository and workflow

Workspace is `/run/media/aadesh/New Volume D/afterword` on Fedora. Git branch is `main`; HEAD was `afb75a8 reflect feature` at the time of writing. The working tree contains substantial modified and untracked files from the recent changes, including Dictate, guided help MP3s, Pip, feature icons and updated previews. Production has been deployed from local build artifacts independently of Git. Check `git status --short` and `git log -1` before working. Preserve local changes and user-owned environment files. Commits and pushes were not made during the recent deployment.

| Path | Role |
| --- | --- |
| `mobile/` | Native Android-first app, Expo Router, React Native |
| `web/` | Responsive Vite React web app, Tailwind and CSS |
| `backend/` | Express REST and WebSocket API, MongoDB Atlas, Sarvam integrations |
| `docs/branding/` | Logo variants, feature SVGs, artwork notes and demo MP4s |
| `docs/preview/` | Current mobile simulation and browser screenshots plus historical captures |
| `docs/connections.md` | Connections design, index setup and operations |
| `web/DEPLOYMENT.md` | AWS production deployment reference |

### Stack

| Layer | Technology |
| --- | --- |
| Mobile | Expo SDK 58 (~58.1.5), React Native 0.88.2, React 19.3, TypeScript, Expo Router |
| Native UI | NativeWind 4, StyleSheet, Lucide React Native, Reanimated 4, react-native-svg |
| Native I/O | expo-audio, expo-camera, expo-image-picker, expo-image-manipulator, expo-file-system, expo-secure-store |
| Web | React 19, TypeScript, Vite 7, Tailwind 3, Lucide, Web Audio and MediaDevices |
| Backend | Node 24 LTS, Express 5, Zod, Mongoose 9, Multer, ws |
| Database | MongoDB Atlas with replica-set transactions |
| Authentication | Argon2id passwords, opaque revocable bearer sessions with seven-day expiry |
| Hosting | AWS Amplify static web deployment, EC2 Express behind Caddy HTTPS |
| Dev | npm, physical Android with Expo Go, trusted Wi-Fi or deployed HTTPS API |

Normal Expo Go development does not require Android Studio, USB, prebuild or eject.

## 3. Branding and UI system

- Name **afterword.**, tagline **a companion for the curious mind**. Keep the full lowercase wordmark and period visible. The user reported the wordmark getting clipped, so check the header on compact screens.
- Existing open-book logo and outlined variants are in `docs/branding/`. The original supplied zip was at `/home/aadesh/Downloads/afterword-brand-kit.zip`; the repository already contains the necessary assets.
- Current palette uses forest green `#214C3B`, deep forest `#26372F`, warm paper `#FAF8F0`, muted secondary `#526358` and sage/ochre/terracotta accents. Lora Medium/Regular/Italic for display and reading; Nunito Bold/Regular for labels and controls. Fonts are bundled.
- Large intuitive cards, rounded panels, safe areas, responsive spacing, visible actions, reduced motion, and clear feedback for errors/permissions. Preserve the book cover editing affordance and navigation.
- Shared current-book landscape is `web/public/hills.webp` and `mobile/assets/images/hills.jpg` (decorative countryside).
- Pip is now a solid, flat-color SVG owl mascot with oversized glasses, green feathers and a red book. The user wanted an expressive mascot with positive reading prompts. It appears on first language selection, Welcome and Home. The earlier AI-generated owl and reading-nook files were removed from both clients.
- Canonical drawing is `web/public/pip.svg`. `mobile/assets/pip.json` holds the same SVG string for the shared `mobile/assets/usePip.ts` hook. Use `web/src/components/Pip.tsx` and `mobile/components/Pip.tsx`. The web has layered CSS breathing/head motion; native has Reanimated breathing/hop. Tap for a cheerful expression and another localized speech bubble. Prompts cycle on interaction rather than a timer.
- When editing Pip, refresh the JSON using the command in [reader-art.md](docs/branding/reader-art.md). Both clients work with bundled assets. Respect reduced motion.
- README now has ten color-matched Lucide-based feature SVGs in `docs/branding/features/`, the mascot, live site link, demo links and thirteen refreshed screenshots in `docs/preview/`. App screenshots render the current native components in a browser simulator; web screenshots are from the built web app with sample data. Old illustrative captures still exist for history. Demo MP4s are [Read and understand](docs/branding/read-and-understand-demo.mp4), [word library](docs/branding/word-library-demo.mp4), [book suggestions](docs/branding/book-suggestions-demo.mp4) and [Connections](docs/branding/connections-demo.mp4). These predate some latest interface revisions.

## 4. Current reader experience

### Onboarding and accounts

App language selection comes before Welcome. English, Hindi and Marathi are supported for the interface. Save the selection locally and allow changing it through Account. Keep the app locale independent of passage language, detected reflection language and the reader's preferred reading language.

Welcome shows the interactive Pip mascot, motivational copy and Start reading / Sign in. Registration and login are explicitly switchable. Password minimum is 15 characters. The app restores a secure session when available. Native uses SecureStore; web uses localStorage for the bearer token (see `web/src/App.tsx`). Existing auth and ownership checks apply to all new features. A native development-only device-check route exercises camera, gallery, audio and health.

### Home, Library and Journal

Home is intentionally simple. A current-book card shows cover/title/author, reflection count, Switch book and Pip with a speech bubble. Four visible actions:

1. **Reflect** — primary forest-green tile.
2. **Recall** — primary sage tile.
3. **Scan a page** — optional understanding tool.
4. **Difficult word** — optional reading tool.

Bottom navigation order on mobile and compact web is Home, Journal, Recall, Library (rightmost per user request, since the first three are book specific). Desktop web uses the same order in its top bar. Books can be added, switched, edited and removed. Create Book accepts title, optional author, grouping by date/chapter and a cover. Cover editor offers 8 palettes, 6 geometric styles and cropped photos. Journal lists and searches saved entries, opens approved notes and original words, and shows Connections.

### Reflect and Dictate

1. Open Reflect directly from Home.
2. Type freely or tap Dictate to start a long continuous recording. The transcript appears in the editable draft. Stop dictation to drain final transcript results.
3. Spoken language is detected automatically by Sarvam Dictate; short code switches should not overwrite the dominant language of a longer reflection. The UI allows reviewing and changing the detected language.
4. Review the note and original words, optionally name a chapter, correct text and save. Save uses the selected reflection language without changing the app locale or forcing a global reading preference change.
5. The journal entry uses the reader's original and approved note. The note/original cap is 12,000 characters. Draft errors retain the written/transcribed content for retry.

Native `hooks/useDictation.ts` uses an authenticated auto-language socket and 16 kHz mono int16 streaming via expo-audio. It merges turns by utterance index, preserves finalized turns, scores detected languages by transcript length, waits for `done` after sending `end` and releases recording on background/unmount. Session limit is approximately 29 minutes client-side, 30 minutes server-side. Web `components/Dictate.tsx` does equivalent PCM streaming with Web Audio. It exchanges its bearer token for a short-lived WebSocket ticket first. This enables longer reflections beyond the old 28-second clip workflow.

### Scan a page and Understand

1. Tap Scan a page and open the camera immediately. Skip the first printed-language selection. Gallery supports up to five pages; paste is available.
2. Quick freeform crop with corner controls, confirm the selection. Use compressed images and automatic Document AI extraction in the background. There is no separate Extract passage action. If extraction fails, retry with a clearer photo or select printed language from the retry screen. Large extracted text can be edited before continuing.
3. Show a dedicated searchable language-choice screen with large buttons and speaker indicators.
4. Open chat with Pip, using the passage as context. Type or hold the microphone to speak and release to send. Replies can be replayed in supported languages. On mobile, Live is also available.
5. Finish the discussion and return to Home. The Understand flow no longer requests or saves a reflection.

The passage cap is 20,000 characters. Reader input limit is 12,000 characters. NDJSON streamed discussion supports ongoing dialogue without a fixed turn count. The model may signal understanding with a leading `[[UNDERSTOOD]]` marker; server strips it and emits `{"done":true,"understood":true}`. This marker must stay out of UI/audio. Existing API action `polish` remains for compatible callers; its writer input consists of reader words, not assistant interpretations. The prior flow automatically drafted a reflection after chat, but the current UX separates those actions.

### Mobile Live and playback recovery

Mobile Live uses authenticated Saaras real-time 16 kHz mono PCM with VAD, partial and final captions, reactive waveform, interruption, mic stop during spoken replies, and restart after playback. Back or End returns to text chat. Backgrounding cancels the session. A silence timeout avoids endless listening. Mixer offers volume, pace, microphone check, captions and spoken reply settings.

If playback stalls or fails, return to chat with visible localized guidance and a previously generated Sarvam Bulbul recording in a supported language. Respect mute. Prefer these bundled recovery clips over device-generated TTS. Avoid playing guided narration into an active microphone. Web supports typed and hold-to-speak chat, replay, volume/pace controls and the saved recovery audio; hands-free mobile Live is not currently a web feature.

### Recall and vocabulary

Recall shows 1–3 idea cards per reflection with a question, optional hint and short answer in the language of the reflection. Only the approved note or original reflection enters the card prompt. Passages stay in Journal. Saving or editing a reflection schedules one combined Sarvam 105B insight and card request. For the V2 REST API, use the literal string `reasoning_effort: 'none'`. Both low and null exhausted the response budget in live tests. The shared budget covers generation. Reviews of cached cards do not call Sarvam.

GET `/books/:book/recall` returns the deck and preparation counts. On the first visit to an older book, POST `/books/:book/recall/prepare` queues missing cards. Failed generations require an explicit retry. PATCH `/books/:book/recall/:cardId` records Again (reset to today), Good (+1 stage) or Easy (+2 stages) using the reader's local date. Intervals are 0, 1, 3, 7, 14, 30 and 60 days. Practice all is ungraded. Journal expands by chapter or local calendar date, initially showing five date groups, with date selection, keyword search and expandable Connections.

Difficult word from Home opens a lookup sheet. Choose target language; cache-first shared base meaning and translations reduce credits. Save a word to the private word library, search or delete saved words, and practise flashcards with `again` / `got_it` mastery. Token Factory Gemma 4 generates definitions; Mayura / Sarvam Translate translate into supported reading languages. The word library and spaced flashcards are already implemented on mobile and web.

### Discover books

Library → Discover shows preferences (genre, mood, length, optional prompt) and recommendations via Sarvam 105B and Open Library live search tool calling. Use the reader's library and reflections as context, validate returned bibliographic links and provide one-tap add to library. Recommendation latency and provider errors need appropriate feedback. Both clients have the Discover UI.

### Connections

Save a reflection and background work extracts a standalone insight with concepts and keywords. EmbeddingGemma 2 (768 dimensions) generates a vector. MongoDB Atlas searches other books belonging to the same reader. Optional Sarvam Prism evaluates retrieved pairs before Sarvam 105B validates and explains meaningful relationships. Cards display in Journal; readers can open either source and dismiss links permanently.

Important implementation decisions:

- Commit the reflection first. Connection discovery is asynchronous, retryable and does not block reading or saving.
- Atlas Vector Search index `reflection_similarity` on `items` uses cosine similarity with filters for owner, book and kind. See [Connections setup](docs/connections.md) for exact index JSON.
- Fallback uses concept/keyword Jaccard overlap when embeddings or vector retrieval fail or return no hits. Low similarity alone does not trigger fallback. A legitimate result can be zero connection cards.
- Prism is optional via `CONNECTION_PRISM=true`; if it fails, continue to the mandatory 105B relevance check. Current production Prism enablement and Atlas index readiness have not been reverified.
- Defaults include `CONNECTION_VECTOR_MIN=0.8`, `CONNECTION_CONCEPT_MIN=0.15` and `CONNECTION_PRISM_MIN=0.65`. Discovery is serial per owner within the process, with stored pending/processing/done/failed states. Editing invalidates source links; deletion removes linked cards. A feed request/new save resumes pending work.
- A newly saved note may also enqueue one older unprocessed reflection; there is no immediate full-account re-embedding.
- Backend suite verifies private ownership, retry and source invalidation with simulated providers. Provider credits can be consumed by real saves.

## 5. Narrated walkthroughs and localization

User specifically requested Sarvam Bulbul audio, highlighted buttons on Home, walkthroughs for every page and saved Bulbul recovery audio. Home offers eight narrated onboarding steps highlighting real controls on mobile. Web has an eight-step audio tour dialog. Headphone buttons on the individual screens give contextual audio and text. No need to ask the AI for narration during normal use.

The shared source files in `mobile/assets/guide/` are `script.json` (Home), `pages.json` (25 page guides with English/Hindi/Marathi scripts), `web.json` (browser-specific chat and mixer scripts), `recovery.json` and bundled MP3s. Web uses Vite asset imports, with audio loaded on demand; native bundles clips through `mobile/constants/pageAudio.ts` and `playback.ts`. The six web-specific recordings avoid references to mobile-only Live controls. Page guide coverage includes welcome/auth/setup, create/library/journal/recall/account, saved entries, reflect/review, camera/crop/paste/retry/language, chat/mixer/live, word/library/flashcards, covers/discover/connections. Only show relevant guidance for the screen and platform.

Generate missing clips from `backend/` using `node --env-file=.env scripts/guide.mjs` with FFmpeg and available Sarvam credits. Existing files are skipped. Pass clip names such as `en-recall hi-recall` to replace just those clips. The generator reserves credits against the existing MongoDB budget. The generation uses `bulbul:v4-flash`, explicit speakers, WAV source and MP3 output. Never hardcode the API key.

## 6. Sarvam integrations and product categories

| Integration | Actual usage |
| --- | --- |
| Sarvam 105B Conversations (`sarvam-105b-conversations`) | Streaming passage discussion, legacy polish |
| Sarvam 105B (`sarvam-105b`) | Recall questions, hints and answers, Discover recommendations, insight extraction, validation and explanations for Connections |
| Token Factory Gemma 4 (`gemma4`) | Difficult word definitions |
| Token Factory EmbeddingGemma 2 (`embeddinggemma-2`, `/v2/embeddings`) | Insight vectors for Connections |
| Sarvam Prism (`sarvam-prism`, `/v2/systemone`) | Optional relevance scoring for candidate insight pairs |
| Saaras v4 | Recorded voice transcription and real-time Live |
| Sarvam Dictate (`dictate-v1`, `/v2/dictate/ws`) | Long editable reflection dictation with automatic language detection |
| Bulbul v4 Flash | Text-to-speech replies and saved guide/recovery recordings |
| Sarvam Document AI | Extract text from photographed pages |
| Mayura / Sarvam Translate | Translate and cache word meanings |

Token Factory models and Saaras real-time should be represented honestly when counting product categories. Prism integration is implemented but optional. Voice Agents is not integrated. Use existing Sarvam credentials and minimize real provider usage due to limited credits. For current product APIs consult [Sarvam official documentation](https://docs.sarvam.ai/) before changes.

### Languages and speech quality

Mobile, web and server define the 23 supported language codes. Keep `mobile/constants/languages.ts`, `web/src/lib/languages.ts` and `backend/src/languages.js` in sync.

Bulbul supports spoken replies in Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. Also available for scan/transcription and text replies are Assamese, Bodo, Dogri, Kashmiri, Konkani, Maithili, Manipuri, Nepali, Sanskrit, Santali, Sindhi and Urdu. The picker shows local language names and speaker icons. For languages with written replies only, Live displays the text and offers My turn.

Odia uses `od-IN` for standard transcription/TTS and `or-IN` for real-time transcription. The Odia speaker IDs also use the `or` tag.

The original default Bulbul voice sounded slow and unnatural to the user. The implementation selects language-specific conversational/companion voices, uses temperature 0.35, preprocessing, 24 kHz WAV and adjustable pace of 1×, 1.1× (default), or 1.25×. Replies are short in voice mode. Each message has a replay control where spoken output is supported. Audio is cached by text, language and pace during the entry to reduce credits.

## 7. Implementation map and API

| File | Responsibility |
| --- | --- |
| `mobile/app/index.tsx` | Session, books, tabs, account, overlays and reading entry points |
| `mobile/i18n.tsx`, `web/src/i18n.tsx` | Localized interface and first-launch language |
| `mobile/components/JournalHome.tsx`, `web/src/components/MainViews.tsx` | Home actions and navigation/views |
| `mobile/components/Recall.tsx`, `web/src/components/RecallView.tsx`, `backend/src/recall.js` | Idea decks, hint and answer review, scheduling and legacy preparation |
| `mobile/components/LibraryViews.tsx`, `web/src/App.tsx` | Library/journal/account, create and edit entry/book flows |
| `mobile/components/Reading.tsx`, `web/src/components/ReadingModal.tsx` | Current reflect and understand flows |
| `mobile/components/PassageScanner.tsx`, `web/src/components/PassageScanner.tsx` | Camera/gallery/paste/crop/extraction/language |
| `mobile/hooks/useDictation.ts`, `web/src/components/Dictate.tsx` | Continuous dictation |
| `mobile/components/LiveTalk.tsx`, `VoiceWave.tsx`, `AudioMixer.tsx` | Native live speech lifecycle and sound controls |
| `mobile/hooks/useSpeech.ts`, `web/src/lib/playback.ts` | Speech playback and recovery |
| `mobile/services/api.ts`, `journal.ts`, `upload.ts`, `web/src/lib/api.ts` | API, streaming, auth/session transport, multipart |
| `mobile/components/Walkthrough.tsx`, `PageGuide.tsx`, `web/src/components/Walkthrough.tsx`, `PageGuide.tsx` | Tour and contextual help |
| `mobile/components/WordBubble.tsx`, `WordLibrary.tsx`, `web/src/components/WordTools.tsx` | Word lookup and cards |
| `mobile/components/BookSuggestions.tsx`, `web/src/components/DiscoverModal.tsx` | Discover |
| `mobile/components/Connections.tsx`, `web/src/components/Connections.tsx` | Connection feed |
| `backend/src/server.js`, `app.js`, `auth.js`, `models.js` | Startup, security, schemas and storage |
| `backend/src/reading.js`, `live.js`, `dictationTicket.js` | AI routes and PCM sessions |
| `backend/src/vocab.js`, `suggestions.js`, `connections.js` | Feature-specific AI and storage |
| `backend/test/api.test.js` | Isolated integration tests |

### API and persistence

- `GET /health` is public. Private routes require a bearer token, or the approved browser dictation ticket for WebSocket upgrades.
- `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/logout-all` and `GET/PATCH /me`.
- `GET/POST /books`, `PATCH/DELETE /books/:book`; list/create items at `/books/:book/items`, read/update/delete by item ID.
- `POST /reading/parse`, `/reading/transcribe`, `/reading/speak`, `/reading/discuss`, `/reading/suggestions`, `/reading/words/lookup`.
- `POST /reading/dictate-ticket` returns a 30-second, single-use ticket for browser dictation. The WebSocket connects to `/reading/dictate/auto` with the ticket as subprotocol. Native sends Authorization in the WebSocket handshake. Fixed-language dictation paths remain supported. Wait for ready, send 16 kHz mono int16 PCM, send `end`, wait for `done` before closing.
- `WS /reading/live/:language` authenticates one live utterance and relays PCM and partial/final captions. Server checks payload shape, duration and rate.
- `GET/POST /words`, `PATCH/DELETE /words/:word`; `GET /connections`, `DELETE /connections/:id`, `POST /connections/retry`.

MongoDB stores Reader, Session, Book, Item plus vocabulary/cache and connection records. Reader email is unique and lowercased; passwords use Argon2id. Session token digest is SHA-256 with seven-day expiry and TTL. Item ownership, kind, book and clientId are immutable. Supported kinds are quote, vocabulary, insight and reflection. The current reflection saves use original words, language, chapter optional, and approved note/language. Connection metadata lives on source items and separate pair cards. API validates requests with Zod, owner-scopes queries, uses transactions for cascading book deletion and prevents duplicates with client-generated IDs. Update conflicts use version checks. Keep existing security constraints and rate limiting. The web client stores its bearer in browser localStorage; the mobile client uses native SecureStore. Production requests require HTTPS through the expected reverse proxy and configured CORS origin.

## 8. Run locally on Fedora and physical Android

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

### Web development

From the repository root:

```bash
cd web
npm ci
VITE_API_URL=https://13.204.79.251.nip.io npm run dev
```

Open the Vite URL (default port 5173). For local backend development use `VITE_API_URL=http://127.0.0.1:3000` and the development transport settings. Web also uses shared assets under `mobile/assets/`. Keep Vite configuration allowing those resources and dedupe React. Do not put credentials in VITE_* or Expo public variables.

## 9. Production deployment status

**Live web:** https://main.d1qqoazg8nggk2.amplifyapp.com

**API:** https://13.204.79.251.nip.io · **Health:** https://13.204.79.251.nip.io/health

### Recall MVP release, December 28, 2026

Amplify job **7** succeeded. The live bundle `index-cQuJOIAY.js` and all six Journal and Recall page guide files matched local assets. The final API deploy passed health checks. The pre-Recall source backup is `/opt/afterword/backup.H5kiFO`. The backup just before the final hint refinement is `/opt/afterword/backup.p3LGGH`.

All 20 backend tests passed. A temporary live reflection produced two cards through Sarvam 105B, and grading persisted across requests. The test account and book were removed. Total reserved credits were ₹3.05 at verification. Chrome checks used synthetic data on the published UI at 320, 390, 768 and 1280 pixels. Tested hint and answer reveal, grading, ungraded practice, older dates, date selection, text search, expandable chapters and connection sources. Mobile typecheck, lint and Android Expo export passed. Physical phone testing remains open. Hints can still be quite direct. Review quality on real multilingual notes.

### Public review release, December 28, 2026

Amplify job **6** succeeded. The API was updated on EC2 with the previous source saved in `/opt/afterword/backup.q2ret2`. Production health, allowed CORS preflight, a 401 for an anonymous paid route, security headers, Chrome rendering, JavaScript and Marathi guide MP3 bytes were verified. All 19 backend tests passed with mocked providers.

- The MongoDB document `creditBudgets` / `sarvam-review` began at zero at 14:31 IST. `usedPaise` tracks estimated reservations against a one-time ₹500 pool and ₹25 per reader. Neither resets on restart. Read totals with `db.creditBudgets.findOne({_id:"sarvam-review"},{usedPaise:1,startedAt:1})`. Preserve this document across releases. Any backend sharing this database uses the same pool.
- Each paid call reserves before dispatch, including retries, background discovery and voice. Failed attempts remain counted. At the limit, manual reading and saving remain available. See `backend/src/budget.js` and `live.js` for pricing assumptions. Recheck [Sarvam rates](https://www.sarvam.ai/api-pricing) when changing models. Streaming, embeddings and optional Prism have estimated allowances. This cannot enforce provider invoices, direct key use, earlier spending or hosting costs.
- Login rotates a single session per account. Earlier sessions, tickets and voice connections expire on replacement. Production limits include 180 HTTP requests per IP per minute, 1,200 server-wide, 90 per reader, 24 reading requests per reader and 5 signups per IP per hour. Throttles are in memory on one server. Production clip uploads require browser PCM WAV up to 60 seconds. Local Expo development still accepts M4A.
- Amplify serves `web/public/customHttp.yml`. When changing API hosts, update both HTTPS and WSS in the policy and the Vite API URL. EC2 SSH ingress remains open to all IPv4 addresses. Restrict it to a trusted administrator network once known.

### Previous release

The previous web release was AWS Amplify manual deployment **job 5**, status **SUCCEED**, verified Dec 27, 2026. It contains the solid Pip SVG, speech bubbles, updated opening screens, automatic browser dictation and contextual audio guides. The backend was deployed earlier in the session with Dictate and one-time browser ticket support. EC2 service was active, health returned `{"ready":true}`, unauthenticated ticket requests returned 401, and CORS preflight from the main site returned 204 with the allowed origin. No backend restart was needed for the mascot-only update.

| Resource | Value |
| --- | --- |
| AWS region | ap-south-1 (Mumbai) |
| AWS account | 052750483450 |
| Amplify app / branch | d1qqoazg8nggk2 / main |
| EC2 | afterword-backend, i-06f8695655a8f4396, t3.micro |
| API host | 13.204.79.251.nip.io, ephemeral public IP |
| Backend location | /opt/afterword/backend |
| Systemd | afterword-api.service and caddy.service |
| SSH key location | ~/.ssh/afterword-ec2.pem (private, never expose contents) |

See [web/DEPLOYMENT.md](web/DEPLOYMENT.md) for complete commands and environment names. Amplify uses manual zip uploads, not Git-triggered deploys. For frontend updates, run `VITE_API_URL=https://13.204.79.251.nip.io npm run build` in web, zip the contents of dist (index.html at archive root), create deployment, upload to the presigned URL and start deployment in ap-south-1. Poll job status until SUCCEED and compare live bundle/assets against local files. Verify API health.

Important hosting fix: the original SPA rewrite excluded JS/CSS/images but omitted MP3. Amplify returned index.html with HTTP 200 for walkthrough audio. The rule now contains `mp3` in its static extensions. Deployment job 4 republished to refresh the CDN after fixing the rule. Job 5 verified the live bundle `index-B-wePzPY.js`, `pip.svg`, and Marathi reflect MP3 byte-for-byte. Do not remove MP3 from the exceptions.

For backend changes, verify the target account/server, back up the existing source, preserve production .env and service settings, upload the tested backend source/package files and restart afterword-api. Install production dependencies when package files change. The earlier Dictate deployment created backup `/opt/afterword/backup.cWP0lK`. Keep MongoDB and Sarvam secrets server-side. The public IP may change when the EC2 instance is stopped/started. See deployment docs for Caddy, CORS, HTTPS and port rules.

README and TILL_NOW updates are local repository documents. They do not require redeploying the website. No APK or app-store release was published during this session.

## 10. Past issues and fixes to retain

| Symptom | Cause/fix |
| --- | --- |
| Invisible sign-up button and poor layouts | Redesigned the native UI with visible styled controls, clear form modes, compact layouts and sticky primary actions. |
| Unsupported FormDataPart when parsing pages | Expo Go rejected URI-backed multipart parts. Implemented binary multipart construction in `services/upload.ts`; keep it for image and M4A uploads. User confirmed it worked after reloading. |
| Sarvam could not complete polish/follow-up | Original reasoning-heavy request hit token limits. Switched to `sarvam-105b-conversations`, checked completion status, provided actionable errors and streamed the reply. |
| Voice reply sounded slow/drunk | Explicit conversational Bulbul personas and adjustable pace, preprocessing, steadier temperature and short voice turns. |
| USB-only workflow | Standard npm start now launches Expo Go with LAN HTTP API configuration. |
| Fixed conversation endpoint | Replaced the three-turn rule with the model's understanding-based closing signal. |
| Overly restrictive conversation | Restored warm, flexible discussion with gentle grounding. |
| Live playback stalls | Exit to chat with a localized visible message and saved Bulbul recovery audio; release microphone/player appropriately. |
| Long reflections cut off by clip limit | Use continuous Sarvam Dictate; wait for final server drain and preserve text on interruption. |
| Wrong reflection language / code-switch | Automatic detection with transcript-length weighting; review before save. |
| Browser cannot set WebSocket Authorization | Exchange the bearer for a short-lived single-use subprotocol ticket. |
| Audio URL returns HTML despite 200 | Exclude MP3 from Amplify SPA rewrite, republish and compare actual bytes. |
| Pip / wordmark clipped or illustrations stale | Check responsive sizing, use consistent bundled SVG mascot for all entry screens. |
| Documentation previews out of date | Capture the current interface using sample data, label simulated native previews and verify asset paths. |

## 11. Verification history and outstanding checks

These are observed historical checks, not a guarantee for future changes.

- Backend test suite passed **16/16** before the review release. Temporary MongoDB replica set and mocked Sarvam REST/WS providers cover authentication, private records, idempotency, CORS/HTTPS, throttling, streamed discussion, multilingual voice, live PCM, dictation ticket single-use and final drain, vocabulary caching, Connections isolation/retry/deletion and browser WAV uploads.
- Real Marathi dictation against the provider was exercised during development. Browser UI test used fake microphone and mocked WS events, verified Marathi selected at review. Actual browser microphone dictation against the production deployment remains unverified.
- Mobile TypeScript and targeted ESLint passed. Native Android Expo/Hermes export passed after the latest mascot update. Previous iOS/Android exports passed before that iteration. Expo Doctor passed 20/20 in an earlier iteration; rerun it after dependency changes.
- Web TypeScript/Vite production builds passed. Chrome tests with sample data verified eight Home guide steps, voice hold WAV, audio recovery fallback, dictation language review, and Pip click/speech prompts at widths 320, 375, 768 and 1280 in different iterations. Browser checks used simulated microphone input and mock responses.
- The deployed JavaScript bundle, Pip SVG, sample narration MP3 and API health were verified after job 5. The live API returned healthy.
- README refreshed with thirteen screenshots (three mobile-component previews and ten web captures including desktop, responsive Reflect/Review/Recall, language, chat, words, library and tour), ten feature SVG icons and mascot. All referenced image paths resolve and SVGs parse.
- Earlier physical device tests confirmed page extraction and earlier chat/polish after reloading. Do not presume the rewritten scanner/live/dictate works on every device without real testing.

Useful checks:

```bash
cd backend
npm test
```

```bash
cd mobile
npm run typecheck
npm run lint
npx expo export --platform android
```

```bash
cd web
npm run typecheck
VITE_API_URL=https://13.204.79.251.nip.io npm run build
```

Backend tests use local sockets and a disposable replica-set binary; they need no live Sarvam or Atlas credentials. A sandbox may require permission to use sockets. Local Chrome is available for browser validation. Native screenshot previews are simulations; they do not prove hardware behavior.

## 12. Remaining work and future priorities

- Physically test the latest native flows on Android Expo Go: camera/gallery and permission denial, freeform crops, long multilingual Dictate with pauses/code-switching, actual live mic/speaker latency, failure recovery and draft persistence. Test real production web dictation with microphone permission, network interruption and saving/reopening a note.
- Test real Connections with distinct books and another account, including deployed Atlas vector index readiness and optional Prism if enabled. Existing integration tests use mocks. Real providers cost credits.
- Verify UI and translations throughout English/Hindi/Marathi and voice-language selections, narrow and taller screen layouts, reduced motion and screen reader behavior.
- Review the relevance of generated hints across languages. Existing vocabulary flashcards should be preserved. Account recovery, email verification and distributed rate limiting are future scope.
- Keep the deployed site usable and README screenshots aligned with important UI revisions. The next feature priority comes from the user. The original PRD is available as a backlog.

## 13. Collaboration preferences

The user wants direct implementation and a polished, low-friction experience for readers across both native and web. They prefer testing the Android app through Expo Go on a physical phone and using existing Sarvam products where appropriate. They prefer agents when explicitly requested, especially for separate coding tasks, and want integration/verification before delivery. Continue with direct fixes and concise testing evidence, preserve branch/worktree and env files, do not commit/push without authorization, and publish production updates when requested. Avoid unnecessary live API calls and keep the optional reading tools distinct from the core Reflect and Recall experience.
