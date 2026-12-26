// SM-2 Spaced Repetition System (SRS) Engine

const DAY_MS = 24 * 60 * 60 * 1000;

export function createDefaultCardState() {
  return {
    reps: 0,
    interval: 0, // days
    ease: 2.5,
    due: 0,
    lastReviewed: 0,
  };
}

/**
 * Rate card recall:
 * quality: 1 (จำไม่ได้ / Again), 2 (ยาก / Hard), 3 (พอได้ / Good), 4 (คล่องมาก / Easy)
 */
export function reviewCard(prevState, quality) {
  const now = Date.now();
  const s = { ...createDefaultCardState(), ...(prevState || {}) };

  if (quality <= 1) {
    s.reps = 0;
    s.interval = 0; // Review again in 10 minutes
    s.ease = Math.max(1.3, s.ease - 0.2);
    s.due = now + 10 * 60 * 1000;
  } else {
    if (s.reps === 0) {
      s.interval = quality === 4 ? 3 : 1;
    } else if (s.reps === 1) {
      s.interval = quality === 2 ? 2 : quality === 4 ? 6 : 4;
    } else {
      const mult = quality === 2 ? 1.2 : quality === 4 ? s.ease * 1.3 : s.ease;
      s.interval = Math.max(1, Math.round(s.interval * mult));
    }
    s.reps += 1;
    const delta = quality === 2 ? -0.15 : quality === 4 ? 0.15 : 0;
    s.ease = Math.max(1.3, Number((s.ease + delta).toFixed(2)));
    s.due = now + s.interval * DAY_MS;
  }

  s.lastReviewed = now;
  return s;
}

export function getDueCards(allItems, srsMap, limit = 25) {
  const now = Date.now();
  const due = [];
  const fresh = [];

  for (const item of allItems) {
    const st = srsMap[item.id];
    if (!st) {
      fresh.push(item);
    } else if (Number(st.due || 0) <= now) {
      due.push({ item, due: st.due || 0 });
    }
  }

  due.sort((a, b) => a.due - b.due);
  const combined = [...due.map((d) => d.item), ...fresh];
  return combined.slice(0, limit);
}

export function getSrsStats(allItems, srsMap) {
  const now = Date.now();
  let dueCount = 0;
  let masteredCount = 0;
  let learningCount = 0;

  for (const item of allItems) {
    const st = srsMap[item.id];
    if (!st) {
      dueCount += 1;
    } else {
      if (Number(st.due || 0) <= now) dueCount += 1;
      if (st.interval >= 7) masteredCount += 1;
      else learningCount += 1;
    }
  }

  return {
    total: allItems.length,
    dueCount,
    masteredCount,
    learningCount,
  };
}
