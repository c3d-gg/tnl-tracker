# Nix Tracker — Throne & Liberty

A mobile-first daily & weekly task checklist for [Throne & Liberty](https://www.playthroneandliberty.com/),
with EXP/level gamification, a completion streak, and a 30-day consistency calendar.

**Live:** https://c3d-gg.github.io/tnl-tracker/

All progress is stored locally in your browser via **IndexedDB** — there's no account and
no server. Data is per-browser/per-device and is not synced.

## Tech stack

- [Vite](https://vite.dev/) + [React 18](https://react.dev/)
- [Tailwind CSS v3](https://tailwindcss.com/) with [`tailwindcss-animate`](https://github.com/jamiebuilds/tailwindcss-animate)
- IndexedDB for persistence

## Local development

```bash
npm install
npm run dev        # start the dev server (Vite prints the local URL)
npm run build      # production build into dist/
npm run preview    # serve the production build locally
```

> The app is configured with `base: '/tnl-tracker/'` in `vite.config.js` so assets resolve
> under the GitHub Pages project subpath. The Vite dev server handles this automatically.

## Deployment

The site is published to the **`gh-pages`** branch and served by GitHub Pages. To deploy:

```bash
npm run deploy   # builds, then pushes dist/ to the gh-pages branch
```

> A GitHub Actions workflow (`.github/workflows/deploy.yml`) is also included for fully
> automated deploys on push to `main`. It is **not active** yet because pushing a workflow
> file requires the `workflow` token scope. To switch to Actions later: grant the scope
> (`gh auth refresh -h github.com -s workflow`), push the workflow file, and set the Pages
> source to "GitHub Actions" in the repo settings.

## Data safety — do not wipe users' saves

User progress lives in an IndexedDB database named `TLTrackerDB`. Because data is keyed by
specific names/ids, a few rules **must** be followed when editing the code, or existing
players will lose their progress:

1. **Never rename `DB_NAME`** (`'TLTrackerDB'` in `src/App.jsx`). A new name creates a fresh,
   empty database and orphans the old data — it looks like everything was wiped.
2. **Only ever bump `DB_VERSION` upward**, and inside `onupgradeneeded` only *add* object
   stores/indexes behind `if (!db.objectStoreNames.contains(...))` guards. Never
   `deleteObjectStore` a store that's in use.
3. **Never change an existing store's `keyPath`.** IndexedDB can only do this by deleting and
   recreating the store, which wipes its data. Add a new store and migrate inside
   `onupgradeneeded` instead.
4. **Keep `checklistData` `id`s stable.** Completion history is keyed by these integer ids.
   Renumbering or reordering them silently orphans users' checked-off history. Add new tasks
   with new, never-before-used ids; don't reuse or shift existing ones.

> Note: IndexedDB is scoped per origin, so data created while developing on `localhost` does
> not carry over to the live `c3d-gg.github.io` site — that's expected, not data loss.

## Known limitations

- The current day/week is captured when the page loads. If you leave the tab open across
  midnight (or the weekly Monday reset), it won't roll over until you refresh.
- "Streak" tracks your current streak only; there is no separate all-time max.
