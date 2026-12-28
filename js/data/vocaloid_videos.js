// Verified Official YouTube Video IDs for Iconic Vocaloid / Hatsune Miku Songs
// Enables instant in-app playback via floating mini-player without leaving Nihongo 360

const SONG_VIDEO_PATTERNS = [
  // Core Classics & Mega Hits (ryo, Kurousa-P, kz, wowaka, 40mP, doriko, Yuuyu, halyosy)
  ['千本桜', 'shs0rAiwsGQ'],
  ['ワールドイズマイン', 'jhl5afLEKdo'],
  ['Tell Your World', 'PqJNc9KVIZE'],
  ['メルト', 'o1jAMSQyVPc'],
  ['ローリンガール', 'vnw8zURAxkU'],
  ['深海少女', '2CwBFr-Eoxg'],
  ['ぽっぴっぽー', 'ikgQhG4AlVk'],
  ['からくりピエロ', 'xxFkW3PCT5M'],
  ['アスノヨゾラ哨戒班', 'XogSflwXgpw'],
  ['Hand in Hand', 'RKtoreimcQ8'],
  ['39みゅーじっく', 'OuLZlZ18APQ'],
  ['ココロ', 'gHYBLM3OdL4'],
  ['ODDS&ENDS', 'dGNoCICGmo0'],
  ['Blessing', 'mbYaJ4NLiFI'],
  ['ロミオとシンデレラ', '9HrOqmiEsN8'],
  ['裏表ラバーズ', 'b_cuMcDWwsI'],
  ['ワールズエンド・ダンスホール', 'ZB75e7vzX0I'],
  ['アンノウン・マザーグース', 'P_CSdxSGfaA'],
  ['炉心融解', 'dSw8CucthGc'],
  ['カゲロウデイズ', 'EMGyiiTC7sg'],
  ['Just Be Friends', 'rR_ZDyhi7Eg'],
  ['えれくとりっく・えんじぇぅ', '6oaUXsEzL7E'],
  ['タイムマシン', 'EgOWe9ByNaE'],
  ['恋愛裁判', 'TXzfQ0cP1P0'],
  ['ツギハギスタッカート', 'p2Irc9NPCtk'],
  ['桜ノ雨', '1UAkQP8tytM'],
  ['初音ミクの消失', 'VWVtIg5cdDU'],
  ['恋は戦争', 'jDop41Bxq2A'],
  ['ブラック★ロックシューター', 'axw8DFXr23o'],
  ['ハッピーシンセサイザ', 'poiZSEjQBgw'],
  ['天ノ弱', '2-zPY0vrpjQ'],
  ['六兆年と一夜物語', 'zkHgpKcX5FY'],
  ['Weekender Girl', '06d8SwcSm_Q'],
  ['FREELY TOMORROW', 'KmvydnVTriE'],
  ['ビバハピ', 'WiUjG9fF3zw'],
  ['気まぐれメルシィ', 'o1iz4L-5zkQ'],

  // DECO*27 Catalog
  ['ゴーストルール', 'KushW6zvazM'],
  ['ヒバナ', 'hxSg2Ioz3LM'],
  ['ヴァンパイア', 'e1xCOsgWG0M'],
  ['サラマンダー', '-H2PCK7DJsQ'],
  ['モニタリング', 'kbNdx0yqbZE'],
  ['ラビットホール', 'eSW2LVbPThw'],
  ['乙女解剖', '7zwCIz-Ohn4'],
  ['愛言葉III', 'ETpXVh54ZBw'],

  // PinocchioP, Hachi, inabakumori, Balloon, NayutalieN, Neru, Kikuo, mikitoP
  ['神っぽいな', 'EHBFKhLUVig'],
  ['転生林檎', 'LYWP8HtgeLQ'],
  ['ノンブレス・オブリージュ', 'lw7pcm1W5tw'],
  ['砂の惑星', 'AS4q9yaWJkI'],
  ['マトリョシカ', 'HOz-9FzIDf0'],
  ['ドーナツホール', 'qnX2CdOBcDI'],
  ['ラグトレイン', 'UnIhRpIT7nc'],
  ['シャルル', 'TA5OFS_xX0c'],
  ['エイリアンエイリアン', '2t1NMRse6aI'],
  ['ロストワンの号哭', '8oBV3jPTW4s'],
  ['愛して愛して愛して', 'NTrm_idbhUk'],
  ['ロキ', 'Xg-qfsKN2_E'],
  ['少女レイ', 'JW3N-HvU0MA'],

  // Modern Viral & Project SEKAI / Miku Expo / Magical Mirai Hits
  ['メズマライザー', '19y8YTbvri8'],
  ['オーバーライド', 'LLjfal8jCYI'],
  ['きゅうくらりん', '2b1IexhKPz4'],
  ['フォニイ', '9QLT1Aw_45s'],
  ['ビターチョコデコレーション', 'XCyKJD6uQyg'],
  ['KING', 'cm-l2h6GB8Q'],
  ['酔いどれ知らず', 'vB8sxY_PJ_w'],
  ['エンヴィーベイビー', 'dgS6HvEohsw'],
  ['ベノム', 'oRJBwaZ59fQ'],
  ['バグ', 'FkO8ub83wss'],
  ['ダーリンダンス', 'Rkrm5foi188'],
  ['グッバイ宣言', 'dHXC_ahjtEE'],
  ['テレキャスタービーボーイ', 'i-DZukWFR64'],
  ['ボッカデラベリタ', 'Bi2NmoUIVsc'],
  ['マーシャル・マキシマイザー', 'jMKPYg0uhCI'],
  ['テトリス', 'Soy4jGPHr3g'],
  ['混沌ブギ', '1Swg-aBO9eY'],
  ['M@GICAL☆CURE! LOVE ♥ SHOT!', 'wWo1roGNfp8'],
  ['劣等上等', 'oEkGC2HV7rc'],
  ['ヒビカセ', 'TkroHwQYpFE'],
  ['テオ', 'kPQEVyMBpOc'],
  ['グリーンライツ・セレナーデ', 'U1oeOZVtA84'],
  ['命に嫌われている', '0HYm60Mjm0k'],
  ['神のまにまに', 'b2GJcYBoVyg'],
  ['脳漿炸裂ガール', 'Ey_NHZNYTeE'],
  ['少女A', 'AqI97zHMoQw'],
  ['幽霊東京', 'lWl5viCqGSc'],
  ['ヒーロー', 'o4AxMk3SGUY'],
  ['ドラマツルギー', 'Cp7NtlISR4g'],
  ['Miku (Anamanaguchi)', 'NocXEwsJGOQ'],
  ['STUDY WITH MIKU', 'gdssxLx7ofs'],
];

