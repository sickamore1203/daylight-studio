# Daylight Studio

One site for three Daylight image makers: Blog cover (1200 × 700), Emerging threat and Open role (1080 × 1080).

- `public/` is the whole site. Plain HTML, CSS and JavaScript modules, no build step.
  - `js/app.js`: the workspace (preview, drag, undo, saved designs, export).
  - `js/tools/*.js`: one file per tool, holding its design data, drawing and controls. To add a tool, write another file with the same shape and add it to `TOOLS` in `app.js`.
- `middleware.js` guards every request with Google sign-in. Without its settings the site stays locked.

Run locally without sign-in: `npx http-server public`. Test the sign-in rules: `npm test`.

## Sign-in settings (Vercel → Settings → Environment Variables)

| Name | Value |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | From the Google Cloud OAuth client (type: Web application) |
| `SESSION_SECRET` | Optional, 32+ random characters. Without it, the Google client secret signs sessions |
| `ALLOWED_DOMAIN` | Optional, default `daylight.ai` |
| `ALLOWED_EMAILS` | Optional, comma-separated exceptions |

The Google client needs `https://<site address>/auth/callback` as an authorised redirect URI. A sign-in lasts 24 hours.

Apris and Onsite Extended are trial fonts. They need full licences before wider release.
