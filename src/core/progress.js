export function loadProgress(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Array.isArray(saved.done)) return saved;
  } catch {}
  return {done: [], code: [], xp: 0};
}

export function saveProgress(key, state) {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {}
}
