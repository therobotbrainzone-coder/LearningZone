/**
 * Home screen and course overview UI.
 *
 * Renders the Courses, Programs, Goals, Practice, and Mastery tabs, course and goal
 * summary cards, progress tiles, and the home navigation. The module only
 * reads saved progress and routes navigation through callbacks; lesson flows,
 * review flows, goal-project execution, and progress storage stay outside it.
 *
 * Expected inputs to `createCourseHomeUI`:
 * - `$`: `(id: string) => HTMLElement | null` element lookup helper.
 * - `COURSES`: course catalog array (`{name, blurb, key, lessons}`). Order
 *   matches `GOALS` and the theme codes `x86`, `calc`, `ee`, `bin`, `geo`.
 * - `GOALS`: goal metadata array (`{name, about, skills}`), one per course.
 * - `goalParts`: ordered x86 calculator project parts (`[{t}]`), normally the
 *   `PARTS` export from the goal-project module. The first course's goal card
 *   renders one step per part from the existing `state.build` array.
 * - `MQ`, `TOPIC`, `EXTRA`: review question banks used to summarize Practice
 *   and Mastery progress for each course.
 * - `load`: `(key: string) => object` reads an existing course progress record
 *   without changing its storage key or shape.
 * - `loadCourse`: optional `(course: object) => object` read-only summary loader.
 *   When supplied it is used instead of `load(course.key)` so college courses
 *   can supply a view model backed by their own progress record.
 * - `startCourse`: `(courseIndex: number, lessonIndex?: number) => void` opens
 *   a course, optionally at a specific lesson (used by goal skill links).
 * - `openGoalProject`: `(courseIndex: number, partIndex: number) => void`
 *   opens a goal-project part. Goal-project execution stays outside this module.
 * - `openPractice`: `(courseIndex: number) => void` opens the practice flow.
 * - `openMastery`: `(courseIndex: number) => void` opens the mastery flow.
 * - `lockLesson`: `(course: object, state: object, neededLesson: number) => void`
 *   shows the locked-lesson prompt, with the same contract as `review.js`.
 * - `popup`: `(text: string, label: string, onConfirm: () => void) => void`
 *   confirmation dialog used when an x86 goal part is blocked by an earlier
 *   unbuilt part.
 *
 * Returns:
 * - `home()`: renders the home screen for the active tab and resets the page
 *   header to the hub layout.
 * - `setTab(tab)`: selects `"courses"`, `"goals"`, `"practice"`, or
 *   `"mastery"` and renders the home screen. Throws for an unknown tab.
 * - `getTab()`: returns the active tab name.
 */

const TABS = ["courses", "programs", "goals", "practice", "mastery"];

