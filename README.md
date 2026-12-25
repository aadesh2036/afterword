# afterword.

*a companion for the curious mind*

A book journal for the Sarvam AI Year-End Hackathon. Expo SDK 58 and Express use MongoDB Atlas for private journals.

## Test the journal on Android

Use Node 24 LTS. On a fresh checkout run `npm ci` in both `backend/` and `mobile/`. Set `MONGODB_URI` and `SARVAM_API_KEY` in `backend/.env`. Start these terminals from the repository root.

**Terminal 1**

```bash
cd backend
npm run dev
```

**Terminal 2**

Connect the Android phone by USB, enable USB debugging and approve your laptop on the phone. Keep the phone and laptop on the same Wi-Fi for Metro. On Fedora the `android-tools` package provides adb.

```bash
cd mobile
adb devices
npm start
```

Check that adb reports `device`. With a local HTTP API URL, npm start attempts USB forwarding on the configured port (default 3000) and uses loopback when forwarding succeeds. Look for “Android USB forwarding ready” in the terminal. If the phone connects later, restart npm start. Keep USB connected and scan Metro’s QR code in [Expo Go for SDK 58](https://expo.dev/go?device=true&platform=android&sdkVersion=58). For a deployed HTTPS API set `EXPO_PUBLIC_API_URL` in `mobile/.env` and run `npm start`.

1. Create an account with a 15+ character password. Start a journal and choose chapter or date grouping.
2. **Log my thoughts** accepts typed text or several 28-second recordings. Tap Transcribe for each clip. Check the transcript, review and shorten it, then save.
3. **Read & understand** accepts pasted text or up to five camera/gallery pages. Choose the printed language, extract and correct the passage. Choose English, Hindi or Marathi for the conversation. Give your interpretation first. Send a message for a streamed reply. In guided chat, stopping a voice turn (or reaching 28 seconds) automatically transcribes it, sends it and plays the response. The last eight exchanges inform each reply. Polish combines all your messages and any unsent draft, excluding assistant text. Review and edit before saving.
4. Open the saved entry to compare the short note with your words. Switch books and restart to verify persistence.

Typing and saving your own words uses no Sarvam credits. Extraction, transcription, spoken prompts, follow-ups and polishing each call Sarvam on demand. The app sends the selected passage and thoughts for guided discussion. The journal stores text, including the reviewed passage and original interpretation. Audio and photos are temporary. Run `npm test` in backend for a mocked Sarvam flow.

## Device checks

Tap **Device checks** on the welcome screen. The link and route are available only in development. Use Android Back to leave.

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
| GET or PATCH /me | Read profile or set language (en/hi/mr) and currentBook (owned book ID or null). |
| POST or GET /books | Create by title and optional author, or list owned books. Creation selects the book. |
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

Use `NODE_ENV=production` to bind to loopback and require MongoDB TLS. Terminate HTTPS at a trusted local reverse proxy that overwrites X-Forwarded-Proto and X-Forwarded-For. Keep the API port private. Development permits HTTP on loopback and exposes only the health check over plain LAN HTTP. Use USB forwarding locally or HTTPS for remote access.

Login and registration share process-local IP and email rate limits. Configure shared throttling at the gateway before scaling to multiple instances. Email is an unverified login identifier. Account recovery, email verification, mobile synchronization and review generation are outside this API setup.

## LAN health check only

From `mobile/`, copy the example once and find the Wi-Fi interface's IPv4 address.

```bash
cp -n .env.example .env
ip -4 -brief address show up
```

Replace `YOUR_LAPTOP_IP` in `.env` with the laptop's LAN address, omitting the subnet suffix. For example,

```ini
EXPO_PUBLIC_API_URL=http://192.168.1.42:3000
```

Reload the app after saving. On the phone, localhost points to the phone itself. Keep Sarvam keys, MongoDB credentials and all other secrets on the backend. Expo embeds public variables in the client bundle, even when Git ignores the file.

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
| `mobile/assets/` | Supplied book icon, Nunito fonts and font license |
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
