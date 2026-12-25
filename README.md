# afterword.

*a companion for the curious mind*

An Expo SDK 58 scaffold for the Sarvam AI Year-End Hackathon. The welcome screen and development checks run independently of the future Express backend.

## Run on Android

Use Node.js 24 LTS with npm on Fedora. Open this repository in VS Code and run the following in its terminal on a fresh checkout.

```bash
cd mobile
npm ci
npm start
```

On subsequent runs, use `npm start` from `mobile/`. The script starts Metro in Expo Go mode over LAN. Leave the terminal running.

1. Put the phone and laptop on the same trusted Wi-Fi network.
2. Install [Expo Go for SDK 58 on Android](https://expo.dev/go?device=true&platform=android&sdkVersion=58). If Expo Go reports a version mismatch, check the SDK selected on that page.
3. In Expo Go, tap **Scan QR code** and scan the terminal QR. Check the book icon, name and tagline. No Android Studio, emulator or native build is required.

## Device checks

Tap **Device checks** on the welcome screen. The link and route are available only in development. Use Android Back to leave.

- Open the camera, grant access, wait for the preview, capture a photo and inspect the result.
- Choose a gallery image, then repeat and cancel. Android's system picker grants access to the selected image.
- Grant microphone access, record a few seconds, stop, then play the clip. Verify pause and replay.
- Try denying camera or microphone access. Expect guidance and a usable screen. Restore access under Android Settings → Apps → Expo Go → Permissions.
- Tap **Check backend** after configuring the server below. Media stays local and may be cached on the device.

## Connect a backend later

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

The check sends `GET /health` with an eight-second timeout. When implementing Express, listen on the LAN interface or `0.0.0.0` on port 3000 and return a 2xx response. A 404 means an HTTP server answered but the route is missing. No backend runs in this scaffold.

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
| `backend/` | Reserved for Express and MongoDB Atlas. Git omits empty directories. |

## Validate from mobile/

```bash
npm run typecheck
npm run lint
npx expo install --check
npx expo-doctor@latest
npx expo export --platform android
```

The export checks bundling. Use the phone checklist above to verify hardware and permissions.
