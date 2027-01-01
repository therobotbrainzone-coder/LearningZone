export const COLLEGE_PROGRESS_KEY = "x86-college";
export const COLLEGE_PROGRESS_SCHEMA = "x86-college/v1";

// Each college course owns its own storage key and schema version. The legacy
// security/RE course keeps "x86-college" and "x86-college/v1" unchanged.
export function collegeProgressSchema(courseKey = COLLEGE_PROGRESS_KEY) {
  return `${courseKey}/v1`;
}

function courseKeyOf(state) {
  if (isPlainObject(state) && typeof state.schema === "string") {
    const match = state.schema.match(/^(.*)\/v1$/);
    if (match) return match[1];
  }
  return COLLEGE_PROGRESS_KEY;
}

function defaultRecord(courseKey = COLLEGE_PROGRESS_KEY) {
  return {
    schema: collegeProgressSchema(courseKey),
    xp: 0,
    lessons: {},
    labs: {},
    practice: { seen: 0, correct: 0, miss: {} },
    mastery: { answered: [], gold: false },
    assessments: {
      midterm: { status: "not-started" },
      final: { status: "not-started" },
      capstone: { option: null, milestones: {}, status: "not-started" }
    },
    updatedAt: new Date().toISOString()
  };
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function lessonRecord(entry) {
  const out = { completed: false, quiz: {}, tasks: {}, code: {} };
  if (!isPlainObject(entry)) return out;
  out.completed = !!entry.completed;
  out.quiz = isPlainObject(entry.quiz) ? entry.quiz : {};
  out.tasks = isPlainObject(entry.tasks) ? entry.tasks : {};
  out.code = isPlainObject(entry.code) ? entry.code : {};
  return out;
}

function hasPassingLabChecks(checks) {
  return isPlainObject(checks) &&
    Object.keys(checks).length > 0 &&
    !Object.prototype.hasOwnProperty.call(checks, "lab") &&
    Object.values(checks).every(value => value === true);
}

function normalizeRecord(saved, courseKey = COLLEGE_PROGRESS_KEY) {
  if (!isPlainObject(saved) || saved.schema !== collegeProgressSchema(courseKey)) return defaultRecord(courseKey);
  const base = defaultRecord(courseKey);
  base.xp = typeof saved.xp === "number" && Number.isFinite(saved.xp) ? saved.xp : 0;
  base.lessons = {};
  for (const [id, entry] of Object.entries(isPlainObject(saved.lessons) ? saved.lessons : {})) {
    base.lessons[id] = lessonRecord(entry);
  }
  base.labs = {};
  for (const [id, entry] of Object.entries(isPlainObject(saved.labs) ? saved.labs : {})) {
    if (!isPlainObject(entry)) continue;
    const normalized = { ...entry };
    if (normalized.status === "complete") {
      if (!hasPassingLabChecks(normalized.checks)) normalized.status = "self-reported";
      if (normalized.status !== "complete") delete normalized.checks;
    } else {
      delete normalized.checks;
    }
    base.labs[id] = normalized;
  }
  base.practice = isPlainObject(saved.practice) ? saved.practice : { seen: 0, correct: 0, miss: {} };
  if (typeof base.practice.seen !== "number") base.practice.seen = 0;
  if (typeof base.practice.correct !== "number") base.practice.correct = 0;
  base.practice.miss = isPlainObject(base.practice.miss) ? base.practice.miss : {};
  base.mastery = isPlainObject(saved.mastery) ? saved.mastery : { answered: [], gold: false };
  if (!Array.isArray(base.mastery.answered)) base.mastery.answered = [];
  base.mastery.gold = !!base.mastery.gold;
  base.assessments = isPlainObject(saved.assessments) ? saved.assessments : {};
  for (const name of ["midterm", "final", "capstone"]) {
    if (!isPlainObject(base.assessments[name])) base.assessments[name] = { status: "not-started" };
  }
  if (!isPlainObject(base.assessments.capstone.milestones)) base.assessments.capstone.milestones = {};
  base.updatedAt = typeof saved.updatedAt === "string" ? saved.updatedAt : new Date().toISOString();
  return base;
}

function getStorage() {
  if (typeof globalThis === "undefined") return null;
  return globalThis.localStorage || null;
}

export function loadCollegeProgress(courseKey = COLLEGE_PROGRESS_KEY) {
  const store = getStorage();
  if (!store) return defaultRecord(courseKey);
  try {
    const raw = store.getItem(courseKey);
    if (!raw) return defaultRecord(courseKey);
    return normalizeRecord(JSON.parse(raw), courseKey);
  } catch {}
  return defaultRecord(courseKey);
}

export function saveCollegeProgress(state, courseKey = COLLEGE_PROGRESS_KEY) {
  const store = getStorage();
  if (!store) return;
  try {
    const record = normalizeRecord(state, courseKey);
    record.updatedAt = new Date().toISOString();
    store.setItem(courseKey, JSON.stringify(record));
  } catch {}
}

export function resetCollegeProgress(courseKey = COLLEGE_PROGRESS_KEY) {
  const record = defaultRecord(courseKey);
  const store = getStorage();
  if (store) {
    try { store.setItem(courseKey, JSON.stringify(record)); } catch {}
  }
  return record;
}

function deriveLessonId(id) {
  const match = String(id || "").match(/^(u\d+-l\d+|asm-w\d+)/);
  return match ? match[1] : null;
}

// Supports recordCollegeAnswer(state, lessonId, questionId, correct) and the
// compact recordCollegeAnswer(state, questionId, correct) form.
export function recordCollegeAnswer(state, a, b, c) {
  const record = normalizeRecord(state, courseKeyOf(state));
  let lessonId, questionId, correct;
  if (c !== undefined) { lessonId = a; questionId = b; correct = !!c; }
  else { questionId = a; correct = !!b; lessonId = deriveLessonId(questionId); }
  record.practice.seen++;
  if (correct) record.practice.correct++;
  else record.practice.miss[questionId] = (record.practice.miss[questionId] || 0) + 1;
  if (correct) {
    if (!record.mastery.answered.includes(questionId)) record.mastery.answered.push(questionId);
    record.xp++;
  }
  if (lessonId) {
    const lesson = lessonRecord(record.lessons[lessonId]);
    const entry = lesson.quiz[questionId] || { attempts: 0, correct: false };
    entry.attempts++;
    entry.correct = entry.correct || correct;
    lesson.quiz[questionId] = entry;
    record.lessons[lessonId] = lesson;
  }
  return record;
}

// Supports recordCollegeTask(state, lessonId, taskId, passed) and
// recordCollegeTask(state, taskId, passed).
export function recordCollegeTask(state, a, b, c) {
  const record = normalizeRecord(state, courseKeyOf(state));
  let lessonId, taskId, passed;
  if (c !== undefined) { lessonId = a; taskId = b; passed = !!c; }
  else { taskId = a; passed = !!b; lessonId = deriveLessonId(taskId); }
  if (lessonId) {
    const lesson = lessonRecord(record.lessons[lessonId]);
    const entry = lesson.tasks[taskId] || { attempts: 0, passed: false };
    entry.attempts++;
    entry.passed = passed;
    lesson.tasks[taskId] = entry;
    record.lessons[lessonId] = lesson;
  }
  if (passed) record.xp++;
  return record;
}

export function recordCollegeDraft(state, lessonId, taskId, code) {
  const record = normalizeRecord(state, courseKeyOf(state));
  const lesson = lessonRecord(record.lessons[lessonId]);
  lesson.code[taskId] = String(code ?? "");
  record.lessons[lessonId] = lesson;
  return record;
}

export function completeCollegeLesson(state, lessonId, allQuizCorrect, allTasksPassed) {
  const record = normalizeRecord(state, courseKeyOf(state));
  const lesson = lessonRecord(record.lessons[lessonId]);
  lesson.completed = !!(allQuizCorrect && allTasksPassed);
  record.lessons[lessonId] = lesson;
  return record;
}

export function recordCollegeLab(state, labId, passed, checks) {
  const record = normalizeRecord(state, courseKeyOf(state));
  const previous = record.labs[labId];
  const entry = previous || { status: "not-started" };
  if (!passed) {
    entry.status = "failed";
    delete entry.checks;
  } else if (hasPassingLabChecks(checks)) {
    entry.status = "complete";
    entry.checks = { ...checks };
  } else {
    entry.status = "self-reported";
    delete entry.checks;
  }
  record.labs[labId] = entry;
  if (entry.status === "complete" && previous?.status !== "complete") record.xp++;
  return record;
}

export function summarizeCollegeProgress(state) {
  const record = normalizeRecord(state, courseKeyOf(state));
  const lessonsDone = Object.values(record.lessons).filter((v) => v && v.completed === true).length;
  const labsDone = Object.values(record.labs).filter((v) => v && v.status === "complete").length;
  const labsSelfReported = Object.values(record.labs).filter((v) => v && v.status === "self-reported").length;
  return {
    xp: record.xp,
    lessonsDone,
    lessonsTotal: Object.keys(record.lessons).length,
    labsDone,
    labsSelfReported,
    labsTotal: Object.keys(record.labs).length,
    masteryAnswered: record.mastery.answered.length,
    gold: record.mastery.gold,
    nextRecommendation: lessonsDone < Object.keys(record.lessons).length ? "next-lesson" : "next-lab"
  };
}

// Read-only view model for course-home cards and practice/mastery summaries.
// Keeps the college record out of legacy code that expects a positional
// `done[]` array, while still exposing the few fields course-home reads.
export function collegeHomeViewModel(course, state) {
  const courseKey = (course && course.key) || COLLEGE_PROGRESS_KEY;
  const record = normalizeRecord(state, courseKey);
  const lessons = Array.isArray(course && course.lessons) ? course.lessons : [];
  return {
    done: lessons.map(lesson => !!(lesson && record.lessons[lesson.id]?.completed)),
    xp: record.xp,
    miss: record.practice.miss,
    seen: [record.practice.correct, record.practice.seen],
    mq: record.mastery.answered,
    gold: record.mastery.gold,
    proj: [],
    build: []
  };
}
