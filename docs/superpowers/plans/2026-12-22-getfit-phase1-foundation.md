# GetFit Phase 1: Foundation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A clean public repo `freddyrendon/getfit` whose backend is modernized (Express 5, Mongoose 8, env config, real auth, tests, CI) and serves an 897-exercise library with filters and search.

**Architecture:** Backend moves into `server/` with an app factory (`createApp`) separate from the process entry (`server/index.js`) so tests run the app against an in-memory MongoDB. Auth is bcrypt + JWT in an httpOnly cookie. The exercise library is vendored JSON from `yuhonas/free-exercise-db`, upserted by a seed script. The old CRA frontend (`frontend/`) is left untouched in this phase; Phase 2 replaces it.

**Tech Stack:** Node 22, Express 5, Mongoose 8, zod, bcryptjs, jsonwebtoken, cookie-parser, express-rate-limit, Vitest, Supertest, mongodb-memory-server, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-22-getfit-revamp-design.md`

**Later phases (separate plans):** 2 frontend rebuild + exercises UI · 3 plans · 4 calendar + logging + history · 5 progress charts + sharing · 6 polish + deploy.

## Global Constraints

- Every change is a GitHub issue + a PR that closes it, on `freddyrendon/getfit`. **Claude never merges; Freddy merges.** PRs may be stacked (base = previous branch); repo has "delete branch on merge" on so GitHub retargets stacked PRs to `main` after each merge.
- Commit author: `Freddy Rendon <98502642+freddyrendon@users.noreply.github.com>`. End commit messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; end PR bodies with the Claude Code line.
- No secret (DB URI with password, JWT secret) in any file or any commit. Config comes only from env vars: `MONGODB_URI`, `JWT_SECRET`, `PORT` (default 5000), `CLIENT_ORIGIN` (default `http://localhost:5173`), `NODE_ENV`.
- JavaScript (ES modules, `"type": "module"`), Node `>=22`.
- Weights are pounds (lb) — not used in this phase, but no model in this phase may add a unit field.
- Error response shapes: validation `400 { errors: { <field>: <message> } }`; auth `401 { error: <message> }`; conflict `409 { errors: { <field>: <message> } }`; not found `404 { error: "Not found" }`; rate limited `429 { error: "Too many attempts, try again later" }`; unexpected `500 { error: "Something went wrong" }` (no stack traces in responses).

## Review Focus

1. **Email case on register/login** — `Bob@Example.com` and `bob@example.com` are the same account: duplicate register → 409; login with either case works. (Task 3 tests.)
2. **Tampered, expired or garbage `token` cookie** — treated as logged out: `/api/auth/me` → 401, never 500. (Task 3 tests.)
3. **Search text with regex characters** (`(`, `.*`, `[`) — matched literally, no 500. (Task 4 tests.)
4. **Bad pagination params** (`page=0`, `page=abc`, `limit=1000`) → 400 with `errors.page` / `errors.limit`; `page` past the end → 200 with empty `items`. (Task 4 tests.)
5. **Seeding twice** — second run creates no duplicates; exercises with no images seed with `images: []`. (Task 4 tests.)

---

### Task 1: Clean public repo

Ops task; its check is the history grep, not a unit test.

**Files:**
- Delete: `credetials`, `config/keys.js`, `config/keys_prod.js`, `Procfile`
- Create: `.env.example`, `docs/superpowers/specs/2026-12-22-getfit-revamp-design.md` (the approved design), `docs/superpowers/plans/2026-12-22-getfit-phase1-foundation.md` (this plan)
- Modify: `README.MD` → rename to `README.md`; add a "Revamp in progress" note at top and a "Credits" section naming the original team (Aloysius172, Jacob / jrogergordon, Carlostache / stachecoding2, Freddy Rendon) and linking `https://github.com/Aloysius172/GetFit`
- Modify: `.gitignore` → add `.env`, `node_modules`, `dist`, `coverage`

