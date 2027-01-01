# College x86-64 assembly — integration contract

Status: **Phase 0 contract**. Wave 1 must follow this contract to add the college course without breaking the existing courses, intro `register-run` progress, Programs-tab work, or legacy simulator.

## 1. Baseline and shared-file ownership

The uncommitted working tree at Phase 0 start is captured in `docs/college-x86/baseline/`. It includes user-authored Programs-tab work in `src/app.js`, `src/ui/course-home.js`, and untracked `src/data/programs.js`, plus the intro rename and fixes. Do not reset, stash, commit, or overwrite those changes.

**Orchestrator-owned shared files** (only the orchestrator/integrator edits, or delegates under explicit file ownership):

- `src/app.js`
- `src/data/course-catalog.js`
- `src/data/goals.js`
- `src/data/course-projects.js`
- `src/data/review-questions.js`
- `src/data/programs.js` (user work; edit only with explicit approval)
- `src/ui/course-home.js`
- `src/ui/review.js`
- `src/ui/goal-project.js`, `src/ui/lesson-flow.js` (only if required for a contract fix; avoid touching intro behavior)
- `src/core/progress.js`
- `src/core/x86-simulator.js` (must remain byte-identical to baseline)
- `src/styles.css`
- `index.html`

**New college-owned files** (safe for parallel authors once skeleton exists):

- `src/data/courses/x86-college/**`
- `src/core/college-simulator.js`
- `src/core/college-progress.js`
- `src/core/review-pool.js` (shared helper extracted for both legacy and college pools)
- `src/ui/college-course.js`, `src/ui/college-lesson.js`, `src/ui/college-lab.js`
- `scripts/verify-college.mjs` and differential test fixtures/scripts
- `docs/college-x86/**`

## 2. Course catalog (`src/data/course-catalog.js`)

Insert the college course at **`COURSES[5]`**, immediately before the `New course` placeholder. `COURSES[0..4]` keep exact names/keys/lessons; `New course` moves from index 5 to 6.

Each course entry gains a single `theme` field so themes have one metadata source:

| Index | Name (must remain) | Key | Theme |
| --- | --- | --- | --- |
| 0 | Intro to x86-64 assembly | `register-run` | `x86` |
| 1 | Calculus 1 | `register-run-calc` | `calc` |
| 2 | Intro to electrical engineering | `register-run-ee` | `ee` |
| 3 | Binary basics | `learning-zone-bin` | `bin` |
| 4 | Geometry | `learning-zone-geo` | `geo` |
| 5 | College x86-64 assembly | `x86-college` | `college` |
| 6 | New course | `learning-zone-new-course` | `hub` |

College entry shape:

```js
{
  name: "College x86-64 assembly",
  blurb: "A one-semester, toolchain-backed x86-64 systems course",
  key: "x86-college",
  theme: "college",
  kind: "college",
  lessons: X86_COLLEGE_LESSONS,       // 28 concept lessons, each with id/t/title/q/quiz/tasks
  units: X86_COLLEGE_UNITS,           // 14 units with lessonIds/labIds
  labs: X86_COLLEGE_LABS,             // core, mini, deep-dive lab definitions
  assessments: X86_COLLEGE_ASSESSMENTS
}
```

The legacy code currently duplicates theme lists (`app.js` hardcoded array and `course-home.js` `THEMES`). Remove both duplicates:

- `app.js` `theme(i)` reads `COURSES[i]?.theme || "hub"`.
- `course-home.js` no longer keeps `THEMES`; course cards use `course.theme`, and Programs cards preserve their existing per-index appearance: `program.theme || ["x86", "calc"][programIndex] || "hub"` (today the two Programs cards get `x86` then `calc` from list order; a blanket `"hub"` fallback would change them and is not allowed). Existing visual themes for course indices 0–4 and Programs cards 0–1 must not change.
- Add a distinct `[data-c="college"]` theme block in `styles.css` (new palette variables) without altering `[data-c="x86"]` or other existing themes.

## 3. Goals, projects, review banks, and Programs

### 3.1 `GOALS` (`src/data/goals.js`)

