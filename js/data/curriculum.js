// 360-Day Structured Japanese Mastery & Travel Program Engine
// Maps Day 1 -> Day 360 across 6 Phases (12 Months / 52 Weeks)

import { HIRAGANA, KATAKANA, DAKUTEN_NOTES } from './kana.js';
import { KANJI_LIST } from './kanji.js';
import { VOCAB_LIST } from './vocab.js';
import { GRAMMAR_LIST } from './grammar.js';
import { TRAVEL_SCENARIOS } from './travel.js';
import { VOCALOID_VOCAB, getVocaloidForDay } from './vocaloid.js';

export const PHASES = [
  {
    id: 1,
    name: 'Phase 1: ปลดล็อกตัวอักษร & เสียงญี่ปุ่น',
    shortName: 'เดือน 1 • อักษร & ทักทาย',
    days: [1, 30],
    level: 'Zero → Kana Master',
    recommendedMins: 28,
    color: '#C83E37',
    goal: 'อ่านฮิรางานะและคาตาคานะคล่อง 100% + พูดทักทาย/ขอบคุณ/ตัวเลขเอาตัวรอดได้',
  },
  {
    id: 2,
    name: 'Phase 2: ปูพื้นฐานประโยค & ไวยากรณ์ JLPT N5 (ตอนต้น)',
    shortName: 'เดือน 2–3 • พื้นฐาน N5',
    days: [31, 90],
    level: 'JLPT N5 (Part 1)',
    recommendedMins: 28,
    color: '#2B5B84',
    goal: 'แต่งประโยคสุภาพ ます/です ใช้คำช่วยหลักได้ถูก รู้คำศัพท์พื้นฐานและคันจิ 40 ตัวแรก',
  },
  {
    id: 3,
    name: 'Phase 3: รูป て-form, ขอร้อง & จบเนื้อหา JLPT N5 ครบชุด',
    shortName: 'เดือน 4–5 • ครบสูตร N5',
    days: [91, 150],
    level: 'JLPT N5 Complete',
    recommendedMins: 28,
    color: '#2E7D5B',
    goal: 'ผันรูป て / ない / た คล่อง ขออนุญาต-ขอร้องได้ จบคันจิ N5 และผ่าน Checkpoint N5',
  },
  {
    id: 4,
    name: 'Phase 4: เจาะลึกสถานการณ์เที่ยวญี่ปุ่นจริง 10 ด่าน',
    shortName: 'เดือน 6–8 • เอาตัวรอดเที่ยวญี่ปุ่น',
    days: [151, 225],
    level: 'Travel Ready',
    recommendedMins: 28,
    color: '#D4822A',
    goal: 'รับมือสนามบิน รถไฟ โรงแรม ร้านอาหาร คอนบินิ ช้อปปิ้ง และเหตุฉุกเฉินได้จริง',
  },
  {
    id: 5,
    name: 'Phase 5: ยกระดับสู่ JLPT N4 & การสื่อสารธรรมชาติ',
    shortName: 'เดือน 9–11 • อัปเลเวล N4',
    days: [226, 315],
    level: 'JLPT N4 Core',
    recommendedMins: 30,
    color: '#6B4C9A',
    goal: 'ใช้รูปสามารถ (ทำได้) เงื่อนไข (たら) ลองทำดู (てみる) ฟัง Keigo พนักงานออก และรู้คันจิ 100 ตัว',
  },
  {
    id: 6,
    name: 'Phase 6: โค้งสุดท้ายก่อนบิน! ซ้อมทริปจำลอง & สปีดฟังจริง',
    shortName: 'เดือน 12 • พร้อมบินญี่ปุ่น!',
    days: [316, 360],
    level: 'Trip Ready + N5/N4 Solid',
    recommendedMins: 28,
    color: '#B8336A',
    goal: 'จำลองการเดินทางตั้งแต่ลงเครื่องจนกลับบ้าน ฝึกฟังความเร็วธรรมชาติ 1.0x–1.15x',
  },
];

export function getPhaseForDay(day) {
  return PHASES.find((p) => day >= p.days[0] && day <= p.days[1]) || PHASES[0];
}

// Helper to slice cyclically without overflowing
function sliceWrap(arr, start, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push(arr[(start + i) % arr.length]);
  }
  return out;
}

