import { HIRAGANA, KATAKANA, DAKUTEN_NOTES } from './data/kana.js';
import { KANJI_LIST } from './data/kanji.js';
import { TRAVEL_SCENARIOS } from './data/travel.js';
import { VOCALOID_VOCAB, VOCALOID_ONLY_VOCAB, ADO_VOCAB, getVocaloidYoutubeUrl } from './data/vocaloid.js';
import { CHORUS_BREAKDOWNS } from './data/chorus_breakdowns.js';
import { computeOshiProfile, buildLyricQuizQuestion } from './oshi.js';
import {
  getVocaloidVideoId,
  getPresetTimestamp,
  formatTimestamp,
  parseTimestampInput,
} from './data/vocaloid_videos.js';
import { PHASES, getDayLesson, getSrsItemsUpToDay } from './data/curriculum.js';
import { reviewCard, getDueCards, getSrsStats } from './srs.js';
import {
  initAudio,
  setAudioEngine,
  getAudioDiagnostics,
  speakJapanese,
  playShadowingSequence,
  stopSpeaking,
  playChime,
} from './audio.js';
import { WritingCanvas } from './canvas.js';
import { lofiPlayer, loadYouTubeIframeApi } from './lofi.js';
import { generateQrSvg } from './qrcode.js';
import {
  loadLocalState,
  saveLocalState,
  loadCloudConfig,
  saveCloudConfig,
  createCloudPairingUrl,
  consumeCloudPairingHash,
  SyncManager,
  computeStreak,
  getTodayDateKey,
  createInitialState,
} from './sync.js';

const syncManager = new SyncManager();
let state = loadLocalState();
let currentView = 'today';

// Transient UI states
let quizAnswers = {};
let srsQueue = [];
let srsFlipped = false;
let srsFilter = 'all';
let labTab = 'hiragana';
let labSelectedChar = HIRAGANA[0];
let kanjiFilter = 'ทั้งหมด';
let vocabRecallMode = false;
let vocabRevealed = new Set();
let vocaloidRecallMode = false;
let vocaloidRevealed = new Set();
let vocaloidArtistFilter = 'all'; // 'all' | 'vocaloid' | 'ado'
let vocaloidMoodFilter = 'ทั้งหมด';
let vocaloidQuery = '';
let vocaloidLibRecall = false;
let vocaloidLibRevealed = new Set();
let vocaloidLibLimit = 30;
let vocaloidRandomPick = null; // null or array of 3 random items
let travelQuery = '';
let travelRoleplay = false;
let travelRevealed = new Set();
let roadmapPhaseFilter = 0; // 0 = all
let showCloudPairQr = false;

// Oshi Studio transient states (Lyric Listening Quiz + Chorus Breakdown)
let oshiTab = 'quiz'; // 'quiz' | 'chorus' | 'badges'
let lyricQuizFilter = 'all'; // 'all' | 'vocaloid' | 'ado'
let lyricQuizQuestion = null;
let lyricQuizPickedId = null;
let lyricQuizSessionStreak = 0;
let lyricQuizShowHint = false;
let activeChorusId = CHORUS_BREAKDOWNS[0].id;

// In-app floating Vocaloid song mini-player state
let activeSongVideoId = null;
let activeSongItemId = null;
let activeSongWord = '';
let activeSongStartSec = null;
let activeSongSeekCursor = 0;
let activeSongPlayer = null;
let activeSongPlayerReady = false;
let resumeLofiAfterSong = false;
let songLoadSeq = 0;

function normalizeVocaloidItemId(itemId) {
  return itemId ? String(itemId).replace(/^voc_/, '') : null;
}

function getEffectiveSongTimestamp(itemId) {
  const key = normalizeVocaloidItemId(itemId);
  if (!key) return { seconds: null, source: null };
  const userMap = state.songTimestamps || {};
  if (typeof userMap[key] === 'number' && Number.isFinite(userMap[key]) && userMap[key] >= 0) {
    return { seconds: Math.floor(userMap[key]), source: 'user' };
  }
  const preset = getPresetTimestamp(key);
  if (preset !== null) {
    return { seconds: preset, source: 'preset' };
  }
  return { seconds: null, source: null };
}

function buildYoutubeWatchUrl(videoId, startSec = null) {
  const base = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  if (typeof startSec === 'number' && startSec > 0) {
    return `${base}&t=${Math.floor(startSec)}s`;
  }
  return base;
}

// Guided multi-round writing drill state (resets per day)
let writingDrill = {
  day: 0,
  totalRounds: 3,
  round: 1,
  index: 0,
  finished: false,
  statusText: 'ลากเส้นตามรอยจางๆ เพื่อเริ่มฝึก (ตรวจให้อัตโนมัติเมื่อเขียนครบ!)',
  statusKind: 'idle', // 'idle' | 'pass' | 'warn'
  advancing: false,
};
let writingAdvanceTimer = null;

function ensureWritingDrill(lesson) {
  if (writingDrill.day !== lesson.day) {
    clearTimeout(writingAdvanceTimer);
    writingDrill = {
      day: lesson.day,
      totalRounds: writingDrill.totalRounds || 3,
      round: 1,
      index: 0,
      finished: false,
      statusText: 'ลากเส้นตามรอยจางๆ ได้เลย — เขียนถูกแล้วจะเปลี่ยนตัวให้อัตโนมัติ!',
      statusKind: 'idle',
      advancing: false,
    };
  }
  return writingDrill;
}

function getGuideOpacityForRound(round) {
  if (round <= 1) return 0.22;
  if (round === 2) return 0.11;
  return 0.045;
}

function getRoundLabel(round) {
  if (round <= 1) return 'รอบที่ 1: คัดตามรอยชัดเพื่อจำรูปร่าง';
  if (round === 2) return 'รอบที่ 2: รอยจางลง เริ่มจำเส้นเอง';
  return `รอบที่ ${round}: รอยจางมาก ทดสอบความจำมือ!`;
}

// Commonly confused kana twin characters (high-value practice set)
const CONFUSABLE_CHARS = [
  'シ', 'ツ', 'ソ', 'ン',
  'あ', 'お', 'ぬ', 'め',
  'わ', 'れ', 'ね', 'る', 'ろ',
  'は', 'ほ', 'さ', 'ち', 'き', 'ま', 'も',
  'ク', 'ワ', 'ウ', 'フ',
];

const KANA_ROWS = [
  { id: 'all', label: 'ทุกวรรค' },
  { id: 'a', label: 'あ/ア' },
  { id: 'ka', label: 'か/カ' },
  { id: 'sa', label: 'さ/サ' },
  { id: 'ta', label: 'た/タ' },
  { id: 'na', label: 'な/ナ' },
  { id: 'ha', label: 'は/ハ' },
  { id: 'ma', label: 'ま/マ' },
  { id: 'ya', label: 'や/ヤ' },
  { id: 'ra', label: 'ら/ラ' },
  { id: 'wa', label: 'わ/ワ' },
];

// Casual Endless Writing Playground state
let freeWrite = {
  pool: 'hiragana', // 'hiragana' | 'katakana' | 'all_kana' | 'confusable' | 'kanji' | 'learned'
  rowFilter: 'all', // used when pool is hiragana or katakana
  order: 'shuffle', // 'shuffle' | 'sequential'
  guideLevel: 'medium', // 'clear' | 'medium' | 'hidden'
  dictationMode: false, // hide character + guide and speak audio prompt first!
  dictationRevealed: false,
  speakOnNext: false,
  queue: [],
  current: null,
  sessionCount: 0,
  combo: 0,
  bestCombo: 0,
  unsyncedCount: 0,
  recent: [],
  statusText: 'ลากเส้นตามรอยได้เลย — เขียนเสร็จจะมีเสียงพูดตัวอักษรแล้วเปลี่ยนตัวใหม่ให้อัตโนมัติ!',
  statusKind: 'idle', // 'idle' | 'pass' | 'warn'
  advancing: false,
};
let freeWriteTimer = null;
let freeWriteRunId = 0;

