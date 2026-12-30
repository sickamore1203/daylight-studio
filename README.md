# Daylight Studio

One site for three Daylight image makers: Blog cover (1200 × 700), Emerging threat and Open role (1080 × 1080).

- `public/` is the whole site. Plain HTML, CSS and JavaScript modules, no build step.
  - `js/app.js`: the workspace (preview, drag, undo, saved designs, export).
  - `js/tools/*.js`: one file per tool, holding its design data, drawing and controls. To add a tool, write another file with the same shape and add it to `TOOLS` in `app.js`.
- `middleware.js` guards every request, files included, with one shared password. Without it the site stays locked.

Run locally without the password: `npx http-server public`. Test the password rules: `npm test`.

## Password

Set `SITE_PASSWORD` (at least 12 characters) in Vercel → Settings → Environment Variables, then redeploy. The browser remembers it for 30 days. Changing it and redeploying signs everyone out.

Apris and Onsite Extended are trial fonts. They need full licences before wider release.
