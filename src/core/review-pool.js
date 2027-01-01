export function buildPracticePool({ COURSES, MQ, TOPIC, EXTRA, courseIndex, state }) {
  const course = COURSES[courseIndex];
  const items = [];
  const add = (id, lessonId, q) => {
    if (state && state.done && state.done[lessonId]) items.push({ id, lessonId, q });
  };
  if (course) {
    course.lessons.forEach((lesson, index) => {
      if (!lesson || !Array.isArray(lesson.q)) return;
      lesson.q.forEach(([q, options, answer], j) => {
        add("l" + index + "-" + j, lesson.id, [q, options[answer], ...options.filter((v, k) => k !== answer)]);
      });
    });
  }
  const mqList = (MQ && MQ[courseIndex]) || [];
  mqList.forEach((question, k) => {
    const parts = question.split("|");
    if (parts.length < 2) return;
    const right = parts[1];
    const wrong = parts.slice(2);
    add(courseIndex < 5 ? "m" + k : course.id + "-mq" + k, course ? course.id : null, [parts[0], right, ...wrong]);
  });
  const extraList = (EXTRA && EXTRA[courseIndex]) || [];
  extraList.forEach((question, k) => {
    const parts = question.split("|");
    if (parts.length < 2) return;
    const lessonId = parts[0];
    const q = parts.slice(1);
    add(courseIndex < 5 ? "e" + k : lessonId + "-e" + k, lessonId, q);
  });
  return items;
}