function getFreeWritePoolItems(poolKey, rowFilter = 'all') {
  const mapKana = (k, kind) => ({
    char: k.char,
    th: k.th,
    romaji: k.romaji,
    row: k.row,
    kind,
    hint: k.mnemonic,
    example: k.example ? `${k.example.jp} = ${k.example.th}` : '',
    speak: k.char,
  });
  const mapKanji = (k) => ({
    char: k.char,
    th: k.th,
    romaji: `On: ${k.on} | Kun: ${k.kun}`,
    kind: `คันจิ ${k.level}`,
    hint: `หมวด${k.tag}`,
    example: (k.words || []).join(' • '),
    speak: k.char,
  });

  if (poolKey === 'katakana') {
    const src = rowFilter && rowFilter !== 'all' ? KATAKANA.filter((k) => k.row === rowFilter) : KATAKANA;
    return (src.length ? src : KATAKANA).map((k) => mapKana(k, 'คาตาคานะ'));
  }
  if (poolKey === 'all_kana') {
    return [...HIRAGANA.map((k) => mapKana(k, 'ฮิรางานะ')), ...KATAKANA.map((k) => mapKana(k, 'คาตาคานะ'))];
  }
  if (poolKey === 'confusable') {
    const allKana = [...HIRAGANA.map((k) => mapKana(k, 'ฮิรางานะ (ตัวฝาแฝด)')), ...KATAKANA.map((k) => mapKana(k, 'คาตาคานะ (ตัวฝาแฝด)'))];
    const lookup = new Map(allKana.map((k) => [k.char, k]));
    return CONFUSABLE_CHARS.map((ch) => lookup.get(ch)).filter(Boolean);
  }
  if (poolKey === 'kanji') return KANJI_LIST.map(mapKanji);
  if (poolKey === 'learned') {
    const maxLearned = Math.max(state.currentDay, ...(state.completedDays || [1]));
    const items = [];
    const seen = new Set();
    for (let d = 1; d <= Math.min(360, maxLearned); d++) {
      const lesson = getDayLesson(d);
      for (const k of lesson.kanaItems) {
        if (!seen.has(k.char)) {
          seen.add(k.char);
          const isKata = KATAKANA.some((x) => x.char === k.char);
          items.push(mapKana(k, isKata ? 'คาตาคานะ' : 'ฮิรางานะ'));
        }
      }
      for (const kj of lesson.kanjiItems) {
        if (!seen.has(kj.char)) {
          seen.add(kj.char);
          items.push(mapKanji(kj));
        }
      }
    }
    return items.length ? items : HIRAGANA.slice(0, 5).map((k) => mapKana(k, 'ฮิรางานะ'));
  }
  const src = rowFilter && rowFilter !== 'all' ? HIRAGANA.filter((k) => k.row === rowFilter) : HIRAGANA;
  return (src.length ? src : HIRAGANA).map((k) => mapKana(k, 'ฮิรางานะ'));
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function refillFreeWriteQueue(avoidChar = null) {
  const pool = getFreeWritePoolItems(freeWrite.pool, freeWrite.rowFilter);
  const nextBatch = freeWrite.order === 'sequential' ? [...pool] : shuffleArray(pool);
  if (freeWrite.order === 'shuffle' && avoidChar && nextBatch.length > 1 && nextBatch[0].char === avoidChar) {
    const swapIdx = 1 + Math.floor(Math.random() * (nextBatch.length - 1));
    [nextBatch[0], nextBatch[swapIdx]] = [nextBatch[swapIdx], nextBatch[0]];
  }
  freeWrite.queue = nextBatch;
}

function ensureFreeWriteReady() {
  if (!freeWrite.current) {
    if (!freeWrite.queue.length) refillFreeWriteQueue(null);
    freeWrite.current = freeWrite.queue.shift();
  }
  if (!freeWrite.queue.length) {
    refillFreeWriteQueue(freeWrite.current?.char || null);
  }
  return freeWrite.current;
}

function resetFreeWriteQueue(newPool, newOrder, newRowFilter) {
  freeWriteRunId += 1;
  clearTimeout(freeWriteTimer);
  freeWrite.advancing = false;
  freeWrite.dictationRevealed = false;
  if (newPool) {
    freeWrite.pool = newPool;
    if (newPool !== 'hiragana' && newPool !== 'katakana') {
      freeWrite.rowFilter = 'all';
    }
  }
  if (newOrder) freeWrite.order = newOrder;
  if (newRowFilter !== undefined && newRowFilter !== null) freeWrite.rowFilter = newRowFilter;
  freeWrite.queue = [];
  freeWrite.current = null;
  ensureFreeWriteReady();
  freeWrite.statusText = freeWrite.dictationMode
    ? '🎧 โหมดฟังเสียงแล้วเขียน: ฟังเสียงแล้วลองเขียนตัวที่ได้ยินลงกระดานเลยครับ!'
    : `พร้อมฝึกแล้ว! ลองเขียนตัว 「${freeWrite.current.char}」 (${freeWrite.current.th}) ได้เลย`;
  freeWrite.statusKind = 'idle';
}

function getFreeWriteOpacity(level) {
  if (level === 'clear') return 0.24;
  if (level === 'hidden') return 0;
  return 0.12;
}

// Timer state
let timerInterval = null;
let timerSeconds = 0;
let timerRunning = false;
let activeCanvas = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

function daysUntilTrip() {
  const target = new Date(`${state.settings.tripDate || '2027-12-15'}T00:00:00`);
  const now = new Date();
  const diff = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

const THEME_CYCLE = ['light', 'dark', 'miku', 'ado'];
const THEME_META = {
  light: { icon: '☀️', label: 'สว่าง', color: '#C83E37' },
  dark: { icon: '🌙', label: 'มืด', color: '#12151C' },
  miku: { icon: '🩵', label: 'Miku Teal', color: '#08171B' },
  ado: { icon: '🌹', label: 'Ado Blue Rose', color: '#090C18' },
};

function applyTheme() {
  const raw = state.settings.theme;
  const theme = THEME_META[raw] ? raw : 'light';
  document.documentElement.setAttribute('data-theme', theme);
  const meta = THEME_META[theme];
  const sBtn = document.getElementById('toggle-theme-side');
  const mBtn = document.getElementById('toggle-theme-mobile');
  if (sBtn) sBtn.textContent = meta.icon;
  if (mBtn) mBtn.textContent = meta.icon;
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) themeColorMeta.setAttribute('content', meta.color);
  if (activeCanvas) activeCanvas.render();
}

function setOshiTheme(themeName) {
  if (!THEME_META[themeName]) return;
  state.settings.theme = themeName;
  applyTheme();
  persistAndSync();
  showToast(`🎨 เปลี่ยนเป็นธีม ${THEME_META[themeName].icon} ${THEME_META[themeName].label} แล้ว!`);
  if (currentView === 'today' || currentView === 'oshi' || currentView === 'sync') {
    render();
  }
}

function updateRomajiButtons() {
  const on = state.settings.showRomaji !== false;
  const sBtn = document.getElementById('toggle-romaji-side');
  const mBtn = document.getElementById('toggle-romaji-mobile');
  if (sBtn) sBtn.textContent = on ? 'Romaji: เปิด' : 'Romaji: ปิด';
  if (mBtn) {
    mBtn.style.borderColor = on ? 'var(--accent)' : 'var(--border)';
    mBtn.style.color = on ? 'var(--accent)' : 'var(--muted)';
  }
}

function updateChromeStats() {
  const cd = document.getElementById('side-countdown');
  const st = document.getElementById('side-streak');
  const badge = document.getElementById('nav-due-badge');
  if (cd) cd.textContent = `${daysUntilTrip()} วัน`;
  if (st) st.textContent = `${computeStreak(state.studyLog)} วัน 🔥`;

  const maxLearned = Math.max(state.currentDay, ...(state.completedDays || [1]));
  const items = getSrsItemsUpToDay(maxLearned);
  const stats = getSrsStats(items, state.srs);
  if (badge) badge.textContent = String(stats.dueCount);
}

async function persistAndSync() {
  state = await syncManager.pushState(state);
  updateChromeStats();
}

function logStudyMinutes(mins = 5) {
  const key = getTodayDateKey();
  state.studyLog[key] = (Number(state.studyLog[key]) || 0) + mins;
}

function setView(viewName) {
  if (currentView === 'freewrite' && viewName !== 'freewrite' && freeWrite.unsyncedCount > 0) {
    freeWrite.unsyncedCount = 0;
    persistAndSync();
  }
  clearTimeout(writingAdvanceTimer);
  clearTimeout(freeWriteTimer);
  freeWriteRunId += 1;
  freeWrite.advancing = false;
  stopSpeaking();
  currentView = viewName;
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function formatTimer(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function toggleTimer() {
  if (timerRunning) {
    clearInterval(timerInterval);
    timerRunning = false;
  } else {
    timerRunning = true;
    timerInterval = setInterval(() => {
      timerSeconds += 1;
      const el = document.getElementById('session-timer-val');
      if (el) el.textContent = formatTimer(timerSeconds);
      if (timerSeconds > 0 && timerSeconds % 60 === 0) {
        logStudyMinutes(1);
        persistAndSync();
      }
    }, 1000);
  }
  const btn = document.getElementById('timer-toggle-btn');
  if (btn) btn.textContent = timerRunning ? 'พัก' : 'เริ่มจับเวลา';
}

// Reusable Vocaloid / Hatsune Miku song vocabulary card
function renderVocaloidCard(v, { showRomaji = true, recallMode = false, revealed = false, revealAttr = 'data-voc-reveal' } = {}) {
  const isMasked = recallMode && !revealed;
  const ytUrl = getVocaloidYoutubeUrl(v);
  const videoId = getVocaloidVideoId(v);
  const itemKey = normalizeVocaloidItemId(v.id);
  const tsInfo = getEffectiveSongTimestamp(itemKey);
  const tsLabel = tsInfo.seconds !== null ? formatTimestamp(tsInfo.seconds) : '';
  const watchUrl = videoId ? buildYoutubeWatchUrl(videoId, tsInfo.seconds) : ytUrl;
  const isPlayingHere = Boolean(videoId && activeSongItemId === itemKey && activeSongVideoId === videoId);
  const playBtnLabel = isPlayingHere
    ? tsLabel
      ? `⏹ ปิดเพลง (${tsLabel})`
      : '⏹ ปิดเพลงในแอป'
    : tsLabel
    ? `▶ ฟังช็อตนี้ (${tsLabel})`
    : '▶ เล่นเพลงในแอป';
  const isAdo = v.artistGroup === 'ado' || String(v.singer || '').toLowerCase() === 'ado';
  return `
    <article class="vocaloid-card ${isAdo ? 'ado-card' : ''}">
      <div class="vocaloid-song-bar">
        <div class="vocaloid-song-meta">
          <span class="pill ${isAdo ? 'ado' : 'miku'}">${isAdo ? '🌹' : '🎵'} ${escapeHtml(v.song)}</span>
          <span class="muted" style="font-size:12px;">${escapeHtml(v.singer)} • ${escapeHtml(v.producer)}</span>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          <span class="pill indigo" style="font-size:11px;padding:2px 8px;">${escapeHtml(v.level)}</span>
          <span class="pill" style="font-size:11px;padding:2px 8px;">${escapeHtml(v.mood)}</span>
        </div>
      </div>

      <div class="vocaloid-word-row">
        <div style="flex:1;min-width:160px;">
          <div class="vocaloid-word jp">${escapeHtml(v.word)}</div>
          <div class="muted jp" style="font-size:13px;">${escapeHtml(v.kana)} ${showRomaji ? `• ${escapeHtml(v.romaji)}` : ''}</div>
          ${
            isMasked
              ? `<button class="vocaloid-reveal-btn" ${revealAttr}="${escapeHtml(v.id)}" data-reveal-speak="${escapeHtml(v.word)}">
                  🧠 ลองนึกคำแปลก่อน — แตะเพื่อเปิดเฉลย + ฟังเสียง
                </button>`
              : `<div class="vocaloid-meaning">แปลว่า: <strong>${escapeHtml(v.th)}</strong></div>`
          }
        </div>
        <button class="speak-btn" data-speak="${escapeHtml(v.word)}" title="ฟังเสียงคำศัพท์">🔊 ฟังคำ</button>
      </div>

      <div class="vocaloid-hook-box">
        <div style="flex:1;">
          <div class="vocaloid-hook-label">✨ ท่อนจำจากเพลง</div>
          <div class="jp vocaloid-hook-jp">「${escapeHtml(v.hookJp)}」</div>
          <div class="muted jp" style="font-size:12.5px;">${escapeHtml(v.hookKana)} ${showRomaji ? `• ${escapeHtml(v.hookRomaji)}` : ''}</div>
          ${
            isMasked
              ? `<div class="muted" style="font-size:12.5px;margin-top:3px;"><em>(แตะเปิดเฉลยด้านบนเพื่อดูคำแปลท่อนเพลง)</em></div>`
              : `<div style="font-size:13.5px;margin-top:3px;">${escapeHtml(v.hookTh)}</div>`
          }
        </div>
        <button class="speak-btn" data-speak="${escapeHtml(v.hookJp)}" title="ฟังเสียงท่อนเพลง">🔊 ฟังท่อน</button>
      </div>

      ${!isMasked && v.tip ? `<div class="vocaloid-tip">💡 ${escapeHtml(v.tip)}</div>` : ''}

      <div class="vocaloid-card-actions">
        ${
          videoId
            ? `<span class="muted" style="font-size:11.5px;" data-clip-status-for="${escapeHtml(itemKey)}">${tsLabel ? `🎯 มีช็อตท่อนนี้พร้อมเล่น (${tsLabel})` : 'ฟังในแอป + กด 📌 จำช็อตคำนี้ได้'}</span>
               <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                 <button
                   type="button"
                   class="yt-inapp-btn ${isPlayingHere ? 'playing' : ''}"
                   data-play-yt-id="${escapeHtml(videoId)}"
                   data-play-item-id="${escapeHtml(itemKey)}"
                   data-play-word="${escapeHtml(v.word)}"
                   data-play-yt-title="${escapeHtml(v.song)}"
                   data-play-yt-url="${escapeHtml(watchUrl)}"
                   title="เปิดฟังเพลง ${escapeHtml(v.song)} ในแอป"
                 >${playBtnLabel}</button>
                 <a class="yt-song-link" style="padding:4px 9px;" href="${escapeHtml(watchUrl)}" target="_blank" rel="noopener noreferrer" data-yt-song-link="1" data-yt-item-id="${escapeHtml(itemKey)}" data-yt-video-id="${escapeHtml(videoId)}" title="เปิดเพลง ${escapeHtml(v.song)} บน YouTube">↗ YT</a>
               </div>`
            : `<span class="muted" style="font-size:11.5px;">เปิดฟังต้นฉบับใน YouTube</span>
               <a class="yt-song-link" href="${escapeHtml(ytUrl)}" target="_blank" rel="noopener noreferrer" data-yt-song-link="1" title="เปิดฟังเพลง ${escapeHtml(v.song)} บน YouTube">
                 ▶ ฟังบน YouTube
               </a>`
        }
      </div>
    </article>
  `;
}

// ==========================================
// VIEW 1: TODAY'S DAILY ROUTINE
// ==========================================
function renderTodayView() {
  const musicMode = state.settings.musicMode || 'mix';
  const lesson = getDayLesson(state.currentDay, musicMode);
  const checks = state.dailyChecks[lesson.day] || {};
  const isCompleted = state.completedDays.includes(lesson.day);
  const mode = state.settings.dailyMode || 'standard';
  const totalMins = lesson.blocks.reduce(
    (sum, b) => sum + (mode === 'express' ? b.expressMin : b.standardMin),
    0
  );
  const showRomaji = state.settings.showRomaji !== false;
  const pct = Math.round((state.completedDays.length / 360) * 100);
  const todayLoggedMins = Number((state.studyLog || {})[getTodayDateKey()] || 0);
  const maxLearned = Math.max(state.currentDay, ...(state.completedDays || [1]));
  const srsStats = getSrsStats(getSrsItemsUpToDay(maxLearned), state.srs);
  const doneBlocks = lesson.blocks.filter((b) => Boolean(checks[b.id])).length;
  const oshi = computeOshiProfile(state, computeStreak(state.studyLog));
  const curTheme = state.settings.theme || 'light';

  return `
    <div class="oshi-mini-banner">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span style="font-size:22px;">${oshi.rank.icon}</span>
        <div>
          <div style="font-weight:700;font-size:13.5px;">แรงก์โอชิ: ${escapeHtml(oshi.rank.title)} <span class="muted" style="font-weight:500;">(${oshi.xp} XP • เหรียญ ${oshi.unlockedCount}/${oshi.badges.length})</span></div>
          <div class="muted" style="font-size:12px;">ฟังทายคำจากช็อตเพลง • แกะท่อนฮุก Miku × Ado • เก็บบัตรคอนเสิร์ต</div>
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="music-mode-pill ${curTheme === 'miku' ? 'active' : ''}" data-quick-theme="miku" title="เปิดธีม Hatsune Miku">🩵 ธีม Miku</button>
        <button type="button" class="music-mode-pill ${curTheme === 'ado' ? 'active ado-mode' : ''}" data-quick-theme="ado" title="เปิดธีม Ado กุหลาบน้ำเงิน">🌹 ธีม Ado</button>
        <button type="button" class="btn small miku" data-view-jump="oshi">🎤 สตูดิโอ Miku×Ado</button>
      </div>
    </div>

    <section class="hero-card">
      <div class="hero-top">
        <div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
            <span class="pill">Day ${lesson.day} / 360 • สัปดาห์ ${lesson.week} (เดือน ${lesson.month})</span>
            <span class="pill indigo">${escapeHtml(lesson.phase.level)}</span>
            ${lesson.isReviewDay ? '<span class="pill amber">วันทบทวนประจำสัปดาห์</span>' : ''}
            ${isCompleted ? '<span class="pill matcha">✓ เรียนจบวันแล้ว</span>' : ''}
          </div>
          <h1>${escapeHtml(lesson.title)}</h1>
          <div class="muted">${escapeHtml(lesson.subtitle)}</div>
        </div>
        <div style="text-align:right;">
          <div class="muted" style="font-size:12px;">ความคืบหน้ารวม ${state.completedDays.length}/360 วัน (${pct}%)</div>
          <div class="progress-track" style="width:170px;margin:6px 0 0 auto;">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
        </div>
      </div>

      ${
        lesson.milestone
          ? `<div class="tip-box" style="margin-top:12px;border-left-color:var(--matcha);background:var(--matcha-soft);">
              🏆 <strong>หมุดหมายสำคัญวันนี้:</strong> ${escapeHtml(lesson.milestone)}
            </div>`
          : ''
      }

      <div class="day-controls">
        <div class="day-nav-group">
          <button class="ghost-btn small" id="prev-day-btn" ${lesson.day <= 1 ? 'disabled' : ''}>◀ วันก่อน</button>
          <button class="ghost-btn small" id="jump-today-map">เลือกวัน</button>
          <button class="ghost-btn small" id="next-day-btn" ${lesson.day >= 360 ? 'disabled' : ''}>วันถัดไป ▶</button>
        </div>

        <div class="day-nav-group">
          <button class="ghost-btn small ${mode === 'standard' ? 'active' : ''}" data-mode="standard">ปกติ (~${lesson.blocks.reduce((s, b) => s + b.standardMin, 0)} นาที)</button>
          <button class="ghost-btn small ${mode === 'express' ? 'active' : ''}" data-mode="express">วันยุ่ง (~${lesson.blocks.reduce((s, b) => s + b.expressMin, 0)} นาที)</button>
        </div>

        <div class="timer-box">
          <span class="timer-display" id="session-timer-val">${formatTimer(timerSeconds)}</span>
          <button class="btn small" id="timer-toggle-btn">${timerRunning ? 'พัก' : 'เริ่มจับเวลา'}</button>
          <button class="ghost-btn small" id="timer-reset-btn" title="รีเซ็ตเวลา">↺</button>
        </div>
      </div>
    </section>

    <!-- 5 Realistic Daily Study Blocks -->
    <section class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <div>
          <h2 style="margin:0;">⏱️ แผนฝึกวันนี้ (~${totalMins} นาที • เสร็จแล้ว ${doneBlocks}/${lesson.blocks.length})</h2>
          <div class="muted" style="font-size:12.5px;margin-top:2px;">เวลาที่บันทึกจริงวันนี้: <strong>${todayLoggedMins} นาที</strong> (กด "เริ่มจับเวลา" ด้านบนเพื่อเก็บเวลาจริงทุกนาที!)</div>
        </div>
        <button class="btn small matcha" id="complete-day-btn">
          ${isCompleted ? '✓ บันทึกจบวันแล้ว (ไปวันถัดไป →)' : '✓ ทำครบแล้ว จบวันนี้!'}
        </button>
      </div>
      <div class="checklist">
        ${lesson.blocks
          .map((b) => {
            const done = Boolean(checks[b.id]);
            const mins = mode === 'express' ? b.expressMin : b.standardMin;
            const extraTag = b.id === 'srs' ? ` • รอทบทวน ${srsStats.dueCount} ใบ` : '';
            return `
              <div class="check-item ${done ? 'done' : ''}">
                <label class="check-item-main">
                  <input type="checkbox" data-block-check="${b.id}" ${done ? 'checked' : ''} />
                  <div>
                    <div style="font-weight:600;font-size:14px;">${escapeHtml(b.name)} <span class="muted">(${mins} นาที${extraTag})</span></div>
                    <div class="muted" style="font-size:12.5px;">${escapeHtml(b.desc)}</div>
                  </div>
                </label>
                ${
                  b.actionView
                    ? `<button class="ghost-btn small check-jump-btn" data-view-jump="${b.actionView}">${escapeHtml(b.actionLabel)}</button>`
                    : b.actionAnchor
                      ? `<button class="ghost-btn small check-jump-btn" data-scroll-anchor="${b.actionAnchor}">${escapeHtml(b.actionLabel)}</button>`
                      : ''
                }
              </div>
            `;
          })
          .join('')}
      </div>
      <div class="tip-box">💡 <strong>ทิปส์ประจำวัน:</strong> ${escapeHtml(lesson.focusTip)}</div>
    </section>

    ${
      lesson.kanaItems.length > 0
        ? `
      <section class="card">
        <h2>🔤 ตัวอักษรประจำวัน (แตะเพื่อฟังเสียง)</h2>
        <div class="kana-grid">
          ${lesson.kanaItems
            .map(
              (k) => `
            <div class="kana-card" data-speak="${escapeHtml(k.char)}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="kana-big jp">${escapeHtml(k.char)}</span>
                <span class="pill">${escapeHtml(k.th)} ${showRomaji ? `(${escapeHtml(k.romaji)})` : ''}</span>
              </div>
              <div style="font-size:13px;">${escapeHtml(k.mnemonic)}</div>
              <div class="muted" style="font-size:12.5px;">ตัวอย่าง: <strong class="jp">${escapeHtml(k.example.jp)}</strong> ${showRomaji ? `(${escapeHtml(k.example.romaji)})` : ''} = ${escapeHtml(k.example.th)}</div>
            </div>
          `
            )
            .join('')}
        </div>

        <div style="margin-top:18px;padding-top:16px;border-top:1px solid var(--border);" id="today-writing-section">
          ${(() => {
            const drill = ensureWritingDrill(lesson);
            const items = lesson.kanaItems;
            const totalReps = items.length * drill.totalRounds;
            const doneReps = drill.finished
              ? totalReps
              : (drill.round - 1) * items.length + drill.index;
            const drillPct = Math.round((doneReps / Math.max(1, totalReps)) * 100);
            const cur = items[Math.min(drill.index, items.length - 1)];

            if (drill.finished) {
              return `
                <div style="text-align:center;padding:24px 16px;background:var(--matcha-soft);border:1.5px solid var(--matcha);border-radius:16px;">
                  <div style="font-size:40px;">🎉</div>
                  <h3 style="color:var(--matcha);margin:6px 0;">สุดยอด! ฝึกคัดครบ ${drill.totalRounds} รอบ (${totalReps} ครั้ง) แล้ว!</h3>
                  <p class="muted" style="margin:0 0 14px;">ติ๊กเช็กบทเรียนหลักให้แล้ว — พร้อมลุยแบบทดสอบถัดไปได้เลยครับ</p>
                  <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
                    <button class="btn matcha" id="go-next-quiz-btn">🎯 ไปทำแบบทดสอบถัดไปเลย →</button>
                    <button class="ghost-btn small" id="restart-writing-drill-btn">🔄 ฝึกคัดอีกรอบ</button>
                  </div>
                </div>
              `;
            }

            return `
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                <h3 style="margin:0;">✍️ ฝึกคัดตัวอักษรวันนี้ (เขียนถูกแล้วเปลี่ยนตัวอัตโนมัติ!)</h3>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                  <span class="pill">รอบที่ ${drill.round} / ${drill.totalRounds}</span>
                  <span class="pill indigo">${doneReps}/${totalReps} ครั้ง (${drillPct}%)</span>
                  <select id="drill-rounds-select" class="select" style="width:auto;padding:4px 8px;font-size:12.5px;">
                    <option value="2" ${drill.totalRounds === 2 ? 'selected' : ''}>วน 2 รอบ</option>
                    <option value="3" ${drill.totalRounds === 3 ? 'selected' : ''}>วน 3 รอบ (แนะนำ)</option>
                    <option value="5" ${drill.totalRounds === 5 ? 'selected' : ''}>วน 5 รอบ (จำแม่นสุด)</option>
                  </select>
                </div>
              </div>
              <div class="progress-track" style="margin:8px 0 4px;">
                <div class="progress-fill" style="width:${drillPct}%;background:var(--matcha);"></div>
              </div>
              <div class="muted" style="font-size:12.5px;">${escapeHtml(getRoundLabel(drill.round))}</div>

              <div class="drill-pill-row" id="today-canvas-picker">
                ${items
                  .map((k, i) => {
                    const cls = i < drill.index ? 'done' : i === drill.index ? 'active' : '';
                    return `<button class="drill-char-pill jp ${cls}" data-drill-jump="${i}">${i < drill.index ? '✓ ' : ''}${escapeHtml(k.char)}</button>`;
                  })
                  .join('')}
              </div>

              <div id="writing-status-banner" class="writing-status ${drill.statusKind === 'pass' ? 'pass' : drill.statusKind === 'warn' ? 'warn' : ''}">
                ${escapeHtml(drill.statusText)}
              </div>

              <div class="canvas-wrap">
                <canvas id="today-writing-canvas" class="practice-canvas ${drill.statusKind === 'pass' ? 'pass' : ''}"></canvas>
                <div style="display:flex;flex-direction:column;gap:8px;flex:1;min-width:200px;">
                  <div style="padding:10px 12px;background:var(--surface-soft);border-radius:12px;border:1px solid var(--border);">
                    <div style="font-size:13px;" class="muted">ตัวที่กำลังคัด (${drill.index + 1}/${items.length}):</div>
                    <div style="display:flex;align-items:baseline;gap:8px;margin:2px 0;">
                      <strong class="jp" style="font-size:30px;color:var(--accent);">${escapeHtml(cur.char)}</strong>
                      <strong style="font-size:16px;">${escapeHtml(cur.th)} ${showRomaji ? `(${escapeHtml(cur.romaji)})` : ''}</strong>
                    </div>
                    <div style="font-size:12.5px;" class="muted">💡 ${escapeHtml(cur.mnemonic)}</div>
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:6px;">
                    <button class="btn small matcha" id="canvas-check-btn">✓ ตรวจลายมือ</button>
                    <button class="btn small indigo" id="canvas-speak-btn">🔊 ฟังเสียง</button>
                    <button class="ghost-btn small" id="canvas-undo-btn">↩ ย้อน 1 เส้น</button>
                    <button class="ghost-btn small" id="canvas-clear-btn">🗑️ ล้าง</button>
                    <button class="ghost-btn small" id="canvas-guide-btn">👁️ ซ่อน/แสดงรอย</button>
                    <button class="ghost-btn small" id="canvas-skip-btn">ข้ามตัวนี้ →</button>
                  </div>
                </div>
              </div>
            `;
          })()}
        </div>

        ${
          lesson.dakutenNotes.length > 0
            ? `
          <div style="margin-top:16px;">
            <h3>✨ สรุปเสียงก้อง (Dakuten) และเสียงควบกล้ำ</h3>
            <div class="vocab-list">
              ${lesson.dakutenNotes
                .map(
                  (d) => `
                <div class="vocab-item">
                  <div>
                    <div class="jp" style="font-weight:700;font-size:16px;">${escapeHtml(d.group)}</div>
                    <div class="muted" style="font-size:12.5px;">${escapeHtml(d.th)} • ${escapeHtml(d.rule)}</div>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>`
            : ''
        }
      </section>
    `
        : ''
    }

    ${
      lesson.grammarItem
        ? `
      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h2 style="margin:0;">📘 ไวยากรณ์หลัก: ${escapeHtml(lesson.grammarItem.title)}</h2>
          <span class="pill indigo">JLPT ${escapeHtml(lesson.grammarItem.level)}</span>
        </div>
        <div class="formula-box jp">${escapeHtml(lesson.grammarItem.formula)}</div>
        <p style="margin:8px 0 12px;">${escapeHtml(lesson.grammarItem.explanation)}</p>
        <div class="tip-box">✈️ <strong>เอาไปใช้ตอนเที่ยว:</strong> ${escapeHtml(lesson.grammarItem.travelTip)}</div>
        <h3>ตัวอย่างประโยคจริง</h3>
        ${lesson.grammarItem.examples
          .map(
            (ex) => `
          <div class="sentence-row">
            <div>
              <div class="jp" style="font-size:17px;font-weight:700;">${escapeHtml(ex.jp)}</div>
              <div class="muted jp" style="font-size:13px;">${escapeHtml(ex.kana)} ${showRomaji ? `• ${escapeHtml(ex.romaji)}` : ''}</div>
              <div style="font-size:14px;margin-top:2px;">${escapeHtml(ex.th)}</div>
            </div>
            <button class="speak-btn" data-speak="${escapeHtml(ex.jp)}">🔊 ฟัง</button>
          </div>
        `
          )
          .join('')}
      </section>
    `
        : ''
    }

    ${
      lesson.travelItem
        ? `
      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <h2 style="margin:0;">${lesson.travelItem.icon} บทสนทนาเที่ยวญี่ปุ่น: ${escapeHtml(lesson.travelItem.title)}</h2>
          <button class="btn small indigo" id="play-today-dialogue">▶ ฟังบทสนทนาทั้งชุด</button>
        </div>
        <div class="tip-box">💡 ${escapeHtml(lesson.travelItem.tip)}</div>
        ${lesson.travelItem.dialogues
          .map(
            (d) => `
          <div class="dialogue-row ${d.role}">
            <div>
              <span class="pill ${d.role === 'staff' ? 'indigo' : 'matcha'}" style="margin-bottom:6px;">
                ${d.role === 'staff' ? '🗣️ ' : '🙋 '}${escapeHtml(d.label)}
              </span>
              <div class="jp" style="font-size:17px;font-weight:700;">${escapeHtml(d.jp)}</div>
              <div class="muted jp" style="font-size:13px;">${escapeHtml(d.kana)} ${showRomaji ? `• ${escapeHtml(d.romaji)}` : ''}</div>
              <div style="margin-top:3px;">${escapeHtml(d.th)}</div>
            </div>
            <button class="speak-btn" data-speak="${escapeHtml(d.jp)}">🔊</button>
          </div>
        `
          )
          .join('')}
      </section>
    `
        : ''
    }

    ${
      lesson.kanjiItems.length > 0
        ? `
      <section class="card" id="today-kanji-section">
        <h2>🀄 คันจิประจำวัน (${lesson.kanjiItems.length} ตัว)</h2>
        <div class="kanji-grid">
          ${lesson.kanjiItems
            .map(
              (k) => `
            <div class="kanji-card">
              <div class="kanji-head">
                <div class="kanji-char jp">${escapeHtml(k.char)}</div>
                <div style="flex:1;">
                  <div style="font-weight:700;font-size:16px;">${escapeHtml(k.th)}</div>
                  <div class="muted" style="font-size:12px;">${escapeHtml(k.level)} • ${escapeHtml(k.tag)}</div>
                  <div class="muted jp" style="font-size:12px;">On: ${escapeHtml(k.on)} | Kun: ${escapeHtml(k.kun)}</div>
                </div>
                <button class="ghost-btn small" style="padding:4px 8px;font-size:11.5px;" data-kanji-write="${escapeHtml(k.char)}" title="ฝึกคัดคันจิตัวนี้">✍️ คัด</button>
              </div>
              <div style="font-size:13px;display:flex;flex-direction:column;gap:4px;">
                ${k.words
                  .map(
                    (w) => `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <span class="jp">${escapeHtml(w)}</span>
                    <button class="speak-btn" style="padding:2px 7px;font-size:11.5px;" data-speak="${escapeHtml(w.split(' ')[0])}">🔊</button>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    `
        : ''
    }

    ${
      lesson.vocabItems.length > 0
        ? `
      <section class="card" id="today-vocab-section">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <h2 style="margin:0;">📝 คำศัพท์ประจำวัน (${lesson.vocabItems.length} คำ)</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="ghost-btn small ${vocabRecallMode ? 'active' : ''}" id="toggle-vocab-recall">
              ${vocabRecallMode ? '🧠 โหมดปิดคำแปล: เปิดอยู่' : '🧠 ปิดคำแปลทดสอบจำ'}
            </button>
            ${vocabRecallMode ? '<button class="ghost-btn small" id="reset-vocab-recall">🔄 ซ่อนใหม่</button>' : ''}
          </div>
        </div>
        <div class="vocab-list">
          ${lesson.vocabItems
            .map((v) => {
              const rKey = `${lesson.day}_${v.id}`;
              const isMasked = vocabRecallMode && !vocabRevealed.has(rKey);
              return `
            <div class="vocab-item">
              <div style="flex:1;">
                <div class="jp" style="font-weight:700;font-size:16.5px;">${escapeHtml(v.jp)}</div>
                <div class="muted jp" style="font-size:12.5px;">${escapeHtml(v.kana)} ${showRomaji ? `(${escapeHtml(v.romaji)})` : ''}</div>
                ${
                  isMasked
                    ? `<button class="vocab-mask-btn" data-vocab-reveal="${escapeHtml(rKey)}" data-reveal-speak="${escapeHtml(v.jp)}">👁️ แตะเพื่อเปิดคำแปล + ฟังเสียง</button>`
                    : `<div style="font-size:13.5px;margin-top:2px;">${escapeHtml(v.th)}</div>`
                }
              </div>
              <button class="speak-btn" data-speak="${escapeHtml(v.jp)}">🔊</button>
            </div>
          `;
            })
            .join('')}
        </div>
      </section>
    `
        : ''
    }

    <!-- Daily Vocaloid / Hatsune Miku Song Vocabulary & Memorable Phrases -->
    ${
      lesson.vocaloidItems && lesson.vocaloidItems.length > 0
        ? `
      <section class="card vocaloid-section" id="vocaloid-section">
        <div class="vocaloid-header">
          <div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:4px;">
              <span class="pill miku">🎤 Vocaloid × Ado Daily</span>
              <span class="pill" style="font-size:11.5px;">${lesson.vocaloidItems.length} คำ + ช็อตเพลงจริง</span>
              ${checks.vocaloid ? '<span class="pill matcha">✓ ฝึกวันนี้แล้ว</span>' : ''}
            </div>
            <h2 style="margin:0;">🎵 ศัพท์ &amp; ท่อนจำจากเพลง Vocaloid × Ado ประจำวัน</h2>
            <div class="muted" style="font-size:13px;margin-top:2px;">เลือกสลับได้ทันทีว่าจะเรียนแบบผสมทั้งคู่, Vocaloid ล้วน หรือ Ado ล้วน!</div>
            <div class="music-mode-bar" style="margin-top:8px;">
              <button type="button" class="music-mode-pill ${musicMode === 'mix' ? 'active' : ''}" data-music-mode="mix">🩵🌹 ผสม Vocaloid × Ado</button>
              <button type="button" class="music-mode-pill ${musicMode === 'vocaloid' ? 'active' : ''}" data-music-mode="vocaloid">🩵 Vocaloid ล้วน</button>
              <button type="button" class="music-mode-pill ${musicMode === 'ado' ? 'active ado-mode' : ''}" data-music-mode="ado">🌹 Ado ล้วน</button>
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <button class="btn small miku" id="play-vocaloid-hooks-btn">▶ ฟังท่อนจำทั้งหมด</button>
            <button class="ghost-btn small ${vocaloidRecallMode ? 'active' : ''}" id="toggle-vocaloid-recall">
              ${vocaloidRecallMode ? '🧠 ทายความหมาย: เปิด' : '🧠 ปิดคำแปลทายความหมาย'}
            </button>
            <button class="ghost-btn small" id="open-vocaloid-library-btn">📚 คลังเพลง (${VOCALOID_VOCAB.length} คำ)</button>
          </div>
        </div>

        <div class="vocaloid-grid">
          ${lesson.vocaloidItems
            .map((v) =>
              renderVocaloidCard(v, {
                showRomaji,
                recallMode: vocaloidRecallMode,
                revealed: vocaloidRevealed.has(`${lesson.day}_${v.id}`),
                revealAttr: 'data-voc-reveal',
              })
            )
            .join('')}
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:14px;padding-top:12px;border-top:1px dashed var(--border);">
          <span class="muted" style="font-size:12.5px;">💡 ศัพท์เพลง Miku วันนี้ถูกเพิ่มเข้ากองแฟลชการ์ด SRS (หมวด 🎤 Vocaloid) ให้อัตโนมัติแล้ว!</span>
          <button class="btn small ${checks.vocaloid ? 'matcha' : 'miku'}" id="mark-vocaloid-done-btn">
            ${checks.vocaloid ? '✓ ท่องจำศัพท์เพลงวันนี้แล้ว!' : '✓ ท่องจำศัพท์เพลง Miku วันนี้ครบแล้ว!'}
          </button>
        </div>
      </section>
    `
        : ''
    }

    <!-- Listening & Shadowing Studio -->
    <section class="card" id="shadowing-section">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h2 style="margin:0;">🎧 สตูดิโอฝึกฟัง &amp; พูดตาม (Shadowing)</h2>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <select id="speech-rate-select" class="select" style="width:auto;padding:6px 10px;">
            <option value="0.7" ${state.settings.speechRate === 0.7 ? 'selected' : ''}>0.7x ช้ามาก</option>
            <option value="0.85" ${state.settings.speechRate === 0.85 ? 'selected' : ''}>0.85x แนะนำ</option>
            <option value="1" ${state.settings.speechRate === 1 ? 'selected' : ''}>1.0x ปกติ</option>
            <option value="1.15" ${state.settings.speechRate === 1.15 ? 'selected' : ''}>1.15x สปีดจริง</option>
          </select>
          <select id="audio-engine-select" class="select" style="width:auto;padding:6px 10px;" title="เลือกแหล่งเสียงอ่านภาษาญี่ปุ่น">
            <option value="auto" ${(state.settings.audioEngine || 'auto') === 'auto' ? 'selected' : ''}>เสียง: อัตโนมัติ</option>
            <option value="online" ${state.settings.audioEngine === 'online' ? 'selected' : ''}>เสียง: ออนไลน์ (แนะนำบนคอม)</option>
            <option value="native" ${state.settings.audioEngine === 'native' ? 'selected' : ''}>เสียง: ในเครื่อง</option>
          </select>
          <button class="ghost-btn small" id="stop-audio-btn">⏹ หยุด</button>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <button class="btn small indigo" id="play-shadow-slow-btn">🐢 รอบที่ 1: พูดตามช้าๆ (0.75x)</button>
        <button class="btn small matcha" id="play-shadow-normal-btn">⚡ รอบที่ 2: สปีดจริง (1.0x)</button>
        <button class="ghost-btn small" id="play-shadowing-btn">▶ เล่นตามสปีดที่เลือก</button>
      </div>
      <p class="muted" style="margin-top:0;">วิธีฝึกให้ได้ผลจริง (~5 นาที): ฝึกพูดตามรอบช้า (0.75x) 1 รอบให้ชัดทุกพยางค์ แล้วต่อด้วยรอบปกติ (1.0x) อีก 1 รอบ — รวมท่อนจำจากเพลง Miku วันนี้ให้ด้วยครับ!</p>
      ${lesson.shadowingSentences
        .map(
          (s, idx) => `
        <div class="sentence-row" id="shadow-row-${idx}">
          <div>
            ${s.songBadge ? `<span class="pill miku" style="font-size:11px;padding:2px 8px;margin-bottom:4px;">${escapeHtml(s.songBadge)}</span>` : ''}
            <div class="jp" style="font-size:16.5px;font-weight:700;">${escapeHtml(s.jp)}</div>
            ${showRomaji && s.romaji ? `<div class="muted" style="font-size:12.5px;">${escapeHtml(s.romaji)}</div>` : ''}
            <div style="font-size:13.5px;">${escapeHtml(s.th)}</div>
          </div>
          <button class="speak-btn" data-speak="${escapeHtml(s.jp)}">🔊 ฟัง</button>
        </div>
      `
        )
        .join('')}
    </section>

    <!-- Daily Mini Quiz -->
    <section class="card" id="daily-quiz-section">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h2 style="margin:0;">🎯 แบบทดสอบประจำวัน (${lesson.quiz.length} ข้อ • รวมศัพท์เพลง Miku)</h2>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          ${
            state.quizScores[lesson.day]
              ? `<span class="pill matcha">คะแนนสูงสุด: ${state.quizScores[lesson.day].best}/${state.quizScores[lesson.day].total}</span>`
              : ''
          }
          ${
            lesson.quiz.some((_, i) => quizAnswers[`${lesson.day}_${i}`] !== undefined)
              ? `<button class="ghost-btn small" id="retry-quiz-btn">🔄 ทำควิซใหม่</button>`
              : ''
          }
        </div>
      </div>
      ${lesson.quiz
        .map((q, qIdx) => {
          const picked = quizAnswers[`${lesson.day}_${qIdx}`];
          return `
            <div class="quiz-q">
              ${q.badge ? `<div style="margin-bottom:6px;"><span class="pill miku" style="font-size:11px;padding:2px 8px;">${escapeHtml(q.badge)}</span></div>` : ''}
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <strong class="jp">${qIdx + 1}. ${escapeHtml(q.prompt)}</strong>
                ${q.speak ? `<button class="speak-btn" data-speak="${escapeHtml(q.speak)}">🔊</button>` : ''}
              </div>
              <div class="quiz-options">
                ${q.options
                  .map((opt) => {
                    let cls = '';
                    if (picked !== undefined) {
                      if (opt === q.answer) cls = 'correct';
                      else if (opt === picked) cls = 'wrong';
                    }
                    return `<button class="quiz-opt ${cls}" data-quiz-q="${qIdx}" data-quiz-opt="${escapeHtml(opt)}" ${picked !== undefined ? 'disabled' : ''}>${escapeHtml(opt)}</button>`;
                  })
                  .join('')}
              </div>
              ${
                picked !== undefined
                  ? `<div style="margin-top:8px;font-size:13px;color:${picked === q.answer ? 'var(--matcha)' : 'var(--accent)'};">
                      ${picked === q.answer ? '✓ ถูกต้อง! ' : '✗ ลองจำใหม่นะ: '}${escapeHtml(q.explain)}
                    </div>`
                  : ''
              }
            </div>
          `;
        })
        .join('')}
    </section>

    <!-- Optional Bonus Study Extender -->
    <section class="card bonus-booster-card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <h2 style="margin:0;">⚡ ยังฟิตอยู่? ต่อเวลาฝึกเพิ่มให้ครบ 35–40 นาทีเลย!</h2>
        <span class="pill indigo">กิจกรรมเสริมหลังจบบทเรียนหลัก</span>
      </div>
      <div class="muted" style="font-size:13px;margin-bottom:12px;">เปิดเพลง <strong>STUDY WITH MIKU</strong> Lofi คลอเบาๆ แล้วเลือกโหมดเสริมที่อยากเล่นต่อได้เลยครับ</div>
      <div class="booster-grid">
        <button class="booster-tile" data-view-jump="freewrite">
          <div class="booster-ico">🎮</div>
          <div>
            <div style="font-weight:700;">ฝึกเขียนเล่นๆ 10 ตัว (+5 นาที)</div>
            <div class="muted" style="font-size:12px;">เขียนเพลินๆ พร้อมเสียงอ่าน + โหมดฟังแล้วเขียน</div>
          </div>
        </button>
        <button class="booster-tile" id="booster-vocaloid-lib">
          <div class="booster-ico">🎤</div>
          <div>
            <div style="font-weight:700;">ท่องคลังศัพท์เพลง Miku (+5 นาที)</div>
            <div class="muted" style="font-size:12px;">สำรวจศัพท์ &amp; ท่อนจำจากเพลง Vocaloid ทั้ง ${VOCALOID_VOCAB.length} คำ</div>
          </div>
        </button>
        <button class="booster-tile" data-view-jump="travel">
          <div class="booster-ico">🎭</div>
          <div>
            <div style="font-weight:700;">ซ้อมตอบโต้เที่ยวญี่ปุ่น (+5 นาที)</div>
            <div class="muted" style="font-size:12px;">เปิดโหมดซ่อนคำตอบ ฝึกพูดโต้ตอบเหมือนอยู่ญี่ปุ่นจริง</div>
          </div>
        </button>
      </div>
    </section>
  `;
}

// ==========================================
// VIEW 2: 360-DAY ROADMAP + STUDY HEATMAP
// ==========================================
function renderStudyHeatmapCard() {
  const studyLog = state.studyLog || {};
  const todayKey = getTodayDateKey();
  const totalMinutes = Object.values(studyLog).reduce((sum, m) => sum + Number(m || 0), 0);
  const activeDays = Object.values(studyLog).filter((m) => Number(m || 0) > 0).length;
  const totalFreeWrite = Number(state.freeWriteTotal || 0);
  const streak = computeStreak(studyLog);

  // Build last 84 days (12 weeks) ending today
  const cells = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 83; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const key = `${y}-${m}-${day}`;
    const mins = Number(studyLog[key] || 0);
    let lvl = '';
    if (mins >= 40) lvl = 'l4';
    else if (mins >= 25) lvl = 'l3';
    else if (mins >= 10) lvl = 'l2';
    else if (mins > 0) lvl = 'l1';
    const isToday = key === todayKey ? 'today' : '';
    cells.push(`<div class="hm-cell ${lvl} ${isToday}" title="${key}: ${mins} นาที"></div>`);
  }

  return `
    <section class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <h2 style="margin:0;">📊 สถิติการฝึก &amp; ปฏิทินต่อเนื่อง (12 สัปดาห์ล่าสุด)</h2>
        <span class="pill matcha">ต่อเนื่อง ${streak} วัน 🔥</span>
      </div>
      <div class="stats-row">
        <div class="stat-card"><div class="muted">เรียนจบแล้ว</div><div class="num">${state.completedDays.length}/360</div></div>
        <div class="stat-card"><div class="muted">เวลาฝึกสะสม</div><div class="num" style="color:var(--indigo);">${totalMinutes} นาที</div></div>
        <div class="stat-card"><div class="muted">วันที่เข้ามาฝึก</div><div class="num" style="color:var(--matcha);">${activeDays} วัน</div></div>
        <div class="stat-card"><div class="muted">ฝึกเขียนเล่นๆ</div><div class="num" style="color:var(--amber);">${totalFreeWrite} ตัว</div></div>
      </div>
      <div class="heatmap-wrap">
        <div class="heatmap-grid">${cells.join('')}</div>
      </div>
      <div class="heatmap-legend">
        <span>น้อย</span>
        <span class="hm-cell"></span>
        <span class="hm-cell l1"></span>
        <span class="hm-cell l2"></span>
        <span class="hm-cell l3"></span>
        <span class="hm-cell l4"></span>
        <span>มาก (40+ นาที/วัน)</span>
      </div>
    </section>
  `;
}

function renderRoadmapView() {
  const completedSet = new Set(state.completedDays);
  const milestoneSet = new Set([14, 26, 30, 90, 150, 225, 315, 360]);

  const phasesToShow = roadmapPhaseFilter === 0 ? PHASES : PHASES.filter((p) => p.id === roadmapPhaseFilter);

  return `
    <section class="hero-card">
      <span class="pill">แผนการเรียน 12 เดือน (360 วัน)</span>
      <h1>เส้นทางจาก 0 สู่เที่ยวญี่ปุ่นคล่อง + พื้นฐาน JLPT N5–N4</h1>
      <div class="muted">เรียนวันละ ~28 นาที (หรือวันยุ่ง ~16 นาที) พร้อมศัพท์เพลง Vocaloid / Miku ทุกวัน และโหมดเสริมต่อเวลาได้ถึง 40 นาทีตามใจ กดเลือกวันไหนก็ได้เพื่อเริ่มฝึกทันที</div>
      <div class="filter-bar" style="margin-top:14px;margin-bottom:0;">
        <button class="ghost-btn small ${roadmapPhaseFilter === 0 ? 'active' : ''}" data-phase-filter="0">ทั้ง 6 เฟส</button>
        ${PHASES.map(
          (p) => `<button class="ghost-btn small ${roadmapPhaseFilter === p.id ? 'active' : ''}" data-phase-filter="${p.id}">เฟส ${p.id}</button>`
        ).join('')}
      </div>
    </section>

    ${renderStudyHeatmapCard()}

    ${phasesToShow
      .map((p) => {
        const [start, end] = p.days;
        const total = end - start + 1;
        let doneCount = 0;
        for (let d = start; d <= end; d++) if (completedSet.has(d)) doneCount += 1;
        const pct = Math.round((doneCount / total) * 100);

        const tiles = [];
        for (let d = start; d <= end; d++) {
          const cls = [
            'day-tile',
            d === state.currentDay ? 'current' : '',
            completedSet.has(d) ? 'done' : '',
            milestoneSet.has(d) ? 'milestone' : '',
          ]
            .filter(Boolean)
            .join(' ');
          tiles.push(`<button class="${cls}" data-jump-day="${d}" title="Day ${d}">D${d}</button>`);
        }

        return `
          <section class="card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;">
              <div>
                <span class="pill" style="background:${p.color}1A;color:${p.color};">Day ${start}–${end} • ${escapeHtml(p.level)}</span>
                <h2 style="margin:6px 0 4px;">${escapeHtml(p.name)}</h2>
                <div class="muted">${escapeHtml(p.goal)} • แนะนำวันละ ~${p.recommendedMins} นาที</div>
              </div>
              <strong>${doneCount}/${total} วัน (${pct}%)</strong>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${p.color};"></div></div>
            <div class="day-grid" style="margin-top:12px;">${tiles.join('')}</div>
          </section>
        `;
      })
      .join('')}
  `;
}

// ==========================================
// VIEW 3: SRS FLASHCARDS
// ==========================================
function refreshSrsQueue() {
  const maxLearned = Math.max(state.currentDay, ...(state.completedDays || [1]));
  let all = getSrsItemsUpToDay(maxLearned);
  if (srsFilter !== 'all') {
    all = all.filter((x) => x.type === srsFilter);
  }
  srsQueue = getDueCards(all, state.srs, 25);
  srsFlipped = false;
}

function renderSrsView() {
  const maxLearned = Math.max(state.currentDay, ...(state.completedDays || [1]));
  const all = getSrsItemsUpToDay(maxLearned);
  const stats = getSrsStats(all, state.srs);
  const showRomaji = state.settings.showRomaji !== false;
  const card = srsQueue[0];

  return `
    <section class="hero-card">
      <span class="pill">Spaced Repetition (SM-2)</span>
      <h1>🃏 ทบทวนความจำอัจฉริยะ (SRS Flashcards)</h1>
      <div class="muted">การ์ดทั้งหมดปลดล็อกตามบทเรียนที่คุณเรียนมาถึง Day ${maxLearned} (รวมศัพท์เพลง Vocaloid / Miku ด้วย!) — ระบบจะจัดรอบทบทวนให้ซิงก์กันทั้งคอมและมือถือ</div>
    </section>

    <div class="stats-row">
      <div class="stat-card"><div class="muted">รอทบทวนวันนี้</div><div class="num">${stats.dueCount}</div></div>
      <div class="stat-card"><div class="muted">กำลังจำ</div><div class="num" style="color:var(--indigo);">${stats.learningCount}</div></div>
      <div class="stat-card"><div class="muted">จำแม่นแล้ว (7 วัน+)</div><div class="num" style="color:var(--matcha);">${stats.masteredCount}</div></div>
      <div class="stat-card"><div class="muted">การ์ดที่ปลดล็อก</div><div class="num" style="color:var(--text);">${stats.total}</div></div>
    </div>

    <section class="card">
      <div class="filter-bar">
        ${['all', 'อักษร', 'คำศัพท์', '🎤 Vocaloid', 'คันจิ', 'เที่ยวญี่ปุ่น']
          .map(
            (cat) => `<button class="ghost-btn small ${srsFilter === cat ? 'active' : ''}" data-srs-filter="${cat}">${cat === 'all' ? 'ทั้งหมด' : cat}</button>`
          )
          .join('')}
      </div>

      ${
        card
          ? `
        <div class="muted" style="text-align:center;">เหลือในรอบนี้ ${srsQueue.length} ใบ • แตะที่การ์ดเพื่อดูเฉลย</div>
        <div class="flashcard" id="srs-card-box">
          <span class="pill ${card.type === '🎤 Vocaloid' ? 'miku' : 'indigo'}" style="margin-bottom:14px;">${escapeHtml(card.type)}</span>
          <div class="flashcard-front jp">${escapeHtml(card.front)}</div>
          <button class="speak-btn" style="margin-top:14px;" data-speak="${escapeHtml(card.speak)}" id="srs-speak-btn">🔊 ฟังเสียง</button>

          ${
            srsFlipped
              ? `
            <div class="flashcard-back">
              <div class="jp" style="font-size:20px;font-weight:700;color:var(--indigo);">${escapeHtml(card.reading)} ${showRomaji ? `(${escapeHtml(card.romaji)})` : ''}</div>
              <div style="font-size:17px;margin-top:6px;font-weight:600;">${escapeHtml(card.back)}</div>
              ${
                card.song
                  ? `
                <div class="srs-vocaloid-meta">
                  <div style="font-size:12.5px;font-weight:700;color:var(--miku);">🎵 จากเพลง: ${escapeHtml(card.song)} (${escapeHtml(card.singer || '')})</div>
                  ${
                    card.hookJp
                      ? (() => {
                          const srsVideoId = getVocaloidVideoId(card);
                          const srsItemKey = normalizeVocaloidItemId(card.id);
                          const tsInfo = getEffectiveSongTimestamp(srsItemKey);
                          const tsLabel = tsInfo.seconds !== null ? formatTimestamp(tsInfo.seconds) : '';
                          const isPlayingSrs = Boolean(srsVideoId && activeSongItemId === srsItemKey && activeSongVideoId === srsVideoId);
                          const watchUrl = srsVideoId
                            ? buildYoutubeWatchUrl(srsVideoId, tsInfo.seconds)
                            : getVocaloidYoutubeUrl(card);
                          const compactLabel = isPlayingSrs
                            ? '⏹ ปิดเพลง'
                            : tsLabel
                            ? `▶ ช็อตนี้ (${tsLabel})`
                            : '▶ เล่นในแอป';
                          return `<div style="margin-top:4px;display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;">
                            <span class="jp" style="font-size:14px;font-weight:600;">「${escapeHtml(card.hookJp)}」</span>
                            <button class="speak-btn" style="padding:2px 8px;font-size:11.5px;" data-speak="${escapeHtml(card.hookJp)}">🔊 ฟังท่อน</button>
                            ${
                              srsVideoId
                                ? `<button type="button" class="yt-inapp-btn ${isPlayingSrs ? 'playing' : ''}" style="padding:2px 9px;font-size:11.5px;" data-compact="1" data-play-yt-id="${escapeHtml(srsVideoId)}" data-play-item-id="${escapeHtml(srsItemKey)}" data-play-word="${escapeHtml(card.front)}" data-play-yt-title="${escapeHtml(card.song)}" data-play-yt-url="${escapeHtml(watchUrl)}">${compactLabel}</button>`
                                : `<a class="yt-song-link" style="padding:2px 9px;font-size:11.5px;" href="${escapeHtml(watchUrl)}" target="_blank" rel="noopener noreferrer" data-yt-song-link="1">▶ ฟังบน YouTube</a>`
                            }
                          </div>
                          <div class="muted" style="font-size:12.5px;margin-top:2px;">${escapeHtml(card.hookTh || '')}</div>`;
                        })()
                      : ''
                  }
                </div>
              `
                  : ''
              }
            </div>
          `
              : `<div class="muted" style="margin-top:18px;">แตะเพื่อพลิกดูคำแปลและคำอ่าน</div>`
          }
        </div>

        ${
          srsFlipped
            ? `
          <div class="srs-rating-grid">
            <button class="rate-btn r1" data-srs-rate="1">จำไม่ได้<small>ทวนใน 10 นาที</small></button>
            <button class="rate-btn r2" data-srs-rate="2">ยาก<small>ทวนเร็วขึ้น</small></button>
            <button class="rate-btn r3" data-srs-rate="3">พอได้<small>ทวนตามรอบ</small></button>
            <button class="rate-btn r4" data-srs-rate="4">คล่องมาก<small>เว้นระยะยาว</small></button>
          </div>
        `
            : `<div style="text-align:center;"><button class="btn" id="srs-flip-btn">เปิดเฉลย</button></div>`
        }
      `
          : `
        <div style="text-align:center;padding:36px 12px;">
          <div style="font-size:44px;">🎉</div>
          <h3>ยอดเยี่ยมมาก! ทบทวนการ์ดที่ครบกำหนดวันนี้หมดแล้ว</h3>
          <p class="muted">กลับไปลุยบทเรียนประจำวัน หรือกดปุ่มด้านล่างเพื่อทวนซ้ำอีกรอบ</p>
          <button class="btn" id="srs-practice-again">ทบทวนการ์ดชุดนี้ซ้ำ</button>
        </div>
      `
      }
    </section>
  `;
}

// ==========================================
// VIEW 4: KANA, KANJI & VOCALOID LAB
// ==========================================
function getFilteredVocaloidItems() {
  if (vocaloidRandomPick && vocaloidRandomPick.length > 0) {
    return vocaloidRandomPick;
  }
  const vq = vocaloidQuery.trim().toLowerCase();
  return VOCALOID_VOCAB.filter((v) => {
    const group = v.artistGroup === 'ado' ? 'ado' : 'vocaloid';
    if (vocaloidArtistFilter !== 'all' && group !== vocaloidArtistFilter) return false;
    if (vocaloidMoodFilter !== 'ทั้งหมด' && v.mood !== vocaloidMoodFilter) return false;
    if (!vq) return true;
    const blob = `${v.word} ${v.kana} ${v.romaji} ${v.th} ${v.song} ${v.singer} ${v.producer} ${v.hookJp} ${v.hookTh}`.toLowerCase();
    return blob.includes(vq);
  });
}

function renderVocaloidLibraryResults(showRomaji) {
  const filtered = getFilteredVocaloidItems();
  const isRandom = Boolean(vocaloidRandomPick && vocaloidRandomPick.length > 0);
  const shown = isRandom ? filtered : filtered.slice(0, vocaloidLibLimit);
  const remaining = filtered.length - shown.length;

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
      <div class="muted">
        ${
          isRandom
            ? `🎲 โหมดสุ่มฝึกเล่นๆ 3 คำ (จากคลังทั้งหมด ${VOCALOID_VOCAB.length} คำ)`
            : `แสดง ${shown.length} จาก ${filtered.length} คำที่ตรงเงื่อนไข (คลังทั้งหมด ${VOCALOID_VOCAB.length} คำ)`
        }
      </div>
      ${isRandom ? '<button class="ghost-btn small" id="clear-voclib-random">← กลับไปดูคลังทั้งหมด</button>' : ''}
    </div>

    <div class="vocaloid-grid">
      ${
        shown.length > 0
          ? shown
              .map((v) =>
                renderVocaloidCard(v, {
                  showRomaji,
                  recallMode: vocaloidLibRecall,
                  revealed: vocaloidLibRevealed.has(v.id),
                  revealAttr: 'data-voclib-reveal',
                })
              )
              .join('')
          : '<div class="muted" style="padding:20px;text-align:center;">ไม่พบคำศัพท์เพลงที่ตรงกับคำค้นหา ลองพิมพ์คำอื่นดูนะครับ</div>'
      }
    </div>

    ${
      remaining > 0
        ? `
      <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:16px;">
        <button class="btn small miku" id="voclib-load-more">⬇️ โหลดเพิ่มอีก ${Math.min(30, remaining)} คำ (เหลืออีก ${remaining} คำ)</button>
        <button class="ghost-btn small" id="voclib-show-all">แสดงทั้งหมด ${filtered.length} คำ</button>
      </div>
    `
        : ''
    }
  `;
}

function renderLabView() {
  const showRomaji = state.settings.showRomaji !== false;
  const kanaSet = labTab === 'katakana' ? KATAKANA : HIRAGANA;
  const tags = ['ทั้งหมด', 'N5', 'N4', 'ป้ายเที่ยว', 'อาหาร', 'เดินทาง', 'เวลา', 'ฉุกเฉิน'];
  const filteredKanji = KANJI_LIST.filter((k) => {
    if (kanjiFilter === 'ทั้งหมด') return true;
    if (kanjiFilter === 'N5' || kanjiFilter === 'N4') return k.level === kanjiFilter;
    return k.tag === kanjiFilter;
  });

  const vocaloidMoods =
    vocaloidArtistFilter === 'ado'
      ? ['ทั้งหมด', 'Ado ฮิต', 'Ado มันส์', 'Ado ซึ้ง', 'Ado ให้กำลังใจ', 'Ado เท่']
      : ['ทั้งหมด', 'คลาสสิก', 'สดใส', 'ร็อก/มันส์', 'ซึ้ง/กินใจ', 'ฮิตยุคใหม่'];

  return `
    <section class="hero-card">
      <span class="pill">ห้องปฏิบัติการภาษาญี่ปุ่น</span>
      <h1>✍️ ตารางฮิรางานะ คาตาคานะ กระดานคัด คันจิ &amp; คลังเพลง Vocaloid × Ado</h1>
      <div class="filter-bar" style="margin-top:12px;margin-bottom:0;">
        <button class="ghost-btn small ${labTab === 'hiragana' ? 'active' : ''}" data-lab-tab="hiragana">ฮิรางานะ (46)</button>
        <button class="ghost-btn small ${labTab === 'katakana' ? 'active' : ''}" data-lab-tab="katakana">คาตาคานะ (46)</button>
        <button class="ghost-btn small ${labTab === 'canvas' ? 'active' : ''}" data-lab-tab="canvas">กระดานฝึกเขียน</button>
        <button class="ghost-btn small ${labTab === 'kanji' ? 'active' : ''}" data-lab-tab="kanji">คันจิ 100 ตัว (N5/N4)</button>
        <button class="ghost-btn small ${labTab === 'vocaloid' ? 'active miku-tab' : ''}" data-lab-tab="vocaloid">🎤 คลังเพลง Miku×Ado (${VOCALOID_VOCAB.length})</button>
        <button class="btn small matcha" data-view-jump="freewrite">🎮 ฝึกเขียนเล่นๆ (วนต่อเนื่อง)</button>
      </div>
    </section>

    ${
      labTab === 'hiragana' || labTab === 'katakana'
        ? `
      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px;padding:14px;background:var(--surface-soft);border-radius:14px;">
          <div style="display:flex;align-items:center;gap:14px;">
            <div class="kana-big jp" style="font-size:48px;">${escapeHtml(labSelectedChar.char)}</div>
            <div>
              <div style="font-size:18px;font-weight:700;">${escapeHtml(labSelectedChar.th)} ${showRomaji ? `(${escapeHtml(labSelectedChar.romaji)})` : ''}</div>
              <div style="font-size:13.5px;">💡 ${escapeHtml(labSelectedChar.mnemonic)}</div>
              <div class="muted" style="font-size:13px;">คำตัวอย่าง: <strong class="jp">${escapeHtml(labSelectedChar.example.jp)}</strong> = ${escapeHtml(labSelectedChar.example.th)}</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn small indigo" data-speak="${escapeHtml(labSelectedChar.char)}">🔊 ฟังเสียง</button>
            <button class="btn small" id="lab-go-write">✍️ ฝึกเขียนตัวนี้</button>
          </div>
        </div>

        <div class="kana-chart-grid">
          ${kanaSet
            .map(
              (k) => `
            <button class="chart-cell ${labSelectedChar.char === k.char ? 'selected' : ''}" data-lab-pick="${escapeHtml(k.char)}">
              <span class="ch jp">${escapeHtml(k.char)}</span>
              <span class="rd">${escapeHtml(k.th)} ${showRomaji ? `(${escapeHtml(k.romaji)})` : ''}</span>
            </button>
          `
            )
            .join('')}
        </div>
      </section>
    `
        : ''
    }

    ${
      labTab === 'canvas'
        ? `
      <section class="card">
        <h2>✍️ กระดานคัดลายมือญี่ปุ่น (รองรับนิ้วบนมือถือ &amp; เมาส์)</h2>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:14px;">
          <input id="custom-char-input" class="input jp" style="max-width:200px;" placeholder="พิมพ์ตัวที่อยากคัด เช่น あ, 食" value="${escapeHtml(labSelectedChar.char)}" />
          <button class="btn small" id="apply-custom-char">เปลี่ยนตัวแบบ</button>
          <button class="ghost-btn small" id="random-hira-char">สุ่มฮิรางานะ</button>
          <button class="ghost-btn small" id="random-kata-char">สุ่มคาตาคานะ</button>
          <button class="ghost-btn small" id="random-kanji-char">สุ่มคันจิ</button>
        </div>
        <div class="canvas-wrap">
          <canvas id="lab-writing-canvas" class="practice-canvas"></canvas>
          <div style="display:flex;flex-direction:column;gap:8px;min-width:190px;">
            <div style="font-size:15px;font-weight:700;">ตัวที่กำลังฝึก: <span class="jp" style="color:var(--accent);font-size:22px;">${escapeHtml(labSelectedChar.char)}</span></div>
            <div class="muted">${escapeHtml(labSelectedChar.th || '')} ${labSelectedChar.mnemonic ? `— ${escapeHtml(labSelectedChar.mnemonic)}` : ''}</div>
            <button class="ghost-btn small" id="canvas-undo-btn">↩ ย้อนกลับ 1 เส้น</button>
            <button class="ghost-btn small" id="canvas-clear-btn">🗑️ ล้างกระดาน</button>
            <button class="ghost-btn small" id="canvas-guide-btn">👁️ ซ่อน/แสดงลายน้ำ</button>
            <button class="btn small indigo" id="canvas-speak-btn">🔊 ฟังเสียงอ่าน</button>
          </div>
        </div>
      </section>
    `
        : ''
    }

    ${
      labTab === 'kanji'
        ? `
      <section class="card">
        <div class="filter-bar">
          ${tags
            .map(
              (t) => `<button class="ghost-btn small ${kanjiFilter === t ? 'active' : ''}" data-kanji-filter="${t}">${t}</button>`
            )
            .join('')}
        </div>
        <div class="muted" style="margin-bottom:12px;">แสดง ${filteredKanji.length} จาก ${KANJI_LIST.length} ตัว</div>
        <div class="kanji-grid">
          ${filteredKanji
            .map(
              (k) => `
            <div class="kanji-card">
              <div class="kanji-head">
                <div class="kanji-char jp">${escapeHtml(k.char)}</div>
                <div>
                  <div style="font-weight:700;">${escapeHtml(k.th)}</div>
                  <span class="pill indigo" style="font-size:11px;padding:2px 7px;">${escapeHtml(k.level)} • ${escapeHtml(k.tag)}</span>
                  <div class="muted jp" style="font-size:11.5px;margin-top:2px;">On: ${escapeHtml(k.on)} | Kun: ${escapeHtml(k.kun)}</div>
                </div>
              </div>
              <div style="font-size:12.5px;display:flex;flex-direction:column;gap:4px;">
                ${k.words
                  .map(
                    (w) => `
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span class="jp">${escapeHtml(w)}</span>
                    <button class="speak-btn" style="padding:2px 6px;font-size:11px;" data-speak="${escapeHtml(w.split(' ')[0])}">🔊</button>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    `
        : ''
    }

    ${
      labTab === 'vocaloid'
        ? `
      <section class="card vocaloid-section">
        <div class="vocaloid-header" style="margin-bottom:12px;">
          <div>
            <span class="pill miku">🎤 คลังศัพท์เพลง Vocaloid × Ado</span>
            <h2 style="margin:6px 0 2px;">รวม ${VOCALOID_VOCAB.length} คำศัพท์ (${VOCALOID_ONLY_VOCAB.length} Vocaloid + ${ADO_VOCAB.length} Ado) พร้อมช็อตเพลงจริง!</h2>
            <div class="muted" style="font-size:13px;">ค้นหาตามชื่อเพลง ศิลปิน โปรดิวเซอร์ คำญี่ปุ่น หรือความหมายไทย แล้วกดฟังช็อตเพลงจริงได้เลย!</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn small miku" id="voclib-random-btn">🎲 สุ่ม 3 คำฝึกเล่นๆ</button>
            <button class="ghost-btn small ${vocaloidLibRecall ? 'active' : ''}" id="toggle-voclib-recall">
              ${vocaloidLibRecall ? '🧠 ปิดคำแปล: เปิดอยู่' : '🧠 ปิดคำแปลทดสอบจำ'}
            </button>
            ${vocaloidLibRecall ? '<button class="ghost-btn small" id="reset-voclib-recall">🔄 ซ่อนใหม่ทั้งหมด</button>' : ''}
          </div>
        </div>

        <div class="music-mode-bar" style="margin-bottom:10px;">
          <button type="button" class="music-mode-pill ${!vocaloidRandomPick && vocaloidArtistFilter === 'all' ? 'active' : ''}" data-voc-artist="all">🎵 ทั้งหมด (${VOCALOID_VOCAB.length})</button>
          <button type="button" class="music-mode-pill ${!vocaloidRandomPick && vocaloidArtistFilter === 'vocaloid' ? 'active' : ''}" data-voc-artist="vocaloid">🩵 Vocaloid (${VOCALOID_ONLY_VOCAB.length})</button>
          <button type="button" class="music-mode-pill ${!vocaloidRandomPick && vocaloidArtistFilter === 'ado' ? 'active ado-mode' : ''}" data-voc-artist="ado">🌹 Ado (${ADO_VOCAB.length})</button>
        </div>

        <input id="vocaloid-search-input" class="input" style="margin-bottom:10px;" placeholder="ค้นหาเพลง ศิลปิน หรือคำแปล เช่น Ado, Usseewa, Odo, Senbonzakura, DECO*27, syudou, ซากุระ, หนวกหู..." value="${escapeHtml(vocaloidQuery)}" />

        <div class="filter-bar">
          ${vocaloidMoods
            .map(
              (m) => `<button class="ghost-btn small ${!vocaloidRandomPick && vocaloidMoodFilter === m ? 'active' : ''}" data-voc-mood="${m}">${m}</button>`
            )
            .join('')}
        </div>

        <div id="voclib-results">
          ${renderVocaloidLibraryResults(showRomaji)}
        </div>
      </section>
    `
        : ''
    }
  `;
}

// ==========================================
// VIEW 5: TRAVEL SURVIVAL HUB (+ ROLEPLAY MODE)
// ==========================================
function renderTravelView() {
  const showRomaji = state.settings.showRomaji !== false;
  const q = travelQuery.trim().toLowerCase();
  const filtered = TRAVEL_SCENARIOS.filter((sc) => {
    if (!q) return true;
    const blob = [sc.title, sc.subtitle, sc.tip, ...sc.dialogues.map((d) => `${d.jp} ${d.th} ${d.romaji}`)].join(' ').toLowerCase();
    return blob.includes(q);
  });

  return `
    <section class="hero-card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;">
        <div>
          <span class="pill">คู่มือเอาตัวรอดเที่ยวญี่ปุ่น 10 สถานการณ์</span>
          <h1>✈️ ภาษาญี่ปุ่นใช้จริงในทริป (ฟังพนักงานออก &amp; ตอบได้ทันที)</h1>
          <div class="muted" style="margin-bottom:12px;">สีน้ำเงิน = สิ่งที่พนักงานญี่ปุ่นมักพูดจริง | สีเขียว = ประโยคที่เราตอบกลับแบบสุภาพและเป็นธรรมชาติ</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn small ${travelRoleplay ? 'matcha' : 'indigo'}" id="toggle-travel-roleplay">
            ${travelRoleplay ? '🎭 ซ้อมตอบโต้: เปิดอยู่ (ซ่อนคำตอบเรา)' : '🎭 โหมดซ้อมตอบโต้ (ซ่อนคำตอบเรา)'}
          </button>
          ${travelRoleplay ? `<button class="ghost-btn small" id="reset-travel-roleplay">🔄 ซ่อนใหม่ทั้งหมด</button>` : ''}
        </div>
      </div>
      <input id="travel-search-input" class="input" placeholder="ค้นหาสถานการณ์ เช่น tax-free, ถุง, อุ่น, รถไฟ, กระเป๋า, ปวดหัว..." value="${escapeHtml(travelQuery)}" />
    </section>

    ${filtered
      .map(
        (sc) => `
      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <h2 style="margin:0;">${sc.icon} ${escapeHtml(sc.title)}</h2>
          <button class="btn small indigo" data-play-scenario="${sc.id}">▶ เล่นเสียงทั้งบทสนทนา</button>
        </div>
        <div class="tip-box">💡 ${escapeHtml(sc.tip)}</div>
        ${sc.dialogues
          .map((d, dIdx) => {
            const key = `${sc.id}_${dIdx}`;
            const isMasked = travelRoleplay && d.role === 'you' && !travelRevealed.has(key);
            return `
          <div class="dialogue-row ${d.role}">
            <div style="flex:1;">
              <span class="pill ${d.role === 'staff' ? 'indigo' : 'matcha'}" style="margin-bottom:5px;">
                ${d.role === 'staff' ? '🗣️ ' : '🙋 '}${escapeHtml(d.label)}
              </span>
              ${
                isMasked
                  ? `
                <div style="font-size:14px;font-weight:600;margin-top:2px;">โจทย์ภาษาไทย: ${escapeHtml(d.th)}</div>
                <button class="roleplay-mask" data-reveal-reply="${key}" data-reveal-speak="${escapeHtml(d.jp)}">
                  🎤 ลองพูดตอบเป็นภาษาญี่ปุ่นดูก่อน — แตะที่นี่เพื่อเปิดเฉลย + ฟังเสียง
                </button>
              `
                  : `
                <div class="jp" style="font-size:17px;font-weight:700;">${escapeHtml(d.jp)}</div>
                <div class="muted jp" style="font-size:13px;">${escapeHtml(d.kana)} ${showRomaji ? `• ${escapeHtml(d.romaji)}` : ''}</div>
                <div style="margin-top:3px;">${escapeHtml(d.th)}</div>
              `
              }
            </div>
            ${isMasked ? '' : `<button class="speak-btn" data-speak="${escapeHtml(d.jp)}">🔊</button>`}
          </div>
        `;
          })
          .join('')}
      </section>
    `
      )
      .join('')}
  `;
}

// ==========================================
// VIEW 6: CROSS-DEVICE SYNC & SETTINGS
// ==========================================
function renderSyncView() {
  const cloud = loadCloudConfig();
  const isCloudConnected = Boolean(cloud.token && cloud.gistId);
  const lanUrl = syncManager.syncInfo?.primaryUrl || window.location.origin + window.location.pathname;
  const isLocalServer = syncManager.localServerAvailable;
  const qrHtml = generateQrSvg(lanUrl, 188);
  const pairBase = isLocalServer ? lanUrl : window.location.href.split('#')[0];
  const pairUrl = isCloudConnected ? createCloudPairingUrl(pairBase, cloud) : '';
  const pairQrHtml = isCloudConnected && showCloudPairQr ? generateQrSvg(pairUrl, 224) : '';

  return `
    <section class="hero-card">
      <span class="pill matcha">Cross-Device Sync</span>
      <h1>📱 ฝึกข้ามเครื่อง (คอม ↔ มือถือ) &amp; ตั้งค่า</h1>
      <div class="muted">ฝึกบนคอมเสร็จ แล้วหยิบมือถือมาฝึกต่อได้ทันที ความคืบหน้า Streak แฟลชการ์ด SRS และคะแนนควิซจะรวมกันอัตโนมัติไม่ทับกันหาย!</div>
    </section>

    <!-- Mode 2 (Featured): Cloud Sync anywhere (GitHub Private Gist) -->
    <section class="card" style="border-color:var(--indigo);">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h2 style="margin:0;">☁️ ซิงก์คลาวด์ฟรี (คอม ↔ มือถือ ทุกที่ทั่วโลก!)</h2>
        <span class="pill ${isCloudConnected ? 'matcha' : 'amber'}">${isCloudConnected ? '● เชื่อมต่อคลาวด์แล้ว' : 'ยังไม่เชื่อมต่อคลาวด์'}</span>
      </div>
      <p class="muted" style="margin-top:0;">
        ใช้ <strong>GitHub Private Gist</strong> ฟรี 100% ข้อมูลเก็บส่วนตัวในบัญชี GitHub ของคุณเอง ซิงก์ข้ามเครื่องได้แม้ปิดคอมไปแล้วหรือออกไปเรียนนอกบ้าน/ที่ญี่ปุ่น!
      </p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-bottom:12px;">
        <div>
          <label class="muted" style="font-size:12.5px;">GitHub Personal Access Token (เลือกสิทธิ์ <code>gist</code> อย่างเดียว)</label>
          <input type="password" id="gist-token-input" class="input" placeholder="ghp_xxxxxxxxxxxx" value="${escapeHtml(cloud.token || '')}" />
        </div>
        <div>
          <label class="muted" style="font-size:12.5px;">Gist ID (เว้นว่างไว้สำหรับเครื่องแรก ระบบสร้างให้เอง)</label>
          <input type="text" id="gist-id-input" class="input" placeholder="ปล่อยว่างสำหรับเครื่องแรก" value="${escapeHtml(cloud.gistId || '')}" />
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button class="btn small indigo" id="connect-gist-btn">${isCloudConnected ? '🔄 ซิงก์คลาวด์ตอนนี้' : '☁️ เชื่อมต่อ / สร้างคลาวด์ซิงก์'}</button>
        ${
          isCloudConnected
            ? `
          <button class="btn small matcha" id="toggle-cloud-pair-btn">${showCloudPairQr ? 'ซ่อน QR จับคู่มือถือ' : '📱 แสดง QR จับคู่มือถือ (ตั้งค่าอัตโนมัติ)'}</button>
          <button class="ghost-btn small" id="copy-pair-link-btn">📋 คัดลอกลิงก์จับคู่มือถือ</button>
          <button class="ghost-btn small" id="copy-gist-id">คัดลอก Gist ID</button>
          <button class="ghost-btn small" id="disconnect-gist-btn">ยกเลิกเชื่อมต่อ</button>
        `
            : `<a class="ghost-btn small" href="https://github.com/settings/tokens/new?scopes=gist&description=Nihongo360-Sync" target="_blank" rel="noopener" style="text-decoration:none;">🔑 สร้าง GitHub Token (คลิกเลย)</a>`
        }
      </div>

      ${
        isCloudConnected && showCloudPairQr
          ? `
        <div style="margin-top:16px;padding:16px;background:var(--surface-soft);border-radius:14px;border:1px solid var(--border);">
          <div class="qr-panel">
            <div class="qr-box">${pairQrHtml}</div>
            <div style="flex:1;min-width:220px;">
              <h3 style="margin-top:0;">สแกน QR นี้ด้วยมือถือเพื่อจับคู่คลาวด์ทันที!</h3>
              <ol style="padding-left:18px;margin:0 0 8px;font-size:13.5px;">
                <li>ใช้กล้องมือถือสแกน QR Code ด้านซ้าย (หรือส่งลิงก์จับคู่เข้า LINE Keep แล้วกดเปิดบนมือถือ)</li>
                <li>มือถือจะบันทึก Token + Gist ID และดึงความคืบหน้าจากคลาวด์ให้ <strong>อัตโนมัติใน 1 วินาที</strong></li>
                <li>กด <strong>Add to Home Screen</strong> บนมือถือเพื่อใช้เหมือนแอปจริงได้เลย!</li>
              </ol>
              <div class="muted" style="font-size:12px;color:var(--accent);">🔒 ความปลอดภัย: QR และลิงก์นี้มี Token ส่วนตัวของคุณ ห้ามส่งให้คนอื่นดูนะครับ (เมื่อมือถือเปิดแล้ว ลิงก์จะล้าง Token ออกจากแถบ URL อัตโนมัติ)</div>
            </div>
          </div>
        </div>
      `
          : ''
      }
    </section>

    <!-- Mode 1: Local Wi-Fi Sync + QR Code -->
    <section class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <h2 style="margin:0;">📶 ซิงก์ผ่าน Wi-Fi บ้าน (Local Server)</h2>
        <span class="pill ${isLocalServer ? 'matcha' : 'indigo'}">${isLocalServer ? '● เชื่อมต่อเซิร์ฟเวอร์ในบ้านแล้ว' : 'โหมดออนไลน์/สแตติก'}</span>
      </div>
      <div class="qr-panel">
        <div class="qr-box">${qrHtml}</div>
        <div style="flex:1;min-width:240px;">
          <p style="margin-top:0;"><strong>เปิดเว็บนี้บนมือถือ:</strong></p>
          <p class="muted" style="margin:0 0 12px;font-size:13.5px;">
            ${
              isLocalServer
                ? 'สแกน QR Code นี้เมื่อคอมและมือถืออยู่ Wi-Fi เดียวกัน ข้อมูลจะซิงก์เข้าไฟล์ <code>data/progress.json</code> บนคอมอัตโนมัติ'
                : 'คุณกำลังเปิดผ่านเว็บออนไลน์ สามารถสแกน QR นี้เพื่อเปิดเว็บแอปบนมือถือได้ทันที (และใช้ระบบคลาวด์ด้านบนเพื่อซิงก์ข้อมูลข้ามเครื่อง)'
            }
          </p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input class="input" style="max-width:300px;" readonly value="${escapeHtml(lanUrl)}" id="lan-url-input" />
            <button class="ghost-btn small" id="copy-lan-url">คัดลอกลิงก์</button>
            <button class="btn small matcha" id="manual-sync-btn">🔄 ซิงก์ทั้งหมดตอนนี้</button>
          </div>
        </div>
      </div>
    </section>

    <!-- Mode 3: Sync Code & JSON Backup -->
    <section class="card">
      <h2>📋 รหัสซิงก์ด่วน (Copy/Paste) &amp; สำรองไฟล์ JSON</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <button class="ghost-btn small" id="export-code-btn">สร้างและคัดลอกรหัสซิงก์</button>
        <button class="ghost-btn small" id="download-json-btn">⬇️ ดาวน์โหลดไฟล์สำรอง (.json)</button>
        <label class="ghost-btn small" style="cursor:pointer;">
          ⬆️ นำเข้าไฟล์สำรอง (.json)
          <input type="file" id="import-json-file" accept=".json" style="display:none;" />
        </label>
      </div>
      <textarea id="sync-code-box" class="textarea" placeholder="วางรหัสซิงก์ (NH360:...) ที่คัดลอกจากอีกเครื่องที่นี่ แล้วกดปุ่มนำเข้า"></textarea>
      <div style="margin-top:8px;">
        <button class="btn small" id="import-code-btn">นำเข้าและรวมข้อมูลจากรหัสซิงก์</button>
      </div>
    </section>

    <!-- Settings -->
    <section class="card">
      <h2>⚙️ ตั้งค่าการเรียน &amp; โอชิโหมด (Oshi Studio)</h2>

      <div style="margin-bottom:14px;">
        <label class="muted" style="font-size:13px;display:block;margin-bottom:6px;">🎨 ธีมสีหน้าจอ (เลือกธีมประจำโอชิได้เลย!)</label>
        <div class="theme-picker-grid">
          <button type="button" class="theme-chip ${(state.settings.theme || 'light') === 'light' ? 'active' : ''}" data-quick-theme="light">☀️ โหมดสว่าง</button>
          <button type="button" class="theme-chip ${state.settings.theme === 'dark' ? 'active' : ''}" data-quick-theme="dark">🌙 โหมดมืด</button>
          <button type="button" class="theme-chip ${state.settings.theme === 'miku' ? 'active' : ''}" data-quick-theme="miku">🩵 ธีม Hatsune Miku</button>
          <button type="button" class="theme-chip ${state.settings.theme === 'ado' ? 'active' : ''}" data-quick-theme="ado">🌹 ธีม Ado กุหลาบน้ำเงิน</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;">
        <div>
          <label class="muted" style="font-size:13px;">วันที่วางแผนบินไปญี่ปุ่น</label>
          <input type="date" id="setting-trip-date" class="input" value="${escapeHtml(state.settings.tripDate)}" />
        </div>
        <div>
          <label class="muted" style="font-size:13px;">โหมดเวลาเรียนเริ่มต้นต่อวัน</label>
          <select id="setting-daily-mode" class="select">
            <option value="standard" ${state.settings.dailyMode === 'standard' ? 'selected' : ''}>โหมดปกติ (~28 นาที/วัน รวมศัพท์เพลง) — แนะนำ</option>
            <option value="express" ${state.settings.dailyMode === 'express' ? 'selected' : ''}>โหมดวันยุ่ง (~16 นาที/วัน)</option>
          </select>
        </div>
        <div>
          <label class="muted" style="font-size:13px;">โหมดคลังศัพท์เพลงประจำวัน</label>
          <select id="setting-music-mode" class="select">
            <option value="mix" ${(state.settings.musicMode || 'mix') === 'mix' ? 'selected' : ''}>🩵🌹 ผสม Vocaloid × Ado (แนะนำ)</option>
            <option value="vocaloid" ${state.settings.musicMode === 'vocaloid' ? 'selected' : ''}>🩵 Vocaloid ล้วน (360 คำ)</option>
            <option value="ado" ${state.settings.musicMode === 'ado' ? 'selected' : ''}>🌹 Ado ล้วน (45 คำ)</option>
          </select>
        </div>
        <div>
          <label class="muted" style="font-size:13px;">กระโดดไปยังวันที่ต้องการฝึก (1–360)</label>
          <div style="display:flex;gap:6px;">
            <input type="number" min="1" max="360" id="setting-jump-day" class="input" value="${state.currentDay}" />
            <button class="ghost-btn small" id="apply-jump-day" style="white-space:nowrap;flex-shrink:0;">ไปเลย</button>
          </div>
        </div>
        <div>
          <label class="muted" style="font-size:13px;">ระบบเสียงอ่านภาษาญี่ปุ่น (${escapeHtml(getAudioDiagnostics().jaVoiceName || 'ใช้เสียงออนไลน์อัตโนมัติ')})</label>
          <div style="display:flex;gap:6px;">
            <select id="setting-audio-engine" class="select">
              <option value="auto" ${(state.settings.audioEngine || 'auto') === 'auto' ? 'selected' : ''}>อัตโนมัติ (แนะนำ)</option>
              <option value="online" ${state.settings.audioEngine === 'online' ? 'selected' : ''}>เสียงญี่ปุ่นออนไลน์ (แนะนำบนคอม)</option>
              <option value="native" ${state.settings.audioEngine === 'native' ? 'selected' : ''}>เสียงในเครื่อง (Web Speech)</option>
            </select>
            <button class="btn small indigo" id="test-audio-btn" style="white-space:nowrap;flex-shrink:0;">🔊 ทดสอบ</button>
          </div>
        </div>
        <div>
          <label class="muted" style="font-size:13px;">🔗 ลิงก์ YouTube BGM โปรดของฉัน (เปิดคลอตอนฝึก)</label>
          <div style="display:flex;gap:6px;">
            <input type="text" id="setting-custom-bgm-url" class="input" placeholder="วางลิงก์ YouTube หรือ Video ID..." value="${escapeHtml(state.settings.lofiYoutubeId ? `https://www.youtube.com/watch?v=${state.settings.lofiYoutubeId}` : '')}" />
            <button class="btn small miku" id="apply-custom-bgm-btn" style="white-space:nowrap;flex-shrink:0;">🎵 บันทึก</button>
          </div>
        </div>
      </div>
      <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <span class="muted" style="font-size:12.5px;">เรียนไปแล้ว ${state.completedDays.length} วัน • บันทึกเวลาเรียนทั้งหมด ${Object.values(state.studyLog || {}).reduce((a, b) => a + Number(b || 0), 0)} นาที</span>
        <button class="ghost-btn small" id="reset-progress-btn" style="color:var(--accent);border-color:var(--accent);">ล้างข้อมูลเริ่มใหม่ทั้งหมด</button>
      </div>
    </section>
  `;
}

// ==========================================
// VIEW 7: CASUAL ENDLESS WRITING PLAYGROUND
// ==========================================
function renderFreeWriteView() {
  const cur = ensureFreeWriteReady();
  const nextChar = freeWrite.queue[0];
  const showRomaji = state.settings.showRomaji !== false;
  const maxLearned = Math.max(state.currentDay, ...(state.completedDays || [1]));
  const totalSaved = Number(state.freeWriteTotal || 0);
  const showRowFilter = freeWrite.pool === 'hiragana' || freeWrite.pool === 'katakana';
  const hideChar = freeWrite.dictationMode && !freeWrite.dictationRevealed && !freeWrite.advancing;

  const pools = [
    { id: 'hiragana', label: 'ฮิรางานะ (46)' },
    { id: 'katakana', label: 'คาตาคานะ (46)' },
    { id: 'all_kana', label: 'ฮิระ + คาตะ (92)' },
    { id: 'confusable', label: '👯 ตัวฝาแฝดจำสับสน (24)' },
    { id: 'kanji', label: 'คันจิ N5–N4 (100)' },
    { id: 'learned', label: `ที่เรียนแล้ว (ถึง Day ${maxLearned})` },
  ];

  const guides = [
    { id: 'clear', label: 'รอยชัด' },
    { id: 'medium', label: 'รอยจางๆ' },
    { id: 'hidden', label: 'ซ่อนรอย' },
  ];

  return `
    <section class="hero-card">
      <div class="hero-top">
        <div>
          <span class="pill matcha">โหมดฝึกเล่นๆ ยามว่าง • วนต่อเนื่องไม่รู้จบ</span>
          <h1>🎮 ฝึกเขียนตัวอักษรเล่นๆ (เขียนเสร็จพูดเสียง + เปลี่ยนตัวอัตโนมัติ)</h1>
          <div class="muted">หยิบขึ้นมาคัดเล่นเพลินๆ ตอนว่างได้เลย เขียนเสร็จปุ๊บระบบจะตรวจและออกเสียงตัวอักษรให้ฟัง แล้วเปลี่ยนไปตัวต่อไปเรื่อยๆ</div>
        </div>
      </div>

      <div class="filter-bar" style="margin-top:14px;margin-bottom:8px;">
        ${pools
          .map(
            (p) => `<button class="ghost-btn small ${freeWrite.pool === p.id ? 'active' : ''}" data-fw-pool="${p.id}">${escapeHtml(p.label)}</button>`
          )
          .join('')}
      </div>

      ${
        showRowFilter
          ? `
        <div class="row-filter-bar">
          <span class="muted" style="font-size:12px;">เลือกวรรค:</span>
          ${KANA_ROWS.map(
            (r) => `<button class="ghost-btn small ${freeWrite.rowFilter === r.id ? 'active' : ''}" style="padding:4px 9px;font-size:12px;" data-fw-row="${r.id}">${escapeHtml(r.label)}</button>`
          ).join('')}
        </div>
      `
          : ''
      }

      <div class="freewrite-toggle-row">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <span class="muted" style="font-size:12.5px;">ลำดับ:</span>
          <button class="ghost-btn small ${freeWrite.order === 'shuffle' ? 'active' : ''}" data-fw-order="shuffle">🔀 สุ่มไม่ซ้ำ</button>
          <button class="ghost-btn small ${freeWrite.order === 'sequential' ? 'active' : ''}" data-fw-order="sequential">➡️ เรียงตามตาราง</button>
        </div>
        ${
          freeWrite.dictationMode
            ? ''
            : `
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <span class="muted" style="font-size:12.5px;">ลายน้ำ:</span>
            ${guides
              .map(
                (g) => `<button class="ghost-btn small ${freeWrite.guideLevel === g.id ? 'active' : ''}" data-fw-guide="${g.id}">${g.label}</button>`
              )
              .join('')}
          </div>
        `
        }
        <label>
          <input type="checkbox" id="fw-dictation-mode" ${freeWrite.dictationMode ? 'checked' : ''} />
          <span>🎧 โหมดฟังเสียงแล้วเขียน (ซ่อนตัวอักษร)</span>
        </label>
        ${
          freeWrite.dictationMode
            ? ''
            : `
          <label>
            <input type="checkbox" id="fw-speak-on-next" ${freeWrite.speakOnNext ? 'checked' : ''} />
            <span>อ่านเสียงนำตอนขึ้นตัวใหม่ด้วย</span>
          </label>
        `
        }
      </div>
    </section>

    <div class="stats-row">
      <div class="stat-card">
        <div class="muted">เขียนผ่านรอบนี้</div>
        <div class="num" id="fw-stat-session">${freeWrite.sessionCount} ตัว</div>
      </div>
      <div class="stat-card">
        <div class="muted">คอมโบต่อเนื่อง</div>
        <div class="num" style="color:var(--amber);" id="fw-stat-combo">${freeWrite.combo} 🔥</div>
      </div>
      <div class="stat-card">
        <div class="muted">สถิติสะสมทั้งหมด</div>
        <div class="num" style="color:var(--matcha);" id="fw-stat-total">${totalSaved} ตัว</div>
      </div>
    </div>

    <section class="card">
      <div id="fw-status-banner" class="writing-status ${freeWrite.statusKind === 'pass' ? 'pass' : freeWrite.statusKind === 'warn' ? 'warn' : ''}">
        ${escapeHtml(freeWrite.statusText)}
      </div>

      <div class="freewrite-stage">
        <div class="freewrite-canvas-col">
          <canvas id="freewrite-canvas" class="practice-canvas freewrite-canvas ${freeWrite.statusKind === 'pass' ? 'pass' : ''}"></canvas>
          <div class="muted" style="font-size:12px;">
            ${
              freeWrite.dictationMode
                ? '🎧 ฟังเสียงแล้วเขียนจากความจำ (แตะ 👁️ แอบดูเฉลย ได้ถ้านึกไม่ออก)'
                : nextChar
                  ? `ตัวถัดไป: <strong class="jp">${escapeHtml(nextChar.char)}</strong> (${escapeHtml(nextChar.th)})`
                  : 'พร้อมวนรอบใหม่'
            }
          </div>
        </div>

        <div class="freewrite-info-col">
          <div class="freewrite-char-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <span class="pill indigo">${escapeHtml(cur.kind)}</span>
              <button class="speak-btn" id="fw-speak-btn">🔊 ${hideChar ? 'ฟังเสียงโจทย์' : 'ฟังเสียงตัวนี้'}</button>
            </div>
            <div style="display:flex;align-items:center;gap:14px;margin:4px 0 8px;">
              <div class="freewrite-big-char jp ${hideChar ? 'masked' : ''}" id="fw-char-display">${hideChar ? '?' : escapeHtml(cur.char)}</div>
              <div>
                <div style="font-size:20px;font-weight:700;">${escapeHtml(cur.th)}</div>
                ${showRomaji && cur.romaji ? `<div class="muted jp" style="font-size:13.5px;">${escapeHtml(cur.romaji)}</div>` : ''}
              </div>
            </div>
            ${!hideChar && cur.hint ? `<div style="font-size:13px;">💡 ${escapeHtml(cur.hint)}</div>` : ''}
            ${!hideChar && cur.example ? `<div class="muted jp" style="font-size:12.5px;margin-top:4px;">ตัวอย่าง: ${escapeHtml(cur.example)}</div>` : ''}
            ${hideChar ? `<div class="muted" style="font-size:12.5px;">นึกไม่ออก? กดปุ่ม <strong>👁️ แอบดูเฉลย</strong> ด้านล่างได้เลยครับ</div>` : ''}
          </div>

          <div class="freewrite-controls">
            <button class="btn small matcha" id="fw-check-btn">✓ ตรวจ &amp; พูดเสียง</button>
            <button class="ghost-btn small" id="fw-undo-btn">↩ ย้อน 1 เส้น</button>
            <button class="ghost-btn small" id="fw-clear-btn">🗑️ ล้าง</button>
            <button class="ghost-btn small" id="fw-peek-btn">${freeWrite.dictationMode ? (freeWrite.dictationRevealed ? '🙈 ซ่อนเฉลย' : '👁️ แอบดูเฉลย') : '👁️ ซ่อน/แสดงรอย'}</button>
            <button class="ghost-btn small" id="fw-skip-btn">⏭️ เปลี่ยนตัว</button>
          </div>

          <div class="tip-box" style="margin-top:4px;">
            ✨ <strong>วิธีเล่น:</strong> ลากเส้นให้ครบแล้วหยุดมือครู่หนึ่ง ระบบจะตรวจให้เองอัตโนมัติ — ถ้าผ่านจะมีเสียงพูดตัวอักษรแล้วสลับไปตัวใหม่เรื่อยๆ ไม่มีวันหมด!
          </div>
        </div>
      </div>

      ${
        freeWrite.recent.length > 0
          ? `
        <div class="freewrite-history">
          <span class="muted" style="font-size:12.5px;">เพิ่งเขียนผ่าน (แตะเพื่อฟังซ้ำ):</span>
          ${freeWrite.recent
            .map(
              (item) => `<button class="history-chip jp" data-speak="${escapeHtml(item.speak)}" title="แตะเพื่อฟังเสียง">${escapeHtml(item.char)} <small style="font-weight:500;">${escapeHtml(item.th)}</small></button>`
            )
            .join('')}
        </div>
      `
          : ''
      }
    </section>
  `;
}

// ==========================================
// VIEW 8: VOCALOID × ADO OSHI STUDIO
// (Live Ticket, Lyric Listening Quiz, Chorus Breakdown, Badges & Themes)
// ==========================================
function ensureLyricQuizQuestion(forceNew = false) {
  if (!forceNew && lyricQuizQuestion) return lyricQuizQuestion;
  const excludeId = lyricQuizQuestion?.item?.id || null;
  lyricQuizQuestion = buildLyricQuizQuestion(
    VOCALOID_VOCAB,
    getVocaloidVideoId,
    getEffectiveSongTimestamp,
    lyricQuizFilter,
    excludeId
  );
  lyricQuizPickedId = null;
  lyricQuizShowHint = false;
  return lyricQuizQuestion;
}

function renderOshiView() {
  const showRomaji = state.settings.showRomaji !== false;
  const streak = computeStreak(state.studyLog);
  const oshi = computeOshiProfile(state, streak);
  const curTheme = state.settings.theme || 'light';
  const masteredSet = new Set(state.masteredSongs || []);
  const activeChorus = CHORUS_BREAKDOWNS.find((c) => c.id === activeChorusId) || CHORUS_BREAKDOWNS[0];
  const q = oshiTab === 'quiz' ? ensureLyricQuizQuestion(false) : null;
  const lqStats = state.lyricQuizStats || { played: 0, correct: 0, bestStreak: 0 };

  return `
    <!-- Collectible Oshi Concert Live Ticket -->
    <section class="oshi-ticket">
      <div class="oshi-ticket-main">
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          <span class="pill miku">🩵 VOCALOID × ADO LIVE PASS</span>
          <span class="pill ado">🌹 NIHONGO 360 TOUR</span>
          <span class="pill amber">${oshi.xp} XP</span>
        </div>
        <div class="oshi-rank-title">${oshi.rank.icon} ${escapeHtml(oshi.rank.title)}</div>
        <div class="muted" style="font-size:13px;">${escapeHtml(oshi.rank.sub)}</div>
        ${
          oshi.nextRank
            ? `
          <div>
            <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:4px;">
              <span class="muted">ขั้นถัดไป: ${oshi.nextRank.icon} ${escapeHtml(oshi.nextRank.title)}</span>
              <strong>${oshi.nextRankPct}%</strong>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${oshi.nextRankPct}%;background:linear-gradient(90deg,var(--miku),var(--ado));"></div></div>
          </div>
        `
            : `<div style="font-size:12.5px;color:var(--matcha);font-weight:700;">👑 ถึงแรงก์สูงสุดแล้ว! พร้อมบินดูไลฟ์ Miku &amp; Ado ที่ญี่ปุ่น!</div>`
        }
        <div class="oshi-ticket-stats">
          <div class="oshi-ticket-stat"><span class="muted">Streak</span><strong>${streak} วัน 🔥</strong></div>
          <div class="oshi-ticket-stat"><span class="muted">ศัพท์สะสม</span><strong>${oshi.learnedCards} คำ</strong></div>
          <div class="oshi-ticket-stat"><span class="muted">ทายเพลงถูก</span><strong>${oshi.lyricCorrect} ข้อ</strong></div>
          <div class="oshi-ticket-stat"><span class="muted">แกะท่อนฮุก</span><strong>${oshi.masteredSongsCount}/${CHORUS_BREAKDOWNS.length} เพลง</strong></div>
        </div>
      </div>
      <div class="oshi-ticket-stub">
        <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;" class="muted">SEAT • VIP</div>
        <div style="font-size:28px;font-weight:800;line-height:1.1;color:var(--miku);">${daysUntilTrip()}</div>
        <div class="muted" style="font-size:11.5px;">วันสู่ทริปญี่ปุ่น ✈️</div>
        <div style="font-size:12px;font-weight:700;">🏅 ${oshi.unlockedCount}/${oshi.badges.length} เหรียญ</div>
      </div>
    </section>

    <!-- Instant Oshi Theme & Studio Subtabs -->
    <section class="card" style="padding:14px 16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
        <div style="font-weight:700;font-size:13.5px;">🎨 สลับธีมโอชิทันที</div>
        <div class="music-mode-bar">
          <button type="button" class="music-mode-pill ${curTheme === 'light' ? 'active' : ''}" data-quick-theme="light">☀️ สว่าง</button>
          <button type="button" class="music-mode-pill ${curTheme === 'dark' ? 'active' : ''}" data-quick-theme="dark">🌙 มืด</button>
          <button type="button" class="music-mode-pill ${curTheme === 'miku' ? 'active' : ''}" data-quick-theme="miku">🩵 Miku Teal</button>
          <button type="button" class="music-mode-pill ${curTheme === 'ado' ? 'active ado-mode' : ''}" data-quick-theme="ado">🌹 Ado Blue Rose</button>
        </div>
      </div>
      <div class="oshi-subtabs" style="margin-bottom:0;">
        <button type="button" class="btn small ${oshiTab === 'quiz' ? 'miku' : 'ghost-btn'}" data-oshi-tab="quiz">🎧 ทายคำจากช็อตเพลงจริง</button>
        <button type="button" class="btn small ${oshiTab === 'chorus' ? 'miku' : 'ghost-btn'}" data-oshi-tab="chorus">🎤 แกะท่อนฮุกเพลงโปรด (${CHORUS_BREAKDOWNS.length})</button>
        <button type="button" class="btn small ${oshiTab === 'badges' ? 'miku' : 'ghost-btn'}" data-oshi-tab="badges">🎫 เหรียญ &amp; แท่งไฟโอชิ (${oshi.unlockedCount}/${oshi.badges.length})</button>
        <button type="button" class="ghost-btn small" id="oshi-open-music-lib-btn">📚 คลังเพลงทั้งหมด (${VOCALOID_VOCAB.length} คำ)</button>
      </div>
    </section>

    ${
      oshiTab === 'quiz'
        ? `
      <section class="lyric-quiz-stage">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <span class="pill miku">🎧 Lyric Listening Challenge</span>
            <h2 style="margin:6px 0 2px;">ฟังช็อตเพลงจริง แล้วทายความหมาย!</h2>
            <div class="muted" style="font-size:13px;">สุ่มจากคลังช็อตปักหมุดจริงกว่า ${q ? q.eligibleCount : 100} ช็อต (Vocaloid × Ado) — ตอบถูกได้ +8 XP ต่อข้อ!</div>
          </div>
          <div class="music-mode-bar">
            <button type="button" class="music-mode-pill ${lyricQuizFilter === 'all' ? 'active' : ''}" data-lq-filter="all">🎵 ทั้งหมด</button>
            <button type="button" class="music-mode-pill ${lyricQuizFilter === 'vocaloid' ? 'active' : ''}" data-lq-filter="vocaloid">🩵 Vocaloid</button>
            <button type="button" class="music-mode-pill ${lyricQuizFilter === 'ado' ? 'active ado-mode' : ''}" data-lq-filter="ado">🌹 Ado</button>
          </div>
        </div>

        <div class="stats-row" style="margin:0;">
          <div class="stat-card"><div class="muted">คอมโบรอบนี้</div><div class="num" style="color:var(--amber);">${lyricQuizSessionStreak} 🔥</div></div>
          <div class="stat-card"><div class="muted">ตอบถูกสะสม</div><div class="num" style="color:var(--matcha);">${lqStats.correct} / ${lqStats.played}</div></div>
          <div class="stat-card"><div class="muted">สถิติสูงสุด</div><div class="num" style="color:var(--miku);">${lqStats.bestStreak} ติด</div></div>
        </div>

        ${
          q
            ? `
          <div class="lyric-quiz-play-box">
            <div>
              <div style="font-size:12px;" class="muted">โจทย์คำศัพท์ในช็อตนี้</div>
              <div class="jp" style="font-size:26px;font-weight:800;line-height:1.2;">${escapeHtml(q.item.word)}</div>
              <div class="muted jp" style="font-size:13px;">${escapeHtml(q.item.kana)}${showRomaji ? ` • ${escapeHtml(q.item.romaji)}` : ''}</div>
              ${
                lyricQuizShowHint || lyricQuizPickedId
                  ? `<div style="font-size:12.5px;margin-top:4px;">🎵 จากเพลง: <strong>${escapeHtml(q.item.song)}</strong> (${escapeHtml(q.item.singer)})</div>`
                  : `<button type="button" class="ghost-btn small" id="lq-hint-btn" style="margin-top:6px;">💡 แอบดูชื่อเพลง</button>`
              }
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn miku" id="lq-play-clip-btn">▶ ฟังช็อตเพลงจริง (${formatTimestamp(q.startSec)})</button>
              <button type="button" class="speak-btn" data-speak="${escapeHtml(q.item.hookJp)}">🔊 ฟังเสียงท่อน (TTS)</button>
            </div>
          </div>

          <div style="font-weight:600;font-size:14px;">คำว่า <span class="jp" style="color:var(--miku);">「${escapeHtml(q.item.word)}」</span> ที่ร้องในท่อนนี้ แปลว่าอะไร?</div>

          <div class="lyric-quiz-options">
            ${q.options
              .map((opt) => {
                const answered = lyricQuizPickedId !== null;
                let cls = '';
                if (answered) {
                  if (opt.isCorrect) cls = 'correct';
                  else if (lyricQuizPickedId === opt.id) cls = 'wrong';
                }
                return `
                  <button type="button" class="lyric-quiz-opt ${cls}" data-lq-pick="${escapeHtml(opt.id)}" ${answered ? 'disabled' : ''}>
                    ${escapeHtml(opt.th)}
                  </button>
                `;
              })
              .join('')}
          </div>

          ${
            lyricQuizPickedId !== null
              ? `
            <div class="vocaloid-hook-box" style="margin-top:4px;">
              <div style="flex:1;">
                <div class="vocaloid-hook-label">
                  ${lyricQuizPickedId === q.item.id ? '🎉 ถูกต้อง! (+8 XP)' : '💡 เฉลยท่อนนี้'} — ${escapeHtml(q.item.song)}
                </div>
                <div class="jp vocaloid-hook-jp">「${escapeHtml(q.item.hookJp)}」</div>
                <div class="muted jp" style="font-size:12.5px;">${escapeHtml(q.item.hookKana)}${showRomaji ? ` • ${escapeHtml(q.item.hookRomaji)}` : ''}</div>
                <div style="font-size:13.5px;margin-top:3px;"><strong>${escapeHtml(q.item.hookTh)}</strong></div>
                ${q.item.tip ? `<div class="muted" style="font-size:12.5px;margin-top:5px;">💡 ${escapeHtml(q.item.tip)}</div>` : ''}
              </div>
              <button type="button" class="btn small miku" id="lq-next-btn">ข้อต่อไป ⏭️</button>
            </div>
          `
              : `<div style="display:flex;justify-content:flex-end;"><button type="button" class="ghost-btn small" id="lq-next-btn">⏭️ สุ่มข้อใหม่</button></div>`
          }
        `
            : `<div class="muted">ไม่พบเพลงที่มีช็อตปักหมุดในหมวดนี้</div>`
        }
      </section>
    `
        : ''
    }

    ${
      oshiTab === 'chorus'
        ? `
      <section class="card">
        <div style="margin-bottom:12px;">
          <span class="pill ${activeChorus.artistGroup === 'ado' ? 'ado' : 'miku'}">🎤 โหมดแกะท่อนฮุกเพลงโปรด + ร้องตาม (Sing-Along)</span>
          <h2 style="margin:6px 0 2px;">เลือกเพลงที่ชอบแล้วแกะทีละคำ + ไวยากรณ์!</h2>
          <div class="muted" style="font-size:13px;">แตะคำย่อยแต่ละป้ายเพื่อฟังเสียงเดี่ยวๆ หรือกดเล่นช้า 0.75x ฝึกร้องตามให้เป๊ะก่อนเปิด MV จริง!</div>
        </div>

        <div class="chorus-song-picker">
          ${CHORUS_BREAKDOWNS.map((c) => {
            const isAct = c.id === activeChorus.id;
            const isDone = masteredSet.has(c.id);
            const isAdo = c.artistGroup === 'ado';
            return `
              <button type="button" class="chorus-song-btn ${isAct ? 'active' : ''} ${isAdo ? 'ado-song' : ''}" data-chorus-pick="${escapeHtml(c.id)}">
                ${isAdo ? '🌹' : '🩵'} ${escapeHtml(c.title)} ${isDone ? '✓' : ''}
              </button>
            `;
          }).join('')}
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding:14px;border-radius:14px;background:var(--surface-soft);margin-bottom:14px;">
          <div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <span class="pill ${activeChorus.artistGroup === 'ado' ? 'ado' : 'miku'}">${activeChorus.artistGroup === 'ado' ? '🌹 Ado' : '🩵 Vocaloid'}</span>
              <span class="pill indigo">${escapeHtml(activeChorus.level)}</span>
              ${masteredSet.has(activeChorus.id) ? '<span class="pill matcha">✓ แกะเพลงนี้จบแล้ว!</span>' : ''}
            </div>
            <h3 style="margin:6px 0 2px;">${escapeHtml(activeChorus.title)} — ${escapeHtml(activeChorus.singer)}</h3>
            <div class="muted" style="font-size:12.5px;">Producer: ${escapeHtml(activeChorus.producer)} • ${escapeHtml(activeChorus.vibe)}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn small miku" id="chorus-play-mv-btn">▶ ฟังท่อนฮุก MV จริง (${formatTimestamp(activeChorus.startSec)})</button>
            <button type="button" class="btn small indigo" id="chorus-shadow-slow-btn">🐢 ร้องตามช้า (0.75x)</button>
            <button type="button" class="btn small matcha" id="chorus-shadow-fast-btn">⚡ สปีดจริง (1.0x)</button>
          </div>
        </div>

        ${activeChorus.lines
          .map(
            (ln, idx) => `
          <div class="chorus-line-card" id="chorus-line-${idx}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
              <div>
                <div class="jp" style="font-size:19px;font-weight:700;">「${escapeHtml(ln.jp)}」</div>
                <div class="muted jp" style="font-size:12.5px;">${escapeHtml(ln.kana)}${showRomaji ? ` • ${escapeHtml(ln.romaji)}` : ''}</div>
                <div style="font-size:14px;margin-top:3px;"><strong>${escapeHtml(ln.th)}</strong></div>
              </div>
              <button type="button" class="speak-btn" data-speak="${escapeHtml(ln.jp)}">🔊 ฟังวรรคนี้</button>
            </div>
            <div class="chorus-tokens-row">
              ${ln.tokens
                .map(
                  (tk) => `
                <button type="button" class="chorus-token-btn" data-speak="${escapeHtml(tk.jp.replace(/〜/g, ''))}" title="แตะเพื่อฟังคำนี้">
                  <strong class="jp">${escapeHtml(tk.jp)}</strong>
                  <span class="muted">${escapeHtml(tk.th)}</span>
                </button>
              `
                )
                .join('')}
            </div>
            <div class="chorus-note">💡 <strong>เกร็ดภาษา:</strong> ${escapeHtml(ln.note)}</div>
          </div>
        `
          )
          .join('')}

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:14px;padding-top:12px;border-top:1px dashed var(--border);">
          <span class="muted" style="font-size:12.5px;">แกะท่อนฮุกจบ 1 เพลงได้ +40 XP และช่วยปลดล็อกเหรียญ 🎤 นักแกะท่อนฮุก!</span>
          <button type="button" class="btn small ${masteredSet.has(activeChorus.id) ? 'matcha' : 'miku'}" id="chorus-toggle-mastered-btn">
            ${masteredSet.has(activeChorus.id) ? '✓ แกะท่อนฮุกเพลงนี้จบแล้ว!' : '✅ ฉันเข้าใจและร้องท่อนฮุกนี้ได้แล้ว!'}
          </button>
        </div>
      </section>
    `
        : ''
    }

    ${
      oshiTab === 'badges'
        ? `
      <section class="card">
        <div style="margin-bottom:14px;">
          <span class="pill amber">🎫 Oshi Milestones &amp; Collectibles</span>
          <h2 style="margin:6px 0 2px;">เหรียญ &amp; แท่งไฟสะสม (${oshi.unlockedCount}/${oshi.badges.length})</h2>
          <div class="muted" style="font-size:13px;">ปลดล็อกของสะสมโอชิจากการเรียนสม่ำเสมอ ทายเพลง แกะท่อนฮุก และฝึกเขียน!</div>
        </div>
        <div class="oshi-badges-grid">
          ${oshi.badges
            .map(
              (b) => `
            <div class="oshi-badge-card ${b.unlocked ? 'unlocked' : 'locked'}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="oshi-badge-icon">${b.icon}</span>
                <span class="pill ${b.unlocked ? 'matcha' : ''}" style="font-size:11px;">${b.unlocked ? '✓ ปลดล็อกแล้ว' : '🔒 ล็อกอยู่'}</span>
              </div>
              <div style="font-weight:700;font-size:14.5px;">${escapeHtml(b.title)}</div>
              <div class="muted" style="font-size:12.5px;">${escapeHtml(b.desc)}</div>
              <div style="font-size:11.5px;margin-top:auto;padding-top:4px;color:${b.unlocked ? 'var(--matcha)' : 'var(--muted)'};font-weight:600;">
                ความคืบหน้า: ${escapeHtml(b.progress)}
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    `
        : ''
    }
  `;
}

// ==========================================
// RENDER & EVENT WIRING
// ==========================================
function render() {
  activeCanvas = null;
  const root = document.getElementById('app-content');
  if (!root) return;

  if (currentView === 'today') root.innerHTML = renderTodayView();
  else if (currentView === 'oshi') root.innerHTML = renderOshiView();
  else if (currentView === 'roadmap') root.innerHTML = renderRoadmapView();
  else if (currentView === 'srs') root.innerHTML = renderSrsView();
  else if (currentView === 'lab') root.innerHTML = renderLabView();
  else if (currentView === 'freewrite') root.innerHTML = renderFreeWriteView();
  else if (currentView === 'travel') root.innerHTML = renderTravelView();
  else if (currentView === 'sync') root.innerHTML = renderSyncView();

  bindViewEvents();
  updateChromeStats();
}

function handleYtSongLinkClick(e) {
  e.stopPropagation();
  stopSpeaking();
  if (activeSongVideoId) {
    closeInAppSong({ allowResumeLofi: false });
  }
  if (lofiPlayer.getState().playing) {
    lofiPlayer.stop();
    showToast('🎵 เปิดเพลงจริงบน YouTube แล้ว (พักเพลง Lofi ให้ชั่วคราว)');
  }
}

function handlePlayInAppSongClick(e) {
  e.stopPropagation();
  const btn = e.currentTarget;
  playInAppSong({
    videoId: btn.dataset.playYtId,
    itemId: btn.dataset.playItemId || null,
    word: btn.dataset.playWord || '',
    title: btn.dataset.playYtTitle,
    ytUrl: btn.dataset.playYtUrl,
  });
}

function bindViewEvents() {
  // Global speak buttons inside current view
  document.querySelectorAll('[data-speak]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      speakJapanese(el.dataset.speak, state.settings.speechRate || 0.85);
    });
  });

  // Global quick theme chips (Today banner, Oshi Studio, Settings)
  document.querySelectorAll('[data-quick-theme]').forEach((el) => {
    el.addEventListener('click', () => {
      setOshiTheme(el.dataset.quickTheme);
    });
  });

  // Global in-app Vocaloid song mini-player buttons
  document.querySelectorAll('[data-play-yt-id]').forEach((el) => {
    el.addEventListener('click', handlePlayInAppSongClick);
  });

  // Global YouTube real-song links (prevent parent card flip & pause Lofi so audio doesn't clash)
  document.querySelectorAll('[data-yt-song-link]').forEach((el) => {
    el.addEventListener('click', handleYtSongLinkClick);
  });

  // In-view shortcut links to another top-level view
  document.querySelectorAll('[data-view-jump]').forEach((el) => {
    el.addEventListener('click', () => {
      if (el.dataset.viewJump === 'srs') refreshSrsQueue();
      setView(el.dataset.viewJump);
    });
  });

  if (currentView === 'today') bindTodayEvents();
  else if (currentView === 'oshi') bindOshiEvents();
  else if (currentView === 'roadmap') bindRoadmapEvents();
  else if (currentView === 'srs') bindSrsEvents();
  else if (currentView === 'lab') bindLabEvents();
  else if (currentView === 'freewrite') bindFreeWriteEvents();
  else if (currentView === 'travel') bindTravelEvents();
  else if (currentView === 'sync') bindSyncEvents();
}

function bindFreeWriteEvents() {
  const cur = ensureFreeWriteReady();
  const canvasEl = document.getElementById('freewrite-canvas');

  const updateBanner = (text, kind) => {
    freeWrite.statusText = text;
    freeWrite.statusKind = kind;
    const b = document.getElementById('fw-status-banner');
    if (b) {
      b.textContent = text;
      b.className = `writing-status ${kind === 'pass' ? 'pass' : kind === 'warn' ? 'warn' : ''}`;
    }
    if (canvasEl) {
      canvasEl.classList.toggle('pass', kind === 'pass');
      canvasEl.classList.toggle('try-again', kind === 'warn');
    }
  };

  const advanceNext = (wasSkipped = false) => {
    freeWriteRunId += 1;
    clearTimeout(freeWriteTimer);
    freeWrite.advancing = false;
    freeWrite.dictationRevealed = false;
    if (wasSkipped) {
      freeWrite.combo = 0;
    }
    if (!freeWrite.queue.length) {
      refillFreeWriteQueue(cur.char);
    }
    freeWrite.current = freeWrite.queue.shift();
    if (!freeWrite.queue.length) {
      refillFreeWriteQueue(freeWrite.current?.char || null);
    }
    const next = freeWrite.current;
    freeWrite.statusText = freeWrite.dictationMode
      ? `🎧 ฟังเสียงตัวต่อไป (${next.th}) แล้วลองเขียนลงกระดานเลยครับ!`
      : wasSkipped
        ? `เปลี่ยนมาเป็นตัว 「${next.char}」 (${next.th}) แล้ว — ลองเขียนได้เลยครับ`
        : `เยี่ยม! ต่อไปลองเขียนตัว 「${next.char}」 (${next.th}) ได้เลย`;
    freeWrite.statusKind = 'idle';
    render();
    if ((freeWrite.speakOnNext || freeWrite.dictationMode) && next) {
      speakJapanese(next.speak, state.settings.speechRate || 0.85);
    }
  };

  const runEval = async (explicitClick = false) => {
    if (!activeCanvas || activeCanvas.isDrawing || freeWrite.advancing) return;
    const res = activeCanvas.evaluateDrawing();
    if (!res.ready) {
      if (explicitClick) updateBanner(res.hint, 'warn');
      return;
    }

    if (res.passed) {
      freeWrite.advancing = true;
      const myRunId = ++freeWriteRunId;
      activeCanvas.setLocked(true);

      // Reveal character on dictation pass
      const charDisp = document.getElementById('fw-char-display');
      if (charDisp && freeWrite.dictationMode) {
        charDisp.textContent = cur.char;
        charDisp.classList.remove('masked');
      }

      freeWrite.sessionCount += 1;
      freeWrite.combo += 1;
      freeWrite.bestCombo = Math.max(freeWrite.bestCombo, freeWrite.combo);
      freeWrite.recent = [
        { char: cur.char, th: cur.th, romaji: cur.romaji, speak: cur.speak },
        ...freeWrite.recent,
      ].slice(0, 12);

      state.freeWriteTotal = (Number(state.freeWriteTotal) || 0) + 1;
      freeWrite.unsyncedCount += 1;
      saveLocalState(state);

      if (freeWrite.sessionCount % 5 === 0) {
        logStudyMinutes(1);
        freeWrite.unsyncedCount = 0;
        persistAndSync();
      }

      const sessionEl = document.getElementById('fw-stat-session');
      const comboEl = document.getElementById('fw-stat-combo');
      const totalEl = document.getElementById('fw-stat-total');
      if (sessionEl) sessionEl.textContent = `${freeWrite.sessionCount} ตัว`;
      if (comboEl) comboEl.textContent = `${freeWrite.combo} 🔥`;
      if (totalEl) totalEl.textContent = `${state.freeWriteTotal} ตัว`;

      updateBanner(
        `${res.hint} 「${cur.char}」 (${cur.th}) • ความแม่นยำ ${res.score}% — กำลังอ่านเสียงและเปลี่ยนตัวถัดไป...`,
        'pass'
      );

      playChime('pass');
      const rate = state.settings.speechRate || 0.85;
      const minWait = new Promise((r) => setTimeout(r, 900));
      const speechWait = Promise.race([
        speakJapanese(cur.speak, rate).catch(() => false),
        new Promise((r) => setTimeout(r, 2200)),
      ]);
      await Promise.all([minWait, speechWait]);

      if (myRunId !== freeWriteRunId || currentView !== 'freewrite') return;
      advanceNext(false);
    } else {
      if (explicitClick) playChime('try');
      updateBanner(res.hint, explicitClick || res.precision < 58 ? 'warn' : 'idle');
    }
  };

  if (canvasEl) {
    const showGuideInit = freeWrite.dictationMode
      ? freeWrite.dictationRevealed
      : getFreeWriteOpacity(freeWrite.guideLevel) > 0;
    const opacity = freeWrite.dictationMode ? 0.14 : getFreeWriteOpacity(freeWrite.guideLevel);
    activeCanvas = new WritingCanvas(canvasEl, {
      guideChar: cur.char,
      showGuide: showGuideInit,
      guideOpacity: opacity > 0 ? opacity : 0.16,
      onStrokeStart: () => {
        clearTimeout(freeWriteTimer);
      },
      onStrokeEnd: () => {
        clearTimeout(freeWriteTimer);
        freeWriteTimer = setTimeout(() => runEval(false), 650);
      },
    });
  }

  document.querySelectorAll('[data-fw-pool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      resetFreeWriteQueue(btn.dataset.fwPool, null, 'all');
      render();
      if (freeWrite.dictationMode && freeWrite.current) {
        speakJapanese(freeWrite.current.speak, state.settings.speechRate || 0.85);
      }
    });
  });

  document.querySelectorAll('[data-fw-row]').forEach((btn) => {
    btn.addEventListener('click', () => {
      resetFreeWriteQueue(null, null, btn.dataset.fwRow);
      render();
      if (freeWrite.dictationMode && freeWrite.current) {
        speakJapanese(freeWrite.current.speak, state.settings.speechRate || 0.85);
      }
    });
  });

  document.querySelectorAll('[data-fw-order]').forEach((btn) => {
    btn.addEventListener('click', () => {
      resetFreeWriteQueue(null, btn.dataset.fwOrder, null);
      render();
    });
  });

  document.querySelectorAll('[data-fw-guide]').forEach((btn) => {
    btn.addEventListener('click', () => {
      freeWrite.guideLevel = btn.dataset.fwGuide;
      const opacity = getFreeWriteOpacity(freeWrite.guideLevel);
      if (activeCanvas) {
        activeCanvas.setGuideOpacity(opacity > 0 ? opacity : 0.16);
        activeCanvas.setShowGuide(opacity > 0);
      }
      document.querySelectorAll('[data-fw-guide]').forEach((b) => {
        b.classList.toggle('active', b.dataset.fwGuide === freeWrite.guideLevel);
      });
    });
  });

  document.getElementById('fw-dictation-mode')?.addEventListener('change', (e) => {
    freeWrite.dictationMode = e.target.checked;
    freeWrite.dictationRevealed = false;
    freeWrite.statusText = freeWrite.dictationMode
      ? `🎧 โหมดฟังเสียงแล้วเขียน: ฟังเสียง (${cur.th}) แล้วลองเขียนลงกระดานเลยครับ!`
      : `กลับมาโหมดปกติแล้ว ลองเขียนตัว 「${cur.char}」 (${cur.th}) ได้เลย`;
    freeWrite.statusKind = 'idle';
    render();
    if (freeWrite.dictationMode) {
      speakJapanese(cur.speak, state.settings.speechRate || 0.85);
    }
  });

  document.getElementById('fw-speak-on-next')?.addEventListener('change', (e) => {
    freeWrite.speakOnNext = e.target.checked;
    if (freeWrite.speakOnNext) {
      speakJapanese(cur.speak, state.settings.speechRate || 0.85);
    }
  });

  document.getElementById('fw-speak-btn')?.addEventListener('click', () => {
    speakJapanese(cur.speak, state.settings.speechRate || 0.85);
  });

  document.getElementById('fw-check-btn')?.addEventListener('click', () => runEval(true));
  document.getElementById('fw-undo-btn')?.addEventListener('click', () => activeCanvas?.undo());
  document.getElementById('fw-clear-btn')?.addEventListener('click', () => {
    if (!activeCanvas || freeWrite.advancing) return;
    activeCanvas.clear();
    updateBanner('ล้างกระดานแล้ว ลองเขียนใหม่อีกครั้งได้เลยครับ', 'idle');
  });
  document.getElementById('fw-peek-btn')?.addEventListener('click', () => {
    if (freeWrite.dictationMode) {
      freeWrite.dictationRevealed = !freeWrite.dictationRevealed;
      render();
      return;
    }
    if (!activeCanvas) return;
    if (!activeCanvas.showGuide && activeCanvas.guideOpacity <= 0) {
      activeCanvas.setGuideOpacity(0.16);
    }
    activeCanvas.setShowGuide(!activeCanvas.showGuide);
  });
  document.getElementById('fw-skip-btn')?.addEventListener('click', () => advanceNext(true));
}

function bindCanvasControls(canvasEl, initialChar) {
  if (!canvasEl) return;
  let currentChar = initialChar;
  activeCanvas = new WritingCanvas(canvasEl, { guideChar: currentChar, showGuide: true });

  document.getElementById('canvas-undo-btn')?.addEventListener('click', () => activeCanvas.undo());
  document.getElementById('canvas-clear-btn')?.addEventListener('click', () => activeCanvas.clear());
  document.getElementById('canvas-guide-btn')?.addEventListener('click', () => {
    activeCanvas.setShowGuide(!activeCanvas.showGuide);
  });
  document.getElementById('canvas-speak-btn')?.addEventListener('click', () => {
    speakJapanese(activeCanvas.guideChar, state.settings.speechRate || 0.85);
  });
}

function bindOshiEvents() {
  document.querySelectorAll('[data-oshi-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      oshiTab = btn.dataset.oshiTab;
      render();
    });
  });

  document.getElementById('oshi-open-music-lib-btn')?.addEventListener('click', () => {
    labTab = 'vocaloid';
    setView('lab');
  });

  // Lyric Listening Quiz bindings
  document.querySelectorAll('[data-lq-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      lyricQuizFilter = btn.dataset.lqFilter;
      ensureLyricQuizQuestion(true);
      render();
    });
  });

  document.getElementById('lq-hint-btn')?.addEventListener('click', () => {
    lyricQuizShowHint = true;
    render();
  });

  document.getElementById('lq-play-clip-btn')?.addEventListener('click', () => {
    const q = ensureLyricQuizQuestion(false);
    if (!q) return;
    playInAppSong({
      videoId: q.videoId,
      itemId: q.item.id,
      word: lyricQuizPickedId ? q.item.word : '🎧 ทายคำจากช็อตนี้',
      title: lyricQuizShowHint || lyricQuizPickedId ? q.item.song : '🎧 โจทย์ทายคำจากช็อตเพลง',
      ytUrl: getVocaloidYoutubeUrl(q.item),
      forceStartSec: q.startSec,
      alwaysPlay: true,
    });
  });

  document.querySelectorAll('[data-lq-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (lyricQuizPickedId !== null) return;
      const q = ensureLyricQuizQuestion(false);
      if (!q) return;
      const pickedId = btn.dataset.lqPick;
      lyricQuizPickedId = pickedId;
      const isRight = pickedId === q.item.id;
      if (!state.lyricQuizStats || typeof state.lyricQuizStats !== 'object') {
        state.lyricQuizStats = { played: 0, correct: 0, bestStreak: 0 };
      }
      state.lyricQuizStats.played += 1;
      if (isRight) {
        state.lyricQuizStats.correct += 1;
        lyricQuizSessionStreak += 1;
        state.lyricQuizStats.bestStreak = Math.max(state.lyricQuizStats.bestStreak || 0, lyricQuizSessionStreak);
        logStudyMinutes(1);
        playChime('complete');
        showToast(`🎉 ถูกต้อง! 「${q.item.word}」 = ${q.item.th} (+8 XP)`);
      } else {
        lyricQuizSessionStreak = 0;
        playChime('pass');
        showToast(`💡 คำตอบคือ: ${q.item.th}`);
      }
      persistAndSync();
      render();
    });
  });

  document.getElementById('lq-next-btn')?.addEventListener('click', () => {
    ensureLyricQuizQuestion(true);
    render();
  });

  // Chorus Breakdown bindings
  document.querySelectorAll('[data-chorus-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeChorusId = btn.dataset.chorusPick;
      stopSpeaking();
      render();
    });
  });

  const activeChorus = CHORUS_BREAKDOWNS.find((c) => c.id === activeChorusId) || CHORUS_BREAKDOWNS[0];

  document.getElementById('chorus-play-mv-btn')?.addEventListener('click', () => {
    playInAppSong({
      videoId: activeChorus.videoId,
      itemId: activeChorus.id,
      word: `ท่อนฮุก ${activeChorus.title}`,
      title: `${activeChorus.title} — ${activeChorus.singer}`,
      ytUrl: buildYoutubeWatchUrl(activeChorus.videoId, activeChorus.startSec),
      forceStartSec: activeChorus.startSec,
      alwaysPlay: true,
    });
  });

  const runChorusShadow = async (rate, label) => {
    showToast(`🎤 เริ่มฝึกร้องตามท่อนฮุก (${label})...`);
    await playShadowingSequence(
      activeChorus.lines.map((l) => ({ jp: l.jp })),
      rate,
      (idx) => {
        document.querySelectorAll('[id^="chorus-line-"]').forEach((el) => el.classList.remove('speaking'));
        if (idx >= 0) document.getElementById(`chorus-line-${idx}`)?.classList.add('speaking');
      }
    );
    document.querySelectorAll('[id^="chorus-line-"]').forEach((el) => el.classList.remove('speaking'));
  };

  document.getElementById('chorus-shadow-slow-btn')?.addEventListener('click', () => runChorusShadow(0.75, 'ช้า 0.75x'));
  document.getElementById('chorus-shadow-fast-btn')?.addEventListener('click', () => runChorusShadow(1.0, 'สปีดจริง 1.0x'));

  document.getElementById('chorus-toggle-mastered-btn')?.addEventListener('click', () => {
    const list = Array.isArray(state.masteredSongs) ? [...state.masteredSongs] : [];
    const idx = list.indexOf(activeChorus.id);
    if (idx >= 0) {
      list.splice(idx, 1);
      state.masteredSongs = list;
      showToast('เอาเครื่องหมายจบเพลงนี้ออกแล้ว');
    } else {
      list.push(activeChorus.id);
      state.masteredSongs = list;
      logStudyMinutes(5);
      playChime('complete');
      showToast(`🎉 สุดยอด! แกะท่อนฮุก ${activeChorus.title} จบแล้ว! (+40 XP)`);
    }
    persistAndSync();
    render();
  });
}

