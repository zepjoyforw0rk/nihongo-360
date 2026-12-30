// Vocaloid × Ado Oshi Studio Engine
// Powers Oshi Ranks, Collectible Concert Ticket, Unlockable Badges/Penlights, and Lyric Listening Quiz

export const OSHI_RANKS = [
  { minXp: 0, icon: '🎧', title: 'ผู้ฟังหน้าใหม่', sub: 'Debut Listener — เพิ่งก้าวเข้าสู่โลก Vocaloid × Ado' },
  { minXp: 80, icon: '✨', title: 'สายแกะเนื้อเพลง', sub: 'Lyric Explorer — เริ่มจับคำศัพท์จากท่อนฮุกได้แล้ว!' },
  { minXp: 240, icon: '🩵', title: 'แฟนคลับแถวหน้า', sub: 'Front Row Fan — พร้อมถือแท่งไฟเชียร์ทั้ง Miku & Ado!' },
  { minXp: 550, icon: '🌹', title: 'จ้าวแห่งท่อนฮุก', sub: 'Chorus Master — ฟังเพลงโปรดออกแทบทั้งท่อน!' },
  { minXp: 1100, icon: '✈️', title: 'พร้อมบินดูไลฟ์ที่ญี่ปุ่น!', sub: 'Japan Live VIP — ลุยคอนเสิร์ต & เที่ยวญี่ปุ่นได้สบาย!' },
];

export function computeOshiProfile(state, streak = 0) {
  const completedCount = (state.completedDays || []).length;
  const srsValues = Object.values(state.srs || {});
  const learnedCards = srsValues.filter((c) => Number(c?.reps || 0) >= 1).length;
  const masteredCards = srsValues.filter((c) => Number(c?.reps || 0) >= 3 && Number(c?.interval || 0) >= 7).length;
  const musicReviewed = Object.entries(state.srs || {}).filter(
    ([id, c]) => id.startsWith('voc_') && Number(c?.reps || 0) >= 1
  ).length;
  const lyricCorrect = Number(state.lyricQuizStats?.correct || 0);
  const lyricBestStreak = Number(state.lyricQuizStats?.bestStreak || 0);
  const masteredSongsCount = Array.isArray(state.masteredSongs) ? state.masteredSongs.length : 0;
  const freeWriteTotal = Number(state.freeWriteTotal || 0);

  const xp =
    completedCount * 35 +
    learnedCards * 4 +
    lyricCorrect * 8 +
    masteredSongsCount * 40 +
    Math.min(freeWriteTotal, 300);

  let rankIdx = 0;
  for (let i = 0; i < OSHI_RANKS.length; i++) {
    if (xp >= OSHI_RANKS[i].minXp) rankIdx = i;
  }
  const rank = OSHI_RANKS[rankIdx];
  const nextRank = OSHI_RANKS[rankIdx + 1] || null;
  const nextRankPct = nextRank
    ? Math.min(100, Math.round(((xp - rank.minXp) / Math.max(1, nextRank.minXp - rank.minXp)) * 100))
    : 100;

  const badges = [
    {
      id: 'miku_penlight',
      icon: '🩵',
      title: 'แท่งไฟมิคุ (Miku Penlight)',
      desc: 'เรียนจบอย่างน้อย 1 วัน หรือทบทวนศัพท์ 3 คำ',
      unlocked: completedCount >= 1 || learnedCards >= 3,
      progress: `${Math.min(1, completedCount)}/1 วัน`,
    },
    {
      id: 'ado_blue_rose',
      icon: '🌹',
      title: 'กุหลาบน้ำเงิน Ado',
      desc: 'Streak 3 วันต่อเนื่อง หรือทบทวนคำเพลงครบ 10 คำ',
      unlocked: streak >= 3 || musicReviewed >= 10 || lyricCorrect >= 5,
      progress: `${Math.min(3, streak)}/3 วัน • ศัพท์เพลง ${musicReviewed}/10`,
    },
    {
      id: 'first_ticket',
      icon: '🎫',
      title: 'บัตรคอนเสิร์ตใบแรก',
      desc: 'เรียนจบครบ 7 บทเรียน หรือ Streak 7 วันติด',
      unlocked: completedCount >= 7 || streak >= 7,
      progress: `${Math.min(7, Math.max(completedCount, streak))}/7 วัน`,
    },
    {
      id: 'golden_ears',
      icon: '🎧',
      title: 'หูเทพทายเพลง',
      desc: 'ทายคำจากช็อตเพลงจริงถูกครบ 10 ข้อ',
      unlocked: lyricCorrect >= 10,
      progress: `${Math.min(10, lyricCorrect)}/10 ข้อ`,
    },
    {
      id: 'chorus_decoder',
      icon: '🎤',
      title: 'นักแกะท่อนฮุก',
      desc: 'แกะท่อนฮุกเพลงโปรดจบครบ 3 เพลง',
      unlocked: masteredSongsCount >= 3,
      progress: `${Math.min(3, masteredSongsCount)}/3 เพลง`,
    },
    {
      id: 'kana_artist',
      icon: '✍️',
      title: 'พู่กันสายชิล',
      desc: 'ฝึกเขียนเล่นๆ สะสมครบ 30 ตัวอักษร',
      unlocked: freeWriteTotal >= 30,
      progress: `${Math.min(30, freeWriteTotal)}/30 ตัว`,
    },
    {
      id: 'legend_30',
      icon: '🔥',
      title: 'โอชิตัวจริง 30 วัน',
      desc: 'เรียนจบสะสมครบ 30 บทเรียน',
      unlocked: completedCount >= 30,
      progress: `${Math.min(30, completedCount)}/30 วัน`,
    },
    {
      id: 'japan_vip',
      icon: '👑',
      title: 'ตั๋ว VIP สู่ญี่ปุ่น',
      desc: 'สะสมศัพท์ที่เรียนแล้วในคลัง SRS ครบ 100 คำ',
      unlocked: learnedCards >= 100,
      progress: `${Math.min(100, learnedCards)}/100 คำ`,
    },
  ];

  return {
    xp,
    rank,
    nextRank,
    nextRankPct,
    streak,
    completedCount,
    learnedCards,
    masteredCards,
    musicReviewed,
    lyricCorrect,
    lyricBestStreak,
    masteredSongsCount,
    freeWriteTotal,
    badges,
    unlockedCount: badges.filter((b) => b.unlocked).length,
  };
}

