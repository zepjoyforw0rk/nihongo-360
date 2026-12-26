// Complete Hiragana & Katakana datasets with Thai reading, mnemonics & real words

export const HIRAGANA = [
  // Row A
  { char: 'あ', romaji: 'a', th: 'อะ', row: 'a', mnemonic: 'คล้ายรูปแอปเปิลมีก้านเสียบ (A = Apple)', example: { jp: 'あさ', romaji: 'asa', th: 'ตอนเช้า' } },
  { char: 'い', romaji: 'i', th: 'อิ', row: 'a', mnemonic: 'เส้นคู่เหมือนปลาไหลสองตัวว่ายคู่กัน (Eels = i)', example: { jp: 'いえ', romaji: 'ie', th: 'บ้าน' } },
  { char: 'う', romaji: 'u', th: 'อุ', row: 'a', mnemonic: 'คนโดนต่อยท้องร้อง "อุ๊!" ตัวงอไปข้างหน้า', example: { jp: 'うみ', romaji: 'umi', th: 'ทะเล' } },
  { char: 'え', romaji: 'e', th: 'เอะ', row: 'a', mnemonic: 'คล้ายนกกระยางยืนขาเดียวร้อง "เอ๊ะ!"', example: { jp: 'えき', romaji: 'eki', th: 'สถานีรถไฟ' } },
  { char: 'お', romaji: 'o', th: 'โอะ', row: 'a', mnemonic: 'คล้ายตัว あ แต่มีลูกกอล์ฟลอยอยู่ด้านข้าง "โอ้!"', example: { jp: 'おちゃ', romaji: 'ocha', th: 'ชาเขียว' } },

  // Row KA
  { char: 'か', romaji: 'ka', th: 'คะ', row: 'ka', mnemonic: 'เหมือนมีดตัดกระดาษ (Cut = คะ) มีขีดเล็กๆ ปลิวออกมา', example: { jp: 'かさ', romaji: 'kasa', th: 'ร่ม' } },
  { char: 'き', romaji: 'ki', th: 'คิ', row: 'ka', mnemonic: 'หน้าตาเหมือนลูกกุญแจโบราณ (Key = คิ)', example: { jp: 'きっぷ', romaji: 'kippu', th: 'ตั๋วรถไฟ' } },
  { char: 'く', romaji: 'ku', th: 'คุ', row: 'ka', mnemonic: 'เหมือนจะงอยปากนกกุ๊กกู (Cuckoo = คุ)', example: { jp: 'くつ', romaji: 'kutsu', th: 'รองเท้า' } },
  { char: 'け', romaji: 'ke', th: 'เคะ', row: 'ka', mnemonic: 'เหมือนถังเบียร์ไม้มีเส้นกากบาทด้านข้าง (Keg = เคะ)', example: { jp: 'けいたい', romaji: 'keitai', th: 'มือถือ' } },
  { char: 'こ', romaji: 'ko', th: 'โคะ', row: 'ka', mnemonic: 'ปลาคาร์ปสองตัวว่ายขนานกัน (Koi = โคะ)', example: { jp: 'ここ', romaji: 'koko', th: 'ที่นี่' } },

  // Row SA
  { char: 'さ', romaji: 'sa', th: 'สะ', row: 'sa', mnemonic: 'คล้าย き แต่มีขีดขวางเส้นเดียว เหมือนคนนั่งยิ้ม "สะบายใจ"', example: { jp: 'さかな', romaji: 'sakana', th: 'ปลา' } },
  { char: 'し', romaji: 'shi', th: 'ชิ', row: 'sa', mnemonic: 'เหมือนเบ็ดตกปลาหรือผมยาวของสาวน้อย (She = ชิ)', example: { jp: 'しお', romaji: 'shio', th: 'เกลือ' } },
  { char: 'す', romaji: 'su', th: 'สุ', row: 'sa', mnemonic: 'เหมือนชิงช้าหมุนวนเป็นวงกลม (Swing = สุ)', example: { jp: 'すし', romaji: 'sushi', th: 'ซูชิ' } },
  { char: 'せ', romaji: 'se', th: 'เสะ', row: 'sa', mnemonic: 'เหมือนปากกำลังพูดว่า "เซย์" (Say = เสะ)', example: { jp: 'せかい', romaji: 'sekai', th: 'โลก' } },
  { char: 'そ', romaji: 'so', th: 'โสะ', row: 'sa', mnemonic: 'เหมือนรอยเย็บจักรซิกแซก (Sew = โสะ)', example: { jp: 'そら', romaji: 'sora', th: 'ท้องฟ้า' } },

  // Row TA
  { char: 'た', romaji: 'ta', th: 'ทะ', row: 'ta', mnemonic: 'มองดูดีๆ เหมือนตัวอักษรภาษาอังกฤษ t + a (ta!)', example: { jp: 'たべる', romaji: 'taberu', th: 'กิน' } },
  { char: 'ち', romaji: 'chi', th: 'จิ', row: 'ta', mnemonic: 'เหมือนเลข 5 ที่กำลังเชียร์ลีดเดอร์ (Cheer = จิ)', example: { jp: 'ちず', romaji: 'chizu', th: 'แผนที่' } },
  { char: 'つ', romaji: 'tsu', th: 'สึ', row: 'ta', mnemonic: 'เหมือนคลื่นสึนามิม้วนตัวเข้าฝั่ง (Tsunami = สึ)', example: { jp: 'つぎ', romaji: 'tsugi', th: 'ถัดไป' } },
  { char: 'て', romaji: 'te', th: 'เทะ', row: 'ta', mnemonic: 'เหมือนหางหมาที่ตกลงมา หรือเสาโทรศัพท์ตัว T (Te)', example: { jp: 'て', romaji: 'te', th: 'มือ' } },
  { char: 'と', romaji: 'to', th: 'โทะ', row: 'ta', mnemonic: 'เหมือนนิ้วเท้ามีหนามตำอยู่ (Toe = โทะ)', example: { jp: 'とうきょう', romaji: 'toukyou', th: 'โตเกียว' } },

  // Row NA
  { char: 'な', romaji: 'na', th: 'นะ', row: 'na', mnemonic: 'เหมือนคนกำลังก้มกราบขอพร "นะโม"', example: { jp: 'なまえ', romaji: 'namae', th: 'ชื่อ' } },
  { char: 'に', romaji: 'ni', th: 'นิ', row: 'na', mnemonic: 'เหมือนหัวเข่ามีกระดูกสองชิ้น (Knee = นิ)', example: { jp: 'にほん', romaji: 'nihon', th: 'ประเทศญี่ปุ่น' } },
  { char: 'ぬ', romaji: 'nu', th: 'นุ', row: 'na', mnemonic: 'เส้นม้วนพันกันเหมือนเส้นบะหมี่ (Noodles = นุ)', example: { jp: 'いぬ', romaji: 'inu', th: 'สุนัข' } },
  { char: 'ね', romaji: 'ne', th: 'เนะ', row: 'na', mnemonic: 'เหมือนแมว (Neko) ม้วนหางเป็นปมตรงปลาย', example: { jp: 'ねこ', romaji: 'neko', th: 'แมว' } },
  { char: 'の', romaji: 'no', th: 'โนะ', row: 'na', mnemonic: 'เหมือนป้ายห้าม "NO" ที่ขีดวนเป็นวงกลม', example: { jp: 'のむ', romaji: 'nomu', th: 'ดื่ม' } },

  // Row HA
  { char: 'は', romaji: 'ha', th: 'ฮะ', row: 'ha', mnemonic: 'คล้ายตัว H + a เหมือนคนหัวเราะ "ฮ่า!"', example: { jp: 'はな', romaji: 'hana', th: 'ดอกไม้ / จมูก' } },
  { char: 'ひ', romaji: 'hi', th: 'ฮิ', row: 'ha', mnemonic: 'เหมือนคนยิ้มกว้างหัวเราะคิกคัก "ฮิฮิ"', example: { jp: 'ひこうき', romaji: 'hikouki', th: 'เครื่องบิน' } },
  { char: 'ふ', romaji: 'fu', th: 'ฟุ', row: 'ha', mnemonic: 'เหมือนภูเขาไฟฟูจิที่มีก้อนเมฆอยู่รอบๆ (Fuji = ฟุ)', example: { jp: 'ふじさん', romaji: 'fujisan', th: 'ภูเขาไฟฟูจิ' } },
  { char: 'へ', romaji: 'he', th: 'เฮะ', row: 'ha', mnemonic: 'เหมือนยอดภูเขาสูงขึ้นไปหาสวรรค์ (Heaven = เฮะ)', example: { jp: 'へや', romaji: 'heya', th: 'ห้อง' } },
  { char: 'ほ', romaji: 'ho', th: 'โฮะ', row: 'ha', mnemonic: 'คล้ายตัว は แต่มีหลังคาเพิ่ม เหมือนบ้าน (Home = โฮะ)', example: { jp: 'ほん', romaji: 'hon', th: 'หนังสือ' } },

  // Row MA
  { char: 'ま', romaji: 'ma', th: 'มะ', row: 'ma', mnemonic: 'เหมือนคุณแม่ (Mama) อุ้มลูกสองแขนแล้วม้วนผ้าพันคอ', example: { jp: 'まち', romaji: 'machi', th: 'เมือง' } },
  { char: 'み', romaji: 'mi', th: 'มิ', row: 'ma', mnemonic: 'คล้ายเลข 21 — "อายุ 21 แล้วนะ ฉันเอง (Me = มิ)"', example: { jp: 'みず', romaji: 'mizu', th: 'น้ำเปล่า' } },
  { char: 'む', romaji: 'mu', th: 'มุ', row: 'ma', mnemonic: 'เหมือนหน้าวัวร้อง "มูว~" (Moo = มุ)', example: { jp: 'むずかしい', romaji: 'muzukashii', th: 'ยาก' } },
  { char: 'め', romaji: 'me', th: 'เมะ', row: 'ma', mnemonic: 'คล้าย ぬ แต่ไม่มีปม เหมือนดวงตา (Me แปลว่า ตา)', example: { jp: 'め', romaji: 'me', th: 'ดวงตา' } },
  { char: 'も', romaji: 'mo', th: 'โมะ', row: 'ma', mnemonic: 'เหมือนเบ็ดตกปลาที่มีเหยื่อสองชิ้นเพื่อตกปลาเพิ่ม (More = โมะ)', example: { jp: 'もういちど', romaji: 'mou ichido', th: 'อีกครั้ง' } },

  // Row YA
  { char: 'や', romaji: 'ya', th: 'ยะ', row: 'ya', mnemonic: 'เหมือนตัวจามรีมีเขา (Yak = ยะ)', example: { jp: 'やすい', romaji: 'yasui', th: 'ราคาถูก' } },
  { char: 'ゆ', romaji: 'yu', th: 'ยุ', row: 'ya', mnemonic: 'เหมือนรูปปลาวาฬว่ายน้ำหรือป้ายออนเซ็น ゆ (น้ำร้อน!)', example: { jp: 'ゆき', romaji: 'yuki', th: 'หิมะ' } },
  { char: 'よ', romaji: 'yo', th: 'โยะ', row: 'ya', mnemonic: 'เหมือนลูกดิ่งโยโย่ห้อยลงมา (Yo-yo = โยะ)', example: { jp: 'よる', romaji: 'yoru', th: 'กลางคืน' } },

  // Row RA
  { char: 'ら', romaji: 'ra', th: 'ระ', row: 'ra', mnemonic: 'เหมือนเลข 5 ที่กระต่ายกระโดดข้าม (Rabbit = ระ)', example: { jp: 'らいねん', romaji: 'rainen', th: 'ปีหน้า' } },
  { char: 'り', romaji: 'ri', th: 'ริ', row: 'ra', mnemonic: 'เหมือนต้นอ้อสองต้นริมแม่น้ำ (Reed / River = ริ)', example: { jp: 'りょこう', romaji: 'ryokou', th: 'การท่องเที่ยว' } },
  { char: 'る', romaji: 'ru', th: 'รุ', row: 'ra', mnemonic: 'เหมือนเลข 3 ที่ม้วนเก็บทับทิมไว้ข้างใน (Ruby = รุ)', example: { jp: 'みる', romaji: 'miru', th: 'ดู / มอง' } },
  { char: 'れ', romaji: 're', th: 'เระ', row: 'ra', mnemonic: 'คล้าย ね แต่ปลายสะบัดออกเหมือนกวางเรนเดียร์วิ่ง (Reindeer = เระ)', example: { jp: 'これ', romaji: 'kore', th: 'อันนี้' } },
  { char: 'ろ', romaji: 'ro', th: 'โระ', row: 'ra', mnemonic: 'คล้าย る แต่ไม่มีห่วงม้วน เหมือนถนนโล่งๆ (Road = โระ)', example: { jp: 'ろく', romaji: 'roku', th: 'หก (6)' } },

  // Row WA / N
  { char: 'わ', romaji: 'wa', th: 'วะ', row: 'wa', mnemonic: 'คล้าย れ แต่โค้งกลับเข้ามาเหมือนไม้กายสิทธิ์ (Wand = วะ)', example: { jp: 'わたし', romaji: 'watashi', th: 'ฉัน' } },
  { char: 'を', romaji: 'wo (o)', th: 'โอะ (คำช่วย)', row: 'wa', mnemonic: 'ใช้เป็นคำช่วยชี้กรรมของประโยค ออกเสียงเหมือน お', example: { jp: 'みずをのむ', romaji: 'mizu wo nomu', th: 'ดื่มน้ำ' } },
  { char: 'ん', romaji: 'n', th: 'อึน / น', row: 'wa', mnemonic: 'หน้าตาเหมือนตัว n พิมพ์เล็กในภาษาอังกฤษเลย!', example: { jp: 'にほん', romaji: 'nihon', th: 'ญี่ปุ่น' } },
];