function bindTodayEvents() {
  const lesson = getDayLesson(state.currentDay, state.settings.musicMode || 'mix');

  document.querySelectorAll('[data-music-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.musicMode;
      if (!['mix', 'vocaloid', 'ado'].includes(nextMode)) return;
      state.settings.musicMode = nextMode;
      persistAndSync();
      const labels = { mix: '🩵🌹 ผสม Vocaloid × Ado', vocaloid: '🩵 Vocaloid ล้วน', ado: '🌹 Ado ล้วน' };
      showToast(`🎵 เปลี่ยนโหมดเพลงประจำวันเป็น ${labels[nextMode]} แล้ว!`);
      render();
    });
  });

  document.getElementById('prev-day-btn')?.addEventListener('click', () => {
    if (state.currentDay > 1) {
      state.currentDay -= 1;
      persistAndSync();
      render();
    }
  });
  document.getElementById('next-day-btn')?.addEventListener('click', () => {
    if (state.currentDay < 360) {
      state.currentDay += 1;
      persistAndSync();
      render();
    }
  });
  document.getElementById('jump-today-map')?.addEventListener('click', () => setView('roadmap'));

  document.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.dailyMode = btn.dataset.mode;
      persistAndSync();
      render();
    });
  });

  document.getElementById('timer-toggle-btn')?.addEventListener('click', toggleTimer);
  document.getElementById('timer-reset-btn')?.addEventListener('click', () => {
    clearInterval(timerInterval);
    timerRunning = false;
    timerSeconds = 0;
    const el = document.getElementById('session-timer-val');
    if (el) el.textContent = '00:00';
    const b = document.getElementById('timer-toggle-btn');
    if (b) b.textContent = 'เริ่มจับเวลา';
  });

  // Checkboxes & Quick-Jump Anchors
  document.querySelectorAll('[data-block-check]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const id = cb.dataset.blockCheck;
      state.dailyChecks[lesson.day] = state.dailyChecks[lesson.day] || {};
      state.dailyChecks[lesson.day][id] = cb.checked;
      const blk = lesson.blocks.find((b) => b.id === id);
      const mins = blk ? (state.settings.dailyMode === 'express' ? blk.expressMin : blk.standardMin) : 3;
      if (cb.checked) logStudyMinutes(Math.min(5, mins));
      persistAndSync();
      render();
    });
  });

  document.querySelectorAll('[data-scroll-anchor]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = document.getElementById(btn.dataset.scrollAnchor);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // Complete Day button (logs realistic remaining minutes without double-counting timer)
  document.getElementById('complete-day-btn')?.addEventListener('click', () => {
    const already = state.completedDays.includes(lesson.day);
    if (!already) {
      const mode = state.settings.dailyMode || 'standard';
      const targetMins = lesson.blocks.reduce((s, b) => s + (mode === 'express' ? b.expressMin : b.standardMin), 0);
      const alreadyToday = Number((state.studyLog || {})[getTodayDateKey()] || 0);
      const delta = alreadyToday < targetMins ? Math.max(5, targetMins - alreadyToday) : 2;
      state.completedDays = Array.from(new Set([...state.completedDays, lesson.day])).sort((a, b) => a - b);
      state.dailyChecks[lesson.day] = { srs: true, core: true, vocaloid: true, shadowing: true, quiz: true };
      logStudyMinutes(delta);
      playChime('complete');
      showToast(`🎉 ยอดเยี่ยม! เรียนจบ Day ${lesson.day} แล้ว!`);
    } else if (state.currentDay < 360) {
      state.currentDay += 1;
      showToast(`ลุยต่อ Day ${state.currentDay}!`);
    }
    persistAndSync();
    render();
  });

  // Jump from Today's Kanji card straight to Writing Canvas in Lab
  document.querySelectorAll('[data-kanji-write]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ch = btn.dataset.kanjiWrite;
      const found = KANJI_LIST.find((k) => k.char === ch);
      labSelectedChar = found
        ? { char: found.char, th: found.th, mnemonic: found.words[0] || '' }
        : { char: ch, th: 'คันจิ', mnemonic: '' };
      labTab = 'canvas';
      setView('lab');
    });
  });

  // Active Vocab Recall controls
  document.getElementById('toggle-vocab-recall')?.addEventListener('click', () => {
    vocabRecallMode = !vocabRecallMode;
    vocabRevealed = new Set();
    render();
    showToast(vocabRecallMode ? '🧠 เปิดโหมดปิดคำแปลคำศัพท์แล้ว ลองนึกคำแปลก่อนแตะเปิดนะ!' : 'แสดงคำแปลคำศัพท์ทั้งหมดแล้ว');
  });
  document.getElementById('reset-vocab-recall')?.addEventListener('click', () => {
    vocabRevealed = new Set();
    render();
  });
  document.querySelectorAll('[data-vocab-reveal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      vocabRevealed.add(btn.dataset.vocabReveal);
      if (btn.dataset.revealSpeak) speakJapanese(btn.dataset.revealSpeak, state.settings.speechRate || 0.85);
      render();
    });
  });

  // Daily Vocaloid / Hatsune Miku controls
  document.getElementById('play-vocaloid-hooks-btn')?.addEventListener('click', () => {
    const seq = (lesson.vocaloidItems || []).map((v) => ({ jp: v.hookJp }));
    if (seq.length) {
      playShadowingSequence(seq, state.settings.speechRate || 0.85);
      showToast('🎵 กำลังอ่านท่อนจำจากเพลง Vocaloid วันนี้ทีละท่อน...');
    }
  });
  document.getElementById('toggle-vocaloid-recall')?.addEventListener('click', () => {
    vocaloidRecallMode = !vocaloidRecallMode;
    vocaloidRevealed = new Set();
    render();
    showToast(vocaloidRecallMode ? '🎤 ปิดคำแปลศัพท์เพลง Miku แล้ว — ลองทายดูนะ!' : 'แสดงคำแปลศัพท์เพลง Miku ทั้งหมดแล้ว');
  });
  document.querySelectorAll('[data-voc-reveal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      vocaloidRevealed.add(`${lesson.day}_${btn.dataset.vocReveal}`);
      if (btn.dataset.revealSpeak) speakJapanese(btn.dataset.revealSpeak, state.settings.speechRate || 0.85);
      render();
    });
  });
  const openVocaloidLibrary = () => {
    labTab = 'vocaloid';
    setView('lab');
  };
  document.getElementById('open-vocaloid-library-btn')?.addEventListener('click', openVocaloidLibrary);
  document.getElementById('booster-vocaloid-lib')?.addEventListener('click', openVocaloidLibrary);
  document.getElementById('mark-vocaloid-done-btn')?.addEventListener('click', () => {
    const alreadyDone = Boolean(state.dailyChecks[lesson.day]?.vocaloid);
    state.dailyChecks[lesson.day] = { ...(state.dailyChecks[lesson.day] || {}), vocaloid: true };
    if (!alreadyDone) {
      logStudyMinutes(4);
      playChime('pass');
      showToast('🎤 บันทึกการท่องจำศัพท์เพลง Miku วันนี้แล้ว! (+4 นาที)');
    } else {
      showToast('✓ บันทึกศัพท์เพลง Miku วันนี้ไว้แล้วครับ');
    }
    persistAndSync();
    render();
  });

  // Guided Auto-Advance Writing Drill on Kana days
  const drill = ensureWritingDrill(lesson);
  const todayCanvas = document.getElementById('today-writing-canvas');

  const advanceDrill = (wasSkipped = false) => {
    clearTimeout(writingAdvanceTimer);
    drill.advancing = false;
    const items = lesson.kanaItems;
    if (drill.index + 1 < items.length) {
      drill.index += 1;
      drill.statusText = wasSkipped
        ? `ข้ามมาตัว 「${items[drill.index].char}」 แล้ว — ลองเขียนตัวนี้เลยครับ`
        : `เยี่ยม! ต่อไปลองเขียนตัว 「${items[drill.index].char}」 (${items[drill.index].th})`;
      drill.statusKind = 'idle';
      render();
    } else if (drill.round < drill.totalRounds) {
      drill.round += 1;
      drill.index = 0;
      drill.statusText = `🔥 ขึ้นรอบที่ ${drill.round}/${drill.totalRounds}! รอยจางลงแล้ว ลองเขียน 「${items[0].char}」 ดูนะครับ`;
      drill.statusKind = 'idle';
      showToast(`ผ่านรอบที่ ${drill.round - 1}! ลุยต่อรอบที่ ${drill.round}/${drill.totalRounds}`);
      render();
    } else {
      drill.finished = true;
      drill.statusKind = 'pass';
      playChime('complete');
      state.dailyChecks[lesson.day] = { ...(state.dailyChecks[lesson.day] || {}), core: true };
      logStudyMinutes(5);
      persistAndSync();
      showToast('🎉 คัดตัวอักษรครบทุกรอบแล้ว! ไปลุยแบบทดสอบต่อเลย');
      render();
      setTimeout(() => {
        document.getElementById('daily-quiz-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 1400);
    }
  };

  if (todayCanvas && lesson.kanaItems.length > 0 && !drill.finished) {
    const curItem = lesson.kanaItems[Math.min(drill.index, lesson.kanaItems.length - 1)];
    const updateBanner = (text, kind) => {
      drill.statusText = text;
      drill.statusKind = kind;
      const b = document.getElementById('writing-status-banner');
      if (b) {
        b.textContent = text;
        b.className = `writing-status ${kind === 'pass' ? 'pass' : kind === 'warn' ? 'warn' : ''}`;
      }
      todayCanvas.classList.toggle('pass', kind === 'pass');
      todayCanvas.classList.toggle('try-again', kind === 'warn');
    };

    const runEvaluation = (explicitClick = false) => {
      if (!activeCanvas || activeCanvas.isDrawing || drill.advancing) return;
      const res = activeCanvas.evaluateDrawing();
      if (!res.ready) {
        if (explicitClick) updateBanner(res.hint, 'warn');
        return;
      }
      if (res.passed) {
        drill.advancing = true;
        activeCanvas.setLocked(true);
        updateBanner(`${res.hint} (ความแม่นยำ ${res.score}%) — กำลังเปลี่ยนเป็นตัวถัดไป...`, 'pass');
        playChime('pass');
        speakJapanese(curItem.char, state.settings.speechRate || 0.85);
        clearTimeout(writingAdvanceTimer);
        writingAdvanceTimer = setTimeout(() => advanceDrill(false), 950);
      } else {
        if (explicitClick) playChime('try');
        updateBanner(res.hint, explicitClick || res.precision < 58 ? 'warn' : 'idle');
      }
    };

    activeCanvas = new WritingCanvas(todayCanvas, {
      guideChar: curItem.char,
      showGuide: true,
      guideOpacity: getGuideOpacityForRound(drill.round),
      onStrokeStart: () => {
        clearTimeout(writingAdvanceTimer);
      },
      onStrokeEnd: () => {
        clearTimeout(writingAdvanceTimer);
        writingAdvanceTimer = setTimeout(() => runEvaluation(false), 650);
      },
    });

    document.getElementById('canvas-check-btn')?.addEventListener('click', () => runEvaluation(true));
    document.getElementById('canvas-undo-btn')?.addEventListener('click', () => activeCanvas.undo());
    document.getElementById('canvas-clear-btn')?.addEventListener('click', () => {
      activeCanvas.clear();
      updateBanner('ล้างกระดานแล้ว ลองเขียนใหม่ตามรอยจางๆ ได้เลยครับ', 'idle');
    });
    document.getElementById('canvas-guide-btn')?.addEventListener('click', () => {
      activeCanvas.setShowGuide(!activeCanvas.showGuide);
    });
    document.getElementById('canvas-speak-btn')?.addEventListener('click', () => {
      speakJapanese(curItem.char, state.settings.speechRate || 0.85);
    });
    document.getElementById('canvas-skip-btn')?.addEventListener('click', () => advanceDrill(true));

    document.getElementById('drill-rounds-select')?.addEventListener('change', (e) => {
      drill.totalRounds = Number(e.target.value) || 3;
      if (drill.round > drill.totalRounds) drill.round = drill.totalRounds;
      render();
    });

    document.querySelectorAll('[data-drill-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearTimeout(writingAdvanceTimer);
        drill.advancing = false;
        drill.index = Number(btn.dataset.drillJump);
        const picked = lesson.kanaItems[drill.index];
        drill.statusText = `เลือกฝึกตัว 「${picked.char}」 (${picked.th}) — ลากเส้นได้เลยครับ`;
        drill.statusKind = 'idle';
        speakJapanese(picked.char, state.settings.speechRate || 0.85);
        render();
      });
    });
  }

  document.getElementById('go-next-quiz-btn')?.addEventListener('click', () => {
    document.getElementById('daily-quiz-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  document.getElementById('restart-writing-drill-btn')?.addEventListener('click', () => {
    clearTimeout(writingAdvanceTimer);
    writingDrill = {
      day: lesson.day,
      totalRounds: writingDrill.totalRounds || 3,
      round: 1,
      index: 0,
      finished: false,
      statusText: 'เริ่มฝึกคัดใหม่ตั้งแต่รอบที่ 1 ได้เลยครับ!',
      statusKind: 'idle',
      advancing: false,
    };
    render();
  });

  // Speech rate, audio engine & Shadowing
  document.getElementById('speech-rate-select')?.addEventListener('change', (e) => {
    state.settings.speechRate = Number(e.target.value);
    persistAndSync();
  });

  document.getElementById('audio-engine-select')?.addEventListener('change', (e) => {
    state.settings.audioEngine = e.target.value;
    setAudioEngine(state.settings.audioEngine);
    persistAndSync();
    speakJapanese('こんにちは', state.settings.speechRate || 0.85);
    showToast('เปลี่ยนแหล่งเสียงอ่านเรียบร้อยแล้ว');
  });

  const runShadowing = async (rate, label) => {
    showToast(`🎧 ${label} — ฟังแล้วพูดออกเสียงตามเลยครับ`);
    const completed = await playShadowingSequence(lesson.shadowingSentences, rate, (idx) => {
      document.querySelectorAll('[id^="shadow-row-"]').forEach((r) => r.classList.remove('speaking'));
      if (idx >= 0) document.getElementById(`shadow-row-${idx}`)?.classList.add('speaking');
    });
    if (completed && currentView === 'today' && state.currentDay === lesson.day) {
      state.dailyChecks[lesson.day] = { ...(state.dailyChecks[lesson.day] || {}), shadowing: true };
      logStudyMinutes(3);
      persistAndSync();
      render();
      showToast('🗣️ ฝึกพูดตามครบรอบแล้ว! ติ๊กผ่านให้เรียบร้อย');
    }
  };

  document.getElementById('play-shadow-slow-btn')?.addEventListener('click', () => {
    runShadowing(0.75, 'รอบที่ 1: ช้า (0.75x)');
  });

  document.getElementById('play-shadow-normal-btn')?.addEventListener('click', () => {
    runShadowing(1.0, 'รอบที่ 2: สปีดปกติ (1.0x)');
  });

  document.getElementById('play-shadowing-btn')?.addEventListener('click', () => {
    runShadowing(state.settings.speechRate || 0.85, `สปีด ${state.settings.speechRate || 0.85}x`);
  });

  document.getElementById('play-today-dialogue')?.addEventListener('click', () => {
    if (lesson.travelItem) {
      playShadowingSequence(lesson.travelItem.dialogues, state.settings.speechRate || 0.85);
    }
  });

  document.getElementById('stop-audio-btn')?.addEventListener('click', () => {
    stopSpeaking();
    document.querySelectorAll('[id^="shadow-row-"]').forEach((r) => r.classList.remove('speaking'));
  });

  // Quiz
  document.getElementById('retry-quiz-btn')?.addEventListener('click', () => {
    lesson.quiz.forEach((_, i) => {
      delete quizAnswers[`${lesson.day}_${i}`];
    });
    render();
    showToast('🔄 รีเซ็ตแบบทดสอบแล้ว ลองทำใหม่อีกรอบได้เลย!');
  });

  document.querySelectorAll('[data-quiz-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qIdx = Number(btn.dataset.quizQ);
      const opt = btn.dataset.quizOpt;
      quizAnswers[`${lesson.day}_${qIdx}`] = opt;

      // Check if all questions answered
      const answeredCount = lesson.quiz.filter((_, i) => quizAnswers[`${lesson.day}_${i}`] !== undefined).length;
      if (answeredCount === lesson.quiz.length) {
        const score = lesson.quiz.filter((q, i) => quizAnswers[`${lesson.day}_${i}`] === q.answer).length;
        const prev = state.quizScores[lesson.day]?.best || 0;
        state.quizScores[lesson.day] = { best: Math.max(prev, score), last: score, total: lesson.quiz.length };
        state.dailyChecks[lesson.day] = { ...(state.dailyChecks[lesson.day] || {}), quiz: true };
        logStudyMinutes(5);
        playChime(score >= Math.ceil(lesson.quiz.length * 0.7) ? 'complete' : 'pass');
        showToast(`ได้คะแนนควิซ ${score}/${lesson.quiz.length} คะแนน!`);
        persistAndSync();
      }
      render();
    });
  });
}

