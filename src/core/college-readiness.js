export function isCollegeLessonReady(lesson) {
  return !!lesson &&
    Array.isArray(lesson.reading) && lesson.reading.length > 0 &&
    Array.isArray(lesson.quiz) && lesson.quiz.length >= 6 && lesson.quiz.length <= 10 &&
    Array.isArray(lesson.tasks) && lesson.tasks.length >= 2 && lesson.tasks.length <= 4;
}

export function isCollegeLabReady(lab) {
  if (!lab || !Array.isArray(lab.objectives) || lab.objectives.length === 0 ||
      !Array.isArray(lab.steps) || lab.steps.length === 0) return false;
  if (lab.tier === "mini") return true;
  return Array.isArray(lab.starterFiles) && lab.starterFiles.length > 0 &&
    Array.isArray(lab.selfCheck?.checks) && lab.selfCheck.checks.length > 0 &&
    Array.isArray(lab.deliverables) && lab.deliverables.length > 0 &&
    Array.isArray(lab.rubric) && lab.rubric.length > 0;
}