export const KATAKANA = [
  // Row A
  { char: 'ア', romaji: 'a', th: 'อะ', row: 'a', mnemonic: 'เหมือนขวาน (Axe = อะ)', example: { jp: 'アイス', romaji: 'aisu', th: 'ไอศกรีม / น้ำแข็ง' } },
  { char: 'イ', romaji: 'i', th: 'อิ', row: 'a', mnemonic: 'เหมือนขาตั้งภาพ (Easel = อิ)', example: { jp: 'イチゴ', romaji: 'ichigo', th: 'สตรอว์เบอร์รี' } },
  { char: 'ウ', romaji: 'u', th: 'อุ', row: 'a', mnemonic: 'คล้าย う แต่เป็นเหลี่ยมคม', example: { jp: 'ウーロンちゃ', romaji: 'uuroncha', th: 'ชาอู่หลง' } },
  { char: 'エ', romaji: 'e', th: 'เอะ', row: 'a', mnemonic: 'เหมือนประตูลิฟต์ (Elevator = เอะ) หรือตัว I ใหญ่', example: { jp: 'エレベーター', romaji: 'erebeetaa', th: 'ลิฟต์' } },
  { char: 'オ', romaji: 'o', th: 'โอะ', row: 'a', mnemonic: 'เหมือนนักร้องโอเปร่ากางแขนร้องเพลง (Opera = โอะ)', example: { jp: 'オレンジ', romaji: 'orenji', th: 'ส้ม' } },

  // Row KA
  { char: 'カ', romaji: 'ka', th: 'คะ', row: 'ka', mnemonic: 'เหมือนตัว か ที่ตัดขีดเล็กด้านขวาออก', example: { jp: 'カフェ', romaji: 'kafe', th: 'คาเฟ่' } },
  { char: 'キ', romaji: 'ki', th: 'คิ', row: 'ka', mnemonic: 'เหมือนตัว き ที่ตัดหางโค้งด้านล่างออก', example: { jp: 'キップ', romaji: 'kippu', th: 'ตั๋ว' } },
  { char: 'ク', romaji: 'ku', th: 'คุ', row: 'ka', mnemonic: 'เหมือนหมวกกุ๊กเอียงข้าง (Cook = คุ)', example: { jp: 'クレジットカード', romaji: 'kurejitto kaado', th: 'บัตรเครดิต' } },
  { char: 'ケ', romaji: 'ke', th: 'เคะ', row: 'ka', mnemonic: 'เหมือนตัว K เอียงข้างนิดหน่อย', example: { jp: 'ケーキ', romaji: 'keeki', th: 'เค้ก' } },
  { char: 'コ', romaji: 'ko', th: 'โคะ', row: 'ka', mnemonic: 'เหมือนมุมกล่องสองมุม (Corner = โคะ)', example: { jp: 'コーヒー', romaji: 'koohii', th: 'กาแฟ' } },

  // Row SA
  { char: 'サ', romaji: 'sa', th: 'สะ', row: 'sa', mnemonic: 'เหมือนรั้วไม้และอานม้า (Saddle = สะ)', example: { jp: 'サラダ', romaji: 'sarada', th: 'สลัด' } },
  { char: 'シ', romaji: 'shi', th: 'ชิ', row: 'sa', mnemonic: 'หน้ายิ้มมองขึ้นไปด้านบน (จำ: ชิ มองขึ้น / ツ สึ มองลง)', example: { jp: 'ショッピング', romaji: 'shoppingu', th: 'ช้อปปิ้ง' } },
  { char: 'ス', romaji: 'su', th: 'สุ', row: 'sa', mnemonic: 'เหมือนคนกำลังเล่นสกีลงเนิน (Ski = สุ)', example: { jp: 'スイカ', romaji: 'suika', th: 'บัตร Suica / แตงโม' } },
  { char: 'セ', romaji: 'se', th: 'เสะ', row: 'sa', mnemonic: 'คล้ายตัว せ แบบเหลี่ยมคม', example: { jp: 'セット', romaji: 'setto', th: 'อาหารชุด (เซ็ต)' } },
  { char: 'ソ', romaji: 'so', th: 'โสะ', row: 'sa', mnemonic: 'ขีดสั้น 1 ขีดแล้วลากลง (ต่างจาก ン ที่ลากขึ้น)', example: { jp: 'ソフトクリーム', romaji: 'sofutokuriimu', th: 'ซอฟต์ครีม' } },

  // Row TA
  { char: 'タ', romaji: 'ta', th: 'ทะ', row: 'ta', mnemonic: 'เหมือนป้ายราคาที่ห้อยลงมา (Tag = ทะ)', example: { jp: 'タクシー', romaji: 'takushii', th: 'แท็กซี่' } },
  { char: 'チ', romaji: 'chi', th: 'จิ', row: 'ta', mnemonic: 'เหมือนเชียร์ลีดเดอร์กางแขน (Cheer = จิ)', example: { jp: 'チーズ', romaji: 'chiizu', th: 'ชีส' } },
  { char: 'ツ', romaji: 'tsu', th: 'สึ', row: 'ta', mnemonic: 'หน้ายิ้มสองจุดเรียงแนวนอน ลากลงมาข้างล่าง (จำคู่กับ シ)', example: { jp: 'ツアー', romaji: 'tsuaa', th: 'ทัวร์' } },
  { char: 'テ', romaji: 'te', th: 'เทะ', row: 'ta', mnemonic: 'เหมือนเสาโทรศัพท์มีขีดสองชั้น (Telephone = เทะ)', example: { jp: 'テーブル', romaji: 'teeburu', th: 'โต๊ะ' } },
  { char: 'ト', romaji: 'to', th: 'โทะ', row: 'ta', mnemonic: 'เหมือนเสาโทเท็มมีกิ่งยื่นออก (Totem = โทะ)', example: { jp: 'トイレ', romaji: 'toire', th: 'ห้องน้ำ' } },

  // Row NA
  { char: 'ナ', romaji: 'na', th: 'นะ', row: 'na', mnemonic: 'เหมือนกางเขนมีหางโค้งด้านซ้าย (คล้ายหัวของ な)', example: { jp: 'ナイフ', romaji: 'naifu', th: 'มีด' } },
  { char: 'ニ', romaji: 'ni', th: 'นิ', row: 'na', mnemonic: 'สองขีด = เลข 2 ในภาษาญี่ปุ่น (Ni = สอง)', example: { jp: 'ニュース', romaji: 'nyuusu', th: 'ข่าว' } },
  { char: 'ヌ', romaji: 'nu', th: 'นุ', row: 'na', mnemonic: 'เหมือนตะเกียบคีบเส้นบะหมี่ (Noodles = นุ)', example: { jp: 'メニュー', romaji: 'menyuu', th: 'เมนูอาหาร' } },
  { char: 'ネ', romaji: 'ne', th: 'เนะ', row: 'na', mnemonic: 'เหมือนรังนกบนต้นไม้ (Nest = เนะ)', example: { jp: 'ネクタイ', romaji: 'nekutai', th: 'เนกไท' } },
  { char: 'ノ', romaji: 'no', th: 'โนะ', row: 'na', mnemonic: 'ขีดเฉียงเส้นเดียวเหมือนจมูก (Nose = โนะ)', example: { jp: 'ノート', romaji: 'nooto', th: 'สมุดโน้ต' } },

  // Row HA
  { char: 'ハ', romaji: 'ha', th: 'ฮะ', row: 'ha', mnemonic: 'เหมือนหมวกทรงหลังคา (Hat = ฮะ)', example: { jp: 'ハンバーガー', romaji: 'hanbaagaa', th: 'แฮมเบอร์เกอร์' } },
  { char: 'ヒ', romaji: 'hi', th: 'ฮิ', row: 'ha', mnemonic: 'เหมือนส้นรองเท้า (Heel = ฮิ)', example: { jp: 'ビール', romaji: 'biiru', th: 'เบียร์ (ビ)' } },
  { char: 'フ', romaji: 'fu', th: 'ฟุ', row: 'ha', mnemonic: 'เหมือนธงสะบัด (Flag = ฟุ)', example: { jp: 'フリーワイファイ', romaji: 'furii waifai', th: 'Free Wi-Fi' } },
  { char: 'ヘ', romaji: 'he', th: 'เฮะ', row: 'ha', mnemonic: 'เหมือนตัวฮิรางานะ へ เป๊ะๆ เลย!', example: { jp: 'ヘルプ', romaji: 'herupu', th: 'ช่วยเหลือ' } },
  { char: 'ホ', romaji: 'ho', th: 'โฮะ', row: 'ha', mnemonic: 'เหมือนกางเขนมีจุดสองข้าง ส่องแสงศักดิ์สิทธิ์ (Holy = โฮะ)', example: { jp: 'ホテル', romaji: 'hoteru', th: 'โรงแรม' } },

  // Row MA
  { char: 'マ', romaji: 'ma', th: 'มะ', row: 'ma', mnemonic: 'เหมือนกระเบนแมนต้าว่ายน้ำ (Manta = มะ)', example: { jp: 'マップ', romaji: 'mappu', th: 'แผนที่' } },
  { char: 'ミ', romaji: 'mi', th: 'มิ', row: 'ma', mnemonic: 'สามขีดเหมือนจรวดมิสไซล์สามลูก (Missile = มิ)', example: { jp: 'ミルク', romaji: 'miruku', th: 'นม' } },
  { char: 'ム', romaji: 'mu', th: 'มุ', row: 'ma', mnemonic: 'เหมือนก้อนกล้ามแขนเบ่ง (Muscle = มุ)', example: { jp: 'ホーム', romaji: 'hoomu', th: 'ชานชาลารถไฟ' } },
  { char: 'メ', romaji: 'me', th: 'เมะ', row: 'ma', mnemonic: 'กากบาทเหมือนรอยแผลบนตา (Me = ตา)', example: { jp: 'メロン', romaji: 'meron', th: 'เมลอน' } },
  { char: 'モ', romaji: 'mo', th: 'โมะ', row: 'ma', mnemonic: 'เหมือนตัว も แบบเหลี่ยม', example: { jp: 'モーニング', romaji: 'mooningu', th: 'ชุดอาหารเช้า' } },

  // Row YA
  { char: 'ヤ', romaji: 'ya', th: 'ยะ', row: 'ya', mnemonic: 'เหมือนตัว や แบบเหลี่ยม ตัดขีดเล็กออก', example: { jp: 'ヤキトリ', romaji: 'yakitori', th: 'ไก่ย่างเสียบไม้' } },
  { char: 'ユ', romaji: 'yu', th: 'ยุ', row: 'ya', mnemonic: 'เหมือนเรือดำน้ำ U-Boat มีเส้นผิวน้ำ', example: { jp: 'ユニクロ', romaji: 'yunikuro', th: 'Uniqlo' } },
  { char: 'ヨ', romaji: 'yo', th: 'โยะ', row: 'ya', mnemonic: 'เหมือนตัว E กลับหลัง (โยคะ = โยะ)', example: { jp: 'ヨーグルト', romaji: 'yooguruto', th: 'โยเกิร์ต' } },

  // Row RA
  { char: 'ラ', romaji: 'ra', th: 'ระ', row: 'ra', mnemonic: 'เหมือนเก้าอี้โยก (Rocking chair = ระ)', example: { jp: 'ラーメン', romaji: 'raamen', th: 'ราเมง' } },
  { char: 'リ', romaji: 'ri', th: 'ริ', row: 'ra', mnemonic: 'เหมือนตัว り เป๊ะๆ เลย!', example: { jp: 'リスト', romaji: 'risuto', th: 'รายการ' } },
  { char: 'ル', romaji: 'ru', th: 'รุ', row: 'ra', mnemonic: 'เหมือนรากไม้สองแฉก (Roots = รุ)', example: { jp: 'ルール', romaji: 'ruuru', th: 'กฎระเบียบ' } },
  { char: 'レ', romaji: 're', th: 'เระ', row: 'ra', mnemonic: 'เหมือนเครื่องหมายถูกสีแดง (Red check = เระ)', example: { jp: 'レストラン', romaji: 'resutoran', th: 'ร้านอาหาร' } },
  { char: 'ロ', romaji: 'ro', th: 'โระ', row: 'ra', mnemonic: 'สี่เหลี่ยมเหมือนหัวหุ่นยนต์ (Robot = โระ)', example: { jp: 'ロッカー', romaji: 'rokkaa', th: 'ล็อกเกอร์ฝากของ' } },

  // Row WA / N
  { char: 'ワ', romaji: 'wa', th: 'วะ', row: 'wa', mnemonic: 'เหมือนแก้วไวน์มุมเหลี่ยม (Wine = วะ)', example: { jp: 'ワイン', romaji: 'wain', th: 'ไวน์' } },
  { char: 'ヲ', romaji: 'wo', th: 'โอะ', row: 'wa', mnemonic: 'พบน้อยมาก มักใช้แทนคำช่วย を ในป้ายกราฟิก', example: { jp: 'ヲタク', romaji: 'otaku', th: 'โอตาคุ' } },
  { char: 'ン', romaji: 'n', th: 'อึน / น', row: 'wa', mnemonic: 'หน้ายิ้มตาเดียว ลากเส้นจากล่างขึ้นบน (จำคู่กับ ソ)', example: { jp: 'コンビニ', romaji: 'konbini', th: 'ร้านสะดวกซื้อ' } },
];