function bindRoadmapEvents() {
  document.querySelectorAll('[data-phase-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      roadmapPhaseFilter = Number(btn.dataset.phaseFilter);
      render();
    });
  });

  document.querySelectorAll('[data-jump-day]').forEach((tile) => {
    tile.addEventListener('click', () => {
      state.currentDay = Number(tile.dataset.jumpDay);
      persistAndSync();
      setView('today');
    });
  });
}

function bindSrsEvents() {
  document.querySelectorAll('[data-srs-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      srsFilter = btn.dataset.srsFilter;
      refreshSrsQueue();
      render();
    });
  });

  const flip = () => {
    if (!srsFlipped) {
      srsFlipped = true;
      render();
    }
  };
  document.getElementById('srs-card-box')?.addEventListener('click', flip);
  document.getElementById('srs-flip-btn')?.addEventListener('click', flip);

  document.querySelectorAll('[data-srs-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const quality = Number(btn.dataset.srsRate);
      const card = srsQueue.shift();
      if (card) {
        state.srs[card.id] = reviewCard(state.srs[card.id], quality);
        if (quality === 1) {
          // Put back near end of current queue
          srsQueue.push(card);
        }
        logStudyMinutes(1);
        persistAndSync();
      }
      srsFlipped = false;
      render();
    });
  });

  document.getElementById('srs-practice-again')?.addEventListener('click', () => {
    const maxLearned = Math.max(state.currentDay, ...(state.completedDays || [1]));
    let all = getSrsItemsUpToDay(maxLearned);
    if (srsFilter !== 'all') all = all.filter((x) => x.type === srsFilter);
    srsQueue = all.slice(0, 15);
    srsFlipped = false;
    render();
  });
}