const HIRAGANA_GROUPS = [
  { title: 'ฮิรางานะ วรรค あ (a i u e o)', chars: HIRAGANA.slice(0, 5) },
  { title: 'ฮิรางานะ วรรค か (ka ki ku ke ko)', chars: HIRAGANA.slice(5, 10) },
  { title: 'ฮิรางานะ วรรค さ (sa shi su se so)', chars: HIRAGANA.slice(10, 15) },
  { title: 'ฮิรางานะ วรรค た (ta chi tsu te to)', chars: HIRAGANA.slice(15, 20) },
  { title: 'ฮิรางานะ วรรค な (na ni nu ne no)', chars: HIRAGANA.slice(20, 25) },
  { title: 'ฮิรางานะ วรรค は (ha hi fu he ho)', chars: HIRAGANA.slice(25, 30) },
  { title: 'ฮิรางานะ วรรค ま (ma mi mu me mo)', chars: HIRAGANA.slice(30, 35) },
  { title: 'ฮิรางานะ วรรค や & ら (ya-ro)', chars: HIRAGANA.slice(35, 43) },
  { title: 'ฮิรางานะ วรรค わ・を・ん + เสียงก้อง (Dakuten)', chars: HIRAGANA.slice(43, 46), extraDakuten: true },
];

const KATAKANA_GROUPS = [
  { title: 'คาตาคานะ วรรค ア (a i u e o)', chars: KATAKANA.slice(0, 5) },
  { title: 'คาตาคานะ วรรค カ (ka ki ku ke ko)', chars: KATAKANA.slice(5, 10) },
  { title: 'คาตาคานะ วรรค サ (sa shi su se so)', chars: KATAKANA.slice(10, 15) },
  { title: 'คาตาคานะ วรรค タ (ta chi tsu te to)', chars: KATAKANA.slice(15, 20) },
  { title: 'คาตาคานะ วรรค ナ (na ni nu ne no)', chars: KATAKANA.slice(20, 25) },
  { title: 'คาตาคานะ วรรค ハ (ha hi fu he ho)', chars: KATAKANA.slice(25, 30) },
  { title: 'คาตาคานะ วรรค マ (ma mi mu me mo)', chars: KATAKANA.slice(30, 35) },
  { title: 'คาตาคานะ วรรค ヤ・ラ (ya-ro)', chars: KATAKANA.slice(35, 43) },
  { title: 'คาตาคานะ วรรค ワ・ヲ・ン + ฝึกอ่านป้าย/เมนู', chars: KATAKANA.slice(43, 46), extraDakuten: true },
];

const MILESTONE_DAYS = {
  14: 'ปลดล็อกฮิรางานะครบ 46 ตัว + เสียงพิเศษ!',
  26: 'ปลดล็อกคาตาคานะครบ 46 ตัว อ่านเมนูคาเฟ่-ราเมงได้แล้ว!',
  30: 'จบเดือนที่ 1: พื้นฐานอักษร + ประโยคทักทายครบ!',
  90: 'จบเดือนที่ 3: แต่งประโยคสุภาพและคำช่วย N5 คล่อง!',
  150: 'MILESTONE 1: จบหลักสูตร JLPT N5 ครบทั้งไวยากรณ์และคันจิ!',
  225: 'MILESTONE 2: ผ่านครบทั้ง 10 สถานการณ์เที่ยวญี่ปุ่นจริง!',
  315: 'MILESTONE 3: จบเนื้อหาหลัก JLPT N4 + ฟังคำสุภาพพนักงานออก!',
  360: 'GRADUATION! พร้อมบินไปเที่ยวญี่ปุ่นอย่างมั่นใจเต็มร้อย!',
};