export function getVocaloidVideoId(item) {
  if (!item || !item.song) return null;
  const s = String(item.song);
  for (const [pattern, videoId] of SONG_VIDEO_PATTERNS) {
    if (s.includes(pattern)) {
      return videoId;
    }
  }
  return null;
}

// Verified lyric-line timestamps (in integer seconds) from synced .lrc timing sheets
// Users can also pin or fine-tune any card's exact timestamp in-app via "📌 จำช็อตนี้"
export const VOCALOID_PRESET_TIMESTAMPS = {
  miku01: 57, // 千本桜 — 「千本桜 夜ニ紛レ」 (0:57)
  miku02: 65, // ワールドイズマイン — 「世界でいちばんおひめさま」 chorus (1:05)
  miku03: 24, // Tell Your World — 「形のない気持ち」 (0:24)
  miku05: 81, // ローリンガール — 「もう一回、もう一回。」 (1:21)
  miku07: 34, // ぽっぴっぽー — 「野菜ジュース」 (0:34)
  miku10: 63, // ゴーストルール — 「嘘憑きだって知るんだよ」 (1:03)
  miku12: 15, // Hand in Hand — 「Hand in hand 君のその手は」 (0:15)
  miku13: 79, // 39みゅーじっく! — 「39みゅーじっく！」 chorus (1:19)
  miku16: 9, // ラグトレイン — 「離れ離れの街を繋ぐ列車」 (0:09)
  miku17: 1, // シャルル — 「さよならはあなたから言った」 (0:01)
  miku18: 50, // 神っぽいな — 「神っぽいな それ 卑怯」 (0:50)
  miku21: 62, // 愛して愛して愛して — 「愛して 愛して もっともっと」 (1:02)
  miku22: 23, // メズマライザー — 「最上級の逃避行」 (0:23)
  miku24: 56, // ヴァンパイア — 「いいの？吸っちゃっていいの？」 chorus (0:56)
  miku25: 28, // マトリョシカ — 「頭痛が歌うパッケージ」 (0:28)
  miku27: 60, // 千本桜 — 「君の声も届かないよ」 (1:00)
  miku28: 64, // Tell Your World — 「君に伝えたい言葉」 (1:04)
  miku46: 28, // ワールドイズマイン — 「いつもと違う髪形に気が付くこと」 (0:28)
  miku47: 74, // Tell Your World — 「全て繋げてく どこにだって」 (1:14)
  miku102: 96, // ローリンガール — 「息を止めるの、いま。」 (1:36)
  miku104: 74, // ローリンガール — 「間違い探しに終われば」 (1:14)
  miku131: 75, // ロストワンの号哭 — 「黒板のこの漢字が読めますか」 (1:15)
  miku310: 180, // ワールドイズマイン — 「いちごの乗ったショートケーキ」 (3:00)
  miku311: 183, // ワールドイズマイン — 「こだわりたまごのとろけるプリン」 (3:03)
};

export function getPresetTimestamp(itemId) {
  if (!itemId) return null;
  const key = String(itemId).replace(/^voc_/, '');
  const val = VOCALOID_PRESET_TIMESTAMPS[key];
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.floor(val) : null;
}

export function formatTimestamp(sec) {
  if (sec === null || sec === undefined || Number.isNaN(Number(sec))) return '';
  const total = Math.max(0, Math.floor(Number(sec)));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function parseTimestampInput(raw) {
  const str = String(raw ?? '').trim();
  if (!str) return null;
  if (/^\d+$/.test(str)) {
    const n = Number(str);
    return Number.isFinite(n) && n >= 0 && n <= 3600 ? Math.floor(n) : null;
  }
  const m = str.match(/^(\d{1,2}):(\d{1,2})$/);
  if (!m) return null;
  const mins = Number(m[1]);
  const secs = Number(m[2]);
  if (secs >= 60) return null;
  return mins * 60 + secs;
}