function bindLabEvents() {
  document.querySelectorAll('[data-lab-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      labTab = btn.dataset.labTab;
      if (labTab === 'hiragana' && !HIRAGANA.some((x) => x.char === labSelectedChar.char)) {
        labSelectedChar = HIRAGANA[0];
      } else if (labTab === 'katakana' && !KATAKANA.some((x) => x.char === labSelectedChar.char)) {
        labSelectedChar = KATAKANA[0];
      }
      render();
    });
  });

  document.querySelectorAll('[data-lab-pick]').forEach((cell) => {
    cell.addEventListener('click', () => {
      const ch = cell.dataset.labPick;
      const pool = labTab === 'katakana' ? KATAKANA : HIRAGANA;
      const found = pool.find((x) => x.char === ch);
      if (found) {
        labSelectedChar = found;
        speakJapanese(found.char, state.settings.speechRate || 0.85);
        render();
      }
    });
  });

  document.getElementById('lab-go-write')?.addEventListener('click', () => {
    labTab = 'canvas';
    render();
  });

  const labCanvas = document.getElementById('lab-writing-canvas');
  if (labCanvas) {
    bindCanvasControls(labCanvas, labSelectedChar.char);
    document.getElementById('apply-custom-char')?.addEventListener('click', () => {
      const val = document.getElementById('custom-char-input')?.value.trim();
      const firstChar = val ? Array.from(val)[0] : '';
      if (firstChar) {
        labSelectedChar = { char: firstChar, th: 'ตัวกำหนดเอง', mnemonic: '' };
        render();
      }
    });
    document.getElementById('random-hira-char')?.addEventListener('click', () => {
      labSelectedChar = HIRAGANA[Math.floor(Math.random() * HIRAGANA.length)];
      render();
    });
    document.getElementById('random-kata-char')?.addEventListener('click', () => {
      labSelectedChar = KATAKANA[Math.floor(Math.random() * KATAKANA.length)];
      render();
    });
    document.getElementById('random-kanji-char')?.addEventListener('click', () => {
      const k = KANJI_LIST[Math.floor(Math.random() * KANJI_LIST.length)];
      labSelectedChar = { char: k.char, th: k.th, mnemonic: k.words[0] };
      render();
    });
  }

  document.querySelectorAll('[data-kanji-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      kanjiFilter = btn.dataset.kanjiFilter;
      render();
    });
  });

  // Vocaloid Song Library tab bindings (updates #voclib-results in-place so typing never loses focus)
  const bindVocLibResults = () => {
    const container = document.getElementById('voclib-results');
    if (!container) return;
    container.querySelectorAll('[data-speak]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        speakJapanese(el.dataset.speak, state.settings.speechRate || 0.85);
      });
    });
    container.querySelectorAll('[data-play-yt-id]').forEach((el) => {
      el.addEventListener('click', handlePlayInAppSongClick);
    });
    container.querySelectorAll('[data-yt-song-link]').forEach((el) => {
      el.addEventListener('click', handleYtSongLinkClick);
    });
    container.querySelectorAll('[data-voclib-reveal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        vocaloidLibRevealed.add(btn.dataset.voclibReveal);
        if (btn.dataset.revealSpeak) speakJapanese(btn.dataset.revealSpeak, state.settings.speechRate || 0.85);
        refreshVocLibResults();
      });
    });
    container.querySelector('#voclib-load-more')?.addEventListener('click', () => {
      vocaloidLibLimit += 30;
      refreshVocLibResults();
    });
    container.querySelector('#voclib-show-all')?.addEventListener('click', () => {
      vocaloidLibLimit = VOCALOID_VOCAB.length;
      refreshVocLibResults();
    });
    container.querySelector('#clear-voclib-random')?.addEventListener('click', () => {
      vocaloidRandomPick = null;
      render();
    });
  };

  const refreshVocLibResults = () => {
    const container = document.getElementById('voclib-results');
    if (!container) return;
    container.innerHTML = renderVocaloidLibraryResults(state.settings.showRomaji !== false);
    bindVocLibResults();
  };

  if (labTab === 'vocaloid') {
    // Re-bind dynamic pagination/random buttons inside initial render
    document.getElementById('voclib-load-more')?.addEventListener('click', () => {
      vocaloidLibLimit += 30;
      refreshVocLibResults();
    });
    document.getElementById('voclib-show-all')?.addEventListener('click', () => {
      vocaloidLibLimit = VOCALOID_VOCAB.length;
      refreshVocLibResults();
    });
    document.getElementById('clear-voclib-random')?.addEventListener('click', () => {
      vocaloidRandomPick = null;
      render();
    });
    document.querySelectorAll('[data-voclib-reveal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        vocaloidLibRevealed.add(btn.dataset.voclibReveal);
        if (btn.dataset.revealSpeak) speakJapanese(btn.dataset.revealSpeak, state.settings.speechRate || 0.85);
        refreshVocLibResults();
      });
    });
  }

  const vocSearch = document.getElementById('vocaloid-search-input');
  if (vocSearch) {
    vocSearch.addEventListener('input', (e) => {
      vocaloidQuery = e.target.value;
      vocaloidRandomPick = null;
      vocaloidLibLimit = 30;
      refreshVocLibResults();
    });
  }

  document.getElementById('voclib-random-btn')?.addEventListener('click', () => {
    vocaloidRandomPick = shuffleArray(VOCALOID_VOCAB).slice(0, 3);
    vocaloidLibRevealed = new Set();
    render();
    showToast('🎲 สุ่ม 3 คำศัพท์เพลง Vocaloid ใหม่ให้แล้วครับ!');
  });

  document.querySelectorAll('[data-voc-artist]').forEach((btn) => {
    btn.addEventListener('click', () => {
      vocaloidArtistFilter = btn.dataset.vocArtist || 'all';
      vocaloidMoodFilter = 'ทั้งหมด';
      vocaloidRandomPick = null;
      vocaloidLibLimit = 30;
      render();
    });
  });

  document.querySelectorAll('[data-voc-mood]').forEach((btn) => {
    btn.addEventListener('click', () => {
      vocaloidMoodFilter = btn.dataset.vocMood;
      vocaloidRandomPick = null;
      vocaloidLibLimit = 30;
      render();
    });
  });

  document.getElementById('toggle-voclib-recall')?.addEventListener('click', () => {
    vocaloidLibRecall = !vocaloidLibRecall;
    vocaloidLibRevealed = new Set();
    render();
  });

  document.getElementById('reset-voclib-recall')?.addEventListener('click', () => {
    vocaloidLibRevealed = new Set();
    render();
  });
}

