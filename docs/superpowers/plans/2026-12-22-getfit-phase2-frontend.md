# GetFit Phase 2: New Frontend + Exercise Browser + Videos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 2022 Create React App frontend with a Vite + React app that has sign-up/login and a mobile-first exercise browser (filters, search, detail pages with a how-to video, clickable body diagram) on top of the Phase 1 API.

**Decision (Freddy, 2026-12-22):** every exercise gets a YouTube how-to video, found automatically by a script using the YouTube Data API (Option A). Free quota allows ~100 searches/day, so a daily GitHub Action fills them in over ~9 days and opens a PR with the new videos; Freddy merges. Exercises without a video yet show a "Watch on YouTube" search button.

**Architecture:** `frontend/` becomes a fresh Vite app (old CRA code deleted). Server state lives in one RTK Query API slice (`/api`, cookies included). Exercise filters live in the URL query string so every view is linkable and survives reload. Component tests use Vitest + React Testing Library + MSW (mocked API). In production Express serves `frontend/dist` (already wired in `server/index.js`).

**Tech Stack:** Vite 8, React 19, React Router 8 (declarative mode), Redux Toolkit 2 + RTK Query, plain CSS with custom properties (CSS Modules per component), Vitest, React Testing Library, MSW 3, jsdom.

**Spec:** `docs/superpowers/specs/2026-12-22-getfit-revamp-design.md` (delivery steps 4 and 5)

**Builds on:** Phase 1 (`docs/superpowers/plans/2026-12-22-getfit-phase1-foundation.md`): `/api/auth/*`, `/api/exercises`, `/api/exercises/filters`, `/api/exercises/:slug`.

## Global Constraints

- Every change is a GitHub issue + PR closing it on `freddyrendon/getfit`; **Claude never merges, Freddy merges**; PRs stack on the previous branch when it's unmerged. CI must pass.
- Commit author `Freddy Rendon <98502642+freddyrendon@users.noreply.github.com>`; commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; PR body ends with the Claude Code line.
- JavaScript only (`.js`/`.jsx`), ES modules.
- **Mobile-first:** layouts designed at 360 px wide first; no horizontal scrolling at 360 px; every tap target ≥ 44 × 44 px.
- **Dark theme default**; text contrast ≥ 4.5:1 (WCAG AA) on its background.
- The frontend never sends empty query params to the API.
- User-facing copy: plain and friendly; errors say what to do ("Couldn't load exercises. Try again.").
- No secrets in the frontend; no tokens in `localStorage` (auth is the httpOnly cookie).

## Review Focus

1. **API down or slow** (server stopped, 500, network error) → each page shows a friendly error with a "Try again" button, never a blank screen or stuck spinner. (Tasks 4, 5, 6 tests.)
2. **Exercises without photos** (24 in the dataset) → card and detail show a placeholder of the same size; layout doesn't jump. (Tasks 5, 6 tests.)
3. **Deep links and odd URLs** → `/exercises?muscle=biceps&page=3` reload restores filters and page; unknown values in the URL (`muscle=wings`, `page=abc`) are dropped instead of erroring; unknown routes show a 404 page. (Tasks 3, 5 tests.)
4. **Session ends** (logout, expired cookie → `/me` 401) → the header switches to logged-out state; after logging in the user returns to the page they came from. (Task 4 tests.)
5. **Small phones (360 px)** → no horizontal scroll, filters collapse into a panel, tap targets ≥ 44 px. (Task 7 manual check with screenshots.)

---

### Task 1: API polish the frontend needs

Deferred items from the Phase 1 review that the frontend will hit.

**Files:**
- Modify: `server/validation/exercises.js`, `server/validation/auth.js`
- Test: `server/tests/exercises.test.js`, `server/tests/auth.test.js`

**Interfaces:**
- Produces: `GET /api/exercises?muscle=&q=` treats empty-string params as absent (same as omitted).
- Produces: missing register/login fields return friendly messages: `"Username is required"`, `"Email is required"`, `"Password is required"`.

- [ ] **Step 1: Write failing tests**
  - `GET /api/exercises?muscle=&equipment=&level=&category=&q=` → 200, `total 897`
  - `POST /api/auth/register {}` → 400 with `errors` exactly `{ username: "Username is required", email: "Email is required", password: "Password is required" }`
  - `POST /api/auth/login {}` → 400 `errors.email === "Email is required"`, `errors.password === "Password is required"`
