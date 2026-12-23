# GetFit Phase 3: Workout Plans — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a logged-in user build workout plans (ordered exercises with target sets, reps or time, weight in lb, rest), and list, view, edit, duplicate and delete them, from a phone.

**Architecture:** New `Plan` model and `/api/plans` routes replace the 2022 regimens code. Plan items reference exercises by **slug** (stable across re-seeds) and the API joins exercise summaries in. Frontend adds a login guard, a 401-aware base query, My Plans, plan detail, a plan editor with an exercise picker, and "Add to plan" on exercise pages.

**Tech Stack:** as Phase 2 (Express 5, Mongoose 8, zod 4; React 19, React Router 8, RTK Query; Vitest, Supertest, MSW).

**Spec:** `docs/superpowers/specs/2026-12-22-getfit-revamp-design.md` (Goals 2 and 6; Plan model; delivery step 6).

## Global Constraints

- Every change = issue + PR closing it; CI (`test`, `web`) must pass. Freddy has authorized Claude to merge after CI (2026-12-22).
- Weights are **pounds**, stored as numbers; editor steps are **5 lb**.
- Mobile-first: 360 px wide, no horizontal scroll, tap targets ≥ 44 px, no drag-only interactions.
- A plan is visible only to its owner unless `isPublic` (Phase 5 adds the UI for public plans). Someone else's private plan is a **404**, never a 403 (don't reveal it exists).
- User-facing copy calls them "plans" (never "regimens").

## Review Focus

1. **Another user's plan** (read, edit, delete, duplicate a private plan by id) → 404, and nothing changes. (Task 2 tests.)
2. **Exercise removed from the library or a bad slug in a plan** → saving with an unknown slug is a 400 naming the item; a stored plan whose exercise no longer exists still loads, showing "Exercise no longer available". (Tasks 2, 4 tests.)
3. **Session expires while using the app** → the next API 401 flips the header to logged-out and protected pages send the user to log in, coming back afterwards. (Task 1 tests.)
4. **Odd numbers** (sets 0, reps 1000, negative or text weight, both reps and duration, neither) → 400 with the item and field named; the editor's steppers can't produce them. (Tasks 2, 4 tests.)
5. **Losing work in the editor** → leaving with unsaved changes asks first (browser `beforeunload`), and a failed save keeps everything typed and shows an error. (Task 4 tests.)

---

### Task 1: Session-aware API and login guard

**Files:** Modify `frontend/src/api/api.js`, `frontend/src/App.jsx`, `frontend/src/components/AuthNav/AuthNav.jsx`, `frontend/src/features/auth/AuthPage.jsx`; Create `frontend/src/components/RequireAuth/RequireAuth.jsx`, `frontend/src/components/RequireAuth/RequireAuth.test.jsx`.

**Interfaces:**
- Produces: `baseQuery` wrapper — any 401 from a request other than `/auth/login` sets the `getMe` cache to `null` (`api.util.upsertQueryData("getMe", undefined, null)`).
- Produces: `<RequireAuth>{children}</RequireAuth>` — while `/auth/session` loads: loading status; logged out: `<Navigate to="/login?next=<path+search>" replace />`; logged in: children.
- Deferred from Phase 2: "Sign up" link carries `next`; a logged-in user visiting `/login` or `/signup` is redirected to `next` (or `/`).

- [ ] Tests (RED first): protected route logged out → ends at `/login?next=%2Fplans`; logged in → renders child; an API 401 from any endpoint flips the header to "Log in"; Sign up link carries `next`; logged-in user at `/login?next=/plans` ends at `/plans`.
- [ ] Implement; frontend tests + lint pass. Commit; issue "Notice expired sessions and protect logged-in pages"; PR; merge after CI.

### Task 2: Plans API

**Files:** Create `server/models/Plan.js`, `server/validation/plans.js`, `server/routes/plans.js`, `server/tests/plans.test.js`; Modify `server/app.js`; Delete `server/routes/regimens.js`, `server/models/Regimen.js`, `server/validations/regimen.js`, `server/validations/like.js` (unused).