function bindTravelEvents() {
  const input = document.getElementById('travel-search-input');
  if (input) {
    input.addEventListener('input', (e) => {
      travelQuery = e.target.value;
      const pos = input.selectionStart;
      render();
      const next = document.getElementById('travel-search-input');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });
  }

  document.getElementById('toggle-travel-roleplay')?.addEventListener('click', () => {
    travelRoleplay = !travelRoleplay;
    travelRevealed = new Set();
    render();
    showToast(travelRoleplay ? '🎭 เปิดโหมดซ้อมตอบโต้แล้ว — ลองพูดตอบก่อนเปิดเฉลย!' : 'ปิดโหมดซ้อมตอบโต้แล้ว');
  });

  document.getElementById('reset-travel-roleplay')?.addEventListener('click', () => {
    travelRevealed = new Set();
    render();
  });

  document.querySelectorAll('[data-reveal-reply]').forEach((btn) => {
    btn.addEventListener('click', () => {
      travelRevealed.add(btn.dataset.revealReply);
      const text = btn.dataset.revealSpeak;
      if (text) speakJapanese(text, state.settings.speechRate || 0.85);
      render();
    });
  });

  document.querySelectorAll('[data-play-scenario]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sc = TRAVEL_SCENARIOS.find((s) => s.id === btn.dataset.playScenario);
      if (sc) playShadowingSequence(sc.dialogues, state.settings.speechRate || 0.85);
    });
  });
}