- [ ] **Step 1:** Rename `freddyrendon/GetFit` → `freddyrendon/GetFit-bootcamp` (`gh repo rename -R freddyrendon/GetFit GetFit-bootcamp --yes`). Expected: `gh api repos/freddyrendon/GetFit-bootcamp --jq .name` → `GetFit-bootcamp`.
- [ ] **Step 2:** Clone a fresh mirror; rewrite all history removing paths `credetials`, `config/keys.js`, `config/keys_prod.js` and replacing any `mongodb+srv://…@` URI string with `REDACTED` (`git filter-branch` index/tree filter, as done for lanis-detailing). Authors unchanged.
- [ ] **Step 3: Verify the scrub.** Run: `git log --all -p | grep -cE 'mongodb\+srv://[^R]'` Expected: `0`. Run: `git log --all --format='%an' | sort -u` Expected: same author set as before the rewrite.
- [ ] **Step 4:** `gh repo create freddyrendon/getfit --public --description "Workout planner: build plans, schedule them, log every set. MERN." `; enable delete-branch-on-merge; push `main`.
- [ ] **Step 5:** Open issue "Remove leftover secrets config and document environment variables"; on branch `chore/env-config` make the file changes above. `.env.example`:
  ```
  MONGODB_URI=mongodb://127.0.0.1:27017/getfit
  JWT_SECRET=change-me-to-a-long-random-string
  PORT=5000
  CLIENT_ORIGIN=http://localhost:5173
  ```
- [ ] **Step 6:** Commit, push, open PR closing the issue.

### Task 2: Backend restructure, Express 5 / Mongoose 8, test harness, CI

**Files:**
- Move (git mv): `app.js` → `server/app.js`; `models/` → `server/models/`; `routes/api/` → `server/routes/`; `validations/` → `server/validations/`
- Create: `server/index.js`, `server/config/env.js`, `server/middleware/errors.js`, `server/tests/helpers/db.js`, `server/tests/health.test.js`, `server/tests/env.test.js`, `vitest.config.js`, `.github/workflows/ci.yml`
- Delete: `config/passport.js`
- Modify: `package.json` (root)

**Interfaces:**
- Produces: `loadEnv(env = process.env) -> { mongodbUri, jwtSecret, port, clientOrigin, nodeEnv }` — throws `Error("Missing required environment variable: MONGODB_URI")` (or `JWT_SECRET`) when absent; `port` is a number.
- Produces: `createApp({ jwtSecret, clientOrigin, authRateLimit = 10 }) -> express.Application` — JSON body parsing, cookie-parser, CORS with credentials for `clientOrigin`, `GET /api/health` → `200 { ok: true }`, mounts routers, then `notFound` and `errorHandler`.
- Produces: `notFound(req,res)` → 404 JSON for unmatched `/api/*`; `errorHandler(err,req,res,next)` → 500 shape from Global Constraints (logs the error server-side).
- Produces (tests): `startTestDb() -> Promise<void>`, `clearTestDb() -> Promise<void>`, `stopTestDb() -> Promise<void>` using `mongodb-memory-server` + `mongoose.connect`.
- `server/index.js`: `loadEnv()` → `mongoose.connect(mongodbUri)` → `createApp(...)`; in production also serves `frontend/dist` with SPA fallback; `listen(port)`.

- [ ] **Step 1: Write failing tests** `server/tests/env.test.js`:
  - `loadEnv({ JWT_SECRET: "x" })` throws `/MONGODB_URI/`
  - `loadEnv({ MONGODB_URI: "m" })` throws `/JWT_SECRET/`
  - `loadEnv({ MONGODB_URI: "m", JWT_SECRET: "s" })` → `{ port: 5000, clientOrigin: "http://localhost:5173" }` (toMatchObject)
  - `loadEnv({ ..., PORT: "8080" }).port === 8080`

  `server/tests/health.test.js`: `GET /api/health` → 200 `{ ok: true }`; `GET /api/nope` → 404 `{ error: "Not found" }`.
- [ ] **Step 2:** Run `npm test` → FAIL (modules missing).
- [ ] **Step 3:** Root `package.json`: `"type": "module"`, `"engines": { "node": ">=22" }`; scripts `dev` (`node --watch --env-file=.env server/index.js`), `start` (`node server/index.js`), `test` (`vitest run`), `lint` (eslint flat config for `server/`); deps `express@5 mongoose@8 zod bcryptjs jsonwebtoken cookie-parser cors express-rate-limit`; devDeps `vitest supertest mongodb-memory-server eslint @eslint/js globals`; remove `body-parser passport passport-jwt validator concurrently nodemon @react-icons/all-files`. Convert moved files to ESM imports. Old `regimens`, `likes`, `tweets` routes stay mounted (drop their unused `passport` import); they're replaced in Phases 3 and 5.
- [ ] **Step 4:** Implement `loadEnv`, `createApp`, `notFound`, `errorHandler`, `server/index.js`, test DB helpers.
- [ ] **Step 5:** Run `npm test` → PASS; `npm run lint` → 0 problems.
- [ ] **Step 6:** `.github/workflows/ci.yml`: one job with id `test`, on push/PR to `main`, Node 22, `npm ci`, `npm run lint`, `npm test`. (Frontend build step is added in Phase 2.)
- [ ] **Step 7:** Commit; open issue "Modernize the backend: Express 5, Mongoose 8, env config, tests and CI" and PR (base `main`, or `chore/env-config` if Task 1 PR is unmerged).
- [ ] **Step 8 (after Freddy merges):** Branch protection on `main`: required status check `test` (the CI job name), no required approvals, `strict: false`.

