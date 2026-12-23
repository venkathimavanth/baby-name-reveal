# A Little Name Reveal — Baby Quiz & Keepsake Gallery

A classic, warm, interactive baby name reveal game built with **React + Vite + TypeScript + Tailwind CSS**. Share one link with friends and family so they can enter their name, answer playful questions (multiple choice or yes/no), see your baby’s happy or grumpy reaction photos, unlock the grand name reveal with confetti and a celebratory slideshow, explore the keepsake gallery, and compare scores on the leaderboard.

---

## Quick Start (Local)

```bash
npm install
npm run dev
```

Open the local URL shown in the terminal. Click **Admin** in the top bar and enter your Admin PIN to customize everything.

---

## How Data Is Saved (Pure FE vs. Live Shared Leaderboard)

This app supports **both** modes cleanly:

### 1. Pure Frontend Mode (Default — Zero Accounts)
- Works immediately with zero setup using `localStorage` and `public/quiz-data.json`.
- **Adding photos & questions**: Open **Admin** → upload photos & edit questions → click **Save Changes** to preview immediately → click **Export `quiz-data.json`** → replace `public/quiz-data.json` with the downloaded file → redeploy so every guest sees your updated quiz and photos.
- **Scores**: Saved in the browser (`localStorage`). Great when passing one phone around at a party or having guests click **Share Score** to copy their result into your family group chat.

### 2. Optional Free Live Sync (Supabase — Cross-Device Leaderboard & Instant Admin Edits)
If you want **everyone on their own phone** to appear on one shared leaderboard (and edit quizzes live without redeploying):
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the contents of [`supabase-schema.sql`](./supabase-schema.sql), and click **Run**.
3. Go to **Project Settings → API** and copy your **Project URL** and **anon public key**.
4. Either:
   - Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your hosting provider (Netlify / Vercel / Cloudflare Pages) so every guest connects automatically, **or**
   - Paste them inside **Admin → Scores & Hosting → Optional: Live Cross-Device Sync** to test locally.

---

## Replacing the Placeholder Baby Photos

You have two easy options:
- **Inside Admin Studio** (no coding): Click **Upload Happy Photo**, **Upload Grumpy Photo**, or **Upload File** on any slideshow/gallery card. Images are automatically resized & compressed in the browser so they stay fast.
- **Direct files**: Drop your images into `public/images/` (e.g., `happy.jpg`, `angry.jpg`, `photo1.jpg`) and set the path in Admin (or in `public/quiz-data.json`) to `./images/happy.jpg`.

---

## Free Hosting / Deployment

Build check:
```bash
npm run build
```
This outputs a ready-to-host static folder in `dist/`.

### Option A: Netlify (Easiest — Free)
- **Drag & Drop**: Run `npm run build`, go to [app.netlify.com/drop](https://app.netlify.com/drop), and drag the `dist/` folder in — instant live link!
- **Git Deploy**: Push to GitHub → connect repo in Netlify → Build command: `npm run build`, Publish directory: `dist`.

### Option B: Vercel (Free)
- Push to GitHub → import repo at [vercel.com/new](https://vercel.com/new) → Framework Preset: **Vite** → Deploy.

### Option C: Cloudflare Pages (Free)
- Push to GitHub → Cloudflare Dashboard → **Pages → Connect to Git** → Build command: `npm run build`, Output directory: `dist`.

### Option D: GitHub Pages (Free)
- `vite.config.ts` already uses `base: './'`, so the contents of `dist/` work cleanly on any subpath.

---

## Note on Admin PIN & Privacy
The Admin PIN (editable inside Admin) is a lightweight client-side screen lock intended to keep curious guests from accidentally editing your quiz. Do not store sensitive secrets in the quiz config.