**Interfaces:**
- `Plan` { owner: ObjectId(User), title (1-80, trimmed), description (0-500), isPublic (default false), items: [{ exercise: slug, sets (1-20 int), reps (1-100 int) | durationSec (5-3600 int) — exactly one, weight (0-2000 lb, multiples of 0.5, default 0), restSec (0-600 int, default 90), notes (0-200) }] (0-40 items, order = array order), copiedFrom: ObjectId|null, timestamps }.
- All routes `requireAuth` except reading a public plan.
- `GET /api/plans` → `{ plans: [{ id, title, description, isPublic, itemCount, images: [first images of up to 3 exercises], updatedAt }] }` newest-updated first.
- `POST /api/plans` → 201 full plan.
- `GET /api/plans/:id` → full plan: `{ id, title, description, isPublic, owner: { id, username }, isOwner, items: [{ ...item, exercise: { slug, name, image, primaryMuscles, category } | null }], copiedFrom, createdAt, updatedAt }`. Non-owner + private, malformed id, missing → 404 `{ error: "Not found" }`.
- `PUT /api/plans/:id` (owner) replaces title, description, items → 200 full plan.
- `DELETE /api/plans/:id` (owner) → 204.
- `POST /api/plans/:id/duplicate` (owner, or anyone for public) → 201 full plan titled `Copy of <title>` (cut to 80), `copiedFrom` set, private.
- Validation errors → 400 `{ errors: { "items.2.reps": "..." , title: "..." } }`; unknown slugs → `"items.N.exercise": "Unknown exercise"`. Messages: "Give the plan a name", "Sets must be 1-20", "Reps must be 1-100", "Time must be 5-3600 seconds", "Choose reps or time, not both", "Set reps or time", "Weight must be 0-2000 lb", "Rest must be 0-600 seconds", "A plan can have up to 40 exercises".

- [ ] Tests (RED first): create/read/list/update/delete happy paths; exercise summaries joined; another user's private plan → 404 for GET/PUT/DELETE/duplicate and unchanged; public plan readable/duplicable by others but not editable; malformed id → 404; every validation message above; unknown slug → 400; stored plan with a slug no longer in the library loads with `exercise: null`; logged out → 401.
- [ ] Implement; backend tests + lint pass. Commit; issue "Plans API: create, edit, duplicate and delete workout plans"; PR; merge.

### Task 3: My Plans and plan page

**Files:** Create `frontend/src/api/plansApi.js`, `frontend/src/pages/PlansPage.jsx` (+css), `frontend/src/pages/PlanDetailPage.jsx` (+css), `frontend/src/components/ConfirmButton/ConfirmButton.jsx`, tests `PlansPage.test.jsx`, `PlanDetailPage.test.jsx`; Modify `App.jsx`, `Layout.jsx` (nav "My plans" when logged in), `test/fixtures.js`, `test/server.js`.