function bindSyncEvents() {
  document.getElementById('copy-lan-url')?.addEventListener('click', async () => {
    const val = document.getElementById('lan-url-input')?.value || '';
    await navigator.clipboard?.writeText(val);
    showToast('คัดลอกลิงก์แล้ว!');
  });

  document.getElementById('manual-sync-btn')?.addEventListener('click', async () => {
    await syncManager.detectLocalServer();
    state = await syncManager.pullAndMerge(state);
    showToast('🔄 ซิงก์ข้อมูลเรียบร้อยแล้ว!');
    render();
  });

  document.getElementById('connect-gist-btn')?.addEventListener('click', async () => {
    const token = document.getElementById('gist-token-input')?.value || '';
    const gistId = document.getElementById('gist-id-input')?.value || '';
    try {
      const res = await syncManager.setupGistCloudSync(token, gistId, state);
      state = res.state;
      showToast(`☁️ เชื่อมต่อคลาวด์สำเร็จ! Gist ID: ${res.gistId.slice(0, 8)}...`);
      render();
    } catch (err) {
      showToast(`❌ ${err.message}`);
    }
  });

  document.getElementById('toggle-cloud-pair-btn')?.addEventListener('click', () => {
    showCloudPairQr = !showCloudPairQr;
    render();
  });

  document.getElementById('copy-pair-link-btn')?.addEventListener('click', async () => {
    const cfg = loadCloudConfig();
    const base = syncManager.localServerAvailable
      ? syncManager.syncInfo?.primaryUrl || window.location.origin
      : window.location.href.split('#')[0];
    const url = createCloudPairingUrl(base, cfg);
    if (url) {
      await navigator.clipboard?.writeText(url);
      showToast('คัดลอกลิงก์จับคู่มือถือแล้ว! ส่งเข้า LINE Keep แล้วกดเปิดในมือถือได้เลย');
    }
  });

  document.getElementById('copy-gist-id')?.addEventListener('click', async () => {
    const cfg = loadCloudConfig();
    if (cfg.gistId) {
      await navigator.clipboard?.writeText(cfg.gistId);
      showToast('คัดลอก Gist ID แล้ว! นำไปวางบนมือถือได้เลย');
    }
  });

  document.getElementById('disconnect-gist-btn')?.addEventListener('click', () => {
    showCloudPairQr = false;
    saveCloudConfig({});
    showToast('ยกเลิกการเชื่อมต่อคลาวด์แล้ว');
    render();
  });

  document.getElementById('export-code-btn')?.addEventListener('click', async () => {
    const code = syncManager.exportSyncCode(state);
    const box = document.getElementById('sync-code-box');
    if (box) box.value = code;
    await navigator.clipboard?.writeText(code).catch(() => {});
    showToast('คัดลอกรหัสซิงก์แล้ว! ส่งเข้าไลน์/โน้ตไปวางในมือถือได้เลย');
  });

  document.getElementById('import-code-btn')?.addEventListener('click', async () => {
    const code = document.getElementById('sync-code-box')?.value || '';
    try {
      state = syncManager.importSyncCode(code, state);
      await persistAndSync();
      showToast('✓ นำเข้าและรวมข้อมูลสำเร็จ!');
      render();
    } catch {
      showToast('❌ รหัสซิงก์ไม่ถูกต้อง กรุณาคัดลอกมาให้ครบ');
    }
  });

  document.getElementById('download-json-btn')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nihongo360-backup-${getTodayDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('import-json-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const code = syncManager.exportSyncCode(parsed);
      state = syncManager.importSyncCode(code, state);
      await persistAndSync();
      showToast('✓ กู้คืนข้อมูลจากไฟล์สำเร็จ!');
      render();
    } catch {
      showToast('❌ ไฟล์ JSON ไม่ถูกต้อง');
    }
  });

  document.getElementById('setting-trip-date')?.addEventListener('change', (e) => {
    state.settings.tripDate = e.target.value;
    persistAndSync();
  });

  document.getElementById('setting-daily-mode')?.addEventListener('change', (e) => {
    state.settings.dailyMode = e.target.value;
    persistAndSync();
    showToast('บันทึกโหมดเวลาเรียนแล้ว');
  });

  document.getElementById('setting-music-mode')?.addEventListener('change', (e) => {
    state.settings.musicMode = e.target.value;
    persistAndSync();
    showToast('🎵 บันทึกโหมดคลังศัพท์เพลงประจำวันแล้ว!');
  });

  document.getElementById('apply-custom-bgm-btn')?.addEventListener('click', () => {
    const raw = document.getElementById('setting-custom-bgm-url')?.value?.trim() || '';
    const target = raw || 'gdssxLx7ofs';
    const id = lofiPlayer.setCustomYouTubeUrl(target);
    if (!id) {
      showToast('❌ ลิงก์ YouTube ไม่ถูกต้อง ลองวางลิงก์เต็มหรือ Video ID 11 ตัวครับ');
      return;
    }
    state.settings.lofiTrack = 'yt_custom';
    state.settings.lofiYoutubeId = id;
    persistAndSync();
    if (!lofiPlayer.getState().playing) {
      lofiPlayer.start();
    }
    showToast('🎧 บันทึกและเปิดลิงก์ YouTube BGM โปรดของคุณแล้ว!');
  });

  document.getElementById('apply-jump-day')?.addEventListener('click', () => {
    const val = Math.max(1, Math.min(360, Number(document.getElementById('setting-jump-day')?.value) || 1));
    state.currentDay = val;
    persistAndSync();
    setView('today');
  });

  document.getElementById('setting-audio-engine')?.addEventListener('change', (e) => {
    state.settings.audioEngine = e.target.value;
    setAudioEngine(state.settings.audioEngine);
    persistAndSync();
    showToast('บันทึกแหล่งเสียงอ่านแล้ว');
  });

  document.getElementById('test-audio-btn')?.addEventListener('click', async () => {
    const ok = await speakJapanese('こんにちは。日本語の勉強を始めましょう。', state.settings.speechRate || 0.85);
    if (!ok) {
      showToast('⚠️ ไม่สามารถเล่นเสียงได้ กรุณาเช็กเสียงลำโพงหรือสลับเป็น "เสียงญี่ปุ่นออนไลน์"');
    } else {
      showToast('🔊 ทดสอบเสียงเรียบร้อย!');
    }
  });

  document.getElementById('reset-progress-btn')?.addEventListener('click', async () => {
    if (confirm('ต้องการล้างความคืบหน้าทั้งหมดและเริ่มใหม่จาก Day 1 จริงหรือไม่?')) {
      state = createInitialState();
      saveLocalState(state);
      await persistAndSync();
      showToast('รีเซ็ตข้อมูลเรียบร้อยแล้ว');
      setView('today');
    }
  });
}

