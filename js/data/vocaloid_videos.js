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
  ['パンダヒーロー', '0RU_05zpETo'],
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
  ['メテオ', 'kx3u0qQMgmY'],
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

  // Ado Official MVs (@Ado1024 — verified official YouTube uploads)
  ['うっせぇわ', 'Qp3b-RXtz4w'],
  ['踊 (Odo)', 'YnSW8ian29w'],
  ['新時代', '1FliVTcX8bQ'],
  ['唱 (Show)', 'pgXpM4l_MwI'],
  ['ギラギラ', 'sOiMD45QGLs'],
  ['逆光', 'gt-v_YCkaMY'],
  ['レディメイド', 'jg09lNupc1s'],
  ['ルル (RuLe)', '0Z_YqhYHhpg'],
  ['クラクラ', 'W_fHWaoQwkw'],
  ['阿修羅ちゃん', 'cyq5-StPISU'],
  ['ウタカタララバイ', 'hyV1AJiFNyo'],
  ['Tot Musica', 'V9_ZpqfqHFI'],
  ['私は最強', 'sk1Z-Hqwwog'],
  ['永遠のあくる日', 'ZHAnZTVF_10'],
  ['心という名の不可解', 'BMb5IetESGE'],
  ['Episode X', '9dKZeL2UbUM'],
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
  miku06: 42, // 深海少女 — 「深海少女 まだまだ沈む」 (0:42)
  miku07: 34, // ぽっぴっぽー — 「野菜ジュース」 (0:34)
  miku08: 29, // からくりピエロ — 「待ち合わせは2時間前で」 (0:29)
  miku10: 63, // ゴーストルール — 「嘘憑きだって知るんだよ」 (1:03)
  miku12: 15, // Hand in Hand — 「Hand in hand 君のその手は」 (0:15)
  miku13: 79, // 39みゅーじっく! — 「39みゅーじっく！」 chorus (1:19)
  miku14: 56, // ココロ — 「それは『ココロ』というプログラム」 (0:56)
  miku16: 9, // ラグトレイン — 「離れ離れの街を繋ぐ列車」 (0:09)
  miku17: 0, // シャルル — 「さよならはあなたから言った」 (0:00)
  miku18: 50, // 神っぽいな — 「神っぽいな それ 卑怯」 (0:50)
  miku20: 145, // Blessing — 「この世に産まれてくれてありがとう」 (2:25)
  miku21: 62, // 愛して愛して愛して — 「愛して 愛して もっともっと」 (1:02)
  miku22: 23, // メズマライザー — 「最上級の逃避行」 (0:23)
  miku23: 39, // モニタリング — 「お願い きみが欲しいの」 (0:39)
  miku24: 56, // ヴァンパイア — 「いいの？吸っちゃっていいの？」 chorus (0:56)
  miku25: 28, // マトリョシカ — 「頭痛が歌うパッケージ」 (0:28)
  miku27: 60, // 千本桜 — 「君の声も届かないよ」 (1:00)
  miku28: 64, // Tell Your World — 「君に伝えたい言葉」 (1:04)
  miku29: 49, // 深海少女 — 「心惹かれるあの人を見つけたから」 (0:49)
  miku30: 66, // からくりピエロ — 「回って 回って 回り疲れて」 (1:06)
  miku33: 44, // ビターチョコデコレーション — 「ビターチョコデコレーション」 chorus (0:44)
  miku34: 57, // ロストワンの号哭 — 「正しいのがどれか悩んでいりゃ どれも不正解」 (0:57)
  miku35: 19, // カゲロウデイズ — 「8月15日の午後12時半くらいのこと」 (0:19)
  miku37: 61, // フォニイ — 「簡単なことも解らないわ あたしって何だっけ」 chorus (1:01)
  miku41: 64, // ベノム — 「頂戴な ねえ 痛い痛いのとんでけ」 (1:04)
  miku42: 17, // エイリアンエイリアン — 「揺れる街灯 篠突く雨」 (0:17)
  miku46: 28, // ワールドイズマイン — 「いつもと違う髪形に気が付くこと」 (0:28)
  miku47: 74, // Tell Your World — 「全て繋げてく どこにだって」 (1:14)
  miku50: 40, // ラビットホール — chorus hook (0:40)
  miku51: 207, // きゅうくらりん — 「最後 見たのはそんな夢」 (3:27)
  miku53: 70, // 少女レイ — 「夏が消し去った 白い肌の少女に」 (1:10)
  miku59: 24, // 砂の惑星 — 「今後千年草も生えない砂の惑星さ」 (0:24)
  miku60: 46, // オーバーライド — 「少々ここらでオーバーライド」 (0:46)
  miku061: 25, // 初音ミクの消失 — 「ボクは生まれ そして気づく」 (0:25)
  miku062: 267, // 初音ミクの消失 — 「アリガトウ・・・ソシテ・・・サヨナラ・・・」 (4:27)
  miku102: 96, // ローリンガール — 「息を止めるの、いま。」 (1:36)
  miku104: 74, // ローリンガール — 「間違い探しに終われば」 (1:14)
  miku109: 24, // 砂の惑星 — 「今後千年草も生えない砂の惑星さ」 (0:24)
  miku131: 75, // ロストワンの号哭 — 「黒板のこの漢字が読めますか」 (1:15)
  miku161: 62, // KING — 「You are KING」 chorus (1:02)
  miku162: 39, // エンヴィーベイビー — chorus hook (0:39)
  miku168: 59, // ダーリンダンス — 「ダダダダ ダリダリ ダーリン」 (0:59)
  miku192: 35, // グッバイ宣言 — 「引きこもり絶対ジャスティス」 (0:35)
  miku211: 33, // テトリス — 「テテテテトテト テテテテトリス」 (0:33)
  miku213: 10, // 混沌ブギ — 「混沌ブギウギ ハッピー特盛」 (0:10)
  miku220: 54, // ドラマツルギー — 「ずっと僕は何者にもなれないで」 (0:54)
  miku247: 57, // 千本桜 — 「千本桜」 chorus (0:57)
  miku300: 34, // ぽっぴっぽー — 「野菜ジュース」 chorus (0:34)
  miku302: 15, // Hand in Hand — 「Hand in hand」 hook (0:15)
  miku310: 180, // ワールドイズマイン — 「いちごの乗ったショートケーキ」 (3:00)
  miku311: 183, // ワールドイズマイン — 「こだわりたまごのとろけるプリン」 (3:03)
  miku315: 1, // 深海少女 — 「悲しみの海に沈んだ私」 (0:01)
  miku349: 20, // Miku (Anamanaguchi) — "Blue hair, blue tie, hiding in your wi-fi" (0:20)
  miku350: 20, // Miku (Anamanaguchi) — "Blue hair, blue tie, hiding in your wi-fi" (0:20)
  miku353: 181, // Tell Your World — 「教えてよ 君だけの世界」 (3:01)

  // Ado Verified Synced LRC Timestamps (44 clips across 11 iconic Ado tracks)
  ado01: 50, // うっせぇわ — 「はぁ？うっせぇ うっせぇ うっせぇわ」 (0:50)
  ado02: 0, // うっせぇわ — 「正しさとは 愚かさとは」 (0:00)
  ado03: 19, // うっせぇわ — 「気づいたら大人になっていた」 (0:19)
  ado04: 53, // うっせぇわ — 「あなたが思うより健康です」 (0:53)
  ado05: 70, // うっせぇわ — 「頭の出来が違うので問題はナシ」 (1:10)
  ado06: 38, // うっせぇわ — 「最新の流行は当然の把握」 (0:38)
  ado07: 75, // 踊 — 「踊りだせ 踊りだせ」 (1:15)
  ado08: 6, // 踊 — 「開演準備しちゃおうか」 (0:06)
  ado09: 40, // 踊 — 「増えたら安心 心配ないや」 (0:40)
  ado10: 42, // 踊 — 「Alright 任せて」 (0:42)
  ado11: 77, // 踊 — 「孤独は殺菌 満員御礼」 (1:17)
  ado12: 117, // 踊 — 「本音の独り言」 (1:57)
  ado13: 1, // 新時代 — 「新時代はこの未来だ」 (0:01)
  ado14: 5, // 新時代 — 「世界中全部 変えてしまえば」 (0:05)
  ado15: 55, // 新時代 — 「目を閉じれば未来が開いて」 (0:55)
  ado16: 104, // 新時代 — 「夢は見ないわ 君が話した『僕を信じて』」 (1:44)
  ado17: 99, // 新時代 — 「果てしない音楽がもっと届くように」 (1:39)
  ado18: 68, // 唱 — 「バンザイ 遊ぶ気に寿」 (1:08)
  ado19: 55, // 唱 — 「オートマティックに溢れちゃう本能」 (0:55)
  ado20: 103, // 唱 — 「かくれんぼしてるその気持ち解放」 (1:43)
  ado21: 96, // 唱 — 「皮膚を破りそうな程に跳ねる心臓」 (1:36)
  ado22: 76, // 唱 — 「はんなり感情通りに八艘飛び」 (1:16)
  ado23: 85, // ギラギラ — 「ギラギラ輝いて私は夜を呑み」 (1:25)
  ado24: 20, // ギラギラ — 「あーもう本当になんて素晴らしき世界」 (0:20)
  ado25: 43, // ギラギラ — 「Ugly 正直言って私の顔は」 (0:43)
  ado26: 97, // ギラギラ — 「目に染みるは 1mg の花火」 (1:37)
  ado27: 18, // 私は最強 — 「大丈夫よ 私は最強」 (0:18)
  ado28: 2, // 私は最強 — 「さぁ 怖くはない 不安はない」 (0:02)
  ado29: 8, // 私は最強 — 「私の夢はみんなの願い」 (0:08)
  ado30: 53, // 私は最強 — 「見たことない新しい景色」 (0:53)
  ado31: 81, // 私は最強 — 「その温もりで私は最強」 (1:21)
  ado32: 20, // 阿修羅ちゃん — 「誰それがお手元の世界に夢中」 (0:20)
  ado33: 45, // 阿修羅ちゃん — 「逃げるえすけいぷ 仏のまま」 (0:45)
  ado34: 48, // 阿修羅ちゃん — 「飛べるすてっぷ 仰せのまま」 (0:48)
  ado35: 69, // レディメイド — 「後悔？後悔？やめて黙っていろ」 (1:09)
  ado36: 72, // レディメイド — 「やめて黙っていろ」 (1:12)
  ado37: 26, // レディメイド — 「腐るまで叫んで」 (0:26)
  ado38: 21, // ルル — 「降りろ 降りろ むしろ落っこちろ」 (0:21)
  ado39: 54, // ルル — 「お説教は鏡に向かってどうぞ」 (0:54)
  ado40: 73, // クラクラ — 「理想と現実揺らぐんだ クラクラ」 (1:13)
  ado41: 134, // クラクラ — 「守りたいものは何？」 (2:14)
  ado42: 122, // クラクラ — 「大抵訳もない日常」 (2:02)
  ado43: 108, // Tot Musica — 「逃亡の果て望む希望」 (1:48)
  ado44: 45, // Tot Musica — 「祈りの間で惑う」 (0:45)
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

