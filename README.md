# Finote Selam inventory system

The application has a React/Vite frontend, a Django REST API, and a PostgreSQL
database. For production, host the frontend on Netlify, the API on Render, and
PostgreSQL on Neon.

## Deploy

1. **Create the Neon database.** Create a project and copy its pooled connection
   string. Keep the connection string private.
2. **Deploy the API to Render.** Connect this repository, choose **Blueprint**,
   and let Render read `render.yaml`. Set `DATABASE_URL` to the Neon connection
   string when prompted. Render generates `DJANGO_SECRET_KEY` and
   `APP_PASSCODE`; keep both private. The service runs database migrations on
   startup. Its API base is `https://<your-render-service>.onrender.com/api/`.
3. **Deploy the frontend to Netlify.** Import the same repository; Netlify reads
   `netlify.toml`. Set the environment variable
   `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api/` in the
   site's build settings, replacing the example URL, then deploy.
4. **Allow the Netlify site in Render.** In the Render service's environment
   settings, set both `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` to the
   full Netlify origin, for example `https://your-site.netlify.app` (no trailing
   slash). Redeploy the API.
5. **Share the app passcode** with authorized users through a private channel.
   The generated value is available in the Render service environment settings.

For local development, the API defaults to `http://localhost:8000/api/`.
The Vite frontend can also use a different API by setting
`VITE_API_BASE_URL` before building.

## Deployment notes

- Uploaded photos are stored on the Render service's local filesystem and can
  be lost when the service is redeployed or restarted. Use persistent/object
  storage for photos that must survive deployments.
- Do not commit production connection strings, secret keys, or the app passcode.
