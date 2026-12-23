# Exercise data

`exercises.json` is the exercise list from [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db) (`dist/exercises.json`), released into the public domain under the [Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE). 897 exercises with muscles, equipment, level, category and step-by-step instructions.

Images are not copied here: the seed script points each exercise at the dataset's images on GitHub
(`https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/<id>/<n>.jpg`).

**Load into MongoDB** (safe to run again; it updates instead of duplicating):

```bash
npm run seed
```

**Refresh from upstream:**

```bash
curl -L https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json -o server/data/exercises.json
npm test && npm run seed
```

## Exercise videos

`videos.json` maps each exercise to a short YouTube how-to video. It's filled in by `npm run find-videos`, which searches YouTube for "*<exercise name>* exercise proper form" (short, embeddable videos only, safe search on). The free YouTube quota allows about 100 searches a day, so the script does up to 95 per run and picks up where it left off.

**It runs by itself every day** on GitHub (the *Find exercise videos* workflow) and opens or updates one PR, "Add exercise videos (daily)". Merge it whenever you like, then run `npm run seed` to load the videos into the database.

### One-time setup (about 5 minutes)

1. Go to [console.cloud.google.com](https://console.cloud.google.com), create a project (any name, e.g. `getfit`).
2. **APIs & Services → Library**, search **YouTube Data API v3**, click **Enable**.
3. **APIs & Services → Credentials → Create credentials → API key**. Click the new key → **API restrictions → Restrict key → YouTube Data API v3** → Save. No billing needed.
4. On GitHub: repo **Settings → Secrets and variables → Actions → New repository secret**, name `YOUTUBE_API_KEY`, paste the key.
5. On GitHub: repo **Settings → Actions → General → Workflow permissions**, tick **Allow GitHub Actions to create and approve pull requests**, Save.
6. Repo **Settings → General → Pull Requests**, tick **Allow auto-merge**, so each daily video PR merges itself once CI passes.
7. Optional, to start right away: **Actions → Find exercise videos → Run workflow**.

To run it locally instead, put `YOUTUBE_API_KEY=...` in `.env` and run `npm run find-videos`.

### Fixing a wrong video

Add the exercise to `video-overrides.json` (it always wins over `videos.json`):

```json
{
  "Barbell_Curl": { "youtubeId": "VIDEO_ID", "title": "Video title", "channel": "Channel name" },
  "Some_Exercise": null
}
```

`null` means "no video" (the page shows a *Watch how on YouTube* search button instead). The video id is the part after `v=` in a YouTube link.

### Removing dead links

`npm run find-videos -- --check` checks every saved video still exists (no API key needed) and drops the ones that don't, so the next run finds replacements.