export function buildLyricQuizQuestion(allMusicItems, getVideoIdFn, getEffectiveTsFn, filterGroup = 'all', excludeId = null) {
  const eligible = allMusicItems.filter((item) => {
    const group = item.artistGroup === 'ado' ? 'ado' : 'vocaloid';
    if (filterGroup !== 'all' && group !== filterGroup) return false;
    const vid = getVideoIdFn(item);
    if (!vid) return false;
    const ts = getEffectiveTsFn(item.id);
    return ts && ts.seconds !== null;
  });

  if (!eligible.length) return null;

  const candidates = eligible.length > 1 && excludeId ? eligible.filter((x) => x.id !== excludeId) : eligible;
  const target = candidates[Math.floor(Math.random() * candidates.length)];
  const videoId = getVideoIdFn(target);
  const tsInfo = getEffectiveTsFn(target.id);

  // Pick 3 unique Thai-meaning distractors
  const pool = allMusicItems.filter((x) => x.id !== target.id && x.th !== target.th);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const distractors = [];
  const usedTh = new Set([target.th]);
  for (const cand of shuffled) {
    if (distractors.length >= 3) break;
    if (!usedTh.has(cand.th)) {
      usedTh.add(cand.th);
      distractors.push(cand);
    }
  }

  const options = [target, ...distractors]
    .map((x) => ({
      id: x.id,
      word: x.word,
      kana: x.kana,
      th: x.th,
      isCorrect: x.id === target.id,
    }))
    .sort(() => Math.random() - 0.5);

  return {
    item: target,
    videoId,
    startSec: tsInfo.seconds,
    options,
    eligibleCount: eligible.length,
  };
}