Insert `GOALS[5]` (do not shift `GOALS[0..4]`). Name/blurb/skills are authored in Wave 1; `GOALS[5].skills` has one string per concept lesson (28) so alignment checks hold. Because the college shell uses unit-grouped navigation and soft-gated labs, `course-home.js` must special-case `course.kind === "college"` in the Goals tab instead of rendering 28 linear locked buttons from `s.done[k]`. It should show unit/capstone summary and a link into the college shell.

### 3.2 `COURSE_PROJECTS` offset (critical)

`course-home.js` and `course-projects.js` resolve projects by `projects[courseIndex - 1]`. Existing projects occupy indices 0–3 for courses 1–4. Therefore the college's capstone/goal-project entry belongs at **`COURSE_PROJECTS[4]`** for course index 5 — **not `COURSE_PROJECTS[5]`**.

`COURSE_PROJECTS[4]` defines the bounded capstone milestones in existing part shape (`{ t, task, qs }`) so shared summaries/validators can inspect it, but the college capstone experience is rendered by the college shell/capstone panel, not the linear quiz-only `course-projects.js` UI. In `app.js`, route `openGoalProject(5, partIndex)` to the college capstone opener.

### 3.3 Review banks and `TOPIC` encoding

- Keep `MQ[0..4]`, `TOPIC[0..4]`, `EXTRA[0..4]` unchanged to preserve legacy practice/mastery IDs.
- Add `MQ[5]` (at least 28 mastery questions, 1+ per concept lesson; 3+ options each), `TOPIC[5]`, `EXTRA[5]`.
- **Do not encode `TOPIC[5]` as a single-character string.** The legacy `+TOPIC[i][k]` reads one character, so lesson index `10` would be read as `1` and corrupt mapping. `TOPIC[5]` must be a numeric array (`number[]`) of the same length as `MQ[5]`, each value `0..27`. Legacy entries stay strings.
- Both `src/ui/course-home.js` (`practicePool`) and `src/ui/review.js` (`pool`) currently duplicate question-pool logic. Extract a shared helper in `src/core/review-pool.js` (or update both in lockstep) that:
  - parses legacy string `TOPIC` entries and numeric-array entries;
  - skips any lesson/entry where `!Array.isArray(lesson.q)` (labs/assessments have no quiz array and must not crash pooling);
  - uses legacy IDs `l<index>-<j>`, `m<k>`, `e<k>` for courses 0–4 so existing `miss`/progress IDs remain valid;
  - uses stable college IDs `<lesson.id>-q<j>`, `u<N>-mq<k>` for course 5;
  - resolves completion via a course-aware callback/view model rather than positional `s.done[index]` for college.

### 3.4 Programs tab (`src/data/programs.js`)

Preserve the user's existing `Low-level computing` and `Mathematics expert` entries and the Programs tab UI. Adding the college course to `Low-level computing` is optional and requires explicit approval because `programs.js` contains uncommitted user work. If approved, append `"College x86-64 assembly"` without removing or reordering existing entries. All program course references must resolve in `COURSES`.

## 4. Separate college progress schema (`src/core/college-progress.js`)

Never reuse the legacy `{done: [], code: [], xp: 0}` array schema for `x86-college`, and never write college records to `register-run`. Legacy `src/core/progress.js` (`loadProgress`/`saveProgress`) stays unchanged for existing keys.

LocalStorage key: `x86-college`.

```js
{
  schema: "x86-college/v1",
  xp: 0,
  lessons: {
    "u1-l1": {
      completed: true,
      quiz: { "u1-l1-q0": { correct: true, attempts: 1 } },
      tasks: { "u1-l1-t1": { passed: true, attempts: 2 } },
      code: { "u1-l1-t1": "..." } // optional saved draft
    }
  },
  labs: {
    "u1-lab": { status: "self-reported" }
  },
  practice: {
    seen: 0,
    correct: 0,
    miss: { "u1-l1-q0": 2 }
  },
  mastery: {
    answered: ["u1-l1-q0"],   // stable question IDs
    gold: false
  },
  assessments: {
    midterm: { status: "not-started" },
    final: { status: "not-started" },
    capstone: { option: null, milestones: {}, status: "not-started" }
  },
  updatedAt: "ISO-8601 string"
}
```