### Task 3: Real authentication

Replaces `server/routes/users.js` (which returned every user including password hashes and checked nothing) and the old register/login validations.

**Files:**
- Create: `server/routes/auth.js`, `server/middleware/auth.js`, `server/validation/auth.js`, `server/tests/auth.test.js`
- Modify: `server/models/User.js`, `server/app.js`
- Delete: `server/routes/users.js`, `server/validations/register.js`, `server/validations/login.js`

**Interfaces:**
- Consumes: `createApp`, test DB helpers (Task 2).
- Produces: `User` model `{ username: String unique (case-insensitive via lowercase `usernameLower` unique index), email: String unique lowercase trimmed, passwordHash: String, createdAt }`; `toJSON` never includes `passwordHash`.
- Produces: `requireAuth(jwtSecret)` → sets `req.user = { id, username }` or responds 401 `{ error: "Not logged in" }`; `optionalAuth(jwtSecret)` → sets `req.user` or `null`, never errors.
- Produces API (cookie name `token`, httpOnly, `sameSite: "lax"`, `secure` when `NODE_ENV=production`, 7-day JWT and maxAge):
  - `POST /api/auth/register` `{ username, email, password }` → 201 `{ user: { id, username, email } }` + cookie
  - `POST /api/auth/login` `{ email, password }` → 200 `{ user }` + cookie; wrong email or password → 401 `{ error: "Invalid email or password" }` (same message for both)
  - `POST /api/auth/logout` → 204, clears cookie
  - `GET /api/auth/me` → 200 `{ user }` or 401
- Rules (zod): username 3–20 chars `^[A-Za-z0-9_]+$`; email valid; password 8–72 chars. Duplicate email → 409 `{ errors: { email: "Email is already registered" } }`; duplicate username → 409 `{ errors: { username: "Username is taken" } }`.
- Rate limit: register + login share a limiter of `authRateLimit` requests per 15 minutes per IP.

- [ ] **Step 1: Write failing tests** `server/tests/auth.test.js`:
  - register valid → 201, body has `user.username`, no `passwordHash`/`password` anywhere in body, `set-cookie` contains `token=` and `HttpOnly`
  - register `password: "short"` → 400 `errors.password`
  - register `username: "a b"` → 400 `errors.username`
  - register twice with `Bob@Example.com` then `bob@example.com` → second 409 `errors.email` *(Review Focus 1)*
  - register same username different case (`Freddy` / `freddy`) → 409 `errors.username`
  - login with uppercase email of registered user → 200 *(Review Focus 1)*
  - login wrong password → 401 `"Invalid email or password"`; unknown email → same 401 body
  - `/me` with cookie from register → 200 same user; without cookie → 401
  - `/me` with `token=garbage`, with a token signed by another secret, and with an expired token (`expiresIn: -1`) → 401 each *(Review Focus 2)*
  - logout → 204 and `set-cookie` expires `token`; then `/me` with that cleared cookie → 401
  - app created with `authRateLimit: 3`: 4th login attempt → 429 `"Too many attempts, try again later"`
  - stored user in DB has `passwordHash` starting `$2` and not equal to the password
- [ ] **Step 2:** `npm test -- auth` → FAIL.
- [ ] **Step 3:** Implement model, validation schemas, middleware, routes; mount at `/api/auth`; remove `/api/users`.
- [ ] **Step 4:** `npm test` → PASS; `npm run lint` → 0.
- [ ] **Step 5:** Commit; issue "Replace broken login with secure cookie-based authentication" (note in body: old JWT strategy never authenticated anyone and `GET /api/users` exposed password hashes); PR.

### Task 4: Exercise library

