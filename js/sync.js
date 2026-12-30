// Unified State & Cross-Device Sync Manager
// Supports:
// 1) Local Wi-Fi Node Server Sync (/api/progress) - automatic PC <-> Mobile sync on home Wi-Fi
// 2) GitHub Private Gist Cloud Sync - automatic PC <-> Mobile sync anywhere in the world!
// 3) Instant Sync Code (Copy/Paste) & JSON File Export/Import

const STORAGE_KEY = 'nihongo360_state_v1';
const CLOUD_CONFIG_KEY = 'nihongo360_cloud_cfg_v1';

export function createInitialState() {
  const todayStr = new Date().toISOString().slice(0, 10);
  return {
    version: 1,
    currentDay: 1,
    completedDays: [],
    dailyChecks: {}, // { [day]: { srs: true, core: true, shadowing: true, quiz: true } }
    srs: {}, // { [cardId]: { reps, interval, ease, due, lastReviewed } }
    quizScores: {}, // { [day]: { best, last, total } }
    studyLog: {}, // { 'YYYY-MM-DD': minutes }
    freeWriteTotal: 0, // Total characters completed in casual endless writing practice
    songTimestamps: {}, // { [vocaloidItemId]: startSeconds } — user-pinned word clips
    lyricQuizStats: { played: 0, correct: 0, bestStreak: 0 }, // Lyric Listening Quiz stats
    masteredSongs: [], // Array of chorus breakdown IDs user has completed
    settings: {
      tripDate: '2027-12-15',
      startDate: todayStr,
      dailyMode: 'standard', // 'standard' (35-45m) | 'express' (20m)
      musicMode: 'mix', // 'mix' (Vocaloid × Ado) | 'vocaloid' | 'ado'
      showRomaji: true,
      speechRate: 0.85,
      audioEngine: 'auto',
      theme: 'light', // 'light' | 'dark' | 'miku' | 'ado'
      lofiTrack: 'yt_miku',
      lofiYoutubeId: 'gdssxLx7ofs',
      lofiVolume: 0.35,
    },
    updatedAt: Date.now(),
  };
}

export function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const base = createInitialState();
    const mergedSettings = { ...base.settings, ...(parsed.settings || {}) };
    // Upgrade older saves that predated STUDY WITH MIKU YouTube Lofi default
    if (!parsed.settings?.lofiYoutubeId) {
      mergedSettings.lofiTrack = 'yt_miku';
      mergedSettings.lofiYoutubeId = 'gdssxLx7ofs';
    }
    return {
      ...base,
      ...parsed,
      songTimestamps: { ...(parsed.songTimestamps || {}) },
      lyricQuizStats: { ...base.lyricQuizStats, ...(parsed.lyricQuizStats || {}) },
      masteredSongs: Array.isArray(parsed.masteredSongs) ? parsed.masteredSongs : [],
      settings: mergedSettings,
    };
  } catch {
    return createInitialState();
  }
}

