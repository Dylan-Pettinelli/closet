# Closet

A personal outfit app for iPhone, installed from the web as a PWA. You photograph your clothes, build outfits by swiping through each category, save looks you've worn or want to try, and get outfit ideas from your own closet.

Everything is stored on the phone in IndexedDB. There's no account, no server and no cost. It works offline once it's installed.

**Stack:** Vite, React, TypeScript, Dexie (IndexedDB), vite-plugin-pwa, Vitest. It's hosted on GitHub Pages.

## Run locally

Requires Node 20+ (22 recommended).

```bash
npm install
npm run dev        # http://localhost:5173/closet/
```

Other scripts:

| Command             | What it does                                                  |
| ------------------- | ------------------------------------------------------------- |
| `npm test`          | Unit tests: shuffle rules and backup export/import round-trip |
| `npm run typecheck` | TypeScript check                                              |
| `npm run build`     | Production build to `dist/` (includes the service worker)     |
| `npm run preview`   | Serve the production build at http://localhost:4173/closet/   |
| `npm run icons`     | Regenerate the app icons in `public/icons/`                   |

In dev mode, **Settings → Developer → Add 300 sample items** fills the closet with placeholder pieces so you can try the app at a realistic size. The button doesn't appear in production builds.

To try it on your phone before deploying, run `npm run dev -- --host` and open the printed network URL in Safari on the same Wi-Fi. Install and offline mode need HTTPS, so test those on the deployed site.

## Deploy to GitHub Pages

1. Create a GitHub repo named **`closet`**. It can be private if your plan supports Pages for private repos.
2. Push this project:
   ```bash
   git remote add origin https://github.com/<you>/closet.git
   git push -u origin main
   ```
3. In the repo, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
4. Every push to `main` runs [.github/workflows/deploy.yml](.github/workflows/deploy.yml): install, test, build, deploy. The site will be at `https://<you>.github.io/closet/`.

The base path comes from the repo name automatically in CI. If you build somewhere else under a different path, set `BASE_PATH`, for example `BASE_PATH=/my-closet/ npm run build`.

> **Your data belongs to the URL.** iOS keeps each site's storage separately, so renaming the repo or moving to a custom domain gives you an empty closet. Back up first, then restore on the new URL.

## Install on iPhone

1. Open `https://<you>.github.io/closet/` in **Safari**. Other browsers on iOS can't install web apps.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Open Closet from the home screen. It runs full-screen, follows your light/dark setting and works offline.
4. Add your first piece. Closet asks iOS to keep its storage persistent. You can check the status in **Settings → Storage**.

Updates install automatically: after you push, the new version loads the next time you open the app (sometimes it takes one extra relaunch).

## Back up your data

Your closet lives only on your phone. If you delete the home-screen app or clear Safari website data, it's gone. Back up regularly. Settings shows a reminder and a dot on its tab when your last backup is more than 14 days old.

**To back up:** go to **Settings → Backup → Create backup**, then tap **Save backup** and choose **Save to Files** (iCloud Drive is a good place). You get `closet-backup-YYYY-MM-DD.zip` containing:

- `backup.json`: every item, outfit, tag, category and wear date
- `images/`: every photo (full size and thumbnails)

**To restore:** go to **Settings → Backup → Restore from backup** and pick the zip. This **replaces** everything currently in the app. Use it to move to a new phone or a new URL.

## Using it

- **Closet:** tap **+** to add pieces. You can take a photo or pick several from your library at once. The quick flow is photo → category → color(s) → save. Brand, formality, season, price and notes are optional under _More details_. Filter by category, color, formality and season, or search by brand, notes or type.
- **Build:** swipe each row (outerwear, top, bottom, shoes, accessory) to compose a flat lay. **Lock** a row to keep that piece, then **Shuffle** the rest. Tap **Save** to name and tag the outfit.
- **Outfits:** your saved outfits and _Saved looks_. A saved look is a real photo, either a mirror selfie or an inspo pic, optionally linked to the closet pieces that match it. **Wore this today** logs the date and adds a wear to each piece.
- **Ideas:**
  - **Shuffle** generates a random outfit that follows the rules, filtered by formality, season or occasion, with locks.
  - **Around** gives five outfits built around one piece.
  - **Forgotten** lists pieces you haven't worn in 30+ days, with an outfit for each.
  - **Stats** shows most and least worn pieces and cost per wear (add prices to items).
- **Settings:** backup and restore, storage, background removal, and editing categories, types and tags.

### Background removal (optional)

Turn on **Settings → Photos → Remove backgrounds** to cut out new item photos on the phone using [@imgly/background-removal](https://github.com/imgly/background-removal-js). Existing items also get a **Remove background** button. The first use downloads about 45MB from imgly's CDN, which the app then caches for offline use, and each photo takes a few seconds. The library is AGPL-licensed, which is fine for personal use.

## Tweak the matching rules

All outfit logic reads from one file: [src/ideas/rules.config.ts](src/ideas/rules.config.ts).

| Setting                                | Default                                                                                                               |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `neutrals`                             | Colors that go with anything (black, white, gray, navy, tan, olive, and so on)                                        |
| `maxAccentColors`                      | Up to 2 non-neutral colors per outfit                                                                                 |
| `maxBoldPieces`                        | At most 1 bold/patterned piece. Items count as bold via the _Bold / patterned_ toggle or the _Multi / pattern_ color. |
| `formalityOrder`, `maxFormalitySpread` | athletic → casual → smart-casual → work, with at most one step between pieces                                         |
| `subcategoryFormality`                 | Formality guessed from the type when you don't set one, e.g. joggers = casual, dress shoes = work                     |
| `forbiddenPairs`                       | Never paired, e.g. joggers + dress shoes                                                                              |
| `tagFormality`                         | What an occasion filter means, e.g. gym = athletic, work = smart-casual/work                                          |
| `outerwearChance`, `accessoryChance`   | How often Shuffle adds a layer or accessory, by season                                                                |
| `score`                                | Soft preferences: exact formality match, fewer accent colors, favorites, recently worn                                |
| `forgottenDays`                        | 30                                                                                                                    |

After changing rules, run `npm test` to check that nothing broke, then push.

## Project layout

```
src/
  db/          types, Dexie schema, defaults, repo (CRUD, wear logging, undo), React hooks
  ideas/       rules.config.ts, engine.ts (shuffle / build-around / forgotten) + tests
  lib/         image resize, backup zip, storage, background removal, colors, utils
  components/  tab bar shell pieces, virtualized ItemGrid, sheets, toasts, icons
  features/
    closet/    grid, filters, add flow, item detail
    outfits/   builder + carousels, gallery, outfit detail, saved looks
    ideas/     shuffle, build around, forgotten, stats
    settings/  backup/storage/photos, categories & tags editor
tests/         backup round-trip test
scripts/       icon generator, Windows-safe test runner
```

Photos are resized to a maximum of 1200px plus a 300px thumbnail, at 0.8 quality. They're saved as WebP where the browser can encode it and JPEG otherwise; iOS Safari currently produces JPEG. The closet grid is virtualized, so it stays fast with hundreds of items.