Rules:

- Every key inside `lessons`, `labs`, `practice.miss`, `mastery.answered`, and milestone objects is a stable string ID.
- Loader validates `schema`, tolerates missing fields by filling defaults, and treats malformed JSON as a fresh record (never throws into UI); saver version-checks.
- A new course starts fresh; no migration from legacy is needed. If an unknown legacy-shaped value is found under `x86-college`, ignore it and initialize v1.
- Provide `loadCollegeProgress()`, `saveCollegeProgress(state)`, `summarizeCollegeProgress(state)` (read-only counts/xp/next recommendation), `resetCollegeProgress()` (writes/returns a fresh `schema: "x86-college/v1"` record with no legacy `done`/`code` fields; never touches `register-run`), and `recordCollegeAnswer`/`recordCollegeTask`/`recordCollegeLab` helpers. UI never mutates nested progress directly except through these helpers or a single save path.
- A browser action may record only `status: "self-reported"`; it must not create synthetic passing check data or claim container verification. Reserve `status: "complete"` for recorded check results. Browser-only self-reports do not count as verified labs or earn lab XP. Old `{status: "complete", checks: {lab: true}}` records from the self-report control normalize to `self-reported`.
- **College reset path:** the legacy shared Reset handler (`src/app.js:205-218`) resets `{done: [], code: [], xp: 0}` and calls the legacy `save()`. It must never be used while a college course is active. Define:
  - `resetCollegeProgress()` in `college-progress.js` — replaces `x86-college` with a fresh valid v1 record (or removes then writes defaults) and reads/writes only `x86-college`.
  - In the college shell, use a college-owned reset control (same two-tap confirmation pattern, label "Reset college progress") whose handler calls `resetCollegeProgress()` and re-renders the college shell; keep the shared `#reset` hidden (`$("reset").hidden = true`) in college views.
  - In `src/app.js`, track the active course; the shared `#reset` handler dispatches on active course kind: if `activeCourse?.kind === "college"`, call the college reset callback instead of constructing legacy state or calling legacy `save()`; otherwise keep the exact current legacy behavior for courses 0–4.
  - Tests must verify: resetting college progress leaves `register-run` byte-for-byte unchanged, leaves `x86-college` as a valid v1 record with no legacy `done` array, and the shared reset handler cannot write legacy-shaped state to `x86-college`.
- Shared `course-home.js` may receive a **read-only summary view model** (e.g., `{xp, lessonsDone, lessonsTotal, labsDone, labsTotal, capstoneDone, capstoneTotal, doneIds}`) for college cards. It must not hand the raw college record to legacy code expecting `s.done[]`.

## 5. App routing and college UI

- `src/app.js` `start(course)`: for `course.kind === "college"`, launch the college shell (`createCollegeCourseUI`/equivalent) with its own `loadCollegeProgress`/`saveCollegeProgress`/`resetCollegeProgress`; do not call legacy `open(Math.min(S.done...))` logic, which assumes positional progress. Track the active course so the shared Reset control routes to the college reset path (above) and never writes legacy state to `x86-college`.
- Keep existing `start()`/`open()`/`lessonFlow` path for courses 0–4 unchanged. Intro `lesson-flow.js` stays frozen.
- `app.js` `activateCourse` for review/practice/mastery must route college (index 5) to college-aware flows; legacy `review.js` `save`/`record` must never be invoked with the college schema unless a compatibility adapter is supplied. The clean contract is: college practice/mastery runs through the college module and updates `college-progress` stable IDs; shared summary cards use the read-only view model.
- `openGoalProject`: index 0 → existing calculator; 1–4 → existing `courseProjects`; 5 → college capstone panel.

College shell/nav requirements:

- **Unit-grouped navigation:** 14 units; each unit shows its 2 concept lessons, its lab(s), and assessment links. Do not render a flat 45-button lesson list. Provide a compact unit overview and next-recommended action.
- **Concept lesson flow:** reading sections, Compiler corner, pitfalls, quiz with explanation, multi-task bench (multiple initial states), task checks on registers/flags/memory/stack/clobbers, hidden solution reveal, lab tie-in, Going deeper.
- **Labs are parallel/soft-gated:** labs are always reachable from their unit; show a non-blocking warning if recommended lessons are incomplete. No lab completion blocks a concept lesson. Midterm/final/capstone show readiness checklists; self-study navigation must not dead-end.
- **Output safety:** all simulator register/memory/stack/flags/console/error and learner-code outputs use `textContent`/DOM nodes, never `innerHTML`.
- **Theme:** `document.body.dataset.c` uses course theme metadata (`college`); home cards use `course.theme`.
- **No code loading via network:** static modules, no build step, no packages.

## 6. Simulator integration

- Add `src/core/college-simulator.js` per `simulator-spec.md`; never fork or modify `src/core/x86-simulator.js` for college behavior.
- `app.js` selects the college simulator only inside the college lesson player. Legacy intro lessons continue importing `x86-simulator.js` and passing the same functions to `createLessonFlow`.
- `scripts/verify-baseline.mjs` must continue to pass unchanged; `scripts/verify-college.mjs` validates college data/solutions/tasks and simulator unit tests; container differential script validates simulator against real `as`/`gcc`.
- If Tier 2 scalar SSE2 is not implemented in Wave 1, Unit 11.1 must display the local-lab-only notice rather than mock FP results.

## 7. Backward-compatibility invariants (must pass at every integration step)

1. `COURSES[0..4]` names, keys, lesson order, 10 lessons each, and themes unchanged.
2. `register-run` intro progress shape and legacy keys unchanged; `node scripts/verify-baseline.mjs` passes.
3. `COURSE_PROJECTS[0..3]` unchanged; college at `COURSE_PROJECTS[4]`.
4. `GOALS[0..4]`, `MQ/TOPIC/EXTRA[0..4]` unchanged.
5. `src/core/x86-simulator.js` hash matches baseline manifest.
6. Programs tab entries and uncommitted Programs UI remain intact.
7. `index.html` agent signatures and intro title/meta remain intact.
8. No `innerHTML` interpolation of college dynamic output.
9. No lab hard-lock in college navigation; unit-grouped nav exists.
10. `x86-college` progress round-trips through schema v1 with stable string IDs and does not create/modify `register-run`.
11. College reset writes only a fresh `x86-college/v1` record and leaves `register-run` unchanged; shared Reset cannot write legacy-shaped state to `x86-college`.
12. Programs cards keep their baseline themes (`x86`, `calc`) and routing; course cards 0–4 keep their themes.

## 8. Integration test additions (`scripts/verify-college.mjs`)

Wave 1A/`scripts/verify-college.mjs` should add automated checks for:

- catalog index 5 shape and theme metadata uniqueness; New course remains last;
- `GOALS[5]`, `COURSE_PROJECTS[4]`, `MQ/TOPIC/EXTRA[5]` alignment; numeric `TOPIC[5]` values in range; legacy string topics still parse;
- `practicePool`/`pool` skip entries without `.q` and preserve legacy IDs; college IDs are stable;
- college progress schema round-trip/defaulting/malformed handling and no writes to `register-run`;
- college reset path: fresh valid v1 record under `x86-college`, `register-run` byte-for-byte unchanged, no legacy `done` array written to `x86-college`, and shared reset control cannot invoke legacy save for college;
- machine-task reference solutions pass all tests; conceptual tasks (`choice`/`ordering`) have valid responses, synchronized `solution`, no machine fields, and deterministic answer checks; solution-reveal model hides solutions by default;
- Programs tab fake-DOM behavior (shared baseline check) plus college integration check: Programs cards keep baseline `x86`/`calc` themes and course routing, course cards keep themes;
- unit-grouped nav data includes 14 units/28 lessons/10 core labs/4 mini-labs/4 deep-dive labs;
- simulator unit tests and (container host) differential harness;
- lab manifest checks: every full lab has executable self-check, container spec, rubric, required flags, and verified status recorded.

Run both `node scripts/verify-baseline.mjs` and `node scripts/verify-college.mjs` before any wave gate is requested.