export function saveLocalState(state) {
  state.updatedAt = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function mergeStates(a, b) {
  if (!a) return b;
  if (!b) return a;
  const newer = Number(b.updatedAt || 0) >= Number(a.updatedAt || 0) ? b : a;
  const older = newer === b ? a : b;

  const completedDays = Array.from(
    new Set([...(older.completedDays || []), ...(newer.completedDays || [])])
  ).sort((x, y) => x - y);

  const dailyChecks = { ...(older.dailyChecks || {}) };
  for (const [d, val] of Object.entries(newer.dailyChecks || {})) {
    dailyChecks[d] = { ...(dailyChecks[d] || {}), ...val };
  }

  const srs = { ...(older.srs || {}) };
  for (const [id, card] of Object.entries(newer.srs || {})) {
    const prev = srs[id];
    if (!prev || Number(card.lastReviewed || 0) >= Number(prev.lastReviewed || 0)) {
      srs[id] = card;
    }
  }

  const quizScores = { ...(older.quizScores || {}) };
  for (const [d, sc] of Object.entries(newer.quizScores || {})) {
    const prev = quizScores[d];
    if (!prev || (sc.best || 0) >= (prev.best || 0)) {
      quizScores[d] = sc;
    }
  }

  const studyLog = { ...(older.studyLog || {}) };
  for (const [dt, m] of Object.entries(newer.studyLog || {})) {
    studyLog[dt] = Math.max(Number(studyLog[dt] || 0), Number(m || 0));
  }

  const freeWriteTotal = Math.max(Number(older.freeWriteTotal || 0), Number(newer.freeWriteTotal || 0));
  const songTimestamps = { ...(older.songTimestamps || {}), ...(newer.songTimestamps || {}) };
  const lqA = older.lyricQuizStats || {};
  const lqB = newer.lyricQuizStats || {};
  const lyricQuizStats = {
    played: Math.max(Number(lqA.played || 0), Number(lqB.played || 0)),
    correct: Math.max(Number(lqA.correct || 0), Number(lqB.correct || 0)),
    bestStreak: Math.max(Number(lqA.bestStreak || 0), Number(lqB.bestStreak || 0)),
  };
  const masteredSongs = Array.from(
    new Set([...(older.masteredSongs || []), ...(newer.masteredSongs || [])])
  ).sort();

  return {
    ...createInitialState(),
    ...older,
    ...newer,
    completedDays,
    dailyChecks,
    srs,
    quizScores,
    studyLog,
    freeWriteTotal,
    songTimestamps,
    lyricQuizStats,
    masteredSongs,
    settings: {
      ...createInitialState().settings,
      ...(older.settings || {}),
      ...(newer.settings || {}),
    },
    updatedAt: Math.max(Number(a.updatedAt || 0), Number(b.updatedAt || 0), Date.now()),
  };
}

// === Cloud Sync Config (GitHub Private Gist) ===
export function loadCloudConfig() {
  try {
    return JSON.parse(localStorage.getItem(CLOUD_CONFIG_KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveCloudConfig(cfg) {
  localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(cfg || {}));
}

export function createCloudPairingUrl(baseUrl, cloudCfg) {
  if (!cloudCfg?.token || !cloudCfg?.gistId) return '';
  const payload = JSON.stringify({ t: cloudCfg.token, g: cloudCfg.gistId });
  const bytes = new TextEncoder().encode(payload);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const cleanBase = String(baseUrl || window.location.href).split('#')[0].split('?')[0];
  return `${cleanBase}#pair=${b64}`;
}

export function consumeCloudPairingHash() {
  try {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#pair=')) return null;
    const raw = hash.slice(6).replace(/-/g, '+').replace(/_/g, '/');
    const pad = raw.length % 4 ? '='.repeat(4 - (raw.length % 4)) : '';
    const bin = atob(raw + pad);
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (parsed?.t && parsed?.g) {
      const cfg = { token: String(parsed.t).trim(), gistId: String(parsed.g).trim() };
      saveCloudConfig(cfg);
      // Immediately clear secret pairing hash from address bar
      history.replaceState(null, '', window.location.pathname + window.location.search);
      return cfg;
    }
  } catch {
    // Ignore malformed hash
  }
  return null;
}

export class SyncManager {
  constructor() {
    this.localServerAvailable = false;
    this.syncInfo = null;
    this.statusText = 'บันทึกในเครื่องแล้ว';
    this.lastSyncAt = null;
    this._listeners = new Set();
  }

  onStatusChange(cb) {
    this._listeners.add(cb);
  }

  _notify(status) {
    this.statusText = status;
    this._listeners.forEach((cb) => cb(status, this));
  }

  async detectLocalServer() {
    const host = window.location.hostname || '';
    const isLocalHost =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      host.startsWith('172.');
    if (!isLocalHost) {
      this.localServerAvailable = false;
      return null;
    }
    try {
      const res = await fetch('/api/sync-info', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json.ok) {
          this.localServerAvailable = true;
          this.syncInfo = json;
          return json;
        }
      }
    } catch {
      this.localServerAvailable = false;
    }
    return null;
  }

  async pullAndMerge(localState) {
    let merged = localState;

    // 1. Local Wi-Fi Server Sync
    if (this.localServerAvailable) {
      try {
        this._notify('กำลังซิงก์ผ่าน Wi-Fi...');
        const res = await fetch('/api/progress', { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json.ok && json.data) {
            merged = mergeStates(merged, json.data);
          }
          // Push merged state back so server is up to date
          await fetch('/api/progress', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(merged),
          });
          this.lastSyncAt = Date.now();
          this._notify('ซิงก์ผ่าน Wi-Fi แล้ว');
        }
      } catch {
        this._notify('ออฟไลน์ (บันทึกในเครื่อง)');
      }
    }

    // 2. Optional GitHub Gist Cloud Sync
    const cloud = loadCloudConfig();
    if (cloud.token && cloud.gistId) {
      try {
        this._notify('กำลังซิงก์คลาวด์...');
        const remote = await this.pullFromGist(cloud.token, cloud.gistId);
        if (remote) {
          merged = mergeStates(merged, remote);
        }
        await this.pushToGist(cloud.token, cloud.gistId, merged);
        this.lastSyncAt = Date.now();
        this._notify('ซิงก์คลาวด์แล้ว');
      } catch {
        this._notify('ซิงก์คลาวด์ไม่สำเร็จ (เก็บในเครื่องไว้แล้ว)');
      }
    }

    if (!this.localServerAvailable && !(cloud.token && cloud.gistId)) {
      this._notify('บันทึกในเครื่องแล้ว');
    }

    saveLocalState(merged);
    return merged;
  }

  async pushState(state) {
    saveLocalState(state);

    if (this.localServerAvailable) {
      try {
        const res = await fetch('/api/progress', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(state),
        });
        if (res.ok) {
          const json = await res.json();
          this.lastSyncAt = Date.now();
          this._notify('ซิงก์ผ่าน Wi-Fi แล้ว');
          if (json.data) {
            saveLocalState(json.data);
            return json.data;
          }
        }
      } catch {
        this._notify('ออฟไลน์ (บันทึกในเครื่อง)');
      }
    }

    const cloud = loadCloudConfig();
    if (cloud.token && cloud.gistId) {
      try {
        await this.pushToGist(cloud.token, cloud.gistId, state);
        this.lastSyncAt = Date.now();
        this._notify('ซิงก์คลาวด์แล้ว');
      } catch {
        this._notify('เก็บในเครื่องแล้ว (รอซิงก์คลาวด์)');
      }
    }

    return state;
  }

  async setupGistCloudSync(token, existingGistId, currentState) {
    const cleanToken = token.trim();
    const cleanGistId = (existingGistId || '').trim();
    if (!cleanToken) throw new Error('กรุณาใส่ GitHub Personal Access Token');

    if (cleanGistId) {
      const remote = await this.pullFromGist(cleanToken, cleanGistId);
      const merged = remote ? mergeStates(currentState, remote) : currentState;
      await this.pushToGist(cleanToken, cleanGistId, merged);
      saveCloudConfig({ token: cleanToken, gistId: cleanGistId });
      saveLocalState(merged);
      this._notify('เชื่อมต่อคลาวด์สำเร็จ!');
      return { gistId: cleanGistId, state: merged };
    } else {
      // Create a new private Gist
      const res = await fetch('https://api.github.com/gists', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cleanToken}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description: 'Nihongo 360 Cross-Device Progress Sync',
          public: false,
          files: {
            'nihongo360-progress.json': {
              content: JSON.stringify(currentState, null, 2),
            },
          },
        }),
      });
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`สร้าง Gist ไม่สำเร็จ (${res.status}): ${err.slice(0, 120)}`);
      }
      const created = await res.json();
      saveCloudConfig({ token: cleanToken, gistId: created.id });
      this._notify('สร้างคลาวด์ซิงก์สำเร็จ!');
      return { gistId: created.id, state: currentState };
    }
  }

  async pullFromGist(token, gistId) {
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
      },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`ดึงข้อมูล Gist ไม่สำเร็จ (${res.status})`);
    const gist = await res.json();
    const file = gist.files?.['nihongo360-progress.json'];
    if (!file || !file.content) return null;
    return JSON.parse(file.content);
  }

  async pushToGist(token, gistId, state) {
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        files: {
          'nihongo360-progress.json': {
            content: JSON.stringify(state, null, 2),
          },
        },
      }),
    });
    if (!res.ok) throw new Error(`บันทึก Gist ไม่สำเร็จ (${res.status})`);
  }

  // Instant Sync Code (UTF-8 safe Base64)
  exportSyncCode(state) {
    const json = JSON.stringify(state);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return `NH360:${btoa(bin)}`;
  }

  importSyncCode(code, currentState) {
    const trimmed = String(code || '').trim();
    const payload = trimmed.startsWith('NH360:') ? trimmed.slice(6) : trimmed;
    const bin = atob(payload);
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') throw new Error('รหัสซิงก์ไม่ถูกต้อง');
    return mergeStates(currentState, parsed);
  }
}

export function computeStreak(studyLog) {
  const dates = Object.keys(studyLog || {}).filter((d) => Number(studyLog[d]) > 0);
  if (!dates.length) return 0;
  const set = new Set(dates);

  const fmt = (dateObj) => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  let streak = 0;
  const cur = new Date();
  if (!set.has(fmt(cur))) {
    cur.setDate(cur.getDate() - 1);
  }
  while (set.has(fmt(cur))) {
    streak += 1;
    cur.setDate(cur.getDate() - 1);
  }
  return streak;
}

export function getTodayDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
