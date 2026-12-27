<div align="center">

<img src="docs/branding/afterword-readme.svg" width="420" alt="afterword. — a companion for the curious mind" />

**An AI-powered reading companion for physical book readers.**

Sarvam AI Year-End Hackathon · Read More Books track

[App preview](#app-preview) · [Features](#features) · [AI stack](#ai-stack) · [Run on Android](#test-the-journal-on-android)

</div>

## About afterword.

afterword. helps readers understand difficult passages, reflect in their own words and remember what they learn. Every book has its own journal, organized by chapter or date. A human-first AI companion supports the reader's interpretation through text, camera and live voice.

**Read → Reflect → Recall**

Open Reflect from Home at the end of your reading day. Scan a page and Difficult word are optional tools while you read.

## App preview

| Meet Pip | Start a journal | Return to your book |
| --- | --- | --- |
| ![Welcome screen](docs/preview/app-welcome.png) | ![Book creation](docs/preview/app-create.png) | ![Reading home](docs/preview/app-home.png) |

These app previews use the mobile components in a browser simulation with sample data.

### Web

[Welcome screen](docs/preview/web-welcome.png) · [Local setup](web/README.md)

![Web dashboard with a current book and its latest reflection](docs/preview/web-home.png)

<details>
<summary>Earlier mobile previews of the reading and voice tools</summary>

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/preview/welcome.png" alt="Welcome screen with Pip the reading owl and a motivational quote" width="250" /><br/><strong>Meet Pip</strong></td>
    <td align="center" width="33%"><img src="docs/preview/home.png" alt="Home screen with customized book cover, latest note preview, and main reading actions" width="250" /><br/><strong>Your reading journal</strong></td>
    <td align="center" width="33%"><img src="docs/preview/covers.png" alt="Book cover editor sheet with color palettes, geometric styles, and custom photo option" width="250" /><br/><strong>Custom book covers</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/preview/passage.png" alt="Passage capture with cropped page thumbnails, word count, and quick clear action" width="250" /><br/><strong>Scan &amp; crop pages</strong></td>
    <td align="center"><img src="docs/preview/crop.png" alt="In-app image cropper with corner handles, rule-of-thirds grid, aspect presets, and rotate" width="250" /><br/><strong>Precision page crop</strong></td>
    <td align="center"><img src="docs/preview/live.png" alt="Live voice discussion with status pill, reactive 25-bar waveform, captions, and quick mute" width="250" /><br/><strong>Talk it through</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/preview/mixer.png" alt="Voice and sound mixer sheet with companion volume slider, pace control, mic check, and caption toggles" width="250" /><br/><strong>Voice &amp; sound mixer</strong></td>
    <td align="center"><img src="docs/preview/reflection.png" alt="Editable AI-drafted reflection with character progress bar and save button" width="250" /><br/><strong>Make it yours</strong></td>
    <td align="center"><img src="docs/preview/recall.png" alt="Recall 3D flip card showing a revealed reflection with progress bar" width="250" /><br/><strong>Remember what matters</strong></td>
  </tr>
</table>

*These earlier screens use illustrative reading data and mock AI responses.*

</details>

## Features

- **App language** — choose English, Hindi or Marathi on first use and change it in your profile. This preference stays on the device. Choose a separate conversation language for each passage.
- **Book journals & custom covers** — organize reading by chapter or date, search your library and entries, and personalize any book cover with 8 palettes, 6 geometric styles, or a cropped photo.
- **Book suggestions (Discover)** — personalized book cards generated with **Sarvam 105B** + live **Open Library** web-search tool calling, using your journal metadata, reflections, genre/mood/length filters, and a short note — with verified links and one-tap **Add to library**.
- **Difficult word library & flashcards** — the Home tile opens word lookup via **Token Factory `gemma4`** + **Mayura / Sarvam Translate** into 23 languages, with **shared cache-first lookup** to save credits, one-tap save, and 3D spaced flashcards.
- **Read & understand** — open the camera directly, choose up to five photos from the gallery or paste text. Confirm a freeform crop to extract text automatically, choose a language and chat. Hold the microphone to talk and release to send. Ending chat returns you to Home.
- **Live conversation & sound mixer** — real-time captions, reactive 25-bar waveforms, one-tap mute, a volume/pace/mic-check mixer sheet, and auto-speak toggle. On mobile, stalled Live playback returns to text chat with a visible prompt and spoken guidance when saved Bulbul audio is available and sound is enabled.
- **Reflect** — turn your voice or written thoughts into an editable, personal journal entry with live length progress and radiating record feedback.
- **[Connections](docs/connections.md)** — discover links between reflections from different books in Journal. Open either original note or dismiss the card. [Watch the 26-second demo](docs/branding/connections-demo.mp4).
- **Recall** — revisit saved reflections with 3D flip-card review, progress tracking, and direct access to the original notes.
- **Component-based motion** — Reanimated 4 interactions including tactile spring presses, sliding navigation pills, 3D book-cover settle, staggered shelf reveals, typing dots, and interactive Pip mascot wiggle (respecting reduced motion).

### Audio tour

Tap the headphones on mobile Home for eight narrated steps. The guide highlights the actual controls while you follow along. On web, select **Audio tour**. The tour and playback recovery prompts use saved Sarvam Bulbul recordings. The mobile app bundles them. Web loads tour audio on demand and preloads the selected recovery clip during chat. A written notice remains available if audio cannot play.

The shared scripts and MP3s are in `mobile/assets/guide/`. To regenerate a recording, update its script and move the old clip out of that folder. From `backend/`, run `node --env-file=.env scripts/guide.mjs` with FFmpeg installed and Sarvam credits available. Existing clips are skipped.

## AI stack

| Technology | Role |
| --- | --- |
| Sarvam 105B Conversations | Passage discussion and first-person reflection drafting, insight extraction and connection explanations |
| Token Factory · EmbeddingGemma 2 | Represent insights for Atlas Vector Search |
| Sarvam Prism (optional) | Score candidate pairs before explanation |
| Saaras v4 | Live transcription and recorded voice input across 23 languages |
| Bulbul v4 Flash | Spoken responses in 11 languages |
| Sarvam Document AI | Extract text from photographed book pages |
| React Native · Expo · TypeScript | Android-first mobile interface |
| Express · MongoDB Atlas | Authenticated API and private book journals |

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
2. **Reflect** accepts typed text or live dictation on mobile. Choose your spoken language, tap **Dictate**, and speak naturally. Pauses finish individual turns. Tap **Stop dictation** to finish, then edit, review and save. You can resume by tapping **Dictate** again. Each recording lasts up to 29 minutes, and each entry holds up to 12,000 characters. Backgrounding the app stops the microphone. Dictation streams audio to Sarvam through the authenticated backend and uses credits.
3. **Scan a page** opens the camera. Take a photo or choose up to five pages from the gallery. Drag the crop edges, then tap **Use crop** or **Use full page**. Text extraction starts immediately. If it fails, check the printed language and retry. **Paste** skips scanning.
4. Pick a language to open chat. Type a question, hold the mic and release to send a voice message, or tap **Live**. Each reply uses the passage and up to eight recent exchanges. End the discussion whenever you like. To save a separate thought later, open **Reflect** from Home.
5. Open **Recall** to review saved reflections. Switch books using **Library** at the right end of the navigation bar.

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
| GET or PATCH /me | Read profile or set a supported reading language and currentBook (owned book ID or null). |
| WS /reading/dictate/:language | [Sarvam Dictate](https://docs.sarvam.ai/api/api-guides-tutorials/dictate/how-to/live-dictation) streams editable turns. Send `end` and wait for `done` before closing. |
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