function setupLofiControls() {
  const ytDock = document.getElementById('yt-lofi-dock');
  const ytMount = document.getElementById('yt-lofi-mount');
  const ytMinBtn = document.getElementById('yt-minimize-btn');
  const ytCloseBtn = document.getElementById('yt-close-btn');
  const ytChangeBtn = document.getElementById('yt-change-url-btn');
  const ytTitleEl = ytDock?.querySelector('.yt-lofi-title');

  lofiPlayer.setYouTubeMount(ytMount);
  lofiPlayer.configure({
    trackId: state.settings.lofiTrack || 'yt_miku',
    customYoutubeId: state.settings.lofiYoutubeId || 'gdssxLx7ofs',
    volume: state.settings.lofiVolume ?? 0.35,
  });

  lofiPlayer.onError((msg) => {
    showToast(`⚠️ ${msg}`);
  });

  const syncLofiUI = (st) => {
    const sideBtn = document.getElementById('lofi-toggle-side');
    const sideLabel = document.getElementById('lofi-side-label');
    const sideTrack = document.getElementById('lofi-track-side');
    const sideVol = document.getElementById('lofi-vol-side');
    const sideVolLabel = document.getElementById('lofi-vol-label');
    const mobBtn = document.getElementById('lofi-toggle-mobile');
    const mobBar = document.getElementById('mobile-lofi-bar');
    const mobTrack = document.getElementById('lofi-track-mobile');
    const mobVol = document.getElementById('lofi-vol-mobile');

    const pct = Math.round((st.volume || 0.35) * 100);
    if (sideBtn) sideBtn.classList.toggle('playing', st.playing);
    if (sideLabel) sideLabel.textContent = st.playing ? `⏸ พักเพลง (${st.track.name})` : '🎵 เปิดเพลง Lofi';
    if (sideTrack) sideTrack.value = st.trackId;
    if (sideVol) sideVol.value = String(pct);
    if (sideVolLabel) sideVolLabel.textContent = `${pct}%`;

    if (mobBtn) mobBtn.classList.toggle('lofi-on', st.playing);
    if (mobBar) mobBar.hidden = !st.playing;
    if (mobTrack) mobTrack.value = st.trackId;
    if (mobVol) mobVol.value = String(pct);

    if (ytDock) {
      ytDock.hidden = !(st.playing && st.isYouTube);
    }
    if (ytTitleEl) {
      ytTitleEl.textContent = st.track?.label || '🎧 YouTube BGM';
    }
  };

  lofiPlayer.onChange(syncLofiUI);
  syncLofiUI(lofiPlayer.getState());

  const handleToggle = () => {
    if (!lofiPlayer.getState().playing && activeSongVideoId) {
      closeInAppSong({ allowResumeLofi: false });
    }
    const started = lofiPlayer.toggle();
    const st = lofiPlayer.getState();
    showToast(
      started
        ? `🎵 กำลังเล่น ${st.track.name} (ลดเสียงอัตโนมัติตอนพูดญี่ปุ่น)`
        : '⏸ ปิดเพลง Lofi แล้ว'
    );
  };

  document.getElementById('lofi-toggle-side')?.addEventListener('click', handleToggle);
  document.getElementById('lofi-toggle-mobile')?.addEventListener('click', handleToggle);
  document.getElementById('lofi-stop-mobile')?.addEventListener('click', () => {
    lofiPlayer.stop();
    showToast('⏸ ปิดเพลง Lofi แล้ว');
  });

  ytCloseBtn?.addEventListener('click', () => {
    lofiPlayer.stop();
    showToast('⏸ ปิดเพลง Lofi แล้ว');
  });

  ytMinBtn?.addEventListener('click', () => {
    if (!ytDock) return;
    const min = ytDock.classList.toggle('minimized');
    ytMinBtn.textContent = min ? '📺' : '—';
    ytMinBtn.title = min ? 'แสดงจอวิดีโอ' : 'ซ่อนจอวิดีโอ (เพลงยังเล่นต่อ)';
  });

  const promptCustomYouTubeBgm = () => {
    const input = prompt(
      'วางลิงก์ YouTube เพลง/Lofi โปรดที่ต้องการเปิดคลอ (หรือเว้นว่างเพื่อใช้ STUDY WITH MIKU):',
      `https://www.youtube.com/watch?v=${lofiPlayer.getActiveYouTubeId()}`
    );
    if (input === null) return false;
    const target = input.trim() || 'gdssxLx7ofs';
    const id = lofiPlayer.setCustomYouTubeUrl(target);
    if (!id) {
      showToast('❌ ลิงก์ YouTube ไม่ถูกต้อง');
      return false;
    }
    state.settings.lofiTrack = 'yt_custom';
    state.settings.lofiYoutubeId = id;
    saveLocalState(state);
    showToast('🎧 เปลี่ยนคลิป YouTube BGM โปรดเรียบร้อยแล้ว!');
    return true;
  };

  ytChangeBtn?.addEventListener('click', promptCustomYouTubeBgm);

  const handleTrackChange = (trackId) => {
    if (trackId === 'yt_custom' && (!state.settings.lofiYoutubeId || state.settings.lofiYoutubeId === 'gdssxLx7ofs')) {
      const ok = promptCustomYouTubeBgm();
      if (ok) return;
    }
    lofiPlayer.setTrack(trackId);
    state.settings.lofiTrack = trackId;
    saveLocalState(state);
    const st = lofiPlayer.getState();
    showToast(`🎵 สลับ BGM เป็น ${st.track.name}`);
  };
  document.getElementById('lofi-track-side')?.addEventListener('change', (e) => handleTrackChange(e.target.value));
  document.getElementById('lofi-track-mobile')?.addEventListener('change', (e) => handleTrackChange(e.target.value));

  const handleVolChange = (rawPct) => {
    const v = Math.max(0.05, Math.min(1, Number(rawPct) / 100));
    lofiPlayer.setVolume(v);
    state.settings.lofiVolume = Number(v.toFixed(2));
    saveLocalState(state);
  };
  document.getElementById('lofi-vol-side')?.addEventListener('input', (e) => handleVolChange(e.target.value));
  document.getElementById('lofi-vol-mobile')?.addEventListener('input', (e) => handleVolChange(e.target.value));
}

// ==========================================
// IN-APP FLOATING VOCALOID SONG MINI-PLAYER
// ==========================================
function syncInAppSongButtons() {
  document.querySelectorAll('[data-play-yt-id]').forEach((btn) => {
    const btnItem = normalizeVocaloidItemId(btn.dataset.playItemId);
    const tsInfo = getEffectiveSongTimestamp(btnItem);
    const tsLabel = tsInfo.seconds !== null ? formatTimestamp(tsInfo.seconds) : '';
    const isPlaying = Boolean(
      activeSongVideoId &&
        btn.dataset.playYtId === activeSongVideoId &&
        (!btnItem || !activeSongItemId || btnItem === activeSongItemId)
    );
    btn.classList.toggle('playing', isPlaying);
    const compact = btn.dataset.compact === '1';
    if (isPlaying) {
      btn.textContent = compact ? '⏹ ปิดเพลง' : tsLabel ? `⏹ ปิดเพลง (${tsLabel})` : '⏹ ปิดเพลงในแอป';
    } else {
      btn.textContent = compact
        ? tsLabel
          ? `▶ ช็อตนี้ (${tsLabel})`
          : '▶ เล่นในแอป'
        : tsLabel
        ? `▶ ฟังช็อตนี้ (${tsLabel})`
        : '▶ เล่นเพลงในแอป';
    }
    if (btn.dataset.playYtId) {
      btn.dataset.playYtUrl = buildYoutubeWatchUrl(btn.dataset.playYtId, tsInfo.seconds);
    }
  });

  // Also refresh ↗ YT external links and card subtitles so they reflect the latest timestamp live
  document.querySelectorAll('[data-yt-item-id][data-yt-video-id]').forEach((link) => {
    const tsInfo = getEffectiveSongTimestamp(link.dataset.ytItemId);
    link.href = buildYoutubeWatchUrl(link.dataset.ytVideoId, tsInfo.seconds);
  });
  document.querySelectorAll('[data-clip-status-for]').forEach((el) => {
    const tsInfo = getEffectiveSongTimestamp(el.dataset.clipStatusFor);
    el.textContent =
      tsInfo.seconds !== null
        ? `🎯 มีช็อตท่อนนี้พร้อมเล่น (${formatTimestamp(tsInfo.seconds)})`
        : 'ฟังในแอป + กด 📌 จำช็อตคำนี้ได้';
  });
}

function syncSongClipBar() {
  const bar = document.getElementById('song-clip-bar');
  const wordEl = document.getElementById('song-clip-word');
  const badgeEl = document.getElementById('song-clip-badge');
  const openYtBtn = document.getElementById('song-open-yt-btn');
  const fallbackLink = document.getElementById('song-fallback-link');
  if (!bar) return;

  if (!activeSongVideoId || !activeSongItemId) {
    bar.hidden = true;
    return;
  }

  const tsInfo = getEffectiveSongTimestamp(activeSongItemId);
  activeSongStartSec = tsInfo.seconds;

  bar.hidden = false;
  if (wordEl) {
    wordEl.textContent = activeSongWord ? `🎯 ${activeSongWord}` : '🎯 ช็อตคำศัพท์';
  }
  if (badgeEl) {
    if (tsInfo.seconds !== null) {
      badgeEl.textContent = `${tsInfo.source === 'user' ? '📌' : '⏱'} ${formatTimestamp(tsInfo.seconds)}`;
      badgeEl.title = 'แตะเพื่อแก้เวลาแบบพิมพ์เอง';
    } else {
      badgeEl.textContent = 'ยังไม่ปักหมุด';
      badgeEl.title = 'กด "📌 จำช็อตนี้" ตอนถึงท่อนคำนี้ หรือแตะเพื่อกรอกเวลา';
    }
  }

  const watchUrl = buildYoutubeWatchUrl(activeSongVideoId, tsInfo.seconds);
  if (openYtBtn) openYtBtn.href = watchUrl;
  if (fallbackLink) fallbackLink.href = watchUrl;
}

function getCurrentSongSeconds() {
  if (activeSongPlayer && activeSongPlayerReady && typeof activeSongPlayer.getCurrentTime === 'function') {
    try {
      const pState = typeof activeSongPlayer.getPlayerState === 'function' ? activeSongPlayer.getPlayerState() : -1;
      const t = Number(activeSongPlayer.getCurrentTime());
      // Only trust YouTube getCurrentTime when actively playing (1), paused (2), or buffering (3)
      // When unstarted (-1) or cued (5) on mobile before tap-to-play, YT reports 0 instead of startSec
      if ((pState === 1 || pState === 2 || pState === 3) && Number.isFinite(t) && (t > 0 || activeSongSeekCursor === 0)) {
        return t;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

function seekSongTo(seconds, { reloadIfNotReady = false } = {}) {
  const target = Math.max(0, Math.floor(Number(seconds) || 0));
  activeSongSeekCursor = target;
  if (activeSongPlayer && activeSongPlayerReady && typeof activeSongPlayer.seekTo === 'function') {
    const pState = typeof activeSongPlayer.getPlayerState === 'function' ? activeSongPlayer.getPlayerState() : -1;
    if (pState === 1 || pState === 2 || pState === 3 || !reloadIfNotReady) {
      try {
        activeSongPlayer.seekTo(target, true);
        if (typeof activeSongPlayer.playVideo === 'function') {
          activeSongPlayer.playVideo();
        }
        return true;
      } catch {
        // fall through
      }
    }
  }
  if (reloadIfNotReady && activeSongVideoId) {
    const iframe = document.getElementById('song-player-iframe');
    if (iframe) {
      const url = new URL(iframe.src);
      url.searchParams.set('start', String(target));
      url.searchParams.set('autoplay', '1');
      iframe.src = url.toString();
      return true;
    }
  }
  return false;
}

function saveSongTimestampForActive(seconds) {
  if (!activeSongItemId) return;
  const clean = Math.max(0, Math.floor(Number(seconds) || 0));
  if (!state.songTimestamps || typeof state.songTimestamps !== 'object') {
    state.songTimestamps = {};
  }
  state.songTimestamps[activeSongItemId] = clean;
  activeSongStartSec = clean;
  activeSongSeekCursor = clean;
  saveLocalState(state);
  persistAndSync();
  syncSongClipBar();
  syncInAppSongButtons();
  const label = formatTimestamp(clean);
  showToast(`📌 จำช็อตคำว่า 「${activeSongWord || activeSongItemId}」 ที่ ${label} แล้ว!`);
}

function closeInAppSong({ allowResumeLofi = true } = {}) {
  songLoadSeq += 1;
  if (activeSongPlayer) {
    try {
      activeSongPlayer.destroy();
    } catch {
      // ignore
    }
    activeSongPlayer = null;
  }
  activeSongPlayerReady = false;
  activeSongVideoId = null;
  activeSongItemId = null;
  activeSongWord = '';
  activeSongStartSec = null;
  activeSongSeekCursor = 0;

  const dock = document.getElementById('song-player-dock');
  const mount = document.getElementById('song-player-mount');
  const clipBar = document.getElementById('song-clip-bar');
  const fallback = document.getElementById('song-player-fallback');
  const minBtn = document.getElementById('song-minimize-btn');

  if (mount) mount.innerHTML = '';
  if (clipBar) clipBar.hidden = true;
  if (fallback) fallback.hidden = true;
  if (dock) {
    dock.classList.remove('minimized');
    dock.hidden = true;
  }
  if (minBtn) {
    minBtn.textContent = '—';
    minBtn.title = 'ซ่อน/แสดงจอวิดีโอ (เพลงยังเล่นต่อ)';
  }

  syncInAppSongButtons();

  const shouldResume = allowResumeLofi && resumeLofiAfterSong;
  resumeLofiAfterSong = false;
  if (shouldResume && !lofiPlayer.getState().playing) {
    lofiPlayer.start();
    showToast('🎧 กลับมาเปิดเพลง Lofi ให้ต่อแล้วครับ');
  }
}

function playInAppSong({ videoId, itemId = null, word = '', title, ytUrl, forceStartSec = null, alwaysPlay = false } = {}) {
  if (!videoId) return;

  const itemKey = normalizeVocaloidItemId(itemId);
  const tsInfo = getEffectiveSongTimestamp(itemKey);
  const startSec = typeof forceStartSec === 'number' && Number.isFinite(forceStartSec) ? Math.floor(forceStartSec) : tsInfo.seconds;

  // Clicking the exact same playing word/song toggles it off cleanly (unless alwaysPlay for quiz/chorus replay)
  if (!alwaysPlay && activeSongVideoId === videoId && (!itemKey || activeSongItemId === itemKey)) {
    closeInAppSong({ allowResumeLofi: true });
    return;
  }

  stopSpeaking();

  // Pause Lofi automatically and remember to resume it when the song dock is closed
  if (lofiPlayer.getState().playing) {
    resumeLofiAfterSong = true;
    lofiPlayer.stop();
  }

  // Fast path: switching to another word within the SAME already-ready MV -> seek instantly!
  if (activeSongVideoId === videoId && activeSongPlayer && activeSongPlayerReady) {
    activeSongItemId = itemKey;
    activeSongWord = word || '';
    activeSongStartSec = startSec;
    activeSongSeekCursor = startSec ?? 0;
    syncSongClipBar();
    syncInAppSongButtons();
    seekSongTo(startSec ?? 0);
    showToast(
      startSec !== null
        ? `🎯 กระโดดไปช็อต 「${word || title}」 (${formatTimestamp(startSec)}) แล้ว!`
        : `🎵 เปิด ${title || 'เพลงต้นฉบับ'} ในแอปแล้ว`
    );
    return;
  }

  const seq = ++songLoadSeq;
  if (activeSongPlayer) {
    try {
      activeSongPlayer.destroy();
    } catch {
      // ignore
    }
    activeSongPlayer = null;
  }
  activeSongPlayerReady = false;

  activeSongVideoId = videoId;
  activeSongItemId = itemKey;
  activeSongWord = word || '';
  activeSongStartSec = startSec;
  activeSongSeekCursor = startSec ?? 0;

  const dock = document.getElementById('song-player-dock');
  const mount = document.getElementById('song-player-mount');
  const titleEl = document.getElementById('song-player-title');
  const openYtBtn = document.getElementById('song-open-yt-btn');
  const fallbackEl = document.getElementById('song-player-fallback');
  const fallbackLink = document.getElementById('song-fallback-link');
  const minBtn = document.getElementById('song-minimize-btn');

  const directUrl = buildYoutubeWatchUrl(videoId, startSec) || ytUrl;

  if (titleEl) titleEl.textContent = `🎵 ${title || 'กำลังเล่นเพลง'}`;
  if (openYtBtn) openYtBtn.href = directUrl;
  if (fallbackLink) fallbackLink.href = directUrl;
  if (fallbackEl) fallbackEl.hidden = true;
  if (dock) {
    dock.hidden = false;
    dock.classList.remove('minimized');
  }
  if (minBtn) {
    minBtn.textContent = '—';
    minBtn.title = 'ซ่อนจอวิดีโอ (เพลงยังเล่นต่อ)';
  }

  syncSongClipBar();

  if (mount) {
    const params = new URLSearchParams({
      enablejsapi: '1',
      autoplay: '1',
      playsinline: '1',
      controls: '1',
      rel: '0',
      modestbranding: '1',
    });
    if (typeof startSec === 'number' && startSec > 0) {
      params.set('start', String(startSec));
    }
    if (window.location.origin && window.location.origin.startsWith('http')) {
      params.set('origin', window.location.origin);
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'song-player-iframe';
    iframe.className = 'yt-lofi-iframe';
    iframe.title = title ? `${title} — Vocaloid Song Player` : 'Vocaloid Song Player';
    // Explicit referrerpolicy prevents YouTube Error 153 while the page uses meta referrer="no-referrer" for Google TTS
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    iframe.setAttribute('allowfullscreen', '');
    iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`;

    mount.innerHTML = '';
    mount.appendChild(iframe);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (seq !== songLoadSeq || !document.getElementById('song-player-iframe')) return;
        activeSongPlayer = new YT.Player('song-player-iframe', {
          events: {
            onReady: (ev) => {
              if (seq !== songLoadSeq) return;
              activeSongPlayerReady = true;
              try {
                if (typeof activeSongStartSec === 'number' && activeSongStartSec > 0) {
                  ev.target.seekTo(activeSongStartSec, true);
                }
                ev.target.playVideo();
              } catch {
                // mobile browsers may require tapping play inside iframe
              }
            },
            onError: () => {
              if (seq !== songLoadSeq) return;
              if (fallbackEl) fallbackEl.hidden = false;
            },
          },
        });
      })
      .catch(() => {
        // Iframe still functions directly even if YT IFrame API script couldn't load
      });
  }

  syncInAppSongButtons();
  showToast(
    startSec !== null
      ? `🎯 เปิดช็อต 「${word || title}」 ที่ ${formatTimestamp(startSec)} แล้ว (กด ↺ ฟังซ้ำ หรือ 📌 ปรับเวลาได้)`
      : `🎵 เปิด ${title || 'เพลงต้นฉบับ'} ในแอปแล้ว (พอถึงท่อนคำนี้กด 📌 จำช็อตนี้ได้เลย)`
  );
}

function setupSongPlayerControls() {
  const dock = document.getElementById('song-player-dock');
  const minBtn = document.getElementById('song-minimize-btn');
  const closeBtn = document.getElementById('song-close-btn');
  const openYtBtn = document.getElementById('song-open-yt-btn');
  const fallbackLink = document.getElementById('song-fallback-link');
  const replayBtn = document.getElementById('song-replay-clip-btn');
  const nudgeBackBtn = document.getElementById('song-nudge-back-btn');
  const nudgeFwdBtn = document.getElementById('song-nudge-fwd-btn');
  const pinBtn = document.getElementById('song-pin-time-btn');
  const badgeEl = document.getElementById('song-clip-badge');

  closeBtn?.addEventListener('click', () => {
    closeInAppSong({ allowResumeLofi: true });
  });

  minBtn?.addEventListener('click', () => {
    if (!dock) return;
    const min = dock.classList.toggle('minimized');
    minBtn.textContent = min ? '📺' : '—';
    minBtn.title = min ? 'แสดงจอวิดีโอ' : 'ซ่อนจอวิดีโอ (เพลงยังเล่นต่อ)';
  });

  replayBtn?.addEventListener('click', () => {
    const target = activeSongStartSec !== null ? activeSongStartSec : 0;
    seekSongTo(target, { reloadIfNotReady: true });
    showToast(
      activeSongStartSec !== null
        ? `↺ ย้อนฟังช็อต 「${activeSongWord || 'คำนี้'}」 (${formatTimestamp(target)})`
        : '↺ ย้อนไปต้นเพลง (พอถึงท่อนที่ต้องการกด 📌 จำช็อตนี้ได้เลย)'
    );
  });

  const handleNudge = (deltaSec) => {
    const cur = getCurrentSongSeconds();
    const base = cur !== null ? cur : activeSongSeekCursor;
    const next = Math.max(0, Math.floor(base + deltaSec));
    seekSongTo(next, { reloadIfNotReady: true });
    showToast(`${deltaSec < 0 ? '⏪' : '⏩'} ไปที่ ${formatTimestamp(next)}`);
  };

  nudgeBackBtn?.addEventListener('click', () => handleNudge(-3));
  nudgeFwdBtn?.addEventListener('click', () => handleNudge(3));

  const promptManualTimestamp = () => {
    if (!activeSongItemId) return;
    const fallbackSec = activeSongSeekCursor > 0 ? activeSongSeekCursor : activeSongStartSec;
    const defaultVal = fallbackSec !== null && fallbackSec !== undefined ? formatTimestamp(fallbackSec) : '0:30';
    const raw = prompt(
      `ระบุเวลาของช็อตคำว่า 「${activeSongWord || activeSongItemId}」 (เช่น 0:57 หรือ 57):`,
      defaultVal
    );
    if (raw === null) return;
    const parsed = parseTimestampInput(raw);
    if (parsed === null) {
      showToast('❌ รูปแบบเวลาไม่ถูกต้อง (กรอกเป็น นาที:วินาที เช่น 1:05 หรือจำนวนวินาที เช่น 65)');
      return;
    }
    saveSongTimestampForActive(parsed);
    seekSongTo(parsed, { reloadIfNotReady: true });
  };

  pinBtn?.addEventListener('click', () => {
    if (!activeSongItemId) return;
    const cur = getCurrentSongSeconds();
    if (cur !== null && cur > 0) {
      saveSongTimestampForActive(Math.floor(cur));
    } else {
      promptManualTimestamp();
    }
  });

  if (badgeEl) {
    badgeEl.style.cursor = 'pointer';
    badgeEl.addEventListener('click', promptManualTimestamp);
  }

  const handleOpenExternal = () => {
    closeInAppSong({ allowResumeLofi: false });
  };
  openYtBtn?.addEventListener('click', handleOpenExternal);
  fallbackLink?.addEventListener('click', handleOpenExternal);

  // If Lofi starts playing via any path (e.g. inside iframe), close the song dock cleanly
  lofiPlayer.onChange((st) => {
    if (st.playing && activeSongVideoId) {
      closeInAppSong({ allowResumeLofi: false });
    }
  });
}

// ==========================================
// BOOTSTRAP
// ==========================================
async function init() {
  initAudio(state.settings.audioEngine || 'auto');
  setupLofiControls();
  setupSongPlayerControls();
  applyTheme();
  updateRomajiButtons();

  // Register Service Worker for offline PWA support
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Check if opened via 1-Scan Cloud Pairing QR / Link (#pair=...)
  const pairedCfg = consumeCloudPairingHash();
  if (pairedCfg) {
    showToast('☁️ จับคู่ซิงก์คลาวด์สำเร็จ! กำลังดึงความคืบหน้า...');
  }

  // Sync status pill listener
  syncManager.onStatusChange((text) => {
    const s = document.getElementById('sync-status-text');
    const m = document.getElementById('mobile-sync-text');
    if (s) s.textContent = text;
    if (m) m.textContent = text;
  });

  // Navigation buttons
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.view === 'srs') refreshSrsQueue();
      setView(btn.dataset.view);
    });
  });

  // Theme & Romaji toggles (cycles light -> dark -> miku -> ado)
  const toggleTheme = () => {
    const cur = THEME_META[state.settings.theme] ? state.settings.theme : 'light';
    const next = THEME_CYCLE[(THEME_CYCLE.indexOf(cur) + 1) % THEME_CYCLE.length];
    setOshiTheme(next);
  };
  document.getElementById('toggle-theme-side')?.addEventListener('click', toggleTheme);
  document.getElementById('toggle-theme-mobile')?.addEventListener('click', toggleTheme);

  const toggleRomaji = () => {
    state.settings.showRomaji = !(state.settings.showRomaji !== false);
    updateRomajiButtons();
    persistAndSync();
    render();
  };
  document.getElementById('toggle-romaji-side')?.addEventListener('click', toggleRomaji);
  document.getElementById('toggle-romaji-mobile')?.addEventListener('click', toggleRomaji);

  // Initial render immediately from local storage, then sync in background
  refreshSrsQueue();
  render();

  await syncManager.detectLocalServer();
  state = await syncManager.pullAndMerge(state);
  setAudioEngine(state.settings.audioEngine || 'auto');
  lofiPlayer.configure({
    trackId: state.settings.lofiTrack || 'yt_miku',
    customYoutubeId: state.settings.lofiYoutubeId || 'gdssxLx7ofs',
    volume: state.settings.lofiVolume ?? 0.35,
  });
  applyTheme();
  updateRomajiButtons();
  refreshSrsQueue();
  render();

  // Auto-refresh sync when switching back to tab/phone screen or reconnecting internet
  const autoPull = async () => {
    state = await syncManager.pullAndMerge(state);
    updateChromeStats();
    if (currentView === 'today' || currentView === 'roadmap') render();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') autoPull();
  });
  window.addEventListener('online', autoPull);
}

init();