**Files:**
- Create: `server/data/exercises.json` (vendored from `https://github.com/yuhonas/free-exercise-db/blob/main/dist/exercises.json`), `server/data/README.md` (source, Unlicense, refresh command), `server/models/Exercise.js` (replaces old), `server/scripts/seed-exercises.js`, `server/routes/exercises.js` (replaces old), `server/validation/exercises.js`, `server/tests/exercises.test.js`, `server/tests/seed.test.js`
- Delete: `server/validations/exercise.js`
- Modify: `package.json` (script `seed`: `node --env-file=.env server/scripts/seed-exercises.js`)

**Interfaces:**
- Produces: `Exercise` model `{ slug: String unique, name, primaryMuscles: [String], secondaryMuscles: [String], equipment: String|null, level, category, force: String|null, mechanic: String|null, instructions: [String], images: [String] }`, text index on `name`.
- Produces: `toExerciseDoc(raw) -> object` mapping a dataset record: `slug = raw.id`; `images = raw.images.map(p => IMAGE_BASE + p)` where `IMAGE_BASE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/"`; missing/empty images → `[]`.
- Produces: `seedExercises(rawList) -> Promise<{ inserted: number, updated: number }>` using `bulkWrite` upserts keyed on `slug`. Script entry connects with `loadEnv().mongodbUri`, seeds `server/data/exercises.json`, logs counts, disconnects.
- Produces API:
  - `GET /api/exercises?muscle=&equipment=&level=&category=&q=&page=1&limit=24` → 200 `{ items, page, limit, total, totalPages }`, sorted by `name`. `muscle` matches `primaryMuscles`. Filter values must be in the dataset's allowed sets (validation lists derived from the data: 17 muscles, 12 equipment, 3 levels, 7 categories) else 400 on that field. `q` is case-insensitive substring match on `name`, regex-escaped. `page` integer ≥1; `limit` integer 1–100.
  - `GET /api/exercises/filters` → `{ muscles, equipment, levels, categories }`, each sorted.
  - `GET /api/exercises/:slug` → exercise or 404.
  - Items include `slug, name, primaryMuscles, equipment, level, category, images` (list); detail returns all fields.

- [ ] **Step 1: Write failing tests** `server/tests/seed.test.js`:
  - `toExerciseDoc` of a record with `images: ["3_4_Sit-Up/0.jpg"]` → `images[0] === IMAGE_BASE + "3_4_Sit-Up/0.jpg"`, `slug === raw.id`
  - record with `images: []` → `images: []` *(Review Focus 5)*
  - `seedExercises` on the full vendored file → `inserted === 897`; `Exercise.countDocuments() === 897`
  - running `seedExercises` again → `inserted === 0`, count still 897 *(Review Focus 5)*

  `server/tests/exercises.test.js` (seed the full file in `beforeAll`):
  - no params → 200, `limit 24`, `items.length 24`, `total 897`, `totalPages 38`, items sorted by name
  - `muscle=biceps` → every item's `primaryMuscles` includes `"biceps"`; `total` equals count of dataset records with biceps primary
  - `muscle=biceps&equipment=dumbbell&level=beginner` → every item matches all three
  - `muscle=wings` → 400 `errors.muscle`
  - `q=curl` → every item name matches `/curl/i`, total > 0
  - `q=(`, `q=.*`, `q=[` → 200 each, `q=.*` total 0 *(Review Focus 3)*
  - `page=0`, `page=abc`, `limit=0`, `limit=1000` → 400 with the matching field *(Review Focus 4)*
  - `page=999` → 200, `items: []`, `total 897` *(Review Focus 4)*
  - `/filters` → `muscles.length 17`, `levels` equals `["beginner","expert","intermediate"]`
  - `/:slug` for the first dataset id → 200 with `instructions` array; `/does-not-exist` → 404
- [ ] **Step 2:** `npm test -- exercises seed` → FAIL.
- [ ] **Step 3:** Vendor data file + README, implement model, mapper, seeder, validation, routes; mount at `/api/exercises`.
- [ ] **Step 4:** `npm test` → PASS (all suites); `npm run lint` → 0.
- [ ] **Step 5:** Commit; issue "Add an 897-exercise library with filters and search (free-exercise-db)"; PR.

## Phase 1 done when

All four PRs are open with passing CI, stacked in order, each closing its issue; Freddy has merged them; `main` has branch protection requiring `test`; `npm run seed` against a local MongoDB loads 897 exercises and `GET /api/exercises?muscle=chest` returns them.
