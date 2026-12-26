# afterword. — Web Frontend (AWS Amplify)

Responsive React + Vite + TypeScript web frontend compatible with the existing Express + MongoDB Atlas backend.

## Local development

```bash
cd web
cp -n .env.example .env
npm install
npm run dev
```

Make sure the backend is running on `http://localhost:3000`. In non-production mode, the Express API automatically allows `http://localhost:*` and `http://127.0.0.1:*` via CORS.

## Deploy on AWS Amplify

1. Push this repository to GitHub/GitLab.
2. In **AWS Amplify Console** → **Create new app** → **Host web app** → select your repository and branch.
3. Amplify automatically picks up the root [`amplify.yml`](../amplify.yml) (`appRoot: web`, builds `dist/`).
4. Add this environment variable in **Amplify → App settings → Environment variables**:
   - `VITE_API_URL` = your deployed **HTTPS** backend URL (e.g., `https://api.your-domain.com`, no trailing slash).
5. On your **Express backend**, set:
   - `CORS_ORIGINS` = your Amplify app URL (e.g., `https://main.d123456789.amplifyapp.com`, comma-separated if adding a custom domain).
6. Redeploy both if either URL changes.

SPA routing is pre-configured via `public/_redirects` (`/* /index.html 200`).
