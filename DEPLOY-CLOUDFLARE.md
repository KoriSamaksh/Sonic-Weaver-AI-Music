# Deploy on Cloudflare Pages — Single Project (Recommended)

You can deploy this entire application (both the static landing page at `/` and the React music app at `/app`) as a **single** Cloudflare Pages project. This is the simplest setup, as it hosts everything under one domain.

## Deployment Steps

1. **Cloudflare Pages → Create project → Connect to Git**
2. **Select your repository** and branch.
3. Configure the following **Build settings**:
   - **Framework preset**: `None`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Root directory**: *(leave empty, repo root)*
4. Configure the following **Environment variables** (under Build & deployments → Environment variables):
   - `NODE_VERSION`: `20`
5. Configure the following **Compatibility flags** (under Build & deployments → Compatibility flags):
   - Add `nodejs_compat` for both **Production** and **Preview** environments.

After it deploys, you will get a single domain like `your-app.pages.dev`.

## Configuration Check

Make sure that in `public/index.html` (line ~52), `window.APP_URL` is set to point to your domain's `/app` URL:
```javascript
window.APP_URL = 'https://your-app.pages.dev/app';
```
*(For example, if your domain is `listenadfree.qzz.io`, set it to `https://listenadfree.qzz.io/app`).*

---

# Alternative: Deploy on Cloudflare Pages — Two Projects (Legacy)

If you prefer to keep the landing page and player app separate, you need **two** separate Cloudflare Pages projects from this same repo.

## 1) LANDING project (gives you the domain people share)

- **Framework preset:** `None`
- **Build command:** *(leave empty)*
- **Build output directory:** `public`
- **Root directory:** *(repo root, leave empty)*
- **Wrangler configuration:** If Cloudflare detects `_worker.js` and asks about a Wrangler configuration file, choose **No** (since the landing project is purely static and doesn't run a worker).

Before deploying, edit `window.APP_URL` in `public/index.html` to point to the **App project's** URL (e.g., `https://your-app.pages.dev/app`).

## 2) APP project (the actual TanStack Start music app)

- **Framework preset:** `None`
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Environment variables:** `NODE_VERSION = 20`
- **Compatibility flags:** add `nodejs_compat`
