<div align="center">

<img src="docs/branding/afterword-readme.svg" width="420" alt="afterword. — a companion for the curious mind" />

**An AI-powered reading companion for physical book readers.**

Sarvam AI Year-End Hackathon · Read More Books track

[Try the live web app](https://main.d1qqoazg8nggk2.amplifyapp.com) · [Features](#features) · [App preview](#app-preview) · [AI stack](#ai-stack) · [Run on Android](#test-the-journal-on-android)

</div>

## About afterword.

afterword. helps readers understand difficult passages, reflect in their own words and remember what they learn. Every book has its own journal, organized by chapter or date. A human-first AI companion supports the reader's interpretation through text, camera and live voice.

**Read → Reflect → Recall**

Open Reflect from Home at the end of your reading day. Scan a page and Difficult word are optional tools while you read.

## Meet Pip

<div align="center">
  <img src="web/public/pip.svg" width="132" alt="Pip, the green owl mascot reading a red book" />
  <br/>
  <em>“One page counts!”</em>
</div>

Pip welcomes readers, keeps them company on Home and offers a fresh reading prompt when tapped. His animated SVG and motivational messages work offline in English, Hindi and Marathi.

## Features

**Reflect and Recall** are the core reading loop. Scan a page and Difficult words are available whenever you need help.

| | Feature | What it does |
| :---: | :--- | :--- |
| <img src="docs/branding/features/reflect.svg" width="56" alt="" /> | **Reflect** | Dictate at the end of your reading day or type freely. Sarvam Dictate detects your spoken language. Review and edit the reflection before saving it to your book journal. |
| <img src="docs/branding/features/recall.svg" width="56" alt="" /> | **Recall** | Answer a question about a key idea from your reflection. Ask for a hint, reveal the answer and rate how well you remembered it. Each idea has its own review date. |
| <img src="docs/branding/features/scan.svg" width="56" alt="" /> | **Read & understand** | Scan a page or select up to five photos, crop freely, then choose a language. Document AI extracts the text automatically. Ask questions by typing or holding the microphone to speak. [Demo](docs/branding/read-and-understand-demo.mp4) |
| <img src="docs/branding/features/words.svg" width="56" alt="" /> | **Difficult words** | Look up meanings in 23 languages with Token Factory `gemma4`, Mayura and Sarvam Translate. Save vocabulary and practise with spaced flashcards. Shared caching reuses previous lookups. [Demo](docs/branding/word-library-demo.mp4) |
| <img src="docs/branding/features/connections.svg" width="56" alt="" /> | **Connections** | Explore meaningful links between reflections from different books, using embeddings and Atlas Vector Search. Open the original notes or dismiss a link. [Details](docs/connections.md) · [Demo](docs/branding/connections-demo.mp4) |
| <img src="docs/branding/features/discover.svg" width="56" alt="" /> | **Discover** | Find books tailored to your reading interests using Sarvam 105B and Open Library search. Add recommendations directly to your library. [Demo](docs/branding/book-suggestions-demo.mp4) |
| <img src="docs/branding/features/library.svg" width="56" alt="" /> | **Book journals** | Keep notes by chapter or date, search your library and customize book covers with palettes, patterns or photos. |
| <img src="docs/branding/features/language.svg" width="56" alt="" /> | **Multilingual reading** | Choose English, Hindi or Marathi for the app interface. Select a separate language for passage conversations. |
| <img src="docs/branding/features/voice.svg" width="56" alt="" /> | **Live conversation** | On mobile, speak hands-free with live captions, waveforms and a sound mixer. Saved Bulbul audio guides the reader back to chat if playback stalls. On web, hold to speak and release to send. |
| <img src="docs/branding/features/tour.svg" width="56" alt="" /> | **Audio walkthroughs** | Follow the highlighted Home tour and page-specific guides with Sarvam Bulbul narration in English, Hindi and Marathi. |

### Audio tour

Tap the headphones on mobile Home for eight narrated steps. The guide highlights the actual controls while you follow along. On web, select **Audio tour**. The tour and playback recovery prompts use saved Sarvam Bulbul recordings. The mobile app bundles the recordings. On individual screens in both clients, tap the headphones for page-specific instructions and narration. Help stays silent while Live is active to avoid feeding audio into the microphone. Web loads tour audio on demand and preloads the selected recovery clip during chat. A written notice remains available if audio cannot play.

The shared scripts and MP3s are in `mobile/assets/guide/`. To regenerate one recording after editing its script, run `node --env-file=.env scripts/guide.mjs en-recall` from `backend/`. Omit the clip name to fill in missing files. The generator uses FFmpeg, Sarvam credits and the MongoDB budget initialized by the API.

## App preview

| Welcome | Create a journal | Home |
| :---: | :---: | :---: |
| <img src="docs/preview/app-welcome.png" width="250" alt="Animated Pip mascot with a reading prompt and Start reading button" /> | <img src="docs/preview/app-create.png" width="250" alt="Create a book journal with title, author, customizable cover and organization options" /> | <img src="docs/preview/app-home.png" width="250" alt="Home with Pip, Reflect, Recall, Scan a page and Difficult word" /> |

Mobile component previews rendered in a browser simulation using sample data.

### Web

[Open the live app](https://main.d1qqoazg8nggk2.amplifyapp.com) · [Welcome screen](docs/preview/web-welcome.png) · [Local setup](web/README.md)

![Current web Home with Pip, the selected book and four reading actions](docs/preview/web-home.png)

### Account and Digital Brain

| [Account and progress](docs/preview/web-account.png) | [Digital Brain](docs/preview/web-digital-brain.png) |
| :---: | :---: |
| ![Account with a reflection streak, weekly goal and sign-in controls](docs/preview/web-account.png) | ![Interactive idea map with a selected reflection, related books and writing exports](docs/preview/web-digital-brain.png) |

These local web previews use sample data.

### Reading experience

| Reflect | Review your entry | Recall |
| :---: | :---: | :---: |
| <img src="docs/preview/web-reflect.png" width="250" alt="Reflection editor with Dictate and automatic language detection" /> | <img src="docs/preview/web-review.png" width="250" alt="Review the reflection and its language before saving to the journal" /> | <img src="docs/preview/web-recall.png" width="250" alt="Recall card inviting readers to remember an idea before revealing it" /> |
| **Choose a language** | **Understand a passage** | **Difficult words** |
| <img src="docs/preview/web-language.png" width="250" alt="Large multilingual language picker" /> | <img src="docs/preview/web-chat.png" width="250" alt="Passage discussion with a hold-to-speak microphone" /> | <img src="docs/preview/web-words.png" width="250" alt="Word lookup and saved word library" /> |
| **Library** | **Audio walkthrough** | **Journal** |
| <img src="docs/preview/web-library.png" width="250" alt="Library with book covers, search, Discover and Add book" /> | <img src="docs/preview/web-tour.png" width="250" alt="Narrated guided tour explaining Reflect" /> | <img src="docs/preview/web-journal.png" width="250" alt="Expandable reading dates with reflection search and a Connections tab" /> |

These screenshots show the current responsive web interface using sample data.

## AI stack

| Technology | Model / API | Role |
| --- | --- | --- |
| Sarvam 105B Conversations | `sarvam-105b-conversations` (`/v2/chat/completions`) | Streaming passage discussion and legacy first-person reflection polishing |
| Sarvam 105B | `sarvam-105b` (`/v2/chat/completions`) | Recall idea cards & hints, insight extraction, Connection validation & explanations, and Discover book recommendations |
| Token Factory · Gemma 4 | `gemma4` (`/v2/chat/completions`) | Difficult word lookup: base English meaning, part of speech, source language detection, and example sentence (cache-first via MongoDB `WordCache`) |
| Mayura | `mayura:v1` (`/translate`) | Translates difficult word meanings and examples into 10 conversational Indian languages (Bengali, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu) |
| Sarvam Translate | `sarvam-translate:v1` (`/translate`) | Translates difficult word meanings and examples for the remaining 12 supported languages (Assamese, Bodo, Dogri, Kashmiri, Konkani, Maithili, Manipuri, Nepali, Sanskrit, Santali, Sindhi, Urdu) |
| Token Factory · EmbeddingGemma 2 | `embeddinggemma-2` (`/v2/embeddings`) | Generates 768-dimensional insight vectors for cross-book Atlas Vector Search |
| Sarvam Prism (optional) | `sarvam-prism` (`/v2/systemone`) | Scores candidate cross-book insight pairs when `CONNECTION_PRISM=true` before the mandatory 105B relevance check |
| Saaras v4 | `saaras:v4` (`/speech-to-text`, `/speech-to-text-realtime/ws`) | Recorded voice transcription and real-time Live speech-to-text with VAD across 23 languages |
| Sarvam Dictate | `dictate-v1` (`/v2/dictate/ws`) | Continuous streaming reflection dictation with automatic spoken-language detection |
| Bulbul v4 Flash | `bulbul:v4-flash` (`/text-to-speech`) | Spoken replies (24 kHz WAV, 1×/1.1×/1.25× pace) in 11 languages, plus pre-generated guided tour and recovery MP3s |
| Sarvam Document AI | `/doc-ai/v1/job/parse` | Extracts text from up to five photographed book pages per scan |
| Open Library API | `search_books` tool calling (`openlibrary.org/search.json`) | Live web search invoked by Sarvam 105B in Discover to verify published titles, authors, years, page counts, and URLs |

> **Note:** In the current codebase, **Token Factory Gemma 4** generates difficult-word meanings directly without web search. Live web search (`search_books` via Open Library) is used by **Sarvam 105B** in **Discover**.

### Tech stack

| Layer | Technologies |
| --- | --- |
| Mobile (`mobile/`) | Expo SDK 58 (`~58.1.5`), React Native `0.88.2`, React `19.3`, TypeScript, Expo Router, NativeWind 4, Tailwind CSS 3, Reanimated 4, `react-native-svg`, Lucide React Native, `expo-audio`, `expo-camera`, `expo-image-picker`, `expo-image-manipulator`, `expo-file-system`, `expo-secure-store` |
| Web (`web/`) | React 19, TypeScript, Vite 7, Tailwind CSS 3, Lucide, Web Audio API & MediaDevices (16 kHz mono PCM streaming) |
| Shared logic (`mobile/shared/`) | Local calendar streak & goal calculations, account controls, 3D Digital Brain projection, and Markdown exports |
| Backend (`backend/`) | Node.js 24 LTS, Express 5, Zod 4, Mongoose 9, Multer 2, `ws` (WebSocket relay), Helmet 9, `express-rate-limit` 8 |
| Database & search | MongoDB Atlas with replica-set transactions, Atlas Vector Search (`reflection_similarity` cosine index, 768 dimensions), concept/keyword Jaccard fallback, shared `WordCache`, and `creditBudgets` usage ledger |
| Auth & security | Argon2id password hashing, opaque revocable SHA-256 bearer sessions (7-day expiry, single active session per reader), single-use 30-second WebSocket dictation tickets, HTTPS/WSS transport enforcement, CORS allowlist, and per-IP/per-reader throttling |
| Media & assets | FFmpeg (converts Bulbul v4 Flash WAVs into bundled guide & recovery MP3s), custom animated SVG mascot (Pip), bundled Lora & Nunito fonts |
| Hosting & infra | AWS Amplify (static web app, `ap-south-1`), AWS EC2 `t3.micro` (Amazon Linux 2023) running Express under `systemd` behind Caddy automatic Let's Encrypt HTTPS/WSS reverse proxy |
| Dev & testing | npm, Expo Go (Android SDK 58 over trusted Wi-Fi LAN), `node --test`, `mongodb-memory-server-core`, Supertest, ESLint, TypeScript |

## Brand identity

Both clients pair the supplied open-book symbol with Lora for headings and reading, and Nunito for controls. The reading surfaces use forest green (`#214C3B`) on warm paper (`#FAF8F0`). [Illustrations and prompts](docs/branding/reader-art.md) are included with the project.

<img src="docs/branding/afterword-primary-outlined.svg" width="150" alt="Primary logo on Paper" /> <img src="docs/branding/afterword-dark-outlined.svg" width="150" alt="Reversed logo on Deep Forest" />

[Horizontal logo](docs/branding/afterword-horizontal-outlined.svg) · [Open-book icon](docs/branding/afterword-icon.svg) · [Product requirements](PRD.md)

## Test the journal on Android

Use Node 24 LTS. On a fresh checkout run `npm ci` in both `backend/` and `mobile/`. Set `MONGODB_URI` and `SARVAM_API_KEY` in `backend/.env`. For trusted Wi-Fi development, set `ALLOW_LAN_HTTP=true` there and configure the mobile LAN URL below. Start these terminals from the repository root.

**Terminal 1**

```bash
cd backend
npm run dev
```

**Terminal 2**

Keep your phone and laptop connected to the same trusted Wi-Fi network.

```bash
cd mobile
npm start
```

Scan Metro’s QR code in [Expo Go for SDK 58](https://expo.dev/go?device=true&platform=android&sdkVersion=58). The app uses the LAN address from `mobile/.env` so no USB connection is necessary. For a deployed HTTPS API set `EXPO_PUBLIC_API_URL` to the HTTPS URL and `EXPO_PUBLIC_ALLOW_LAN_HTTP=false`, then run `npm start`.

1. Choose an app language on first launch. Tap **Start reading** to create an account with a 15+ character password, or choose **Sign in**. Returning readers with an active session go straight to their journal. Start a journal and choose chapter or date grouping.
2. **Reflect** accepts typed text or live dictation on mobile. Tap **Dictate** and speak naturally. Dictate detects the spoken language. Review the detected language and correct it if needed. Saving preserves the existing app and conversation preferences. Pauses finish individual turns. Tap **Stop dictation** to finish, then edit, review and save. You can resume by tapping **Dictate** again. Each recording lasts up to 29 minutes, and each entry holds up to 12,000 characters. Backgrounding the app stops the microphone. Dictation streams audio to Sarvam through the authenticated backend and uses credits.
3. **Scan a page** opens the camera. Take a photo or choose up to five pages from the gallery. Drag the crop edges, then tap **Use crop** or **Use full page**. Text extraction starts immediately. If it fails, check the printed language and retry. **Paste** skips scanning.
4. Pick a language to open chat. Type a question, hold the mic and release to send a voice message, or tap **Live**. Each reply uses the passage and up to eight recent exchanges. End the discussion whenever you like. To save a separate thought later, open **Reflect** from Home.
5. Open **Recall** to review the strongest ideas from your saved reflections. The first visit prepares cards for older entries. **Again** keeps a card due today. **Good** and **Easy** space future reviews farther apart. **Practice all** leaves review dates unchanged.
6. In **Journal**, expand a chapter or one of the latest five reading dates. Find a specific day, show older dates or switch to **Connections** to see how ideas relate across books. Switch books in **Library**.
7. Open **Digital Brain** from Home or Journal. Drag to rotate the 3D map and select a dot to see a reflection. Follow the lines to related books. Search for a title or idea, then export the selected thread or your entire collection as a Markdown writing brief. On mobile you can also share the text.
8. Open **Account** to see your current and longest streaks, set a weekly goal, edit your display name or manage sign-in details. Saving one or more reflections on a local calendar day counts that day once. The weekly goal covers the last seven days. Deleting reflections can change your totals.

### Live conversation

Tap **Live** and grant microphone access. Wait for **Listening**, speak and pause for about a second. Watch the captions, then listen to the reply. The mic switches off during replies and restarts automatically after playback. Tap **Interrupt** to take the next turn early or **End** to return to chat. If playback fails, check the written reply. The app also asks you to continue in chat using saved Bulbul audio when sound is enabled and supported. The waveform follows microphone levels and supported playback samples. Backgrounding the app ends the session. Silence for 20 seconds also stops listening. If a connection fails, check the draft for partial text and use the regular mic or keyboard.

- Search the dropdown by English or local name. Page scanning and [Saaras live transcription](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe/realtime/ws) support 23 languages.
- [Bulbul spoken replies](https://docs.sarvam.ai/api-reference/text-to-speech/convert) are available in Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. The other 12 languages show written replies. Tap **My turn** when ready to continue.
- Use the mixer to choose between 1×, 1.1× (default) and 1.25×. The speaker on each supported reply replays it at the selected pace. Replays at the same pace use cached audio during this entry.
- Live audio goes through the authenticated backend to Sarvam while listening. The server does not save audio. Live voice, extraction, transcription, spoken replies and discussion consume credits. Saving a reflection can trigger [Connections](docs/connections.md) in the background.
- Use the same backend host and port as the API. HTTPS selects WSS automatically. A deployed reverse proxy must forward WebSocket upgrades and the Authorization header for `/reading/live/` and `/reading/dictate/`. Run `npm test` in `backend/` for isolated tests with simulated Sarvam responses.

## Device checks

Tap **Device checks** on the sign-in or registration screen. The link and route are available only in development. Use Android Back to leave.

- Open the camera, grant access, wait for the preview, capture a photo and inspect the result.
- Choose a gallery image, then repeat and cancel. Android's system picker grants access to the selected image.
- Grant microphone access, record a few seconds, stop, then play the clip. Verify pause and replay.
- Try denying camera or microphone access. Expect guidance and a usable screen. Restore access under Android Settings → Apps → Expo Go → Permissions.
- Tap **Check backend** after configuring the server below. Media stays local and may be cached on the device.

## Start the Express API

Use Node 24 LTS. From the repository root run `cd backend`, then `npm ci` for a fresh checkout. Copy `.env.example` to `.env` only if the latter is missing. Set `MONGODB_URI` in `backend/.env` to your Atlas driver connection string, including the database user and URL-encoded password. Restrict the Atlas network access list to the server IP and grant the database user read/write access to the `afterword` database. Use `MONGODB_DB` to override that database name, even when the URI contains a database path. Atlas or a local replica set is required for transactions.

Run `npm start` and check `curl http://127.0.0.1:3000/health` in another terminal. Startup builds indexes and checks replica set support before accepting requests. Run `npm test` for isolated API tests. The first run downloads a MongoDB test binary and uses a disposable local replica set.

### API contract

Send JSON. All private routes require `Authorization: Bearer <token>`. The mobile client stores the token in Expo SecureStore. The current mobile smoke screen calls only the health route.

| Route | Behavior |
| --- | --- |
| POST /auth/register | Supply email and password (15–256 characters). Returns 204 for both new and existing addresses. |
| POST /auth/login | Same fields. Returns a random opaque token and a seven-day absolute expiry. |
| POST /auth/logout or /auth/logout-all | Revoke the current session or all sessions belonging to this reader. |
| GET or PATCH /me | Read your profile or set name, weeklyGoal (1–7 days), reading language and currentBook (owned book ID or null). |
| GET /me/progress | Reflection timestamps across all books and saved word count. |
| GET /me/ideas | Up to 100 reflections with excerpts, available summaries and visible connections. Pass the returned next ID as before to continue. |
| POST /auth/account | Change email or password, or confirm permanent account deletion. Requires the current password and ends the session on success. |
| POST /reading/dictate-ticket | Exchange an authenticated browser request for a single-use WebSocket ticket. |
| WS /reading/dictate/:language | [Sarvam Dictate](https://docs.sarvam.ai/api/api-guides-tutorials/dictate/how-to/live-dictation) streams editable turns. Use `auto` for automatic spoken-language detection. Send `end` and wait for `done` before closing. |
| WS /reading/live/:language | One authenticated utterance per connection. Wait for ready, stream 16 kHz mono signed 16-bit PCM, then receive partial and final captions. |
| POST or GET /books | Create by title, optional author and optional cover (`color`, `pattern`, `image`), or list owned books. Creation selects the book. |
| PATCH /books/:book | Edit an owned book's title, author, organization, or cover (`color`, `pattern`, `image` or `null` to clear). |
| POST /reading/suggestions | Recommend books from owner library metadata, reflections, filters, and a short prompt via `sarvam-105b` + Open Library `search_books` tool calling. |
| POST /reading/words/lookup | Cache-first word lookup via `gemma4` + `mayura:v1` / `sarvam-translate:v1` across 23 languages. Reuses cached base meanings and full translations to save credits. |
| GET, POST /words · PATCH, DELETE /words/:word | Manage the reader's Difficult Word Library and spaced flashcard mastery (`again` / `got_it`). |
| DELETE /books/:book | Atomically delete the owned book, its items and its active selection. |
| POST or GET /books/:book/items | Create or list items. Reuse a client-generated UUID per logical save. The first save wins. |
| GET, PUT or DELETE /books/:book/items/:item | Read, replace content or delete. Send the current `__v` as `version` on PUT. Stale writes return 409. Editing clears generated prompts and review progress. |

Lists return up to 50 records, descending by ID. Pass the last ID as `?before=` for the next page. Items also accept `?kind=`. Supported kinds are quote, vocabulary, insight and reflection. A vocabulary item requires a word. Example POST body follows.

```json
{
  "clientId": "f77bba17-0bd7-4cb9-a83c-07d23af1e228",
  "kind": "vocabulary",
  "original": "The lantern flickered.",
  "language": "en",
  "word": "flickered",
  "approved": { "language": "en", "explanation": "Shone unsteadily." }
}
```

For PUT omit clientId and kind, include version and supply the complete replacement content. See [models](backend/src/models.js) for fields and indexes. Store approved text only. Session tokens are stored as SHA-256 digests. Expiry is checked per request independently of MongoDB TTL cleanup.

### Deployment

Use `NODE_ENV=production` to bind to loopback and require MongoDB TLS. Terminate HTTPS at a trusted local reverse proxy that overwrites X-Forwarded-Proto and X-Forwarded-For. Keep the API port private. Development permits HTTP on loopback. Setting `ALLOW_LAN_HTTP=true` explicitly allows requests from private IPv4 addresses during local development. Production always requires HTTPS for private API routes.

Login and registration share process-local IP and email rate limits. Configure shared throttling at the gateway before scaling to multiple instances. Email is an unverified login identifier. Account recovery, email verification, mobile synchronization and review generation are outside this API setup.

## Wireless LAN development

From `mobile/`, copy the example once and find the Wi-Fi interface's IPv4 address.

```bash
cp -n .env.example .env
ip -4 -brief address show up
```

Replace `YOUR_LAPTOP_IP` in `.env` with the laptop's LAN address, omitting the subnet suffix. For example,

```ini
EXPO_PUBLIC_API_URL=http://192.168.1.42:3000
EXPO_PUBLIC_ALLOW_LAN_HTTP=true
```

Set `ALLOW_LAN_HTTP=true` in `backend/.env` and restart the backend and Metro. These settings permit cleartext credentials and journal data on your trusted local network. Android native builds made with the mobile flag enabled also permit cleartext transport. Rebuild with that flag disabled and an HTTPS API URL before distributing a production build. On the phone, localhost points to the phone itself. Keep Sarvam keys, MongoDB credentials and all other secrets on the backend. Expo embeds public variables in the client bundle, even when Git ignores the file.

The check sends `GET /health` with an eight-second timeout. Expect HTTP 200 and `{"ready":true}` once connected.

## Fedora network troubleshooting

- Check the QR address against the laptop's Wi-Fi IP. Disconnect VPNs and avoid guest networks with client isolation. Check the actual Metro port in the terminal (usually 8081).
- From the phone browser, try `http://192.168.1.42:8081/status` and, once Express runs, `http://192.168.1.42:3000/health`. Substitute your IP and ports. Compare with the same addresses on the laptop.
- If firewalld is active, use `sudo firewall-cmd --get-active-zones` to find the zone containing your Wi-Fi interface. On a trusted network only, replace `home` below with that zone. These runtime rules expire after 30 minutes. Open 3000 only when testing the backend.

```bash
sudo firewall-cmd --zone=home --add-port=8081/tcp --timeout=30m
sudo firewall-cmd --zone=home --add-port=3000/tcp --timeout=30m
```

- Stop Metro with Ctrl+C and use `npm start -- --clear` for stale bundles. If LAN access is blocked, `npm start -- --tunnel` can tunnel Metro (Expo may prompt to install ngrok). The API still needs its own reachable URL.

## Layout

| Path | Purpose |
| --- | --- |
| `mobile/app/` | Router layout, welcome route and temporary smoke route |
| `mobile/assets/` | Book icon, illustrations, Lora and Nunito fonts and licenses |
| `mobile/constants/theme.ts` | Brand copy, colors and font names shared with NativeWind |
| `mobile/components/` | Reusable controls |
| `mobile/services/api.ts` | Fetch wrapper returning the HTTP response |
| `mobile/hooks/`, `types/`, `utils/` | Hooks, declarations and helpers |
| `backend/` | Express API, Mongoose models and integration tests |

## Validate from mobile/

```bash
npm run typecheck
npm run lint
npx expo install --check
npx expo-doctor@latest
npx expo export --platform android
```

The export checks bundling. Use the phone checklist above to verify hardware and permissions.