export function getDayLesson(dayNum, musicMode = 'mix') {
  const day = Math.max(1, Math.min(360, Number(dayNum) || 1));
  const phase = getPhaseForDay(day);
  const week = Math.ceil(day / 7);
  const month = Math.min(12, Math.ceil(day / 30));
  const isReviewDay = day % 7 === 0;
  const milestone = MILESTONE_DAYS[day] || null;

  let title = '';
  let subtitle = '';
  let focusTip = '';
  let kanaItems = [];
  let showDakuten = false;
  let kanjiItems = [];
  let vocabItems = [];
  let grammarItem = null;
  let travelItem = null;
  let shadowingSentences = [];

  if (day <= 30) {
    // PHASE 1: Hiragana (1-14), Katakana (15-26), Survival Basics (27-30)
    if (day <= 14) {
      if (isReviewDay) {
        const upTo = day === 7 ? 25 : 46;
        title = day === 7 ? 'ทบทวนฮิรางานะครึ่งแรก (あ〜の)' : 'สอบวัดระดับฮิรางานะครบ 46 ตัว + เสียงควบ';
        subtitle = 'ทบทวนตัวอักษรที่เรียนมา ฝึกคัด และทดสอบการอ่านคำจริง';
        focusTip = 'วันอาทิตย์เป็นวันทบทวนเบาๆ เพื่อย้ายความรู้จากความจำระยะสั้นไปสู่ความจำระยะยาวครับ';
        kanaItems = HIRAGANA.slice(day === 7 ? 0 : 25, upTo).slice(0, 10);
        showDakuten = day === 14;
        vocabItems = sliceWrap(VOCAB_LIST.slice(0, 12), day, 4);
      } else {
        const idxMap = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 6, 9: 7, 10: 8, 11: 0, 12: 3, 13: 6 };
        const gIdx = idxMap[day] ?? 0;
        const grp = HIRAGANA_GROUPS[gIdx];
        if (day <= 10) {
          title = grp.title;
          subtitle = 'จำรูปร่างด้วยทริกภาษาไทย + ฝึกออกเสียง + ลองเขียนบนกระดานคัด';
          kanaItems = grp.chars;
          showDakuten = Boolean(grp.extraDakuten);
        } else {
          const drillTitles = {
            11: 'ฝึกประสมเสียงก้อง (が・ざ・だ・ば・ぱ) และอ่านคำศัพท์',
            12: 'ฝึกเสียงควบกล้ำ (きゃ・しゃ・ちゃ) และเสียงกัก (っ)',
            13: 'ฝึกอ่านคำศัพท์เที่ยวญี่ปุ่นด้วยฮิรางานะล้วน',
          };
          title = drillTitles[day];
          subtitle = 'เน้นอ่านคำจริงโดยไม่พึ่งโรมาจิ';
          kanaItems = grp.chars;
          showDakuten = true;
        }
        focusTip = 'กดฟังเสียงแล้วออกเสียงตาม 3 รอบ จากนั้นใช้กระดานเขียนด้านล่างคัดตัวละ 3 ครั้ง';
        vocabItems = sliceWrap(VOCAB_LIST.slice(0, 14), (day - 1) * 2, 4);
      }
      shadowingSentences = [
        { jp: 'おはようございます。', romaji: 'Ohayou gozaimasu.', th: 'สวัสดีตอนเช้าครับ' },
        { jp: 'ありがとうございます。', romaji: 'Arigatou gozaimasu.', th: 'ขอบคุณมากครับ' },
        { jp: 'すみません、お願いします。', romaji: 'Sumimasen, onegaishimasu.', th: 'ขอโทษครับ รบกวนด้วยครับ' },
      ];
    } else if (day <= 26) {
      if (isReviewDay) {
        title = 'ทบทวนคาตาคานะ & ฝึกอ่านเมนูคาเฟ่/ร้านอาหาร';
        subtitle = 'แยกตัวอักษรที่คล้ายกัน เช่น シ vs ツ และ ソ vs ン';
        focusTip = 'จำง่ายๆ: シ(ชิ) กับ ン(อึน) ลากจากล่างขึ้นบน ส่วน ツ(สึ) กับ ソ(โสะ) ลากจากบนลงล่าง!';
        kanaItems = KATAKANA.slice(10, 20);
        vocabItems = sliceWrap(VOCAB_LIST, day * 2, 5);
      } else {
        const kMap = { 15: 0, 16: 1, 17: 2, 18: 3, 19: 4, 20: 5, 22: 6, 23: 7, 24: 8, 25: 2, 26: 4 };
        const grp = KATAKANA_GROUPS[kMap[day] ?? 0];
        title = day <= 24 ? grp.title : day === 25 ? 'เจาะลึกตัวอักษรฝาแฝด (シ/ツ, ソ/ン) + เสียงยาว ー' : 'ฝึกอ่านป้ายคาตาคานะยอดฮิตในญี่ปุ่น';
        subtitle = 'คาตาคานะคือตัวช่วยชีวิตเวลาอ่านเมนูอาหาร ป้ายโรงแรม และชื่อสินค้า!';
        focusTip = 'ลองเดาเสียงภาษาอังกฤษที่ซ่อนอยู่ในคำคาตาคานะ เช่น ホテル (Hotel), コーヒー (Coffee)';
        kanaItems = grp.chars;
        showDakuten = day >= 24;
        vocabItems = sliceWrap(VOCAB_LIST, day * 2, 4);
      }
      shadowingSentences = [
        { jp: 'アイスコーヒーをお願いします。', romaji: 'Aisu koohii wo onegaishimasu.', th: 'ขอกาแฟเย็นครับ' },
        { jp: 'ホテルはどこですか。', romaji: 'Hoteru wa doko desu ka.', th: 'โรงแรมอยู่ที่ไหนครับ?' },
        { jp: 'トイレはどこですか。', romaji: 'Toire wa doko desu ka.', th: 'ห้องน้ำอยู่ที่ไหนครับ?' },
      ];
    } else {
      const sTitles = {
        27: 'คำทักทายเอาตัวรอด & ประโยคสุภาพใช้ได้ทุกวัน',
        28: 'ตัวเลข 1–10,000 และการฟังราคาเงินเยน',
        29: 'การบอกเวลา วันทั้ง 7 และวันที่',
        30: 'สรุปเดือนที่ 1: ทดสอบอักษร + เอาตัวรอดขั้นต้น',
      };
      title = sTitles[day];
      subtitle = 'ปิดเดือนแรกอย่างมั่นใจ พร้อมขึ้นไวยากรณ์ N5 ในเดือนที่ 2!';
      focusTip = 'ฝึกพูดออกเสียงดังๆ ให้ชินปากโดยไม่ต้องกลัวผิดครับ';
      kanjiItems = KANJI_LIST.slice((day - 27) * 4, (day - 27) * 4 + 4);
      vocabItems = sliceWrap(VOCAB_LIST.slice(0, 26), (day - 27) * 4, 5);
      grammarItem = GRAMMAR_LIST[0];
      shadowingSentences = grammarItem.examples;
    }
  } else if (day <= 90) {
    // PHASE 2: N5 Part 1 (Grammar g01-g08, Kanji 0-44, Vocab)
    const offset = day - 31;
    const gIdx = Math.floor(offset / 7.5) % 8;
    grammarItem = GRAMMAR_LIST[gIdx];
    kanjiItems = sliceWrap(KANJI_LIST.slice(0, 44), Math.floor(offset / 2) * 2, 3);
    vocabItems = sliceWrap(VOCAB_LIST.slice(12, 60), offset * 2, 5);
    if (isReviewDay) {
      title = `ทบทวนประจำสัปดาห์ที่ ${week}: ${grammarItem.title}`;
      subtitle = 'รวมคำศัพท์ คันจิ และฝึกแต่งประโยคจากสัปดาห์นี้';
      focusTip = 'ลองปิดคำอ่านโรมาจิ (ปุ่มด้านบน) แล้วฝึกอ่านจากตัวฮิรางานะ/คันจิจริงดูครับ';
    } else {
      title = `ไวยากรณ์ N5: ${grammarItem.title}`;
      subtitle = `วันฝึกที่ ${(offset % 7) + 1} ของสัปดาห์ • คำศัพท์ใหม่ 5 คำ + คันจิ 3 ตัว`;
      focusTip = grammarItem.travelTip;
    }
    shadowingSentences = grammarItem.examples;
  } else if (day <= 150) {
    // PHASE 3: N5 Completion (Grammar g09-g16, Kanji 30-70)
    const offset = day - 91;
    const gIdx = 8 + (Math.floor(offset / 7.5) % 8);
    grammarItem = GRAMMAR_LIST[gIdx];
    kanjiItems = sliceWrap(KANJI_LIST.slice(26, 72), Math.floor(offset / 2) * 2, 3);
    vocabItems = sliceWrap(VOCAB_LIST.slice(26, 78), offset * 2, 5);
    travelItem = TRAVEL_SCENARIOS[offset % 4];
    if (isReviewDay) {
      title = `ทบทวนสัปดาห์ที่ ${week} & ซ้อมพูดสั้นๆ`;
      subtitle = `ทวนรูปผันกริยา: ${grammarItem.title}`;
      focusTip = 'รูป て และรูป たい ใช้บ่อยมากตอนไปญี่ปุ่น ฝึกพูดออกเสียงซ้ำอย่างน้อย 5 รอบ!';
    } else {
      title = day === 150 ? 'JLPT N5 Checkpoint: ทบทวนใหญ่ครบสูตร N5!' : `ไวยากรณ์ N5+: ${grammarItem.title}`;
      subtitle = `ผันกริยาแม่นยำ + คันจิป้ายและอาหาร 3 ตัว`;
      focusTip = grammarItem.travelTip;
    }
    shadowingSentences = grammarItem.examples;
  } else if (day <= 225) {
    // PHASE 4: Deep Real Japan Travel Mastery (All 10 Travel Scenarios + Signs Kanji)
    const offset = day - 151;
    const tIdx = Math.floor(offset / 7.5) % TRAVEL_SCENARIOS.length;
    travelItem = TRAVEL_SCENARIOS[tIdx];
    grammarItem = GRAMMAR_LIST[(offset % 16)];
    kanjiItems = sliceWrap(KANJI_LIST.slice(26, 95), offset * 2, 3);
    vocabItems = sliceWrap(VOCAB_LIST.slice(50, 96), offset * 2, 5);
    if (isReviewDay) {
      title = `ซ้อมสวมบทบาท (Roleplay): ${travelItem.title}`;
      subtitle = 'ฝึกฟังประโยคพนักงานแล้วตอบโต้ทันทีโดยไม่ดูคำแปล';
      focusTip = travelItem.tip;
    } else {
      title = `ภารกิจเที่ยวญี่ปุ่น: ${travelItem.title}`;
      subtitle = `${travelItem.subtitle} • ฝึกบทสนทนาจริง + อ่านป้ายคันจิ`;
      focusTip = travelItem.tip;
    }
    shadowingSentences = travelItem.dialogues.map((d) => ({
      jp: d.jp,
      romaji: d.romaji,
      th: `[${d.label}] ${d.th}`,
    }));
  } else if (day <= 315) {
    // PHASE 5: JLPT N4 Upgrade & Natural Communication (Grammar g17-g24, Kanji 65-100)
    const offset = day - 226;
    const gIdx = 16 + (Math.floor(offset / 11) % 8);
    grammarItem = GRAMMAR_LIST[gIdx];
    kanjiItems = sliceWrap(KANJI_LIST.slice(60, 100), offset * 2, 3);
    vocabItems = sliceWrap(VOCAB_LIST, offset * 3, 5);
    travelItem = TRAVEL_SCENARIOS[(offset + 3) % TRAVEL_SCENARIOS.length];
    if (isReviewDay) {
      title = `ทบทวนระดับ N4 สัปดาห์ที่ ${week}: ${grammarItem.title}`;
      subtitle = 'เชื่อมโยงไวยากรณ์ N4 กับการพูดคุยจริงในญี่ปุ่น';
      focusTip = 'ลองปรับความเร็วเสียงเป็น 1.0x และปิดโรมาจิเพื่อฝึกฟังเหมือนอยู่ในญี่ปุ่นจริง!';
    } else {
      title = day === 315 ? 'JLPT N4 Checkpoint: ทดสอบความพร้อมระดับ N4!' : `อัปเลเวล N4: ${grammarItem.title}`;
      subtitle = `สื่อสารธรรมชาติมากขึ้น + คันจิ N4 ระดับใช้งานจริง`;
      focusTip = grammarItem.travelTip;
    }
    shadowingSentences = grammarItem.examples;
  } else {
    // PHASE 6: Final Pre-Trip 45-Day Countdown Simulation (Days 316-360)
    const offset = day - 316;
    const tIdx = offset % TRAVEL_SCENARIOS.length;
    travelItem = TRAVEL_SCENARIOS[tIdx];
    grammarItem = GRAMMAR_LIST[16 + (offset % 8)];
    kanjiItems = sliceWrap(KANJI_LIST.filter((k) => k.tag === 'ป้ายเที่ยว' || k.tag === 'เดินทาง' || k.tag === 'อาหาร'), offset * 2, 4);
    vocabItems = sliceWrap(VOCAB_LIST, offset * 4, 6);
    const daysLeft = 360 - day;
    title =
      day === 360
        ? 'Day 360: พร้อมบินสู่ญี่ปุ่น! (Final Graduation)'
        : `ซ้อมก่อนบิน (อีก ${daysLeft} วัน): ${travelItem.title}`;
    subtitle = 'จำลองสถานการณ์จริงเต็มรูปแบบ + ฝึกฟังความเร็วเจ้าของภาษา';
    focusTip = 'เปิดเสียง 1.0x หรือ 1.15x แล้วพูดตามทันที (Shadowing) เพื่อให้ปากและหูตอบสนองอัตโนมัติ!';
    shadowingSentences = travelItem.dialogues.map((d) => ({
      jp: d.jp,
      romaji: d.romaji,
      th: `[${d.label}] ${d.th}`,
    }));
  }

  // Daily Vocaloid × Ado song vocabulary & memorable phrases (3 fresh items/day)
  const vocaloidItems = getVocaloidForDay(day, 3, musicMode);

  // Enrich shadowing with 2 memorable Vocaloid song hooks so speaking practice is longer & more fun
  const combinedShadowing = [
    ...shadowingSentences,
    ...vocaloidItems.slice(0, 2).map((v) => ({
      jp: v.hookJp,
      romaji: v.hookRomaji,
      th: `${v.hookTh}`,
      songBadge: `🎤 ${v.song}`,
    })),
  ];

  // Generate 8 targeted multiple-choice quiz questions (including 2 Vocaloid / Miku song questions)
  const quiz = buildDailyQuiz({ day, kanaItems, kanjiItems, vocabItems, vocaloidItems, grammarItem, travelItem });

  // Build 5 Realistic Daily Study Blocks (Standard ~28m vs Express ~16m)
  const blocks = [
    {
      id: 'srs',
      name: '1. อุ่นเครื่องแฟลชการ์ด (SRS)',
      standardMin: 5,
      expressMin: 3,
      desc: 'ทบทวนอักษร คำศัพท์ คันจิ และศัพท์เพลง Miku ที่ถึงรอบความจำวันนี้',
      actionLabel: '🃏 ไปทบทวน SRS',
      actionView: 'srs',
    },
    {
      id: 'core',
      name: '2. บทเรียนหลัก + คัดเขียน & ทายคำศัพท์',
      standardMin: 8,
      expressMin: 5,
      desc: kanaItems.length > 0
        ? 'จำตัวอักษร + คัดบนกระดาน 3 รอบ + ปิดคำแปลทดสอบคำศัพท์วันนี้'
        : 'ศึกษาไวยากรณ์ คัดคันจิประจำวัน และปิดคำแปลทดสอบคำศัพท์วันนี้',
      actionLabel: '✍️ เริ่มฝึกเลย',
      actionAnchor: kanaItems.length > 0 ? 'today-writing-section' : kanjiItems.length > 0 ? 'today-kanji-section' : 'today-vocab-section',
    },
    {
      id: 'vocaloid',
      name: '3. 🎤 ศัพท์ & ท่อนจำจากเพลง Vocaloid / Miku',
      standardMin: 5,
      expressMin: 3,
      desc: 'จำ 3 คำศัพท์พร้อมท่อนฮิตจากเพลง Miku ฟังเสียงและลองปิดคำแปลทายความหมาย',
      actionLabel: '🎵 ไปฝึกศัพท์ Miku',
      actionAnchor: 'vocaloid-section',
    },
    {
      id: 'shadowing',
      name: '4. 🎧 ฝึกฟัง & พูดตาม (Shadowing 2 สปีด)',
      standardMin: 5,
      expressMin: 2,
      desc: 'ฟังและพูดตาม 2 รอบ: รอบช้า (0.75x) ให้ชัดคำ → รอบปกติ (1.0x) ให้คล่องปาก',
      actionLabel: '🎧 เริ่มฝึกพูดตาม',
      actionAnchor: 'shadowing-section',
    },
    {
      id: 'quiz',
      name: '5. 🎯 แบบทดสอบประจำวัน (Mini Quiz 8 ข้อ)',
      standardMin: 5,
      expressMin: 3,
      desc: 'วัดผลรวมบทเรียนหลัก + ศัพท์เพลง Vocaloid 8 ข้อ เพื่อบันทึกวันเรียนและต่อ Streak!',
      actionLabel: '🎯 ทำแบบทดสอบ',
      actionAnchor: 'daily-quiz-section',
    },
  ];

  return {
    day,
    week,
    month,
    phase,
    isReviewDay,
    milestone,
    title,
    subtitle,
    focusTip,
    recommendedMins: phase.recommendedMins,
    blocks,
    kanaItems,
    showDakuten,
    dakutenNotes: showDakuten ? DAKUTEN_NOTES : [],
    kanjiItems,
    vocabItems,
    vocaloidItems,
    grammarItem,
    travelItem,
    shadowingSentences: combinedShadowing,
    quiz,
  };
}

