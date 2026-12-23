# GetFit revamp — design

Date: 2026-12-22 · Owner: Freddy Rendon

## Intent

GetFit started as a 5-person App Academy bootcamp project (Aug–Oct 2022, repo `Aloysius172/GetFit`, Freddy's fork `freddyrendon/GetFit`). Freddy wants to make it **his own app, revamped heavily**, and is putting all his effort into it. It should be a workout planner people (Freddy first) actually use at the gym, and a strong portfolio piece that shows the full rebuild as issues and pull requests.

## Current state (what exists)

- MERN: Express 4 + Mongoose 6 + Passport-JWT backend (`app.js`, `routes/api/*`, `models/*`, `validations/*`); Create React App + Redux + React Router 5 frontend (`frontend/`).
- Features: sign up / log in; exercise index by muscle via a clickable body diagram image (`frontend/src/components/main/body_diagram.png`); exercise show page with YouTube embed; regimens CRUD (title, description, `exercise_ids`); likes; comments (named "tweets" in code); developers page.
- README promises a **calendar** and **daily logs**; neither was built (navbar calendar icon goes nowhere).
- Exercise data exists only in the team's MongoDB Atlas cluster; there is no seed file.
- **Secrets committed in history**: `credetials` file and `config/keys.js` contain a MongoDB Atlas connection string with password. Must not appear in the new public repo's history.
- Deployed originally on Heroku (`heroku-postbuild`), no longer live.

## Goals

1. **Browse** a real exercise library: the 897 exercises from `yuhonas/free-exercise-db` (Unlicense), with images and step-by-step instructions. Filter by muscle (17 groups), equipment, level, category; text search. Keep the body-diagram idea, redrawn as a clickable SVG (front/back) instead of a PNG.
2. **Build plans** (today's "regimens", renamed "plans" in the UI): ordered exercises, each with target sets, reps (or duration for timed/cardio), and weight. Create, edit, duplicate, delete.
3. **Schedule** plans on a calendar (month view + "this week" list). Add a plan to a date; move or remove it before the day.
4. **Log workouts**: start a scheduled (or any) plan, check off each set, record actual reps and weight, add a note, finish. History page lists past workouts; per-exercise progress chart (best weight / volume over time).
5. **Share**: plans can be public. Public plans have a feed; others can like, comment, and copy a plan to their own account/calendar.
6. **Mobile-first** UI that works one-handed at the gym; also good on desktop.
7. **Live on a real URL**, with CI and tests.

## Non-goals

- Native mobile apps, offline mode, push notifications.
- Social graph (following, DMs), nutrition tracking, wearables integration.
- Payments or premium tiers.
- Admin dashboard.

## Anti-goals (would make it a failure even if it works)

- Any secret (DB password, JWT secret) in the repo or its history.
- Erasing the original team's credit or history.
- A UI that's painful on a phone mid-workout (tiny tap targets, many taps to log a set).
- A big-bang rewrite that lands as one huge PR. The repo should show incremental, reviewable work.
- Anything merged without Freddy: **Claude opens issues and PRs; only Freddy merges.**

## Constraints

- Stack stays MongoDB / Express / React / Node (Freddy's experience; continuity with existing code).
- Free hosting tier.
- JavaScript (not TypeScript), matching Freddy's existing projects.
- Workflow: every change = GitHub issue + PR that closes it; CI must pass; Freddy reviews and merges. PRs may be stacked when a later one depends on an unmerged earlier one, and are opened in an order he can merge one by one.
- Commits authored with `98502642+freddyrendon@users.noreply.github.com`.

## Approaches considered

1. **Revamp in place in `freddyrendon/GetFit` (the fork).** Keeps the fork label ("forked from Aloysius172/GetFit"), history includes the leaked password, and as a fork it reads as the team's project. Rejected.
2. **New repo, fresh start, no history.** Cleanest, but loses the team's 200-commit history and credit, and the story of the rebuild. Rejected.
3. **New public repo `freddyrendon/getfit` carrying the original history with secrets scrubbed, then rebuild incrementally on top. (Chosen.)** Same pattern as `lanis-detailing`: history and team credit preserved, password removed, every revamp step visible as an issue/PR. README credits the original team.

Within approach 3, the frontend could be upgraded in place (CRA → Vite migration of existing components) or rebuilt. **Chosen: rebuild the frontend on Vite**, porting what's useful (body-diagram concept, page structure), because the UI, routing (v5 → v7), and state model all change. The backend is **refactored in place** (models and routes evolve) since its shape is close to what's needed.

## Design

### Repo & history
- **Freddy's decision:** rename the existing fork `freddyrendon/GetFit` to `freddyrendon/GetFit-bootcamp` (GitHub repo names are case-insensitive, so `getfit` can't be created while `GetFit` exists). The fork is identical to upstream (0 commits ahead/behind) and stays as-is.
- Create `freddyrendon/getfit` (public) from that history; rewrite history to remove `credetials`, `config/keys.js` secrets, and any other credential strings. Verify with a full-history grep before the first push. *(Claude's call)* Commit authors are left as they are, so teammates' commits stay linked to their GitHub accounts and keep their credit.
- First PR adds `.env.example`, reads all config from env, and adds the design doc and README credit section.

### Backend (Express 5, Mongoose 8, Node 22)
- Config via environment variables only: `MONGODB_URI`, `JWT_SECRET`, `PORT`, `CLIENT_ORIGIN`.
- Auth: bcrypt + JWT (simple `jsonwebtoken` middleware replacing Passport), rate-limited login/register, password rules. Token stored in an httpOnly cookie *(builder's call between cookie and Authorization header; cookie preferred)*.
- Validation with `zod` (replaces `validator` + hand-rolled validations).
- Models:
  - `User` { username (unique), email (unique), passwordHash, createdAt }
  - `Exercise` { slug (from dataset id), name, primaryMuscles[], secondaryMuscles[], equipment, level, category, force, mechanic, instructions[], images[] } — seeded from `free-exercise-db`; images served from the dataset's GitHub raw URLs.
  - **Weights are pounds (lb)** everywhere (Freddy's decision): stored as numbers in lb, +/- steps of 5 lb on the logging screen. No unit conversion.
  - `Plan` { owner, title, description, isPublic, items: [{ exercise, order, sets, reps | durationSec, weight, restSec, notes }], copiedFrom?, likeCount, timestamps }
  - `ScheduledWorkout` { user, plan, date (day), status: scheduled | done | skipped }
  - `WorkoutLog` { user, plan?, scheduledWorkout?, startedAt, finishedAt, note, entries: [{ exercise, sets: [{ reps, weight, durationSec, done }] }] }
  - `Like` { user, plan } (unique pair); `Comment` { user, plan, text, timestamps }
- REST API under `/api`: auth, exercises (list with filters + pagination, detail), plans (CRUD, public feed, copy), likes, comments, schedule (range query by month), logs (CRUD, history, per-exercise progress aggregate).
- Seed script: `npm run seed` loads exercises idempotently (upsert by slug).
- Tests: Vitest + Supertest + `mongodb-memory-server` for API routes.

### Frontend (Vite, React 18+, React Router 7, Redux Toolkit + RTK Query)
- Pages: Home/landing, Exercises (filters, search, body-diagram picker), Exercise detail, My Plans, Plan editor, Plan detail (public view with likes/comments/copy), Calendar, Today/Workout (active logging screen), History, Progress (per exercise chart), Explore (public plans feed), Profile/settings, Login/Signup.
- Workout logging screen: big tap targets, one tap to complete a set pre-filled with target reps/weight, quick +/- for weight and reps, rest timer.
- Charts: a small charting library (e.g. Recharts) for progress.
- Styling: CSS modules or plain CSS with design tokens *(builder's call)*; dark theme default, accessible contrast.
- Tests: Vitest + React Testing Library for key components (plan editor, logging screen).

### Deployment
- One Render web service: Express serves the API and the built frontend (`frontend/dist`). MongoDB Atlas free M0 cluster. Freddy creates the Render and Atlas accounts and enters secrets; Claude writes the config (`render.yaml`) and instructions.
- GitHub Actions CI: lint, test, build on every PR.
- *(Claude's call)* Branch protection on `main` requires CI to pass but **not** a review approval: PRs are opened from Freddy's account and GitHub doesn't let an author approve their own PR. "Only Freddy merges" is the working rule: Claude never merges.

### Delivery order (each is one or more issues/PRs)
1. Repo creation with scrubbed history; README credit; env-based config.
2. Backend modernization (deps, Express 5/Mongoose 8, zod, auth rewrite) + API tests + CI.
3. Exercise library: new model + seed from free-exercise-db + filtered API.
4. Frontend rebuild scaffold on Vite + router + RTK Query + auth pages + layout/nav.
5. Exercises UI (list, filters, search, detail, SVG body diagram).
6. Plans (model change + API + editor + list/detail).
7. Calendar scheduling.
8. Workout logging + history.
9. Progress charts.
10. Sharing: public plans feed, likes, comments, copy plan.
11. Mobile polish, accessibility pass, empty/loading/error states.
12. Deployment (Render + Atlas) and production README with screenshots.

## Left to the builder

- Exact component structure, styling approach, chart library, and API response shapes.
- Whether to migrate any old data (default: no; old DB is not accessible and had the leaked password).
- Body-diagram SVG source (draw a simple one or use a permissively licensed one).