**Interfaces:**
- `plansApi`: `useGetPlansQuery`, `useGetPlanQuery(id)`, `useCreatePlanMutation`, `useUpdatePlanMutation({ id, ...body })`, `useDeletePlanMutation(id)`, `useDuplicatePlanMutation(id)`; tags `Plan` (list `LIST` + per id).
- `formatTarget(item) -> string`: `"3 × 10 · 135 lb · rest 90s"`; time items `"3 × 45s"`; weight 0 → no weight part; rest 0 → no rest part.
- `/plans` (RequireAuth): h1 "My plans", "New plan" button → `/plans/new`, cards (title, "N exercises", description excerpt, up to 3 thumbnails) → `/plans/:id`; empty state "No plans yet" with "Create your first plan".
- `/plans/:id` (RequireAuth): title, description, numbered exercise list (thumb, name linking to exercise page, `formatTarget`, notes); missing exercise → "Exercise no longer available"; owner actions: Edit, Duplicate (→ new plan's page), Delete via `ConfirmButton` (first tap "Delete", second tap "Tap again to delete" within 4 s; no browser dialogs) → `/plans`. 404 → "We couldn't find that plan."; errors → Try again.

- [ ] Tests (RED first): list renders cards and counts; empty state; detail shows targets text exactly; missing exercise text; delete needs two taps then lands on /plans and the DELETE was sent; duplicate navigates to the copy; 404 and 500 states; logged out → login redirect.
- [ ] Implement; tests + lint + build. Commit; issue "My plans list and plan page"; PR; merge.

### Task 4: Plan editor

**Files:** Create `frontend/src/pages/PlanEditorPage.jsx` (+css), `frontend/src/components/Stepper/Stepper.jsx` (+css), `frontend/src/components/ExercisePicker/ExercisePicker.jsx` (+css), `frontend/src/features/plans/planDraft.js` (+ test), `frontend/src/pages/PlanEditorPage.test.jsx`; Modify `App.jsx`.

**Interfaces:**
- `planDraft.js`: `newItem(exercise) -> item` (cardio/stretching → `durationSec: 60`, else `reps: 10`; `sets: 3`, `weight: 0`, `restSec: 90`, `notes: ""`); `toPayload(draft)`; `moveItem(items, from, to)`; `validateDraft(draft) -> errors` (title required, 1-40 items is NOT required: empty plan allowed).
- `<Stepper label value min max step onChange format? />` — `−` / `+` buttons (44 px, `aria-label="Decrease <label>"/"Increase <label>"`) around an editable number input; clamps to min/max; disabled at limits.
- `<ExercisePicker onPick onClose />` — dialog (`role="dialog"`, `aria-modal`, Escape closes, focus moves into it) with search box + muscle select using `useGetExercisesQuery` (limit 20), results as buttons "Add <name>".
- `/plans/new` and `/plans/:id/edit` (RequireAuth): fields Name, Description; item rows: thumb + name, Sets stepper (1-20), Reps/Time toggle (`aria-pressed`) with stepper (reps 1-100 step 1; time 5-3600 step 5 shown as `1:30`), Weight stepper (0-2000 step 5, "lb"), Rest select (0, 30, 45, 60, 90, 120, 180, 240 s), Notes; Move up / Move down / Remove buttons; "Add exercise" opens picker; Save (create → POST, edit → PUT) → plan page; Cancel → back. Server `errors` keys map to the row/field. `beforeunload` guard while dirty. Accepts `location.state.addExercise` (an exercise summary) to start a new plan with it.

- [ ] Tests (RED first): `planDraft` unit tests (defaults per category, move, payload); stepper clamps and disables at limits; create flow: name → add 2 exercises via picker → change sets/weight → move second up → save sends exact payload and lands on the plan page; edit flow loads existing items and PUTs; empty name blocks save with "Give the plan a name"; server 400 `items.0.reps` shown on that row; failed save keeps inputs and shows an alert; reps↔time toggle; picker closes on Escape.
- [ ] Implement; tests + lint + build. Commit; issue "Plan editor with exercise picker"; PR; merge.

### Task 5: Add to plan from an exercise page, mobile check

**Files:** Create `frontend/src/components/AddToPlan/AddToPlan.jsx` (+css, test); Modify `ExerciseDetailPage.jsx`; README screenshots.

**Interfaces:**
- `<AddToPlan exercise />` on the exercise page: logged out → link "Log in to add to a plan" (with `next`); logged in → button "Add to plan" toggling a list of the user's plans (buttons) plus "New plan with this exercise" (→ `/plans/new` with `state.addExercise`). Choosing a plan PUTs the plan with `newItem(exercise)` appended and shows "Added to <title>" with a link to the plan; a plan already at 40 exercises is disabled with "(full)".
- [ ] Tests (RED first): logged out link; adds to a chosen plan with exact PUT payload and confirmation; new-plan path lands in the editor with the exercise; full plan disabled.
- [ ] Browser check (Playwright, real API + DB, 360 px and 1280 px): sign up → create plan with 3 exercises via picker → edit → duplicate → delete copy → add to plan from an exercise page; no horizontal scroll, tap targets ≥ 44 px, no console errors. Screenshots into `docs/screenshots/` and README.
- [ ] Commit; issue "Add exercises to a plan from the exercise page"; PR; merge.

## Phase 3 done when

Five PRs merged with passing CI; the browser check passes at both widths; the final whole-branch review's Critical/Important findings are fixed.