function deterministicShuffle(arr, seed) {
  const copy = [...arr];
  let s = seed * 9301 + 49297;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildDailyQuiz({ day, kanaItems, kanjiItems, vocabItems, vocaloidItems = [] }) {
  const questions = [];

  // 1. Kana questions if Phase 1
  if (kanaItems.length > 0) {
    const pool = day <= 14 ? HIRAGANA : KATAKANA;
    kanaItems.slice(0, 3).forEach((item, idx) => {
      const distractors = deterministicShuffle(
        pool.filter((p) => p.romaji !== item.romaji),
        day * 13 + idx
      )
        .slice(0, 3)
        .map((d) => `${d.th} (${d.romaji})`);
      const correct = `${item.th} (${item.romaji})`;
      questions.push({
        prompt: `ตัวอักษร 「${item.char}」 อ่านออกเสียงว่าอย่างไร?`,
        speak: item.char,
        options: deterministicShuffle([correct, ...distractors], day + idx * 7),
        answer: correct,
        explain: `${item.char} = ${item.th} (${item.romaji}) — ${item.mnemonic}`,
      });
    });
  }

  // 2. Kanji questions
  if (kanjiItems.length > 0) {
    kanjiItems.slice(0, 2).forEach((k, idx) => {
      const distractors = deterministicShuffle(
        KANJI_LIST.filter((x) => x.char !== k.char && x.th !== k.th),
        day * 19 + idx
      )
        .slice(0, 3)
        .map((x) => x.th);
      questions.push({
        prompt: `คันจิ 「${k.char}」 มีความหมายว่าอะไร?`,
        speak: k.words[0]?.split(' ')[0] || k.char,
        options: deterministicShuffle([k.th, ...distractors], day * 5 + idx),
        answer: k.th,
        explain: `${k.char} แปลว่า "${k.th}" (เช่น ${k.words[0]})`,
      });
    });
  }

  // 3. Vocab questions (fill up to 6 core questions before adding 2 Vocaloid questions)
  const targetCoreCount = 6;
  const needed = Math.max(2, targetCoreCount - questions.length);
  const vSource = vocabItems.length >= needed ? vocabItems : sliceWrap(VOCAB_LIST, day * 3, Math.max(needed, 6));
  const usedVocabIds = new Set();
  for (let i = 0; i < needed && questions.length < targetCoreCount; i++) {
    const v = vSource[i % vSource.length];
    if (usedVocabIds.has(v.id)) continue;
    usedVocabIds.add(v.id);
    const distractors = deterministicShuffle(
      VOCAB_LIST.filter((x) => x.id !== v.id && x.th !== v.th),
      day * 29 + i
    )
      .slice(0, 3)
      .map((x) => x.th);
    questions.push({
      prompt: `คำว่า 「${v.jp}」 (${v.kana}) แปลว่าอะไร?`,
      speak: v.jp,
      options: deterministicShuffle([v.th, ...distractors], day * 11 + i),
      answer: v.th,
      explain: `${v.jp} (${v.romaji}) = ${v.th}`,
    });
  }

  // 4. Vocaloid / Hatsune Miku Song Vocabulary questions (2 per day!)
  if (vocaloidItems.length > 0) {
    const v1 = vocaloidItems[0];
    const d1 = deterministicShuffle(
      VOCALOID_VOCAB.filter((x) => x.id !== v1.id && x.th !== v1.th),
      day * 37 + 1
    )
      .slice(0, 3)
      .map((x) => x.th);
    questions.push({
      badge: `🎤 ${v1.song}`,
      prompt: `คำว่า 「${v1.word}」 (${v1.kana}) จากเพลง ${v1.song} แปลว่าอะไร?`,
      speak: v1.word,
      options: deterministicShuffle([v1.th, ...d1], day * 41 + 1),
      answer: v1.th,
      explain: `${v1.word} (${v1.romaji}) = "${v1.th}" — ท่อนจำ: 「${v1.hookJp}」 (${v1.hookTh})`,
    });

    if (vocaloidItems.length > 1) {
      const v2 = vocaloidItems[1];
      const d2 = deterministicShuffle(
        VOCALOID_VOCAB.filter((x) => x.id !== v2.id && x.word !== v2.word),
        day * 43 + 2
      )
        .slice(0, 3)
        .map((x) => `${x.word} (${x.kana})`);
      const correct2 = `${v2.word} (${v2.kana})`;
      questions.push({
        badge: `🎤 ${v2.song}`,
        prompt: `ในเพลง ${v2.song} คำที่แปลว่า "${v2.th}" คือข้อใด?`,
        speak: v2.hookJp,
        options: deterministicShuffle([correct2, ...d2], day * 47 + 2),
        answer: correct2,
        explain: `${v2.word} (${v2.kana}) = ${v2.th} • จากท่อน 「${v2.hookJp}」`,
      });
    }
  }

  return questions.slice(0, 8);
}

const _srsDeckCache = new Map();

// Build SRS deck entries from all learned items up to a given day (uncapped & cached per day)
export function getSrsItemsUpToDay(maxDay) {
  const cap = Math.max(1, Math.min(360, Number(maxDay) || 1));
  if (_srsDeckCache.has(cap)) {
    return _srsDeckCache.get(cap);
  }

  const items = [];
  const seen = new Set();

  const addItem = (id, front, reading, romaji, back, type, speak, extra = null) => {
    if (seen.has(id)) return;
    seen.add(id);
    items.push({ id, front, reading, romaji, back, type, speak: speak || front, ...(extra || {}) });
  };

  for (let d = 1; d <= cap; d++) {
    const lesson = getDayLesson(d);
    for (const k of lesson.kanaItems) {
      addItem(`kana_${k.char}`, k.char, k.th, k.romaji, `${k.th} (${k.romaji}) — ${k.mnemonic}`, 'อักษร', k.char);
    }
    for (const kj of lesson.kanjiItems) {
      addItem(`kanji_${kj.char}`, kj.char, `${kj.on} / ${kj.kun}`, kj.tag, `${kj.th} • ${kj.words[0]}`, 'คันจิ', kj.words[0]?.split(' ')[0] || kj.char);
    }
    for (const v of lesson.vocabItems) {
      addItem(`vocab_${v.id}`, v.jp, v.kana, v.romaji, v.th, 'คำศัพท์', v.jp);
    }
    for (const mv of lesson.vocaloidItems || []) {
      addItem(
        `voc_${mv.id}`,
        mv.word,
        mv.kana,
        mv.romaji,
        mv.th,
        '🎤 Vocaloid',
        mv.word,
        { song: mv.song, singer: mv.singer, producer: mv.producer, hookJp: mv.hookJp, hookTh: mv.hookTh }
      );
    }
    if (lesson.travelItem) {
      lesson.travelItem.dialogues.forEach((dlg, idx) => {
        addItem(`tr_${lesson.travelItem.id}_${idx}`, dlg.jp, dlg.kana, dlg.romaji, `[${dlg.label}] ${dlg.th}`, 'เที่ยวญี่ปุ่น', dlg.jp);
      });
    }
  }

  _srsDeckCache.set(cap, items);
  return items;
}