export function createCourseHomeUI({
  $,
  COURSES,
  PROGRAMS = [],
  GOALS,
  goalParts,
  goalProjects = [],
  MQ,
  TOPIC,
  EXTRA,
  load,
  loadCourse,
  startCourse,
  openGoalProject,
  openPractice,
  openMastery,
  lockLesson,
  popup
}) {
  let tab = "courses";

  function practicePool(i, s) {
    const all = [];
    const add = (id, lesson, q) => {
      if (s.done[lesson]) all.push({id, l: lesson, q});
    };
    COURSES[i].lessons.forEach((lesson, index) => lesson.q.forEach(([q, options, answer], j) => {
      add("l" + index + "-" + j, index, [q, options[answer], ...options.filter((value, k) => k != answer)]);
    }));
    MQ[i].forEach((question, k) => add("m" + k, +TOPIC[i][k], question.split("|")));
    EXTRA[i].forEach((question, k) => {
      const [lesson, ...q] = question.split("|");
      add("e" + k, +lesson, q);
    });
    return all;
  }

  function makeButton(text, className, onClick) {
    const b = document.createElement("button");
    b.textContent = text;
    b.className = className;
    b.onclick = onClick;
    return b;
  }

  function practiceCard(c, s, n) {
    const i = COURSES.indexOf(c), items = practicePool(i, s), miss = s.miss || {}, seen = s.seen || [0, 0], by = {};
    items.forEach(x => {
      if (miss[x.id]) by[x.l] = (by[x.l] || 0) + miss[x.id];
    });
    const weak = Object.keys(by).sort((a, b) => by[b] - by[a])[0];
    const review = items.filter(x => miss[x.id]).length;
    const d = document.createElement("div");
    d.className = "card";
    d.innerHTML = `<h2>${c.name}</h2><div class="bar"><i style="width:${n / c.lessons.length * 100}%"></i></div><small>${n} of ${c.lessons.length} lessons done<br>Accuracy: ${seen[1] ? Math.round(seen[0] / seen[1] * 100) + "% of " + seen[1] + " answers" : "no answers tracked yet"}<br>To review: ${review}${weak === undefined ? "" : "<br>Weakest lesson: " + c.lessons[weak].t}</small><div class="row"></div>`;
    const b = makeButton(items.length ? "Start practice" : "Locked: finish lesson 1", "main", () => {
      items.length ? openPractice(i) : lockLesson(c, s, 1);
    });
    d.lastChild.append(b);
    $("list").append(d);
  }

  function masteryCard(c, s, n) {
    const i = COURSES.indexOf(c), total = MQ[i].length, have = (s.mq || []).length, open = n == c.lessons.length;
    const d = document.createElement("div"), b = document.createElement("button");
    d.className = "card" + (s.gold ? " won" : "");
    d.innerHTML = `<span class="status ${s.gold ? "gold" : have ? "active" : ""}">${s.gold ? "★ Golden mastery" : !open ? "Locked" : have ? "In progress" : "Not started"}</span><h2>${c.name}</h2><div class="bar"><i style="width:${have / total * 100}%${s.gold ? ";background:#e8b923" : ""}"></i></div><small>${have} of ${total} questions answered correctly</small><div class="row"></div>`;
    b.className = "main";
    b.textContent = !open && !s.gold ? "Locked: finish all lessons" : have == total ? "Practice again" : have ? "Continue mastery" : "Start mastery";
    b.onclick = () => open || s.gold ? openMastery(i) : lockLesson(c, s, c.lessons.length);
    d.lastChild.append(b);
    $("list").append(d);
  }

  function home() {
    document.body.dataset.c = "hub";
    const all = COURSES.map((c, i) => {
      const s = loadCourse ? loadCourse(c) : load(c.key);
      const n = c.lessons.filter((l, k) => s.done[k]).length, t = c.lessons.length;
      const parts = i == 0 ? goalParts : goalProjects[i - 1] || [];
      const projectDone = i == 0 ? (s.build || []).filter(Boolean).length : (s.proj || []).filter(Boolean).length;
      return {i, c, s, n, t, g: GOALS[i], parts, projectDone, projectTotal: parts.length, pct: t ? Math.round(n / t * 100) : 0, cls: t && n == t ? "complete" : n ? "active" : "", status: !t ? "Coming soon" : n == t ? "Complete" : n ? "In progress" : "Not started"};
    });
    const built = (all[0].s.build || []).filter(Boolean).length;
    const sum = f => all.reduce((a, x) => a + f(x), 0);
    $("title").textContent = "Learning Zone";
    $("nav").innerHTML = "";
    $("home").hidden = $("reset").hidden = true;
    $("stats").innerHTML = `<div class="tiles"><div class="tile"><b>${sum(x => x.s.xp)}</b>XP</div><div class="tile"><b>${sum(x => x.n)}/${sum(x => x.t)}</b>lessons</div><div class="tile"><b>${sum(x => x.t > 0 && x.projectTotal > 0 && x.projectDone == x.projectTotal)}/${all.filter(x => x.t > 0 && x.projectTotal > 0).length}</b>goals</div></div>`;
    const v = $("view");
    v.innerHTML = `<nav aria-label="Home"><button data-t="courses">Courses</button><button data-t="programs">Programs</button><button data-t="goals">Goals</button><button data-t="practice">Practice</button><button data-t="mastery">Mastery</button></nav><div id="list"></div>`;
    v.querySelectorAll("[data-t]").forEach(b => {
      b.setAttribute("aria-current", b.dataset.t == tab);
      b.onclick = () => {
        tab = b.dataset.t;
        home();
      };
    });
    all.forEach(({i, c, s, n, t, g, projectDone, projectTotal, pct, cls, status}) => {
      if (tab == "programs") return;
      if (!t) {
        const d = document.createElement("div");
        d.className = "card";
        d.innerHTML = `<span class="status">Coming soon</span><h2>${c.name}</h2><div>${c.blurb}</div><small>No lessons yet.</small>`;
        $("list").append(d);
        return;
      }
      if (tab == "practice") return practiceCard(c, s, n);
      if (tab == "mastery") return masteryCard(c, s, n);
      const d = document.createElement("div"), goals = tab == "goals", proj = goals;
      d.className = "card";
      if (proj) {
        pct = projectTotal ? Math.round(projectDone / projectTotal * 100) : 0;
        cls = projectDone == projectTotal ? "complete" : projectDone ? "active" : "";
        status = projectDone == projectTotal ? "Complete" : projectDone ? "In progress" : "Not started";
      }
      d.innerHTML = `<span class="status ${cls}">${status}</span>${s.gold ? '<span class="status gold">★ Golden mastery</span>' : ""}<h2>${goals ? g.name : c.name}</h2><div>${goals ? c.name + ". " + g.about : c.blurb + "<br>Goal: " + g.name}</div><div class="bar"><i style="width:${pct}%"></i></div><small>${proj ? projectDone + " of " + projectTotal + " project parts complete" : n + " of " + t + " lessons"}, ${pct}%, ${s.xp} XP</small>`;
      if (proj && i == 0) goalParts.forEach((p, k) => {
        const have = (s.build || [])[k], prior = k == 0 || (s.build || [])[k - 1];
        const ready = s.done[k] && prior;
        const b = makeButton((have ? "✓ " : ready ? "▶ " : "Locked: ") + "Part " + (k + 1) + ": " + p.t + (ready || have ? "" : !s.done[k] ? " (finish lesson " + (k + 1) + ")" : " (build part " + k + " first)"), "step", () => {
          if (ready || have) return openGoalProject(i, k);
          if (!s.done[k]) return lockLesson(c, s, k + 1);
          const m = goalParts.findIndex((x, index) => !(s.build || [])[index]);
          popup("This part is locked because you haven’t built part " + (m + 1) + " yet. Go to that part now?", "Go to part " + (m + 1), () => openGoalProject(i, m));
        });
        if (!ready && !have) b.classList.add("locked");
        d.append(b);
      });
      else if (proj) (goalProjects[i - 1] || []).forEach((p, k) => {
        const have = (s.proj || [])[k], ready = !!s.done[k];
        const b = makeButton((have ? "✓ " : ready ? "▶ " : "Locked: ") + "Part " + (k + 1) + ": " + p.t + (ready || have ? "" : " (finish lesson " + (k + 1) + ")"), "step", () => {
          if (ready || have) return openGoalProject(i, k);
          lockLesson(c, s, k + 1);
        });
        if (!ready && !have) b.classList.add("locked");
        d.append(b);
      });
      else if (goals) c.lessons.forEach((l, k) => {
        const open = k == 0 || s.done[k - 1];
        const b = makeButton((s.done[k] ? "✓ " : open ? "▶ " : "Locked: ") + g.skills[k] + " (lesson " + (k + 1) + ")", "step", () => {
          if (open || s.done[k]) return startCourse(i, k);
          lockLesson(c, s, k);
        });
        if (!open && !s.done[k]) b.classList.add("locked");
        d.append(b);
      });
      else {
        const r = document.createElement("div");
        r.className = "row";
        r.append(makeButton(n == t ? "Review" : n ? "Continue" : "Start", "main", () => startCourse(i)));
        d.append(r);
      }
      $("list").append(d);
    });
    if (tab == "programs") PROGRAMS.forEach((program, programIndex) => {
      const courses = program.courses.map(name => all.find(x => x.c.name == name)).filter(Boolean);
      const done = courses.reduce((total, course) => total + course.n, 0);
      const total = courses.reduce((sum, course) => sum + course.t, 0);
      const d = document.createElement("div");
      d.className = "card";
      d.dataset.c = program.theme || ["x86", "calc"][programIndex] || "hub";
      d.innerHTML = `<h2>${program.name}</h2><div>${program.blurb}</div><div class="bar"><i style="width:${total ? done / total * 100 : 0}%"></i></div><small>${done} of ${total} lessons complete across ${courses.length} courses</small>`;
      courses.forEach(course => {
        const row = document.createElement("div");
        row.className = "row";
        const button = makeButton(`${course.c.name} · ${course.n}/${course.t} lessons`, "main", () => startCourse(course.i));
        row.append(button);
        d.append(row);
      });
      $("list").append(d);
    });
    else [...$("list").children].forEach((d, i) => {
      d.dataset.c = (all[i] && all[i].c.theme) || "hub";
    });
  }

  function setTab(next) {
    if (!TABS.includes(next)) throw new RangeError("Unknown home tab: " + next);
    tab = next;
    home();
  }

  function getTab() {
    return tab;
  }

  return {home, setTab, getTab};
}