- [ ] **Step 2:** `npm test` → those FAIL.
- [ ] **Step 3:** Preprocess `""` → `undefined` for the filter/q fields; add required-error messages to the zod fields.
- [ ] **Step 4:** `npm test` → PASS; `npm run lint` → 0.
- [ ] **Step 5:** Commit; issue "API: ignore empty filters and give friendly required-field errors"; PR.

### Task 2: How-to videos for every exercise

**Files:**
- Create: `server/data/videos.json` (starts as `{}`), `server/data/video-overrides.json` (starts as `{}`), `server/videos/youtube.js`, `server/scripts/find-videos.js`, `server/tests/videos.test.js`, `.github/workflows/find-videos.yml`
- Modify: `server/models/Exercise.js`, `server/scripts/seed-exercises.js`, `server/data/README.md`, `.env.example`, `package.json`, `server/tests/seed.test.js`, `server/tests/exercises.test.js`

**Interfaces:**
- Data: `videos.json` = `{ [slug]: { youtubeId, title, channel } }`, keys sorted, 2-space JSON, committed. `video-overrides.json` = `{ [slug]: { youtubeId, title, channel } | null }` — hand fixes; an entry wins over `videos.json`, `null` means "no video".
- Produces: `Exercise.video: { youtubeId, title, channel } | null` (default `null`). `seedExercises(rawList, { videos = {}, overrides = {} } = {})` sets `video` from override, else `videos[slug]`, else `null`; the CLI loads both files. `GET /api/exercises/:slug` includes `video`. List items do not.
- Produces: `searchVideo(name, { apiKey, fetch }) -> { youtubeId, title, channel } | null` — YouTube Data API `search.list` with `part=snippet`, `type=video`, `videoEmbeddable=true`, `videoDuration=short`, `safeSearch=strict`, `maxResults=5`, `q = "<name> exercise proper form"`; returns the first result, `null` if none. Throws `QuotaExceededError` on HTTP 403 with reason `quotaExceeded` / `dailyLimitExceeded`; other non-2xx throw `Error("YouTube API error <status>")`. HTML entities in titles decoded (`&amp;` `&#39;` `&quot;`).
- Produces: `videoExists(youtubeId, { fetch }) -> boolean` via `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<id>&format=json` (no key): 200 → true, 400/401/404 → false.
- Produces: `findVideos({ exercises, videos, overrides, apiKey, fetch, limit = 95 }) -> { videos, found, missing, remaining, stoppedForQuota }` — goes through exercises (alphabetical by name) that have no entry in `videos` or `overrides`, at most `limit` searches; on `QuotaExceededError` stops and returns what it has (never loses found videos). `missing` = searched with no result (recorded as `null` in `videos` so they aren't searched again).
- CLI `npm run find-videos` (`node --env-file-if-exists=.env server/scripts/find-videos.js`): requires `YOUTUBE_API_KEY` ("Missing YOUTUBE_API_KEY — see server/data/README.md"), writes `videos.json`, prints `Found N videos (M with no result). R exercises left.` `--check` mode verifies every saved id with `videoExists` and removes dead ones (no API key needed).
- Workflow `find-videos.yml`: `schedule: cron "17 9 * * *"` + `workflow_dispatch`; `permissions: contents: write, pull-requests: write`; runs `npm ci && npm run find-videos` with `YOUTUBE_API_KEY: ${{ secrets.YOUTUBE_API_KEY }}`; if `videos.json` changed, force-pushes branch `chore/daily-videos` (based on `main`) and opens the PR "Add exercise videos (daily)" if none is open (`gh pr create`), otherwise the push updates it. Never merges. Skips cleanly when the secret is missing.
- `.env.example` gains `YOUTUBE_API_KEY=` (optional; only the script uses it).

- [ ] **Step 1: Write failing tests** `videos.test.js` (fake `fetch`, no network):
  - `searchVideo` builds a URL containing `videoEmbeddable=true`, `videoDuration=short`, `q=Barbell+Curl+exercise+proper+form` (or `%20`), and the key; maps the first item to `{ youtubeId, title, channel }`; decodes `&#39;` in titles
  - empty `items` → `null`; 403 `quotaExceeded` → throws `QuotaExceededError`; 500 → throws "YouTube API error 500"
  - `findVideos` with 3 exercises, `limit 2` → 2 searches, `remaining 1`
  - `findVideos` skips slugs already in `videos` or `overrides`
  - quota error on the 2nd search → `stoppedForQuota: true` and the 1st result is kept
  - a no-result search stores `null` and counts in `missing`
  - `videoExists`: 200 → true, 404 → false
  - seed: override beats `videos.json`; override `null` → `video: null`; no entry → `video: null`
  - `GET /api/exercises/:slug` returns `video`; list items have no `video` key
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` PASS, lint 0; run `npm run find-videos` without a key → prints the missing-key message, exit 1; `npm run find-videos -- --check` on `{}` → `0 checked`.
- [ ] **Step 5:** Document in `server/data/README.md`: how to get a YouTube Data API key (Google Cloud → new project → enable "YouTube Data API v3" → Credentials → API key → restrict to that API), add it as `.env` `YOUTUBE_API_KEY` and as the repo secret `YOUTUBE_API_KEY`, and turn on Settings → Actions → "Allow GitHub Actions to create and approve pull requests"; how to fix a wrong video with `video-overrides.json`.
- [ ] **Step 6:** Commit; issue "Add a how-to video to every exercise"; PR.

### Task 3: Vite app scaffold, layout, test harness, CI

**Files:**
- Delete: all of `frontend/` (CRA app, `body_diagram.png`, old images)
- Create: `frontend/package.json`, `frontend/index.html`, `frontend/vite.config.js`, `frontend/eslint.config.js`, `frontend/src/main.jsx`, `frontend/src/App.jsx`, `frontend/src/app/store.js`, `frontend/src/api/api.js`, `frontend/src/styles/tokens.css`, `frontend/src/styles/global.css`, `frontend/src/components/Layout/Layout.jsx` (+ `.module.css`), `frontend/src/pages/HomePage.jsx`, `frontend/src/pages/NotFoundPage.jsx`, `frontend/src/test/setup.js`, `frontend/src/test/server.js`, `frontend/src/test/fixtures.js`, `frontend/src/test/render.jsx`, `frontend/src/App.test.jsx`, `frontend/public/favicon.svg`
- Modify: root `package.json` (scripts), `.github/workflows/ci.yml`

**Interfaces:**
- Produces: `api` (RTK Query `createApi`, `reducerPath: "api"`, `fetchBaseQuery({ baseUrl: "/api", credentials: "include" })`). Endpoints are added by later tasks with `api.injectEndpoints`.
- Produces: `makeStore() -> Store` (configureStore with `api` reducer + middleware).
- Produces: `<App />` — `<Routes>` inside `<Layout>`: `/` → `HomePage`, `*` → `NotFoundPage`. `main.jsx` wraps it in `<Provider store={makeStore()}><BrowserRouter>`.
- Produces: `<Layout>` — header (logo "GetFit" linking `/`, nav link "Exercises" → `/exercises`, an auth slot filled in Task 4), `<main>` with `<Outlet>`-free children, footer with credits link to the repo.
- Produces (tests): `renderWithProviders(ui, { route = "/" } = {}) -> { store, user, ...RTL }` using `MemoryRouter initialEntries={[route]}`, fresh `makeStore()`, `userEvent.setup()`; `server` (MSW `setupServer` with default handlers from `fixtures.js`: `/api/auth/me` → 401, `/api/exercises/filters` → the real filter lists, `/api/exercises` → 3 fixture exercises); `setup.js` starts/resets/closes `server` and imports `@testing-library/jest-dom/vitest`.
- Fixtures: `exerciseFixtures` = 3 exercises (one with **no images**), `filterFixtures` = `{ muscles (17), equipment (12), levels: ["beginner","expert","intermediate"], categories (7) }` copied from the API.
- Dev: `vite.config.js` proxies `/api` → `http://localhost:5000`. Root scripts: `dev:web` = `npm run dev --prefix frontend` (run alongside `npm run dev` in a second terminal; no extra process-runner dependency), `build` = `npm ci --prefix frontend && npm run build --prefix frontend` (Render's build command in Phase 6).
- Design tokens (`tokens.css`): `--bg #0f1115`, `--surface #181b22`, `--surface-2 #222632`, `--text #f2f4f8`, `--text-muted #a7adbb`, `--accent #4ade80`, `--accent-text #0b1a10`, `--danger #f87171`, `--radius 12px`, `--tap 44px`, spacing scale `--s1 4px … --s6 32px`, font `system-ui`.

- [ ] **Step 1: Write failing tests** `frontend/src/App.test.jsx`:
  - at `/`: header has link named "GetFit" and link "Exercises"; heading level 1 on the home page exists
  - at `/no-such-page`: heading "Page not found" and a link "Back to home" → `/`
- [ ] **Step 2:** `npm test --prefix frontend` → FAIL (no app yet; first install deps).
- [ ] **Step 3:** Scaffold files above; delete old `frontend/`.
- [ ] **Step 4:** `npm test --prefix frontend` → PASS; `npm run lint --prefix frontend` → 0; `npm run build --prefix frontend` → creates `frontend/dist/index.html`.
- [ ] **Step 5:** CI: add job `web` (Node 22, `npm ci --prefix frontend`, lint, test, build) alongside `test`.
- [ ] **Step 6:** Commit; issue "Replace the 2022 Create React App frontend with Vite + React"; PR.

### Task 4: Sign up, log in, log out

**Files:**
- Create: `frontend/src/api/authApi.js`, `frontend/src/pages/LoginPage.jsx`, `frontend/src/pages/SignupPage.jsx`, `frontend/src/components/AuthForm/AuthForm.module.css`, `frontend/src/components/AuthNav/AuthNav.jsx`, `frontend/src/components/FormField/FormField.jsx`, `frontend/src/pages/auth.test.jsx`
- Modify: `frontend/src/App.jsx`, `frontend/src/components/Layout/Layout.jsx`, `frontend/src/test/fixtures.js`

**Interfaces:**
- Produces (`authApi` via `injectEndpoints`, tag `"Me"`): `useGetMeQuery()` → `data` is the user object or `null` (a 401 resolves to `null`, not an error — use a `queryFn` or `transformErrorResponse`); `useLoginMutation()`, `useRegisterMutation()`, `useLogoutMutation()` — each invalidates `"Me"`.
- Routes: `/login`, `/signup`. Both accept `?next=/path` (only same-site paths starting with `/` and not `//`; otherwise `/`); on success navigate to `next`.
- `<AuthNav>` in the header: logged out → links "Log in" and "Sign up" (login link carries `next` = current path); logged in → username text and a "Log out" button.
- Forms: labeled inputs (`Username`, `Email`, `Password`), client checks matching the API rules (username 3–20 `[A-Za-z0-9_]`, email contains `@`, password ≥ 8), server `errors.<field>` shown under that field, 401/429/other errors shown in a form-level alert (`role="alert"`). Submit button disabled while pending.

- [ ] **Step 1: Write failing tests** `auth.test.jsx` (MSW handlers per test):
  - header logged out shows "Log in" and "Sign up"
  - header with `/me` → user `freddy` shows "freddy" and "Log out"; clicking "Log out" calls `POST /api/auth/logout` and header returns to "Log in"
  - signup with password "short" shows "Password must be at least 8 characters" and makes no request
  - signup where API returns 409 `{ errors: { email: "Email is already registered" } }` shows that text next to Email
  - login success at `/login?next=/exercises` ends on the Exercises route
  - login with `next=//evil.com` ends on `/`
  - login 401 shows "Invalid email or password" in an alert
  - login 429 shows "Too many attempts, try again later"
  - `/me` network error → header still renders logged-out links (no crash) *(Review Focus 1, 4)*
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** test + lint → PASS/0.
- [ ] **Step 5:** Commit; issue "Sign up, log in and log out pages"; PR.

### Task 5: Exercise browser

**Files:**
- Create: `frontend/src/api/exercisesApi.js`, `frontend/src/features/exercises/exerciseParams.js`, `frontend/src/features/exercises/exerciseParams.test.js`, `frontend/src/pages/ExercisesPage.jsx` (+ `.module.css`), `frontend/src/components/ExerciseCard/ExerciseCard.jsx` (+ css), `frontend/src/components/ExerciseFilters/ExerciseFilters.jsx` (+ css), `frontend/src/components/ExerciseImage/ExerciseImage.jsx` (+ css), `frontend/src/components/StatusMessage/StatusMessage.jsx`, `frontend/src/pages/ExercisesPage.test.jsx`
- Modify: `frontend/src/App.jsx`

**Interfaces:**
- Produces (`exercisesApi`): `useGetExercisesQuery(args)` → `GET /api/exercises` with only non-empty args; `useGetExerciseFiltersQuery()`; `useGetExerciseQuery(slug)`.
- Produces: `parseExerciseParams(searchParams: URLSearchParams, filters | undefined) -> { muscle, equipment, level, category, q, page }` — strings or `""`, `page` integer ≥ 1 (default 1); a value not in `filters` is dropped (when `filters` is undefined, keep values as-is); `toApiArgs(params) -> object` drops empty values and `page: 1`; `toSearchParams(params) -> URLSearchParams` same rule. Changing any filter resets `page` to 1.
- Route `/exercises`: title "Exercises"; search box (label "Search exercises", 300 ms debounce, updates `q` in URL); selects Muscle / Equipment / Level / Type (category) with "Any" option; "Clear filters" button when any filter set; result count ("85 exercises"); grid of `ExerciseCard` (photo, name, primary muscle, level badge, links to `/exercises/:slug`); pagination "Previous" / "Page N of M" / "Next". On screens < 720 px filters sit behind a "Filters" toggle button (`aria-expanded`).
- `ExerciseImage({ src, alt })`: fixed 4:3 box, `loading="lazy"`; when `src` is missing or fails to load, shows a placeholder (icon + "No photo") in the same box.
- `StatusMessage({ kind: "loading"|"error"|"empty", onRetry? })` — error has "Try again" calling `onRetry` (RTK `refetch`).

- [ ] **Step 1: Write failing tests**
  - `exerciseParams.test.js`: parse `muscle=wings&page=abc` with filters → `muscle: ""`, `page: 1`; parse `muscle=biceps&page=3` → kept; `toApiArgs({ muscle:"", q:"", page:1, level:"beginner" })` → `{ level: "beginner" }`; `toSearchParams` with `page: 2` includes `page=2`
  - `ExercisesPage.test.jsx`:
    - lists fixture exercises with names and a count "3 exercises"
    - the fixture with no images renders "No photo" *(Review Focus 2)*
    - choosing Muscle "biceps" updates the URL to `?muscle=biceps` and the request includes `muscle=biceps` (assert via MSW request capture)
    - typing "curl" requests `q=curl` once after the debounce (use fake timers or `waitFor`)
    - at route `/exercises?muscle=biceps&page=3`, the Muscle select shows "biceps" and the request has `page=3` *(Review Focus 3)*
    - at route `/exercises?muscle=wings`, the request has no `muscle` param *(Review Focus 3)*
    - API 500 → "Couldn't load exercises." and "Try again" refetches (second request succeeds, list shows) *(Review Focus 1)*
    - API returns `total 0` → "No exercises match these filters." with "Clear filters"
    - "Next" moves to `page=2`; changing a filter after that resets to page 1
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** test + lint → PASS/0.
- [ ] **Step 5:** Commit; issue "Exercise browser with filters, search and pages"; PR.

### Task 6: Exercise detail page

**Files:**
- Create: `frontend/src/pages/ExerciseDetailPage.jsx` (+ `.module.css`), `frontend/src/components/ExerciseVideo/ExerciseVideo.jsx` (+ `.module.css`), `frontend/src/pages/ExerciseDetailPage.test.jsx`
- Modify: `frontend/src/App.jsx`, `frontend/src/pages/ExercisesPage.jsx` (cards link with `state: { from: location.search }`)

**Interfaces:**
- Consumes: `useGetExerciseQuery(slug)`, `ExerciseImage`, `StatusMessage`.
- Route `/exercises/:slug`: back link "← All exercises" returning to `/exercises` + the saved search string (or plain `/exercises` on direct visit); h1 = name; photos: when 2 images, a "Start / Finish" two-button toggle (`aria-pressed`) switching the shown image; badges for level, equipment, category; "Primary muscles" and "Secondary muscles" as links to `/exercises?muscle=<m>` (secondary only if present); "How to do it" ordered list of instructions. Sets `document.title` to `<name> · GetFit`.
- **Video** (top of the page, above photos) via `<ExerciseVideo video={exercise.video} name={exercise.name} />` (`frontend/src/components/ExerciseVideo/`): 16:9 box showing the thumbnail `https://i.ytimg.com/vi/<id>/hqdefault.jpg` with a play button (`aria-label="Play video: <title>"`); clicking swaps in an iframe `https://www.youtube-nocookie.com/embed/<id>?autoplay=1` (`title` = video title, `allow="autoplay; encrypted-media; picture-in-picture"`, `allowFullScreen`), so YouTube loads only when wanted. Caption: video title · channel, plus a small link "Wrong video?" → `https://github.com/freddyrendon/getfit/issues/new?title=Wrong%20video%3A%20<name>`. When `video` is `null`: a "Watch how on YouTube" button linking `https://www.youtube.com/results?search_query=<name>+exercise+proper+form` (`target="_blank" rel="noopener noreferrer"`).
- 404 from API → "We couldn't find that exercise." with link to `/exercises`.

- [ ] **Step 1: Write failing tests**
  - renders name, ordered instructions (count matches fixture), level badge
  - with `video`: thumbnail shown, no iframe; clicking "Play video: …" renders an iframe whose `src` starts with `https://www.youtube-nocookie.com/embed/<id>`
  - with `video: null`: link "Watch how on YouTube" whose `href` contains `search_query=` and the exercise name
  - Start/Finish toggle swaps the image `src` between `images[0]` and `images[1]`
  - exercise with no images shows "No photo" and no toggle *(Review Focus 2)*
  - primary muscle link points to `/exercises?muscle=<muscle>`
  - back link uses the saved search when navigated from the list with `state.from = "?muscle=biceps"`
  - 404 → "We couldn't find that exercise."; 500 → error with "Try again" *(Review Focus 1)*
- [ ] **Step 2–4:** FAIL → implement → PASS; lint 0.
- [ ] **Step 5:** Commit; issue "Exercise detail page with video, photos and instructions"; PR.

### Task 7: Body diagram + home page, mobile check

**Files:**
- Create: `frontend/src/components/BodyDiagram/BodyDiagram.jsx` (+ `.module.css`), `frontend/src/components/BodyDiagram/regions.js`, `frontend/src/components/BodyDiagram/BodyDiagram.test.jsx`
- Modify: `frontend/src/pages/HomePage.jsx`, `frontend/src/pages/ExercisesPage.jsx`

**Interfaces:**
- Produces: `REGIONS: Array<{ muscle, view: "front"|"back", d: string }>` — simple stylized SVG paths for a front and back figure. Every one of the 17 muscles appears at least once: front — neck, shoulders, chest, biceps, forearms, abdominals, abductors, adductors, quadriceps, calves; back — traps, shoulders, lats, middle back, lower back, triceps, forearms, glutes, hamstrings, calves.
- Produces: `<BodyDiagram selected={muscle|""} onSelect={(muscle) => void} />` — front and back figures side by side (stacked under 360 px if needed); each region is focusable (`role="button"`, `tabIndex=0`, `aria-label` = muscle name capitalized, Enter/Space selects, `aria-pressed` when selected); hover/selected highlight with `--accent`; a visible text list of the 17 muscles as buttons below the figure (keyboard/screen-reader friendly alternative).
- Home page: h1 "Find the right exercise for every muscle", short intro, the diagram; selecting a muscle navigates to `/exercises?muscle=<m>`; link "Browse all 897 exercises".
- Exercises page: diagram shown in a collapsible "Pick on body" section above the grid; selecting sets the muscle filter.

- [ ] **Step 1: Write failing tests**
  - `REGIONS` covers all 17 muscles from `filterFixtures.muscles`
  - clicking the "Biceps" region calls `onSelect("biceps")`; pressing Enter on a focused region does too
  - `selected="chest"` → Chest regions have `aria-pressed="true"`
  - Home: clicking "Hamstrings" navigates to `/exercises?muscle=hamstrings`
- [ ] **Step 2–4:** FAIL → implement → PASS; lint 0; `npm run build --prefix frontend` succeeds.
- [ ] **Step 5: Manual mobile check.** Run the API (local MongoDB + `npm run seed`) and `npm run dev --prefix frontend`; in the browser at 360×740 and 1280×800 visit `/`, `/exercises`, `/exercises?muscle=biceps`, one detail page, `/login`. Expected: no horizontal scroll (`document.documentElement.scrollWidth <= innerWidth`), no console errors, photos load, filter panel toggles on mobile. Save screenshots for the PR.
- [ ] **Step 6:** Commit; issue "Clickable body diagram and new home page"; PR with screenshots.

## Phase 2 done when

Seven PRs open, plus the daily video PR, with passing CI (`test` and `web` jobs), stacked in order, each closing its issue; at 360 px and desktop widths the home page, exercise browser, detail page and auth pages work against the real API with no console errors.