export const DAKUTEN_NOTES = [
  { group: 'が ぎ ぐ げ ご', romaji: 'ga gi gu ge go', th: 'กะ กิ กุ เกะ โกะ (ก้อง)', rule: 'เติม ゛ (เท็นเท็น) บนวรรค か' },
  { group: 'ざ じ ず ぜ ぞ', romaji: 'za ji zu ze zo', th: 'ซะ จิ สึ เสะ โสะ (ก้อง)', rule: 'เติม ゛ (เท็นเท็น) บนวรรค さ' },
  { group: 'だ ぢ づ で ど', romaji: 'da ji zu de do', th: 'ดะ จิ สึ เดะ โดะ', rule: 'เติม ゛ (เท็นเท็น) บนวรรค た' },
  { group: 'ば び ぶ べ ぼ', romaji: 'ba bi bu be bo', th: 'บะ บิ บุ เบะ โบะ', rule: 'เติม ゛ (เท็นเท็น) บนวรรค は' },
  { group: 'ぱ ぴ ぷ ぺ ぽ', romaji: 'pa pi pu pe po', th: 'ปะ ปิ ปุ เปะ โปะ', rule: 'เติม ゜ (มารุ) บนวรรค は' },
  { group: 'きゃ きゅ きょ / しゃ しゅ しょ / ちゃ ちゅ ちょ', romaji: 'kya kyu kyo / sha shu sho / cha chu cho', th: 'เสียงควบกล้ำ (โยอน)', rule: 'เสียง -i + ตัวเล็ก ゃ ゅ ょ' },
  { group: 'っ (Sokuon) / ー (เสียงยาว)', romaji: 'Double consonant / Long vowel', th: 'ตัว っ เล็ก = กักเสียง, ー = ลากเสียงยาว', rule: 'เช่น きっぷ (kippu), ラーメン (raamen)' },
];
