# afterword. — Web & Backend Deployment Reference

Reference for the live AWS deployment (`ap-south-1` / Mumbai). Never store API keys, `MONGODB_URI`, or `.pem` contents in this file.

## Live URLs

| Service | URL |
| --- | --- |
| Web App (AWS Amplify) | https://main.d1qqoazg8nggk2.amplifyapp.com |
| Backend API (EC2 + Caddy HTTPS) | https://13.204.79.251.nip.io |
| Health Check | https://13.204.79.251.nip.io/health |

## AWS Resources

| Resource | Name / ID | Notes |
| --- | --- | --- |
| Region | `ap-south-1` | Account `052750483450` |
| Amplify App | `afterword-web` (`d1qqoazg8nggk2`) | Branch `main` (`PRODUCTION`, manual zip deploy) |
| EC2 Instance | `afterword-backend` (`i-06f8695655a8f4396`) | `t3.micro`, Amazon Linux 2023, 12 GB gp3 |
| Public IP | `13.204.79.251` | Ephemeral IPv4 (changes if stopped/started unless an Elastic IP is attached) |
| Security Group | `afterword-backend-sg` (`sg-0f305f693b6281774`) | Inbound TCP `22` (SSH), `80` (ACME HTTP-01), `443` (HTTPS); port `3000` is loopback-only |
| SSH Key Pair | `afterword-ec2` | Local private key: `~/.ssh/afterword-ec2.pem` (`chmod 600`) |

## EC2 Server Layout

- App directory: `/opt/afterword/backend`
- Runtime: Node.js `v24.13.0` at `/usr/local/bin/node`
- Environment file: `/opt/afterword/backend/.env` (`chmod 600`)
  - Keys: `MONGODB_URI`, `SARVAM_API_KEY`, `PORT=3000`, `NODE_ENV=production`, `ALLOW_LAN_HTTP=false`, `CORS_ORIGINS=https://main.d1qqoazg8nggk2.amplifyapp.com`
- Systemd services:
  - `afterword-api.service` — runs `node --env-file=.env src/server.js` on `127.0.0.1:3000`
  - `caddy.service` — Caddy reverse proxy (`/etc/caddy/Caddyfile`) serving automatic Let's Encrypt HTTPS for `13.204.79.251.nip.io` → `127.0.0.1:3000` (sets `X-Forwarded-Proto: https`)

## Audio walkthroughs

Keep `mp3` in the Amplify rewrite rule’s static file exceptions. Otherwise guide URLs return the app HTML with HTTP 200. After deploying, compare a live MP3 against the corresponding file in `web/dist/assets`.

## Common Operations

### SSH & Logs

```bash
ssh -i ~/.ssh/afterword-ec2.pem ec2-user@13.204.79.251

# Backend status and live logs
sudo systemctl status afterword-api
sudo journalctl -u afterword-api -f

# Caddy TLS / proxy status and logs
sudo systemctl status caddy
sudo journalctl -u caddy -n 50 --no-pager

# Restart services
sudo systemctl restart afterword-api
sudo systemctl reload caddy
```

### Verify Health & CORS

```bash
curl -sS https://13.204.79.251.nip.io/health

# Should return HTTP 204 with Access-Control-Allow-Origin
curl -i -X OPTIONS \
  -H "Origin: https://main.d1qqoazg8nggk2.amplifyapp.com" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Authorization,Content-Type" \
  https://13.204.79.251.nip.io/reading/words/lookup
```

## Redeploy Backend (EC2)

From the repository root:

```bash
tar -czf /tmp/afterword-backend.tar.gz -C backend package.json package-lock.json src
scp -i ~/.ssh/afterword-ec2.pem /tmp/afterword-backend.tar.gz ec2-user@13.204.79.251:/tmp/
ssh -i ~/.ssh/afterword-ec2.pem ec2-user@13.204.79.251 \
  "sudo tar -xzf /tmp/afterword-backend.tar.gz -C /opt/afterword/backend && \
   sudo chown -R ec2-user:ec2-user /opt/afterword && \
   cd /opt/afterword/backend && npm ci --omit=dev && \
   sudo systemctl restart afterword-api && rm -f /tmp/afterword-backend.tar.gz"
rm -f /tmp/afterword-backend.tar.gz
```

## Redeploy Web Frontend (AWS Amplify)

From the repository root:

```bash
cd web
VITE_API_URL=https://13.204.79.251.nip.io npm run build
python3 -c "import shutil; shutil.make_archive('/tmp/afterword-web-dist', 'zip', 'dist')"
cd ..

DEP_JSON=$(aws amplify create-deployment --app-id d1qqoazg8nggk2 --branch-name main --output json)
JOB_ID=$(echo "$DEP_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['jobId'])")
ZIP_URL=$(echo "$DEP_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['zipUploadUrl'])")

curl -fsSL -X PUT -T /tmp/afterword-web-dist.zip -H "Content-Type: application/zip" "$ZIP_URL"
aws amplify start-deployment --app-id d1qqoazg8nggk2 --branch-name main --job-id "$JOB_ID"
rm -f /tmp/afterword-web-dist.zip
```

Check deployment status:

```bash
aws amplify get-job --app-id d1qqoazg8nggk2 --branch-name main --job-id "$JOB_ID" --query "job.summary.status"
```

## Adding a Custom Domain Later

1. Attach your custom domain in **AWS Amplify** (e.g., `https://afterword.example.com`).
2. Add it to `CORS_ORIGINS` (comma-separated) in `/opt/afterword/backend/.env` and restart `afterword-api`.
3. Optionally allocate an AWS Elastic IP for `i-06f8695655a8f4396` (or point an API subdomain like `api.example.com` at the Elastic IP and update `/etc/caddy/Caddyfile` + rebuild `web/` with the new `VITE_API_URL`).
