// LocalStorage stats & heatmap tracking (100% offline)

const STORAGE_KEY = 'fretlab_stats_v1';

function loadRaw() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      totalRight: data.totalRight || 0,
      totalWrong: data.totalWrong || 0,
      bestStreak: data.bestStreak || 0,
      cells: data.cells || {}, // "s-f": { right, wrong }
    };
  } catch {
    return { totalRight: 0, totalWrong: 0, bestStreak: 0, cells: {} };
  }
}

function saveRaw(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function recordResult({ string, fret, correct, streak = 0 }) {
  const data = loadRaw();
  if (correct) data.totalRight++;
  else data.totalWrong++;
  if (streak > data.bestStreak) data.bestStreak = streak;

  if (string && fret !== undefined) {
    const key = `${string}-${fret}`;
    if (!data.cells[key]) data.cells[key] = { right: 0, wrong: 0 };
    if (correct) data.cells[key].right++;
    else data.cells[key].wrong++;
  }
  saveRaw(data);
  return data;
}

export function getStatsSummary() {
  const data = loadRaw();
  const total = data.totalRight + data.totalWrong;
  const accuracy = total ? Math.round((data.totalRight / total) * 100) : 0;
  const heatmap = new Map(Object.entries(data.cells));
  return { ...data, total, accuracy, heatmap };
}

export function clearStats() {
  localStorage.removeItem(STORAGE_KEY);
}
