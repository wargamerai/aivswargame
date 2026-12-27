// 戦国大名（Feudal Lord）観戦アプリ 本体：ルールどおりに1年ずつ進める
(function (root) {
"use strict";
const DATA = (typeof module !== "undefined") ? require("./data.js").DATA : root.DATA;
// 無名の武将には、実在の武将にいない名字をあてる
const NAMELESS_SURNAMES = ["岩城","赤松","小寺","三村","菊池","阿蘇","土持","西園寺","安東","千葉","仁木","三木","椎名","富樫","斯波","根来","香西","遊佐","波々伯部","赤井","籾井","荒川","益田","冷泉","内海","平岡","久留島","秋元","垪和","狩野","富永","板部岡","本田","不破","日根野","長井","牧野","鵜殿","松井","岡部","由比","久能","庵原","天野","飯尾","堀越","小原","関口","瀬名","中条","新津","安田","鮎川","平賀","熊野","江見","伊丹","塩冶","多賀","逸見"];
{ let k = 0; for (const g of DATA.gens) if (!g.real && /^無名/.test(g.ja)) g.ja = NAMELESS_SURNAMES[k++ % NAMELESS_SURNAMES.length]; }

// 実在の武将の名字と、ゆかりの国（「支配している国に関係する武将が出やすい」に使う）
const CLAN_PROV = (() => { const t = {
  Sagami:"北条 大道寺 松田 風魔", Izu:"北条", Musashi:"北条 太田", Owari:"織田 前田 浅野 池田 加藤 佐久間 豊臣 羽柴 生駒 丹羽 蜂須賀 堀尾 柴田 平手 佐々 河尻 塙 林 山内 福島 滝川 中村",
  Satsuma:"島津 伊集院 新納 東郷", Oosumi:"島津 肝付 種子島", Kai:"武田 山県 馬場 高坂 土屋 穴山 小山田 板垣 飯富 甘利 秋山 内藤 山本 原", Echizen:"朝倉 前波 真柄 赤座",
  Yamashiro:"足利 細川 茶屋 角倉", Izumo:"尼子 山中 宇山 亀井", Echigo:"上杉 長尾 直江 本庄 色部 柿崎 鬼小島 新発田 宇佐美 大熊 樋口 山浦", Aki:"毛利 吉川 小早川 安国寺 宍戸 児玉 熊谷 福原 桂",
  Bungo:"大友 吉弘 一万田 田原 角隈", Mino:"斎藤 明智 氏家 稲葉 堀 森 竹中 土岐 遠山 古田 仙石", NShinano:"真田 村上 仁科 高梨", SShinano:"小笠原 木曾 木曽 諏訪", Kaga:"前田", Noto:"前田 畠山 長",
  AwaS:"三好", Settsu:"三好 本願寺 荒木 中川 高山", Mikawa:"大久保 本多 松平 徳川 水野 酒井 榊原 鳥居 奥平 菅沼 戸田 石川 吉良 渡辺", Hitachi:"佐竹 多賀谷 真壁 小田 塚原", SMutsu:"伊達 芦名 蘆名 相馬 片倉 二本松",
  Tosa:"長宗我部 一条 香宗我部", NOumi:"浅井 京極 石田 朽木 磯野 阿閉 海北 藤堂 脇坂 片桐 宮部 田中", SOumi:"蒲生 六角 進藤", Hizen:"有馬 龍造寺 鍋島 大村 松浦 寺沢 江上", Suruga:"今川 朝比奈 葛山 太原",
  Bizen:"宇喜多 浦上 花房 戸川 明石", AwaK:"里見 正木", Chikuzen:"立花 秋月 高橋 神谷", Shimousa:"結城", Tango:"細川 一色", Suou:"大内 陶", Ise:"北畠 九鬼", Harima:"黒田 別所", Higo:"相良 小西",
  Etchuu:"神保", Sanuki:"十河", Yamato:"筒井 松永 柳生 島", NMutsu:"南部 津軽 九戸 松前", Mutsu:"大崎 葛西 留守", Dewa:"最上 鮭延 小野寺 戸沢 秋田", Tajima:"山名", Inaba:"山名", Tamba:"波多野",
  Hyuuga:"伊東", Iyo:"河野 村上 来島", Kii:"雑賀 鈴木", Toutoumi:"井伊", Shimotsuke:"宇都宮 那須 佐野 小山", Hida:"姉小路 金森", Kouzuke:"長野 上泉 新田", Chikugo:"蒲池 田尻", Iwami:"吉見 益田 坂崎",
  Bitchuu:"清水 三村", Mimasaka:"宮本", Kawachi:"楠木 畠山", Izumi:"天王寺屋 今井 千", Iga:"服部" };
  const o = {}; for (const p in t) for (const n of t[p].split(" ")) (o[n] = o[n] || []).push(p); return o; })();

// 史実の大名（1560年ごろ）。データに名前がない国は入れていない
const HIST_DAIMYO = { Owari:"織田 信長", Mino:"斎藤 義龍", Mikawa:"徳川 家康", Suruga:"今川 義元", Toutoumi:"朝比奈 泰朝", Kai:"武田 信玄", Sagami:"北条 氏康", Izu:"北条 氏政",
  Musashi:"太田 資正", Kouzuke:"長野 業正", Shimotsuke:"宇都宮 国綱", Hitachi:"佐竹 義昭", Shimousa:"結城 氏朝", AwaK:"里見 義堯", Kazusa:"里見 義弘", SMutsu:"伊達 晴宗", Mutsu:"大崎 義隆",
  NMutsu:"南部 晴政", Dewa:"最上 義守", Echigo:"長尾 景虎", NShinano:"村上 義清", SShinano:"小笠原 長時", Hida:"姉小路 頼綱", Etchuu:"神保 長職", Noto:"畠山 義綱", Echizen:"朝倉 義景",
  Wakasa:"武田 義統", NOumi:"浅井 長政", SOumi:"六角 義賢", Ise:"北畠 具教", Yamato:"松永 久秀", Yamashiro:"足利 義輝", Settsu:"三好 長慶", Kawachi:"三好 長逸", Izumi:"十河 一存",
  AwaS:"三好 政康", Sanuki:"十河 存保", Tamba:"波多野 秀治", Tango:"一色 義道", Tajima:"山名 祐豊", Inaba:"山名 豊国", Harima:"別所 長治", Bizen:"浦上 宗景", Mimasaka:"宇喜多 直家",
  Aki:"毛利 元就", Bingo:"小早川 隆景", Suou:"毛利 隆元", Iwami:"吉見 正頼", Izumo:"尼子 晴久", Iyo:"河野 通直", Tosa:"長宗我部 元親", Buzen:"城井 鎮房", Chikuzen:"秋月 種実",
  Chikugo:"蒲池 鑑盛", Bungo:"大友 義鎮", Hizen:"龍造寺 隆信", Higo:"相良 長毎", Hyuuga:"伊東 義祐", Satsuma:"島津 貴久", Oosumi:"肝付 兼続" };

// 史実の家臣（史実の大名の家につける。6人まで）
const HIST_VASSALS = {
  Owari:"明智 光秀,羽柴 秀吉,柴田 勝家,丹羽 長秀,前田 利家,滝川 一益", Mino:"稲葉 一鉄,氏家 ト全,安藤 守就,竹中 半兵衛,斎藤 龍興,斎藤 利三",
  Mikawa:"酒井 忠次,本多 忠勝,榊原 康政,井伊 直政,鳥居 元忠,石川 数正", Suruga:"今川 氏真,太原 雪斎,葛山 氏元",
  Kai:"山県 昌景,板垣 信方,秋山 信友,馬場 信春,高坂 昌信,内藤 昌豊", Sagami:"北条 綱成,北条 氏照,北条 氏邦,大道寺 政繁,松田 憲秀,北条 幻庵", Izu:"北条 氏規,風魔 小太郎",
  Echigo:"直江 景綱,柿崎 景家,宇佐美 定行,本庄 繁長,鬼小島 弥太郎,長尾 政景", Aki:"吉川 元春,宍戸 隆家,児玉 就方,熊谷 信直,福原 長尭,桂 元澄", Suou:"毛利 輝元",
  Izumo:"尼子 国久,尼子 誠久,山中 鹿之助,宇山 久兼,亀井 茲矩,尼子 義久", Satsuma:"島津 義久,島津 義弘,島津 家久,伊集院 忠倉,新納 忠元,東郷 重位",
  Bungo:"立花 道雪,高橋 紹運,吉弘 鑑理,一万田 鑑実,田原 紹忍,角隈 石宗", Hizen:"鍋島 直茂,龍造寺 信周,江上 家種", Tosa:"長宗我部 信親,香宗我部 親泰,谷 忠澄",
  Echizen:"朝倉 宗滴,朝倉 景鏡,朝倉 景健,前波 吉継,真柄 直隆,朝倉 景連", NOumi:"浅井 久政,磯野 員昌,阿閉 貞征,海北 綱親", SOumi:"進藤 正次,蒲生 備中",
  Settsu:"三好 義継,岩成 友通,三好 政勝", Yamashiro:"細川 藤孝,細川 晴元,和田 惟政", SMutsu:"伊達 輝宗,片倉 景綱,留守 政景", Dewa:"最上 義光,鮭延 秀綱",
  Hitachi:"佐竹 義重,佐竹 義久,真壁 久幹,多賀谷 政経", AwaK:"正木 時忠,里見 義康", Ise:"九鬼 嘉隆", Iyo:"来島 通康", Mimasaka:"宇喜多 忠家,花房 職之,戸川 秀安,明石 全登", Yamato:"柳生 宗厳" };

// ---------- 設定（あとで変えられる） ----------
const DEFAULTS = {
  seed: 0,                 // 0 なら毎回ちがう
  maxYears: 300,           // ここまで来たら打ち切り
  human: 46,               // 人が受け持つ大名家（番号）。null なら全部 AI
  oda: true,               // 尾張を織田信長（大名）・明智光秀（家臣）で始める
  maxGens: 12,             // 武将（大名をふくむ）の上限。ルールは6
  surrender: true,         // 国を持たない大名に降伏を勧める
  surrenderAccept: 0.8,    // 弱い大名（勢力が相手の半分以下）が受け入れる確率
  startFunds: 30,          // はじめの軍資金（城・家臣・兵とは別に持つ）
  startFort: 5,            // はじめに本国にある城
  startVassals: 1,         // はじめの家臣の数
  freeVassal: false,       // はじめの家臣は給料なし（ルールにないので、つかわない。2026-12-27）
  histDaimyo: false,       // 史実の大名：各国に、その国の大名（HIST_DAIMYO）を必ず置く（データにいない国は札で決める）
  histVassals: false,      // 史実の家臣：史実の大名の家に、その家臣（HIST_VASSALS、6人まで）をつける。あなたは1人ずつことわれる
  histFree: false,         // 史実の家臣の給料は0（無給）
  hDaimyo: null,           // あなたの大名にする武将（DATA.gens の番号）。null なら札を引いて選ぶ
  hLocal: 0,               // 武将を引くとき、支配している国に関係する武将が出る割合（0〜1。0 なら使わない）
  localAll: false,         // hLocal をほかの家にも使う
  hLoyalAll: false,        // あなたの家臣は、あとから雇った者もふくめ、けっして裏切らない（謀反・調略・寝返りなし）
  hFreeAll: false,         // あなたの家臣の給料はいつも0（無給）
  hStartFunds: null,       // あなたの家だけの、はじめの軍資金（null ならほかの家と同じ）
  hStartFort: null,        // あなたの家だけの、はじめの城（null ならほかの家と同じ）
  hStartSoldiers: null,    // あなたの家だけの、はじめの兵（null ならほかの家と同じ、"wealth"＝石高）
  startSoldiers: "wealth", // はじめの兵（"wealth"＝本国の石高と同じ数）          // シナリオ21：はじめの軍資金
  fortCost: 10,            // シナリオ21：城5 = 10
  vassalCost: 10,          // シナリオ21：家臣1人 = 10
  soldierCost: 1,          // シナリオ21：兵1 = 1
  daimyoDraw: 2,           // 大名は札を何枚引いて1枚えらぶか
  cardStartYear: 1,        // 運命カードを配りはじめる年（1年目から毎年）
  optionalCards: true,     // 追加の運命カード35〜45を1枚ずつ入れる（ルール18-5）
  startCards: 0,           // はじめに全員へ配る枚数（0枚スタート）
  discardBad: true,        // はじめに配る3枚のうち、不利なカードは捨ててよい
  badCards: ["1-1","1-2","14","15-1","15-2","15-3","15-4","4","5","6-1","6-2","6-3","7","19-1","19-2","8","9-1","9-2","11","3","17"],
  cardsPerYear: 0,         // 1年に配る枚数（0なら生き残っている大名全員に1枚ずつ）
  fortunePerYear: 8,       // 全員に配るとき、戦以外のカードが年にこれくらい出るよう、戦のカードの枚数を大名の数に合わせて毎年変える（元のゲームの8人分）
  goodCardTimes: 1,        // 困らないカード40枚（豊作は除く）を何倍にするか（カードごとの枚数は deck で上書きできる）
  deckSets: 14,            // カードを何セット入れるか（0 なら前のやり方：3倍・一向一揆は1倍・豊作は1回・飢饉は10年あける）
  napFee: false,          // AIから不戦の約束を申し込まれたら、毎年のお金（はじめは10）を求められる。AIは「10×あなたの勢力÷相手の勢力」まで払う（新しく始めたゲームは true）
  ally2: false,           // 同盟の作り直し（友好度・不満度・援軍・お金の融通・合理的な裏切り。新しく始めたゲームは true）
  hPick2: false,          // あなたのはじめの家臣：4人引いて2人選ぶ（AI は1人引くだけ）
  surr10: false,          // 降伏を勧められるのは、勢力が10倍以上ある時だけ（新しく始めたゲームは true。前は2倍）
  hSurr: false,           // あなたから、勢力が半分以下のとなりの家に降伏を勧められる（新しく始めたゲームは true）
  death13: false,         // 13-4-8・13-5：追い打ちは兵の多少にかかわらずできる。城にこもるときも追い打ちの損害で戦死の判定をする（新しく始めたゲームは true）
  parts: false,           // 戦に加わる（その年に戦ったことになる）のは、大将1人と軍師だけ（新しく始めたゲームは true）
  ikko6: false,           // 一向一揆がとなりへ広がるのは、サイコロ6のときだけ（新しく始めたゲームは true）
  early5: false,          // 最初の5年は、一向一揆（2種）と反対勢力（4種）のカードを引いたら捨て札にする。代わりは引かない（新しく始めたゲームは true）
  growthSum: false,       // 反対勢力のカード：国ごとのサイコロをまとめて振り、1行で知らせる（新しく始めたゲームは true）
  start22: false,         // はじめの家臣：袋からランダムに4人（特別な武将はのぞく）並べて2人選び、ほかに本願寺・天草・商人・剣豪から選んで合計4人（新しく始めたゲームは true）
  pick4: false,           // はじめの家臣4人のうち、本願寺・天草・商人・剣豪は別枠で好きに選べる（残りは袋から引く。新しく始めたゲームは true）
  start4: false,          // あなたのはじめの家臣：4人をそのまま雇う（引き直しできる）。給料0で、けっして裏切らない（新しく始めたゲームは true）
  xian: false,            // キリスト教のルールをルールブックどおりにする（18-6・カード3。新しく始めたゲームは true）
  taxSkip: false,         // 人は毎年、国ごとに「税を取らない」を選べる（新しく始めたゲームは true）
  sameName: false,        // 名字が同じ家を見分ける（新しく始めたゲームは true。前の版のセーブは false のまま、同じに進め直せるように）
  ikkoHalf: false,         // 一向一揆のカード（2種類）は、セット数の半分だけ入れる
  setsPerPlayers: 8,       // 大名がこの数だけ減るごとに、1セット減らす（山札にある分だけ抜く）
  deck: null,              // 例 {"1-1":1, "25":15, ...}。null なら元の枚数×goodCardTimes
  chinaTrade: true,        // 明との貿易：筑前を支配する大名に毎年10
  goldAtStart: true,       // はじめから金山を掘っているか（廃坑で止まり、金山の発見でまた掘れる）
  sadoToEchigo: true,      // 佐渡の金山の収入は越後を支配する大名に入る
  useNameless: true,
  grayGenerals: true,      // 濃い灰色の駒（作り話・時代ちがいの武将）も袋に入れる       // 無名の武将も袋に入れるか
  namelessReturn: true,    // 名無しの武将は死んだら袋に戻す（実在の武将は戻らない）
  unifyAll: true,          // 全国統一＝石高のある66国すべてを支配
  neutralCap: 30,          // 1つの国の中立勢力の合計の上限（ルールに無い。0なら上限なし）
  // 同盟（ルールに無い部分は「こんな感じ」で作った。数字はここで変える）
  alliance: {
    on: true,
    proposeChance: 0.20,   // 1年に、各大名が隣へ同盟をもちかける確率
    acceptBase: 0.30,      // うけいれる基本の確率
    prestigeWeight: 0.06,  // もちかけた側の威信1あたり
    weakWeight: 0.25,      // うけた側が弱い（相手の石高の半分以下）とき
    termMin: 1, termMax: 5,// 期限（年）
    term2Min: 2, term2Max: 4, // 同盟 2 の期限（3 年を基本に、くじで 2〜4 年。ユーザー 2026-12-27）
    renewChance: 0.5,      // 期限が来たとき続ける確率
    demandChance: 0,       // 同盟相手にお金を求める確率（いまは使わない）
    tributeRate: 0.20,     // 屈辱的同盟で弱い側が毎年はらう割合（年貢に対して）
    breakBase: 0.25,       // 攻めたい相手が同盟国のとき、破る基本の確率
    breakPerPrestige: 0.04,// 威信1ごとに破りにくくなる
    randomBreak: 0.03,     // 毎年なんとなく破る確率（威信で下がる）
    breakPenalty: true,    // 【オプション】破ったら威信-1
    // 恐怖：隣の大名の力が自分のこの倍以上だと、恐れて従属の同盟（屈辱的同盟、弱い側が貢ぐ）を結ぶ
    fearRatio: 2,
    fearBase: 0.4,         // 倍率ちょうどのときの確率
    fearPerRatio: 0.15,    // 倍率が1上がるごとに足す
    fearMax: 0.9,
    // 阻止：自分の隣の2人が同盟を結ぼうとすると、片方にお金を払ってやめさせる
    blockOn: false,
    blockCost: 6,          // 払う額（＋サイコロ1個）
    // 包囲網：いちばん強い大名の力が2番目のこの倍以上なら、その隣の大名どうしが軍事同盟を結びやすい
    coalitionRatio: 1.5,
    coalitionChance: 0.5,
    // 共同攻撃：軍事同盟（と包囲網）の2人は、毎年ねらう国を1つ決め、いっしょに攻め込む
    jointOn: true
  },
  ai: {
    heavyTaxDA: 4,         // 内政値がこれ以上の武将がいれば重税
    obeyPrestige: 1,       // 威信がこれ以上の武将は服従工作をする（じゃまな中立勢力はすべて）
    salaryShare: 0.5,      // 給料に使うのは国力（石高）のこの割合まで
    soldierShare: 0.5,     // 兵の雇用に使うのは国力のこの割合まで
    attackRatio: 1.5,      // 攻めるのは、相手の守り×これ以上のとき
    assaultRatio: 3,       // 強襲は、兵/城 がこれ以上のとき（2倍以上なら包囲）
    reserveYears: 1,       // 払うべきお金の何年分を手元に残すか
    neutralProject: true,
    obeyGivesFort: false,   // 【ルール変更】服従工作が成功すると、減らした5がそのまま自分の城になる（ルール10-3-2では城にならない）
    shedByAssault: true,
    punishOver: true,
    obeyFirst: true,       // 服従工作による拡大が一番。中立勢力を従わせている間は攻めに出ない      // 給料が国力の半分をこえたら、こえた分の家臣を処罰する
    warYears: 2,           // 戦に出るのは、払うべきお金（給料・兵の費用）のこの年数分と戦の費用を残せるときだけ   // 払えない兵は、破産する前にわざと敵や中立勢力の城を攻めて減らす  // 中立勢力の国へ武将を送り、城＋調略で部分支配して服従工作する
    saveBeforeOut: 20      // 国の外へ出るのは、払うべきお金のほかにこれだけ貯金ができてから
  }
};

// ---------- 表 ----------
const CRT_COLS = [-5,-4,-3,-2,-1,0,1,2,3,4,5,6];
const CRT = {
 2:"AE AE AE A4 A3 A3 A3 A2 A2 A1 EX2 EX1",
 3:"AE AE A5 A3 A3 A2 A2 A2 A2 EX1 EX1 D2",
 4:"AE AE A4 A2 A2 A2 A1 A1 A1 EX2 D1 D3",
 5:"AE A5 A4 A2 A1 A1 A1 A1 EX1 EX1 D1 D4",
 6:"AE A5 A3 A1 A1 A1 EX1 EX1 EX2 D1 D2 D5",
 7:"A5 A4 A2 A1 EX1 EX1 EX1 EX2 D1 D2 D3 DE",
 8:"A5 A3 A2 EX1 EX2 EX2 EX2 D1 D2 D3 D4 DE",
 9:"A4 A3 A1 EX2 D1 D1 D1 D1 D2 D4 D5 DE",
 10:"A4 A2 EX2 D1 D1 D1 D1 D2 D3 D5 DE DE",
 11:"A3 A2 EX1 D1 D2 D2 D2 D2 D3 D5 DE DE",
 12:"A2 EX2 D1 D2 D2 D3 D3 D3 D4 DE DE DE"};
const ASSAULT = {2:[5,10,10,10,10,15],3:[5,5,10,10,10,10],4:[5,5,5,10,10,10],5:[5,5,5,5,5,5],6:[0,5,5,5,5,5],7:[0,0,5,5,5,5],8:[0,0,0,5,5,5],9:[0,0,0,0,5,5],10:[0,0,0,0,5,5],11:[0,0,0,0,0,5],12:[0,0,0,0,0,5]};
const NEUTRAL = {1:[[],[],[],[5]],2:[[],[],[5],[5,5]],3:[[],[5],[5,5],[10]],4:[[5],[5,5],[10],[10]],5:[[5],[5,5],[10],[15]],6:[[5,5],[10],[15],[10,10]],7:[[10],[15],[10,10],[20]],8:[[10],[10,10],[20],[20]]};
function combatClass(cv){ if(cv<=0)return 0; if(cv<=3)return 1; if(cv<=6)return 2; if(cv<=10)return 3; if(cv<=19)return 4; if(cv<=29)return 5; if(cv<=39)return 6; if(cv<=54)return 7; if(cv<=74)return 8; if(cv<=99)return 9; return 10; }
function wealthCol(w){ if(w<=4)return 0; if(w<=8)return 1; if(w<=12)return 2; return 3; }

// ---------- 運命カード（基本98枚） ----------
const DECK_COUNTS = {"1-1":1,"1-2":1,"2":2,"3":1,"4":3,"5":3,"6-1":2,"6-2":1,"6-3":1,"7":2,"8":1,"9-1":3,"9-2":3,"10-1":2,"10-2":2,"10-3":2,"10-4":2,"11":2,"12":3,"13":4,"14":3,"15-1":3,"15-2":1,"15-3":1,"15-4":1,"16":2,"17":1,"18":2,"19-1":1,"19-2":1,"20":2,"21":2,"22":2,"23":3,"24":3,"25":5,"26":3,"27-1":1,"27-2":1,"28":1,"29":5,"30":1,"31-1":1,"31-2":1,"32":2,"33-1":1,"33-2":2,"33-3":3,"34":2,"35":1,"36":1,"37":1,"38":1,"39":1,"40":1,"41":1,"42":1,"43":1,"44":1,"45":1};
const CARD_NAME = {"1-1":"一向一揆","1-2":"一向一揆","2":"南蛮人の来航","3":"キリスト教の隆盛","4":"大名の死","5":"家臣の死","6-1":"謀反","6-2":"謀反","6-3":"謀反","7":"下剋上","8":"飢饉","9-1":"凶作","9-2":"凶作","10-1":"豊作","10-2":"豊作","10-3":"豊作","10-4":"豊作","11":"国内不穏","12":"刺客","13":"敵の家臣への調略","14":"隣国の騒乱","15-1":"反対勢力の伸長","15-2":"陸奥・出羽の反対勢力","15-3":"関東の反対勢力","15-4":"九州の反対勢力","16":"築城技術の進歩","17":"廃坑","18":"威信の上昇","19-1":"浪費","19-2":"浪費","20":"一向宗との和睦","21":"国一揆との和睦","22":"土一揆との和睦","23":"影武者","24":"不穏の扇動","25":"他勢力への調略","26":"金山の発見","27-1":"大義","27-2":"大義","28":"賢臣の諫言","29":"密偵","30":"計略成功","31-1":"奇襲","31-2":"奇襲","32":"伏兵","33-1":"城内の裏切り","33-2":"城内の裏切り","33-3":"城内の裏切り","34":"裏切りの露見","35":"兵糧攻め","36":"鉄壁の守り","37":"戦場の寝返り","38":"策の実行","39":"退路","40":"籠城の覚悟","41":"士気高揚","42":"偽の知らせ","43":"強行軍","44":"一夜城","45":"世継ぎ"};
// カードの短い説明（ルールの「運命カードの説明」より）
const CARD_DESC = {
  "1-1":"事件。一向一揆が起きる（越前・加賀・三河・越中・伊勢・本願寺からサイコロで）。となりへ広がることがある",
  "1-2":"事件。一向一揆が起きる（紀伊・摂津・加賀・三河・南近江・本願寺からサイコロで）。となりへ広がることがある",
  "2":"事件。南蛮船が来る国をサイコロで決める。その国を支配する家は毎年+10",
  "3":"事件。南蛮船のある国にキリスト教が広まる。家臣は改宗することがある（忠誠−2）",
  "4":"事件。あなたの大名が死ぬ。跡継ぎを決め、家臣は謀反の判定",
  "5":"事件。あなたの家臣1人が死ぬ（サイコロで決める）",
  "6-1":"事件。家臣全員が謀反の判定をする",
  "6-2":"事件。給料のいちばん少ない家臣が謀反する",
  "6-3":"事件。忠誠のいちばん低い家臣が謀反する",
  "7":"事件。家臣でいちばん有能な武将が大名にとってかわる。家臣は謀反の判定",
  "8":"年貢の時に開く。陸奥・出羽で飢饉（年貢0）。となりへ広がることがある",
  "9-1":"年貢の時に開く。第1〜5地方のどれか（サイコロ）が凶作で年貢が半分",
  "9-2":"年貢の時に開く。第6〜11地方のどれか（サイコロ）が凶作で年貢が半分",
  "10-1":"年貢の時に開く。サイコロで決まる地方が豊作で年貢が2倍",
  "10-2":"年貢の時に開く。サイコロで決まる地方が豊作で年貢が2倍",
  "10-3":"年貢の時に開く。サイコロで決まる地方が豊作で年貢が2倍",
  "10-4":"年貢の時に開く。サイコロで決まる地方が豊作で年貢が2倍",
  "11":"年貢の時に開く。この年、年貢を取る国はみな不穏になり一揆の判定",
  "12":"事件。軍資金10で刺客を送る。大名なら1〜2、家臣なら1〜3で殺す",
  "13":"事件。ほかの家の家臣を寝返らせる（加増を約束してサイコロ）",
  "14":"事件。自分の国かとなりの国に中立勢力を出す。威信以下なら5を自分の城にできる",
  "15-1":"事件。自分の国それぞれで反対勢力が出ることがある（完全支配は6、一部支配は5〜6）",
  "15-2":"事件。陸奥・出羽の国々で反対勢力が出ることがある",
  "15-3":"事件。関東の国々で反対勢力が出ることがある",
  "15-4":"事件。九州の国々で反対勢力が出ることがある",
  "16":"事件。自分の国の城1つを+5（30まで）",
  "17":"事件。自分の国の金山1つが廃坑になる",
  "18":"事件。軍資金20を朝廷に納め、大名の威信が上がる",
  "19-1":"事件。浪費で軍資金の半分を失う",
  "19-2":"事件。浪費で軍資金の半分を失う",
  "20":"秘密。自分の国の一向一揆を起こさせない、または取り除く",
  "21":"秘密。自分の国で国一揆を起こさせない",
  "22":"秘密。自分の国で土一揆を起こさせない",
  "23":"秘密。武将が死ぬ時に使うと、死なずに自分の国へ移る",
  "24":"秘密。武将のいる国かとなりの国を、威信以下で不穏にする",
  "25":"秘密。自分の国かとなりの国で、ほかの勢力の城5を自分の城にする",
  "26":"秘密。自分の国に金山を見つける",
  "27-1":"秘密。最後まで持てば、山城を支配する家に石高+10",
  "27-2":"秘密。最後まで持てば、山城を支配する家に石高+10",
  "28":"秘密。自分に不利なカード1枚を打ち消す",
  "29":"秘密。ほかの家の秘密のカード1枚を見る。戦のカードなら捨てさせる",
  "30":"戦（野戦）。相手の兵を2つに分けて戦い、はじめの回はサイコロ±3",
  "31-1":"戦（野戦）。相手を野戦に引き出し、はじめの回はサイコロ±4",
  "31-2":"戦（野戦）。相手を野戦に引き出し、はじめの回はサイコロ±5",
  "32":"戦（野戦・守る側）。はじめの回はサイコロ−5。奇襲・計略成功を打ち消す",
  "33-1":"戦（強襲）。敵の城をそのまま落とす",
  "33-2":"戦（強襲）。敵の城をサイコロで5・10・15・20・25・30減らす",
  "33-3":"戦（強襲）。敵の城をサイコロで5・10・10・15・15・20減らす",
  "34":"戦（強襲・守る側）。相手の「城内の裏切り」を打ち消す",
  "35":"戦（強襲）。はじめの1回は攻める側が兵を失わない",
  "36":"戦（強襲・守る側）。攻める側の損害が城の兵と同じになる",
  "37":"戦（野戦）。相手の兵の一部を寝返らせる",
  "38":"秘密。相手が使ったカードを打ち消す",
  "39":"戦。退く時に追い打ちを受けない",
  "40":"戦（包囲・守る側）。包囲で城が減るのを防ぐ",
  "41":"戦。はじめの回のサイコロを1よくする",
  "42":"秘密。相手の「密偵」を打ち消す",
  "43":"秘密。行軍で4国先まで行ける（年に1回）",
  "44":"秘密。行軍のあと、行った国にすぐ城5を建てる",
  "45":"秘密。家臣1人を世継ぎに決める"
};
const cardLabel = c => `${CARD_NAME[c] || c}${CARD_DESC[c] ? "（" + CARD_DESC[c] + "）" : ""}`;
const cardInfo = c => !c ? null : ({ id: c, name: CARD_NAME[c] || c, kind: cardKind(c), desc: (CARD_DESC[c] || "").replace(/^(事件|秘密|戦|年貢)。/, "") });
const GOOD_CARDS = ["2","26","18","16","25","29","23","24","27-1","27-2","30","31-1","31-2","32","33-1","33-2","33-3","34","35","36","37","38","39","40","41","42","43","44","45"];
const TAX_CARDS = ["8","9-1","9-2","10-1","10-2","10-3","10-4","11"];
const IKKO_TABLE = {"1-1":["Echizen","Kaga","Mikawa","Etchuu","Ise","H"],"1-2":["Kii","Settsu","Kaga","Mikawa","SOumi","H"]};
const EURO_TABLE = ["Izumi","Chikuzen","Hizen","Bungo","Higo","Satsuma"];
const CROP_TABLE = {"9-1":[[1],[1],[2],[3],[4],[5]],"9-2":[[6],[7],[8],[9],[10],[11]]};
const HARVEST_TABLE = {"10-1":[[1,2],[3],[4,5],[6],[7,8],[9]],"10-2":[[5],[6],[7],[8,9],[10],[11]],"10-3":[[8],[9,10],[11,1],[2],[3],[4]],"10-4":[[10,11],[1],[2,3],[4],[5],[6,7]]};
const GROWTH_PROV = {"15-2":["NMutsu","Mutsu","SMutsu","Dewa"],"15-3":["Kouzuke","Shimotsuke","Hitachi","Kazusa","Shimousa","AwaK","Musashi","Sagami"],"15-4":["Chikuzen","Chikugo","Hizen","Higo","Buzen","Bungo","Hyuuga","Oosumi","Satsuma"]};
const BETRAYAL = {"33-2":[5,10,15,20,25,30],"33-3":[5,10,10,15,15,20]};
function cardKind(c){ const n=parseInt(c); if(TAX_CARDS.includes(c))return "tax"; if(n<=19)return "event"; if(n<=29)return "secret"; if(n>=42)return "secret"; return "combat"; }

const ALLY_TYPES = {mil:"共同攻撃の同盟", eco:"経済同盟", hum:"屈辱的同盟", nap:"不戦の約束"};
const ALLY_TYPES_2 = {mil:"共同攻撃の同盟", eco:"経済同盟", hum:"屈辱的同盟", nap:"不戦同盟"};

function deepMerge(a,b){ const o=JSON.parse(JSON.stringify(a)); if(!b)return o; for(const k in b){ if(b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k])&&o[k]&&typeof o[k]==="object") o[k]=deepMerge(o[k],b[k]); else o[k]=b[k]; } return o; }

// ================================================================
function Game(userSettings) {
  const S = deepMerge(DEFAULTS, userSettings);
  if (!S.seed) S.seed = (Date.now() ^ Math.floor(Math.random()*1e9)) >>> 0;
  let rs = S.seed >>> 0 || 1;
  const AT = S.ally2 ? ALLY_TYPES_2 : ALLY_TYPES;
  function rnd(){ rs ^= rs << 13; rs >>>= 0; rs ^= rs >>> 17; rs ^= rs << 5; rs >>>= 0; return rs / 4294967296; }
  const d6 = () => 1 + Math.floor(rnd()*6);
  const pick = a => a[Math.floor(rnd()*a.length)];
  function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
  const r5up = v => Math.ceil(v/5)*5;
  const groups = cv => Math.ceil(cv/10);

  // キャンペーン（オプション）：使う地域の国だけで遊ぶ（となりの国・海も、使う国だけ）
  const CAMP = S.camp && S.camp.on ? Object.assign({ n: 6, forts: 6, soldiers: 10, funds: 30, win: 120, regions: [], except: [] }, S.camp) : null;
  if (CAMP) { S.cardStartYear = 3; S.cardsPerYear = 0; S.startCards = 0; S.freeVassal = false; }
  const USEP = CAMP ? (() => { const rs = new Set(CAMP.regions.map(Number)), ex = new Set(CAMP.except); const u = new Set(Object.keys(DATA.prov).filter(p => rs.has(DATA.prov[p].r) && !ex.has(p))); if (u.has("Echigo") && DATA.prov.Sado) u.add("Sado"); return u; })() : null;
  const SEAS = USEP ? Object.fromEntries(Object.entries(DATA.seas).map(([k, s]) => [k, Object.assign({}, s, { prov: s.prov.filter(a => USEP.has(a)) })])) : DATA.seas;
  const PROV = USEP ? Object.fromEntries(Object.keys(DATA.prov).filter(p => USEP.has(p)).map(p => [p, Object.assign({}, DATA.prov[p], { adj: DATA.prov[p].adj.filter(a => USEP.has(a)), sea: (DATA.prov[p].sea || []).filter(s => SEAS[s] && SEAS[s].prov.length >= 2) })])) : DATA.prov;
  const PIDS = Object.keys(PROV);
  const LANDP = PIDS.filter(p => PROV[p].w > 0);

  // ----- 状態 -----
  const G = { year: 0, players: [], gens: {}, prov: {}, sea: {}, alliances: [], deck: [], discard: [], cup: [], history: [], log: [], over: false, winner: null, seed: S.seed, settings: S, nextGid: 1, nextAid: 1, seg: 0 };
  for (const p of PIDS) G.prov[p] = { owner: null, ctl: null, wasComplete: false, unrest: false, christian: false, gold: S.goldAtStart && PROV[p].gold > 0, euro: false, checked: false, neutrals: [], forts: {}, units: {}, scheme: {}, iso: {}, enc: {}, famine: false };
  for (const s in SEAS) G.sea[s] = { funds: {}, owner: null };

  // あなたの家・家臣・支配している国の名前が出てくる行は、あなたに起きたこと
  // ほかの家の名前・武将の名前の中にある文字（「平知盛」「松平」の「平」など）を、あなたの家と取り違えないように伏せる
  function hideOthers(t){
    const pl = G.players[S.human], keep = [], hide = [];
    if (!S.sameName) return { t, back: x => x };
    for (const q of G.players) if (q !== pl) { if (q.name && q.name !== pl.name && q.name.includes(pl.name)) hide.push(q.name); if (q.full && q.full !== pl.full && q.full.includes(pl.name)) hide.push(q.full); }
    for (const g of Object.values(G.gens)) if (g.owner !== S.human) { const n = g.ja.replace(" ", ""); if (n.includes(pl.name)) hide.push(n); }
    hide.sort((a, b) => b.length - a.length);
    for (const n of hide) t = t.split(n).join(`\u0001${keep.push(n) - 1}\u0002`);
    return { t, back: x => x.replace(/\u0001(\d+)\u0002/g, (m, i) => keep[+i]) };
  }
  function aboutHuman(t0){
    const pl = G.players[S.human]; if (!pl) return false;
    const t = hideOthers(t0).t;
    if (t.includes(pl.name) || (pl.full && t.includes(pl.full))) return true;
    for (const id of pl.gens) { const g = G.gens[id]; if (g && t.includes(g.ja.replace(" ", ""))) return true; }
    for (const p of PIDS) if (G.prov[p].owner === S.human && t.includes(PROV[p].ja)) return true;
    return false;
  }
  function log(t, kind){
    G.log.push({ y: G.year, t, k: kind || "" });
    // あなたの家にかかわる出来事は、画面にも出す
    if (kind !== "judge" && kind !== "order" && kind !== "year" && S.human !== null && S.human !== undefined && G.players[S.human] && aboutHuman(t)
      && !/サイコロ/.test(t) && !(kind === "card" && /(を引いた|手札に加えた)/.test(t))) {
      // ほかの家がしたこと・あなたに起きたことは「されたこと」として、あなたの家の名前は「あなた」と書いて出す
      const nm = G.players[S.human].name, hd = hideOthers(t), mine = hd.t.startsWith(nm);
      const s2 = hd.back(hd.t.split(nm).join(`あなた（${nm.replace("（", "・").replace("）", "")}）`));
      (G.hres || (G.hres = [])).push((mine ? "【あなたがしたこと】" : "【あなたがされたこと】") + s2);
    }   // サイコロの結果とカードを引いた行は、別の画面で1回だけ見せる
  }
  // 人の家がかかわるサイコロの判定：年代記に書き、画面にも出す
  const HU = () => S.human !== null && S.human !== undefined;
  const hIn = (...ps) => HU() && ps.some(q => q === S.human);
  function hj(inv, t){ if (!inv) return; log(t, "judge"); (G.hres || (G.hres = [])).push(t); }
  // あなたに何か起きたら、その時に止めて見せる（保存の答えには数えない）
  function* showNow(){ if (G.hres && G.hres.length) { const lines = G.hres.splice(0); yield { type: "judge", lines, now: 1 }; } }
  function* showJudge(){ if (G.hres && G.hres.length) { const lines = G.hres.splice(0); yield { type: "judge", lines }; } }
  const humanHere = p => HU() && (G.prov[p].owner === S.human || hasPower(p, S.human));
  const pn = pid => G.players[pid].name;
  const gname = g => g.ja.replace(" ", "");
  const surname = g => g.ja.split(" ")[0];
  // 戦の場所（画面で国境に印を出す）：攻めた勢力と、どこから来たか
  function war(p, a, k){
    if (!G.wars) G.wars = [];
    if (G.wars.some(w => w.p === p && w.a === a)) return;
    const u = G.prov[p].units[a];
    // 攻め込んだ（この年にほかの国から入った）ときだけ from を記録する
    const from = u && u.from && u.from !== p ? u.from : null;
    G.wars.push({ p, a, from, k });
  }

  function deckCounts(){
    if (S.deck) return S.deck;
    if (S.deckSets > 0) { const o = {}; for (const c in DECK_COUNTS) { if (!S.optionalCards && parseInt(c) >= 35) continue; o[c] = DECK_COUNTS[c] * S.deckSets; if (S.ikkoHalf && /^1-/.test(c)) o[c] = c === "1-1" ? Math.ceil(S.deckSets / 2) : Math.floor(S.deckSets / 2); } return o; }
    const o = {}; for (const c in DECK_COUNTS) { if (!S.optionalCards && parseInt(c) >= 35) continue; o[c] = (/^1-/.test(c) ? 1 : 3) * DECK_COUNTS[c] * (GOOD_CARDS.includes(c) ? S.goodCardTimes : 1); } return o;   // カードはすべて3倍（一向一揆はもとの2枚）
  }
  // ----- 武将の袋 -----
  DATA.gens.forEach((g, i) => { if (g.nocup) return; if (g.gray && !S.grayGenerals) return; if (g.real || S.useNameless) G.cup.push(i); });
  shuffle(G.cup);
  function drawChit(){
    while (G.cup.length) {
      const c = G.cup.pop();
      // 宇佐美定行：はじめて出たときに実在の判定（4〜6なら実在しない）
      if (DATA.gens[c].sp === "usami" && !G.usamiDone) { G.usamiDone = true; if (d6() >= 4) { log("宇佐美定行は実在しなかった（ゲームから除く）", "minor"); continue; } }
      return c;
    }
    return null;
  }
  // 支配している国（はじめは本国）に関係する武将を、hLocal の割合で先に引く
  function drawFor(pid){
    if (!(S.hLocal > 0) || pid === null || pid === undefined || !(isH(pid) || S.localAll)) return drawChit();
    const pl = G.players[pid]; const mine = new Set(PIDS.filter(p => G.prov[p].owner === pid)); if (pl && pl.home) mine.add(pl.home);
    const cand = [...new Set(G.cup)].filter(c => { const t = DATA.gens[c]; const ps = t.real ? CLAN_PROV[t.ja.split(" ")[0]] : null; return ps && ps.some(p => mine.has(p)); });
    if (!cand.length || rnd() >= S.hLocal) return drawChit();
    const c = cand[Math.floor(rnd() * cand.length)]; G.cup.splice(G.cup.lastIndexOf(c), 1); return c;
  }
  const isLoyal = g => !!g.loyal || (S.hLoyalAll && isH(g.owner));
  function returnChit(idx){ G.cup.splice(Math.floor(rnd()*(G.cup.length+1)), 0, idx); }
  function makeGen(idx, owner, role){
    const t = DATA.gens[idx];
    const g = { id: G.nextGid++, idx, ja: t.ja, c: t.c, strat: t.strat, d: t.d, p: t.p, shogun: t.shogun, s: t.s, l: t.l, real: t.real, sp: t.sp || "", sword: !!t.sword, naval: !!t.naval, nolead: !!t.nolead, nodaimyo: !!t.nodaimyo, domestic: !!t.domestic, raise: 0, pmod: 0, lmod: 0, owner, role, loc: null, holed: false, noMove: false, fought: false, christian: false, traitor: false, wasTraitor: false, marched: false };
    G.gens[g.id] = g; g.since = G.year;
    serve(g, owner, G.year === 0 ? "はじめから仕えた" : role === "daimyo" ? "大名として立った" : "召し抱えられた");
    if (role === "daimyo") becomeDaimyo(g);
    // 将軍：義昭・義輝のうち先に出たほう。義栄は、ほかに将軍がいないときだけ
    if (g.sp === "shogun" && (!G.shogun || !G.gens[G.shogun] || G.gens[G.shogun].sp === "shogun2")) setShogun(g);
    else if (g.sp === "shogun2" && (!G.shogun || !G.gens[G.shogun])) setShogun(g);
    return g;
  }
  function setShogun(g){ G.shogun = g.id; log(`${gname(g)}が将軍になった${g.role === "vassal" ? `（${G.players[g.owner].name}の威信+2）` : ""}`, "event"); }
  // 大名になるとき：跡を継ぐ武将は大名の駒に替える。足利の武将は威信4
  function becomeDaimyo(g){
    const t = DATA.gens[g.idx];
    if (t.succ !== undefined) {
      const d = DATA.gens[t.succ]; const old = gname(g);
      g.idx = t.succ; g.ja = d.ja; g.c = d.c; g.strat = d.strat; g.d = d.d; g.p = d.p; g.s = d.s; g.l = d.l;
      rec(g).name = gname(g); if (old !== gname(g)) log(`${old}は大名となり、${gname(g)}と名を改めた`, "event");
    }
    if (g.shogun) g.p = 4;
  }
  // 武将の記録（年表・三傑のため）
  function rec(g){
    if (!G.rec) G.rec = {};
    return G.rec[g.id] || (G.rec[g.id] = { id: g.id, name: gname(g), c: g.c, d: g.d, p: g.p, serve: [], obey: 0, forts: 0, fortProv: [], obeyProv: [], battles: 0, wins: 0, endY: null, end: null, daimyoY: null });
  }
  function serve(g, owner, how){ rec(g).serve.push({ o: owner, y: G.year, how }); }
  function removeGen(g, why){
    if (!G.gens[g.id]) return;
    { const r = rec(g); r.endY = G.year; r.end = why || "去った"; r.endOwner = g.owner; }
    delete G.gens[g.id];
    const pl = G.players[g.owner]; if (pl) pl.gens = pl.gens.filter(x => x !== g.id);
    if (!g.real && S.namelessReturn) returnChit(g.idx);
    if (g.sp === "masakado" && g.loc) { G.tomb = g.loc; log(`${PROV[g.loc].ja}に平将門の墓ができた`, "event"); }
    if (g.shogun) {
      returnChit(g.idx);   // 将軍はゲームから消えない（袋に戻る）
      if (G.shogun === g.id) {
        G.shogun = null;
        const alive = Object.values(G.gens);
        const nx = alive.find(x => x.sp === "shogun") || alive.find(x => x.sp === "shogun2");
        if (nx) setShogun(nx);
      }
    }
  }
  const gensOf = pid => G.players[pid].gens.map(id => G.gens[id]).filter(Boolean);
  const gensAt = (pid, p) => gensOf(pid).filter(g => g.loc === p);
  const daimyo = pid => gensOf(pid).find(g => g.role === "daimyo");
  // 勢力の名前は、いまの大名の名前
  // 名字が同じ家が2つ以上あるときは、本国の名前をつけて見分ける（平（薩摩）・平（下総））
  function fixNames(){
    const cnt = {}; for (const q of G.players) if (q.base) cnt[q.base] = (cnt[q.base] || 0) + 1;
    for (const q of G.players) if (q.base) q.name = S.sameName && cnt[q.base] > 1 ? `${q.base}（${PROV[q.home].ja}）` : q.base;
  }
  function setName(pid){ const d = daimyo(pid); if (d) { const pl = G.players[pid]; pl.base = surname(d); fixNames(); pl.full = gname(d); (pl.line || (pl.line = [])).push({ y: G.year, name: gname(d) }); rec(d).daimyoY = G.year; } }
  function prestige(pid){
    const pl = G.players[pid], dm = daimyo(pid); if (!dm) return 0;
    let v = dm.p + dm.pmod + pl.penalty;
    for (const g of gensOf(pid)) if (g.role === "vassal") { if (g.id === G.shogun) v += 2; if (g.sp === "rikyu") v += 1; if (g.sp === "goemon") v -= 1; }
    if (pl.christian) v -= 2;
    return v;
  }
  // 威信が下がったら（ユーザーの決まり 2026-12-27）：下がった 1 ごとに家臣 1 人ずつサイコロ、6 なら忠誠−1。
  // 威信がマイナスになったら、家臣全員の忠誠−1。n はいま下がった数（もう引いたあとに呼ぶ）
  function presDown(pid, n){
    const pl = G.players[pid]; if (!pl || !pl.alive || !(n > 0)) return;
    const vs = gensOf(pid).filter(g => g.role === "vassal"); if (!vs.length) return;
    const after = prestige(pid), before = after + n, down = [];
    for (let k = 0; k < n; k++) for (const g of vs) { const r = d6(); if (r === 6) { g.lmod -= 1; down.push(gname(g)); } }
    if (down.length) hj(isH(pid), `威信が下がったため、家臣の忠誠の判定（6で忠誠−1）：${down.join("・")}の忠誠が下がった`);
    if (before >= 0 && after < 0) { for (const g of vs) g.lmod -= 1; log(`${pl.name}の威信がマイナスになり、家臣全員の忠誠が1下がった`, "treach"); }
  }
  const genPower = g => g.c;                         // 勢力計算は数字そのまま（軍師は+の後の数）
  // 戦に加わる武将：大将（軍師でない武将のうち戦闘がいちばん高い1人。いなければ軍師の1人）と軍師
  function battleParts(gs){
    if (!S.parts) return gs;
    if (!gs.length) return [];
    const strats = gs.filter(g => g.strat), normal = gs.filter(g => !g.strat);
    if (!normal.length) return strats;
    return [normal.reduce((a,b)=>a.c>=b.c?a:b)].concat(strats);
  }
  function battleValue(gs){                           // 戦闘で使う大将の戦闘値（軍師を足す）
    if (!gs.length) return 0;
    const strats = gs.filter(g => g.strat), normal = gs.filter(g => !g.strat);
    if (!normal.length) { const best = strats.reduce((a,b)=>a.c>=b.c?a:b); return 3 + best.c + strats.filter(x=>x!==best).reduce((s,x)=>s+x.c,0); }
    const best = normal.reduce((a,b)=>a.c>=b.c?a:b);
    return best.c + strats.reduce((s,x)=>s+x.c,0);
  }
  function loyalty(g){ const pl = G.players[g.owner]; return (g.sp === "junkei" ? (d6() <= 3 ? 3 : -3) : g.l) + g.lmod + g.raise + (g.christian && pl.christian ? 2 : 0); }
  function salary(g){ if (g.shogun && g.id !== G.shogun) return 0; if (S.hFreeAll && g.role === "vassal" && isH(g.owner)) return 0; return g.role === "vassal" ? (g.free ? 0 : g.s) + g.raise : 0; }
  // 兵を率いられない武将（将軍・五右衛門・利休・商人・教如）。内政は角倉了以だけ、服従工作は教如もできる
  const canLead = g => !g.nolead;
  const canDomestic = g => !g.nolead || g.domestic;
  const canObey = g => !g.nolead || g.sp === "kyouno";
  // 竹中半兵衛：動くたびに労咳の判定（6で病死）
  function tb(g){ if (g && g.sp === "hanbei" && G.gens[g.id]) { const r = d6(); hj(isH(g.owner), `${gname(g)}の病の判定（竹中半兵衛は動くたびに労咳の判定をする）：サイコロ${r}（6で病死） → ${r === 6 ? "病死" : "無事"}`); if (r === 6) killGeneral(g, "労咳で病死した", false); } }
  // 処刑の判定：剣豪は必ず成功し、必ず生き残る。剣豪どうしは一騎打ち
  function execCheck(ex, t){
    const ts = t.sword;
    const inv = hIn(ex.owner, t.owner);
    if (ex.sword && ts) { let a, b; do { a = d6(); b = d6(); } while (a === b); log(`剣豪${gname(ex)}と${gname(t)}が一騎打ちをした`, "treach"); hj(inv, `一騎打ち（${gname(ex)}が剣豪の${gname(t)}を処刑しようとしたため）：${gname(ex)}サイコロ${a}・${gname(t)}サイコロ${b} → ${a < b ? gname(t) : gname(ex)}の勝ち`); if (a < b) { killGeneral(ex, `${gname(t)}との一騎打ちで討たれた`, false); return false; } return true; }
    if (ts) { hj(inv, `処刑の判定：${gname(t)}は剣豪なので処刑できない`); return false; }
    if (ex.sword) { hj(inv, `処刑の判定：${gname(ex)}は剣豪なので必ず処刑する → ${gname(t)}を処刑`); return true; }
    const r = d6(); hj(inv, `処刑の判定：${gname(ex)}（戦闘${ex.c}）が${gname(t)}に　サイコロ${r} → ${r <= ex.c ? "処刑した" : "失敗"}`);
    return r <= ex.c;
  }

  // ----- 地図のたすけ -----
  const U = (p, pid) => G.prov[p].units[pid] || (G.prov[p].units[pid] = { cv: 0, holed: 0, entered: null, paid: 0, from: null, seq: 0 });
  const cvAt = (p, pid) => (G.prov[p].units[pid] ? G.prov[p].units[pid].cv : 0);
  const freeCv = (p, pid) => { const u = G.prov[p].units[pid]; return u ? u.cv - u.holed : 0; };
  const fortAt = (p, pid) => G.prov[p].forts[pid] || 0;
  const allied = (a, b) => a === b || G.alliances.some(x => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  const inZoc = (p, pid) => G.prov[p].owner === pid;
  const inAllyZoc = (p, pid) => G.prov[p].owner !== null && allied(G.prov[p].owner, pid);
  const playersIn = p => Object.keys(G.prov[p].units).map(Number).filter(pid => G.prov[p].units[pid].cv > 0);
  function enemyFreeIn(p, pid){ return playersIn(p).filter(q => !allied(q, pid) && freeCv(p, q) > 0); }
  function hasPower(p, pid){ return cvAt(p, pid) > 0 || fortAt(p, pid) > 0 || gensAt(pid, p).length > 0; }
  function power(p, pid, withScheme){ return fortAt(p, pid) + cvAt(p, pid) + gensAt(pid, p).reduce((s, g) => s + genPower(g), 0) + (withScheme ? (G.prov[p].scheme[pid] || 0) : 0); }
  function neutralPower(p){ return G.prov[p].neutrals.filter(n => !n.iso).reduce((s, n) => s + n.cv, 0); }
  function playersWithPower(p, withScheme){ const s = new Set(); for (const pl of G.players) if (pl.alive && (hasPower(p, pl.id) || (withScheme && G.prov[p].scheme[pl.id]))) s.add(pl.id); return [...s]; }
  function incomeOf(p){ const v = G.prov[p]; if (v.owner === null) return 0; let w = v.ctl === "C" ? PROV[p].w : Math.floor(PROV[p].w/2); if (v.gold) w += PROV[p].gold; if (v.euro) w += 10; if (S.chinaTrade && p === "Chikuzen") w += 10; return w; }
  function zocList(pid){ return LANDP.concat(["Sado"]).filter(p => G.prov[p] && G.prov[p].owner === pid); }
  function wealthOf(pid){ return PIDS.reduce((s, p) => s + (G.prov[p].owner === pid ? (G.prov[p].ctl === "C" ? PROV[p].w : Math.floor(PROV[p].w/2)) : 0), 0); }
  function soldiersOf(pid){ return PIDS.reduce((s, p) => s + cvAt(p, pid), 0); }
  function greatestAdjacent(p, exclude){
    let best = [], bv = 0;
    for (const pl of G.players) {
      if (!pl.alive || pl.id === exclude) continue;
      let m = 0; for (const a of PROV[p].adj) m = Math.max(m, power(a, pl.id, false));
      if (m > bv) { bv = m; best = [pl.id]; } else if (m === bv && m > 0) best.push(pl.id);
    }
    return best.length ? pick(best) : null;
  }
  function addFort(p, pid, cv){ const v = G.prov[p]; v.forts[pid] = Math.min(30, (v.forts[pid] || 0) + cv); }

  // ----- 中立勢力 -----
  // 中立勢力の札に通し番号をつけて区別する（例：中小5-01）
  function neuLabel(n){ if (!n.no) n.no = (G.neuSeq = (G.neuSeq || 0) + 1); const k = (n.xian ? "キリシタン" : "") + ({ N: "中小", P: "土一揆", R: "国一揆", I: "一向" }[n.type] || "中小"); return `${k}${n.cv}-${String(n.no).padStart(2, "0")}`; }
  function pushNeutral(p, n){
    // 国ごとの合計を上限までにする（超えたぶんは現れない）
    if (S.neutralCap > 0) { const tot = G.prov[p].neutrals.reduce((s, x) => s + x.cv, 0); n.cv = Math.min(n.cv, S.neutralCap - tot); }
    if (n.cv <= 0) return false;
    G.prov[p].neutrals.push(n); return true;
  }
  function neutralCheck(p, mod, type, causer, noAllegiance, why){
    const inv = hIn(causer) || humanHere(p);
    const r0 = d6();
    const row = Math.min(8, Math.max(1, r0 + (mod || 0)));
    const res = NEUTRAL[row][wealthCol(PROV[p].w)];
    const v = G.prov[p]; v.checked = true;
    const TN = ({N:"中立勢力",P:"土一揆",R:"国一揆",I:"一向一揆"})[type || "N"];
    hj(inv, `${PROV[p].ja}の${TN}の判定${why ? "（" + why + "）" : ""}：サイコロ${r0}${mod ? "+" + mod : ""}（石高${PROV[p].w}） → ${res.length ? res.join("・") + "が出る" : "何も出ない"}`);
    if (!res.length) return [];
    const made = [];
    if (type === "P" && !noAllegiance) {   // 土一揆：まとめて1回
      const ra = d6(); const to = ra === 6 ? greatestAdjacent(p, causer) : null;
      hj(inv || hIn(to), `${PROV[p].ja}の土一揆が味方するかの判定：サイコロ${ra}（6で、となりのいちばん強い家に味方） → ${to !== null ? pn(to) + "に味方" : "中立のまま"}`);
      if (to !== null) { addFort(p, to, res.reduce((a,b)=>a+b,0)); log(`${PROV[p].ja}の土一揆（${res.join("・")}）が${pn(to)}に味方した`, "neutral"); return []; }
    }
    if (type === "R" && !noAllegiance) {   // 国一揆：必ず味方
      const to = greatestAdjacent(p, causer);
      if (to !== null) { addFort(p, to, res.reduce((a,b)=>a+b,0)); log(`${PROV[p].ja}の国一揆（${res.join("・")}）が${pn(to)}に味方した`, "neutral"); return []; }
    }
    for (const cv of res) {
      const ra = type === "N" && !noAllegiance ? d6() : 0;
      if (ra) hj(inv, `${PROV[p].ja}の中立勢力（${cv}）が味方するかの判定：サイコロ${ra}（6で、となりのいちばん強い家に味方）${ra === 6 ? "" : " → 中立のまま"}`);
      if (ra === 6) {
        const to = greatestAdjacent(p, causer);
        hj(inv || hIn(to), `→ ${to !== null ? pn(to) + "に味方" : "中立のまま"}`);
        if (to !== null) { addFort(p, to, cv); log(`${PROV[p].ja}に現れた小勢力（${cv}）が${pn(to)}に味方した`, "neutral"); continue; }
      }
      const n = { cv, type: type || "N", iso: false }; if (pushNeutral(p, n)) made.push(n);
    }
    if (made.length) log(`${PROV[p].ja}に${({N:"小勢力",P:"土一揆",R:"国一揆",I:"一向一揆"})[type||"N"]}（${made.map(n=>n.cv).join("・")}）が現れた`, "neutral");
    return made;
  }

  // ----- 大名の死・跡継ぎ -----
  function placeable(pid){ return PIDS.filter(p => inZoc(p, pid) || cvAt(p, pid) > 0 || fortAt(p, pid) > 0); }
  // 降伏勧告：国を持たない大名へ。受け入れると、大名は相手の家臣に、家臣・兵・城も相手のものになる
  function totalPower(pid){ let t = 0; for (const p of PIDS) t += cvAt(p, pid) + fortAt(p, pid); for (const g of gensOf(pid)) t += g.c; return t; }
  function* surrenderPhase(order, humanOnly){
    for (const tid of (humanOnly ? [] : order)) {
      const tp = G.players[tid]; if (!tp.alive || (!S.ally2 && zocList(tid).length)) continue;
      const near = new Set(); for (const p of PIDS) if (hasPower(p, tid) || (S.ally2 && inZoc(p, tid))) { near.add(p); PROV[p].adj.forEach(a => near.add(a)); }
      const mine = totalPower(tid), tg = gensOf(tid);
      const addSal = tg.reduce((s, g) => s + g.s, 0), addSol = soldiersOf(tid);
      const strong = q => S.ally2 ? (totalPower(q) >= mine * 10 || (fr(tid, q) >= SURR_FR && totalPower(q) >= mine * 2)) : totalPower(q) >= mine * (S.surr10 ? 10 : 2);
      const cands = order.filter(q => q !== tid && G.players[q].alive && !allied(q, tid) && [...near].some(p => hasPower(p, q) || G.prov[p].owner === q)
        && strong(q) && G.players[q].gens.length + tg.length <= S.maxGens
        && G.players[q].funds >= reserveNeed(q) + addSal + addSol
        && salTotal(q) + addSal <= salCap(q));
      if (!cands.length) continue;
      const q = cands.sort((a, b) => prestige(b) - prestige(a) || totalPower(b) - totalPower(a))[0];
      const qp = G.players[q];
      if (isH(q) && !(yield* yn("降伏を勧める", `${tp.name}（勢力${mine}）に降伏を勧めますか。受け入れれば、武将${tg.length}人と兵${addSol}があなたの家に加わります（給料が${addSal}ふえます）。`, "勧める", "勧めない"))) continue;
      if (tid === S.human ? !(yield { type: "surrender", from: q, fromName: qp.name, mine: totalPower(tid), theirs: totalPower(q) }) : rnd() >= S.surrenderAccept) { log(`${qp.name}が${tp.name}に降伏を勧めたが、断られた`, "minor"); continue; }
      takeSurrender(tid, q);
    }
    // あなたから降伏を勧める：となりの家で、勢力があなたの半分以下の家へ。受け入れる確率は surrenderAccept
    const h = S.human;
    while (S.hSurr && HU() && G.players[h] && G.players[h].alive) {
      const me = totalPower(h), nh = new Set(neighborsOf(h));
      const cs = order.filter(t => t !== h && G.players[t].alive && nh.has(t) && !allied(t, h) && (S.ally2 ? (totalPower(t) * 10 <= me || (fr(t, h) >= SURR_FR && totalPower(t) * 2 <= me)) : totalPower(t) * (S.surr10 ? 10 : 2) <= me) && G.players[h].gens.length + gensOf(t).length <= S.maxGens);
      if (!cs.length) break;
      const lab = t => { const tg = gensOf(t); return `${pn(t)}（勢力${totalPower(t)}・国${zocList(t).length}・武将${tg.length}人・兵${soldiersOf(t)}・給料が${tg.reduce((s, g) => s + g.s, 0)}ふえる）`; };
      const i = yield* pickOne("降伏を勧める", `${S.ally2 ? "勢力があなた（" + me + "）の10分の1以下か、あなたと仲のよい" : "勢力があなた（" + me + "）の" + (S.surr10 ? "10分の1" : "半分") + "以下の、"}となりの家に降伏を勧められます。受け入れれば、武将・兵・城があなたの家に加わります。受け入れる確率は${Math.round(S.surrenderAccept * 100)}%です。`, cs.map(lab), "勧めない");
      if (i < 0) break;
      const t = cs[i], r = rnd();
      hj(true, `降伏の勧めの判定：${pn(t)} → ${r < S.surrenderAccept ? "受け入れた" : "断った"}（受け入れる確率${Math.round(S.surrenderAccept * 100)}%）`);
      if (r < S.surrenderAccept) takeSurrender(t, h); else log(`${pn(h)}が${pn(t)}に降伏を勧めたが、断られた`, "minor");
      yield* showNow();
    }
  }
  function takeSurrender(tid, q){
    { const tp = G.players[tid], qp = G.players[q], tg = gensOf(tid);
      const dm = daimyo(tid);
      for (const g of tg) { g.owner = q; g.role = "vassal"; g.free = false; g.raise = 0; qp.gens.push(g.id); serve(g, q, `主家の${tp.name}が降伏して加わった`); }
      (qp.events || (qp.events = [])).push({ y: G.year, t: `${tp.name}が降伏し、家臣になった` });
      tp.gens = [];
      for (const p of PIDS) {
        const v = G.prov[p];
        if (v.forts[tid]) { addFort(p, q, v.forts[tid]); delete v.forts[tid]; }
        const u = v.units[tid]; if (u) { U(p, q).cv += u.cv; delete v.units[tid]; }
        delete v.scheme[tid]; delete v.enc[tid];
        if (S.hSurr && v.owner === tid) v.owner = q;   // 国を持ったまま降伏した家の国は、受け入れた家のものになる
      }
      tp.alive = false; tp.outYear = G.year; tp.outWhy = `${qp.name}に降伏`;
      G.alliances = G.alliances.filter(a => a.a !== tid && a.b !== tid);
      if (S.hSurr) {
        // 降伏した大名は切腹。家臣は、大名が代わったときと同じく謀反の判定をする（新しい主の威信＋忠誠）
        log(`${tp.name}は${qp.name}に降伏した。${dm ? gname(dm) + "は切腹した" : ""}`, "fall");
        if (dm) removeGen(dm, "降伏して切腹した");
        treacheryChecks(q, tg.filter(g => g !== dm && G.gens[g.id]), null, `主家の${tp.name}が${qp.name}に降伏したため`);
      } else
      log(`${tp.name}は${qp.name}に降伏した。${dm ? gname(dm) : "大名"}は${qp.name}の家臣になった`, "fall");
    }
  }
  function eliminate(pid, why){
    const pl = G.players[pid]; if (!pl.alive) return;
    pl.alive = false; pl.outYear = G.year; pl.outWhy = `滅亡（${why}）`;
    for (const g of gensOf(pid)) removeGen(g, "主家が滅んだ");
    for (const p of PIDS) { const v = G.prov[p]; delete v.units[pid]; delete v.forts[pid]; delete v.scheme[pid]; if (v.owner === pid) { v.owner = null; v.ctl = null; } delete v.enc[pid]; }
    G.alliances = G.alliances.filter(a => a.a !== pid && a.b !== pid);
    log(`${pl.name}は滅亡した（${why}）`, "fall");
  }
  function killGeneral(g, why, allowFake){
    if (!G.gens[g.id]) return;
    const pl = G.players[g.owner];
    if (g.sp === "yamanaka" && G.battling) {
      const where = PIDS.filter(p => p !== g.loc && (inZoc(p, g.owner) || (fortAt(p, g.owner) > 0 && !Object.values(G.prov[p].enc).some(e => e.by !== g.owner))) && enemyFreeIn(p, g.owner).length === 0);
      if (where.length) { g.loc = where[0]; g.holed = false; log(`${pl.name}の山中鹿之助は戦で死なず、${PROV[where[0]].ja}に戻った`, "minor"); return; }
    }
    if (allowFake !== false) {
      const k = pl.hand.indexOf("23");
      if (k >= 0 && (g.role === "daimyo" || pl.hand.length >= 3)) {
        const where = placeable(g.owner).filter(p => p !== g.loc && enemyFreeIn(p, g.owner).length === 0);
        if (where.length) { pl.hand.splice(k, 1); G.discard.push("23"); g.loc = pick(where); g.holed = false; log(`${pl.name}の${gname(g)}は影武者で死をまぬがれた`, "card"); return; }
      }
    }
    const wasDaimyo = g.role === "daimyo";
    if (wasDaimyo && S.ally2) frHalf(g.owner);
    removeGen(g, why);
    log(`${pl.name}の${wasDaimyo ? "大名" : "家臣"}${gname(g)}が${why}`, wasDaimyo ? "death" : "minor");
    if (wasDaimyo) { if (isH(pl.id) && pl.alive) G.humanHeir = true; else newDaimyo(pl.id, null); }
  }
  function* heirCheck(){ yield* showJudge(); if (G.humanHeir && isH(S.human)) { G.humanHeir = false; yield* humanNewDaimyo(S.human); yield* showJudge(); } }
  function* humanNewDaimyo(pid){
    const pl = G.players[pid]; if (!pl.alive || daimyo(pid)) return;
    if (pl.heir && G.gens[pl.heir] && G.gens[pl.heir].owner === pid && !G.gens[pl.heir].nodaimyo) { newDaimyo(pid, null); return; }
    pl.heir = null;
    const where = placeable(pid);
    const lab = c => { const t = DATA.gens[c]; return `${t.ja.replace(" ", "")}（戦闘${t.c}・内政${t.d}・威信${t.p}）`; };
    const cands = [];
    for (let i = 0; i < 5; i++) {
      const c = drawFor(pid); if (c === null) break;
      if (DATA.gens[c].nodaimyo) { returnChit(c); continue; }
      cands.push(c);
      if (cands.length >= 5) break;
      if (!(yield* yn("跡継ぎを選ぶ", `大名がいなくなりました。跡継ぎの候補を袋から引きます（5枚まで）。今の候補：${cands.map(lab).join("、")}。もう1枚引きますか。選ばれなかった候補は、新しい大名が処刑の判定をし、失敗すると謀反します。`, "もう1枚引く", "ここでやめる"))) break;
    }
    if (!cands.length) { eliminate(pid, "跡継ぎがいない"); return; }
    if (!where.length) { cands.forEach(returnChit); eliminate(pid, "跡継ぎを置く国がない"); return; }
    const k = yield* pickOne("跡継ぎを選ぶ", "新しい大名にする武将を選んでください。", cands.map(lab));
    const loc = where[yield* pickOne("大名を置く国", "新しい大名を置く国を選んでください。", where.map(p => `${PROV[p].ja}（兵${cvAt(p, pid)}・城${fortAt(p, pid)}${enemyFreeIn(p, pid).length ? "・敵がいる" : ""}）`))];
    const c0 = cands.splice(k, 1)[0];
    const heir = makeGen(c0, pid, "daimyo"); pl.gens.push(heir.id); heir.loc = loc; if (fortAt(loc, pid) && enemyFreeIn(loc, pid).length) heir.holed = true;
    pl.christian = false;
    log(`${pl.name}の跡を${gname(heir)}が継いだ`, "death"); setName(pid);
    for (const c of cands) {
      const rx = DATA.gens[c].sword || heir.sword ? 0 : d6();
      hj(true, `跡継ぎの候補${DATA.gens[c].ja.replace(" ", "")}の処刑の判定：${DATA.gens[c].sword ? "剣豪なので処刑できない" : heir.sword ? "剣豪の大名なので必ず処刑" : "サイコロ" + rx + "（大名の戦闘" + heir.c + "以下で処刑）"} → ${DATA.gens[c].sword ? "謀反" : (heir.sword || rx <= heir.c) ? "処刑" : "謀反"}`);
      if (DATA.gens[c].sword ? false : (heir.sword || rx <= heir.c)) { log(`${gname(heir)}が跡継ぎの候補${DATA.gens[c].ja.replace(" ", "")}を処刑した`, "treach"); if (!DATA.gens[c].real && S.namelessReturn) returnChit(c); continue; }
      const g = makeGen(c, pid, "vassal"); pl.gens.push(g.id); g.loc = heir.loc;
      log(`跡継ぎの候補${gname(g)}は処刑をまぬがれ、謀反した`, "treach");
      independence([g], heir.loc, true, null);
    }
    treacheryChecks(pid, gensOf(pid).filter(g => g.role === "vassal"), null, `${pn(pid)}の大名が死に、新しい大名が跡を継いだため`);
  }
  function chitScore(i){ const t = DATA.gens[i]; return t.c + t.d + t.p; }
  function newDaimyo(pid, chosen){
    const pl = G.players[pid]; if (!pl.alive) return;
    const where = placeable(pid);
    let heir = chosen;
    // 世継ぎ（カード45）が決まっていれば、その武将が継ぎ、家臣の謀反の判定はしない
    let byHeir = false;
    if (!heir && pl.heir && G.gens[pl.heir] && G.gens[pl.heir].owner === pid && !G.gens[pl.heir].nodaimyo) { heir = G.gens[pl.heir]; byHeir = true; }
    pl.heir = null;
    const cands = [];
    if (!heir) {
      // 跡継ぎ：袋から最大5枚。よい札（能力の合計7以上）が出たらやめる。3枚まで
      for (let i = 0; i < 5; i++) { const c = drawFor(pid); if (c === null) break; if (DATA.gens[c].nodaimyo) { returnChit(c); continue; } cands.push(c); if (chitScore(c) >= 7 || cands.length >= 3) break; }
      if (!cands.length) { eliminate(pid, "跡継ぎがいない"); return; }
      cands.sort((a, b) => chitScore(b) - chitScore(a));
    }
    if (!where.length) { cands.forEach(returnChit); eliminate(pid, "跡継ぎを置く国がない"); return; }
    let loc = where.slice().sort((a, b) => (fortAt(b, pid) + cvAt(b, pid)) - (fortAt(a, pid) + cvAt(a, pid)))[0];
    if (!heir) { heir = makeGen(cands.shift(), pid, "daimyo"); pl.gens.push(heir.id); heir.loc = loc; if (fortAt(loc, pid) && enemyFreeIn(loc, pid).length) heir.holed = true; }
    else { heir.role = "daimyo"; heir.raise = 0; becomeDaimyo(heir); }
    pl.christian = false;
    log(`${pl.name}の跡を${gname(heir)}が継いだ`, "death"); setName(pid);
    // ほかの候補は処刑の判定
    for (const c of cands) {
      if (DATA.gens[c].sword ? false : (heir.sword || d6() <= heir.c)) { if (!DATA.gens[c].real && S.namelessReturn) returnChit(c); continue; }
      const g = makeGen(c, pid, "vassal"); pl.gens.push(g.id); g.loc = heir.loc;
      independence([g], heir.loc, true, null);
    }
    // 家臣は新しい大名へ謀反の判定（世継ぎが継いだときはしない）
    if (!byHeir) treacheryChecks(pid, gensOf(pid).filter(g => g.role === "vassal"), null, `${pn(pid)}の大名が代わったため`);
  }

  // ----- 謀反 -----
  function treacheryValue(g){ return prestige(g.owner) + loyalty(g); }
  function failsCheck(g, why){
    const inv = hIn(g.owner);
    if (isLoyal(g)) { hj(inv, `謀反の判定${why ? "（" + why + "）" : ""}：${gname(g)}は${g.loyal ? "はじめの家臣" : "裏切らない家臣"}なので、けっして謀反しない`); return false; }
    if (g.sp === "jouki") { hj(inv, `謀反の判定${why ? "（" + why + "）" : ""}：${gname(g)}は謀反しない（特別な武将）`); return false; }
    const v = treacheryValue(g);
    if (v >= 6) { hj(inv, `謀反の判定${why ? "（" + why + "）" : ""}：${gname(g)}（値${v}）→ 6以上なので謀反しない`); return false; }
    if (v <= 0) { hj(inv, `謀反の判定${why ? "（" + why + "）" : ""}：${gname(g)}（値${v}）→ 0以下なので必ず謀反`); return true; }
    const r = d6(); hj(inv, `謀反の判定${why ? "（" + why + "）" : ""}：${gname(g)}（値${v}：威信${prestige(g.owner)}＋忠誠${loyalty(g)}）サイコロ${r} → ${r > v ? "謀反する" : "謀反しない"}`);
    return r > v;
  }
  function treacheryChecks(pid, list, autoList, why){
    const traitors = list.filter(g => G.gens[g.id] && g.role === "vassal" && failsCheck(g, why));
    if (autoList) for (const g of autoList) if (!traitors.includes(g)) traitors.push(g);
    if (traitors.length) commitTreachery(pid, traitors, null);
  }
  function commitTreachery(pid, traitors, byPlayer){
    const pl = G.players[pid];
    // はじめの家臣（あなたの4人）は、どんなときも裏切らない
    traitors = traitors.filter(g => { if (!isLoyal(g)) return true; hj(hIn(pid), `${gname(g)}は${g.loyal ? "はじめの家臣" : "裏切らない家臣"}なので、裏切らない`); return false; });
    if (!traitors.length) return;
    for (const g of traitors) { g.traitor = true; g.wasTraitor = true; }
    // 処刑の判定（同じ国に謀反していない味方の武将がいれば）
    const remaining = [];
    for (const g of traitors) {
      if (!G.gens[g.id]) continue;
      const loyal = gensAt(pid, g.loc).filter(x => !x.traitor);
      if (loyal.length) {
        const ex = loyal.find(x => x.sword) || loyal.reduce((a, b) => a.c >= b.c ? a : b);
        if (execCheck(ex, g)) { log(`${pl.name}の家臣${gname(g)}が謀反、${gname(ex)}に討たれた`, "treach"); removeGen(g, "謀反して討たれた"); continue; }
      }
      remaining.push(g);
    }
    // 特別な武将の謀反
    for (const g of remaining.slice()) {
      if (!G.gens[g.id]) { remaining.splice(remaining.indexOf(g), 1); continue; }
      if (g.sp === "magoichi") { remaining.splice(remaining.indexOf(g), 1); log(`${pl.name}の雇い兵${gname(g)}が離れ、紀伊に帰った`, "treach"); removeGen(g, "紀伊に帰った"); returnChit(g.idx); continue; }
      if (g.shogun) {
        remaining.splice(remaining.indexOf(g), 1);
        const at = (G.prov.Yamashiro && (G.prov.Yamashiro.owner === null || G.prov.Yamashiro.owner === pid)) ? "Yamashiro" : PIDS.slice().sort((a, b) => incomeOf(b) - incomeOf(a))[0];
        removeGen(g, "謀反して独立した"); pushNeutral(at, { cv: 5, type: "N", iso: false });
        log(`${pl.name}のもとの${gname(g)}が謀反し、${PROV[at].ja}で独立した`, "treach"); continue;
      }
      if (g.sp === "goemon" || g.sp === "rikyu" || g.sp === "merchant" || g.sp === "kyouno") {
        remaining.splice(remaining.indexOf(g), 1);
        const ra = d6(); const to = ra === 6 ? greatestAdjacent(g.loc, pid) : null;
        hj(hIn(pid, to), `${gname(g)}の寝返りの判定（${pn(pid)}から謀反したため）：サイコロ${ra}（6で、となりのいちばん強い家へ） → ${to !== null && to !== undefined ? pn(to) + "へ" : "去る"}`);
        if (to !== null && to !== undefined && G.players[to] && G.players[to].alive && G.players[to].gens.length < S.maxGens) {
          const q = G.players[to]; pl.gens = pl.gens.filter(x => x !== g.id); g.owner = to; q.gens.push(g.id); const z = zocList(to); if (z.length) g.loc = z[0]; serve(g, to, `${pl.name}から寝返って加わった`);
          log(`${pl.name}の${gname(g)}が${q.name}に寝返った`, "treach");
        } else { log(`${pl.name}の${gname(g)}が去った`, "treach"); removeGen(g, "主家を去った"); }
      }
    }
    // 独立
    const byLoc = {};
    for (const g of remaining) (byLoc[g.loc] = byLoc[g.loc] || []).push(g);
    const used = new Set();
    for (const loc in byLoc) independence(byLoc[loc], loc, false, byPlayer, used);
    for (const g of traitors) if (G.gens[g.id]) g.traitor = false;
  }
  function independence(list, loc, forced, byPlayer, used){
    used = used || new Set();
    const pid = list[0].owner, pl = G.players[pid];
    const loyalHere = gensAt(pid, loc).filter(x => !list.includes(x));
    const zoc = zocList(pid).filter(p => !used.has(p));
    const byIncome = arr => arr.sort((a, b) => incomeOf(b) - incomeOf(a) || (rnd() - 0.5));
    let groupsList = [];
    if (!loyalHere.length && inZoc(loc, pid) && !forced) { groupsList.push({ gens: list, at: loc, takeHere: true }); }
    else {
      const free = byIncome(zoc.filter(p => p !== loc && gensAt(pid, p).filter(x => !list.includes(x)).length === 0));
      const outside = !inZoc(loc, pid) && !loyalHere.length;
      if (!free.length) { for (const g of list) { log(`${pl.name}の家臣${gname(g)}が謀反し、国を去った`, "treach"); removeGen(g, "謀反して去った"); } return; }
      let i = 0;
      for (const g of list) {
        const at = free[Math.min(i, free.length - 1)]; i++;
        let grp = groupsList.find(x => x.at === at); if (!grp) { grp = { gens: [], at, takeHere: true, bring: outside ? loc : null }; groupsList.push(grp); }
        grp.gens.push(g);
      }
    }
    for (const grp of groupsList) {
      used.add(grp.at);
      let cv = 0, fort = 0;
      if (grp.bring) { cv += cvAt(grp.bring, pid); delete G.prov[grp.bring].units[pid]; }
      if (grp.takeHere) { cv += cvAt(grp.at, pid); fort += fortAt(grp.at, pid); delete G.prov[grp.at].units[pid]; delete G.prov[grp.at].forts[pid]; }
      // 寝返り先
      let to = null;
      if (byPlayer !== null && byPlayer !== undefined) to = byPlayer;
      else { const ra = d6(); if (ra === 6) to = greatestAdjacent(grp.at, pid); hj(hIn(pid, to), `謀反した${grp.gens.map(gname).join("・")}の寝返りの判定（${pn(pid)}から謀反したため）：サイコロ${ra}（6で、となりのいちばん強い家へ） → ${to !== null && to !== undefined ? pn(to) + "へ" : "独立する"}`); }
      const names = grp.gens.map(gname).join("・");
      if (to !== null && to !== undefined && G.players[to].alive) {
        const q = G.players[to];
        const room = S.maxGens - q.gens.length;
        const join = grp.gens.slice(0, Math.max(0, room)), refuse = grp.gens.slice(Math.max(0, room));
        for (const g of join) { pl.gens = pl.gens.filter(x => x !== g.id); g.owner = to; g.role = "vassal"; q.gens.push(g.id); g.loc = grp.at; g.holed = false; serve(g, to, `${pl.name}から寝返って加わった`); }
        if (join.length) { if (cv) U(grp.at, to).cv += cv; if (fort) addFort(grp.at, to, fort); log(`${pl.name}の家臣${names}が謀反し、${q.name}に寝返った`, "treach"); }
        if (refuse.length) { const dm = daimyo(to); if (dm) { dm.pmod -= 1; presDown(to, 1); } for (const g of refuse) toNeutral(g, grp.at, 0, 0); log(`${q.name}は武将がいっぱいで寝返りを断った（威信-1）`, "treach"); }
      } else {
        const total = grp.gens.reduce((s, g) => s + Math.max(0, g.c), 0) + cv + fort;
        for (const g of grp.gens) removeGen(g, "謀反して独立した");
        const ncv = Math.min(30, r5up(Math.max(total, 1)));
        pushNeutral(grp.at, { cv: ncv, type: "N", iso: false });
        log(`${pl.name}の家臣${names}が謀反し、${PROV[grp.at].ja}で独立した（中立${ncv}）`, "treach");
      }
    }
  }
  function toNeutral(g, at, cv, fort){ const total = Math.max(0, g.c) + cv + fort; removeGen(g, "独立して小勢力になった"); pushNeutral(at, { cv: Math.min(30, r5up(Math.max(1, total))), type: "N", iso: false }); }

  // ----- 破産 -----
  function bankrupt(pid, why){ const pl = G.players[pid]; pl.penalty -= 3; presDown(pid, 3); pl.bankruptcies++; log(`${pl.name}が破産した（${why}）。威信-3`, "money"); }
  function releaseSoldiers(p, pid, cv){
    const u = G.prov[p].units[pid]; if (!u) return;
    u.cv = Math.max(0, u.cv - cv); u.holed = Math.min(u.holed, u.cv);
    unrestAndRevolt(p, pid, `${pn(pid)}が${PROV[p].ja}の兵${cv}を手放したため`);
  }

  // ----- 不穏と一揆 -----
  function unrestAndRevolt(p, causer, why){
    const v = G.prov[p]; v.unrest = true;
    for (const n of v.neutrals) n.iso = false;
    return revoltCheck(p, causer, why);
  }
  function revoltCheck(p, causer, why){
    const v = G.prov[p]; const r = d6();
    hj(hIn(causer, v.owner), `${PROV[p].ja}の一揆の判定${why ? "（" + why + "）" : ""}：サイコロ${r}（1〜3なし・4〜5土一揆・6国一揆） → ${r <= 3 ? "何も起きない" : r === 6 ? "国一揆" : "土一揆"}`);
    if (r <= 3) return false;
    const type = r === 6 ? "R" : "P";
    v.unrest = false;
    // 和睦のカード（21/22）
    if (v.owner !== null) {
      const pl = G.players[v.owner], cid = type === "R" ? "21" : "22", k = pl.hand.indexOf(cid);
      if (k >= 0) { pl.hand.splice(k, 1); G.discard.push(cid); log(`${pl.name}は${CARD_NAME[cid]}で${PROV[p].ja}の一揆をおさめた`, "card"); return true; }
    }
    const made = neutralCheck(p, type === "R" ? 1 : 0, type, causer, false, `${PROV[p].ja}で一揆が起きたため`);
    // 18-6-3：キリスト教の国の一揆から出た中立勢力は、キリシタンの中立勢力になる
    if (S.xian && v.christian && made.length) { for (const n of made) n.xian = true; log(`${PROV[p].ja}に現れた一揆はキリシタンの中立勢力になった`, "neutral"); xianJoin(); }
    return true;
  }

  // ================= セットアップ（シナリオ21） =================
  // 66色：22の色相 × 3つの濃さ。となりの国の大名どうしは、なるべくちがう色になるように配る
  const TONES = [[85, 36], [80, 52], [65, 67]];
  const PALETTE = [];
  for (const [sat, lig] of TONES) for (let k = 0; k < 22; k++) PALETTE.push({ h: k * 360 / 22 + (lig > 60 ? 8 : 0), s: sat, l: lig });
  const rgbOf = c => { const s = c.s / 100, l = c.l / 100, a = s * Math.min(l, 1 - l); const f = n => { const k = (n + c.h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
  const cdist = (a, b) => { const x = rgbOf(a), y = rgbOf(b); const dr = x[0] - y[0], dg = x[1] - y[1], db = x[2] - y[2]; return Math.sqrt(2 * dr * dr + 4 * dg * dg + 3 * db * db); };
  const COLORS = [];
  {
    const left = PALETTE.slice(); shuffle(left);
    const given = {};
    LANDP.forEach((p, i) => {
      const near = new Set(); for (const a of PROV[p].adj) { near.add(a); for (const b of PROV[a].adj) near.add(b); }
      const used = [...near].filter(q => given[q]).map(q => given[q]);
      let best = 0, bd = -1;
      left.forEach((c, j) => { const d = used.length ? Math.min(...used.map(u => cdist(c, u))) : 999; if (d > bd) { bd = d; best = j; } });
      const c = left.splice(best, 1)[0]; given[p] = c;
      COLORS[i] = `hsl(${Math.round(c.h)},${c.s}%,${c.l}%)`;
    });
  }
  const hasH = v => v !== null && v !== undefined && v !== "";
  const startFortOf = pid => isH(pid) && hasH(S.hStartFort) ? +S.hStartFort : S.startFort;
  const startBuy = (pid, hw) => { const v = isH(pid) && hasH(S.hStartSoldiers) ? S.hStartSoldiers : S.startSoldiers; return v === "wealth" ? hw : +v || 0; };
  function* setupG(){
    if (CAMP) { yield* campSetup(); return; }
    G.year = 0;
    LANDP.forEach((p, i) => {
      const pl = { id: i, home: p, name: PROV[p].ja + "勢", color: COLORS[i], funds: isH(i) && S.hStartFunds !== null && S.hStartFunds !== undefined ? S.hStartFunds : S.startFunds, alive: true, gens: [], penalty: 0, hand: [], taxCards: [], christian: false, bankruptcies: 0, outYear: null, punish: 0, style: rnd() < 0.5 ? "A" : "B" };
      G.players.push(pl);
    });
    // 2. 順番を決める
    const so = shuffle(G.players.map(p => p.id));
    G.order = so;
    log(`はじめの順番：${so.map((p, i) => `${i + 1}.${G.players[p].name}`).join(" ")}`, "order");
    // オプション：尾張は織田信長と明智光秀。2人の札は、ほかの家が引かないように先に抜く
    const odaChit = n => DATA.gens.findIndex(t => t.ja === n), ODA = odaChit("織田 信長"), AKECHI = odaChit("明智 光秀"), HASHIBA = odaChit("羽柴 秀吉"), TOYOTOMI = odaChit("豊臣 秀吉");
    // 織田信長で始める時は、ほかの織田の武将（信忠・信雄など）も袋から抜き、よその家に出さない
    if (S.oda) G.cup = G.cup.filter(c => c !== ODA && c !== TOYOTOMI && !DATA.gens[c].ja.startsWith("織田 "));
    // あなたの大名を好きな武将にする：その札（と同じ人の別の札）を先に袋から抜く
    let hDm = null;
    const samePerson = (i, k) => { const t = DATA.gens[k], u = DATA.gens[i]; return i === k || u.ja === t.ja || (t.succ !== undefined && (i === t.succ || u.succ === t.succ)) || u.succ === k; };
    if (S.hDaimyo !== null && S.hDaimyo !== undefined && DATA.gens[S.hDaimyo] && !(S.oda && S.human !== null && G.players[S.human] && G.players[S.human].home === "Owari")) {
      hDm = +S.hDaimyo;
      G.cup = G.cup.filter(c => !samePerson(c, hDm));
    }
    // 史実の大名：その国の大名を決めておき、札を袋から抜く（あなたが選んだ武将と、織田で始める尾張はのぞく）
    const histOf = {};
    if (S.histDaimyo) for (const pl of G.players) {
      if (S.oda && pl.home === "Owari") continue;
      if (isH(pl.id) && hDm !== null) continue;
      const k = DATA.gens.findIndex(t => t.ja === HIST_DAIMYO[pl.home]);
      if (k < 0 || !G.cup.includes(k)) continue;
      histOf[pl.id] = k; G.cup = G.cup.filter(c => !samePerson(c, k));
    }
    // 史実の家臣：先に袋から抜いておく（ほかの家が引かないように）
    const histV = {};
    if (S.histVassals) for (const pl of G.players) {
      if (histOf[pl.id] === undefined && !(S.oda && pl.home === "Owari")) continue;
      const names = (HIST_VASSALS[pl.home] || "").split(",").filter(Boolean).slice(0, 6);
      const ks = names.map(n => DATA.gens.findIndex(t => t.ja === n)).filter(k => k >= 0 && G.cup.includes(k));
      if (!ks.length) continue;
      histV[pl.id] = ks; for (const k of ks) G.cup = G.cup.filter(c => !samePerson(c, k));
    }
    // 史実の家臣を雇う。あなたは1人ずつ選べる（ことわった武将は袋に戻す）。AI は給料が国力の半分までに収まる分だけ。1人でも雇えば、ふつうのはじめの家臣は引かない
    function* hireHistV(pl){
      const ks = histV[pl.id]; if (!ks) return false;
      let take;
      if (isH(pl.id)) {
        const a = yield { type: "histv", free: S.histFree ? 1 : 0, rows: ks.map(c => { const t = DATA.gens[c]; return { c, name: t.ja.replace(" ", ""), cv: t.c, d: t.d, p: t.p, l: t.l, s: S.histFree ? 0 : t.s }; }) };
        take = (Array.isArray(a) ? a : ks).filter(c => ks.includes(c));
      } else {
        take = []; let sal = 0;
        for (const c of ks) { const t = DATA.gens[c]; const pay = S.histFree ? 0 : Math.max(0, t.s); if (sal + pay <= PROV[pl.home].w * S.ai.salaryShare) { take.push(c); sal += pay; } }
      }
      take = take.slice(0, Math.max(0, S.maxGens - pl.gens.length));
      for (const c of ks) if (!take.includes(c)) { returnChit(c); if (isH(pl.id)) drawLog(pl, DATA.gens[c], "ことわった（史実の家臣）"); }
      for (const c of take) { const v = makeGen(c, pl.id, "vassal"); v.free = !!S.histFree; pl.gens.push(v.id); v.loc = pl.home; if (isH(pl.id)) drawLog(pl, DATA.gens[c], `家臣にした（史実の家臣${S.histFree ? "・給料0" : ""}）`); }
      return take.length > 0;
    }
    // 3. 大名を決める（順番に、札を2枚引いて1枚えらぶ）
    const lab = c => { const t = DATA.gens[c]; return `${t.ja.replace(" ", "")}（戦闘${t.c}・内政${t.d}・威信${t.p}）`; };
    for (const pid of so) {
      const pl = G.players[pid];
      if (S.oda && pl.home === "Owari") { const dm = makeGen(ODA, pl.id, "daimyo"); pl.gens.push(dm.id); dm.loc = pl.home; setName(pl.id); continue; }
      if (histOf[pid] !== undefined) { const dm = makeGen(histOf[pid], pl.id, "daimyo"); pl.gens.push(dm.id); dm.loc = pl.home; setName(pl.id); if (isH(pid)) log(`${pl.name}は${gname(dm)}を大名にした（史実の大名）`, "hire"); continue; }
      if (isH(pid) && hDm !== null) { const dm = makeGen(hDm, pl.id, "daimyo"); pl.gens.push(dm.id); dm.loc = pl.home; setName(pl.id); log(`${pl.name}は${gname(dm)}を大名にした`, "hire"); continue; }
      const draws = []; for (let i = 0; i < S.daimyoDraw; i++) { const c = drawFor(pid); if (c !== null) draws.push(c); }
      let k = 0;
      if (isH(pid)) k = yield* pickOne("大名を決める", `あなたは${so.indexOf(pid) + 1}番目です。袋から${draws.length}枚引きました。大名にする武将を選んでください（選ばなかった札は袋に戻します）。`, draws.map(lab));
      else { draws.sort((a, b) => chitScore(b) - chitScore(a)); k = 0; }
      const dm = makeGen(draws.splice(k, 1)[0], pl.id, "daimyo"); pl.gens.push(dm.id); dm.loc = pl.home; setName(pl.id);
      draws.forEach(returnChit);
      if (isH(pid)) log(`${pl.name}は${gname(dm)}を大名にした`, "hire");
    }
    // あなたのはじめの家臣：袋からランダムに4人引き、そこから2人を選ぶ（選ばなかった札は袋に戻す）
    function* humanVassals(pl){
      if (S.ally2 && !S.start4 && !S.hPick2) {
        for (let i = 0; i < S.startVassals; i++) { const c = drawFor(pl.id); if (c !== null) { const v = makeGen(c, pl.id, "vassal"); v.free = S.freeVassal; pl.gens.push(v.id); v.loc = pl.home; drawLog(pl, DATA.gens[c], "家臣にした（はじめの家臣）"); } }
        return;
      }
      if (S.start4) {
        const lab = c => { const t = DATA.gens[c]; return `${t.ja.replace(" ", "")}（戦闘${t.c}・内政${t.d}・威信${t.p}・忠誠${t.l}・給料${t.s}）`; };
        let draws, chosen = [];
        if (S.start22) {
          const kind = t => t.sp === "kyouno" || t.sp === "kennyo" ? "本願寺" : t.sp === "amakusa" ? "天草" : t.sp === "merchant" ? "商人" : (t.sword && t.sp !== "shogun") ? "剣豪" : "";
          const pool = [...new Set(G.cup)].filter(c => kind(DATA.gens[c]));
          const aside = []; const rand = [];
          for (let k = 0; rand.length < 4 && k < 200; k++) { const c = drawFor(pl.id); if (c === null) break; if (kind(DATA.gens[c])) aside.push(c); else rand.push(c); }
          aside.forEach(returnChit);
          const row = c => { const t = DATA.gens[c]; return { c, name: t.ja.replace(" ", ""), kind: kind(t), cv: t.c, d: t.d, p: t.p, l: t.l, s: t.s }; };
          const nR = Math.min(2, rand.length), nS = Math.min(4 - nR, pool.length);
          const a = yield { type: "start22", rand: rand.map(row), sp: pool.map(row), nR, nS };
          let pr = (a && Array.isArray(a.r) ? a.r : []).filter(c => rand.includes(c)); pr = [...new Set(pr)].slice(0, nR);
          for (const c of rand) if (pr.length < nR && !pr.includes(c)) pr.push(c);
          let ps = (a && Array.isArray(a.s) ? a.s : []).filter(c => pool.includes(c)); ps = [...new Set(ps)].slice(0, nS);
          for (const c of pool) if (ps.length < nS && !ps.includes(c)) ps.push(c);
          for (const c of ps) { const i = G.cup.indexOf(c); if (i >= 0) G.cup.splice(i, 1); }
          rand.filter(c => !pr.includes(c)).forEach(returnChit);
          for (const c of pr.concat(ps)) { const v = makeGen(c, pl.id, "vassal"); v.free = DATA.gens[c].sp !== "merchant"; v.loyal = true; pl.gens.push(v.id); v.loc = pl.home; drawLog(pl, DATA.gens[c], "家臣にした（はじめの家臣・給料0・裏切らない）"); }
          return;
        }
        // 別枠：本願寺（教如・顕如）・天草四郎・商人・剣豪（足利義輝は入れない）から、袋に残っている武将を好きに選ぶ
        if (S.pick4) {
          const kind = t => t.sp === "kyouno" || t.sp === "kennyo" ? "本願寺" : t.sp === "amakusa" ? "天草" : t.sp === "merchant" ? "商人" : (t.sword && t.sp !== "shogun") ? "剣豪" : "";
          const pool = [...new Set(G.cup)].filter(c => kind(DATA.gens[c]));
          if (pool.length) {
            const a = yield { type: "sp4", rows: pool.map(c => { const t = DATA.gens[c]; return { c, name: t.ja.replace(" ", ""), kind: kind(t), cv: t.c, d: t.d, p: t.p, l: t.l, s: t.s }; }) };
            chosen = (Array.isArray(a) ? a : []).filter(c => pool.includes(c)).slice(0, 4);
            for (const c of chosen) { const i = G.cup.indexOf(c); if (i >= 0) G.cup.splice(i, 1); }
          }
        }
        const need = 4 - chosen.length;
        while (true) {
          draws = []; for (let i = 0; i < need; i++) { const c = drawFor(pl.id); if (c !== null) draws.push(c); }
          if (!need) break;
          const all = chosen.concat(draws);
          const a = yield { type: "pick", title: "はじめの家臣", text: `${chosen.length ? "別枠で選んだ" + chosen.length + "人と、" : ""}袋から引いた${draws.length}人、あわせて${all.length}人をそのまま家臣にします。給料は0（商人は札のとおり）で、けっして裏切りません。袋から引いた${draws.length}人が気に入らなければ引き直せます（今の札は袋に戻します）。`, opts: ["この" + all.length + "人を家臣にする"], none: "引き直す", card: null,
            tab: { head: ["武将", "", "戦闘", "内政", "威信", "忠誠", "給料（札）"], rows: all.map(c => { const t = DATA.gens[c]; return [t.ja.replace(" ", ""), chosen.includes(c) ? "別枠" : "袋", t.c, t.d, t.p, t.l, t.s]; }) } };
          if (a === 0) break;
          draws.forEach(returnChit);
        }
        for (const c of chosen.concat(draws)) { const v = makeGen(c, pl.id, "vassal"); v.free = DATA.gens[c].sp !== "merchant"; v.loyal = true; pl.gens.push(v.id); v.loc = pl.home; drawLog(pl, DATA.gens[c], "家臣にした（はじめの家臣・給料0・裏切らない）"); }
        return;
      }
      const draws = []; for (let i = 0; i < 4; i++) { const c = drawFor(pl.id); if (c !== null) draws.push(c); }
      for (let n = 0; n < 2 && draws.length; n++) {
        const k = yield* pickOne("はじめの家臣", `袋から4人引きました。家臣にする武将を2人選んでください（${n + 1}人目）。選ばなかった札は袋に戻します。`, draws.map(c => { const t = DATA.gens[c]; return `${t.ja.replace(" ", "")}（戦闘${t.c}・内政${t.d}・威信${t.p}・忠誠${t.l}・給料${t.s}）`; }), n > 0 ? "これで終わり" : "");
        if (k < 0) break;
        const c = draws.splice(Math.max(0, k), 1)[0]; const v = makeGen(c, pl.id, "vassal"); v.free = true; pl.gens.push(v.id); v.loc = pl.home; drawLog(pl, DATA.gens[c], "家臣にした（はじめの家臣・給料0）");
      }
      draws.forEach(returnChit);
    }
    // 4. 城を置く  5. 武将と兵を置く（城のある国：本国）
    for (const pid of so) {
      const pl = G.players[pid];
      if (S.oda && pl.home === "Owari") {
        const hw = PROV[pl.home].w;
        if (startFortOf(pid) > 0) addFort(pl.home, pl.id, startFortOf(pid));
        // 明智光秀と羽柴秀吉は使わない。家臣はほかの家と同じく袋から引く
        if (yield* hireHistV(pl)) {}
        else if (isH(pid)) yield* humanVassals(pl);
        else for (let i = 0; i < S.startVassals; i++) { const c = drawFor(pl.id); if (c !== null) { const v = makeGen(c, pl.id, "vassal"); v.free = S.freeVassal; pl.gens.push(v.id); v.loc = pl.home; } }
        const buy = startBuy(pid, hw); if (buy > 0) U(pl.home, pl.id).cv += buy;
        continue;
      }
      const hw = PROV[pl.home].w;
      if (startFortOf(pid) > 0) addFort(pl.home, pl.id, startFortOf(pid));
      if (yield* hireHistV(pl)) {}
      else if (isH(pid)) yield* humanVassals(pl);
      else for (let i = 0; i < S.startVassals; i++) { const c = drawFor(pl.id); if (c !== null) { const g = makeGen(c, pl.id, "vassal"); g.free = S.freeVassal; pl.gens.push(g.id); g.loc = pl.home; } }
      const buy = startBuy(pid, hw); if (buy > 0) U(pl.home, pl.id).cv += buy;
      if (isH(pid)) log(`${pl.name}は${PROV[pl.home].ja}に城${startFortOf(pid)}・兵${buy}を置いた`);
    }
    // 6. 中小勢力の判定（城を置いた国）
    for (const pid of so) neutralCheck(G.players[pid].home, 0, "N", pid, false, "ゲームのはじめ：本国の中立勢力を決める");
    // 支配：城と兵の力が、中小勢力と他の大名の合計をこえれば支配（はじめの時点の地図）
    for (const p of PIDS) {
      const v = G.prov[p]; const pls = playersWithPower(p, true); if (!pls.length) continue;
      const pw = {}; for (const q of pls) pw[q] = power(p, q, true);
      const neu = neutralPower(p);
      for (const q of pls.slice().sort((a, b) => pw[b] - pw[a])) {
        const o = neu + pls.filter(r => r !== q).reduce((t, r) => t + pw[r], 0);
        if (pw[q] > o) { v.owner = q; v.ctl = pw[q] >= 5 * o && pw[q] >= 2 * PROV[p].w ? "C" : "P"; break; }
      }
    }
    // 山の向こうなども含め、最初の支配を決める
    G.deck = []; const counts = deckCounts(); for (const c in counts) for (let i = 0; i < counts[c]; i++) G.deck.push(c); shuffle(G.deck);
    // はじめのカード：順番どおりに1枚ずつ配る
    for (const pid of so) for (let i = 0; i < S.startCards; i++) yield* dealCard(pid);
    log(`66か国に1人ずつ大名を置いてはじまった（シナリオ21：軍資金${S.startFunds}）`, "year");
    snapshot();
    if (S.human !== null && S.human !== undefined) yield { type: "start" };
  }

  // ================= キャンペーン（ルールブックのシナリオ 11〜13：元のルール・自由配置。オプション） =================
  //  武将は 6 枚まで 1 枚ずつ引き、引いた数の半分以上（3 人まで）を雇い、その中から大名を選ぶ
  //  城 5 を 6 つ、順番に 1 つずつ置く（使う地域のどこでも。同じ国に重ねてよい）。兵 10・軍資金 30
  //  運命カードは 3 年目から 1 人 1 枚。山城を持つ家は勝利の石高に +20
  //  AI の城：ふつうは、だれもいない石高の高い国にまとめて置く。ときどき（4 回に 1 回）、中立勢力の出にくい石高の低い国を選び、となり合う国にまたがって置く
  function* campSetup(){
    const C = CAMP;
    G.year = 0;
    for (let i = 0; i < C.n; i++) G.players.push({ id: i, home: null, name: `${i + 1}番目の家`, color: COLORS[i % COLORS.length], funds: C.funds, alive: true, gens: [], penalty: 0, hand: [], taxCards: [], christian: false, bankruptcies: 0, outYear: null, punish: 0, style: rnd() < 0.5 ? "A" : "B" });
    const so = shuffle(G.players.map(p => p.id));
    G.order = so;
    log(`はじめの順番：${so.map((p, i) => `${i + 1}.${G.players[p].name}`).join(" ")}`, "order");
    const lab = c => { const t = DATA.gens[c]; return `${t.ja.replace(" ", "")}（戦闘${t.c}・内政${t.d}・威信${t.p}・忠誠${t.l}・給料${t.s}）`; };
    // 武将
    for (const pid of so) {
      const pl = G.players[pid];
      let draws = [];
      if (isH(pid)) {
        while (draws.length < 6) {
          const c = drawFor(pid); if (c === null) break; draws.push(c);
          if (draws.length >= 6) break;
          if (!(yield* yn("武将を引く", `あなたは${so.indexOf(pid) + 1}番目です。引いた武将：${draws.map(lab).join("、")}。もう1枚引きますか（6枚まで。引いた数の半分以上を雇います）。`, "もう1枚引く", "ここでやめる"))) break;
        }
      } else for (let i = 0; i < 6; i++) { const c = drawFor(pid); if (c !== null) draws.push(c); }
      const need = Math.ceil(draws.length / 2), most = Math.min(3, draws.length);
      let take = [];
      if (isH(pid)) {
        const left = draws.slice();
        while (take.length < most && left.length) {
          const k = yield* pickOne("武将を雇う", `雇う武将を選んでください（${take.length + 1}人目。${need}人以上、${most}人まで）。雇わなかった札は袋に戻します。`, left.map(lab), take.length >= need ? "これで終わり" : "");
          if (k < 0) break;
          take.push(left.splice(k, 1)[0]);
        }
        const d = take.length > 1 ? yield* pickOne("大名を決める", "雇った武将の中から、大名にする武将を選んでください。", take.map(lab)) : 0;
        take.unshift(take.splice(Math.max(0, d), 1)[0]);
      } else { take = draws.slice().sort((a, b) => chitScore(b) - chitScore(a)).slice(0, most); }
      draws.filter(c => !take.includes(c)).forEach(returnChit);
      take.forEach((c, i) => { const g = makeGen(c, pl.id, i === 0 ? "daimyo" : "vassal"); if (i) g.free = false; pl.gens.push(g.id); });
      if (isH(pid)) for (const c of take) drawLog(pl, DATA.gens[c], c === take[0] ? "大名にした" : "家臣にした");
    }
    // 城：順番に 1 つずつ、6 回
    const land = PIDS.slice();
    const others = (p, pid) => Object.keys(G.prov[p].forts).some(q => +q !== pid && G.prov[p].forts[q] > 0);
    const plan = {};
    for (let k = 0; k < C.forts; k++) for (const pid of so) {
      let p;
      if (isH(pid)) {
        const opts = land.slice().sort((a, b) => PROV[b].w - PROV[a].w);
        const i = yield* pickOne("城を置く", `城5を置く国を選んでください（${k + 1}つ目／${C.forts}つ。使う地域のどこでも。同じ国に重ねて置けます）。`, opts.map(x => `${PROV[x].ja}（石高${PROV[x].w}${Object.keys(G.prov[x].forts).length ? "・城：" + Object.entries(G.prov[x].forts).map(([q, cv]) => (+q === pid ? "あなた" : G.players[q].name) + cv).join("・") : ""}）`));
        p = opts[Math.max(0, i)];
      } else {
        const free = land.filter(x => !others(x, pid));
        if (!plan[pid]) {
          const spread = rnd() < 0.25;
          const pool = free.filter(x => PROV[x].w > 0).sort((a, b) => PROV[b].w - PROV[a].w);
          const first = spread ? pool[Math.floor(pool.length * 2 / 3 + rnd() * pool.length / 3)] || pool[pool.length - 1] : pool[0];
          plan[pid] = { spread, list: [first] };
        }
        const pl0 = plan[pid];
        if (!pl0.spread) p = others(pl0.list[0], pid) ? free.sort((a, b) => PROV[b].w - PROV[a].w)[0] : pl0.list[0];
        else {
          const adj = pl0.list.flatMap(x => PROV[x].adj).filter(x => free.includes(x) && !pl0.list.includes(x));
          p = k === 0 ? pl0.list[0] : (adj.length ? adj.sort((a, b) => PROV[a].w - PROV[b].w)[0] : pl0.list[k % pl0.list.length]);
          if (!pl0.list.includes(p)) pl0.list.push(p);
        }
        if (!p) p = free[0] || land[0];
      }
      addFort(p, pid, 5);
      log(`${G.players[pid].name}が${PROV[p].ja}に城5を置いた`, "minor");
    }
    // 本国＝城のいちばん大きい国。名前をつける
    for (const pl of G.players) { const fp = land.filter(p => fortAt(p, pl.id) > 0).sort((a, b) => fortAt(b, pl.id) - fortAt(a, pl.id)); pl.home = fp[0]; }
    for (const pl of G.players) setName(pl.id);
    // 武将と兵：城のある国へ
    for (const pid of so) {
      const pl = G.players[pid], fp = land.filter(p => fortAt(p, pid) > 0);
      const lb = p => `${PROV[p].ja}（城${fortAt(p, pid)}）`;
      for (const g of gensOf(pid)) {
        let p = pl.home;
        if (isH(pid) && fp.length > 1) p = fp[Math.max(0, yield* pickOne("武将を置く", `${gname(g)}を置く国を選んでください。`, fp.map(lb)))];
        g.loc = p;
      }
      for (let n = 0; n < C.soldiers; n += 5) {
        let p = pl.home;
        if (isH(pid) && fp.length > 1) p = fp[Math.max(0, yield* pickOne("兵を置く", `兵${Math.min(5, C.soldiers - n)}を置く国を選んでください（兵${C.soldiers}を5ずつ）。`, fp.map(lb)))];
        U(p, pid).cv += Math.min(5, C.soldiers - n);
      }
    }
    // 中立勢力の判定：だれかが城を置いた国すべて
    for (const p of land) { const q = Object.keys(G.prov[p].forts).map(Number).find(x => G.prov[p].forts[x] > 0); if (q !== undefined) neutralCheck(p, 0, "N", q, false, "ゲームのはじめ：城を置いた国の中立勢力を決める"); }
    for (const p of PIDS) {
      const v = G.prov[p]; const pls = playersWithPower(p, true); if (!pls.length) continue;
      const pw = {}; for (const q of pls) pw[q] = power(p, q, true);
      const neu = neutralPower(p);
      for (const q of pls.slice().sort((a, b) => pw[b] - pw[a])) {
        const o = neu + pls.filter(r => r !== q).reduce((t, r) => t + pw[r], 0);
        if (pw[q] > o) { v.owner = q; v.ctl = pw[q] >= 5 * o && pw[q] >= 2 * PROV[p].w ? "C" : "P"; break; }
      }
    }
    G.deck = []; const counts = deckCounts(); for (const c in counts) for (let i = 0; i < counts[c]; i++) G.deck.push(c); shuffle(G.deck);
    log(`キャンペーン${C.no ? "（シナリオ" + C.no + "）" : ""}：${C.n}家で始まった。石高${C.win}をこえた家の勝ち（山城を持てば+20）`, "year");
    snapshot();
    if (S.human !== null && S.human !== undefined) yield { type: "start" };
  }
  // ----- 人が決める（受け持つ家だけ。AI の家は今までどおり） -----
  const isH = pid => S.human !== null && S.human !== undefined && pid === S.human;
  function* yn(title, text, yes, no, card){ return !!(yield { type: "yn", title, text, yes: yes || "はい", no: no || "いいえ", card: cardInfo(card || Object.keys(CARD_NAME).find(k => CARD_NAME[k] === title || "「" + CARD_NAME[k] + "」" === title) || "") }); }
  function* pickOne(title, text, opts, none, card){ const a = yield { type: "pick", title, text, opts, none: none || "", card: cardInfo(card || Object.keys(CARD_NAME).find(k => CARD_NAME[k] === title || "「" + CARD_NAME[k] + "」" === title) || "") }; return (typeof a === "number" && a >= 0 && a < opts.length) ? a : (none ? -1 : 0); }
  function drive(it){ const r = it.next(); if (!r.done) throw new Error("人の番です"); return r.value; }

  // ================= 1年 =================
  function playYear(){ const it = playYearG(); const r = it.next(); if (!r.done) throw new Error("人の番です。startYear / answer を使ってください"); }
  function* playYearG(){
    G.year++; G.log = []; G.wars = [];
    log(`${G.year}年目`, "year");
    for (const g of Object.values(G.gens)) { g.noMove = false; g.fought = false; g.marched = false; }
    for (const p of PIDS) { const v = G.prov[p]; v.famine = false; v.harvest = 0; v.crop = 0; for (const pid in v.units) { const u = v.units[pid]; u.entered = null; u.paid = 0; u.from = null; } }
    const order = shuffle(G.players.filter(p => p.alive).map(p => p.id));
    G.order = order;
    log(`今年の順番：${order.filter(p => G.players[p].alive).map((p, i) => `${i + 1}.${G.players[p].name}`).join(" ")}`, "order");
    yield* shogunPhase(order);
    yield* heirCheck();
    if (G.humanStart) { G.humanStart = false; if (G.players[S.human].alive) for (let i = 0; i < S.startCards; i++) yield* dealCard(S.human, true); }
    yield* fortunePhase(order);
    yield* heirCheck();
    yield* schemingPhase(order);
    yield* heirCheck();
    powerPhase();
    if (G.over) return;
    yield* taxPhase(order);
    yield* heirCheck();
    yield* obediencePhase(order);
    yield* heirCheck();
    for (let k = 0; k < 2; k++) { yield* marchPhase(order); yield* heirCheck(); yield* battlePhase(order); yield* heirCheck(); }
    yield* fortifyPhase(order);
    yield* heirCheck();
    yield* armamentPhase(order);
    yield* heirCheck();
    yield* showJudge();
    for (const pl of G.players) if (pl.alive && !gensOf(pl.id).length) eliminate(pl.id, "武将がいない");
    snapshot();
    if (G.year >= S.maxYears && !G.over) { G.over = true; log(`${S.maxYears}年たったので打ち切り`, "year"); }
  }

  // ----- 外交（同盟） -----
  function neighborsOf(pid){
    const s = new Set();
    for (const p of PIDS) if (inZoc(p, pid) || hasPower(p, pid)) for (const a of PROV[p].adj) { const o = G.prov[a].owner; if (o !== null && o !== pid && G.players[o].alive) s.add(o); for (const q of playersIn(a)) if (q !== pid) s.add(q); }
    return [...s];
  }
  function breakAlliance(al, breaker, why){
    G.alliances = G.alliances.filter(x => x !== al);
    const other = al.a === breaker ? al.b : al.a;
    if (breaker !== null && S.alliance.breakPenalty) { const dm = daimyo(breaker); if (dm) { dm.pmod -= 1; presDown(breaker, 1); } }
    if (breaker !== null && S.ally2) { frAdd(other, breaker, -10); for (const pl of G.players) if (pl.alive && pl.id !== breaker && pl.id !== other) frAdd(pl.id, breaker, -2); G.players[breaker].brokeY = G.year; }
    log(breaker !== null ? `${pn(breaker)}が${pn(other)}との${AT[al.type]}を破った${S.alliance.breakPenalty ? "（威信-1）" : ""}${why ? "：" + why : ""}` : `${pn(al.a)}と${pn(al.b)}の${AT[al.type]}は${why}`, "ally");
  }
  // 2人が同盟を結ぼうとするとき、両方の隣にいる第三者がお金で止める
  function* blocked(a, b){
    if (!S.alliance.blockOn) return false;
    const na = new Set(neighborsOf(a)), nb = new Set(neighborsOf(b));
    for (const x of order0()) {
      if (x === a || x === b || !G.players[x].alive || !na.has(x) || !nb.has(x)) continue;
      if (allied(x, a) || allied(x, b)) continue;
      // 2人の力を合わせると自分より強くなるときだけ止めにかかる
      if (!isH(x) && totalPower(a) + totalPower(b) < totalPower(x)) continue;
      const rbk = d6(); const cost = S.alliance.blockCost + rbk; hj(isH(x), `同盟を阻む費用の判定：サイコロ${rbk} → 費用${cost}`);
      const to = totalPower(a) <= totalPower(b) ? a : b;
      if (isH(x)) {
        if (G.players[x].funds < cost) continue;
        if (!(yield* yn("同盟を阻む", `となりの${pn(a)}と${pn(b)}が同盟を結ぼうとしています（勢力 ${totalPower(a)}・${totalPower(b)}、あなた${totalPower(x)}）。${pn(to)}に軍資金${cost}を贈れば阻めます。軍資金${G.players[x].funds}。`, "贈って阻む", "阻まない"))) continue;
      } else if (G.players[x].funds - cost < reserveNeed(x)) continue;
      G.players[x].funds -= cost; G.players[to].funds += cost;
      log(`${pn(x)}が${pn(to)}に軍資金${cost}を贈り、${pn(a)}と${pn(b)}の同盟を阻んだ`, "ally");
      return true;
    }
    return false;
  }
  const order0 = () => G.order || G.players.map(p => p.id);
  function term2(){ const A = S.alliance, lo = A.term2Min || 2, hi = A.term2Max || 4; return lo + Math.floor(rnd() * (hi - lo + 1)); }
  function makeAlliance(a, b, type, payer, why){
    const A = S.alliance;
    const term = S.ally2 ? term2() : A.termMin + Math.floor(rnd() * (A.termMax - A.termMin + 1));
    const al = { id: G.nextAid++, a, b, type, from: G.year, until: G.year + term - 1, payer: type === "hum" ? payer : null };
    G.alliances.push(al);
    log(`${pn(a)}と${pn(b)}が${AT[type]}を結んだ（${term + "年"}${type === "hum" ? (S.ally2 ? "" : "、") + pn(payer) + "が毎年貢ぐ" : ""}）${why ? "：" + why : ""}`.replace("（）", ""), "ally");
    return al;
  }
  // 人の外交：くじの順番が来たら、同盟を破る・申し込む
  // 人の外交（ルール11：同盟は、いつでもお互いの宣言で結べる・破れる。戦いの段階の途中は破れない）
  function diploInfo(){
    const h = S.human, mine = G.alliances.filter(x => x.a === h || x.b === h);
    const ns = neighborsOf(h).filter(q => !allied(h, q) && G.players[q].alive);
    return { mine, ns, req: { type: "diplo", allies: mine.map(x => `${pn(x.a === h ? x.b : x.a)}との${AT[x.type]}（${x.until}年目まで）`), breakPenalty: S.alliance.breakPenalty ? 1 : 0, canBreak: G.battling ? 0 : 1,
      targets: ns.map(q => `${pn(q)}（勢力${totalPower(q)}・威信${prestige(q)}）`), mine: totalPower(h) } };
  }
  function doDiplo(info, a){
    const A = S.alliance, h = S.human, { mine, ns } = info;
    if (!G.battling) for (const i of (a.brk || [])) { const al = mine[i]; if (al && G.alliances.includes(al)) breakAlliance(al, h, ""); }
    const q = ns[a.to];
    if (q !== undefined && a.to >= 0) {
      const type = a.type === "nap" ? "nap" : "mil";
      const wp = wealthOf(h), wq = wealthOf(q);
      const acc = A.acceptBase + A.prestigeWeight * prestige(h) + (wq * 2 <= wp ? A.weakWeight : 0) + (wp > wq ? 0.05 : -0.05);
      if (rnd() >= acc) log(`${pn(h)}が${pn(q)}に${AT[type]}を申し込んだが、断られた`, "ally");
      else if (!(type === "mil" && drive(blocked(h, q)))) makeAlliance(h, q, type, null, "");
    }
  }
  function* humanDiplo(A){
    const info = S.ally2 ? diploInfo2() : diploInfo();
    const a = (yield info.req) || {};
    if (S.ally2) doDiplo2(info, a); else doDiplo(info, a);
  }
  // 将軍追放の宣言（順番決めの段階）
  function* shogunPhase(order){
    for (const pid of order) {
      const pl = G.players[pid]; if (!pl.alive) continue;
      if (isH(pid)) {
    { const sg = G.shogun && G.gens[G.shogun]; if (sg && sg.owner === pid && sg.role === "vassal" && sg.since < G.year) {
        const to = greatestAdjacent(sg.loc, pid);
        if (to !== null && to !== undefined && G.players[to] && G.players[to].alive && (yield* yn("将軍の追放", `将軍${gname(sg)}（給料${salary(sg)}）を追放しますか。追放すると、となりでいちばん力のある${pn(to)}が迎えます。`, "追放する", "しない"))) {
          const q = G.players[to]; pl.gens = pl.gens.filter(x => x !== sg.id); sg.owner = to; sg.raise = 0; sg.since = G.year; q.gens.push(sg.id); const z = zocList(to); if (z.length) sg.loc = z[0]; serve(sg, to, `${pl.name}に追放されて移った`); log(`${pl.name}が将軍${gname(sg)}を追放し、${q.name}が迎えた`, "event"); } } }
        continue;
      }
      // 将軍追放：給料が国力の半分をこえるとき、雇った翌年から、となりの国の石高のいちばん大きい大名へ
      { const sg = G.shogun && G.gens[G.shogun]; if (sg && sg.owner === pid && sg.role === "vassal" && sg.since < G.year && salTotal(pid) > salCap(pid)) {
          const to = greatestAdjacent(sg.loc, pid);
          if (to !== null && to !== undefined && G.players[to] && G.players[to].alive) { const q = G.players[to]; pl.gens = pl.gens.filter(x => x !== sg.id); sg.owner = to; sg.raise = 0; sg.since = G.year; q.gens.push(sg.id); const z = zocList(to); if (z.length) sg.loc = z[0]; serve(sg, to, `${pl.name}に追放されて移った`); log(`${pl.name}が将軍${gname(sg)}を追放し、${q.name}が迎えた`, "event"); } } }
    }
  }
  function* diplomacy(order){
    const A = S.alliance; if (!A.on) return;
    if (S.ally2) { yield* diplomacy2(order); return; }
    // 期限・要求・なんとなく破る
    for (const al of G.alliances.slice()) {
      if (!G.players[al.a].alive || !G.players[al.b].alive) { G.alliances = G.alliances.filter(x => x !== al); continue; }
      if (G.year > al.until) {
        const hs = isH(al.a) ? al.b : isH(al.b) ? al.a : null;
        if (hs !== null ? (yield* yn("同盟の期限", `${pn(hs)}との${AT[al.type]}が期限になりました。続けますか（相手も応じれば続きます）。`, "続けたい", "やめる")) && rnd() < A.renewChance : rnd() < A.renewChance) { al.until = G.year + A.termMin + Math.floor(rnd() * (A.termMax - A.termMin + 1)) - 1; log(`${pn(al.a)}と${pn(al.b)}は${AT[al.type]}を${al.until - G.year + 1}年続けることにした`, "ally"); }
        else { G.alliances = G.alliances.filter(x => x !== al); log(`${pn(al.a)}と${pn(al.b)}の${AT[al.type]}は期限で終わった`, "ally"); continue; }
      }
      for (const who of [al.a, al.b]) {
        if (isH(who)) continue;
        const pr = Math.max(0, A.randomBreak * (1 - prestige(who) * 0.15));
        if (rnd() < pr) { breakAlliance(al, who, ""); break; }
      }
      if (!G.alliances.includes(al)) continue;
      if (al.type === "hum") {
        const weak = al.payer, strong = weak === al.a ? al.b : al.a;
        const amt = Math.max(1, Math.ceil(wealthOf(weak) * A.tributeRate));
        if (G.players[weak].funds >= amt) { G.players[weak].funds -= amt; G.players[strong].funds += amt; }
        else { breakAlliance(al, null, `${pn(weak)}が貢ぎ物（${amt}）を払えず終わった`); continue; }
      }
      // 不戦の約束で、申し込んだ家が毎年払うお金。払えなければ約束は終わる
      if (al.fee) {
        const fp = al.fee.payer, fr = fp === al.a ? al.b : al.a;
        if (G.players[fp].funds >= al.fee.amt) { G.players[fp].funds -= al.fee.amt; G.players[fr].funds += al.fee.amt; log(`${pn(fp)}が不戦の約束のお金${al.fee.amt}を${pn(fr)}に払った`, "ally"); }
        else { breakAlliance(al, null, `${pn(fp)}が不戦の約束のお金（${al.fee.amt}）を払えず終わった`); continue; }
      }
      if (rnd() < A.demandChance) {
        const asker = rnd() < 0.5 ? al.a : al.b, giver = asker === al.a ? al.b : al.a;
        const amt = al.type === "eco" ? d6() : al.type === "mil" ? d6() + 4 : d6() + 2;
        if (G.players[giver].funds >= amt) { G.players[giver].funds -= amt; G.players[asker].funds += amt; log(`${pn(asker)}が同盟の${pn(giver)}から軍資金${amt}を求め、受け取った`, "ally"); }
        else breakAlliance(al, null, `${pn(giver)}が求められた軍資金${amt}を払えず終わった`);
      }
    }
    // 新しい同盟
    for (const pid of order) {
      if (isH(pid)) { if (G.players[pid].alive) yield* humanDiplo(A); continue; }
      if (!G.players[pid].alive || rnd() >= A.proposeChance) continue;
      const ns = neighborsOf(pid).filter(q => !allied(pid, q));
      if (!ns.length) continue;
      const q = pick(ns);
      const wp = wealthOf(pid), wq = wealthOf(q);
      let acc = A.acceptBase + A.prestigeWeight * prestige(pid) + (wq * 2 <= wp ? A.weakWeight : 0) + (wp > wq ? 0.05 : -0.05);
      if (isH(q)) {
        const type = rnd() < 0.5 ? "mil" : "nap";
        if (S.napFee && type === "nap") {
          const a = (yield { type: "napAsk", from: pid, fromName: pn(pid), theirs: totalPower(pid), mine: totalPower(q), prestige: prestige(pid), funds: G.players[pid].funds }) || {};
          if (!a.ok) { log(`${pn(q)}は${pn(pid)}の申し込みを断った`, "ally"); continue; }
          const amt = Math.max(0, Math.floor(+a.fee || 0));
          if (amt > 0) {
            const cap = Math.floor(10 * totalPower(q) / Math.max(1, totalPower(pid)));
            const okPay = amt <= cap && G.players[pid].funds >= amt;
            hj(true, `${pn(pid)}の答え：あなたが求めた毎年${amt}に対し、払える上限は${cap}（10×あなたの勢力${totalPower(q)}÷相手の勢力${totalPower(pid)}）・軍資金${G.players[pid].funds} → ${okPay ? "払って約束を結ぶ" : "払えないので申し込みをやめる"}`);
            yield* showNow();
            if (!okPay) { log(`${pn(pid)}は${pn(q)}が求めたお金（毎年${amt}）を払えず、申し込みをやめた`, "ally"); continue; }
            const al = makeAlliance(pid, q, type, null, ""); al.fee = { payer: pid, amt }; log(`${pn(pid)}は不戦の約束のため、${pn(q)}に毎年${amt}を払う`, "ally");
            // 結んだ年から払う（1年目は今すぐ）
            G.players[pid].funds -= amt; G.players[q].funds += amt; log(`${pn(pid)}が不戦の約束のお金${amt}を${pn(q)}に払った`, "ally"); continue;
          }
          makeAlliance(pid, q, type, null, ""); continue;
        }
        if (!(yield* yn("同盟の申し込み", `${pn(pid)}（勢力${totalPower(pid)}・威信${prestige(pid)}）が${AT[type]}を申し込んできました。受けますか。`, "受ける", "断る"))) { log(`${pn(q)}は${pn(pid)}の申し込みを断った`, "ally"); continue; }
        if (type === "mil" && (yield* blocked(pid, q))) continue;
        makeAlliance(pid, q, type, null, ""); continue;
      }
      if (rnd() >= acc) continue;
      // 同盟は「不戦の約束」と「共同攻撃の同盟」の2つだけ
      const type = rnd() < 0.5 ? "mil" : "nap";
      if (type === "mil" && (yield* blocked(pid, q))) continue;
      makeAlliance(pid, q, type, null, "");
    }
    // 恐怖：強い隣の大名を恐れて従う
    for (const w of order) {
      if (!G.players[w].alive || isH(w)) continue;
      const mine = Math.max(1, totalPower(w));
      const big = neighborsOf(w).filter(q => !allied(q, w) && G.players[q].alive && totalPower(q) >= A.fearRatio * mine)
        .sort((a, b) => totalPower(b) - totalPower(a))[0];
      if (big === undefined) continue;
      const ratio = totalPower(big) / mine;
      const pr = Math.min(A.fearMax, A.fearBase + A.fearPerRatio * (ratio - A.fearRatio));
      if (rnd() >= pr) continue;
      if (isH(big) && !(yield* yn("不戦の約束", `${pn(w)}があなたの力を恐れて、不戦の約束を申し込んできました。受けますか。`, "受ける", "断る"))) continue;
      makeAlliance(big, w, "nap", null, `${pn(w)}が${pn(big)}の力を恐れて`);
    }
    // 包囲網：飛びぬけて強い大名がいれば、その隣の大名どうしが手を組む
    const alive = order.filter(p => G.players[p].alive).sort((a, b) => totalPower(b) - totalPower(a));
    G.topThreat = null;
    if (alive.length >= 3 && totalPower(alive[0]) >= A.coalitionRatio * Math.max(1, totalPower(alive[1]))) {
      const T = alive[0]; G.topThreat = T;
      const ring = neighborsOf(T).filter(q => G.players[q].alive && !allied(q, T));
      for (let i = 0; i < ring.length; i++) for (let j = i + 1; j < ring.length; j++) {
        const a = ring[i], b = ring[j];
        if (allied(a, b) || !neighborsOf(a).includes(b)) continue;
        if (rnd() >= A.coalitionChance) continue;
        if ((isH(a) || isH(b)) && !(yield* yn("包囲網", `${pn(isH(a) ? b : a)}が、${pn(T)}に対する共同攻撃の同盟を申し込んできました。受けますか。`, "受ける", "断る"))) continue;
        makeAlliance(a, b, "mil", null, `${pn(T)}に対する包囲網`);
      }
    }
    // 共同攻撃：軍事同盟の2人は、ねらう国を1つ決める（包囲網の相手を先に）
    for (const al of G.alliances) {
      al.jt = null;
      if (!A.jointOn || al.type !== "mil") continue;
      const near = p => PROV[p].adj.some(x => inZoc(x, al.a) || hasPower(x, al.a)) && PROV[p].adj.some(x => inZoc(x, al.b) || hasPower(x, al.b));
      const cands = PIDS.filter(p => { const o = G.prov[p].owner; return o !== null && o !== al.a && o !== al.b && !allied(o, al.a) && !allied(o, al.b) && G.players[o].alive && near(p); });
      if (!cands.length) continue;
      cands.sort((x, y) => ((G.prov[y].owner === G.topThreat) - (G.prov[x].owner === G.topThreat)) || (PROV[y].w - PROV[x].w));
      if (isH(al.a) || isH(al.b)) { const i = yield* pickOne("共同攻撃", `${pn(isH(al.a) ? al.b : al.a)}といっしょに攻める国を選んでください。`, cands.map(p => `${PROV[p].ja}（${pn(G.prov[p].owner)}・石高${PROV[p].w}）`), "決めない"); if (i < 0) continue; al.jt = cands[i]; }
      else al.jt = cands[0];
      log(`${pn(al.a)}と${pn(al.b)}は${PROV[al.jt].ja}（${pn(G.prov[al.jt].owner)}）をいっしょに攻めると決めた`, "ally");
    }
  }
  // 共同で攻める相手の国なら、同盟国の兵（その国とそのとなりにいる兵）を足して数える
  function jointHelp(t, pid){
    let help = 0, joint = false;
    for (const al of G.alliances) {
      if (al.jt !== t || (al.a !== pid && al.b !== pid)) continue;
      const q = al.a === pid ? al.b : al.a; joint = true;
      help += cvAt(t, q); for (const x of PROV[t].adj) if (inZoc(x, q) || hasPower(x, q)) help += freeCv(x, q);
    }
    return { joint, help };
  }

  // ================= 同盟 2（S.ally2） =================
  // 友好度（見えない）：G.fr["a>b"] = a から b への友好度。はじめは 0、0 は敵。0 より下にはならない
  // 上がり方・下がり方は、相手 b の大名の威信＋忠誠で変わる（高いと上がりやすく下がりにくい。低いと逆）
  const FRK = (a, b) => a + ">" + b;
  function fr(a, b){ return (G.fr && G.fr[FRK(a, b)]) || 0; }
  function frRate(b){ const dm = daimyo(b); return prestige(b) + (dm ? dm.l : 0); }
  function frAdd(a, b, n){
    if (!S.ally2 || a === b || a === null || b === null || a === undefined || b === undefined || !G.players[a] || !G.players[b] || !n) return;
    G.fr = G.fr || {};
    const k = frRate(b);
    const m = n > 0 ? Math.max(0.3, Math.min(2, 1 + 0.1 * k)) : Math.max(0.3, Math.min(2, 1 - 0.1 * k));
    G.fr[FRK(a, b)] = Math.max(0, Math.round((fr(a, b) + n * m) * 10) / 10);
  }
  function frOnce(a, b, n, tag){ G.frY = G.frY || {}; const k = tag + ":" + a + ">" + b; if (G.frY[k] === G.year) return; G.frY[k] = G.year; frAdd(a, b, n); }
  function frAll(b, n){ for (const pl of G.players) if (pl.alive && pl.id !== b) frAdd(pl.id, b, n); }
  function frHalf(pid){ if (!G.fr) return; for (const k in G.fr) { const [a, b] = k.split(">").map(Number); if (a === pid || b === pid) G.fr[k] = Math.round(G.fr[k] / 2 * 10) / 10; } }
  // 不満度（見えない）：同盟ごと、AI の家ごと。望みがかなわないと上がり、6 で同盟を抜ける
  const DIS_MAX = 6;
  const SURR_FR = 15;   // 降伏：この友好度以上なら、勢力が 2 倍以上の相手にも降伏することがある
  function disOf(a, al){ return (al.dis && al.dis[a]) || 0; }
  function disAdd(a, al, n){ if (isH(a)) return; al.dis = al.dis || {}; al.dis[a] = Math.max(0, disOf(a, al) + n); }
  // 性格（見えない）：律儀は得でも同盟を破らない。打算は得なら破る
  function faith(pid){ const pl = G.players[pid]; if (!pl.faith) pl.faith = rnd() < 0.5 ? "律儀" : "打算"; return pl.faith; }
  function alOf(a, b){ return G.alliances.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)); }
  function napAllies(pid){ return G.alliances.filter(x => x.type === "nap" && (x.a === pid || x.b === pid)).map(x => x.a === pid ? x.b : x.a).filter(q => G.players[q].alive); }
  // 一つの国として数える力：自分と不戦同盟の国
  function bloc(pid){ return totalPower(pid) + napAllies(pid).reduce((t, q) => t + totalPower(q), 0); }
  // いちばん大きな脅威：陸でとなりの、同盟していない、自分たちより強い家
  function biggestThreat(pid, nb){
    const me = bloc(pid);
    return [...((nb && nb[pid]) || neighborsOf(pid))].filter(x => G.players[x].alive && !allied(x, pid) && totalPower(x) > me).sort((a, b) => totalPower(b) - totalPower(a))[0];
  }
  // 共同で攻める先：両方の力が届く国（land）。不戦同盟は中小勢力の国も
  function jointCands(al){
    const near = p => PROV[p].adj.some(x => inZoc(x, al.a) || hasPower(x, al.a)) && PROV[p].adj.some(x => inZoc(x, al.b) || hasPower(x, al.b));
    return PIDS.filter(p => {
      if (PROV[p].w === 0 && !G.prov[p].gold) return false;
      const o = G.prov[p].owner;
      if (al.type === "mil") return o === al.target && near(p);
      if (o === null) return G.prov[p].neutrals.length > 0 && near(p) && !inZoc(p, al.a) && !inZoc(p, al.b);
      return o !== al.a && o !== al.b && !allied(o, al.a) && !allied(o, al.b) && G.players[o].alive && near(p);
    }).sort((x, y) => PROV[y].w - PROV[x].w);
  }
  function* diplomacy2(order){
    const A = S.alliance;
    G.fr = G.fr || {};
    yield* expire2();
    // 1 後始末・屈辱的同盟の貢ぎ物・不戦の約束のお金
    for (const al of G.alliances.slice()) {
      if (!G.players[al.a].alive || !G.players[al.b].alive) { G.alliances = G.alliances.filter(x => x !== al); continue; }
      if (al.type === "hum") {
        const weak = al.payer, strong = weak === al.a ? al.b : al.a;
        const amt = Math.max(1, Math.ceil(wealthOf(weak) * A.tributeRate));
        if (G.players[weak].funds >= amt) { G.players[weak].funds -= amt; G.players[strong].funds += amt; }
        else { breakAlliance(al, null, `${pn(weak)}が貢ぎ物（${amt}）を払えず終わった`); continue; }
      }
      if (al.fee) {
        const fp = al.fee.payer, frr = fp === al.a ? al.b : al.a;
        if (G.players[fp].funds >= al.fee.amt) { G.players[fp].funds -= al.fee.amt; G.players[frr].funds += al.fee.amt; log(`${pn(fp)}が不戦の約束のお金${al.fee.amt}を${pn(frr)}に払った`, "ally"); }
        else { breakAlliance(al, null, `${pn(fp)}が不戦の約束のお金（${al.fee.amt}）を払えず終わった`); continue; }
      }
    }
    // 去年借りたお金を返す。払えない時（無理な時）は、払える分だけ返し、残りは次の年へ（罰はなし）
    // 払えるのに返さない時だけ、裏切り：友好度−10・威信−1
    for (const ln of (G.loans || []).slice()) {
      if (ln.y >= G.year) continue;
      const b = ln.borrower, l = ln.lender;
      if (!G.players[b].alive || !G.players[l].alive) { G.loans = G.loans.filter(x => x !== ln); continue; }
      const have = Math.max(0, G.players[b].funds);
      let pay = true;
      if (isH(b) && have > 0) pay = yield* yn("借りたお金", `去年までに${pn(l)}から借りた軍資金${ln.amt}を返す年です（あなたの軍資金${have}${have < ln.amt ? "。全部は返せないので、" + have + "だけ返し、残りは来年" : ""}）。`, "返す", "返さない");
      if (!pay) { G.loans = G.loans.filter(x => x !== ln); frAdd(l, b, -10); const dm = daimyo(b); if (dm) { dm.pmod -= 1; presDown(b, 1); } log(`${pn(b)}は${pn(l)}に借りた軍資金${ln.amt}を返さなかった（威信−1）`, "ally"); continue; }
      const n = Math.min(have, ln.amt);
      if (n > 0) { G.players[b].funds -= n; G.players[l].funds += n; }
      if (n >= ln.amt) { G.loans = G.loans.filter(x => x !== ln); frAdd(l, b, 2); log(`${pn(b)}が${pn(l)}に借りた軍資金${ln.amt}を返した`, "ally"); }
      else { ln.amt -= n; ln.y = G.year; log(`${pn(b)}は${pn(l)}に借りたお金を全部は返せず、${n}だけ返した（残り${ln.amt}は来年）`, "ally"); }
    }
    const alive = order.filter(q => G.players[q].alive);
    const nb = {}; for (const q of alive) nb[q] = new Set(neighborsOf(q));
    // 2 毎年の友好度
    // 同じ強い国に脅かされている 2 人：おたがいに +1
    for (const x of alive) {
      const ring = [...nb[x]].filter(q => G.players[q].alive && !allied(q, x) && totalPower(q) < totalPower(x));
      for (let i = 0; i < ring.length; i++) for (let j = i + 1; j < ring.length; j++) { frOnce(ring[i], ring[j], 1, "thr"); frOnce(ring[j], ring[i], 1, "thr"); }
    }
    // 評判：同盟を律儀に守っている家には、となりの国の友好度が +1。この 3 年に裏切った家には −1
    for (const q of alive) {
      const pl = G.players[q];
      const broke = pl.brokeY !== undefined && pl.brokeY >= G.year - 3;
      if (broke) { for (const x of nb[q]) frAdd(x, q, -1); }
      else if (G.alliances.some(a => a.a === q || a.b === q)) for (const x of nb[q]) if (!allied(x, q)) frAdd(x, q, 1);
    }
    // 3 不満度：利益の差。差が 4 以上ひらくと、少ない方の不満が上がる。6 で瓦解
    for (const al of G.alliances.slice()) {
      if (al.type !== "nap" && al.type !== "mil") continue;
      // この 1 年の石高のふえ方をくらべる。相手が 4 以上多くふえたら不満 +1、自分も同じかそれ以上ふえたら −1
      al.wy = al.wy || { [al.a]: wealthOf(al.a), [al.b]: wealthOf(al.b) };
      const ga = wealthOf(al.a) - al.wy[al.a], gb = wealthOf(al.b) - al.wy[al.b];
      al.wy = { [al.a]: wealthOf(al.a), [al.b]: wealthOf(al.b) };
      if (gb - ga >= 4) disAdd(al.a, al, 1); else if (ga >= gb && ga > 0) disAdd(al.a, al, -1);
      if (ga - gb >= 4) disAdd(al.b, al, 1); else if (gb >= ga && gb > 0) disAdd(al.b, al, -1);
      for (const who of [al.a, al.b]) if (disOf(who, al) >= DIS_MAX) {
        const other = who === al.a ? al.b : al.a;
        breakAlliance(al, null, `${pn(who)}の不満がつのり、${pn(other)}との同盟は瓦解した`); frAdd(who, other, -3); break;
      }
    }
    // 4 お金の融通（不戦同盟）：払うお金が足りない家が、同盟国に求める
    for (const al of G.alliances.slice()) {
      if (al.type !== "nap" || !G.alliances.includes(al)) continue;
      for (const asker of [al.a, al.b]) {
        if (isH(asker)) continue;
        const giver = asker === al.a ? al.b : al.a;
        const amt = mustPay(asker) - G.players[asker].funds;
        if (amt <= 0) continue;
        let ok;
        if (isH(giver) && G.players[giver].funds < amt) { log(`${pn(asker)}は同盟の${pn(giver)}に軍資金${amt}を求めたが、${pn(giver)}には足りなかった`, "ally"); continue; }
        if (isH(giver)) ok = (yield* yn("同盟国からの頼み", `同盟の${pn(asker)}が、払うお金が足りないので軍資金${amt}を求めています。渡しますか（あなたの軍資金${G.players[giver].funds}）。`, "渡す", "渡さない"));
        else ok = G.players[giver].funds - amt >= reserveNeed(giver);
        if (ok) { G.players[giver].funds -= amt; G.players[asker].funds += amt; frAdd(asker, giver, amt); disAdd(asker, al, -1); log(`${pn(giver)}が同盟の${pn(asker)}に軍資金${amt}を渡した`, "ally"); }
        else { disAdd(asker, al, 2); log(`${pn(asker)}は同盟の${pn(giver)}に軍資金${amt}を求めたが、断られた`, "ally"); }
      }
    }
    // 5 新しい同盟
    for (const pid of order) {
      if (!G.players[pid].alive) continue;
      if (isH(pid)) { yield* humanDiplo(A); continue; }
      const X = biggestThreat(pid, nb);
      if (X === undefined) continue;
      const pl = G.players[pid];
      // となりの国と組んで、強い国と対等になれるか（不戦同盟＝となり、共同攻撃の同盟＝強い国の向こう側）
      const need = totalPower(X);
      const cands = alive.filter(q => q !== pid && q !== X && !allied(q, pid) && !allied(q, X) && (isH(q) || (fr(pid, q) > 0 && fr(q, pid) > 0))
        && nb[q].has(X) && totalPower(X) > bloc(q) && (nb[pid].has(q) || nb[q].has(X)))
        .sort((a, b) => fr(pid, b) - fr(pid, a));
      const picked = []; let sum = bloc(pid);
      for (const q of cands) { if (sum >= need) break; picked.push(q); sum += bloc(q); }
      const canTeam = sum >= need && picked.length > 0;
      // まず強い国に不戦の約束をもちかける（3 年に 1 度）
      pl.askedNap = pl.askedNap || {};
      if (!alOf(pid, X) && !(pl.askedNap[X] >= G.year - 2)) {
        pl.askedNap[X] = G.year;
        if (isH(X)) {
          const ok = yield* offerHuman(pid, X, `${pn(pid)}（勢力${totalPower(pid)}・威信${prestige(pid)}）が不戦同盟を申し込んできました。`);
          if (ok) { const al = makeAlliance(pid, X, "nap", null, ""); al.w0 = { [pid]: wealthOf(pid), [X]: wealthOf(X) }; frAdd(pid, X, 3); applyCond(al, pid, X, ok); continue; }
          frAdd(pid, X, -3); log(`${pn(X)}は${pn(pid)}の申し込みを断った`, "ally");
        } else if (fr(X, pid) > 0 && totalPower(X) < 3 * totalPower(pid) && nb[X].has(pid)) {
          const al = makeAlliance(pid, X, "nap", null, `${pn(pid)}が${pn(X)}の力を恐れて`); al.w0 = { [pid]: wealthOf(pid), [X]: wealthOf(X) }; frAdd(pid, X, 3); continue;
        } else if (totalPower(X) >= 3 * totalPower(pid)) {
          // 屈辱的な同盟（毎年の貢ぎ物）を求められた：友好度 −5。組める相手がいれば断る
          frAdd(pid, X, -5);
          if (!canTeam) { makeAlliance(X, pid, "hum", pid, `${pn(X)}が${pn(pid)}に貢ぎ物を求めた`); continue; }
          log(`${pn(X)}は${pn(pid)}に貢ぎ物を求めたが、${pn(pid)}は断った`, "ally");
        } else { frAdd(pid, X, -3); log(`${pn(X)}は${pn(pid)}の不戦同盟の申し込みを断った`, "ally"); }
      }
      if (!canTeam) continue;
      for (const q of picked) {
        const type = nb[pid].has(q) ? "nap" : "mil";
        let cond = null;
        if (isH(q)) { cond = yield* offerHuman(pid, q, `${pn(pid)}（勢力${totalPower(pid)}）が、${pn(X)}（勢力${totalPower(X)}）に対する${type === "nap" ? "不戦同盟（一つの国として動く）" : "共同攻撃の同盟"}を申し込んできました。`);
          if (!cond) { frAdd(pid, q, -3); log(`${pn(q)}は${pn(pid)}の申し込みを断った`, "ally"); continue; } }
        const al = makeAlliance(pid, q, type, null, `${pn(X)}に対して`); al.target = X; al.w0 = { [pid]: wealthOf(pid), [q]: wealthOf(q) };
        if (cond) applyCond(al, pid, q, cond);
        frAdd(pid, q, 3);
      }
    }
    // 6 共同で攻める先：それぞれの言い分（ねらう国）を出し、かなわなかった方の不満が上がる
    for (const al of G.alliances) {
      al.jt = null;
      if ((al.type !== "mil" && al.type !== "nap") || al.noJoint) continue;
      const cands = jointCands(al);
      if (!cands.length) { al.jtLast = null; continue; }
      const want = {};
      for (const who of [al.a, al.b]) {
        if (isH(who)) { const i = yield* pickOne("共同攻撃", `同盟の${pn(who === al.a ? al.b : al.a)}といっしょに攻める国を選んでください。`, cands.map(p => `${PROV[p].ja}（${G.prov[p].owner === null ? "中小勢力" : pn(G.prov[p].owner)}・石高${PROV[p].w}）`), "決めない"); want[who] = i >= 0 ? cands[i] : null; }
        else {
          // AI の言い分：自分の国にとなり合う国のうち、石高のいちばん大きい国
          const mine = cands.filter(p => PROV[p].adj.some(x => inZoc(x, who)));
          want[who] = (mine.length ? mine : cands)[0];
        }
      }
      let pick0;
      if (want[al.a] === want[al.b]) pick0 = want[al.a];
      else if (want[al.a] === null || want[al.a] === undefined) pick0 = want[al.b];
      else if (want[al.b] === null || want[al.b] === undefined) pick0 = want[al.a];
      else {
        // 不満の大きい方の言い分を通す（同じなら勢力の小さい方）
        const fa = disOf(al.a, al), fb = disOf(al.b, al);
        const winA = fa !== fb ? fa > fb : totalPower(al.a) <= totalPower(al.b);
        pick0 = winA ? want[al.a] : want[al.b];
        disAdd(winA ? al.b : al.a, al, 1); disAdd(winA ? al.a : al.b, al, -1);
      }
      if (!pick0) continue;
      al.jt = pick0;
      if (al.jtLast === pick0) continue;
      al.jtLast = pick0;
      log(`${pn(al.a)}と${pn(al.b)}は${PROV[al.jt].ja}（${G.prov[al.jt].owner === null ? "中小勢力" : pn(G.prov[al.jt].owner)}）をいっしょに攻めると決めた`, "ally");
    }
  }
  // 同盟の期限（同盟 2）：期限が来たら、それぞれが続けるか決める。
  //   AI：今の相手より友好度の高い、組んでいないとなりの家がいれば、続けずにそちらと組もうとする。いなければ続ける
  //   人：続けるかどうかを聞く。2 人とも続けたい時だけ、期限を新しく（くじで 2〜4 年）
  function* expire2(){
    for (const al of G.alliances) if (al.until > G.year + 50) al.until = G.year + term2() - 1; // 期限のなかった前の同盟にも期限をつける
    for (const al of G.alliances.slice()) {
      if (!G.alliances.includes(al) || G.year <= al.until) continue;
      if (!G.players[al.a].alive || !G.players[al.b].alive) continue;
      const better = {}, want = {};
      for (const x of [al.a, al.b]) {
        const o = x === al.a ? al.b : al.a;
        if (isH(x)) { want[x] = yield* yn("同盟の期限", `${pn(o)}との${AT[al.type]}が期限になりました。続けますか（相手も続けたい時だけ続きます）。`, "続けたい", "やめる"); continue; }
        const y = neighborsOf(x).filter(q => q !== o && G.players[q].alive && !allied(q, x) && fr(x, q) > fr(x, o)).sort((p, q) => fr(x, q) - fr(x, p))[0];
        if (y !== undefined) better[x] = y;
        want[x] = y === undefined;
      }
      if (want[al.a] && want[al.b]) { const t = term2(); al.until = G.year + t - 1; log(`${pn(al.a)}と${pn(al.b)}は${AT[al.type]}を${t}年続けることにした`, "ally"); continue; }
      G.alliances = G.alliances.filter(x => x !== al);
      log(`${pn(al.a)}と${pn(al.b)}の${AT[al.type]}は期限で終わった`, "ally");
      // 乗り換え：友好度の高い家と不戦同盟を組もうとする
      for (const x of [al.a, al.b]) {
        const y = better[x];
        if (y === undefined || allied(x, y) || !G.players[x].alive || !G.players[y].alive) continue;
        let ok;
        if (isH(y)) ok = yield* yn("同盟の申し込み", `${pn(x)}（勢力${totalPower(x)}）が、${pn(al.a === x ? al.b : al.a)}との同盟の期限が切れたので、あなたと不戦同盟を結びたいと言ってきました。`, "結ぶ", "断る");
        else ok = fr(y, x) > 0;
        if (!ok) { log(`${pn(y)}は${pn(x)}の申し込みを断った`, "ally"); continue; }
        const nal = makeAlliance(x, y, "nap", null, `${pn(al.a === x ? al.b : al.a)}との同盟の期限が切れて乗り換えた`); nal.w0 = { [x]: wealthOf(x), [y]: wealthOf(y) }; frAdd(x, y, 3);
      }
    }
  }
  // AI から人への同盟の申し込み：人は条件（持参金・毎年の貢物・合同攻撃の有無）を求められる。AI は受ける・値切る・丁重に断る
  function* offerHuman(pid, h, text){
    const pl = G.players[pid];
    const maxD = Math.max(0, pl.funds - reserveNeed(pid)), maxY = Math.max(0, Math.floor(wealthOf(pid) * S.alliance.tributeRate));
    let a = (yield { type: "allyOffer", title: "同盟の申し込み", text, from: pn(pid) }) || {};
    for (let n = 0; n <= 3; n++) {
      if (!a.ok) return null;
      const d = Math.max(0, Math.floor(+a.dowry || 0)), y = Math.max(0, Math.floor(+a.yearly || 0)), joint = a.joint !== "no";
      if (d <= maxD && y <= maxY) return { d, y, joint };
      if (n === 3 || d > 2 * maxD + 10 || y > 2 * maxY + 3) { hj(true, `${pn(pid)}は「そのお求めには、とてもお応えできません」と、申し込みを丁重に取り下げた`); log(`${pn(pid)}は${pn(h)}の求めた条件（持参金${d}・毎年${y}）を丁重に断り、申し込みを取り下げた`, "ally"); yield* showNow(); return null; }
      const cd = Math.min(d, maxD), cy = Math.min(y, maxY);
      a = (yield { type: "allyOffer", title: "相手の返事", text: `${pn(pid)}の返事：「持参金は${cd}、毎年の貢物は${cy}までなら」。`, from: pn(pid), counter: { dowry: cd, yearly: cy, joint: joint ? "yes" : "no" } }) || {};
    }
    return null;
  }
  function applyCond(al, payer, h, c){
    if (c.d > 0) { G.players[payer].funds -= c.d; G.players[h].funds += c.d; }
    if (c.y > 0) al.fee = { payer, amt: c.y };
    if (!c.joint) al.noJoint = 1;
    log(`同盟の条件：持参金${c.d}・毎年の貢物${c.y}（${pn(payer)}が払う）・合同攻撃${c.joint ? "あり" : "なし"}`, "ally");
  }
  // 調略のとき、同盟国からお金を借りる（来年の外交のはじめに返す）
  function lendersOf(h){ return G.alliances.filter(x => x.a === h || x.b === h).map(x => x.a === h ? x.b : x.a).filter(q => G.players[q].alive && !(G.loans || []).some(l => l.lender === q && l.borrower === h && l.y === G.year)); }
  function* askLoan(h, q, amt){
    amt = Math.max(0, Math.floor(+amt || 0)); if (!amt) return;
    const spare = G.players[q].funds - reserveNeed(q);
    if (fr(q, h) <= 0 || spare < 1) { hj(true, `${pn(q)}は「あいにく今は余裕がございません」と、丁重に断った`); log(`${pn(h)}は同盟の${pn(q)}に軍資金${amt}を借りようとしたが、断られた`, "ally"); yield* showNow(); return; }
    let give = amt;
    if (amt > spare) { give = spare; if (!(yield* yn("相手の返事", `${pn(q)}の返事：「${spare}までならお貸しできます」。借りますか（来年返します）。`, "借りる", "借りない"))) return; }
    G.players[q].funds -= give; G.players[h].funds += give;
    (G.loans || (G.loans = [])).push({ lender: q, borrower: h, amt: give, y: G.year });
    log(`${pn(h)}が同盟の${pn(q)}から軍資金${give}を借りた（来年返す）`, "ally");
  }
  // 進軍のとき、同盟国に兵と武将を頼む。払うのは、移動の費用＋兵を買うお金（相手がお気持ちを求めたら、それも）
  function helpOpts(h, t){
    const out = [];
    for (const al of G.alliances) {
      if (al.a !== h && al.b !== h) continue;
      const q = al.a === h ? al.b : al.a; if (!G.players[q].alive) continue;
      for (const from of PIDS) {
        if (from === t) continue;
        const u = G.prov[from].units[q], free = u ? u.cv - u.holed : 0;
        if (free <= 0 || enemyFreeIn(from, q).length) continue;
        const gs = gensAt(q, from).filter(g => !g.noMove && !g.holed && !g.marched && canLead(g) && g.role !== "daimyo" && !(G.helpPend || []).some(x => x.gid === g.id));
        if (!gs.length) continue;
        const r = routes(from, q, 3)[t]; if (!r) continue;
        const outside = !(inZoc(t, q) || inAllyZoc(t, q));
        for (const g of gs) out.push({ q, from, gid: g.id, path: r.path, free, per: (outside ? 5 : 1) + (r.sea ? (g.naval ? 1 : r.seaCost) : 0) });
      }
    }
    return out;
  }
  // 出陣の前：同盟国に出陣を頼む。行き先は、自分が出陣できる先と、中立勢力・一揆の残る自分の国
  function* humanHelpPre(h, pend){
    for (let n = 0; n < 20; n++) {
      const ts = new Map();
      for (const o of marchOptions(h)) for (const d of o.dests) if (!d.ally && !ts.has(d.t)) ts.set(d.t, `守り${d.def}${d.owner !== null && d.owner !== undefined ? "・" + pn(d.owner) : ""}${d.outside ? "" : "・自分の国"}`);
      for (const p of PIDS) if (G.prov[p].owner === h && G.prov[p].neutrals.length && !ts.has(p)) ts.set(p, `自分の国・中立勢力${neutralPower(p)}`);
      const list = [...ts.keys()].filter(t => helpOpts(h, t).length);
      if (!list.length) return;
      const a = yield { type: "helpPre", funds: G.players[h].funds, targets: list.map(t => ({ t, tj: PROV[t].ja, note: ts.get(t) })),
        promised: G.helpPend.filter(x => x.h === h).map(x => `${pn(x.q)}の${gname(G.gens[x.gid])}・兵${x.cv}→${PROV[x.t].ja}`) };
      if (!a || !list.includes(a.t)) return;
      yield* askHelp(h, a.t, pend);
    }
  }
  function* askHelp(h, t, pend){
    const opts = helpOpts(h, t); if (!opts.length) return;
    const show = () => opts.map(o => { const g = G.gens[o.gid]; return { name: pn(o.q), gname: gname(g), c: g.c, fj: PROV[o.from].ja, free: o.free, per: o.per }; });
    let a = yield { type: "help", tj: PROV[t].ja, funds: G.players[h].funds, cost: S.soldierCost, opts: show() };
    let o, cv, kim = 0;
    for (let n = 0; n <= 3; n++) {
      if (!a || !(a.i >= 0) || !opts[a.i]) return;
      if (o && opts[a.i] !== o) kim = 0;
      o = opts[a.i]; const g = G.gens[o.gid], q = o.q;
      cv = Math.max(1, Math.min(o.free, Math.floor(+a.cv || 0)));
      const keep = Math.max(0, Math.ceil(threat(o.from, q) * 0.6) - fortAt(o.from, q)), spare = Math.max(0, o.free - keep);
      const K = Math.max(0, 10 - Math.floor(fr(q, h))) + (g.c >= 5 ? 5 : 0);
      if (fr(q, h) <= 0 || spare < 1 || n === 3) { hj(true, `${pn(q)}は「まことに申し訳ないが、今は兵をお出しできません」と、丁重に断った`); log(`${pn(h)}は同盟の${pn(q)}に兵を頼んだが、断られた`, "ally"); yield* showNow(); return; }
      if (cv <= spare && kim >= K) break;
      const cv2 = Math.min(cv, spare), k2 = Math.max(kim, K);
      const say = [cv2 < cv ? `兵は${cv2}しか出せません` : "", k2 > kim ? `お気持ちを${k2}いただきたい` : ""].filter(Boolean).join("。");
      kim = k2;
      a = yield { type: "help", tj: PROV[t].ja, funds: G.players[h].funds, cost: S.soldierCost, opts: show(), counter: { i: a.i, cv: cv2, kim: k2, say: `${pn(q)}の返事：「${say}」` } };
    }
    const q = o.q, g = G.gens[o.gid], pay = groups(cv) * o.per + cv * S.soldierCost + kim;
    if (G.players[h].funds < pay) { hj(true, `軍資金が足りないので、${pn(q)}に兵を頼めなかった（${pay}要る）`); yield* showNow(); return; }
    G.players[h].funds -= pay; G.players[q].funds += pay;
    log(`${pn(h)}が同盟の${pn(q)}に、${gname(g)}と兵${cv}を${PROV[t].ja}へ出してもらう約束をし、軍資金${pay}（移動${groups(cv) * o.per}・兵${cv * S.soldierCost}${kim ? `・お気持ち${kim}` : ""}）を払った（${pn(q)}の出陣の番に出る）`, "ally");
    (G.helpPend = G.helpPend || []).push({ h, q, t, from: o.from, gid: g.id, cv, pay });   // 兵は同盟国の番に出る
    yield* showNow();
  }
  // 頼まれた兵を、同盟国の出陣の番に出す
  function* runHelp(x, pend){
    const { h, q, t } = x, g = G.gens[x.gid];
    const u = G.prov[x.from].units[q], free = u ? u.cv - u.holed : 0;
    const r = G.players[q].alive && g && g.loc === x.from && !g.marched && !g.holed && free > 0 && !enemyFreeIn(x.from, q).length ? routes(x.from, q, 3)[t] : null;
    if (!r) { const back = Math.min(G.players[q].funds, x.pay); G.players[q].funds -= back; G.players[h].funds += back; log(`${pn(q)}は約束の兵を出せなくなり、軍資金${back}を${pn(h)}に返した`, "ally"); return; }
    const cv = Math.min(x.cv, free); let o = { from: x.from, path: r.path };
    // 約束を守るか：律儀な家は守る。打算の家は、相手がいなくても困らなければ裏切る（本国を攻める／行った先で寝返る／お金だけ受け取る）
    const al = alOf(h, q), dm = daimyo(q);
    let plan = "keep", home = null;
    if (faith(q) === "打算" && betray2(q, h)) {
      const RR = routes(o.from, q, 3);
      home = Object.keys(RR).filter(x => x !== t && inZoc(x, h) && defenseOf(x, q) < cv).sort((x, y) => PROV[y].w - PROV[x].w)[0];
      plan = home ? "home" : cv > freeCv(t, h) ? "there" : "money";
      if (plan === "home") o = Object.assign({}, o, { path: RR[home].path });
    }
    if (plan === "money") { if (al) breakAlliance(al, q, "お金だけ受け取り、兵を出さなかった"); if (dm) { dm.pmod -= 1; presDown(q, 1); } yield* showNow(); return; }
    if (plan === "home" && al) breakAlliance(al, q, `お金を受け取り、${PROV[home].ja}（${pn(h)}の国）へ攻め込んだ`);
    yield* doMarch(q, o.from, o.path, cv, [g], 0, pend);
    if (plan === "there") { if (al && G.alliances.includes(al)) breakAlliance(al, q, `${PROV[t].ja}で寝返った`); if (dm) { dm.pmod -= 1; presDown(q, 1); } }
    else if (plan === "home") { if (dm) { dm.pmod -= 1; presDown(q, 1); } }
    else { const u = G.prov[g.loc] && G.prov[g.loc].units[q]; if (u) u.reinf = { from: o.from }; const up = dm && dm.pmod < 0; if (up) dm.pmod += 1; frAll(q, 1); log(`${pn(q)}は約束どおり、${gname(g)}と兵${cv}を${PROV[g.loc].ja}へ出した${up ? "（威信+1）" : ""}`, "ally"); }   // 威信+1 は、大名のもとの威信を超えない
    yield* showNow();
  }
  // 人の外交（同盟 2）：同盟を破る・申し込む・貢物・お金を求める
  function diploInfo2(){
    const h = S.human, mine = G.alliances.filter(x => x.a === h || x.b === h);
    const nbh = neighborsOf(h).filter(q => G.players[q].alive);
    const ns = nbh.filter(q => !allied(h, q));
    const asks = napAllies(h);
    const otherAl = q => G.alliances.filter(x => (x.a === q || x.b === q) && x.a !== h && x.b !== h).map(x => pn(x.a === q ? x.b : x.a));
    return { mine, ns, nbh, asks, req: { type: "diplo", ally2: 1, allies: mine.map(x => `${pn(x.a === h ? x.b : x.a)}との${AT[x.type]}（${x.until}年目まで）`), steal: 1, breakPenalty: S.alliance.breakPenalty ? 1 : 0, canBreak: G.battling ? 0 : 1,
      targets: ns.map(q => `${pn(q)}（勢力${totalPower(q)}・威信${prestige(q)}${otherAl(q).length ? "・" + otherAl(q).join("、") + "と同盟中" : ""}）`), gifts: nbh.map(q => `${pn(q)}（勢力${totalPower(q)}）`), asks: asks.map(q => `${pn(q)}（軍資金${G.players[q].funds}）`), funds: G.players[h].funds, mine: totalPower(h) } };
  }
  function doDiplo2(info, a){
    const h = S.human, { mine, ns, nbh, asks } = info;
    if (!G.battling) for (const i of (a.brk || [])) { const al = mine[i]; if (al && G.alliances.includes(al)) breakAlliance(al, h, ""); }
    // 貢物：友好度を上げるだけ
    if (a.gift && a.gift.to >= 0) { const q = nbh[a.gift.to], amt = Math.max(0, Math.min(G.players[h].funds, Math.floor(+a.gift.amt || 0)));
      if (q !== undefined && amt > 0) { G.players[h].funds -= amt; G.players[q].funds += amt; frAdd(q, h, amt); log(`${pn(h)}が${pn(q)}に貢物（軍資金${amt}）を贈った`, "ally"); } }
    // お金を求める（不戦同盟の国へ）：相手に余裕があれば渡す
    if (a.ask && a.ask.to >= 0) { const q = asks[a.ask.to], amt = Math.max(0, Math.floor(+a.ask.amt || 0));
      if (q !== undefined && amt > 0) { const al = alOf(h, q);
        if (G.players[q].funds - amt >= reserveNeed(q)) { G.players[q].funds -= amt; G.players[h].funds += amt; log(`${pn(q)}が同盟の${pn(h)}に軍資金${amt}を渡した`, "ally"); }
        else { log(`${pn(h)}は同盟の${pn(q)}に軍資金${amt}を求めたが、断られた`, "ally"); if (al) frAdd(h, q, -1); } } }
    const q = ns[a.to];
    if (q === undefined || !(a.to >= 0)) return;
    const type = a.type === "nap" ? "nap" : "mil";
    const nq = new Set(neighborsOf(q)), nh = new Set(neighborsOf(h));
    // 相手（AI）が受ける条件：友好度が 0 より上で、得があること
    //   不戦同盟：となり合っていて、2 人の力を足すと、相手のとなりの強い国と対等になれる
    //   共同攻撃の同盟：2 人ともとなりにいる、相手より強い国がある（それを目標にする）
    // 今の同盟を切らせて、こちらと組ませる：あなたへの友好度が、今の同盟相手みんなへの友好度より高ければ（律儀な家は切らない）
    const cur = G.alliances.filter(x => (x.a === q || x.b === q) && x.a !== h && x.b !== h);
    if (a.steal && cur.length) {
      const zs = cur.map(x => x.a === q ? x.b : x.a);
      const yes = fr(q, h) > 0 && faith(q) !== "律儀" && zs.every(z => fr(q, h) > fr(q, z));
      if (!yes) { log(`${pn(h)}は${pn(q)}に${zs.map(pn).join("、")}との同盟を切って組むよう求めたが、断られた`, "ally"); return; }
      for (const x of cur) breakAlliance(x, q, `${pn(h)}と組むため`);
      let X2, ty = type;
      if (ty === "mil") { X2 = [...nq].filter(x => x !== h && nh.has(x) && G.players[x].alive && !allied(x, q) && !allied(x, h)).sort((a2, b2) => totalPower(b2) - totalPower(a2))[0]; if (X2 === undefined) ty = "nap"; }
      if (ty === "nap" && !nh.has(q)) { log(`${pn(q)}は${zs.map(pn).join("、")}との同盟を切ったが、となり合っていないので不戦同盟は結べなかった`, "ally"); return; }
      const al2 = makeAlliance(h, q, ty, null, X2 !== undefined ? `${pn(X2)}に対して` : `${zs.map(pn).join("、")}との同盟を切って`); if (X2 !== undefined) al2.target = X2; al2.w0 = { [h]: wealthOf(h), [q]: wealthOf(q) };
      frAdd(q, h, 3);
      return;
    }
    let ok = fr(q, h) > 0, X;
    if (ok && type === "nap") { X = biggestThreat(q, null); ok = nh.has(q) && X !== undefined && X !== h && bloc(q) + bloc(h) >= totalPower(X); }
    if (ok && type === "mil") { X = [...nq].filter(x => x !== h && nh.has(x) && G.players[x].alive && !allied(x, q) && !allied(x, h) && totalPower(x) > bloc(q)).sort((a2, b2) => totalPower(b2) - totalPower(a2))[0]; ok = X !== undefined; }
    if (!ok) { log(`${pn(h)}が${pn(q)}に${AT[type]}を申し込んだが、断られた`, "ally"); return; }
    const al = makeAlliance(h, q, type, null, X !== undefined ? `${pn(X)}に対して` : ""); al.target = X; al.w0 = { [h]: wealthOf(h), [q]: wealthOf(q) };
    frAdd(q, h, 3);
  }
  // 援軍（不戦同盟）：同盟国の国が攻められたら、となりの自分の国から兵を送る。義務ではない
  //   余裕（守りに残す兵を除いた兵）があって出せば +2、無理をして出せば +4、余裕があるのに出さないと −6、余裕がなくて出さないと −1
  function* reinforce2(){
    if (!S.ally2) return;
    for (const p of PIDS) {
      if (sidesIn(p).length < 2) continue;
      const o = G.prov[p].owner;
      if (o !== null && G.players[o].alive) yield* reinforceAt(p, o);
    }
  }
  function* reinforceAt(p, d){
    if (!S.ally2) return;
    {
      {
        const u = G.prov[p].units[d]; if ((u && (u.entered === G.seg || u.reinf)) || !inZoc(p, d)) return;
        const foes = playersIn(p).filter(q => q !== d && !allied(q, d) && freeCv(p, q) > 0); if (!foes.length) return;
        const atk = foes.reduce((t, q) => t + freeCv(p, q), 0);
        for (const y of napAllies(d)) {
          if (foes.includes(y) || (G.prov[p].units[y] && G.prov[p].units[y].reinf)) continue;
          const have = playersIn(p).filter(q => q === d || allied(q, d)).reduce((t, q) => t + freeCv(p, q), 0) + fortAt(p, d);
          const need = Math.ceil(atk * 1.5) - have; if (need <= 0) break;   // 攻める兵の 1.5 倍に届くまで
          const froms = PROV[p].adj.filter(a => inZoc(a, y) && freeCv(a, y) > 0 && enemyFreeIn(a, y).length === 0);
          if (!froms.length) continue;   // 陸を動いて来られる国だけ
          const from = froms.sort((a, b) => freeCv(b, y) - freeCv(a, y))[0];
          const free = freeCv(from, y), keep = Math.max(0, Math.ceil(threat(from, y) * 0.6) - fortAt(from, y)), spare = Math.max(0, free - keep);
          let n = 0;
          if (isH(y)) {
            const opts = [...new Set([Math.min(need, free), Math.min(need, spare)].filter(x => x > 0))].sort((a, b) => b - a);
            if (opts.length) { const i = yield* pickOne("援軍", `同盟の${pn(d)}の${PROV[p].ja}が攻められています（攻める兵${atk}、守る兵と城${have}）。${PROV[from].ja}（兵${free}、守りに残したい兵${keep}）から援軍を送りますか。`, opts.map(x => `兵${x}を送る${x > spare ? "（無理をして）" : ""}`), "送らない"); n = i >= 0 ? opts[i] : 0; }
          } else if (spare >= 3) n = Math.min(spare, need);
          else if (faith(y) === "律儀" && free >= 3) n = Math.min(Math.floor(free / 2), need);
          const al = alOf(d, y);
          if (n <= 0) { frAdd(d, y, spare >= 3 ? -6 : -1); if (al && spare >= 3) disAdd(d, al, 2); log(`${pn(y)}は、攻められた同盟の${pn(d)}（${PROV[p].ja}）に援軍を出さなかった`, "ally"); continue; }
          const g = gensAt(y, from).filter(x => !x.holed && x.role !== "daimyo" && canLead(x)).sort((a, b) => b.c - a.c)[0];
          moveUnits(y, from, p, n, g ? [g] : []);
          G.prov[p].units[y].reinf = { from };
          frAdd(d, y, n > spare ? 4 : 2);
          log(`${pn(y)}が同盟の${pn(d)}を助けに、${PROV[from].ja}から${PROV[p].ja}へ援軍${n}を送った${g ? "（" + gname(g) + "）" : ""}`, "ally");
        }
      }
    }
  }
  // 戦いのあと、生き残った援軍は自分の国へ戻る
  function reinforceHome(){
    if (!S.ally2) return;
    for (const p of PIDS) for (const q of playersIn(p)) {
      const u = G.prov[p].units[q]; if (!u || !u.reinf) continue;
      const from = u.reinf.from; delete u.reinf;
      const n = u.cv - u.holed;
      if (n <= 0 || !inZoc(from, q) || enemyFreeIn(from, q).length) continue;
      moveUnits(q, p, from, n, gensAt(q, p).filter(g => !g.holed));
    }
  }
  // 合理的な裏切り：律儀な家は破らない。打算の家は、相手がいなくても強い国と対等でいられるなら破る
  function betray2(pid, q){
    if (faith(pid) === "律儀") return false;
    const without = bloc(pid) - (napAllies(pid).includes(q) ? totalPower(q) : 0);
    return !neighborsOf(pid).some(x => x !== q && G.players[x].alive && !allied(x, pid) && totalPower(x) > without);
  }

  // ----- 運命カード -----
  // 凶作・豊作は、どれか1枚出たら、そのあとはなし。飢饉は10年に1回。出せないカードは捨て札にする（引き直さない）
  const isHarvest = c => /^(9|10)-/.test(c);
  function drawCard(){
    if (!G.deck.length) { G.deck = shuffle(G.discard.splice(0)); }
    const c = G.deck.pop(); if (!c) return null;
    if (!(S.deckSets > 0)) {
    if (isHarvest(c) && G.harvestYear != null) { G.discard.push(c); return null; }
    if (c === "8" && G.famineYear != null && G.year - G.famineYear < 10) { G.discard.push(c); return null; }
    }
    if (isHarvest(c)) G.harvestYear = G.year;
    if (c === "8") G.famineYear = G.year;
    return c;
  }
  function* useAdmonish(pid, what){ const pl = G.players[pid], k = pl.hand.indexOf("28"); if (k < 0) return false; if (isH(pid) && !(yield* yn("賢臣の諫言", `「${what}」が起きます。「賢臣の諫言」で打ち消しますか。`, "打ち消す", "使わない"))) return false; pl.hand.splice(k, 1); G.discard.push("28"); log(`${pl.name}は賢臣の諫言で「${what}」を打ち消した`, "card"); return true; }
  // 全員に配るときは、毎年山札を作り直す。戦以外のカードはそのまま、戦のカードは大名の数に合わせて増やす
  function rebuildDeck(alive){
    const base = deckCounts(); const isCombat = c => cardKind(c) === "combat";
    let non = 0, com = 0; for (const c in base) { if (isCombat(c)) com += base[c]; else non += base[c]; }
    const want = Math.max(com, Math.round(non * (alive / S.fortunePerYear) - non));
    const mult = want / com;
    G.deck = []; G.discard = [];
    for (const c in base) { const n = isCombat(c) ? Math.round(base[c] * mult) : base[c]; for (let i = 0; i < n; i++) G.deck.push(c); }
    shuffle(G.deck);
  }
  // 18-6-2：キリスト教の国にいる家臣は、毎年カードを引く段階で改宗の判定をする（1年に1回。「キリスト教の隆盛」で判定した年はしない）
  function xianYearly(){
    if (!S.xian) return;
    for (const g of Object.values(G.gens)) {
      if (g.role !== "vassal" || g.christian || g.xY === G.year || !G.prov[g.loc] || !G.prov[g.loc].christian || !G.players[g.owner] || !G.players[g.owner].alive) continue;
      g.xY = G.year; const rv = d6();
      hj(isH(g.owner), `改宗の判定（キリスト教の国の${PROV[g.loc].ja}にいるため・毎年）：${gname(g)}　サイコロ${rv}（5以上で改宗、忠誠−2） → ${rv >= 5 ? "改宗した" : "改宗しない"}`);
      if (rv >= 5) { g.christian = true; g.lmod -= 2; log(`${pn(g.owner)}の${gname(g)}がキリシタンになった`, isH(g.owner) ? "event" : "minor"); }
    }
  }
  // 大名がキリシタン大名になる：威信−2、キリシタンの家臣の忠誠+2（loyalty と prestige で数える）、勢力圏のキリシタンの中立勢力は消える
  function convertDaimyo(pid){
    const pl = G.players[pid], dm = daimyo(pid); if (!dm || pl.christian) return;
    pl.christian = true; presDown(pid, 2); log(`${pl.name}の大名${gname(dm)}がキリシタン大名になった（威信−2）`, "event");
    if (!S.xian) return;
    for (const p of zocList(pid)) { const v = G.prov[p], n0 = v.neutrals.length; v.neutrals = v.neutrals.filter(n => !n.xian); if (v.neutrals.length < n0) log(`${pl.name}がキリシタン大名になったので、${PROV[p].ja}のキリシタンの中立勢力が消えた`, "neutral"); }
    xianJoin();
  }
  // 18-6-4：キリシタンの中立勢力は、となりの国がキリシタン大名の勢力圏なら、その大名に味方する（城になる）。何人もいれば、となりの国でいちばん勢力の大きい大名へ
  function xianJoin(){
    if (!S.xian) return;
    for (const p of PIDS) {
      const v = G.prov[p]; if (!v.neutrals.some(n => n.xian)) continue;
      let best = null, bp = -1;
      for (const q of G.players) { if (!q.alive || !q.christian || !daimyo(q.id)) continue;
        for (const a of PROV[p].adj) { if (!G.prov[a] || !inZoc(a, q.id)) continue; const pw = cvAt(a, q.id) + fortAt(a, q.id); if (pw > bp) { bp = pw; best = q.id; } } }
      if (best === null) continue;
      const xs = v.neutrals.filter(n => n.xian); v.neutrals = v.neutrals.filter(n => !n.xian);
      for (const n of xs) addFort(p, best, n.cv);
      log(`${PROV[p].ja}のキリシタンの中立勢力（${xs.map(n => n.cv).join("・")}）が、キリシタン大名の${pn(best)}に味方した`, "neutral");
    }
  }
  function* fortunePhase(order){
    if (G.year < S.cardStartYear) { xianYearly(); return; }
    shrinkDeck();
    if (!S.cardsPerYear) { const alive = order.filter(p => G.players[p].alive); for (const pid of alive) yield* dealCard(pid); xianYearly(); if (S.xian) yield* showNow(); return; }
    const who = shuffle(order.slice()).slice(0, S.cardsPerYear);
    G.stage = "カードを引く"; G.actor = null;
    for (const pid of order) { G.actor = pid; yield* showNow();
      if (!who.includes(pid) || !G.players[pid].alive) continue;
      yield* dealCard(pid);
    }
    xianYearly(); if (S.xian) yield* showNow();
  }
  // 大名が setsPerPlayers 減るごとに、各カードを山札から1枚ずつ抜く（山札にないものは抜かない）
  function shrinkDeck(){
    if (!(S.deckSets > 0) || S.deck) return;
    if (G.setsNow === undefined) { G.setsNow = S.deckSets; G.startAlive = G.players.length; }
    const alive = G.players.filter(x => x.alive).length;
    const target = Math.max(1, S.deckSets - Math.floor((G.startAlive - alive) / (S.setsPerPlayers || 8)));
    while (G.setsNow > target) {
      let n = 0; for (const c in DECK_COUNTS) { if (S.ikkoHalf && /^1-/.test(c) && c !== (G.setsNow % 2 ? "1-1" : "1-2")) continue; const i = G.deck.indexOf(c); if (i >= 0) { G.deck.splice(i, 1); n++; } }
      G.setsNow--; log(`大名が${G.startAlive - alive}家減ったので、カードを1セット減らした（${G.setsNow}セット・山札から${n}枚抜いた）`, "card");
    }
  }
  function* dealCard(pid, first){
    const c = drawCard(); if (!c) return;
    const kind = cardKind(c), pl = G.players[pid];
    if (S.early5 && G.year <= 5 && ["1-1", "1-2", "15-1", "15-2", "15-3", "15-4"].includes(c)) { G.discard.push(c); log(`${pl.name}が引いた「${CARD_NAME[c]}」は、最初の5年なので捨て札にした`, "card"); return; }
    // 不利なカードは、はじめに配る3枚のときだけ捨ててよい
    if (first && S.discardBad && S.badCards.includes(c) && (!isH(pid) || (yield* yn("はじめのカード", `「${CARD_NAME[c]}」を引きました。はじめの3枚なので、不利なカードは捨てられます。捨てますか。`, "捨てる", "捨てない", c)))) { G.discard.push(c); pl.discarded = (pl.discarded || 0) + 1; return; }
    if (kind === "tax") { pl.taxCards.push(c); if (isH(pid)) { log(`${pl.name}が「${CARD_NAME[c]}」を引いた（年貢のときに開く）`, "card"); yield* pickOne("カードを引いた", `年貢のカード「${cardLabel(c)}」を引きました。年貢の段階で開きます。`, ["次へ"], "", c); } return; }
    if (kind === "event") {
      if (isH(pid)) { log(`${pl.name}が事件のカード「${CARD_NAME[c] || c}」を引いた`, "card"); yield* pickOne("事件のカード", `事件のカード「${cardLabel(c)}」を引きました。事件のカードは、すぐにみんなに見せて実行します。結果は年代記に出ます。`, ["次へ"], "", c); }
      yield* eventCard(pid, c); G.discard.push(c); yield* heirCheck(); return;
    }
    pl.hand.push(c);
    if (isH(pid)) { log(`${pl.name}が「${CARD_NAME[c]}」を手札に加えた`, "card"); yield* pickOne("カードを引いた", `秘密のカード「${cardLabel(c)}」を引きました。手札に入れます。`, ["次へ"], "", c); }
    yield* useSecretsNow(pid);
    while (pl.hand.length > 3) {
      let k;
      if (isH(pid)) k = yield* pickOne("手札", "手札は3枚までです。捨てるカードを1枚選んでください。", pl.hand.map(cardLabel));
      else { k = pl.hand.findIndex(x => x === "27-1" || x === "27-2" || x === "29"); if (k < 0) k = 0; }
      const d = pl.hand.splice(k, 1)[0]; G.discard.push(d);
    }
  }
  function* eventCard(pid, c){
    const pl = G.players[pid];
    log(`${pl.name}が「${CARD_NAME[c]}」を引いた`, "card");
    const bad = ["4", "6-1", "6-2", "6-3", "7", "19-1", "19-2", "17", "5"];
    if (bad.includes(c) && (yield* useAdmonish(pid, CARD_NAME[c]))) return;
    if (c === "1-1" || c === "1-2") return yield* ikko(pid, c);
    if (c === "2") { const re = d6(); const p = EURO_TABLE[re - 1]; if (!G.prov[p]) { hj(isH(pid), `南蛮船の来る国の判定：サイコロ${re} → 使わない地域の国なので、来ない`); return; } hj(isH(pid), `南蛮船の来る国の判定：サイコロ${re} → ${PROV[p].ja}`); G.prov[p].euro = true; log(`南蛮船が${PROV[p].ja}に来て交易がはじまった`, "event"); return; }
    if (c === "3") return christianity(pid);
    if (c === "4") { const dm = daimyo(pid); if (dm) killGeneral(dm, "病で死んだ", false); return; }
    if (c === "5") { const vs = gensOf(pid).filter(g => g.role === "vassal"); if (vs.length) killGeneral(pick(vs), "死んだ", false); return; }
    if (c === "6-1") return treacheryChecks(pid, gensOf(pid).filter(g => g.role === "vassal"), null, `${pn(pid)}が「謀反」のカードを引いたため`);
    if (c === "6-2" || c === "6-3") {
      const vs = gensOf(pid).filter(g => g.role === "vassal"); if (!vs.length) return;
      const key = c === "6-2" ? salary : loyalty; const m = Math.min(...vs.map(key)); const t = pick(vs.filter(g => key(g) === m)) || vs.find(g => g.sp === "junkei");   // 筒井順慶の忠誠はサイコロで変わるので、選べないときは筒井
      return commitTreachery(pid, [t], null);
    }
    if (c === "7") {
      const vs = gensOf(pid).filter(g => g.role === "vassal" && !g.nodaimyo); if (!vs.length) return;
      vs.sort((a, b) => (b.c + b.d + b.p) - (a.c + a.d + a.p) || loyalty(a) - loyalty(b) || salary(a) - salary(b) || rnd() - 0.5);
      const nd = vs[0], old = daimyo(pid);
      if (old) { removeGen(old, "下剋上で追われた"); log(`${pl.name}で下剋上、${gname(old)}が追われ${gname(nd)}が大名になった`, "death"); }
      nd.role = "daimyo"; nd.raise = 0; becomeDaimyo(nd); pl.christian = false; setName(pid);
      const rest = gensOf(pid).filter(g => g.role === "vassal");
      const tr = rest.filter(g => failsCheck(g, `${pn(pid)}で下剋上が起きたため`));
      for (const g of rest) if (!tr.includes(g)) g.raise += 1;
      if (tr.length) commitTreachery(pid, tr, null);
      return;
    }
    if (c === "12") return yield* assassin(pid);
    if (c === "13") return yield* schemeVassal(pid);
    if (c === "14") return yield* chaos(pid);
    if (c.startsWith("15")) return growth(pid, c);
    if (c === "16") { const fs = PIDS.filter(p => inZoc(p, pid) && fortAt(p, pid) > 0 && fortAt(p, pid) < 30); if (fs.length) { const p = isH(pid) ? fs[yield* pickOne("築城技術の進歩", "城を5強くする国を選んでください。", fs.map(x => `${PROV[x].ja}（城${fortAt(x, pid)}${threat(x, pid) ? "・となりの敵" + threat(x, pid) : ""}）`))] : fs.sort((a, b) => threat(b, pid) - threat(a, pid))[0]; addFort(p, pid, 5); log(`${pl.name}は${PROV[p].ja}の城を5強くした`, "card"); } return; }
    if (c === "17") { const gs = PIDS.filter(p => (inZoc(p, pid) || (p === "Sado" && S.sadoToEchigo && inZoc("Echigo", pid))) && G.prov[p].gold); if (gs.length) { const p = isH(pid) ? gs[yield* pickOne("廃坑", "掘りつくされる金山を選んでください。", gs.map(x => `${PROV[x].ja}（金${PROV[x].gold}）`))] : gs.sort((a, b) => PROV[a].gold - PROV[b].gold)[0]; G.prov[p].gold = false; log(`${PROV[p].ja}の金山が掘りつくされた`, "event"); } return; }
    if (c === "18") { if (pl.funds >= 20 && (!isH(pid) || (yield* yn("威信の上昇", `朝廷に軍資金20を献じれば、威信が1上がります。軍資金${pl.funds}。献じますか。`, "献じる", "献じない")))) { pl.funds -= 20; daimyo(pid).pmod += 1; log(`${pl.name}は朝廷に20を献じ、威信が1上がった`, "card"); } return; }
    if (c === "19-1" || c === "19-2") { const lost = Math.ceil(pl.funds / 2); pl.funds -= lost; log(`${pl.name}は浪費で軍資金${lost}を失った`, "money"); return; }
  }
  function* ikko(pid, c){
    const r = d6(); const first = (IKKO_TABLE[c][r - 1] === "H" ? ["Ise", "Settsu"] : [IKKO_TABLE[c][r - 1]]).filter(p => G.prov[p]); if (!first.length) { hj(isH(pid), `一向一揆の起きる国の判定：サイコロ${r} → 使わない地域の国なので、起きない`); return; }
    hj(isH(pid), `一向一揆の起きる国の判定（${pn(pid)}が引いた「一向一揆」のため）：サイコロ${r} → ${first.map(p => PROV[p].ja).join("・")}`);
    const hit = new Set(first), checked = new Set(first);
    // 広がりのサイコロはまとめて振り、結果を1行で知らせる
    const rs = []; let inv = isH(pid);
    for (const p of first) for (const a of PROV[p].adj) {
      if (checked.has(a)) continue; checked.add(a);
      const ri = d6(), ni = S.ikko6 ? 6 : PROV[a].ikko || PROV[a].hongan ? 4 : 5; if (ri >= ni) hit.add(a);
      rs.push(`${PROV[a].ja}${ri}${ni !== 5 ? "（" + ni + "以上）" : ""}${ri >= ni ? "→広がる" : ""}`); if (humanHere(a)) inv = true;
    }
    if (rs.length) hj(inv, `一向一揆の広がりの判定（${pn(pid)}が引いた「一向一揆」のため・サイコロ5以上で広がる。一向宗の強い国は4以上）：${rs.join("・")}`);
    log(`一向一揆が${[...hit].map(p => PROV[p].ja).join("・")}で起きた`, "event");
    for (const p of hit) {
      const o = G.prov[p].owner;
      if (o !== null && gensOf(o).some(g => g.sp === "kyouno" || g.sp === "kennyo")) { log(`${pn(o)}は本願寺の力で一向宗と和睦し、${PROV[p].ja}の一揆をおさめた`, "event"); continue; }
      if (o !== null) { const k = G.players[o].hand.indexOf("20"); if (k >= 0 && (!isH(o) || (yield* yn("一向宗との和睦", `${PROV[p].ja}で一向一揆が起きます。「一向宗との和睦」でおさめますか。`, "おさめる", "使わない")))) { G.players[o].hand.splice(k, 1); G.discard.push("20"); log(`${pn(o)}は一向宗と和睦し、${PROV[p].ja}の一揆をおさめた`, "card"); continue; } }
      const mk = neutralCheck(p, 2, "I", null, true, `「一向一揆」のカードで${PROV[p].ja}に一揆が起きたため`);
      // 18-6-1：キリスト教の国で一向一揆が起きると、キリスト教の印とキリシタンの中立勢力は取り除かれる
      if (S.xian && mk.length && G.prov[p].christian) { const n0 = G.prov[p].neutrals.length; G.prov[p].christian = false; G.prov[p].neutrals = G.prov[p].neutrals.filter(n => !n.xian); log(`${PROV[p].ja}で一向一揆が起き、キリスト教の印${G.prov[p].neutrals.length < n0 ? "とキリシタンの中立勢力" : ""}が取り除かれた`, "event"); }
    }
  }
  function christianity(by){
    const start = PIDS.filter(p => G.prov[p].euro);
    if (!start.length) { log("キリスト教が広まる国がなかった", "event"); return; }
    const hit = new Set(start), checked = new Set(start);
    let front = start;
    // カード3：広まった国のとなりは、どこもサイコロ（5〜6で広まる）。広まった国のとなりをまた調べ、広まらなくなるまで続ける。1つの国は1回だけ。海はこえない
    // 18-6-1：一向一揆が起きている国には広まらない（判定もしない）
    const ikkoIn = a => S.xian && G.prov[a].neutrals.some(n => n.type === "I");
    for (let round = 0; S.xian ? front.length : round < 2; round++) {
      const nf = [];
      for (const p of front) for (const a of PROV[p].adj) { if (checked.has(a)) continue; checked.add(a); if (ikkoIn(a)) continue; if (d6() >= 5) { hit.add(a); nf.push(a); } }
      front = nf;
    }
    for (const p of [...hit]) { const o = G.prov[p].owner; if (o !== null && gensOf(o).some(g => g.sp === "amakusa")) { hit.delete(p); log(`${pn(o)}の天草四郎が${PROV[p].ja}のキリスト教の隆盛を止めた`, "event"); } }
    if (!hit.size) return;
    for (const p of hit) G.prov[p].christian = true;
    log(`キリスト教が${[...hit].map(p => PROV[p].ja).join("・")}で広まった`, "event");
    for (const g of Object.values(G.gens)) if (g.role === "vassal" && hit.has(g.loc) && !g.christian) { g.xY = G.year; const rv = d6(); hj(isH(g.owner), `改宗の判定（${by !== undefined ? pn(by) + "が引いた" : ""}「キリスト教の隆盛」で${PROV[g.loc].ja}にキリスト教が広まったため）：${gname(g)}　サイコロ${rv}（5以上で改宗、忠誠−2） → ${rv >= 5 ? "改宗した" : "改宗しない"}`); if (rv >= 5) { g.christian = true; g.lmod -= 2; } }
  }
  function* assassin(pid){
    const pl = G.players[pid]; if (pl.funds < 10) return;
    const ns = neighborsOf(pid).filter(q => !allied(pid, q) && daimyo(q)); if (!ns.length) return;
    let q;
    if (isH(pid)) {
      const i = yield* pickOne("刺客", `軍資金10で、となりの大名に刺客を送れます（サイコロ2以下で討つ）。軍資金${pl.funds}。`, ns.map(x => `${pn(x)}の大名 ${gname(daimyo(x))}`), "送らない");
      if (i < 0) return; q = ns[i]; pl.funds -= 10;
    } else { pl.funds -= 10; q = ns.sort((a, b) => wealthOf(b) - wealthOf(a))[0]; }
    const t = daimyo(q); if (!t) return;
    frAdd(q, pid, -3);
    if (yield* useAdmonish(q, "刺客")) return;
    const rk = d6(); hj(hIn(pid, q), `刺客の判定：${pn(pid)}の刺客が${pn(q)}の大名${gname(t)}に　サイコロ${rk}（2以下で討つ） → ${rk <= 2 ? "討った" : "失敗"}`);
    if (rk <= 2) { log(`${pl.name}の刺客が${pn(q)}の大名${gname(t)}を討った`, "card"); killGeneral(t, "刺客に討たれた"); }
    else log(`${pl.name}の刺客は${pn(q)}の大名${gname(t)}を討ちそこねた`, "card");
  }
  function* schemeVassal(pid){
    const pl = G.players[pid];
    const area = new Set(); for (const p of PIDS) if (inZoc(p, pid) || hasPower(p, pid)) { area.add(p); PROV[p].adj.forEach(a => area.add(a)); }
    const targets = [];
    for (const q of G.players) if (q.alive && q.id !== pid && [...area].some(p => hasPower(p, q.id) || G.prov[p].scheme[q.id])) for (const g of gensOf(q.id)) if (g.role === "vassal") targets.push(g);
    if (!targets.length) return;
    targets.sort((a, b) => loyalty(a) - loyalty(b) || (b.c + b.d + b.p) - (a.c + a.d + a.p));
    let t = targets[0], promise = pl.funds >= 10 ? 1 : 0;
    if (isH(pid)) {
      const i = yield* pickOne("敵の家臣への調略", "寝返らせる家臣を選んでください（サイコロが忠誠より大きければ成功）。", targets.map(g => `${pn(g.owner)}の${gname(g)}（忠誠${loyalty(g)}・${g.c}/${g.d}/${g.p}・${PROV[g.loc] ? PROV[g.loc].ja : ""}）`), "しない");
      if (i < 0) return; t = targets[i];
      promise = (yield* yn("加増の約束", `${gname(t)}に加増（給料+1）を約束すれば、成功しやすくなります（忠誠−1として判定）。約束しますか。`, "約束する", "しない")) ? 1 : 0;
    }
    frAdd(t.owner, pid, -3);
    const need = loyalty(t) - promise;
    if (isLoyal(t)) { hj(hIn(pid, t.owner), `調略の判定：${pn(pid)}が${pn(t.owner)}の${gname(t)}に → ${gname(t)}は${t.loyal ? "はじめの家臣" : "裏切らない家臣"}なので、必ず失敗`); return; }
    const rs = d6(); hj(hIn(pid, t.owner), `調略の判定：${pn(pid)}が${pn(t.owner)}の${gname(t)}（忠誠${loyalty(t)}${promise ? "−加増の約束1" : ""}）に　サイコロ${rs}（${need}より大きければ成功） → ${rs > need ? "成功" : "失敗"}`);
    if (rs > need) {
      const q = t.owner; const others = gensAt(q, t.loc).filter(x => x !== t);
      if (others.length) { const ex = others.find(x => x.sword) || others.reduce((a, b) => a.c >= b.c ? a : b); if (execCheck(ex, t)) { log(`${pl.name}の調略で${pn(q)}の${gname(t)}が寝返ろうとしたが、${gname(ex)}に討たれた`, "treach"); removeGen(t, "寝返ろうとして討たれた"); return; } }
      if (pl.gens.length >= S.maxGens) { const dm = daimyo(pid); if (dm) { dm.pmod -= 1; presDown(pid, 1); } toNeutral(t, t.loc, 0, 0); log(`${pl.name}は${gname(t)}を調略したが、武将がいっぱいで迎えられなかった（威信-1）`, "treach"); return; }
      const from = t.loc, qpl = G.players[q];
      qpl.gens = qpl.gens.filter(x => x !== t.id); t.owner = pid; t.raise += promise; pl.gens.push(t.id); t.holed = false; serve(t, pid, `${qpl.name}から引き抜かれて加わった`);
      if (!others.length) { const cv = cvAt(from, q), f = fortAt(from, q); delete G.prov[from].units[q]; delete G.prov[from].forts[q]; if (cv) U(from, pid).cv += cv; if (f) addFort(from, pid, f); }
      else { const z = zocList(pid).filter(p => enemyFreeIn(p, pid).length === 0); if (z.length) t.loc = pick(z); }
      log(`${pl.name}が${pn(q)}の家臣${gname(t)}を調略で寝返らせた`, "treach");
    } else log(`${pl.name}は${pn(t.owner)}の家臣${gname(t)}を調略したが、失敗した`, "card");
  }
  function* chaos(pid){
    const area = new Set(); for (const p of PIDS) if (inZoc(p, pid) || hasPower(p, pid)) { area.add(p); PROV[p].adj.forEach(a => area.add(a)); }
    const cands = [...area].filter(p => G.prov[p].owner !== null && !allied(G.prov[p].owner, pid));
    if (!cands.length) return;
    const p = isH(pid) ? cands[yield* pickOne("隣国の騒乱", "騒乱を起こす国を選んでください。", cands.map(x => `${PROV[x].ja}（${pn(G.prov[x].owner)}・石高${PROV[x].w}）`))] : cands.sort((a, b) => PROV[b].w - PROV[a].w)[0];
    if (G.prov[p].owner !== null) frAdd(G.prov[p].owner, pid, -3);
    const made = neutralCheck(p, 0, "N", pid, true, `${pn(pid)}の「隣国の騒乱」が${PROV[p].ja}に当たったため`);
    const rc = made.length ? d6() : 0; if (rc) hj(isH(pid), `騒乱の判定：サイコロ${rc}（大名の威信${prestige(pid)}以下で城5を得る） → ${rc <= prestige(pid) ? "城5を得た" : "得られない"}`);
    if (made.length && rc <= prestige(pid)) { made[0].cv -= 5; if (made[0].cv <= 0) G.prov[p].neutrals = G.prov[p].neutrals.filter(n => n !== made[0]); addFort(p, pid, 5); log(`${pn(pid)}は${PROV[p].ja}の騒乱から城5を手に入れた`, "card"); }
  }
  function growth(pid, c){
    const list = (c === "15-1" ? zocList(pid) : GROWTH_PROV[c]).filter(p => G.prov[p]);
    if (S.growthSum) {
      const rs = [], go = []; let inv = hIn(pid);
      for (const p of list) {
        const v = G.prov[p]; const need = v.owner === null ? 4 : v.ctl === "C" ? 6 : 5;
        const rg = d6(); if (rg >= need) go.push(p); if (humanHere(p)) inv = true;
        rs.push(`${PROV[p].ja}${rg}（${need}以上）${rg >= need ? "→出る" : ""}`);
      }
      if (rs.length) hj(inv, `反対勢力の判定（${pn(pid)}が引いた「${CARD_NAME[c]}」のカードのため。支配なしは4・一部支配は5・完全支配は6以上で出る）：${rs.join("・")}`);
      for (const p of go) neutralCheck(p, 0, "N", c === "15-1" ? pid : null, false, `「${CARD_NAME[c]}」のカードが${PROV[p].ja}に当たったため`);
      return;
    }
    for (const p of list) {
      const v = G.prov[p]; const need = v.owner === null ? 4 : v.ctl === "C" ? 6 : 5;
      const rg = d6(); hj(hIn(pid) || humanHere(p), `${PROV[p].ja}の反対勢力の判定（${pn(pid)}が引いた「${CARD_NAME[c]}」のカードのため）：サイコロ${rg}（${need}以上で出る） → ${rg >= need ? "出る" : "出ない"}`);
      if (rg >= need) neutralCheck(p, 0, "N", c === "15-1" ? pid : null, false, `「${CARD_NAME[c]}」のカードが${PROV[p].ja}に当たったため`);
    }
  }
  function* useSecretsNow(pid){
    const pl = G.players[pid];
    // 天草四郎：勢力範囲のキリスト教の印を取り除く。本願寺：勢力範囲の一向一揆と和睦
    if (gensOf(pid).some(g => g.sp === "amakusa")) for (const p of zocList(pid)) if (G.prov[p].christian) { G.prov[p].christian = false; log(`${pl.name}の天草四郎が${PROV[p].ja}のキリスト教の印を取り除いた`, "minor"); }
    if (gensOf(pid).some(g => g.sp === "kyouno" || g.sp === "kennyo")) { const ps = zocList(pid).filter(p => G.prov[p].neutrals.some(n => n.type === "I")); if (ps.length) { for (const p of ps) G.prov[p].neutrals = G.prov[p].neutrals.filter(n => n.type !== "I"); log(`${pl.name}は本願寺の力で一向宗と和睦し、${ps.map(p => PROV[p].ja).join("・")}の一向一揆が消えた`, "event"); } }
    for (const c of pl.hand.slice()) {
      if (c === "26") { const gs = PIDS.filter(p => (inZoc(p, pid) || (p === "Sado" && S.sadoToEchigo && inZoc("Echigo", pid))) && PROV[p].gold && !G.prov[p].gold); let hi = 0; if (gs.length && isH(pid)) hi = yield* pickOne("金山の発見", "金山を見つける国を選んでください（今使わなければ、手札に残ります）。", gs.map(x => `${PROV[x].ja}（金${PROV[x].gold}）`), "今は使わない"); if (gs.length && hi >= 0) { const p = isH(pid) ? gs[hi] : gs.sort((a, b) => PROV[b].gold - PROV[a].gold)[0]; G.prov[p].gold = true; pl.hand.splice(pl.hand.indexOf(c), 1); G.discard.push(c); log(`${pl.name}が${PROV[p].ja}で金山を見つけた`, "card"); } }
      if (c === "25") {
        const area = new Set(); for (const p of PIDS) if (inZoc(p, pid) || hasPower(p, pid)) { area.add(p); PROV[p].adj.forEach(a => area.add(a)); }
        let best = null;
        if (isH(pid)) {
          const cs = [];
          for (const p of area) { const v = G.prov[p]; if (v.neutrals.length && (inZoc(p, pid) || hasPower(p, pid))) cs.push({ p, n: v.neutrals[0], l: `${PROV[p].ja}の中立勢力（${v.neutrals[0].cv}）` }); }
          for (const p of area) for (const q in G.prov[p].forts) if (+q !== pid && !allied(+q, pid)) cs.push({ p, q: +q, l: `${PROV[p].ja}の${pn(+q)}の城（${G.prov[p].forts[q]}）` });
          if (cs.length) { const i = yield* pickOne("他勢力への調略", "城5を奪う相手を選んでください（今使わなければ、手札に残ります）。", cs.map(x => x.l), "今は使わない"); if (i >= 0) best = cs[i]; }
        } else {
        for (const p of area) { const v = G.prov[p]; if (v.neutrals.some(n => n.type !== "I" || true) && v.neutrals.length && (inZoc(p, pid) || hasPower(p, pid))) { best = { p, n: v.neutrals[0] }; break; } }
        if (!best) for (const p of area) for (const q in G.prov[p].forts) if (+q !== pid && !allied(+q, pid)) { best = { p, q: +q }; break; }
        }
        if (best) {
          pl.hand.splice(pl.hand.indexOf(c), 1); G.discard.push(c);
          if (best.n) { best.n.cv -= 5; if (best.n.cv <= 0) G.prov[best.p].neutrals.splice(G.prov[best.p].neutrals.indexOf(best.n), 1); log(`${pl.name}は${PROV[best.p].ja}の中立勢力を調略し城5を得た`, "card"); }
          else { frAdd(best.q, pid, -3); G.prov[best.p].forts[best.q] -= 5; if (G.prov[best.p].forts[best.q] <= 0) { delete G.prov[best.p].forts[best.q]; } log(`${pl.name}は${PROV[best.p].ja}で${pn(best.q)}の城を調略し城5を得た`, "card"); }
          addFort(best.p, pid, 5);
        }
      }
      if (c === "20") { const ps = zocList(pid).filter(p => G.prov[p].neutrals.some(n => n.type === "I")); if (ps.length && (!isH(pid) || (yield* yn("一向宗との和睦", `${ps.map(p => PROV[p].ja).join("・")}の一向一揆と和睦できます。使いますか（今使わなければ、手札に残ります）。`, "使う", "今は使わない")))) { pl.hand.splice(pl.hand.indexOf(c), 1); G.discard.push(c); for (const p of ps) G.prov[p].neutrals = G.prov[p].neutrals.filter(n => n.type !== "I"); log(`${pl.name}は一向宗と和睦し、${ps.map(p => PROV[p].ja).join("・")}の一向一揆が消えた`, "card"); } }
      if (c === "45" && isH(pid)) { if (!pl.heir || !G.gens[pl.heir]) { const vs = gensOf(pid).filter(g => g.role === "vassal" && !g.nodaimyo); if (vs.length) { const i = yield* pickOne("世継ぎ", "世継ぎに決める家臣を選んでください（今使わなければ、手札に残ります）。", vs.map(g => `${gname(g)}（${g.c}/${g.d}/${g.p}）`), "今は使わない"); if (i >= 0) { pl.hand.splice(pl.hand.indexOf(c), 1); G.discard.push(c); pl.heir = vs[i].id; log(`${pl.name}は${gname(vs[i])}を世継ぎに決めた`, "card"); } } } }
      else if (c === "45") { if (!pl.heir || !G.gens[pl.heir]) { const vs = gensOf(pid).filter(g => g.role === "vassal" && !g.nodaimyo).sort((a, b) => (b.c + b.d + b.p) - (a.c + a.d + a.p)); if (vs.length) { pl.hand.splice(pl.hand.indexOf(c), 1); G.discard.push(c); pl.heir = vs[0].id; log(`${pl.name}は${gname(vs[0])}を世継ぎに決めた`, "card"); } } else { pl.hand.splice(pl.hand.indexOf(c), 1); G.discard.push(c); } }
      if (c === "29") { const ns = G.players.filter(x => x.alive && x.id !== pid && x.hand.length).map(x => x.id); let hi = 0; if (ns.length && isH(pid)) hi = yield* pickOne("密偵", "密偵を送る相手を選んでください（戦のカードなら捨てさせます）。今使わなければ、手札に残ります。", ns.map(x => `${pn(x)}（手札${G.players[x].hand.length}枚）`), "今は使わない"); if (ns.length && hi >= 0) { const q = isH(pid) ? ns[hi] : pick(ns); frAdd(q, pid, -3); pl.hand.splice(pl.hand.indexOf(c), 1); G.discard.push(c);
        if (hasCard(q, "42") && (!isH(q) || (yield* yn("偽の知らせ", `${pl.name}が密偵を送ってきました。「偽の知らせ」で打ち消しますか。`, "打ち消す", "使わない"))) && useCard(q, "42")) { if (hasCard(pid, "42") && (!isH(pid) || (yield* yn("偽の知らせ", `${pn(q)}が「偽の知らせ」で密偵を打ち消そうとしています。「偽の知らせ」で打ち消し返しますか。`, "打ち消し返す", "使わない"))) && useCard(pid, "42")) log(`${pn(q)}の「偽の知らせ」は${pl.name}の「偽の知らせ」で打ち消された`, "card"); else { log(`${pn(q)}が「偽の知らせ」で${pl.name}の密偵を打ち消した`, "card"); continue; } }
        const h = G.players[q].hand; if (!h.length) continue; const i = Math.floor(rnd() * h.length); const cb = cardKind(h[i]) === "combat"; hj(isH(pid) || isH(q), `${pl.name}の密偵が${pn(q)}の手札を1枚見た：「${CARD_NAME[h[i]]}」（${CARD_DESC[h[i]] || ""}）${cb ? " → 戦のカードなので捨てさせた" : " → 戦のカードではないので、手札に残る"}`); if (cb) { G.discard.push(h.splice(i, 1)[0]); log(`${pl.name}の密偵が${pn(q)}の戦のカードを捨てさせた`, "card"); } yield* showNow(); } }
    }
  }

  // ----- 謀略（scheming） -----
  function threat(p, pid){ let t = 0; for (const a of PROV[p].adj) for (const q of playersIn(a)) if (!allied(q, pid)) t = Math.max(t, cvAt(a, q)); return t; }
  // 払わなければならないお金：給料、石高をこえた兵の維持費、国の外にいる兵の費用（年2回）。これを残してから使う
  function mustPay(pid){
    let out = 0; for (const p of PIDS) { const u = G.prov[p].units[pid]; if (u && u.cv > 0 && !inZoc(p, pid) && !inAllyZoc(p, pid)) out += groups(u.cv) * 3 * 2; }
    return gensOf(pid).reduce((s, g) => s + salary(g), 0) + Math.max(0, soldiersOf(pid) - wealthOf(pid)) + out;
  }
  // 自分の城と武将があるのに、まだ支配していない国（中立勢力を従わせている途中）
  function isProject(p, pid){ return !inZoc(p, pid) && fortAt(p, pid) > 0 && gensAt(pid, p).some(canLead); }
  function reserveNeed(pid){ return mustPay(pid) * S.ai.reserveYears + 3; }
  function* schemingPhase(order){
    // 外交は謀略の段階で、順番どおりに行う
    yield* diplomacy(order.filter(p => G.players[p].alive));
    if (S.hSurr) yield* surrenderPhase(order.filter(p => G.players[p].alive), true);   // あなたから降伏を勧める
    // AI：調略にお金を乗せて、①自分の国を守る ②隣の国の部分支配 ③自分の国の完全支配 の順に。給料と少しの行軍費は残す
    for (const p of PIDS) G.prov[p].scheme = {};
    const firstTime = new Set();
    G.stage = "調略"; G.actor = null;
    for (const pid of order) { G.actor = pid; yield* showNow();
      const pl = G.players[pid]; if (!pl.alive) continue;
      if (isH(pid)) { yield* humanScheme(pid, firstTime); continue; }
      const sal = gensOf(pid).reduce((t, g) => t + salary(g), 0);
      let budget = pl.funds - reserveNeed(pid); if (budget <= 0) continue;
      const base = new Set(); for (const p of PIDS) if (inZoc(p, pid) || hasPower(p, pid)) base.add(p);
      const area = new Set(base); for (const p of base) PROV[p].adj.forEach(a => area.add(a));
      const keep = [], take = [], comp = [];
      for (const p of area) {
        const v = G.prov[p]; if (PROV[p].w === 0 && !v.gold) continue;
        if (v.owner !== null && v.owner !== pid && allied(v.owner, pid)) continue;
        const mine = power(p, pid, false), opp = opposition(p, pid);
        if (v.owner === pid || p === pl.home) {
          const need = Math.ceil(opp * 1.2) + 1 - mine;
          if (need > 0) keep.push({ p, need, v: PROV[p].w });
          else if (v.owner === pid && v.ctl === "P") {
            const goal = Math.max(5 * opp, v.wasComplete ? 0 : 2 * PROV[p].w);
            const n2 = goal - mine; if (n2 > 0) comp.push({ p, need: n2, v: PROV[p].w });
          }
        } else {
          const need = Math.ceil(opp * 1.2) + 1 - mine + (v.checked ? 0 : 5);
          if (need > 0) take.push({ p, need, v: PROV[p].w + (v.gold ? PROV[p].gold : 0) + (v.euro ? 10 : 0) });
        }
      }
      const eff = (a, b) => (b.v / b.need) - (a.v / a.need);
      keep.sort(eff); take.sort(eff); comp.sort(eff);
      const proj = take.filter(w => isProject(w.p, pid)), rest = take.filter(w => !isProject(w.p, pid));
      for (const w of keep.concat(proj, rest, comp)) {
        if (w.need > budget) continue;
        G.prov[w.p].scheme[pid] = (G.prov[w.p].scheme[pid] || 0) + w.need; budget -= w.need; pl.funds -= w.need;
        { const vv = G.prov[w.p], hu = HU() && (vv.owner === S.human || hasPower(w.p, S.human) || vv.scheme[S.human]);
          const t = `${pl.name}が${PROV[w.p].ja}${vv.owner !== null && vv.owner !== pid ? "（" + pn(vv.owner) + "の国）" : ""}に調略で軍資金${w.need}を置いた`;
          if (hu) hj(true, t); else log(t, "money"); }
        if (!G.prov[w.p].checked) firstTime.add(w.p);
      }
    }
    for (const p of firstTime) { const sch = Object.keys(G.prov[p].scheme).map(Number); neutralCheck(p, 0, "N", sch.length === 1 ? sch[0] : null, false, `${PROV[p].ja}で今年はじめて調略が行われたため（ルール16-1）`); }
  }

  function* humanScheme(pid, firstTime){
    const pl = G.players[pid]; if (pl.funds <= 0 && !lendersOf(pid).length) return;
    const base = new Set(); for (const p of PIDS) if (inZoc(p, pid) || hasPower(p, pid)) base.add(p);
    const area = new Set(base); for (const p of base) PROV[p].adj.forEach(a => area.add(a));
    const ps = [...area];   // 人は同盟国の国にも石高0の国にも調略できる（同盟国なら友好度-1）
    if (!ps.length) return;
    const own = { C: "完全支配", P: "部分支配" };
    let a;
    for (let n = 0; n < 6; n++) {
    const lenders = lendersOf(pid);
    a = (yield { type: "scheme", funds: pl.funds, salary: salTotal(pid), lenders: lenders.map(q => `${pn(q)}（軍資金${G.players[q].funds}）`), opts: ps.map(p => { const v = G.prov[p]; return { p, pj: PROV[p].ja, w: PROV[p].w, owner: v.owner === null ? "なし" : v.owner === pid ? "自分（" + (own[v.ctl] || "") + "）" : pn(v.owner) + "（" + (own[v.ctl] || "") + "）", mine: power(p, pid, false), opp: opposition(p, pid), checked: v.checked ? 1 : 0 }; }) }) || [];
    if (a && a.loan) { const q = lenders[a.loan.to]; if (q !== undefined) yield* askLoan(pid, q, a.loan.amt); continue; }
    break;
    }
    if (a && a.sch) a = a.sch;
    ps.forEach((p, i) => {
      const n = Math.min(Math.max(0, Math.floor(+a[i] || 0)), pl.funds); if (n <= 0) return;
      G.prov[p].scheme[pid] = (G.prov[p].scheme[pid] || 0) + n; pl.funds -= n;
      if (!G.prov[p].checked) firstTime.add(p);
      const ow = G.prov[p].owner;
      if (ow !== null && ow !== pid && allied(ow, pid)) { frAdd(ow, pid, -1); log(`${pn(pid)}が同盟の${pn(ow)}の${PROV[p].ja}に調略をしかけた（友好度-1）`, "ally"); }
    });
  }

  // ----- 勢力範囲 -----
  function powerPhase(){
    xianJoin();
    for (const p of PIDS) {
      const v = G.prov[p];
      const pls = playersWithPower(p, true);
      const pw = {}; for (const q of pls) pw[q] = power(p, q, true);
      const neu = neutralPower(p);
      // いちばん強い人から順に、同盟国の勢力を除いて半分を超えるか
      const sorted = pls.slice().sort((a, b) => pw[b] - pw[a]);
      let ctrl = null, ctl = null, opp = 0;
      for (const q of sorted) {
        const o = neu + pls.filter(r => r !== q && !allied(r, q)).reduce((s, r) => s + pw[r], 0);
        if (pw[q] > o) { ctrl = q; opp = o; break; }
      }
      const prevOwner = v.owner, prevC = v.ctl === "C" && v.owner === ctrl, prevCtl = v.ctl;
      if (ctrl !== null) {
        const allOpp = opp + v.neutrals.filter(n => n.iso).reduce((s, n) => s + n.cv, 0) * 0; // 孤立した中立は数えない
        const complete = pw[ctrl] >= 5 * allOpp && (pw[ctrl] >= 2 * PROV[p].w || prevC);
        v.owner = ctrl; v.ctl = complete ? "C" : "P";
        if (complete) {
          for (const n of v.neutrals) n.iso = true;
          const newIso = {};
          for (const q of pls) if (q !== ctrl && !allied(q, ctrl)) {
            if (v.iso[q] === ctrl) { // 2年つづけて孤立：取り除く
              delete v.units[q]; delete v.forts[q];
              for (const g of gensAt(q, p)) killGeneral(g, `${PROV[p].ja}で孤立して討たれた`);
              log(`${PROV[p].ja}で孤立していた${pn(q)}の勢力が取り除かれた`, "minor");
            } else newIso[q] = ctrl;
          }
          v.iso = newIso;
        } else { v.iso = {}; for (const n of v.neutrals) n.iso = false; }
      } else { v.owner = null; v.ctl = null; v.iso = {}; for (const n of v.neutrals) n.iso = false; }
      if (prevOwner !== v.owner && v.owner !== null) v.changed = G.year;
      if (prevOwner !== v.owner || prevCtl !== v.ctl) {
        const CJ = { C: "完全支配", P: "部分支配" }, who = o => o === null || o === undefined ? "なし" : pn(o) + "の" + (o === v.owner ? CJ[v.ctl] : CJ[prevCtl] || "支配");
        const t = `${PROV[p].ja}の支配が変わった：${who(prevOwner)} → ${v.owner === null ? "支配なし" : pn(v.owner) + "の" + CJ[v.ctl]}（勢力 ${pls.map(q => pn(q) + pw[q]).join("・") || "なし"}${neu ? "・中立" + neu : ""}）`;
        if (HU() && (prevOwner === S.human || v.owner === S.human || pls.includes(S.human))) hj(true, t); else log(t, "minor");
      }
    }
    // 海
    for (const s in G.sea) {
      const sea = G.sea[s]; const ent = Object.entries(sea.funds).map(([k, a]) => [+k, a]).filter(([k]) => G.players[k].alive);
      if (!ent.length) { sea.owner = null; sea.funds = {}; continue; }
      ent.sort((a, b) => b[1] - a[1]);
      const tot = ent.reduce((t, e) => t + e[1], 0);
      const prevSea = sea.owner;
      if (ent[0][1] > tot - ent[0][1]) { sea.owner = ent[0][0]; sea.funds = { [ent[0][0]]: ent[0][1] - (tot - ent[0][1]) }; }
      else { sea.owner = null; sea.funds = {}; }
      if (prevSea !== sea.owner) { const t = `${SEAS[s] ? SEAS[s].ja : s}の支配が変わった：${prevSea === null || prevSea === undefined ? "なし" : pn(prevSea)} → ${sea.owner === null ? "なし" : pn(sea.owner)}（${ent.map(e => pn(e[0]) + e[1]).join("・")}）`; if (HU() && (prevSea === S.human || sea.owner === S.human || ent.some(e => e[0] === S.human))) hj(true, t); else log(t, "minor"); }
    }
    // 国の外にいるひとりぼっちの武将
    for (const g of Object.values(G.gens)) if (!lonelyOk(g)) killGeneral(g, "敵地でひとり取り残され討たれた");
    // 統一の判定
    const owners = new Set(LANDP.map(p => G.prov[p].owner));
    if (owners.size === 1 && [...owners][0] !== null) { const w = [...owners][0]; G.over = true; G.winner = w; G.chron = buildChron(w); log(`${pn(w)}が全国を統一した！（大名 ${gname(daimyo(w) || { ja: "?" })}）`, "win"); snapshot(); }
    // キャンペーン：勢力範囲の段階で、石高（山城を持てば +20）が勝利の石高をこえた家の勝ち
    if (CAMP && !G.over) {
      const sc = pl => wealthOf(pl.id) + (G.prov.Yamashiro && G.prov.Yamashiro.owner === pl.id ? 20 : 0);
      const w = G.players.filter(pl => pl.alive && sc(pl) > CAMP.win).sort((a, b) => sc(b) - sc(a))[0];
      if (w) { G.over = true; G.winner = w.id; G.chron = buildChron(w.id); log(`${pn(w.id)}の石高が${sc(w)}になり、${CAMP.win}をこえた。${pn(w.id)}の勝ち！（大名 ${gname(daimyo(w.id) || { ja: "?" })}）`, "win"); snapshot(); }
    }
    const alive = G.players.filter(p => p.alive);
    if (alive.length === 1 && !G.over && !S.unifyAll) { G.over = true; G.winner = alive[0].id; snapshot(); }
  }
  function lonelyOk(g){ if (!G.gens[g.id]) return true; const p = g.loc; return inZoc(p, g.owner) || inAllyZoc(p, g.owner) || cvAt(p, g.owner) > 0 || fortAt(p, g.owner) > 0; }

  // ----- 年貢 -----
  function* taxPhase(order){
    // カードを開く
    for (const pid of order) for (const c of G.players[pid].taxCards) {
      log(`${pn(pid)}の「${CARD_NAME[c]}」が開かれた`, "card");
      if (c === "8") {
        const start = PIDS.filter(p => PROV[p].r === 1), hit = new Set(start), checked = new Set(start); let front = start;
        for (let r = 0; r < 2; r++) { const nf = []; for (const p of front) for (const a of PROV[p].adj) { if (checked.has(a)) continue; checked.add(a); const rf = d6(); hj(isH(pid) || humanHere(a), `飢饉が${PROV[a].ja}に広がるかの判定（${pn(pid)}の「飢饉」のため）：サイコロ${rf}（5以上で広がる） → ${rf >= 5 ? "広がる" : "広がらない"}`); if (rf >= 5) { hit.add(a); nf.push(a); } } front = nf; }
        for (const p of hit) G.prov[p].famine = true;
        log(`飢饉：${[...hit].map(p => PROV[p].ja).join("・")}`, "event");
      } else if (CROP_TABLE[c]) { const rr = d6(); const rs = CROP_TABLE[c][rr - 1]; hj(isH(pid), `凶作の地方の判定：サイコロ${rr} → 第${rs.join("・")}地方`); for (const p of PIDS) if (rs.includes(PROV[p].r)) G.prov[p].crop = 1; log(`凶作：第${rs.join("・")}地方`, "event");
        if (HU()) { const mine = PIDS.filter(p => rs.includes(PROV[p].r) && G.prov[p].owner === S.human); if (mine.length) log(`凶作：${mine.map(p => PROV[p].ja).join("・")}が凶作になった（今年の年貢が半分）`, "event"); } }
      else if (HARVEST_TABLE[c]) { const rr = d6(); const rs = HARVEST_TABLE[c][rr - 1]; hj(isH(pid), `豊作の地方の判定：サイコロ${rr} → 第${rs.join("・")}地方`); for (const p of PIDS) if (rs.includes(PROV[p].r)) G.prov[p].harvest = 1; log(`豊作：第${rs.join("・")}地方`, "event");
        if (HU()) { const mine = PIDS.filter(p => rs.includes(PROV[p].r) && G.prov[p].owner === S.human); if (mine.length) log(`豊作：${mine.map(p => PROV[p].ja).join("・")}が豊作になった（今年の年貢が2倍）`, "event"); } }
    }
    const unrestCard = {};
    for (const pid of order) { const pl = G.players[pid]; for (const c of pl.taxCards) { if (c === "11") unrestCard[pid] = true; G.discard.push(c); } pl.taxCards = []; }

    G.stage = "年貢"; G.actor = null;
    for (const pid of order) { G.actor = pid; yield* showNow();
      const pl = G.players[pid]; if (!pl.alive) continue;
      let income = 0;
      const zoc = zocList(pid);
      const salaries = gensOf(pid).reduce((s, g) => s + salary(g), 0);
      const interior = p => PROV[p].adj.every(a => G.prov[a].owner === pid || G.prov[a].owner === null && !playersWithPower(a, false).some(q => q !== pid));
      let hSup = null, hHeavy = null, hTake = null;
      if (isH(pid)) {
        const rows = zoc.map(p => { const v = G.prov[p]; return { p, pj: PROV[p].ja, w: PROV[p].w, ctl: v.ctl, unrest: v.unrest ? 1 : 0, famine: v.famine ? 1 : 0, harvest: v.harvest && !v.crop ? 1 : 0, crop: v.crop && !v.harvest ? 1 : 0,
          xchk: S.xian && v.christian && !pl.christian ? 1 : 0, gens: gensAt(pid, p).filter(canDomestic).map(g => ({ gid: g.id, name: gname(g), d: g.d, x: g.christian ? 1 : 0 })) }; }).filter(r => S.taxSkip || r.gens.length || unrestCard[pid]);
        if (rows.length) {
          const a = (yield { type: "tax", funds: pl.funds, salary: salaries, rows, unrestCard: unrestCard[pid] ? 1 : 0, taxSkip: S.taxSkip ? 1 : 0 }) || {};
          hSup = a.sup || {}; hHeavy = a.heavy || {}; hTake = new Set(a.take || []);
        } else { hSup = {}; hHeavy = {}; hTake = new Set(); }
      }
      // 8章：不穏をしずめる段階 → 重税の段階 → 取り立ての段階
      const hereOf = p => gensAt(pid, p).filter(canDomestic);
      const bestOf = p => { const here = hereOf(p); return here.length ? here.reduce((a, b) => a.d >= b.d ? a : b) : null; };
      const hg = (m, p) => { const g = m && G.gens[m[p]]; return g && hereOf(p).includes(g) ? g : null; };
      const gone = new Set(), heavyOk = new Set(), xOk = new Set();
      // 不穏をしずめる段階（人は、しずめる武将を選ぶ。しずめないこともできる）
      for (const p of zoc) {
        const v = G.prov[p]; if (!v.unrest) continue;
        const sg = isH(pid) ? hg(hSup, p) : bestOf(p);
        if (sg) { sg.noMove = true; const r = d6(); if (r <= sg.d) { v.unrest = false; hj(isH(pid), `${pl.name}の${gname(sg)}（内政${sg.d}）が${PROV[p].ja}の不穏をしずめる判定：サイコロ${r} → しずめた`); } else { if (sg.role === "vassal") sg.reason = true; hj(isH(pid), `${pl.name}の${gname(sg)}（内政${sg.d}）が${PROV[p].ja}の不穏をしずめる判定：サイコロ${r} → 失敗`); } }
        if (v.unrest && revoltCheck(p, pid, `${PROV[p].ja}の不穏がしずまらないまま年貢を取ったため`)) gone.add(p);
      }
      // 重税の段階
      for (const p of zoc) {
        if (gone.has(p)) continue;
        if (S.taxSkip && isH(pid) && !hTake.has(p)) continue; // 税を取らない国では重税もしない
        const v = G.prov[p]; const best = bestOf(p);
        const tg = isH(pid) ? hg(hHeavy, p) : (best && best.d >= S.ai.heavyTaxDA && interior(p) && !v.famine && !(v.christian && !pl.christian) ? best : null);
        if (!tg) continue;
        tg.noMove = true;
        // 18-6-3：キリシタン大名でなければ、キリスト教の国の税は重税と同じ判定で取る。成功すれば普通の税（この年だけ）。キリシタンの武将はできない
        if (S.xian && v.christian && !pl.christian) {
          if (tg.christian) continue;
          const r = d6();
          if (r <= tg.d) { xOk.add(p); hj(isH(pid), `${pl.name}の${gname(tg)}（内政${tg.d}）のキリスト教の国${PROV[p].ja}での税の判定：サイコロ${r} → 成功（普通の税を取る）`); }
          else { if (tg.role === "vassal") tg.reason = true; hj(isH(pid), `${pl.name}の${gname(tg)}（内政${tg.d}）のキリスト教の国${PROV[p].ja}での税の判定：サイコロ${r} → 失敗、不穏になった`); if (unrestAndRevolt(p, pid, `${pl.name}の${gname(tg)}がキリスト教の国${PROV[p].ja}で税の判定に失敗したため`)) gone.add(p); }
          continue;
        }
        const r = d6();
        if (r <= tg.d) { heavyOk.add(p); hj(isH(pid), `${pl.name}の${gname(tg)}（内政${tg.d}）の${PROV[p].ja}での重税の判定：サイコロ${r} → 成功`); }
        else { if (tg.role === "vassal") tg.reason = true; hj(isH(pid), `${pl.name}の${gname(tg)}（内政${tg.d}）の${PROV[p].ja}での重税の判定：サイコロ${r} → 失敗、不穏になった`); if (unrestAndRevolt(p, pid, `${pl.name}の${gname(tg)}が${PROV[p].ja}で重税に失敗したため`)) gone.add(p); }
      }
      // 取り立ての段階
      for (const p of zoc) {
        if (gone.has(p)) continue;
        const v = G.prov[p];
        if (S.taxSkip && isH(pid) && !hTake.has(p)) continue; // 人が「税を取らない」にした国
        if (unrestCard[pid] && (isH(pid) ? !hTake.has(p) : pl.funds + income >= salaries + 5)) continue; // 国内不穏：取らなくてよければ取らない
        if (unrestCard[pid]) { if (unrestAndRevolt(p, pid, `「国内不穏」のカードのある年に${PROV[p].ja}で税を取ったため`)) continue; }
        let base = v.ctl === "C" ? PROV[p].w : Math.floor(PROV[p].w / 2);
        let mult = 1;
        if (v.famine) mult = v.harvest ? 0.5 : 0;
        else if (v.harvest && !v.crop) mult = 2; else if (v.crop && !v.harvest) mult = 0.5;
        if (v.christian && !pl.christian && !xOk.has(p)) mult = 0;
        const heavy = heavyOk.has(p);
        // 8-3：重税に成功すると2倍。豊作なら3倍、凶作なら普通、飢饉なら0
        let t = heavy ? (mult === 2 ? base * 3 : mult === 0.5 ? base : Math.floor(base * mult * 2)) : Math.floor(base * mult);
        income += t;
      }
      // 金山と交易（支配していれば必ず）
      if (S.sadoToEchigo && G.prov.Echigo && G.prov.Sado && G.prov.Echigo.owner === pid && G.prov.Sado.gold && G.prov.Sado.owner !== pid) income += PROV.Sado.gold;
      for (const p of zoc) { const v = G.prov[p]; if (v.gold) income += PROV[p].gold; if (v.euro) income += 10; if (S.chinaTrade && p === "Chikuzen" && !v.chinaBattle) income += 10; }
      pl.funds += income; pl.lastIncome = income;
      // 石川五右衛門：ほかの大名1人から軍資金3を盗む。盗まれた側は処刑の判定ができる
      for (const g of gensOf(pid).filter(x => x.sp === "goemon")) {
        const vs = order.filter(q => q !== pid && G.players[q].alive && !allied(q, pid) && G.players[q].funds > 0).sort((a, b) => G.players[b].funds - G.players[a].funds);
        if (!vs.length) continue;
        const q = vs[0], vd = daimyo(q);
        if (vd && execCheck(vd, g)) { log(`${pn(q)}が石川五右衛門を捕らえ、釜ゆでにした`, "treach"); removeGen(g, "捕らえられて釜ゆでにされた"); continue; }
        const n = Math.min(3, G.players[q].funds); G.players[q].funds -= n; pl.funds += n; log(`${pl.name}の石川五右衛門が${pn(q)}から軍資金${n}を盗んだ`, "money");
      }
      // キリシタン大名になるか：キリスト教の国の石高が3分の1以上なら
      if (!pl.christian && !(S.xian && isH(pid))) { const cw = zoc.filter(p => G.prov[p].christian).reduce((s, p) => s + PROV[p].w, 0), tw = zoc.reduce((s, p) => s + PROV[p].w, 0); const dm = daimyo(pid); if (dm && cw * 3 >= tw && cw > 0 && G.prov[dm.loc] && G.prov[dm.loc].christian) { if (S.xian) convertDaimyo(pid); else { pl.christian = true; log(`${pl.name}の大名${gname(dm)}がキリシタン大名になった`, "event"); } } }
      // 加増：謀反の値が2以下の家臣に1（余裕があれば）
      if (isH(pid)) yield* humanRetain(pid);
      else {
      for (const g of gensOf(pid)) if (g.role === "vassal" && treacheryValue(g) <= 2 && pl.funds > reserveNeed(pid) * 2 + 1 && salTotal(pid) + 1 <= salCap(pid)) { g.raise += 1; }
      // 給料が国力の半分をこえていれば、こえた分だけ家臣を処罰する（理由のある家臣から、能力の低い順に）
      punishOver(pid, income);
      }
      // 給料
      const vs = gensOf(pid).filter(g => g.role === "vassal").sort((a, b) => (b.c + b.d + b.p) - (a.c + a.d + a.p));
      const unpaid = [];
      for (const g of vs) { if (isH(pid) && G.noPay && G.noPay.includes(g.id)) { unpaid.push(g); continue; } if (pl.funds >= salary(g)) pl.funds -= salary(g); else unpaid.push(g); }
      if (isH(pid)) G.noPay = null;
      if (unpaid.length) { bankrupt(pid, "給料を払えない"); commitTreachery(pid, unpaid, null); }
    }
    for (const p of PIDS) G.prov[p].chinaBattle = false;
  }

  // ----- 恭順 -----
  function obeyTargets(p){ return G.prov[p].neutrals.filter(n => n.type !== "I" && !n.xian).sort((a, b) => (a.iso - b.iso) || a.cv - b.cv); }
  function obeyTry(pid, g, p, tgt){
    const v = G.prov[p], pr = g.role === "daimyo" ? prestige(pid) : g.p;
    const r = d6();
    const tl = neuLabel(tgt);
    hj(isH(pid), `${gname(g)}（威信${pr}）の${PROV[p].ja}の${tl}への服従工作の判定：サイコロ${r} → ${r === 6 ? "反発（新しい勢力が出る）" : r <= pr ? "従わせた（5減る）" : "失敗"}`);
    if (r === 6) { if (g.role === "vassal") g.reason = true; (tgt.type === "P" || tgt.type === "R") ? neutralCheck(p, tgt.type === "R" ? 1 : 0, tgt.type, null, false, `${gname(g)}の服従工作が反発を招いたため（サイコロ6）`) : neutralCheck(p, 0, "N", null, true, `${gname(g)}の服従工作が反発を招いたため（サイコロ6）`); log(`${pn(pid)}の${gname(g)}が${PROV[p].ja}で服従工作をしたが、かえって反発を招いた`, "minor"); }
    else if (r <= pr) { { const R = rec(g); R.obey++; if (!R.obeyProv.includes(PROV[p].ja)) R.obeyProv.push(PROV[p].ja); } const got = Math.min(5, tgt.cv); tgt.cv -= 5; if (tgt.cv <= 0) v.neutrals.splice(v.neutrals.indexOf(tgt), 1); log(`${pn(pid)}の${gname(g)}が${PROV[p].ja}の${tl}を従わせた（サイコロ${r}）`, pid === S.human ? "" : "minor"); if (S.ai.obeyGivesFort) addFort(p, pid, got); }
    else if (pid === S.human) log(`${pn(pid)}の${gname(g)}が${PROV[p].ja}の${tl}に服従工作をしたが、うまくいかなかった（サイコロ${r}）`);
  }
  function* obediencePhase(order){
    G.stage = "服従工作"; G.actor = null;
    for (const pid of order) { G.actor = pid; yield* showNow();
      if (!G.players[pid].alive) continue;
      if (pid === S.human) {
        const opts = [];
        const TG = {};
        for (const p of zocList(pid)) { const ts = obeyTargets(p); if (!ts.length) continue; TG[p] = ts; for (const g of gensAt(pid, p).filter(canObey)) opts.push({ gid: g.id, name: gname(g), p, pj: PROV[p].ja, pr: g.role === "daimyo" ? prestige(pid) : g.p, neu: ts.map(n => ({ cv: n.cv, type: n.type, label: neuLabel(n) })) }); }
        if (!opts.length) continue;
        const ans = (yield { type: "obey", opts }) || [];
        for (const it of ans) { const gid = typeof it === "number" ? it : it.gid, ti = typeof it === "number" ? 0 : (it.t || 0); const g = G.gens[gid]; if (!g || g.owner !== pid || !canObey(g) || !TG[g.loc]) continue; const tgt = TG[g.loc][ti]; if (!tgt || !G.prov[g.loc].neutrals.includes(tgt) || !inZoc(g.loc, pid)) continue; obeyTry(pid, g, g.loc, tgt); }
        continue;
      }
      for (const p of zocList(pid)) {
        const v = G.prov[p];
        for (const g of gensAt(pid, p).filter(canObey)) {
          const cands = v.neutrals.filter(n => n.type !== "I" && !n.xian).sort((a, b) => (a.iso - b.iso) || a.cv - b.cv); const tgt = cands[0]; if (!tgt) break;
          const pr = g.role === "daimyo" ? prestige(pid) : g.p;
          if (pr < S.ai.obeyPrestige) continue;
          const r = d6();
          if (r === 6) { if (g.role === "vassal") g.reason = true; (tgt.type === "P" || tgt.type === "R") ? neutralCheck(p, tgt.type === "R" ? 1 : 0, tgt.type, null, false, `${gname(g)}の服従工作が反発を招いたため（サイコロ6）`) : neutralCheck(p, 0, "N", null, true, `${gname(g)}の服従工作が反発を招いたため（サイコロ6）`); log(`${pn(pid)}の${gname(g)}が${PROV[p].ja}で服従工作をしたが、かえって反発を招いた`, "minor"); }
          else if (r <= pr) { { const R = rec(g); R.obey++; if (!R.obeyProv.includes(PROV[p].ja)) R.obeyProv.push(PROV[p].ja); } const got = Math.min(5, tgt.cv); tgt.cv -= 5; if (tgt.cv <= 0) v.neutrals.splice(v.neutrals.indexOf(tgt), 1); if (S.ai.obeyGivesFort) { addFort(p, pid, got); log(`${pn(pid)}の${gname(g)}が${PROV[p].ja}の中立勢力を従わせ、城${got}を得た`, "minor"); } }
        }
      }
    }
  }

  // ----- 行軍 -----
  function seaCost(s, pid){ const sea = G.sea[s]; if (sea.owner !== null && allied(sea.owner, pid)) return 1; if (!SEAS[s].pirate || sea.owner === null) return 5; return 10; }
  function routes(from, pid, maxSteps){
    const MX = maxSteps || 3;
    // 3国まで（海は1つまで、海も1つとかぞえる）。ZOC 外や敵兵のいる国に入ったらそこで止まる
    const res = {}; const q = [{ p: from, steps: 0, sea: null, path: [], cross: 0 }];
    const seen = {};
    while (q.length) {
      const c = q.shift();
      const key = c.p + "|" + (c.sea ? 1 : 0);
      if (seen[key] !== undefined && seen[key] <= c.steps) continue; seen[key] = c.steps;
      if (c.p !== from) { if (!res[c.p] || res[c.p].steps > c.steps || (res[c.p].seaCost > (c.sea ? seaCost(c.sea, pid) : 0))) res[c.p] = { steps: c.steps, path: c.path, sea: c.sea, seaCost: c.sea ? seaCost(c.sea, pid) : 0 }; }
      if (c.p !== from && (!(inZoc(c.p, pid) || inAllyZoc(c.p, pid)) || enemyFreeIn(c.p, pid).length)) continue;
      if (c.steps >= MX) continue;
      for (const a of PROV[c.p].adj) q.push({ p: a, steps: c.steps + 1, sea: c.sea, path: c.path.concat([a]) });
      if (!c.sea && c.steps + 2 <= MX) for (const s of PROV[c.p].sea) for (const a of SEAS[s].prov) if (a !== c.p) q.push({ p: a, steps: c.steps + 2, sea: s, path: c.path.concat([a]) });
    }
    return res;
  }
  function defenseOf(p, pid){
    let d = neutralPower(p);
    for (const q of playersWithPower(p, false)) if (q !== pid && !allied(q, pid)) d += cvAt(p, q) + fortAt(p, q);
    return d;
  }
  function* marchPhase(order){
    G.seg++; const k0 = G.seg % 2 === 1 ? 0 : 1;
    const pend = new Set();
    G.stage = "出陣"; G.actor = null;
    G.helpPend = [];
    // 出陣の前に、同盟国に出陣を頼む話を決める（兵は同盟国の出陣の番に動く）
    if (S.ally2 && G.players[S.human] && G.players[S.human].alive) yield* humanHelpPre(S.human, pend);
    for (const pid of order) { G.actor = pid; yield* showNow();
      const pl = G.players[pid]; if (!pl.alive) continue;
      { const mine = G.helpPend.filter(x => x.q === pid); G.helpPend = G.helpPend.filter(x => x.q !== pid); for (const x of mine) yield* runHelp(x, pend); }
      if (pid === S.human) { yield* humanMarch(pid, k0, pend); continue; }
      // 国の外にいる兵：とどまる費用を払うと給料が払えなくなるなら、となりの自分の国へ引き上げる
      for (const p of PIDS) {
        const u = G.prov[p].units[pid]; if (!u || u.cv - u.holed <= 0) continue;
        if (inZoc(p, pid) || inAllyZoc(p, pid) || enemyFreeIn(p, pid).length) continue;
        const leaders = gensAt(pid, p).filter(g => !g.noMove && !g.holed && !g.marched); if (!leaders.length) continue;
        let outCost = 0; for (const q of PIDS) { const v = G.prov[q].units[pid]; if (v && !inZoc(q, pid) && !inAllyZoc(q, pid)) outCost += groups(v.cv) * 3; }
        if (pl.funds - outCost >= reserveNeed(pid)) continue;
        const back = PROV[p].adj.filter(a => (inZoc(a, pid) || inAllyZoc(a, pid)) && enemyFreeIn(a, pid).length === 0);
        if (!back.length) continue;
        const cv = u.cv - u.holed, cost = groups(cv);
        if (pl.funds < cost) continue;
        pl.funds -= cost;
        yield* doMarch(pid, p, [back.sort((a, b) => fortAt(b, pid) - fortAt(a, pid))[0]], cv, leaders, cost, pend);
      }
      // 中立勢力の国を取る：となりの中立勢力だけの国へ、威信の高い家臣と兵を送り、城を建て、調略のお金で部分支配→服従工作
      for (let tries = 0; k0 === 0 && S.ai.neutralProject && tries < 3; tries++) {
        let pickP = null;
        for (const from of PIDS) {
          if (!inZoc(from, pid) || cvAt(from, pid) < 2 || enemyFreeIn(from, pid).length) continue;
          const lead = gensAt(pid, from).filter(g => g.role !== "daimyo" && !g.noMove && !g.holed && !g.marched).sort((a, b) => (b.p * 2 + b.d) - (a.p * 2 + a.d))[0];
          if (!lead || lead.p < 2) continue;
          // 兵1と武将1人で行く
          for (const t of PROV[from].adj) {
            const v = G.prov[t];
            if (PROV[t].w <= 0 || inZoc(t, pid) || v.owner !== null || enemyFreeIn(t, pid).length || !v.neutrals.length || isProject(t, pid)) continue;
            if (v.neutrals.every(n => n.type === "I")) continue;
            // 翌年、調略のお金で部分支配できる見込みのある国だけ（中立勢力＋ほかの大名の勢力を上回る額）
            const opp = opposition(t, pid), have = 5 + 1 + lead.c;
            const needNext = Math.ceil(opp * 1.2) + 1 - have;
            const canPay = pl.funds - 11 - Math.max(0, 10 - lead.d) - reserveNeed(pid) + (pl.lastIncome || 0) - gensOf(pid).reduce((x, g) => x + salary(g), 0);
            if (needNext > canPay) continue;
            const sc = PROV[t].w * 2 - needNext;
            if (!pickP || sc > pickP.sc) pickP = { from, t, lead, sc };
          }
        }
        if (!pickP) break;
        // 中立勢力は攻めてこないので、行軍費・とどまる費用・城の費用が払えればよい
        const need = 5 + 3 * 2 + Math.max(0, 10 - pickP.lead.d) + reserveNeed(pid);
        if (pl.funds < need) break;
        pl.funds -= 5;
        yield* doMarch(pid, pickP.from, [pickP.t], 1, [pickP.lead], 5, pend);
        log(`${pl.name}は${gname(pickP.lead)}を${PROV[pickP.t].ja}へ送り、中立勢力を従わせにかかった`, "minor");
        { const fc = Math.max(0, 10 - pickP.lead.d);
          if (hasCard(pid, "44") && pl.funds - fc >= reserveNeed(pid)) { useCard(pid, "44"); pl.funds -= fc; addFort(pickP.t, pid, 5); (G.overnight || (G.overnight = {}))[pickP.t + "|" + pid] = G.year; log(`${pl.name}が「一夜城」で${PROV[pickP.t].ja}にすぐ城を建てた`, "card"); } }
      }
      // 戦うのは最後：中立勢力を従わせている途中（取りに行った国、自分の国の中立勢力）があれば、攻めには出ない
      // ただし、ほかの大名をまとめたより強くなったら（最後の段階）、攻めに出る
      if (S.ai.obeyFirst && PIDS.some(p => isProject(p, pid)) && !(totalPower(pid) >= order.filter(q => q !== pid && G.players[q].alive).reduce((x, q) => x + totalPower(q), 0))) continue;
      const starts = PIDS.filter(p => cvAt(p, pid) > 0 && gensAt(pid, p).some(g => !g.noMove && !g.holed && !g.marched && canLead(g)));
      for (const from of starts) {
        const u = G.prov[from].units[pid]; if (!u) continue;
        if (u.noMarch === G.seg) continue;
        const avail = u.cv - u.holed;
        if (avail <= 0) continue;
        const leaders = gensAt(pid, from).filter(g => !g.noMove && !g.holed && !g.marched && canLead(g));
        if (!leaders.length) continue;
        // 守りに残す兵
        const thr = threat(from, pid);
        let keep = 0;
        if (thr > 0) keep = Math.max(0, Math.ceil(thr * 0.6) - fortAt(from, pid));
        if (enemyFreeIn(from, pid).length) continue; // 敵と同じ国にいるときは動かない（戦う）
        let army = avail - Math.min(avail, keep);
        if (army < 3) continue;
        const forced = hasCard(pid, "43") && G.players[pid].forced !== G.year;
        const R = routes(from, pid, forced ? 4 : 3);
        let best = null;
        for (const t in R) {
          const v = G.prov[t]; if (PROV[t].w === 0 && !G.prov[t].gold) continue;
          if (v.owner !== null && v.owner !== pid && allied(v.owner, pid)) {
            // 同盟国：破ってでも攻めるか
            if (!(army >= defenseOf(t, pid) * 3 + 10)) continue;
          }
          if (playersWithPower(t, false).some(q => q !== pid && allied(q, pid) && (cvAt(t, q) || fortAt(t, q))) && !(army >= defenseOf(t, pid) * 3 + 10)) continue;
          const def = defenseOf(t, pid);
          const mineThere = inZoc(t, pid);
          if (mineThere && def === 0) continue;
          const jh = jointHelp(t, pid);
          if (def > 0 && army + jh.help < S.ai.attackRatio * def) continue;
          if (def === 0 && inZoc(t, pid)) continue;
          const val = (jh.joint ? 100 : 0) + (PROV[t].w + (G.prov[t].gold ? PROV[t].gold : 0) + (G.prov[t].euro ? 10 : 0)) / (1 + def / 10) - R[t].steps * 0.5 - (R[t].sea ? 2 : 0);
          if (!best || val > best.val) best = { t, val, r: R[t] };
        }
        if (!best) {
          // 攻める先がなければ、となりの空いた国へ武将と少しの兵を送って城を建てる（そこから調略で部分支配を取る）
          if (k0 !== 0) continue;
          const lead = leaders.filter(g => g.role !== "daimyo").sort((a, b) => b.d - a.d)[0]; if (!lead) continue;
          const cand = PROV[from].adj.filter(t => (PROV[t].w > 0 || G.prov[t].gold) && !inZoc(t, pid) && !fortAt(t, pid) && enemyFreeIn(t, pid).length === 0 && !(G.prov[t].owner !== null && allied(G.prov[t].owner, pid)) && !gensOf(pid).some(g => g.loc === t));
          if (!cand.length) continue;
          const t = cand.sort((a, b) => (PROV[b].w - defenseOf(b, pid)) - (PROV[a].w - defenseOf(a, pid)))[0];
          const need = 5 + 3 * 2 + Math.max(0, 10 - lead.d) + reserveNeed(pid) + S.ai.saveBeforeOut;
          if (pl.funds < need || army < 3) continue;
          pl.funds -= 5;
          yield* doMarch(pid, from, [t], 3, [lead], 5, pend);
          continue;
        }
        // 費用：ZOC 外で止まるので 5／10兵、海は上乗せ
        const endOutside = !(inZoc(best.t, pid) || inAllyZoc(best.t, pid));
        const leader = leaders.find(g => g.naval && best.r.sea) || leaders.reduce((a, b) => a.c >= b.c ? a : b);
        const per = (endOutside ? 5 : 1) + (best.r.sea ? (leader.naval ? 1 : best.r.seaCost) : 0);
        // 着いた先で国の外にとどまる費用（3／10兵）を、この年の残りぶん払えるときだけ
        const stay = endOutside ? 3 * (2 - k0) : 0;
        // 翌年もふくめて余裕があるときだけ：払うべきお金の warYears 年分＋戦の費用（3回分）＋貯金
        const warCost = groups(army) * 5;
        const margin = mustPay(pid) * S.ai.warYears + warCost + S.ai.saveBeforeOut;
        if (pl.funds < margin) continue;
        const can = Math.floor((pl.funds - mustPay(pid) * S.ai.warYears - S.ai.saveBeforeOut) / (per + stay + 3)) * 10;
        if (can < 3) continue;
        army = Math.min(army, can);
        if (army < 3) continue;
        // 同盟を破るか
        const allyHit = new Set(); const o = G.prov[best.t].owner; if (o !== null && o !== pid && allied(o, pid)) allyHit.add(o);
        for (const q of playersWithPower(best.t, false)) if (q !== pid && allied(q, pid)) allyHit.add(q);
        let ok = true;
        for (const q of allyHit) {
          const al = G.alliances.find(x => (x.a === pid && x.b === q) || (x.a === q && x.b === pid)); if (!al) continue;
          if (S.ally2) { if (betray2(pid, q)) breakAlliance(al, pid, `${PROV[best.t].ja}へ攻め入るため`); else ok = false; continue; }
          const pr = Math.max(0, S.alliance.breakBase - S.alliance.breakPerPrestige * prestige(pid));
          if (rnd() < pr) breakAlliance(al, pid, `${PROV[best.t].ja}へ攻め入るため`); else ok = false;
        }
        if (!ok) continue;
        const cost = groups(army) * per; pl.funds -= cost;
        if (forced && best.r.steps === 4) { useCard(pid, "43"); pl.forced = G.year; log(`${pl.name}が「強行軍」で4国先の${PROV[best.t].ja}へ攻め込んだ`, "card"); }
        yield* doMarch(pid, from, best.r.path, army, [leader], cost, pend);
      }
    }
    // 国の外にとどまる兵の費用（3／10兵）
    for (const p of PIDS) for (const pid of playersIn(p)) {
      if (!G.players[pid].alive) continue;
      const u = G.prov[p].units[pid];
      if (inZoc(p, pid) || inAllyZoc(p, pid) || u.entered === G.seg || u.paid) continue;
      let c = groups(u.cv) * 3;
      if (G.players[pid].funds < c && S.ai.shedByAssault) {
        // 払える数まで減らす（払える10兵ごとのまとまりを残す）
        const keepCv = Math.floor(G.players[pid].funds / 3) * 10;
        const sh = shedByAssault(pid, Math.max(0, u.cv - u.holed - keepCv), p);
        if (!G.prov[p].units[pid]) continue;
        c = groups(u.cv) * 3;
      }
      if (G.players[pid].funds >= c) { G.players[pid].funds -= c; u.paid = c; }
      else { const cv = u.cv; delete G.prov[p].units[pid]; for (const g of gensAt(pid, p)) if (!fortAt(p, pid)) killGeneral(g, "兵に逃げられ討たれた"); else g.holed = true; unrestAndRevolt(p, pid, `${pn(pid)}が${PROV[p].ja}の兵${cv}の費用を払えず、兵が逃げたため`); bankrupt(pid, `${PROV[p].ja}の兵${cv}の費用を払えない`); }
    }
    for (const p of pend) if (!G.prov[p].checked) { const ent = playersIn(p).filter(q => G.prov[p].units[q].entered === G.seg); neutralCheck(p, 0, "N", ent.length === 1 ? ent[0] : null, false, `今年、誰かが判定のすんでいない${PROV[p].ja}に入ったため（ルール16-1-3）`); }
    for (const g of Object.values(G.gens)) if (!lonelyOk(g)) killGeneral(g, "敵地でひとり取り残され討たれた");
  }
  // 人の行軍：出す国・行き先・兵の数・率いる武将を1つずつ選ぶ。「終わり」で次へ
  function marchOptions(pid){
    const pl = G.players[pid], out = [];
    const forced = hasCard(pid, "43") && pl.forced !== G.year;
    for (const from of PIDS) {
      const u = G.prov[from].units[pid]; const avail = u ? u.cv - u.holed : 0;
      if (avail <= 0 || (u && u.noMarch === G.seg)) continue;
      if (enemyFreeIn(from, pid).length) continue;
      const leaders = gensAt(pid, from).filter(g => !g.noMove && !g.holed && !g.marched && canLead(g));
      if (!leaders.length) continue;
      const R = routes(from, pid, forced ? 4 : 3), dests = [];
      for (const t in R) {
        const endOutside = !(inZoc(t, pid) || inAllyZoc(t, pid));
        const o = G.prov[t].owner;
        dests.push({ t, tj: PROV[t].ja, path: R[t].path, steps: R[t].steps, sea: R[t].sea ? 1 : 0, seaCost: R[t].seaCost, outside: endOutside ? 1 : 0, def: defenseOf(t, pid), owner: o, ally: o !== null && o !== pid && allied(o, pid) ? 1 : 0, w: PROV[t].w });
      }
      if (!dests.length) continue;
      const others = gensAt(pid, from).filter(g => !g.noMove && !g.holed && !g.marched);
      out.push({ from, fj: PROV[from].ja, avail, leaders: leaders.map(g => ({ gid: g.id, name: gname(g), c: g.c, naval: g.naval ? 1 : 0 })), others: others.map(g => ({ gid: g.id, name: gname(g), c: g.c })), dests });
    }
    return out;
  }
  function* humanMarch(pid, k0, pend){
    const pl = G.players[pid];
    for (let n = 0; n < 40; n++) {
      const opts = marchOptions(pid);
      // 出陣できる兵がもう無い：だまって番を終えず、はっきり知らせてから次の家の番にする
      if (!opts.length) { yield* showNow(); yield { type: "judge", now: 1, turnEnd: 1, lines: [n === 0 ? "あなたの番：出陣できる兵がいないので、今回は出陣しません。" : "あなたの番：ほかに出陣できる兵がもういないので、あなたの出陣はここで終わりです。"].concat(["このあと、ほかの家が今年の順番どおり1家ずつ出陣します（攻めてくることがあります）。"]) }; return; }
      const a = yield { type: "march", round: k0 + 1, funds: pl.funds, opts, forced: hasCard(pid, "43") && pl.forced !== G.year };
      if (!a) { yield* showNow(); yield { type: "judge", now: 1, turnEnd: 1, lines: ["あなたの番：出陣を終えました。", "このあと、ほかの家が今年の順番どおり1家ずつ出陣します（攻めてくることがあります）。"] }; return; }
      const o = opts.find(x => x.from === a.from); if (!o) continue;
      const d = o.dests.find(x => x.t === a.to); if (!d) continue;
      const g = G.gens[a.gid]; if (!g || !o.leaders.some(x => x.gid === g.id)) continue;
      const cv0 = Math.max(1, Math.min(o.avail, Math.floor(a.cv) || 0));
      // 途中の国（自分か同盟の国）で兵を残せる。残す兵の費用は1（10ごと）。まとめた方が安ければ、まとめて数える（12-6-2）
      const drops = [];
      for (const dp of (a.drops || [])) { const n = Math.floor(dp.n) || 0; const i = d.path.indexOf(dp.p); if (n > 0 && i >= 0 && i < d.path.length - 1 && (inZoc(dp.p, pid) || inAllyZoc(dp.p, pid))) drops.push({ p: dp.p, n }); }
      const dropN = Math.min(cv0 - 1, drops.reduce((t, x) => t + x.n, 0));
      const cv = cv0 - Math.max(0, dropN);
      const per = (d.outside ? 5 : 1) + (d.sea ? (g.naval ? 1 : d.seaCost) : 0);
      const cost = Math.min(groups(cv) * per + drops.reduce((t, x) => t + groups(x.n), 0), groups(cv0) * per);
      const tag = (a.tag || []).map(id => G.gens[id]).filter(x => x && x !== g && o.others.some(y => y.gid === x.id));
      if (pl.funds < cost) { log(`${pl.name}は軍資金が足りず、${PROV[a.to].ja}へ出られなかった（${cost}要る）`); continue; }
      // 同盟の相手の国なら、同盟を破る
      const hit = new Set(); if (d.ally) hit.add(d.owner);
      for (const q of playersWithPower(a.to, false)) if (q !== pid && allied(q, pid)) hit.add(q);
      for (const q of hit) { const al = G.alliances.find(x => (x.a === pid && x.b === q) || (x.a === q && x.b === pid)); if (al) breakAlliance(al, pid, `${PROV[a.to].ja}へ攻め入るため`); }
      pl.funds -= cost;
      if (d.steps === 4) { useCard(pid, "43"); pl.forced = G.year; log(`${pl.name}が「強行軍」で4国先の${PROV[a.to].ja}へ攻め込んだ`, "card"); }
      log(`${pl.name}の${gname(g)}${tag.length ? "（" + tag.map(gname).join("・") + "もいっしょ）" : ""}が兵${cv0}をひきいて${PROV[a.from].ja}から${PROV[a.to].ja}へ向かった（費用${cost}）`);
      if (dropN > 0) { let left = dropN; for (const x of drops) { const n = Math.min(x.n, left); if (n <= 0) break; G.prov[a.from].units[pid].cv -= n; const t = U(x.p, pid); t.cv += n; t.noMarch = G.seg; left -= n; log(`途中の${PROV[x.p].ja}に兵${n}を残した`); } }
      yield* doMarch(pid, a.from, d.path, cv, [g].concat(tag), cost, pend);
      { const at = g.loc, fc = Math.max(0, 10 - g.d);
        if (G.gens[g.id] && hasCard(pid, "44") && !inZoc(at, pid) && !fortAt(at, pid) && pl.funds >= fc && (yield* yn("一夜城", `${PROV[at].ja}に「一夜城」ですぐ城（5）を建てられます（費用${fc}・軍資金${pl.funds}）。使いますか。`, "使う", "使わない"))) { useCard(pid, "44"); pl.funds -= fc; addFort(at, pid, 5); (G.overnight || (G.overnight = {}))[at + "|" + pid] = G.year; log(`${pl.name}が「一夜城」で${PROV[at].ja}にすぐ城を建てた`, "card"); } }
    }
  }
  let enterSeq = 0;
  function* doMarch(pid, from, path, cv, leaders, cost, pend){
    const uf = U(from, pid); uf.cv -= cv;
    for (const g of leaders) g.marched = true;
    let cur = from, prev = from;
    for (const p of path) {
      // 入る
      const ok = yield* enterProvince(pid, p, cur, cv);
      prev = cur; cur = p;
      if (!G.prov[p].checked) pend.add(p);
      const stop = !(inZoc(p, pid) || inAllyZoc(p, pid)) || enemyFreeIn(p, pid).length > 0 || !ok;
      if (stop) break;
    }
    for (const g of leaders) { g.loc = cur; tb(g); }
    yield* heirCheck();
    const u = U(cur, pid); u.cv += cv; u.entered = G.seg; u.paid = cost; u.from = prev; u.seq = ++enterSeq;
    if (!G.prov[cur].checked) pend.add(cur);
    if (uf.cv <= 0 && !uf.holed) { delete G.prov[from].units[pid]; }
  }
  function* enterProvince(pid, p, from, cv){
    // 同盟 2：国の持ち主の同盟国が援軍を出すか（守る側が決める前）
    if (S.ally2) { const o = G.prov[p].owner; if (o !== null && o !== pid && !allied(o, pid) && G.players[o].alive) yield* reinforceAt(p, o); }
    // 守る側の決断
    for (const q of playersIn(p).concat(Object.values(G.gens).filter(g => g.loc === p && !g.holed).map(g => g.owner))) {
      if (q === pid || allied(q, pid) || !G.players[q].alive) continue;
      yield* defenderDecision(q, p, from, cv, pid);
    }
    return true;
  }
  function* defenderDecision(q, p, from, atkCv, atk){
    const u = G.prov[p].units[q]; const free = u ? u.cv - u.holed : 0;
    const gs = gensAt(q, p).filter(g => !g.holed);
    if (u && u.decided === G.seg && free > 0) return; // 決めたことは続ける
    const fort = fortAt(p, q);
    const retreatTo = PROV[p].adj.filter(a => a !== from && (inZoc(a, q) || (!S.ally2 && inAllyZoc(a, q))) && enemyFreeIn(a, q).length === 0);
    if (isH(q) && (free > 0 || gs.length)) {
      const room = Math.max(0, fort - (u ? u.holed : 0));
      const a = (yield { type: "defend", pj: PROV[p].ja, atk: pn(atk), atkCv, free, fort, room: gs.length ? room : 0,
        gens: gs.map(g => ({ gid: g.id, name: gname(g) })), dests: retreatTo.map(t => ({ t, tj: PROV[t].ja })) }) || {};
      let left = free;
      const hole = gs.length ? Math.max(0, Math.min(left, room, Math.floor(a.hole) || 0)) : 0;
      if (hole > 0) { u.holed += hole; left -= hole; }
      for (const t of retreatTo) { const n = Math.max(0, Math.min(left, Math.floor((a.ret || {})[t]) || 0)); if (n > 0) { moveUnits(q, p, t, n, []); left -= n; } }
      if (left > 0 && G.prov[p].units[q]) G.prov[p].units[q].decided = G.seg;
      for (const g of gs) {
        const c = (a.gen || {})[g.id];
        if (c === "hole" && fort > 0) g.holed = true;
        else if (c && retreatTo.includes(c)) { g.loc = c; g.holed = false; g.marched = true; tb(g); }
      }
      // 兵がいなくなった国に残った武将は、こもるか退く（13-1-7）
      if (left <= 0) for (const g of gensAt(q, p).filter(g => !g.holed)) {
        if (fort > 0) g.holed = true; else if (retreatTo.length) g.loc = retreatTo[0]; else killGeneral(g, `${PROV[p].ja}で逃げ場を失い討たれた`);
      }
      { const parts = []; if (left > 0) parts.push(`兵${left}が残って戦う`); if (hole) parts.push(`兵${hole}が城にこもる`); if (free - left - hole > 0) parts.push(`兵${free - left - hole}が退く`); if (!free) parts.push("武将だけで、こもるか退く"); log(`${pn(q)}は${PROV[p].ja}で、${parts.join("・")}`); }
      return;
    }
    // 攻めこまれたら（ユーザーの決まり）：
    //  敵より兵が多い → 外で戦う
    //  敵以下で、城に入りきる → 全員こもる
    //  敵以下で、城に入りきらない → 入れない兵が半分より多ければ外で戦う、半分以下なら城の分だけこもり残りは見捨てる
    if (free > 0) {
      const foe = playersIn(p).filter(r => r !== q && !allied(r, q)).reduce((t, r) => t + freeCv(p, r), 0);
      const room = fort > 0 && gs.length ? Math.max(0, fort - u.holed) : 0;
      const friends = S.ally2 ? playersIn(p).filter(r => r !== q && allied(r, q)).reduce((t, r) => t + freeCv(p, r), 0) : 0;
      let fight;
      if (free + friends > foe) fight = true;
      else if (free <= room) fight = false;
      else if (room <= 0) fight = true;
      else fight = (free - room) / free > 0.5;
      if (fight) { u.decided = G.seg; log(`${pn(q)}は${PROV[p].ja}で、兵${free}が外で戦う`); return; }
      const h = Math.min(free, room); u.holed += h; for (const g of gs) g.holed = true;
      const rest = free - h; if (rest > 0) u.decided = G.seg;
      log(`${pn(q)}は${PROV[p].ja}で、兵${h}が城にこもる${rest > 0 ? "・兵" + rest + "は外に残す（見捨てる）" : ""}`);
      return;
    }
    // 兵のいない武将
    for (const g of gs) {
      if (fort > 0) g.holed = true;
      else if (retreatTo.length) g.loc = pick(retreatTo);
      else killGeneral(g, `${PROV[p].ja}で逃げ場を失い討たれた`);
    }
  }
  function moveUnits(q, from, to, cv, gs){
    const u = G.prov[from].units[q]; u.cv -= cv; if (u.cv <= 0 && !u.holed) delete G.prov[from].units[q];
    const t = U(to, q); t.cv += cv; t.noMarch = G.seg;
    for (const g of gs) { g.loc = to; g.holed = false; g.marched = true; tb(g); }
  }

  // ----- 戦い -----
  function* battlePhase(order){
    G.battling = true;
    try { yield* battleSteps(order); } finally { G.battling = false; }
  }
  function* battleSteps(order){
    // 援軍（同盟 2）
    yield* reinforce2();
    // 野戦
    for (const p of PIDS) { yield* fieldBattles(p); yield* showNow(); }
    for (const pl of G.players) if (pl.alive && !daimyo(pl.id) && !isH(pl.id)) newDaimyo(pl.id, null);
    yield* heirCheck();
    // 強襲
    for (const p of PIDS) { yield* assaults(p); yield* showNow(); }
    // 包囲
    for (const p of PIDS) { yield* encirclements(p); yield* showNow(); }
    for (const pl of G.players) if (pl.alive && !daimyo(pl.id) && !isH(pl.id)) newDaimyo(pl.id, null);
    yield* heirCheck();
    reinforceHome();
    for (const g of Object.values(G.gens)) if (!lonelyOk(g)) killGeneral(g, "敵地でひとり取り残され討たれた");
  }
  function sidesIn(p){
    const pls = playersIn(p).filter(q => freeCv(p, q) > 0 && G.players[q].alive);
    const sides = [];
    for (const q of pls) { let s = sides.find(sd => sd.every(r => allied(r, q))); if (s) s.push(q); else sides.push([q]); }
    return sides;
  }
  function sideCv(p, side){ return side.reduce((s, q) => s + freeCv(p, q), 0); }
  function sideGens(p, side){ return side.flatMap(q => gensAt(q, p).filter(g => !g.holed)); }
  function* fieldBattles(p){
    let guard = 0;
    while (guard++ < 20) {
      let sides = sidesIn(p);
      if (sides.length < 2) return;
      if (p === "Chikuzen") G.prov[p].chinaBattle = true;
      let A, D;
      if (sides.length > 2) {
        const rk = sides.map(s => ({ s, r: d6() + battleValue(sideGens(p, s)) })).sort((a, b) => a.r - b.r);
        hj(sides.some(s => s.some(isH)), `${PROV[p].ja}で3つ以上の勢力が戦う順の判定：${rk.map(x => pn(x.s[0]) + "（サイコロ＋武将で" + x.r + "）").join("・")}`);
        const x = rk[0].s, y = rk[1].s; if (sideCv(p, x) >= sideCv(p, y)) { A = x; D = y; } else { A = y; D = x; }
      } else {
        const [x, y] = sides;
        const ex = x.some(q => G.prov[p].units[q].entered === G.seg), ey = y.some(q => G.prov[p].units[q].entered === G.seg);
        if (ex && !ey) { A = x; D = y; } else if (ey && !ex) { A = y; D = x; }
        else {
          const zx = x.some(q => inZoc(p, q)), zy = y.some(q => inZoc(p, q));
          if (zx && !zy) { A = y; D = x; } else if (zy && !zx) { A = x; D = y; }
          else { const sx = Math.max(...x.map(q => G.prov[p].units[q].seq || 0)), sy = Math.max(...y.map(q => G.prov[p].units[q].seq || 0)); if (sx >= sy) { A = x; D = y; } else { A = y; D = x; } }
        }
      }
      payBattleCost(p, A); payBattleCost(p, D);
      if (!sideCv(p, A) || !sideCv(p, D)) continue;
      yield* fight(p, A, D);
    }
  }
  function payBattleCost(p, side){
    for (const q of side) {
      const u = G.prov[p].units[q]; if (!u || u.cv <= 0) continue;
      const need = groups(u.cv) * ((inZoc(p, q) || inAllyZoc(p, q)) ? 1 : 5) - (u.paid || 0);
      if (need <= 0) continue;
      if (G.players[q].funds >= need) { G.players[q].funds -= need; u.paid = (u.paid || 0) + need; }
      else {
        const cv = u.cv; delete G.prov[p].units[q];
        for (const g of gensAt(q, p)) { if (fortAt(p, q)) g.holed = true; else killGeneral(g, "兵に逃げられ討たれた"); }
        unrestAndRevolt(p, q, `${pn(q)}が${PROV[p].ja}の戦の費用を払えず、兵が逃げたため`); bankrupt(q, `${PROV[p].ja}の戦の費用を払えない（兵${cv}が逃げた）`);
      }
    }
  }
  function lossTo(p, side, dmg){
    // 損害を、兵の多さに比べて割りふる
    let tot = sideCv(p, side); if (tot <= 0) return;
    if (dmg >= tot) { for (const q of side) { const u = G.prov[p].units[q]; if (u) { u.cv -= (u.cv - u.holed); if (u.cv <= 0) delete G.prov[p].units[q]; } } return; }
    let left = dmg;
    side.forEach((q, i) => { const u = G.prov[p].units[q]; if (!u) return; const f = u.cv - u.holed; const take = i === side.length - 1 ? Math.min(f, left) : Math.min(f, Math.round(dmg * f / tot)); u.cv -= take; left -= take; });
    for (const q of side) { const u = G.prov[p].units[q]; if (u && u.cv <= 0) delete G.prov[p].units[q]; }
  }
  function hasCard(pid, id){ return G.players[pid] && G.players[pid].hand.includes(id); }
  function useCard(pid, id){ const h = G.players[pid].hand, k = h.indexOf(id); if (k < 0) return false; h.splice(k, 1); G.discard.push(id); return true; }
  // 38 策の実行：相手の戦のカードを打ち消す（相手も38で打ち消し返せる）
  function* negated(user, card, otherSide){
    for (const q of otherSide) {
      if (!hasCard(q, "38")) continue;
      if (isH(q) && !(yield* yn("策の実行", `${pn(user)}が「${CARD_NAME[card]}」を使いました。「策の実行」で打ち消しますか。`, "打ち消す", "使わない"))) continue;
      useCard(q, "38");
      if (hasCard(user, "38") && (!isH(user) || (yield* yn("策の実行", `${pn(q)}が「策の実行」で、あなたの「${CARD_NAME[card]}」を打ち消そうとしています。「策の実行」で打ち消し返しますか。`, "打ち消し返す", "使わない")))) { useCard(user, "38"); log(`${pn(q)}の「策の実行」は${pn(user)}の「策の実行」で打ち消された`, "card"); return false; }
      log(`${pn(q)}が「策の実行」で${pn(user)}の「${CARD_NAME[card]}」を打ち消した`, "card"); return true;
    }
    return false;
  }
  // 戦のカード：人は使うカードを選ぶ（使わなくてもよい）
  function* combatCard(side, ids, p, role){
    for (const q of side) {
      const h = G.players[q].hand;
      if (isH(q)) {
        const have = ids.filter(id => h.includes(id));
        if (!have.length) continue;
        const i = yield* pickOne("戦のカード", `${PROV[p].ja}の戦い（あなたは${role}側）。使うカードを選んでください。`, have.map(id => CARD_NAME[id]), "使わない");
        if (i < 0) continue;
        h.splice(h.indexOf(have[i]), 1); G.discard.push(have[i]); return { q, id: have[i] };
      }
      for (const id of ids) { const k = h.indexOf(id); if (k >= 0) { h.splice(k, 1); G.discard.push(id); return { q, id }; } }
    }
    return null;
  }
  function takeCombatCard(side, ids){
    for (const q of side) { const h = G.players[q].hand; for (const id of ids) { const k = h.indexOf(id); if (k >= 0) { h.splice(k, 1); G.discard.push(id); return { q, id }; } } }
    return null;
  }
  function deathChecks(p, gens, level, foes){
    // level: 6=E、1..5。1人死ぬごとに1つ下がる。相手に剣豪がいればサイコロ-1
    let lv = level;
    const sw = (foes || []).some(g => g.sword) ? 1 : 0;
    for (const g of gens.slice().sort((a, b) => (a.role === "daimyo") - (b.role === "daimyo"))) {
      if (lv <= 0) break;
      const rd = lv >= 6 ? 0 : d6(); const dead = lv >= 6 ? true : rd - sw <= lv;
      hj(isH(g.owner), lv >= 6 ? `戦死の判定：${gname(g)} → 全滅なので討ち死に` : `戦死の判定：${gname(g)}　サイコロ${rd}${sw ? "−1（相手に剣豪）" : ""}（${lv}以下で討ち死に） → ${dead ? "討ち死に" : "生き残った"}`);
      if (dead) { killGeneral(g, `${PROV[p].ja}の戦で討ち死にした`); lv = lv >= 6 ? 5 : lv - 1; }
    }
  }
  // 生き残った武将は、となりの自分か同盟の国へ逃げる。人は国を選ぶ（13-5-5）
  function* fleeGeneralsG(p, gens){
    for (const g of gens) {
      if (!G.gens[g.id]) continue;
      const to = PROV[p].adj.filter(a => (inZoc(a, g.owner) || (!S.ally2 && inAllyZoc(a, g.owner))) && enemyFreeIn(a, g.owner).length === 0);
      if (!to.length) { killGeneral(g, `${PROV[p].ja}から逃げられず討たれた`); continue; }
      const dest = isH(g.owner) ? to[yield* pickOne("武将が逃げる", `${PROV[p].ja}の兵がいなくなりました。${gname(g)}が逃げる国を選んでください。`, to.map(t => PROV[t].ja))] : pick(to);
      g.loc = dest; g.holed = false; tb(g);
    }
  }
  function fleeGenerals(p, gens, from){
    for (const g of gens) {
      if (!G.gens[g.id]) continue;
      const to = PROV[p].adj.filter(a => (inZoc(a, g.owner) || (!S.ally2 && inAllyZoc(a, g.owner))) && enemyFreeIn(a, g.owner).length === 0);
      if (to.length) { g.loc = pick(to); g.holed = false; tb(g); } else killGeneral(g, `${PROV[p].ja}から逃げられず討たれた`);
    }
  }
  function* fight(p, A, D){
    const names = s => s.map(pn).join("・");
    const startA = sideCv(p, A), startD = sideCv(p, D);
    const fightersA = sideGens(p, A).filter(g => false), fightersD = [];
    war(p, A[0], "battle");
    if (S.ally2) {
      for (const a of A) for (const d of D) frOnce(d, a, -5, "atk");
      for (const side of [A, D]) for (const x of side) for (const y of side) if (x !== y) frOnce(x, y, 2, "co");
    }
    const joukiD = sideGens(p, D).filter(g => g.sp === "jouki");
    for (const g of battleParts(sideGens(p, A)).concat(battleParts(sideGens(p, D)))) g.fought = true;
    // 戦のカード
    let modA = 0, modD = 0, ploy = null;
    hj(A.concat(D).some(isH), `${PROV[p].ja}で野戦が始まる：攻める側 ${A.map(q => pn(q) + "の兵" + cvAt(p, q)).join("・")}（武将 ${sideGens(p, A).map(gname).join("・") || "なし"}）、守る側 ${D.map(q => pn(q) + "の兵" + cvAt(p, q)).join("・")}（武将 ${sideGens(p, D).map(gname).join("・") || "なし"}）`);
    yield* showJudge();
    let cardA = yield* combatCard(A, ["31-2", "31-1", "30"], p, "攻める");
    let cardD = yield* combatCard(D, ["32", "31-2", "31-1", "30"], p, "守る");
    if (cardA && (yield* negated(cardA.q, cardA.id, D))) cardA = null;
    if (cardD && (yield* negated(cardD.q, cardD.id, A))) cardD = null;
    // 37 戦場の寝返り：はじめのラウンドの前に、相手の兵の10分の1（切り捨て、最低1）がこちらにつく
    for (const [mine, foe] of [[A, D], [D, A]]) {
      const c37 = mine.find(q => hasCard(q, "37")); if (c37 === undefined) continue;
      const q2 = foe.find(q => freeCv(p, q) > 0); if (q2 === undefined) continue;
      if (isH(c37) && !(yield* yn("戦場の寝返り", `${PROV[p].ja}の戦い。「戦場の寝返り」で${pn(q2)}の兵${Math.max(1, Math.floor(freeCv(p, q2) / 10))}をこちらにつけられます。使いますか。`, "使う", "使わない"))) continue;
      useCard(c37, "37"); if (yield* negated(c37, "37", foe)) continue;
      const n = Math.max(1, Math.floor(freeCv(p, q2) / 10));
      G.prov[p].units[q2].cv -= n; U(p, c37).cv += n;
      log(`${pn(c37)}が「戦場の寝返り」で${pn(q2)}の兵${n}を寝返らせた`, "card");
    }
    // 41 士気高揚：この段階の戦のはじめのラウンドに±1
    for (const q of A.concat(D)) if (G.players[q].morale !== G.seg && hasCard(q, "41") && (!isH(q) || (yield* yn("士気高揚", `${PROV[p].ja}の戦い。「士気高揚」で、はじめのラウンドのサイコロに1を足せます。使いますか。`, "使う", "使わない")))) { useCard(q, "41"); G.players[q].morale = G.seg; log(`${pn(q)}が「士気高揚」を使った`, "card"); }
    const moraleA = A.some(q => G.players[q].morale === G.seg) ? 1 : 0, moraleD = D.some(q => G.players[q].morale === G.seg) ? 1 : 0;
    if (cardD && cardD.id === "32") { modD = 5; if (cardA) log(`${pn(cardD.q)}の伏兵で、${pn(cardA.q)}の「${CARD_NAME[cardA.id]}」は打ち消された`, "card"); else log(`${pn(cardD.q)}が伏兵を使った`, "card"); }
    else if (cardD) { modD = cardD.id === "31-2" ? 5 : cardD.id === "31-1" ? 4 : 3; if (cardD.id === "30") ploy = "D"; if (cardA) log(`${pn(cardA.q)}の「${CARD_NAME[cardA.id]}」は守る側のカードに打ち消された`, "card"); log(`${pn(cardD.q)}が「${CARD_NAME[cardD.id]}」を使った`, "card"); }
    else if (cardA) { modA = cardA.id === "31-2" ? 5 : cardA.id === "31-1" ? 4 : 3; if (cardA.id === "30") ploy = "A"; log(`${pn(cardA.q)}が「${CARD_NAME[cardA.id]}」を使った`, "card"); }
    let round = 0, lastLvA = 0, lastLvD = 0, result = "";
    while (round < 12) {
      round++;
      let cvA = sideCv(p, A), cvD = sideCv(p, D);
      if (cvA <= 0 || cvD <= 0) break;
      // 計略：1回目は相手を半分ずつ（はじめの半分とだけ戦う）
      let effA = cvA, effD = cvD;
      if (ploy && round === 1) { if (ploy === "A") effD = Math.ceil(cvD / 2); else effA = Math.ceil(cvA / 2); }
      let col = combatClass(effA) - combatClass(effD) + (effA > effD ? 1 : effA < effD ? -1 : 0);
      col = Math.max(-5, Math.min(6, col));
      const f1 = d6(), f2 = d6();
      let roll = f1 + f2 + battleValue(sideGens(p, A)) - battleValue(sideGens(p, D));
      if (round === 1) roll += modA - modD + moraleA - moraleD;
      roll = Math.max(2, Math.min(12, roll));
      const res = CRT[roll].split(" ")[CRT_COLS.indexOf(col)];
      { const RT = res === "AE" ? "攻める側が全滅" : res === "DE" ? "守る側が全滅" : res.startsWith("EX") ? "両方が損害" + res.slice(2) : res[0] === "A" ? "攻める側が損害" + res.slice(1) : "守る側が損害" + res.slice(1);
        hj(A.concat(D).some(isH), `${PROV[p].ja}の野戦 ${round}回目（攻める側${A.map(pn).join("・")}${effA}・守る側${D.map(pn).join("・")}${effD}）：サイコロ${f1}+${f2}、修正して${roll}、列${col} → ${RT}`); }
      const big = Math.max(effA, effD);
      lastLvA = 0; lastLvD = 0;
      if (res === "AE") { lastLvA = 6; lossTo(p, A, 99999); }
      else if (res === "DE") { lastLvD = 6; lossTo(p, D, 99999); }
      else if (res.startsWith("EX")) { const n = +res.slice(2); lastLvA = lastLvD = n; const dmg = n * groups(big); lossTo(p, A, dmg); lossTo(p, D, dmg); }
      else if (res[0] === "A") { const n = +res.slice(1); lastLvA = n; lossTo(p, A, n * groups(effA)); }
      else { const n = +res.slice(1); lastLvD = n; lossTo(p, D, n * groups(effD)); }
      cvA = sideCv(p, A); cvD = sideCv(p, D);
      if (cvA <= 0) { const gs = sideGens(p, A); deathChecks(p, gs, lastLvA || 6, sideGens(p, D)); yield* fleeGeneralsG(p, sideGens(p, A)); result = "A全滅"; break; }
      if (cvD <= 0) { const gs = sideGens(p, D); deathChecks(p, gs, lastLvD || 6, sideGens(p, A)); yield* fleeGeneralsG(p, sideGens(p, D)); result = "D全滅"; break; }
      // ラウンドの終わり：守る側から
      // 守る側から決める
      const askR = (side, other, my, foe) => { const q = side.find(isH), u = G.prov[p].units[q]; const free = u ? u.cv - u.holed : 0; const fort = fortAt(p, q);
        const from = other.map(r => G.prov[p].units[r] && G.prov[p].units[r].from).filter(Boolean);
        const to = PROV[p].adj.filter(a => !from.includes(a) && (inZoc(a, q) || (!S.ally2 && inAllyZoc(a, q))) && enemyFreeIn(a, q).length === 0);
        return { type: "round", pj: PROV[p].ja, round, my, foe, free, fort, room: Math.max(0, fort - (u ? u.holed : 0)), gens: gensAt(q, p).filter(g => !g.holed).map(g => ({ gid: g.id, name: gname(g) })), dests: to.map(t => ({ t, tj: PROV[t].ja })) }; };
      { const hA = D.some(isH) ? (yield askR(D, A, cvD, cvA)) : null;
        if (D.some(isH) ? !!hA : D.some(r => { const ur = G.prov[p].units[r], f = fortAt(p, r); if (!ur || ur.cv - ur.holed <= 0) return false; return f > 0 ? (cvD < startD && ur.cv - ur.holed <= f - ur.holed) : cvD < cvA; })) { if (yield* withdraw(p, D, A, true, hA)) { result = "D退却"; break; } } }
      { const hA = A.some(isH) ? (yield askR(A, D, cvA, cvD)) : null;
        if (A.some(isH) ? !!hA : cvA < cvD) { if (yield* withdraw(p, A, D, false, hA)) { result = "A退却"; break; } } }
    }
    if (result === "D全滅" || result === "D退却") for (const g of joukiD) if (G.gens[g.id]) killGeneral(g, `${PROV[p].ja}の戦に守って敗れ、討ち死にした`, false);
    const fa = sideCv(p, A), fd = sideCv(p, D);
    { const winA = result === "D全滅" || result === "D退却", winD = result === "A全滅" || result === "A退却";
      for (const g of sideGens(p, A).concat(fightersA || [])) { const R = rec(g); R.battles++; if (winA) R.wins++; }
      for (const g of sideGens(p, D).concat(fightersD || [])) { const R = rec(g); R.battles++; if (winD) R.wins++; } }
    const txt = { "A全滅": `${names(A)}が全滅`, "D全滅": `${names(D)}が全滅`, "D退却": `${names(D)}が退いた`, "A退却": `${names(A)}が退いた`, "": "勝負がつかなかった" }[result];
    log(`${PROV[p].ja}の戦い：${names(A)}（${startA}）が${names(D)}（${startD}）を攻め、${txt}（残り ${fa}対${fd}）`, "battle");
  }
  function* withdraw(p, side, other, isDefender, hA){
    // 城にこもるか退く。退くには武将が要る（13-4-7）。人は、こもる兵・退く兵と国・武将を分けて決める
    let moved = false;
    const askChase = function* () { return !other.some(isH) || (yield* yn("追い打ち", `${PROV[p].ja}で、相手が退こうとしています。追い打ちをかけますか（こちらは損害を受けません）。`, "追い打ちをかける", "かけない")); };
    for (const q of side) {
      const u = G.prov[p].units[q]; if (!u) continue;
      const free = u.cv - u.holed; if (free <= 0) continue;
      const gs = gensAt(q, p).filter(g => !g.holed);
      const fort = fortAt(p, q);
      const from = other.map(r => G.prov[p].units[r] && G.prov[p].units[r].from).filter(Boolean);
      const to = PROV[p].adj.filter(a => !from.includes(a) && (inZoc(a, q) || (!S.ally2 && inAllyZoc(a, q))) && enemyFreeIn(a, q).length === 0);
      if (isH(q) && hA) {
        const room = Math.max(0, fort - u.holed);
        let hole = Math.max(0, Math.min(free, room, Math.floor(hA.hole) || 0));
        const ret = {}; let rest = free - hole;
        const gdest = {}; for (const g of gs) { const c = (hA.gen || {})[g.id]; gdest[g.id] = c === "hole" ? "hole" : to.includes(c) ? c : null; }
        // 「兵といっしょ」の武将（行き先を決めていない武将）は、兵の退く先についていく
        const follow = gs.filter(g => !gdest[g.id]);
        for (const t of to) { const n = Math.max(0, Math.min(rest, Math.floor((hA.ret || {})[t]) || 0)); if (n > 0 && (gs.some(g => gdest[g.id] === t) || follow.length)) { ret[t] = n; rest -= n; } }
        // 残りは、武将のいる退き先か城へ（全部が動く。一部だけ残ることはできない）
        if (rest > 0) { const t = to.find(x => gs.some(g => gdest[g.id] === x)) || Object.keys(ret)[0] || (follow.length && !(room - hole > 0) ? to[0] : null); if (t) { ret[t] = (ret[t] || 0) + rest; rest = 0; } }
        // ついていく武将を、武将のいない退き先へ1人ずつ割り当てる（残りはいちばん多くの兵が退く先へ）
        { const need = Object.keys(ret).filter(t => !gs.some(g => gdest[g.id] === t)).sort((x, y) => ret[y] - ret[x]); let i = 0;
          for (const g of follow) { if (need.length) gdest[g.id] = need[Math.min(i++, need.length - 1)]; } }
        if (rest > 0 && room - hole > 0) { const n = Math.min(rest, room - hole); hole += n; rest -= n; }
        if (rest > 0) { log(`${pn(q)}は${PROV[p].ja}から退けなかった（退く兵には武将が要る）`); continue; }
        for (const g of gs) if (!gdest[g.id]) gdest[g.id] = fort > 0 ? "hole" : (Object.keys(ret)[0] || to[0] || null);
        const esc = Object.keys(ret).length && hasCard(q, "39") && (yield* yn("退路", "「退路」を使えば、追い打ちを受けずに退けます。使いますか。", "使う", "使わない")) && useCard(q, "39") && !(yield* negated(q, "39", other));
        if (esc) log(`${pn(q)}が「退路」で追撃をかわして退いた`, "card");
        const lv = esc ? 0 : ((yield* askChase()) ? chase(p, other, side, isDefender) : 0);
        if (lv) deathChecks(p, gensAt(q, p).filter(g => !g.holed), lv, sideGens(p, other));
        const u2 = G.prov[p].units[q];
        // 減った兵は、退く兵から先に減らしたものとして数える
        let have = u2 ? u2.cv - u2.holed : 0;
        const plan = []; for (const t in ret) plan.push([t, ret[t]]);
        let holeNow = Math.min(hole, have); have -= holeNow;
        for (const pr of plan) { pr[1] = Math.min(pr[1], have); have -= pr[1]; }
        if (u2 && holeNow) u2.holed += holeNow;
        for (const [t, n] of plan) {
          const lead = gensAt(q, p).filter(g => !g.holed && gdest[g.id] === t);
          if (!lead.length) { if (u2) { u2.cv -= n; } continue; }   // 武将がみな討たれた：その兵はなくなる（13-5-4）
          if (n > 0) moveUnits(q, p, t, n, lead); else for (const g of lead) { g.loc = t; g.holed = false; }
        }
        for (const g of gensAt(q, p).filter(g => !g.holed)) { if (gdest[g.id] === "hole" && fort > 0) g.holed = true; else if (gdest[g.id] && to.includes(gdest[g.id])) { g.loc = gdest[g.id]; g.holed = false; } }
        if (G.prov[p].units[q] && G.prov[p].units[q].cv <= 0) delete G.prov[p].units[q];
        moved = true; continue;
      }
      const canHole = fort > 0 && free <= fort - u.holed, canGo = gs.length && to.length;
      const ch = canHole ? "hole" : canGo ? "go" : null;
      if (ch === "hole") {
        const lvH = (yield* askChase()) ? chase(p, other, side, isDefender) : 0;
        if (S.death13 && lvH) deathChecks(p, gensAt(q, p).filter(g => !g.holed), lvH, sideGens(p, other));
        const u2 = G.prov[p].units[q]; if (u2) u2.holed += Math.min(u2.cv - u2.holed, fort - u2.holed);
        for (const g of gensAt(q, p)) g.holed = true; moved = true;
      } else if (ch === "go") {
        const esc = hasCard(q, "39") && useCard(q, "39") && !(yield* negated(q, "39", other));
        if (esc) log(`${pn(q)}が「退路」で追撃をかわして退いた`, "card");
        const lv = esc ? 0 : ((yield* askChase()) ? chase(p, other, side, isDefender) : 0);
        if (lv) deathChecks(p, gensAt(q, p).filter(g => !g.holed), lv, sideGens(p, other));
        const left = gensAt(q, p).filter(g => !g.holed);
        const u2 = G.prov[p].units[q];
        if (!left.length) { if (u2) { u2.cv = u2.holed; if (u2.cv <= 0) delete G.prov[p].units[q]; } moved = true; continue; }
        const dest = pick(to);
        if (u2) moveUnits(q, p, dest, u2.cv - u2.holed, left); else for (const g of left) g.loc = dest;
        moved = true;
      }
    }
    return moved && sideCv(p, side) === 0;
  }
  function chase(p, chasers, fleeing, fleeingIsDefender){
    const cc = sideCv(p, chasers), fc = sideCv(p, fleeing);
    if (cc <= 0 || (!S.death13 && cc < fc)) return 0;
    let col = combatClass(cc) - combatClass(fc) + (cc > fc ? 1 : -1); col = Math.max(-5, Math.min(6, col));
    // 攻める側から見た表なので、追う側が攻め手なら +2、守り手なら -2
    let roll;
    const c1 = d6(), c2 = d6();
    if (fleeingIsDefender) { roll = c1 + c2 + battleValue(sideGens(p, chasers)) - battleValue(sideGens(p, fleeing)) + 2; }
    else { col = -col; col = Math.max(-5, Math.min(6, col)); roll = c1 + c2 + battleValue(sideGens(p, fleeing)) - battleValue(sideGens(p, chasers)) - 2; }
    roll = Math.max(2, Math.min(12, roll));
    const res = CRT[roll].split(" ")[CRT_COLS.indexOf(col)];
    const hitFleeing = fleeingIsDefender ? (res[0] === "D" || res.startsWith("EX")) : (res[0] === "A" || res.startsWith("EX"));
    hj(chasers.concat(fleeing).some(isH), `${PROV[p].ja}の追い打ち（${chasers.map(pn).join("・")}が${fleeing.map(pn).join("・")}を追う）：サイコロ${c1}+${c2}、修正して${roll} → ${hitFleeing ? "退く側が損害" + (res.endsWith("E") ? "（全滅）" : res.replace(/\D/g, "")) : "損害なし"}`);
    if (!hitFleeing) return 0;
    const lv = res.endsWith("E") ? 6 : +res.replace(/\D/g, "");
    const dmg = lv >= 6 ? 99999 : lv * groups(fc);
    lossTo(p, fleeing, dmg);
    return lv;
  }
  function* assaults(p){
    const v = G.prov[p];
    for (const pid of playersIn(p)) {
      if (!G.players[pid].alive) continue;
      if (enemyFreeIn(p, pid).length) continue;
      let atk = freeCv(p, pid); if (atk <= 0) continue;
      const gs = gensAt(pid, p).filter(g => !g.holed);
      // ねらう城：同盟していない大名の城、または中立の城
      const targets = [];
      for (const q in v.forts) if (+q !== pid && !allied(+q, pid) && v.forts[q] > 0) targets.push({ q: +q });
      // 18-6-4：キリシタンの武将は、キリシタンの中立勢力を攻められない（キリシタンでない武将か、武将のいない兵なら攻められる）
      for (const n of v.neutrals) if (!(n.xian && gs.length && gs.every(g => g.christian))) targets.push({ n });
      if (!targets.length) continue;
      const defOf = t => t.n ? t.n.cv : v.forts[t.q] + (v.units[t.q] ? v.units[t.q].holed : 0);
      // 城内の裏切りカード
      const tgt = targets.sort((a, b) => defOf(a) - defOf(b))[targets.length - 1 >= 0 ? 0 : 0];
      let t = targets.filter(x => atk >= S.ai.assaultRatio * defOf(x)).sort((a, b) => defOf(b) - defOf(a))[0] || null;
      const lbl = x => x.n ? `${({ N: "中立勢力", P: "土一揆", R: "国一揆", I: "一向一揆" })[x.n.type]}（${x.n.cv}）` : `${pn(x.q)}の城（城と兵で${defOf(x)}）`;
      let bt = null, tt = null;
      if (isH(pid)) {
        const ids = ["33-1", "33-2", "33-3"].filter(id => hasCard(pid, id));
        if (ids.length) { const i = yield* pickOne("城内の裏切り", `${PROV[p].ja}で「城内の裏切り」を使えます。使う城を選んでください。`, targets.map(lbl), "使わない"); if (i >= 0) { tt = targets[i]; useCard(pid, ids[0]); bt = { q: pid, id: ids[0] }; } }
      } else { bt = takeCombatCard([pid], ["33-1", "33-2", "33-3"]); if (bt) tt = t || tgt; }
      if (bt) { if (tt.q !== undefined && (yield* negated(pid, bt.id, [tt.q]))) bt = null; }
      if (bt) {
        const disc = tt.q !== undefined && hasCard(tt.q, "34") && (!isH(tt.q) || (yield* yn("裏切りの露見", `${pn(pid)}が${PROV[p].ja}のあなたの城に「城内の裏切り」を使いました。「裏切りの露見」で見破りますか。`, "見破る", "使わない"))) && useCard(tt.q, "34");
        if (disc) log(`${pn(tt.q)}が城内の裏切りを見破った`, "card");
        else {
          const rb = bt.id === "33-1" ? 0 : d6(); const loss = bt.id === "33-1" ? 999 : BETRAYAL[bt.id][rb - 1];
          if (rb) hj(hIn(pid, tt.q), `「城内の裏切り」の判定（${pn(pid)}が${PROV[p].ja}の${tt.q !== undefined ? pn(tt.q) + "の" : "中立勢力の"}城に使った）：サイコロ${rb} → 城を${loss}減らす`);
          if (tt.n) { tt.n.cv -= loss; if (tt.n.cv <= 0) v.neutrals.splice(v.neutrals.indexOf(tt.n), 1); }
          else { v.forts[tt.q] -= loss; fortFallout(p, tt.q); }
          log(`${pn(pid)}が「${CARD_NAME[bt.id]}」で${PROV[p].ja}の${tt.n ? "中立勢力" : pn(tt.q) + "の"}城を${bt.id === "33-1" ? "落とした" : loss + "減らした"}`, "card");
          t = targets.filter(x => (x.n ? v.neutrals.includes(x.n) : v.forts[x.q] > 0) && atk >= S.ai.assaultRatio * defOf(x)).sort((a, b) => defOf(b) - defOf(a))[0] || null;
        }
      }
      if (isH(pid)) {
        const ok = targets.filter(x => (x.n ? v.neutrals.includes(x.n) : v.forts[x.q] > 0) && atk >= defOf(x));
        if (!ok.length) continue;
        const i = yield* pickOne("強襲", `${PROV[p].ja}で城を強襲できます（あなたの兵${atk}）。強襲では、攻める側も1回ごとに城の兵の半分を失います。`, ok.map(lbl), "強襲しない");
        if (i < 0) continue; t = ok[i];
      }
      if (!t) continue;
      for (const g of battleParts(gs.filter(g => !(t.n && t.n.xian && g.christian)))) g.fought = true;
      war(p, pid, "siege");
      const tq = t.q !== undefined && isH(t.q);
      const starve = hasCard(pid, "35") && (!isH(pid) || (yield* yn("兵糧攻め", "「兵糧攻め」を使えば、はじめの1回は攻める側が兵を失いません。使いますか。", "使う", "使わない"))) && useCard(pid, "35") && !(t.q !== undefined && (yield* negated(pid, "35", [t.q])));
      if (starve) log(`${pn(pid)}が「兵糧攻め」を使った`, "card");
      const perfect = t.q !== undefined && hasCard(t.q, "36") && (!tq || (yield* yn("鉄壁の守り", `${pn(pid)}が${PROV[p].ja}のあなたの城を強襲します。「鉄壁の守り」を使いますか（攻める側の損害が城の兵と同じになります）。`, "使う", "使わない"))) && useCard(t.q, "36") && !(yield* negated(t.q, "36", [pid]));
      if (perfect) log(`${pn(t.q)}が「鉄壁の守り」を使った`, "card");
      if (G.players[pid].morale !== G.seg && hasCard(pid, "41") && (!isH(pid) || (yield* yn("士気高揚", "「士気高揚」で、はじめの1回のサイコロをよくできます。使いますか。", "使う", "使わない")))) { useCard(pid, "41"); G.players[pid].morale = G.seg; log(`${pn(pid)}が「士気高揚」を使った`, "card"); }
      let defMorale = 0;
      if (t.q !== undefined) {
        if (G.players[t.q].morale !== G.seg && hasCard(t.q, "41") && (!tq || (yield* yn("士気高揚", `${PROV[p].ja}のあなたの城が強襲されます。「士気高揚」を使いますか。`, "使う", "使わない")))) { useCard(t.q, "41"); G.players[t.q].morale = G.seg; defMorale = 1; }
        else defMorale = G.players[t.q].morale === G.seg ? 1 : 0;
      }
      let n = 0;
      while (n++ < 10) {
        const exists = t.n ? v.neutrals.includes(t.n) : (v.forts[t.q] > 0);
        if (!exists) break;
        atk = freeCv(p, pid); const def = defOf(t);
        if (atk < def || (!isH(pid) && atk < S.ai.assaultRatio * def)) break;
        if (isH(pid) && n > 1 && !(yield* yn("強襲を続ける", `${PROV[p].ja}の強襲：あなたの兵${atk}・城の守り${def}。続けますか。`, "続ける", "やめる"))) break;
        const ratio = Math.min(6, Math.floor(atk / def));
        const ga = battleValue(gensAt(pid, p).filter(g => !g.holed)), gd = t.n ? 0 : battleValue(gensAt(t.q, p).filter(g => g.holed));
        const a1 = d6(), a2 = d6();
        let roll = a1 + a2 + (ga > gd ? -1 : gd > ga ? 1 : 0) - (gensAt(pid, p).some(g => !g.holed && g.sp === "sakazaki") ? 1 : 0);
        if (n === 1) roll += (G.players[pid].morale === G.seg ? -1 : 0) + defMorale;   // 攻める側は目が小さいほどよい
        roll = Math.max(2, Math.min(12, roll));
        const r = ASSAULT[roll][ratio - 1];
        hj(hIn(pid, t.q), `${PROV[p].ja}の強襲 ${n}回目（${pn(pid)}の兵${atk}・城の守り${def}、比${ratio}）：サイコロ${a1}+${a2}、修正して${roll} → 城−${r}、攻める側の損害${starve && n === 1 ? 0 : perfect ? def : Math.ceil(def / 2)}`);
        if (!(starve && n === 1)) lossTo(p, [pid], perfect ? def : Math.ceil(def / 2));
        if (r > 0) {
          if (t.n) { t.n.cv -= r; if (t.n.cv <= 0) v.neutrals.splice(v.neutrals.indexOf(t.n), 1); }
          else { v.forts[t.q] -= r; fortFallout(p, t.q); }
        }
        const left = t.n ? v.neutrals.includes(t.n) : v.forts[t.q] > 0;
        if (!left) { fortTaken(pid, p); log(`${pn(pid)}が${PROV[p].ja}の${t.n ? ({N:"中立勢力",P:"土一揆",R:"国一揆",I:"一向一揆"})[t.n.type] : pn(t.q) + "の"}城を落とした`, "siege"); break; }
      }
    }
  }
  function fortFallout(p, q){
    const v = G.prov[p];
    if (v.forts[q] > 0) { const u = v.units[q]; if (u && u.holed > v.forts[q]) { const ex = u.holed - v.forts[q]; u.holed -= ex; u.cv -= ex; } return; }
    delete v.forts[q];
    const u = v.units[q]; if (u) { u.cv -= u.holed; u.holed = 0; if (u.cv <= 0) delete v.units[q]; }
    for (const g of gensAt(q, p).filter(g => g.holed)) killGeneral(g, `${PROV[p].ja}の落城で討ち死にした`);
    delete v.enc[q];
  }
  function* encirclements(p){
    const v = G.prov[p];
    const keep = {};
    for (const pid of playersIn(p)) {
      if (!G.players[pid].alive || enemyFreeIn(p, pid).length) continue;
      const gs = gensAt(pid, p).filter(g => !g.holed); if (!gs.length) continue;
      const atk = freeCv(p, pid);
      const tlist = [];
      for (const q in v.forts) if (+q !== pid && !allied(+q, pid)) tlist.push({ key: "p" + q, def: v.forts[q] + (v.units[q] ? v.units[q].holed : 0), q: +q });
      v.neutrals.forEach((n, i) => tlist.push({ key: "n" + i, def: n.cv, n }));
      let t = tlist.filter(x => atk >= 2 * x.def).sort((a, b) => b.def - a.def)[0];
      if (isH(pid)) {
        const ok = tlist.filter(x => atk >= 2 * x.def);
        if (!ok.length) continue;
        const i = yield* pickOne("包囲", `${PROV[p].ja}で城を包囲できます（あなたの兵${atk}）。続けて包囲すると、次の段階から城が5ずつ減ります。`, ok.map(x => x.n ? `中立勢力（${x.def}）${v.enc.n && v.enc.n.by === pid ? "・包囲中" : ""}` : `${pn(x.q)}の城（${x.def}）${v.enc["p" + x.q] && v.enc["p" + x.q].by === pid ? "・包囲中" : ""}`), "包囲しない");
        if (i < 0) continue; t = ok[i];
      }
      if (!t) continue;
      const k = t.n ? "n" : "p" + t.q;
      const prev = v.enc[k];
      for (const g of battleParts(gs)) g.fought = true;
      war(p, pid, "enc");
      const steadfast = prev && prev.by === pid && prev.seg < G.seg && t.q !== undefined && hasCard(t.q, "40") && (!isH(t.q) || (yield* yn("籠城の覚悟", `${PROV[p].ja}のあなたの城が包囲で5減ります。「籠城の覚悟」で守りますか。`, "使う", "使わない"))) && useCard(t.q, "40") && !(yield* negated(t.q, "40", [pid]));
      if (steadfast) { log(`${pn(t.q)}が「籠城の覚悟」で${PROV[p].ja}の城を守った`, "card"); keep[k] = { by: pid, seg: prev.seg }; }
      else if (prev && prev.by === pid && prev.seg < G.seg) {
        if (t.n) { t.n.cv -= 5; if (t.n.cv <= 0) v.neutrals.splice(v.neutrals.indexOf(t.n), 1); }
        else { v.forts[t.q] -= 5; fortFallout(p, t.q); }
        keep[k] = { by: pid, seg: prev.seg };
        if (t.n ? !v.neutrals.includes(t.n) : !(v.forts[t.q] > 0)) { fortTaken(pid, p); log(`${pn(pid)}が${PROV[p].ja}の城を包囲して落とした`, "siege"); delete keep[k]; }
      } else keep[k] = { by: pid, seg: G.seg };
    }
    v.enc = keep;
  }

  // ----- 築城 -----
  function fortOptions(pid){
    const out = [], seen = new Set();
    for (const g of gensOf(pid).filter(g => !g.fought && !g.holed && canDomestic(g)).sort((a, b) => b.d - a.d)) {
      const p = g.loc;
      if (G.overnight && G.overnight[p + "|" + pid] === G.year) continue;
      if (enemyFreeIn(p, pid).length) continue;
      if (!inZoc(p, pid) && cvAt(p, pid) <= 0) continue;
      if (fortAt(p, pid) >= 30) continue;
      out.push({ gid: g.id, name: gname(g), p, pj: PROV[p].ja, cost: Math.max(0, 10 - g.d), fort: fortAt(p, pid) });
    }
    return out;
  }
  function* fortifyPhase(order){
    G.stage = "築城"; G.actor = null;
    for (const pid of order) { G.actor = pid; yield* showNow();
      const pl = G.players[pid]; if (!pl.alive) continue;
      if (pid === S.human) {
        const opts = fortOptions(pid); if (!opts.length) continue;
        const ans = (yield { type: "fort", funds: pl.funds, opts }) || [];
        const doneP = new Set();
        for (const it of ans) {
          const o = typeof it === "number" ? opts.find(x => x.gid === it) : opts.find(x => x.p === it); if (!o || doneP.has(o.p)) continue;
          const p = o.p; doneP.add(p);
          if (pl.funds < o.cost) { log(`${pl.name}は軍資金が足りず、${o.pj}に城を築けなかった`); continue; }
          pl.funds -= o.cost;
          if (G.tomb === p) { const rt = d6(); hj(true, `${PROV[p].ja}の平将門の祟りの判定（${pl.name}が平将門の墓のある${PROV[p].ja}に城を築こうとしたため）：サイコロ${rt}（6で築城が止まる） → ${rt === 6 ? "止まった" : "築ける"}`); if (rt === 6) { log(`${PROV[p].ja}の築城は平将門の祟りで止まった`, "minor"); continue; } }
          addFort(p, pid, 5); log(`${pl.name}が${o.pj}に城を築いた（城${fortAt(p, pid)}、費用${o.cost}）`);
        }
        continue;
      }
      const done = new Set();
      const gs = gensOf(pid).filter(g => !g.fought && !g.holed && canDomestic(g)).sort((a, b) => b.d - a.d);
      for (const g of gs) {
        const p = g.loc; if (done.has(p)) continue;
        if (G.overnight && G.overnight[p + "|" + pid] === G.year) continue;
        if (enemyFreeIn(p, pid).length) continue;
        const mine = inZoc(p, pid);
        if (!mine && cvAt(p, pid) <= 0) continue;
        if (fortAt(p, pid) >= 30) continue;
        const cost = Math.max(0, 10 - g.d);
        if (pl.funds - cost < reserveNeed(pid)) continue;
        const useful = !mine || G.prov[p].ctl !== "C" || G.prov[p].neutrals.length > 0 || threat(p, pid) > fortAt(p, pid) || p === pl.home && fortAt(p, pid) < 15;
        if (!useful) continue;
        pl.funds -= cost; done.add(p);
        if (G.tomb === p && d6() === 6) { log(`${PROV[p].ja}の築城は平将門の祟りで止まった`, "minor"); continue; }
        addFort(p, pid, 5);
      }
    }
  }

  // ----- 軍備 -----
  // 攻める先を1つ決める：自分の国のとなりで、守り（兵・城・中立）にくらべて値打ちのある国
  function opposition(p, pid){ let o = neutralPower(p); for (const q of playersWithPower(p, false)) if (q !== pid && !allied(q, pid)) o += power(p, q, false); return o; }
  function chooseTarget(pid){
    const mine = zocList(pid).concat(PIDS.filter(p => fortAt(p, pid) > 0 && !inZoc(p, pid)));
    let best = null;
    for (const x of mine) for (const t of PROV[x].adj) {
      if (inZoc(t, pid)) continue;
      const o = G.prov[t].owner; if (o !== null && allied(o, pid)) continue;
      const val = PROV[t].w + (G.prov[t].gold ? PROV[t].gold : 0) + (G.prov[t].euro ? 10 : 0);
      if (val <= 0) continue;
      const def = defenseOf(t, pid);
      const sc = val / (def + 5);
      if (!best || sc > best.sc) best = { t, x, def, sc };
    }
    return best;
  }
  // 払えない兵を、わざと敵や中立勢力の城に攻めかけて減らす（その国か、となりの国の城）。減らせた数を返す
  function shedByAssault(pid, n, only){
    if (!S.ai.shedByAssault || n <= 0) return 0;
    let done = 0;
    const ps = (only ? [only] : PIDS.filter(p => cvAt(p, pid) > 0));
    for (const p of ps) {
      if (done >= n) break;
      const u = G.prov[p].units[pid]; if (!u) continue;
      const hasFort = q => G.prov[q].neutrals.length > 0 || Object.keys(G.prov[q].forts).some(o => +o !== pid && !allied(+o, pid));
      const tgt = hasFort(p) ? p : PROV[p].adj.find(hasFort);
      if (!tgt) continue;
      const take = Math.min(u.cv - u.holed, n - done); if (take <= 0) continue;
      u.cv -= take; done += take; if (u.cv <= 0 && !u.holed) delete G.prov[p].units[pid];
      log(`${pn(pid)}は払えない兵${take}を、わざと${PROV[tgt].ja}の城に攻めかけて失った`, "minor");
    }
    return done;
  }
  function salTotal(pid){ return gensOf(pid).reduce((s, g) => s + salary(g), 0); }
  function salCap(pid){ return Math.floor(wealthOf(pid) * S.ai.salaryShare); }
  // 家臣の処罰（ルール9-10）
  function punish(pid, g){
    const pl = G.players[pid], dm = daimyo(pid); if (!dm) return;
    pl.punish = (pl.punish || 0) + 1;
    const extra = pl.punish - 1;
    const rp = d6();
    hj(isH(pid), `処罰の判定：${gname(g)}に　サイコロ${rp}（大名の戦闘${dm.c}以下で成功） → ${rp <= dm.c ? "成功" : "失敗、謀反される"}`);
    if (rp <= dm.c) {
      const why = g.reason ? "（理由あり）" : "（理由なし）";
      removeGen(g, "処罰された");
      if (g.reason) { const r = d6() + extra; hj(isH(pid), `処罰のあとの威信の判定：サイコロ${r - extra}${extra ? "+" + extra : ""} → ${r <= 2 ? "威信+1" : r >= 5 ? "威信−1" : "変わらない"}`); if (r <= 2) dm.pmod += 1; else if (r >= 5) { dm.pmod -= 1; presDown(pid, 1); } log(`${pl.name}が家臣${gname(g)}を処罰した${why}${r <= 2 ? "。威信+1" : r >= 5 ? "。威信-1" : ""}`, "treach"); }
      else { dm.pmod -= 1; presDown(pid, 1); log(`${pl.name}が家臣${gname(g)}を処罰した${why}。威信-1`, "treach"); }
    } else {
      log(`${pl.name}は家臣${gname(g)}を処罰しようとしたが、失敗して謀反された`, "treach");
      commitTreachery(pid, [g], null);
    }
  }
  // 人：加増と処罰を選ぶ
  function* humanRetain(pid){
    const pl = G.players[pid];
    const vs = gensOf(pid).filter(g => g.role === "vassal");
    if (!vs.length) return;
    const a = (yield { type: "retain", funds: pl.funds, salary: salTotal(pid), wealth: wealthOf(pid), rows: vs.map(g => ({ name: gname(g), c: g.c, d: g.d, p: g.p, s: salary(g), l: loyalty(g), tv: treacheryValue(g), reason: g.reason ? 1 : 0, shogun: g.id === G.shogun ? 1 : 0 })) }) || {};
    G.noPay = (a.nopay || []).map(i => vs[i] && vs[i].id).filter(x => x !== undefined);
    for (const i of (a.raise || [])) { const g = vs[i]; if (g && G.gens[g.id]) { g.raise += 1; log(`${pl.name}が${gname(g)}に加増した（給料${salary(g)}）`); } }
    for (const k in (a.raiseAmt || {})) { const g = vs[+k], n = Math.floor(a.raiseAmt[k]) || 0; if (g && G.gens[g.id] && n > 0) { g.raise += n; log(`${pl.name}が${gname(g)}に加増した（+${n}、給料${salary(g)}）`); } }
    for (const i of (a.punish || [])) { const g = vs[i]; if (g && G.gens[g.id] && g.owner === pid && pl.alive && g.id !== G.shogun) punish(pid, g); }
  }
  function punishOver(pid, income){
    if (!S.ai.punishOver) return;
    const pl = G.players[pid];
    let guard = 0;
    while (guard++ < 12 && pl.alive) {
      const sal = salTotal(pid);
      const cap = Math.max(salCap(pid), 0);
      if (sal <= cap && pl.funds >= sal) break;
      const vs = gensOf(pid).filter(g => g.role === "vassal" && salary(g) > 0 && g.id !== G.shogun);   // 将軍は処罰せず、追放する
      if (!vs.length) break;
      vs.sort((a, b) => (b.reason ? 1 : 0) - (a.reason ? 1 : 0) || (a.c + a.d + a.p) - (b.c + b.d + b.p) || salary(b) - salary(a));
      punish(pid, vs[0]);
    }
  }
  function fortTaken(pid, p){
    for (const g of gensAt(pid, p)) { const R = rec(g); R.forts++; if (!R.fortProv.includes(PROV[p].ja)) R.fortProv.push(PROV[p].ja); }
  }
  // ----- 統一した大名家の年表と三傑 -----
  function buildChron(w){
    const pl = G.players[w];
    const out = { house: pl.full || pl.name, year: G.year, line: (pl.line || []).slice(), steps: [], events: (pl.events || []).slice(), three: [], vassals: [] };
    const marks = [5, 10, 20, 30, 40, 50, 60, 66]; let mi = 0;
    for (const h of G.history) { const n = h.players[w] ? h.players[w].n : 0; while (mi < marks.length && n >= marks[mi]) { out.steps.push({ y: h.y, n: marks[mi] }); mi++; } }
    const rs = Object.values(G.rec || {}).filter(r => r.serve.some(x => x.o === w) && !(r.daimyoY !== null && r.serve[0].o === w && r.serve[0].how !== "はじめから仕えた" && false));
    for (const r of rs) {
      const first = r.serve.find(x => x.o === w);
      const leftW = r.serve.slice(r.serve.indexOf(first) + 1).find(x => x.o !== w);
      const stayed = !leftW && r.endY === null;
      const isDaimyo = (pl.line || []).some(l => l.name === r.name);
      const score = r.obey * 2 + r.forts * 3 + r.wins * 3 + r.battles;
      const end = stayed ? "統一まで仕えた" : leftW ? `${leftW.y}年目に去った（${leftW.how}）` : `${r.endY}年目、${r.end}`;
      out.vassals.push({ name: r.name, ab: [r.c, r.d, r.p], join: first.y, how: first.how, obey: r.obey, forts: r.forts, battles: r.battles, wins: r.wins, end, daimyo: isDaimyo, score, obeyProv: r.obeyProv.slice(0, 4), fortProv: r.fortProv.slice(0, 4) });
    }
    out.vassals.sort((a, b) => b.score - a.score);
    out.three = out.vassals.filter(v => !v.daimyo && v.score > 0).slice(0, 3).map(v => {
      const parts = [];
      parts.push(`${v.join === 0 ? "はじめ" : v.join + "年目"}に${v.how.replace(/^はじめから仕えた$/, "仕えた")}。`);
      if (v.obey) parts.push(`服従工作で中立勢力を${v.obey}度従わせた${v.obeyProv.length ? "（" + v.obeyProv.join("・") + "など）" : ""}。`);
      if (v.forts) parts.push(`城を${v.forts}落とした${v.fortProv.length ? "（" + v.fortProv.join("・") + "など）" : ""}。`);
      if (v.battles) parts.push(`戦に${v.battles}度出て${v.wins}度勝った。`);
      parts.push(v.end + "。");
      return { name: v.name, ab: v.ab, text: parts.join("") };
    });
    return out;
  }
  // 武将の札を引いたことを、誰が引かれたか分かるように書く
  function drawLog(pl, t, how){ log(`${pl.name}が武将の札を引いた：${t.ja.replace(" ", "")}（戦闘${t.c}・内政${t.d}・威信${t.p}・給料${t.s}）→ ${how}`, "hire"); }
  function* armamentPhase(order){
    G.stage = "軍備"; G.actor = null;
    for (const pid of order) { G.actor = pid; yield* showNow();
      const pl = G.players[pid]; if (!pl.alive) continue;
      if (pid === S.human) { yield* humanArmament(pid); continue; }
      const fresh = new Set();
      const sal = () => gensOf(pid).reduce((t, g) => t + salary(g), 0);
      // a. 武将の登用：年に1枚。給料を払いつづけられるときだけ
      const income = pl.lastIncome || 0;
      if (pl.gens.length < S.maxGens || G.cup.length && DATA.gens[G.cup[G.cup.length - 1]].shogun) {
        const c = drawFor(pid);
        if (c !== null) {
          const t = DATA.gens[c];
          // 給料の合計は国力（石高）の半分まで。兵より武将を先に
          const ok = t.shogun || t.s < 0 || ((t.c + t.d + t.p >= 5 || pl.gens.length < 2 || t.sp === "rikyu" || t.sp === "goemon") && sal() + t.s <= wealthOf(pid) * S.ai.salaryShare && pl.funds - t.s >= reserveNeed(pid) + t.s);
          const where = zocList(pid).concat(PIDS.filter(p => fortAt(p, pid) > 0 && !Object.values(G.prov[p].enc).some(e => e.by !== pid))).filter(p => enemyFreeIn(p, pid).length === 0);
          if (ok && where.length) {
            const g = makeGen(c, pid, "vassal"); pl.gens.push(g.id); pl.funds -= Math.max(0, salary(g)); g.since = G.year;
            g.loc = where.sort((a, b) => cvAt(b, pid) - cvAt(a, pid))[0]; fresh.add(g.id);
            drawLog(pl, t, `家臣に迎えた（${PROV[g.loc].ja}）`);
          } else { drawLog(pl, t, "雇わなかった"); returnChit(c); }
        }
      }
      // b. 配置換え：守りに要る兵を残し、残りを攻め先のとなりに集める
      const plan = chooseTarget(pid);
      pl.plan = plan ? plan.t : null;
      transfer(pid, fresh, plan);
      // c. 維持費
      const over = soldiersOf(pid) - wealthOf(pid);
      if (over > 0) {
        if (pl.funds < over) { const sh = shedByAssault(pid, over - Math.max(0, pl.funds)); }
        const over2 = soldiersOf(pid) - wealthOf(pid);
        if (over2 <= 0) {}
        else if (pl.funds >= over2) pl.funds -= over2;
        else {
          let rel = over2 - Math.max(0, pl.funds); pl.funds = 0;
          const ps = PIDS.filter(p => cvAt(p, pid) > 0).sort((a, b) => threat(a, pid) - threat(b, pid));
          const hit = [];
          for (const p of ps) { if (rel <= 0) break; const u = G.prov[p].units[pid]; const take = Math.min(u.cv - u.holed, rel); if (take <= 0) continue; u.cv -= take; rel -= take; if (u.cv <= 0) delete G.prov[p].units[pid]; hit.push(p); }
          for (const p of hit) unrestAndRevolt(p, pid, `${pn(pid)}が給料を払えず、${PROV[p].ja}の兵を手放したため`);
          bankrupt(pid, "兵の維持費を払えない");
        }
      }
      // d. 徴兵：自分の国の守り → 国の中の中立勢力を包囲できる数 → 攻め先を攻められる数
      const canPlace = p => (fortAt(p, pid) > 0 || gensAt(pid, p).some(canLead)) && enemyFreeIn(p, pid).length === 0 && !Object.values(G.prov[p].enc).some(e => e.by !== pid && fortAt(p, pid));
      const wants = [];
      for (const p of PIDS) {
        if (!canPlace(p)) continue;
        if (inZoc(p, pid) || p === pl.home) {
          const opp = opposition(p, pid), mine = power(p, pid, false);
          if (mine <= opp * 1.2) wants.push({ p, n: Math.ceil(opp * 1.2) - mine + 1 });
          const nbig = G.prov[p].neutrals.reduce((m, n) => Math.max(m, n.cv), 0);
          if (nbig > 0 && gensAt(pid, p).length) wants.push({ p, n: Math.max(0, nbig * 2 - freeCv(p, pid)) });
        }
      }
      if (plan && canPlace(plan.x)) wants.push({ p: plan.x, n: Math.max(0, Math.ceil(plan.def * S.ai.attackRatio) + 3 - freeCv(plan.x, pid)) });
      // 兵の雇用：国力の半分まで、石高をこえては雇わない（維持費で破産しないように）。給料のぶんは残す
      let cheap = Math.max(0, wealthOf(pid) - soldiersOf(pid));
      let budget = Math.min(Math.floor(wealthOf(pid) * S.ai.soldierShare), pl.funds - reserveNeed(pid) - sal(), cheap);
      for (const w of wants) {
        const n = Math.min(w.n, budget); if (n <= 0) continue;
        U(w.p, pid).cv += n; pl.funds -= n * S.soldierCost; budget -= n;
      }
      if (budget > 0) { const p = (plan && canPlace(plan.x)) ? plan.x : PIDS.find(canPlace); if (p) { U(p, pid).cv += budget; pl.funds -= budget * S.soldierCost; } }
    }
  }
  function payUpkeep(pid){
    const pl = G.players[pid];
    const over = soldiersOf(pid) - wealthOf(pid);
    if (over <= 0) return;
    if (pl.funds >= over) { pl.funds -= over; log(`${pl.name}は石高をこえる兵${over}の維持費を払った`, "money"); return; }
    let rel = over - Math.max(0, pl.funds); pl.funds = 0;
    const ps = PIDS.filter(p => cvAt(p, pid) > 0).sort((a, b) => threat(a, pid) - threat(b, pid));
    const hit = [];
    for (const p of ps) { if (rel <= 0) break; const u = G.prov[p].units[pid]; const take = Math.min(u.cv - u.holed, rel); if (take <= 0) continue; u.cv -= take; rel -= take; if (u.cv <= 0) delete G.prov[p].units[pid]; hit.push(p); }
    for (const p of hit) unrestAndRevolt(p, pid, `${pn(pid)}が給料を払えず、${PROV[p].ja}の兵を手放したため`);
    bankrupt(pid, "兵の維持費を払えない");
  }
  function* humanArmament(pid){
    const pl = G.players[pid];
    const fresh = new Set();
    const where = () => zocList(pid).concat(PIDS.filter(p => fortAt(p, pid) > 0 && !inZoc(p, pid) && !Object.values(G.prov[p].enc).some(e => e.by !== pid))).filter(p => enemyFreeIn(p, pid).length === 0);
    // a. 武将の登用：1枚引いて、雇うか決める
    if (pl.gens.length < S.maxGens || G.cup.length && DATA.gens[G.cup[G.cup.length - 1]].shogun) {
      const c = drawFor(pid);
      if (c !== null) {
        const t = DATA.gens[c], ws = where();
        const a = ws.length ? yield { type: "hire", funds: pl.funds, chit: { name: t.ja.replace(" ", ""), c: t.c, d: t.d, p: t.p, l: t.l, s: t.s, sp: t.sp || "", real: t.real ? 1 : 0 }, where: ws.map(p => ({ p, pj: PROV[p].ja })) } : null;
        if (a && a.hire && pl.funds >= (S.hFreeAll ? 0 : Math.max(0, t.s))) {
          const g = makeGen(c, pid, "vassal"); pl.gens.push(g.id); pl.funds -= Math.max(0, salary(g)); g.since = G.year;
          g.loc = ws.includes(a.at) ? a.at : ws[0]; fresh.add(g.id);
          drawLog(pl, t, `家臣に迎えた（${PROV[g.loc].ja}）`);
        } else { drawLog(pl, t, "雇わなかった"); returnChit(c); }
      }
    }
    // b. 配置換え（AI に任せるか、そのまま）・c. 維持費・d. 兵を雇う
    const canPlace = p => (fortAt(p, pid) > 0 || gensAt(pid, p).some(canLead)) && enemyFreeIn(p, pid).length === 0 && !Object.values(G.prov[p].enc).some(e => e.by !== pid && fortAt(p, pid));
    const armQ = () => ({ type: "arm", funds: pl.funds, wealth: wealthOf(pid), soldiers: soldiersOf(pid), salary: salTotal(pid), cost: S.soldierCost,
      places: PIDS.filter(canPlace).map(p => ({ p, pj: PROV[p].ja, cv: cvAt(p, pid), fort: fortAt(p, pid), threat: threat(p, pid) })) });
    // b. 配置換え
    const a = (yield Object.assign(armQ(), { stage: 1 })) || {};
    if (a.auto) { const plan = chooseTarget(pid); pl.plan = plan ? plan.t : null; transfer(pid, fresh, plan); log(`${pl.name}は兵と武将の配置をととのえた`, "minor"); }
    else {
      for (let n = 0; n < 60; n++) {
        const opts = moveOptions(pid, fresh); if (!opts.length) break;
        const m = yield { type: "move", funds: pl.funds, opts };
        if (!m) break;
        const o = opts.find(x => x.from === m.from); if (!o) continue;
        const d = o.dests.find(x => x.t === m.to); if (!d) continue;
        const cv = Math.max(0, Math.min(o.cv, Math.floor(m.cv) || 0));
        const gs = (m.gens || []).map(id => G.gens[id]).filter(g => g && o.gens.some(x => x.gid === g.id));
        if (!cv && !gs.length) continue;
        if (cv && !d.soldiers) continue;
        if (gs.length && !cv && !d.alone) continue;
        const cost = d.sea && cv ? groups(cv) * d.seaCost : 0;
        if (pl.funds < cost) { log(`${pl.name}は軍資金が足りず、海を渡れなかった（${cost}要る）`); continue; }
        pl.funds -= cost;
        if (cv) { const u = G.prov[m.from].units[pid]; u.cv -= cv; if (u.cv <= 0 && !u.holed) delete G.prov[m.from].units[pid]; U(m.to, pid).cv += cv; }
        for (const g of gs) { g.loc = m.to; g.holed = false; }
        log(`${pl.name}が${PROV[m.from].ja}から${PROV[m.to].ja}へ${cv ? "兵" + cv : ""}${cv && gs.length ? "と" : ""}${gs.map(gname).join("・")}を移した${cost ? "（海の費用" + cost + "）" : ""}`);
      }
    }
    // c. 維持費
    payUpkeep(pid);
    // d. 徴兵
    const a2 = (yield Object.assign(armQ(), { stage: 2 })) || {};
    for (const b of (a2.buys || [])) {
      let want = Math.floor(b.n) || 0; if (want <= 0 || !canPlace(b.p)) continue;
      let n = 0, cost = 0;
      while (n < want) { const c = soldiersOf(pid) + n < wealthOf(pid) ? S.soldierCost : S.soldierCost * 2; if (pl.funds - cost < c) break; cost += c; n++; }
      if (n <= 0) continue;
      U(b.p, pid).cv += n; pl.funds -= cost; log(`${pl.name}が${PROV[b.p].ja}で兵${n}を雇った（費用${cost}）`, "money");
    }
  }
  // 人の配置換え：自分か同盟の国を通って（海は1つまで）、行ける国
  function moveOptions(pid, fresh){
    const out = [];
    const passable = p => (inZoc(p, pid) || inAllyZoc(p, pid)) && enemyFreeIn(p, pid).length === 0;
    for (const from of PIDS) {
      const u = G.prov[from].units[pid]; const cv = u ? u.cv - u.holed : 0;
      const gs = gensAt(pid, from).filter(g => !fresh.has(g.id) && !g.holed);
      if (cv <= 0 && !gs.length) continue;
      const res = {}, seen = {}, q = [{ p: from, sea: null }];
      while (q.length) {
        const c = q.shift(), key = c.p + "|" + (c.sea ? 1 : 0);
        if (seen[key]) continue; seen[key] = 1;
        if (c.p !== from && !res[c.p]) res[c.p] = { sea: c.sea };
        if (c.p !== from && !passable(c.p)) continue;
        for (const a of PROV[c.p].adj) q.push({ p: a, sea: c.sea });
        if (!c.sea) for (const s of PROV[c.p].sea) for (const a of SEAS[s].prov) if (a !== c.p) q.push({ p: a, sea: s });
      }
      const dests = [];
      for (const t in res) {
        if (enemyFreeIn(t, pid).length) continue;
        const zoc = inZoc(t, pid) || inAllyZoc(t, pid);
        const soldiers = zoc || gensAt(pid, t).length > 0 || fortAt(t, pid) > 0 || gs.length > 0;
        const alone = zoc;
        if (!soldiers && !alone) continue;
        const sc = res[t].sea ? (G.sea[res[t].sea].owner !== null && allied(G.sea[res[t].sea].owner, pid) ? 0 : 1) : 0;
        dests.push({ t, tj: PROV[t].ja, zoc: zoc ? 1 : 0, sea: res[t].sea ? 1 : 0, seaCost: sc, soldiers: soldiers ? 1 : 0, alone: alone ? 1 : 0, cv: cvAt(t, pid), fort: fortAt(t, pid), threat: threat(t, pid) });
      }
      if (!dests.length) continue;
      out.push({ from, fj: PROV[from].ja, cv: Math.max(0, cv), gens: gs.map(g => ({ gid: g.id, name: gname(g) })), dests });
    }
    return out;
  }
  let transferTb = [];
  function transfer(pid, fresh, plan){
    transferTb = [];
    transfer0(pid, fresh, plan);
    for (const [was, gs] of transferTb) for (const g of gs) if (G.gens[g.id] && was.get(g) !== g.loc) tb(g);
  }
  function transfer0(pid, fresh, plan){
    const reach = PIDS.filter(p => (inZoc(p, pid) || inAllyZoc(p, pid) || fortAt(p, pid) > 0 || gensAt(pid, p).length) && enemyFreeIn(p, pid).length === 0);
    const set = new Set(reach);
    const comp = {}; let ci = 0;
    for (const p of reach) { if (comp[p] !== undefined) continue; const st = [p]; comp[p] = ci; while (st.length) { const x = st.pop(); for (const a of PROV[x].adj) if (set.has(a) && comp[a] === undefined) { comp[a] = ci; st.push(a); } } ci++; }
    const pl = G.players[pid];
    for (let c = 0; c < ci; c++) {
      const ps = reach.filter(p => comp[p] === c);
      const dest = ps.filter(p => inZoc(p, pid) || fortAt(p, pid) > 0 || gensAt(pid, p).length > 0);
      if (!dest.length) continue;
      // 包囲中（自分が囲んでいる城がある国）の兵は動かさない
      const locked = new Set(ps.filter(p => Object.values(G.prov[p].enc).some(e => e.by === pid) || isProject(p, pid)));
      let pool = 0;
      for (const p of ps) { if (locked.has(p)) continue; const u = G.prov[p].units[pid]; if (u && u.cv > 0) { pool += u.cv - u.holed; u.cv = u.holed; } }
      // 守り：支配を保つのに要る数、中立勢力の包囲に要る数
      const give = (p, n) => { n = Math.min(n, pool); if (n > 0) { U(p, pid).cv += n; pool -= n; } };
      for (const p of dest) {
        if (locked.has(p)) continue;
        const opp = opposition(p, pid), base = fortAt(p, pid) + gensAt(pid, p).reduce((s, g) => s + g.c, 0);
        if (inZoc(p, pid) || p === pl.home) give(p, Math.max(0, Math.ceil(opp * 1.2) + 1 - base));
        const t = threat(p, pid); if (t > fortAt(p, pid)) give(p, Math.ceil((t - fortAt(p, pid)) * 0.5));
      }
      for (const p of dest) { if (locked.has(p)) continue; const nbig = G.prov[p].neutrals.reduce((m, n) => Math.max(m, n.cv), 0); if (nbig && inZoc(p, pid)) give(p, nbig * 2); }
      // 残りは攻め先のとなりへ
      const stage = plan && dest.includes(plan.x) ? plan.x : (dest.includes(pl.home) ? pl.home : dest[0]);
      give(stage, pool);
      for (const p of PIDS) { const u = G.prov[p].units[pid]; if (u && u.cv <= 0 && !u.holed) delete G.prov[p].units[pid]; }
      // 武将：戦の上手な武将は兵の多い国へ、内政の上手な武将は石高の高い国へ
      const gs0 = gensOf(pid).filter(g => !fresh.has(g.id) && comp[g.loc] === c && !g.holed && !locked.has(g.loc));
      const was = new Map(gs0.map(g => [g, g.loc]));
      const dmy = daimyo(pid);
      for (const g of gs0) if (!canLead(g) && !(g.sp === "kyouno") && !canDomestic(g) && dmy && comp[dmy.loc] === c) g.loc = dmy.loc;
      const gs = gs0.filter(g => canLead(g) || g.sp === "kyouno" || canDomestic(g));
      const placed = new Set();
      transferTb.push([was, gs0]);
      // 服従工作が一番：威信の高い武将から、中立勢力のいる自分の国へ先に送る
      { const np = dest.filter(p => inZoc(p, pid) && G.prov[p].neutrals.some(n => n.type !== "I"))
          .sort((a, b) => G.prov[b].neutrals.reduce((x, n) => x + n.cv, 0) - G.prov[a].neutrals.reduce((x, n) => x + n.cv, 0));
        if (np.length) gs.filter(g => g.role !== "daimyo" && g.p >= 2).sort((a, b) => b.p - a.p).forEach((g, i) => { g.loc = np[i % np.length]; placed.add(g); }); }
      const armies = dest.filter(p => cvAt(p, pid) > 0).sort((a, b) => cvAt(b, pid) - cvAt(a, pid));
      const byC = gs.filter(g => !placed.has(g)).sort((a, b) => b.c - a.c);
      armies.forEach((p, i) => { if (byC[i]) { byC[i].loc = p; placed.add(byC[i]); } });
      // 残りの武将：中立勢力のいる自分の国へ威信の高い順に（服従工作）、あとは石高の高い国へ
      let rest = gs.filter(g => !placed.has(g)).sort((a, b) => b.p - a.p);
      const nprov = dest.filter(p => inZoc(p, pid) && G.prov[p].neutrals.some(n => n.type !== "I"))
        .sort((a, b) => G.prov[b].neutrals.reduce((s, n) => s + n.cv, 0) - G.prov[a].neutrals.reduce((s, n) => s + n.cv, 0));
      if (nprov.length) rest.filter(g => g.p >= 2).forEach((g, i) => { g.loc = nprov[i % nprov.length]; placed.add(g); });
      rest = rest.filter(g => !placed.has(g)).sort((a, b) => b.d - a.d);
      const rich = dest.filter(p => inZoc(p, pid)).sort((a, b) => PROV[b].w - PROV[a].w);
      rest.forEach((g, i) => { if (rich.length) g.loc = rich[i % rich.length]; });
    }
    for (const g of gensOf(pid)) g.holed = false;
    for (const p of PIDS) { const u = G.prov[p].units[pid]; if (u) u.holed = 0; }
  }

  // ----- 記録 -----
  function snapshot(){
    const prov = {};
    for (const p of PIDS) {
      const v = G.prov[p];
      prov[p] = { o: v.owner, c: v.ctl, u: v.unrest ? 1 : 0, x: v.christian ? 1 : 0, g: v.gold ? 1 : 0, e: v.euro ? 1 : 0,
        f: Object.entries(v.forts).filter(([, cv]) => cv > 0).map(([q, cv]) => [+q, cv]),
        s: Object.entries(v.units).filter(([, u]) => u.cv > 0).map(([q, u]) => [+q, u.cv, u.holed || 0]),
        n: v.neutrals.map(n => [n.xian ? "X" + n.type : n.type, n.cv]),
        gs: Object.values(G.gens).filter(g => g.loc === p).map(g => [g.owner, gname(g), g.role === "daimyo" ? 1 : 0, g.c, g.d, g.p, g.role === "vassal" && g.sp !== "junkei" ? loyalty(g) : (g.role === "vassal" ? "±3" : null), salary(g), g.holed ? 1 : 0, g.id === G.shogun ? 1 : 0, g.christian ? 1 : 0]) };
    }
    for (const pl of G.players) { const d = pl.alive && daimyo(pl.id); if (d) pl.ab = [d.c, d.d, prestige(pl.id)]; }
    const players = G.players.map(pl => ({ nm: pl.name, fn: pl.full, ab: pl.ab, oy: pl.outYear, ow: pl.outWhy, a: pl.alive ? 1 : 0, f: pl.funds, w: pl.alive ? wealthOf(pl.id) : 0, s: pl.alive ? soldiersOf(pl.id) : 0, n: pl.alive ? zocList(pl.id).length : 0, pr: pl.alive ? prestige(pl.id) : 0, d: (daimyo(pl.id) ? gname(daimyo(pl.id)) : ""), gs: gensOf(pl.id).map(g => [gname(g), g.c, g.d, g.p, g.role === "daimyo" ? 1 : 0, salary(g)]), h: pl.hand.length }));
    const allies = G.alliances.map(a => [a.a, a.b, a.type, a.until]);
    const seas = {}; for (const s in G.sea) seas[s] = G.sea[s].owner;
    G.history.push({ y: G.year, prov, players, allies, seas, log: G.log.slice(), wars: (G.wars || []).slice() });
  }

  let IT = setupG(), FIRSTQ = null;
  function step(ans){ const r = IT.next(ans); if (r.done) { IT = null; return null; } const q = r.value; if (q && q.type !== "judge" && G.hres && G.hres.length) q.judge = G.hres.splice(0); return q; }
  FIRSTQ = step(undefined);
  function view(){
    const pid = S.human, pl = G.players[pid];
    const ord = (G.order || []).filter(p => G.players[p].alive);
    return { turn: { stage: G.stage || "", list: ord.map(q => ({ id: q, name: q === pid ? "あなた（" + G.players[q].name + "）" : G.players[q].name, color: G.players[q].color || "", me: q === pid ? 1 : 0 })), at: G.actor === null || G.actor === undefined ? -1 : ord.indexOf(G.actor) },
      order: ord.indexOf(pid) + 1, orderN: ord.length, funds: pl.funds, income: pl.lastIncome || 0, salary: salTotal(pid), wealth: wealthOf(pid), soldiers: soldiersOf(pid), prestige: pl.alive ? prestige(pid) : 0, alive: pl.alive,
      hand: pl.hand.map(cardLabel), taxHand: pl.taxCards.map(cardLabel), handCards: pl.hand.map(cardInfo), taxCards: pl.taxCards.map(cardInfo),
      gens: gensOf(pid).map(g => ({ gid: g.id, name: gname(g), c: g.c, d: g.d, p: g.p, s: salary(g), l: g.role === "vassal" ? loyalty(g) : null, loc: PROV[g.loc] ? PROV[g.loc].ja : "", daimyo: g.role === "daimyo" ? 1 : 0 })),
      allies: G.alliances.filter(a => a.a === pid || a.b === pid).map(a => G.players[a.a === pid ? a.b : a.a].name),
      neighbors: pl.alive ? neighborsOf(pid).map(q => `${G.players[q].name}（兵${soldiersOf(q)}・軍資金${G.players[q].funds}）`) : [] };
  }
  return {
    G, S, playYear,
    firstQ(){ return FIRSTQ; },
    startYear(){ IT = playYearG(); return step(undefined); },
    diploReq(){ return (S.ally2 ? diploInfo2() : diploInfo()).req; },
    diploNow(a){ if (G.players[S.human] && G.players[S.human].alive) { if (S.ally2) doDiplo2(diploInfo2(), a || {}); else doDiplo(diploInfo(), a || {}); } },
    // あなたの大名がキリスト教の国にいれば、いつでもキリシタン大名になれる（カード3）
    canConvert(){ const pl = G.players[S.human], dm = pl && pl.alive && daimyo(S.human); return !!(S.xian && dm && !pl.christian && G.prov[dm.loc] && G.prov[dm.loc].christian); },
    convertNow(){ if (this.canConvert()) convertDaimyo(S.human); },
    answer(ans){ return step(ans); },
    inYear(){ return !!IT; },
    view, snapshotNow(){ snapshot(); const h = G.history.pop(); return h; },
    run(maxSteps){ let n = 0; while (!G.over && n++ < (maxSteps || 1e9)) playYear(); return G.over; },
    meta(){ return { players: G.players.map(p => ({ name: p.name, color: p.color, home: p.home })), seed: G.seed, settings: S }; }
  };
}

const API = { Game, DEFAULTS, CARD_NAME, ALLY_TYPES };
if (typeof module !== "undefined") module.exports = API; else root.FL = API;
})(typeof window !== "undefined" ? window : globalThis);
