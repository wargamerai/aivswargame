// サン・ナゼール強襲 - 言語の切り替え（日本語 / English）
// ゲームの処理には手を入れず、画面に出た日本語を英語に置き換える（海の戦いの lang.js と同じやり方）
//   - 言語: ?lang=en|ja → 保存した言語（localStorage 'rosnLang'）→ 日本語
//   - 英語のとき、文字の変化を見張って置き換える。アラートとダウンロード（レポート・状況）も置き換える
//   - 日本語に戻すときは、元の文字に戻す（ゲームは続けたまま）
//   - 組み立てた文は、文の型（テンプレート）で訳す。中の名前・場所はさらに訳す
(function () {
'use strict';

// ===== 文全体が一致したときの訳 =====
const EXACT = {
  // 上の帯・タイトル
  'サン・ナゼール強襲': 'Raid on St Nazaire',
  'サン・ナゼール強襲 Raid on St Nazaire': 'Raid on St Nazaire',
  '駒を隠す': 'Hide pieces', '駒を表示': 'Show pieces',
  '移動先を隠す': 'Hide destinations', '移動先を表示': 'Show destinations',
  '状況を書き出す': 'Export status',
  '詳しく：閉じる': 'Details: closed', '詳しく：開く': 'Details: open',
  '結果の画面の「詳しく」（さいころの目や計算）を、いつも開いておくか、閉じておくかを切り替えます': 'Choose whether "Details" (dice and calculations) on the result screen is always open or closed',
  '－': '−', '＋': '+', '地図': 'Map',
  'コマンド部隊': 'Commandos', '艇の一覧': 'Boat list',
  '1942年3月28日、イギリス軍コマンド部隊がフランスのサン・ナゼール港を襲撃した作戦を再現する一人用ゲームです。70勝利点以上で勝利です（史実は53勝利点）。':
    'A solitaire game recreating the British Commando raid on the French port of St Nazaire on 28 March 1942. You win with 70 VP or more (the historical result was 53 VP).',
  'シナリオ16.1「爆撃なし」': 'Scenario 16.1 "No Bombing"',
  '爆撃なし：': 'No Bombing: ',
  'なし（ふつう）': 'Off (normal)',
  '1：シナリオ16.1「爆撃なし」（ルールどおり）': '1: Scenario 16.1 "No Bombing" (official rule)',
  '2：さらに有利 2【独自・ルールにはない】': '2: Even easier 2 [house rule, not in the rules]',
  '3：さらに有利 3【独自・ルールにはない】': '3: Even easier 3 [house rule, not in the rules]',
  '4：さらに有利 4【独自・ルールにはない】': '4: Even easier 4 [house rule, not in the rules]',
  '5：さらに有利 5【独自・ルールにはない】': '5: Even easier 5 [house rule, not in the rules]',
  'シナリオ16.1「爆撃なし」で遊んでいます（ルールどおり）': 'Playing Scenario 16.1 "No Bombing" (official rule)',
  '独自の段階2（ルールにはない。シナリオ16.1よりさらにイギリス軍が有利）で遊んでいます': 'Playing house-rule level 2 (not in the rules; even easier for the British than Scenario 16.1)',
  '独自の段階3（ルールにはない。シナリオ16.1よりさらにイギリス軍が有利）で遊んでいます': 'Playing house-rule level 3 (not in the rules; even easier for the British than Scenario 16.1)',
  '独自の段階4（ルールにはない。シナリオ16.1よりさらにイギリス軍が有利）で遊んでいます': 'Playing house-rule level 4 (not in the rules; even easier for the British than Scenario 16.1)',
  '独自の段階5（ルールにはない。シナリオ16.1よりさらにイギリス軍が有利）で遊んでいます': 'Playing house-rule level 5 (not in the rules; even easier for the British than Scenario 16.1)',
  '上陸まで自動で進める（コマンド部隊を乗せた艇の移動と上陸）': 'Automate up to the landings (movement and landing of boats carrying Commandos)',
  '簡易判定（ドイツ軍の艇への攻撃・砲と探照灯の復旧と照射・ドイツ軍の出現と移動は、フェイズごとにまとめて1回で表示）':
    'Quick resolution (German fire at boats, gun & searchlight restoration and illumination, and German activation and movement are shown once per phase as a summary)',
  'ゲームを始める': 'Start game',
  // 作戦の記入
  '作戦の記入': 'Operation Plan',
  '始める前に、艇と爆破班の動きを決めておきます。決めたとおりに自動で進み、決め直しが要るところだけプレイ中に聞きます。最初は史実どおりに入っています。':
    'Before starting, plan what the boats and demolition teams will do. Play then follows the plan automatically and asks you only where a new decision is needed. The historical plan is filled in to begin with.',
  '選んだ場所は左の盤面に色の丸で出ます。表の行を押すと、その艇・班の場所だけが太く光ります（もう一度押すと元に戻る）。「作戦を保存」を押すと、次に開いたときも保存した内容で始まります。':
    'The chosen places are shown as coloured circles on the map at left. Click a table row to highlight only that boat\'s or team\'s places (click again to undo). Press "Save plan" to start with the saved plan next time too.',
  '上陸地点': 'Landing area', '魚雷の目標': 'Torpedo target', '目標1': 'Target 1', '目標2': 'Target 2', '目標3': 'Target 3',
  '作戦を保存': 'Save plan', '最初の状態（史実）に戻す': 'Reset to the historical plan', '保存しました': 'Saved',
  '乗せる班': 'Teams aboard', '役目のあと': 'After its mission',
  'キャンベルタウン': 'Campbeltown', '111（体当たり）': '111 (ram)',
  '班を上陸させてから撃つ': 'Fires after landing its teams',
  '役目＝班の上陸と魚雷。「撤退」にした艇は、役目を終えた次の移動から自動で外洋へ向かいます（班も魚雷もない艇は最初から）。「残る」にした艇は、役目のあと手で動かします。':
    'Mission = landing its teams and firing its torpedo. Boats set to "Withdraw" head for the Open Sea automatically from the move after their mission (boats with no teams or torpedo from the start). Boats set to "Stay" are moved by hand after their mission.',
  '爆破班の目標': 'Demolition team targets', '目標1（主目標）': 'Target 1 (primary)',
  '全部撤退': 'All withdraw',
  '撤退（上陸した地点へ戻る）': 'Withdraw (return to the landing area)',
  '爆破班は目標へ自動で進み、爆薬を仕掛けて爆破します。主目標を壊すまでは、ほかの目標は爆破できません（ルール）。目標2・3で爆発しなかったときだけ、とどまるか次へ進むかを聞きます。強襲班は上陸地点だけ決め、あとは自由に動かします。':
    'Demolition teams advance to their targets automatically, set charges and blow them. No other target can be blown until the primary target is destroyed (rule). You are asked whether to stay or move on only when targets 2 or 3 fail to blow. Assault teams have only a landing area set; move them freely after that.',
  // 表の見出し
  '番号': 'No.', '艇': 'Boat', '位置': 'Location', '乗員': 'Crew', '砲/魚': 'Guns/Torp', '救助者': 'Survivors', 'コマンド': 'Commandos',
  '班': 'Team', '種類': 'Type', '戦力': 'Str', '弾薬': 'Ammo', 'いる所': 'Location', '目標': 'Targets', '爆薬': 'Charges',
  '部隊': 'Unit', '稼いだ点': 'VP scored', '爆破・魚雷': 'Demolitions & torpedoes', '敵に与えた損害': 'Damage to the enemy', '最後': 'Fate',
  '艦隊の援護射撃': 'Flotilla covering fire', 'サン・ナゼール強襲 活躍の記録': 'Raid on St Nazaire - After-action report', 'サン・ナゼール強襲　活躍の記録': 'Raid on St Nazaire - After-action report',
  // フェイズ
  '砲・探照灯の復旧と照射': 'Gun & Searchlight Restoration and Illumination',
  '港湾防御射撃': 'Harbour Defence Fire', '援護射撃': 'Covering Fire', '埠頭防御射撃': 'Dockside Defence Fire',
  '海上移動': 'Naval Movement', '乗船・下船': 'Loading / Unloading', 'ドイツ軍出現': 'German Activation',
  '陸上移動': 'Land Movement', 'ドイツ軍の移動': 'German Movement', '陸上戦闘': 'Land Combat', 'ドイツ軍の射撃': 'German Fire',
  '爆破': 'Demolition', 'ターン終了': 'End of Turn', 'ゲーム終了': 'End of Game',
  // ボタン・見出し
  '次へ': 'Next', '詳しく': 'Details', '確認': 'OK', 'あなたの判定': 'Your roll', 'ドイツ軍の判定': 'German roll', '判定': 'Roll',
  'さいころを振る': 'Roll the dice', '結果を見る': 'See the result', '赤': 'Red ', '色': 'Colored ', '白': 'White ',
  'イギリス軍（上の駒から）': 'British (top piece first)', 'ドイツ軍': 'Germans',
  '外れ（無事）': 'Miss (safe)', '命中したが効果なし': 'Hit, but no effect', '被弾': 'Hit',
  '炎': 'Fire', '停': 'DIW', '沈': 'Sink', '変': 'TA', '避': 'EV', '光': 'Lit', '停止': 'OOA',
  '未移動': 'Not moved', '未移動（手で動かす）': 'Not moved (move by hand)', '移動済': 'Moved', '射撃済み': 'Fired',
  '爆薬危険': 'Charges at risk', '有効': 'effective', '捕捉': 'trapped',
  '脱出': 'Exited', '全滅': 'Eliminated', '沈没': 'Sunk', '爆発': 'Exploded', '撤退': 'Withdraw', '損傷': 'Damaged', '破壊': 'Destroyed',
  '除去': 'Eliminated', '機能停止': 'Out of action', '混乱': 'Disrupted', '作動': 'Functioning', '効果なし': 'No effect',
  '命中': 'Hit', '外れ': 'Miss', 'なし': 'None', 'イギリス': 'England', '盤外': 'Off map', '強襲': 'Assault',
  '前港(Z)': 'Z (Outer Harbour)', '進入': 'Approach', '進入(近)': 'Near Approach', '外洋': 'Open Sea',
  '魚雷': 'Torpedo', '設置できない': 'Could not set charges', '発見して撤去': 'Found and removed', '遅動魚雷を発射': 'Delayed-action torpedo fired',
  '爆薬を設置': 'Set charges', '爆薬を爆破': 'Blow the charges', '自沈': 'Scuttled',
  '強行上陸': 'Forced landing', '強行上陸 成功！': 'Forced landing succeeded!', '強行上陸 失敗': 'Forced landing failed',
  '駆逐艦': 'Destroyer', '哨戒艇': 'Patrol boat', '航空機': 'Aircraft', '装甲車': 'Armoured car',
  '第705大隊': '705th Battalion', '第703大隊': '703rd Battalion', '第2作業中隊': '2nd Works Company', '第4作業中隊': '4th Works Company',
  // engine.js
  'キャンベルタウンの乗員はいなくなった': 'Campbeltown has no crew left',
  '減速（1 MF面）': 'Speed loss (1 MF side)', '2度目の減速：航行不能': 'Second speed loss: dead in the water', '沈没：': 'Sinking:',
  'コマンド部隊も救助者もいないので、その分の損失はなし': 'No Commandos or survivors aboard, so those losses are ignored',
  '砲がないので魚雷を失う': 'No guns left, so the torpedo is lost',
  '進路変更': 'Turn away (TA)', '回避': 'Evasive action (EV)', '炎上': 'On fire', '複数損失(MC)': 'Multiple casualties (MC)', '砲破壊(KO)': 'Gun knocked out (KO)', '損失(C)': 'Casualty (C)',
  '援護射撃できる目標がない': 'No targets for covering fire', '援護射撃を終えて埠頭防御射撃へ': 'End covering fire and go on to Dockside Defence Fire',
  '埠頭防御射撃をする砲はない': 'No guns for dockside defence fire',
  'この艇の移動を終える': 'End this boat\'s move', '南側ケーソン111に体当たり（1 MF）': 'Ram the southern caisson 111 (1 MF)',
  '外洋へ撤退する（行けるところまで自動で進み、次のターン以降も自動で外洋へ向かう）': 'Withdraw to the Open Sea (moves automatically as far as it can, and keeps heading out in later turns)',
  'シュペルブレッヒャー137': 'Sperrbrecher 137', 'シュペルブレッヒャー137（Aの船）': 'Sperrbrecher 137 (the ship in A)',
  '艦船の撤退dr': 'Ship withdrawal dr', 'キャンベルタウンを自沈させた': 'Campbeltown scuttled',
  // land.js
  'ドイツ軍の出現DR': 'German activation DR', '容器に突撃隊が残っていない': 'No Stosstrupps left in the cup',
  '　装甲車は3台とも盤上にいるので、突撃隊を出す': 'All 3 armoured cars are on the map, so a Stosstrupp appears instead',
  '装甲車は3台とも盤上にいるので、突撃隊を出す': 'All 3 armoured cars are on the map, so a Stosstrupp appears instead',
  'ドイツ軍の移動dr': 'German movement dr', '上陸したコマンド部隊がいないので、ドイツ軍は移動しない': 'No Commandos are ashore, so the Germans do not move',
  '移動したドイツ軍はいない': 'No German units moved',
  'コマンド部隊がUボート掩体壕に近づいた。3つの六角形エリアに突撃隊を2個ずつ置く（14.2）': 'The Commandos have approached the U-boat pens. 2 Stosstrupps are placed in each of the 3 hex areas (14.2)',
  '装甲車は射撃では損失を受けない': 'Armoured cars take no losses from fire',
  '六角形エリアでは1ユニットだけ除去します。どれを除去しますか': 'Only one unit is removed in a hex area. Which one?',
  '迫撃砲が命中：効果dr（1で破壊、2〜3で機能停止、4〜6で混乱）': 'Mortar hit: effect dr (1 destroyed, 2–3 out of action, 4–6 disrupted)',
  '迫撃砲が命中': 'Mortar hit',
  '発電所315がやられた。すべての探照灯が消灯（6.4）': 'Power station 315 is knocked out. All searchlights go dark (6.4)',
  '仕掛けた爆薬は失われる': 'The charges set there are lost',
  '手榴弾': 'grenade', '水上エリアの消滅': 'water area gone', '9.5 装甲車に置き換え': '9.5 replaced by an armoured car',
  '13.21 艦上の突撃隊': '13.21 Stosstrupp aboard ship', '13.21 撤退した艦船': '13.21 withdrawn ship',
  // ui.js
  '海上移動フェイズ：地図か表で艇を選び、行動を選んでください': 'Naval Movement Phase: select a boat on the map or in the table, then choose an action',
  '救助できる生存者がいます（押すと救助します）': 'There are survivors to rescue (click to rescue)',
  '動ける艇はありません': 'No boats can move', '海上移動フェイズを終える': 'End the Naval Movement Phase',
  '戻って動かす': 'Go back and move them', '動かさずに先へ進む': 'Continue without moving them',
  '上陸させられるコマンド部隊はいない': 'No Commandos can land',
  '乗船・下船フェイズ：上陸させるコマンド部隊を選んでください': 'Loading / Unloading Phase: choose the Commandos to land',
  'すべて上陸させる': 'Land all', '上陸を終える': 'Finish landing', '上陸させずに先へ進む': 'Continue without landing them',
  'コマンド部隊の移動：地図でコマンド部隊を選び、移動先（緑の数字＝使うMF）を選んでください': 'Commando movement: select a Commando team on the map, then a destination (green number = MF used)',
  '目標を解除': 'Release targets', '1手前に戻す（直前の移動を取り消す）': 'Undo one step (cancel the last move)',
  '移動を全部やり直す（このフェイズの最初に戻す）': 'Redo all moves (back to the start of this phase)',
  'コマンド部隊の移動を終える': 'End Commando movement',
  '陸上移動：1手前に戻した': 'Land movement: undid one step', '陸上移動をやり直した（このフェイズの最初に戻した）': 'Land movement redone (back to the start of this phase)',
  '目標を解除（あとは手で動かす）': 'Targets released (move by hand from now on)',
  '射撃できるコマンド部隊はいない': 'No Commandos can fire',
  'コマンド部隊の射撃：攻撃を選んでください（各班1回、1エリアから2班まで）': 'Commando fire: choose an attack (once per team, up to 2 teams from one area)',
  '射撃を終える': 'End fire',
  '爆破フェイズ：行動を選んでください（各班1ターンに1回まで。勝利点になるのは建物・施設の爆破だけ）': 'Demolition Phase: choose an action (once per team per turn; only demolishing buildings and installations scores VP)',
  'キャンベルタウンを自沈させる（最後の爆発が有利になる）': 'Scuttle Campbeltown (improves the final explosion)',
  '爆破フェイズを終える': 'End the Demolition Phase',
  'ゲーム終了時のキャンベルタウンの爆発が有利になる（−2）': 'Campbeltown\'s explosion at the end of the game is improved (−2)',
  'ドイツ兵が「爆薬危険」の爆薬を探した': 'German troops searched for charges "at risk"',
  '艇に乗せて撤収させる班があれば選んでください。なければ「次のフェイズへ」': 'Choose any team to embark and evacuate. If none, press "Next phase"',
  '▶ 次のフェイズへ': '▶ Next phase',
  '設置できなかった': 'Could not set charges', '次のターンにもう一度自動で試す': 'Will try again automatically next turn',
  '次のターンの爆破フェイズで自動で爆破する': 'They will be blown automatically in next turn\'s Demolition Phase',
  '決めた目標はこれで終わり': 'The planned targets are finished', 'この班はあとは手で動かす': 'Move this team by hand from now on',
  '爆発しなかった（爆薬危険。ドイツ兵に見つかると撤去される）': 'Did not explode (charges at risk: removed if German troops find them)',
  '主目標なので、壊すまでほかの目標へは進めない（ルール）': 'It is the primary target, so the team cannot go on to other targets until it is destroyed (rule)',
  'とどまって次のターンにもう一度': 'Stay and try again next turn',
  'どうしますか': 'What now?', '撤退する（上陸した地点へ戻る）': 'Withdraw (return to the landing area)',
  '目標をやめて、あとは手で動かす': 'Drop the targets and move by hand from now on',
  '次のターンの爆破フェイズで「爆薬を起爆する」を選ぶと爆発させられる': 'Choose "Detonate the charges" in next turn\'s Demolition Phase to set them off',
  'このターンはもう設置できない': 'No more charges can be set this turn', '次のターンにもう一度試せる': 'You can try again next turn',
  '爆発しなかった': 'Did not explode', '爆薬は「爆薬危険」になり、ドイツ兵に見つかると撤去される': 'The charges are now "at risk" and will be removed if German troops find them',
  '次のターンにもう一度爆破できる': 'You can blow them again next turn',
  'イギリス軍の勝利！': 'British victory!', '勝利点が足りない': 'Not enough VP',
  '遅動魚雷とキャンベルタウンの爆発は、ゲーム終了時にここで判定した': 'The delayed-action torpedoes and Campbeltown\'s explosion were resolved here at the end of the game',
  'ゲーム終了：地図に部隊の軌跡を描きました。レポートを書き出しました（ダウンロード）': 'End of game: unit trails are drawn on the map. The report has been exported (download)',
  'レポートをもう一度書き出す': 'Export the report again', 'もう一度遊ぶ': 'Play again',
  '盤外へ脱出': 'Escaped off the map', '艇に乗って撤収': 'Evacuated by boat', '上陸前に失われた': 'Lost before landing', '上陸しなかった': 'Did not land',
  'ゲームを始めてから押してください': 'Start a game first',
  '行けない': 'cannot get there', 'すでに上陸エリアにいる（乗船・下船フェイズで上陸）': 'already in the landing area (lands in the Loading / Unloading Phase)',
  '乗せているコマンド部隊はいない': 'No Commandos aboard',
  // 状況の書き出し
  '【艇】番号 艇 位置 MF 乗員 砲 魚雷 救助者 状態 搭乗コマンド': '[Boats] No. Boat Location MF Crew Guns Torpedo Survivors Status Commandos aboard',
  '【コマンド部隊】班 種別 主目標 予定上陸 状態 位置 戦力 弾薬': '[Commandos] Team Type Primary Landing Status Location Strength Ammo',
  '【砲】': '[Guns]', '【探照灯】': '[Searchlights]', '【ドイツ軍】エリア: 部隊': '[Germans] Area: units', '【エリアの状態】': '[Area status]', '【ログ】': '[Log]',
};
// 置かれた場所で訳を変える（クラス名|文）
const CTX = {
  'plansub|艇': 'Boats', 'h2|艇': 'Boats', 'h2|コマンド部隊': 'Commandos', 'torphead|魚雷': 'Torpedoes',
  'badge|撤退': 'Withdrawn', 'badge|混乱': 'DIS', 'badge|破壊': 'Destroyed', 'badge|損傷': 'Damaged', 'badge|沈没': 'Sunk', 'badge|爆薬': 'Charges',
  'die|赤': 'Red ', 'die|色': 'Colored ', 'die|白': 'White ',
};

// ===== 文の型（全体が一致したら、その型で訳す。$1… の中身はさらに訳す） =====
const A = [];
const a = (re, out) => A.push([re, out]);
const HOW = { '魚雷': 'torpedo', '遅動魚雷': 'delayed-action torpedo', '爆発': 'explosion', '爆破': 'demolition' };
const RES = { '破壊': 'destroyed', '損傷': 'damaged', '効果なし': 'no effect', '機能停止': 'out of action', '混乱': 'disrupted', '除去': 'eliminated' };
const pctWord = { '命中': 'hit', '破壊': 'destroy', '機能停止': 'out of action', '混乱': 'disrupt', '全滅': 'eliminate', '黙らせる': 'silence', '効果なし': 'no effect', '損傷': 'damage', '成功': 'success' };

// --- 班の行動の前置き（「Smalley班（216）：…」）
a(/^([A-Z]\w+)班（([\w-]+)）：(.+)$/, '$1 team ($2): $3');
a(/^([A-Z]\w+)班（地点([\w-]+)）：(.+)$/, '$1 team (area $2): $3');

// --- ターン・フェイズ・上の帯
a(/^━━ ターン (\S+) ━━$/, '━━ Turn $1 ━━');
a(/^── (.+) ──$/, '── $1 ──');
a(/^次は「(.+)」フェイズです$/, 'Next: $1 Phase');
a(/^次は(.+)です$/, 'Next: $1');
a(/^(.+)を始める$/, 'Start $1');
a(/^ターン (\S+)（(\d+)\/30）$/, 'Turn $1 ($2/30)');
a(/^ターン (\S+)（(\d+)\/30） フェイズ (.*)$/, 'Turn $1 ($2/30) Phase $3');
a(/^勝利点 (\d+)(?: ＋生存者 ([\d.]+))?$/, (g) => `VP ${g[1]}${g[2] ? ' + survivors ' + g[2] : ''}`);
a(/^勝利点 (\d+)（生存者 ([\d.]+)） 艦隊砲力 (\d+)（援護射撃DRM \+(\d+)）$/, 'VP $1 (survivors $2) Flotilla guns $3 (covering fire DRM +$4)');
a(/^艦隊砲力 (\d+)（援護射撃DRM \+(\d+)）$/, 'Flotilla guns $1 (covering fire DRM +$2)');
a(/^サン・ナゼール強襲 状況 (.+)$/, 'Raid on St Nazaire status $1');
a(/^勝利点 ([\d.]+)（70以上で勝利）$/, 'VP $1 (70 or more wins)');
a(/^ゲーム終了：勝利点 ([\d.]+)（70以上で勝利、史実は53）$/, 'End of game: $1 VP (70 or more wins; historical result 53)');
a(/^勝利点：破壊(\d+)＋損傷(\d+)＋生存者([\d.]+)＝([\d.]+)（70以上で勝利、史実は53）$/, 'VP: destroyed $1 + damaged $2 + survivors $3 = $4 (70 or more wins; historical result 53)');
a(/^勝利点 (\d+)$/, 'VP $1');

// --- 損失（engine）
a(/^弾薬dr (\d+)＞戦力(\d+)：(\w+)班の弾薬が1減る（残り(\d+)）$/, 'Ammo dr $1 > strength $2: $3 team loses 1 ammo ($4 left)');
a(/^(\w+)班 −(\d+)（戦力(-?\d+)）$/, '$1 team −$2 (strength $3)');
a(/^(\w+)班は全滅$/, '$1 team eliminated');
a(/^乗員 −(\d+)（残り(\d+)）$/, 'Crew −$1 ($2 left)');
a(/^キャンベルタウンは乗員の損失で砲力 −(\d+)（(\d+)）$/, 'Campbeltown loses $1 gun strength from crew losses ($2)');
a(/^救助者 −(\d+)（残り(\d+)）$/, 'Survivors −$1 ($2 left)');
a(/^減速（裏面 (\d+) MF）$/, 'Speed loss (reduced side, $1 MF)');
a(/^沈没：乗員 −(\d+)$/, 'Sinking: crew −$1');
a(/^沈没：救助者 −(\d+)$/, 'Sinking: survivors −$1');
a(/^(.+?)は沈みつつある。海上移動フェイズの終わりまでに救助されない者は失われる$/, '$1 is sinking. Anyone not rescued by the end of the Naval Movement Phase is lost');
a(/^(.+?)は2度目の炎上で爆発。生存者なし$/, '$1 explodes after catching fire a second time. No survivors');
a(/^(.+?)の複数損失(（MC）)?：トライアド$/, '$1 multiple casualties (MC): triad');
a(/^(.+?)の複数損失(（MC）)?：DR(（白の目が損失）)?$/, (g, m) => `${g[1]} multiple casualties (MC): DR${m[3] ? ' (white die = losses)' : ''}`);
a(/^(.+?)の複数損失(（MC）)?$/, '$1 multiple casualties (MC)');
a(/^MC トライアド 赤(\d)・色(\d)・白(\d)$/, 'MC triad: red $1, colored $2, white $3');
a(/^赤(\d)の班（(.*?)）は乗っていないので、コマンド部隊の損失はなし$/, 'The team for red $1 ($2) is not aboard, so there is no Commando loss');
a(/^MC DR 色(\d)・白(\d)：損失(\d)$/, 'MC DR: colored $1, white $2: $3 losses');
a(/^艇の乗員を減らす（(\d+) → (\d+)）$/, 'Reduce the boat\'s crew ($1 → $2)');
a(/^搭乗中の(\w+)班を減らす（戦力(\d+) → (-?\d+)）$/, 'Reduce the $1 team aboard (strength $2 → $3)');
a(/^(.+?)に人的損失1。艇の乗員か、搭乗中のコマンド部隊を選んでください$/, '$1 suffers 1 casualty. Choose the boat\'s crew or a Commando team aboard');
a(/^砲 −1（砲力(\d+)）$/, 'Gun −1 (gun strength $1)');
a(/^(進路変更|回避)：次の移動で (\d+) MF を失う$/, '$1: loses $2 MF on its next move');
a(/^(.+?)に命中：効果DR(?:（\+(\d+)）)?$/, (g) => `Hit on ${g[1]}: effect DR${g[2] ? ' (+' + g[2] + ')' : ''}`);
a(/^(.+?)に命中$/, 'Hit on $1');
a(/^効果DR (\d)\+(\d)(\+\d+)?＝(\d+)：(.+)$/, 'Effect DR $1+$2$3 = $4: $5');
a(/^(.+?)に命中　(.+)$/, 'Hit on $1 — $2');

// --- 探照灯・復旧
a(/^探照灯(\d+)が(.+?)を照らす(：捕捉dr)?(?:（(\d+)以下で捕捉）)?$/, (g) => `Searchlight ${g[1]} illuminates ${g[2]}${g[3] ? ': trap dr' : ''}${g[4] ? ' (traps on ' + g[4] + ' or less)' : ''}`);
a(/^探照灯(\d+)：(.+?)を照射(?:（効果dr (\d)／対象(\d+)）)?(：捕捉できず効果なし)?$/, (g, m) => `Searchlight ${g[1]}: illuminates ${g[2]}${m[3] ? ` (effect dr ${m[3]} / targets ${m[4]})` : ''}${m[5] ? ': nothing trapped, no effect' : ''}`);
a(/^(\w+)の復旧DR(（機能停止：3以下で作動、7以下で混乱）|（混乱：7以下で作動）)?$/, (g, m) => `Restoration DR for ${g[1]}${m[2] ? (m[2].includes('機能停止') ? ' (out of action: functioning on 3 or less, disrupted on 7 or less)' : ' (disrupted: functioning on 7 or less)') : ''}`);
a(/^復旧DR (\w+)：(\d+) → (.+)$/, 'Restoration DR $1: $2 → $3');
a(/^探照灯(\d+)の照射先dr(?:（1〜3：(.+?)、4〜5：(.+?)、6：(.+?)）)?$/, (g) => `Searchlight ${g[1]} beam direction dr${g[2] ? ` (1–3: ${g[2]}, 4–5: ${g[3]}, 6: ${g[4]})` : ''}`);
a(/^探照灯(\d+) 照射dr (\d)$/, 'Searchlight $1 beam direction dr $2');
a(/^選択DR (\d+) に同じ近さの艇が複数あります。どれに命中させますか$/, 'Several boats are equally close to selection DR $1. Which one is hit?');
a(/^選択DR (\d+) に同じ近さのエリアがあります。どこに出しますか$/, 'Several areas are equally close to selection DR $1. Where does the unit appear?');
a(/^探照灯(\d+)の補助電源DR(（7以下で復旧）)?$/, (g, m) => `Searchlight ${g[1]} auxiliary power DR${m[2] ? ' (restored on 7 or less)' : ''}`);
a(/^探照灯(\d+)：補助電源DR (\d+) (復旧|復旧せず)$/, (g, m) => `Searchlight ${g[1]}: auxiliary power DR ${g[2]} ${m[3] === '復旧' ? 'restored' : 'not restored'}`);
a(/^光束(\d+)がこの艇を捕捉（このターンの間、この艇への射撃は−1）$/, 'Beam $1 traps this boat (fire at it is −1 for the rest of this turn)');
a(/^光束(\d+)を使った（捕捉）$/, 'Beam $1 used (target trapped)');

// --- 射撃の記録（命中dr … ＝ … 命中/外れ）
a(/^(.+?) ?→ ?(.+?)：命中dr (\d+)(（.+?）)?＝(-?\d+) (命中|外れ)(.*)$/, (g, m) => `${g[1]} → ${g[2]}: hit dr ${m[3]}${m[4] ? ' ' + g[4] : ''} = ${m[5]} ${m[6] === '命中' ? 'Hit' : 'Miss'}${m[7] ? ' ' + g[7] : ''}`);
a(/^(.+?)：命中dr(（.+）)?$/, (g, m) => `${g[1]}: hit dr${m[2] ? ' ' + g[2] : ''}`);
a(/^(.+?)：効果dr(（.+）)?$/, (g, m) => `${g[1]}: effect dr${m[2] ? ' ' + g[2] : ''}`);
a(/^(.+?)：dr(（.+）)?$/, (g, m) => `${g[1]}: dr${m[2] ? ' ' + g[2] : ''}`);
a(/^(.+?)：dr (\d+)(−1)?＝(-?\d+) (命中|外れ)$/, (g, m) => `${g[1]}: dr ${m[2]}${m[3] || ''} = ${m[4]} ${m[5] === '命中' ? 'Hit' : 'Miss'}`);
a(/^港湾防御射撃(\d+)(?:（赤(\d)・選択(\d+)）)?$/, (g) => `Harbour defence shot ${g[1]}${g[2] ? ` (red ${g[2]}, selection ${g[3]})` : ''}`);
a(/^埠頭射撃(\d+)(?:（赤(\d)・選択(\d+)）)?$/, (g) => `Dockside shot ${g[1]}${g[2] ? ` (red ${g[2]}, selection ${g[3]})` : ''}`);
a(/^港湾防御射撃(\d+)：トライアド(（赤＝命中の判定、色・白＝狙う艇）)?$/, (g, m) => `Harbour defence shot ${g[1]}: triad${m[2] ? ' (red = to-hit, colored + white = boat targeted)' : ''}`);
a(/^埠頭射撃(\d+)：トライアド(（赤＝命中の判定、色・白＝狙う艇）)?$/, (g, m) => `Dockside shot ${g[1]}: triad${m[2] ? ' (red = to-hit, colored + white = boat targeted)' : ''}`);
a(/^航空機（(\d+)回目）$/, 'Aircraft (attack $1)');
a(/^(.+?)（作戦の記入どおり）$/, '$1 (as planned)');
a(/^(.+?)の外洋遭遇DR(（5以上で安全に撤退）)?$/, (g, m) => `${g[1]} Open Sea encounter DR${m[2] ? ' (5 or more: withdraws safely)' : ''}`);
a(/^外洋遭遇DR (\d+)：(.+?)は安全に撤退$/, 'Open Sea encounter DR $1: $2 withdraws safely');
a(/^外洋遭遇DR (\d+)：(.+?)は(駆逐艦|哨戒艇|航空機)に攻撃される$/, (g, m) => `Open Sea encounter DR ${g[1]}: ${g[2]} is attacked by ${{ 駆逐艦: 'a destroyer', 哨戒艇: 'a patrol boat', 航空機: 'aircraft' }[m[3]]}`);
a(/^哨戒艇：目標の砲(\d+)区画につき命中dr \+1$/, 'Patrol boat: +1 to the hit dr for each of the target\'s $1 gun boxes');
a(/^(.+?)は外洋で沈んだ$/, '$1 sank in the Open Sea');
a(/^(.+?)はMFがなく、外洋にもう1ターン留まる$/, '$1 has no MF left and stays in the Open Sea another turn');
a(/^(.+?)はイギリスへ撤退$/, '$1 withdraws to England');
a(/^(.+?)はイギリスへ撤退（乗員(\d+)・救助者(\d+)：([\d.]+)勝利点）$/, '$1 withdraws to England (crew $2, survivors $3: $4 VP)');
a(/^指定射撃 → (.+?)（自動命中）$/, 'Designated fire → $1 (automatic hit)');

// --- 援護射撃
a(/^英軍艦隊（([^（）]+)）$/, 'British flotilla ($1)');
a(/^援護射撃を終えて(.+)へ$/, 'End covering fire and go on to $1');
a(/^爆破班(\d+)班を目標へ進めた$/, 'Moved $1 demolition teams toward their targets');
a(/^撃つ砲か探照灯を選んでください（艦隊砲力(\d+)、命中修正 ＋(\d+)）$/, 'Choose a gun or searchlight to fire at (flotilla guns $1, to-hit modifier +$2)');
a(/^英軍艦隊の援護射撃$/, 'British flotilla covering fire');
a(/^(.+?)　トライアド（DR＋修正(\d+)が7以下で命中。命中なら赤の目で効果）$/, '$1 — triad (hit if DR + $2 is 7 or less; on a hit the red die gives the effect)');
a(/^(.+?)　トライアド 赤(\d)・色(\d)・白(\d)、DR (\d+)\+(\d+)\+(\d+)＝(\d+) (命中|外れ（援護射撃終了）)$/, (g, m) => `${g[1]} — triad red ${m[2]}, colored ${m[3]}, white ${m[4]}, DR ${m[5]}+${m[6]}+${m[7]} = ${m[8]} ${m[9] === '命中' ? 'Hit' : 'Miss (covering fire ends)'}`);
a(/^(.+?)[ 　]外れ・援護射撃終了$/, '$1 — miss, covering fire ends');
a(/^独軍埠頭砲（(.+?)） → (.+?)　(\d+)門、命中値(\d+)$/, 'German dockside guns ($1) → $2 — $3 guns, hit number $4');

// --- 艇の行動
a(/^上陸エリア(\d+)を離れる（1 MF）$/, 'Leave landing area $1 (1 MF)');
a(/^上陸エリア(\d+)を離れる$/, 'Leave landing area $1');
a(/^上陸エリア(\d+)に入る$/, 'Enter landing area $1');
a(/^([\d-]+)に強行上陸を試みる$/, 'Attempt a forced landing at $1');
a(/^([^、が]+?)の生存者を救助$/, 'Rescue the survivors of $1');
a(/^(.+?)を魚雷攻撃$/, 'Torpedo $1');
a(/^外洋へ撤退する$/, 'Withdraw to the Open Sea');
a(/^南側ケーソン111に体当たり$/, 'Ram the southern caisson 111');
a(/^(.+?)へ移動$/, 'Move to $1');
a(/^(.+?)へ移動（(\d+) MF）$/, 'Move to $1 ($2 MF)');
a(/^上陸エリア(\d+)に入る（1 MF）$/, 'Enter landing area $1 (1 MF)');
a(/^([\d-]+)に強行上陸を試みる（残りMFすべて、dr1〜2で成功）$/, 'Attempt a forced landing at $1 (all remaining MF; succeeds on dr 1–2)');
a(/^遅動魚雷で閘門(\d+)を攻撃$/, 'Attack lock gate $1 with a delayed-action torpedo');
a(/^遅動魚雷で閘門(\d+)を攻撃（1 MF、ゲーム終了時に解決）$/, 'Attack lock gate $1 with a delayed-action torpedo (1 MF; resolved at the end of the game)');
a(/^(.+?)を魚雷攻撃（1 MF）$/, 'Torpedo $1 (1 MF)');
a(/^(.+?)の生存者を救助（1 MF）$/, 'Rescue the survivors of $1 (1 MF)');
a(/^(.+?)から乗員・コマンド部隊を移乗（1 MF）$/, 'Transfer crew and Commandos from $1 (1 MF)');
a(/^(.+?)：上陸エリア(\d+)を離れる$/, '$1: leaves landing area $2');
a(/^(.+?)：上陸エリア(\d+)に入る$/, '$1: enters landing area $2');
a(/^(.+?)：([\d-]+)への強行上陸(（dr 2以下で成功）)?$/, (g, m) => `${g[1]}: forced landing at ${g[2]}${m[3] ? ' (succeeds on dr 2 or less)' : ''}`);
a(/^(.+?)：([\d-]+)への強行上陸 ?dr (\d) (成功|失敗)$/, (g, m) => `${g[1]}: forced landing at ${g[2]} dr ${g[3]} ${m[4] === '成功' ? 'succeeded' : 'failed'}`);
a(/^キャンベルタウンが南側ケーソン111に体当たり（体当たり時の速度 (\d+)）$/, 'Campbeltown rams the southern caisson 111 (speed when ramming $1)');
a(/^(.+?)　遅動魚雷を発射(（ゲーム終了時に解決）)?$/, (g, m) => `${g[1]} — delayed-action torpedo fired${m[2] ? ' (resolved at the end of the game)' : ''}`);
a(/^(.+?)　魚雷攻撃(?:（dr(−1)?が2以下で破壊、4以下で損傷）)?$/, (g, m) => `${g[1]} — torpedo attack${m[0].includes('（') ? ` (destroyed if dr${m[2] || ''} is 2 or less, damaged on 4 or less)` : ''}`);
a(/^(.+?)　魚雷攻撃 dr (\d)(−1)?＝(-?\d+) (破壊|損傷|効果なし)$/, (g, m) => `${g[1]} — torpedo attack dr ${m[2]}${m[3] || ''} = ${m[4]} ${RES[m[5]]}`);
a(/^(.+?)　魚雷攻撃・(.+)$/, (g, m) => `${g[1]} — torpedo attack, ${RES[m[2]] || g[2]}`);
a(/^(.+?)が(.+?)から(\d+)区画を救助$/, '$1 rescues $3 boxes from $2');
a(/^(.+?)が(.+?)から(\d+)区画を救助（救助者(\d+)）$/, '$1 rescues $3 boxes from $2 (survivors $4)');
a(/^閘門(\d+)（ドックの門）$/, 'Lock gate $1 (dock gate)');
a(/^(.+?)：撤退 (.+)$/, '$1: withdraws $2');
a(/^(.+?)に残る$/, 'Stay in $1');
a(/^艦船撤退dr (\d)：該当の艦船はすでに撤退・沈没・損傷しているので撤退なし$/, 'Ship withdrawal dr $1: those ships are already withdrawn, sunk or damaged, so none withdraw');
a(/^艦船撤退dr (\d)：(.+?)がUボート掩体壕へ撤退$/, (g, m) => `Ship withdrawal dr ${g[1]}: ${m[2].split('・').join(', ')} withdraw to the U-boat pens`);
a(/^(.+?)が沈没(?:（救助されなかった(\d+)区画を失う）)?$/, (g) => `${g[1]} sank${g[2] ? ` (${g[2]} boxes not rescued are lost)` : ''}`);
a(/^(シュペルブレッヒャー137|エリア[\d-]+)を破壊：(\d+)勝利点$/, 'Destroyed $1: $2 VP');
a(/^(\w+)班が([\d-]+)に上陸（戦力(\d+)）$/, '$1 team lands in area $2 (strength $3)');
a(/^遅動魚雷 → 閘門(\d+)(?:（dr(−1)?が2以下で破壊、4以下で損傷）)?$/, (g, m) => `Delayed-action torpedo → lock gate ${g[1]}${m[0].includes('（') ? ` (destroyed if dr${m[2] || ''} is 2 or less, damaged on 4 or less)` : ''}`);
a(/^遅動魚雷 → 閘門(\d+)：dr (\d)＝(-?\d+) (破壊|損傷|効果なし)$/, (g, m) => `Delayed-action torpedo → lock gate ${g[1]}: dr ${m[2]} = ${m[3]} ${RES[m[4]]}`);
a(/^キャンベルタウンの爆発 → 南側ケーソン111(?:（dr([+-]?\d+)が3以下で破壊、4で損傷）)?$/, (g, m) => `Campbeltown explodes → southern caisson 111${m[1] != null ? ` (destroyed if dr ${m[1]} is 3 or less, damaged on 4)` : ''}`);
a(/^キャンベルタウンの爆発 → 南側ケーソン111：dr (\d)([+-]?\d+)＝(-?\d+) (破壊|損傷|効果なし)$/, (g, m) => `Campbeltown explodes → southern caisson 111: dr ${m[1]}${m[2]} = ${m[3]} ${RES[m[4]]}`);

// --- 自動の移動（engine / ui）
a(/^(.+?)（MF切れ。上陸(\d+)はゾーン(\w)から）$/, '$1 (out of MF; landing area $2 is entered from zone $3)');
a(/^(.+)（([^（）]+)に残る）$/, '$1 (stays in $2)');
a(/^(.+)（([^（）]+)へ向かう途中）$/, '$1 (on the way to $2)');
a(/^(.+?)（次のターンに外洋遭遇判定、無事ならイギリスへ）$/, '$1 (Open Sea encounter check next turn; to England if safe)');
a(/^(.+?)（MF切れ。次のターンも自動で外洋へ）$/, '$1 (out of MF; continues to the Open Sea automatically next turn)');
a(/^(.+)（([^（）]+(?:（[^（）]*）)?)へ。撃つのは次のターン）$/, '$1 (heading for $2; fires next turn)');
a(/^(.+?)：(.+?)へ（魚雷は次のターン）$/, '$1: to $2 (torpedo next turn)');
a(/^撤退する艇を外洋へ進めた(?:（(\d+)隻。作戦の記入で「撤退」にした艇を含む）)?$/, (g) => `Withdrawing boats moved toward the Open Sea${g[1] ? ` (${g[1]}, including boats set to "Withdraw" in the plan)` : ''}`);
a(/^([^、]+?)が([^、]+?)の生存者を救助$/, '$1 rescues the survivors of $2');
a(/^残る場所へ進めた艇(?:（(\d+)隻）)?$/, (g) => `Boats moved toward the zones where they stay${g[1] ? ` (${g[1]})` : ''}`);
a(/^上陸へ向けて自動で進めた艇(?:（(\d+)隻）)?$/, (g) => `Boats advanced automatically toward their landings${g[1] ? ` (${g[1]})` : ''}`);
a(/^魚雷艇を目標へ進めた(?:（(\d+)隻）)?$/, (g) => `Torpedo boats moved toward their targets${g[1] ? ` (${g[1]})` : ''}`);
a(/^(.+?)で、(.+?)の生存者を救助する（1 MF）$/, 'Use $1 to rescue the survivors of $2 (1 MF)');
a(/^★ 今撃てる：(.+)$/, '★ Can fire now: $1');
a(/^★ (.+?)をゾーン(\w)へ進めて (.+?) を魚雷攻撃（(\d+)\+1 MF）$/, '★ Move $1 to zone $2 and torpedo $3 ($4+1 MF)');
a(/^▶ (.+?)を (.+?) の方へ進める（ゾーン(\w)まで(\d+) MF。撃つのは次のターン）$/, '▶ Move $1 toward $2 ($4 MF to zone $3; fires next turn)');
a(/^動ける艇：(.+)$/, 'Boats that can move: $1');
a(/^まだ動かしていない艇が(\d+)隻あります（(.+)）。役目が残っています$/, (g) => `${g[1]} ${g[1] === '1' ? 'boat has' : 'boats have'} not moved yet (${g[2]}). ${g[1] === '1' ? 'It still has a mission' : 'They still have missions'}`);
a(/^まだ動かしていない班が(\d+)班あります（(.+)）$/, (g) => `${g[1]} ${g[1] === '1' ? 'team has' : 'teams have'} not moved yet (${g[2]})`);
a(/^動かさずに進んだ艇：(.+)$/, 'Boats left unmoved: $1');
a(/^動かさずに進んだ班：(.+)$/, 'Teams left unmoved: $1');
a(/^(\d+)班が上陸$/, (g) => g[1] === '1' ? '1 team lands' : `${g[1]} teams land`);
a(/^(\w+)班（(.+?)）を([\d-]+)に上陸$/, 'Land the $1 team ($2) in area $3');
a(/^まだ上陸していない班が(\d+)班あります（(.+)）。上陸させますか$/, (g) => `${g[1]} ${g[1] === '1' ? 'team has' : 'teams have'} not landed yet (${g[2]}). Land ${g[1] === '1' ? 'it' : 'them'}?`);
a(/^上陸させずに進んだ班：(.+)$/, 'Teams not landed: $1');
a(/^爆破班(\d+)班を目標へ進めた(（作戦の記入どおり）)?$/, (g, m) => `Moved ${g[1]} demolition teams toward their targets${m[2] ? ' (as planned)' : ''}`);
a(/^爆破班(\d+)班を目標へ$/, 'Move $1 demolition teams toward their targets');
a(/^▶ 爆破班を目標へまっすぐ進める（(.+)）$/, (g, m) => `▶ Move the demolition teams straight to their targets (${m[1].split('・').join(', ')})`);
a(/^(.+?)（(\d+) MF）目標(\d+)まで(?:あと(\d+) MF|到着)$/, (g) => `${g[1]} (${g[2]} MF), ${g[4] ? g[4] + ' MF more to target ' + g[3] : 'reached target ' + g[3]}`);
a(/^上陸したターンなので(\d+)MF$/, 'Landed this turn, so $1 MF');
a(/^敵（(.+?)）のいる地点([\w-]+)から出るには、さらに1MF$/, (g, m) => `Leaving area ${m[2]} with enemy units (${m[1].split('・').map(x => tr(x)).join(', ')}) costs 1 more MF`);
a(/^(\w+)班 戦力(\d+) 残りMF (\d+)(?:　（(.+)）)?$/, (g) => `${g[1]} team strength ${g[2]}, MF left ${g[3]}${g[4] ? ' (' + g[4] + ')' : ''}`);
a(/^(\w+)班：目標(\d+)をやめて(撤退|次の目標(\d+)へ|手で動かす)$/, (g, m) => `${m[1]} team: drops target ${m[2]} and ${m[3] === '撤退' ? 'withdraws' : m[4] ? 'moves on to target ' + m[4] : 'is moved by hand'}`);
a(/^(\w+)班：目標(\d+)は(爆発しなかった|損傷にとどまった)。どうしますか$/, (g, m) => `${m[1]} team: target ${m[2]} ${m[3] === '爆発しなかった' ? 'did not blow' : 'was only damaged'}. What now?`);
a(/^とどまって、次のターンにもう一度(爆破|仕掛けて爆破)する$/, (g, m) => m[1] === '爆破' ? 'Stay and blow it again next turn' : 'Stay, set charges and blow it again next turn');
a(/^次の目標(\d+)へ進む$/, 'Move on to the next target $1');
a(/^([^　→ ]+?)欄へ撤退$/, 'withdraw to the $1 box');
a(/^(\w+)班（地点([\w-]+)・戦力(\d+)） → (.+)$/, '$1 team (area $2, strength $3) → $4');
a(/^(\w+)班（(\S+?)・戦力(\d+)）を(.+)に乗せる$/, 'Embark the $1 team ($2, strength $3) on $4');

// --- 爆破（ui）
a(/^爆薬を(\S+?)に仕掛けた(（地図に爆薬の印）)?$/, (g, m) => `Charges set in ${g[1]}${m[2] ? ' (marked on the map)' : ''}`);
a(/^(\S+?)を破壊した$/, 'Destroyed $1');
a(/^次は上陸した地点([\w-]+)へ撤退する$/, 'Next: withdraw to landing area $1');
a(/^次は目標(\S+?)へ自動で向かう$/, 'Next: heads for target $1 automatically');
a(/^(\S+?)は損傷(のまま)?（勝利点は終了時に半分）$/, (g, m) => `${g[1]} ${m[2] ? 'remains damaged' : 'damaged'} (half VP at the end of the game)`);
a(/^(\w+)班（地点([\w-]+)）：(.+)$/, '$1 team (area $2): $3');

// --- 陸上（land.js）
a(/^警戒レベル(\d)の突撃隊を容器に入れる$/, 'Alert level $1 Stosstrupps go into the cup');
a(/^除去されたレベル3〜5の突撃隊(\d+)個を容器に戻す$/, '$1 eliminated level 3–5 Stosstrupps return to the cup');
a(/^(.+?)が(.+?)に出現(?:（(.+)）)?$/, (g) => `${g[1]} appears in ${g[2]}${g[3] ? ' (' + g[3] + ')' : ''}`);
a(/^(\w+)を復旧させ、この突撃隊は戦力が1減る(?:（(\d+)）)?$/, (g) => `${g[1]} restored; this Stosstrupp loses 1 strength${g[2] ? ` (${g[2]})` : ''}`);
a(/^(\d+)部隊を除去$/, (g) => `Eliminated ${g[1]} ${g[1] === '1' ? 'unit' : 'units'}`);
a(/^(.+?)を除去(?:（(.+)）)?$/, (g) => `${g[1]} eliminated${g[2] ? ' (' + g[2] + ')' : ''}`);
a(/^(.+?) 戦力−(\d+)$/, '$1 strength −$2');
a(/^出現DR (\d)\+(\d)([+-]?-?\d+)＝(-?\d+)：(\d+)ユニットが出現判定$/, 'Activation DR $1+$2$3 = $4: $5 units roll for activation');
a(/^出現(\d+)：場所を決めるトライアド$/, 'Activation $1: triad for location');
a(/^トライアド 赤(\d)・選択(\d+) → (.+)$/, 'Triad red $1, selection $2 → $3');
a(/^(コマンド部隊がいる|このエリアはもうない|コマンド部隊に届かない)ので、突撃隊は容器に戻す$/, (g, m) => `${{ コマンド部隊がいる: 'Commandos are there', このエリアはもうない: 'This area no longer exists', コマンド部隊に届かない: 'Cannot reach the Commandos' }[m[1]]}, so the Stosstrupp returns to the cup`);
a(/^ドイツ軍移動dr (\d)$/, 'German movement dr $1');
a(/^(.+?)（MF(\d+)）がエリア([\w-]+)のコマンド部隊へ進入$/, '$1 (MF $2) moves in on the Commandos in area $3');
a(/^(.+?)（コマンド部隊へ進入）$/, '$1 (moves in on the Commandos)');
a(/^ドイツ軍の移動(?:（(\d+)ユニット）)?$/, (g) => `German movement${g[1] ? ` (${g[1]} units)` : ''}`);
a(/^(\S+?)の爆薬は「爆薬危険」になる$/, 'The charges in $1 are now "at risk"');
a(/^(\w+)班は盤外へ撤退（([\d.]+)勝利点）$/, '$1 team withdraws off the map ($2 VP)');
a(/^(\w+)班は消えたエリア([\w-]+)から脱出できず除去$/, '$1 team could not escape from vanished area $2 and is removed');
a(/^(.+?)（エリア([\w-]+)）を射撃 (.+)$/, 'Fire at $1 (area $2) $3');
a(/^手榴弾攻撃：エリア([\w-]+)の突撃隊・装甲車すべて(（六角形なので1ユニットだけ）)?(?:（弾薬(\d+)）［成功50%｜失敗でも弾薬1を使う］)?$/, (g, m) => `Grenade attack: all Stosstrupps and armoured cars in area ${m[1]}${m[2] ? ' (hex: one unit only)' : ''}${m[3] ? ` (ammo ${m[3]}) [success 50% | uses 1 ammo even if it fails]` : ''}`);
a(/^手榴弾攻撃：([^　]+?)(?:（弾薬(\d+)）［破壊(100%（故障中で単独）|50%)］)?$/, (g, m) => `Grenade attack: ${g[1]}${m[2] ? ` (ammo ${m[2]}) [destroy ${m[3] === '50%' ? '50%' : '100% (inoperative and alone)'}]` : ''}`);
a(/^2インチ迫撃砲で高射砲塔(\w+)を射撃(［.+］)?$/, 'Fire the 2-inch mortar at flak tower $1 $2');
a(/^(\w+)班の手榴弾攻撃(?:（dr 3以下で成功）)?$/, (g, m) => `${g[1]} team grenade attack${m[0].includes('（') ? ' (succeeds on dr 3 or less)' : ''}`);
a(/^(\w+)班の手榴弾攻撃(（故障中で単独なので自動成功）|：dr (\d))（弾薬残り(\d+)）$/, (g, m) => `${m[1]} team grenade attack${m[3] ? ': dr ' + m[3] : ' (automatic success: inoperative and alone)'} (ammo left ${m[4]})`);
a(/^(.+?)（dr 3以下で成功）$/, '$1 (succeeds on dr 3 or less)');
a(/^(\w+)班の迫撃砲$/, '$1 team mortar');
a(/^(.+?)（dr 1で命中）$/, '$1 (hits on dr 1)');
a(/^(.+?)：dr (\d) (命中|外れ)$/, (g, m) => `${g[1]}: dr ${m[2]} ${m[3] === '命中' ? 'Hit' : 'Miss'}`);
a(/^(\w+)班（戦力(\d+)）$/, '$1 team (strength $2)');
a(/^(\w+)班の攻撃が命中(：効果dr)?$/, (g, m) => `${m[1]} team's attack hits${m[2] ? ': effect dr' : ''}`);
a(/^効果dr (\d)(?:（戦力(\d+)）)?$/, (g) => `Effect dr ${g[1]}${g[2] ? ' (strength ' + g[2] + ')' : ''}`);
a(/^効果dr (\d)：(\S+?)を破壊$/, 'Effect dr $1: $2 destroyed');
a(/^効果dr (\d)：(\S+?)は(機能停止|混乱)$/, (g, m) => `Effect dr ${m[1]}: ${m[2]} ${RES[m[3]]}`);
a(/^(\S+?)は(機能停止|混乱)$/, (g, m) => `${g[1]} ${RES[m[2]]}`);
a(/^(.+?)を(破壊|機能停止|混乱)$/, (g, m) => m[2] === '破壊' ? `Destroyed ${g[1]}` : m[2] === '混乱' ? `Disrupted ${g[1]}` : `Put ${g[1]} out of action`);
a(/^(.+?)に命中：効果dr（目の数だけ戦力が減る）$/, 'Hit on $1: effect dr (strength is reduced by the number rolled)');
a(/^(.+?)（地点([\w-]+)・戦力(\d+)）$/, '$1 (area $2, strength $3)');
a(/^(.+?)（エリア([\w-]+)、戦力(\d+)）$/, '$1 (area $2, strength $3)');
a(/^高射砲塔(\w+)の長距離射撃$/, 'Flak tower $1 long-range fire');
a(/^建物・施設(\d+)（(\d+)勝利点）に爆薬を設置（準備dr、弾薬(\d+)）(［.+］)$/, 'Set charges on installation $1 ($2 VP) (preparation dr, ammo $3) $4');
a(/^建物・施設(\d+)に爆薬を設置$/, 'Set charges on installation $1');
a(/^建物・施設(\d+)(?:（(\d+)勝利点）)?の爆薬を起爆する(（爆薬危険）)?(?: (［.+］))?$/, (g, m) => `Detonate the charges on installation ${m[1]}${m[2] ? ` (${m[2]} VP)` : ''}${m[3] ? ' (charges at risk)' : ''}${m[4] ? ' ' + g[4] : ''}`);
a(/^(.+?)だけを壊す$/, 'Destroy only $1');
a(/^(.+?)だけを壊す（勝利点なし・弾薬1・故障中で単独なので自動成功）$/, 'Destroy only $1 (no VP, 1 ammo; automatic success: inoperative and alone)');
a(/^(\w+)班が(.+?)を爆破攻撃(（dr 3以下で破壊）)?$/, (g, m) => `${m[1]} team makes a demolition attack on ${g[2]}${m[3] ? ' (destroyed on dr 3 or less)' : ''}`);
a(/^(.+?)を爆破攻撃$/, 'Demolition attack on $1');
a(/^(.+?)を爆破攻撃（dr 3以下で破壊・破壊したら弾薬1）$/, 'Demolition attack on $1 (destroyed on dr 3 or less; uses 1 ammo if destroyed)');
a(/^(\w+)班が(.+?)を爆破攻撃：dr (\d) (破壊（弾薬残り(\d+)）|効果なし)$/, (g, m) => `${m[1]} team demolition attack on ${g[2]}: dr ${m[3]} ${m[5] ? 'destroyed (ammo left ' + m[5] + ')' : 'no effect'}`);
a(/^(\w+)班が(.+?)を爆破（弾薬残り(\d+)）$/, '$1 team blows up $2 (ammo left $3)');
a(/^(\w+)班の爆薬の準備(?:（dr([+-]?\d+)が戦力(\d+)以下で設置）)?$/, (g) => `${g[1]} team prepares charges${g[2] ? ` (set if dr ${g[2]} is no more than strength ${g[3]})` : ''}`);
a(/^(\w+)班の準備dr (\d)(（.+?）)?＝(-?\d+)：(爆薬を設置|設置できない)（戦力(\d+)以下で成功）$/, (g, m) => `${m[1]} team preparation dr ${m[2]}${m[3] ? ' ' + g[3] : ''} = ${m[4]}: ${m[5] === '爆薬を設置' ? 'charges set' : 'could not set charges'} (succeeds on strength ${m[6]} or less)`);
a(/^弾薬残り(\d+)$/, 'Ammo left $1');
a(/^(\w+)班が(\S+?)を爆破(?:（dr([+-]?\d+)が3以下で破壊、4で損傷）)?$/, (g) => `${g[1]} team blows ${g[2]}${g[3] ? ` (destroyed if dr ${g[3]} is 3 or less, damaged on 4)` : ''}`);
a(/^(\w+)班が(\S+?)を爆破：dr (\d)(（.+?）)?＝(-?\d+) (破壊|損傷|効果なし)$/, (g, m) => `${m[1]} team blows ${m[2]}: dr ${m[3]}${m[4] ? ' ' + g[4] : ''} = ${m[5]} ${RES[m[6]]}`);
a(/^Uボート掩体壕で(\d+)勝利点$/, '$1 VP at the U-boat pens');
a(/^(.+?)が(\S+?)の爆薬を探す：DR(?:（(\d+)以下で発見）)?$/, (g) => `${g[1]} searches for the charges in ${g[2]}: DR${g[3] ? ` (found on ${g[3]} or less)` : ''}`);
a(/^(.+?)が(\S+?)の爆薬を探す：DR (\d+) (発見して撤去|見つからない)$/, (g, m) => `${g[1]} searches for the charges in ${g[2]}: DR ${m[3]} ${m[4] === '見つからない' ? 'not found' : 'found and removed'}`);
a(/^エリア(.+?)の突撃隊を統合：戦力(\d+)(?:・(\d+))?$/, (g, m) => `Stosstrupps in ${/^[\d-]+$/.test(m[1]) ? 'area ' + m[1] : g[1] + ' box'} combined: strength ${g[2]}${g[3] ? ', ' + g[3] : ''}`);
a(/^(\w+)班（(\d+)）が(.+?)に乗り込む（救助者(\d+)）$/, '$1 team ($2) boards $3 (survivors $4)');
a(/^(.+?)は艦船とともに443へ$/, '$1 goes to 443 with the ship');
a(/^(\w+)班は(\S+?)へ移る$/, '$1 team moves to $2');
a(/^エリア([\w-]+)にいるコマンド部隊は、次の移動で脱出しないと除去される$/, 'Commandos in area $1 are removed unless they get out on their next move');

// --- 画面（ui.js）
a(/^被弾：(.+)$/, 'Hit: $1');
a(/^地点([\w-]+)のスタック（(\d+)）$/, 'Stack in area $1 ($2)');
a(/^(\w+)班（(爆破|強襲)）$/, (g, m) => `${m[1]} team (${m[2] === '爆破' ? 'demolition' : 'assault'})`);
a(/^(\w+)班（(爆破|強襲)・地点([\w-]+)）$/, (g, m) => `${m[1]} team (${m[2] === '爆破' ? 'demolition' : 'assault'}, area ${m[3]})`);
a(/^戦力(\d+) 弾薬(\d+)$/, 'Strength $1  Ammo $2');
a(/^移動済（残り(\d+)MF）$/, 'Moved ($1 MF left)');
a(/^砲(\w+)$/, 'gun $1');
a(/^戦力(\S+)$/, 'Strength $1');
a(/^探照灯(\d+)$/, 'searchlight $1');
a(/^砲(\d+) 乗員(\d+) 救助者(\d+)( 魚雷あり)?$/, (g, m) => `Guns ${m[1]}  Crew ${m[2]}  Survivors ${m[3]}${m[4] ? '  Torpedo' : ''}`);
a(/^コマンド：(.+)$/, (g, m) => `Commandos: ${m[1].split('、').join(', ')}`);
a(/^(\S+) → (.+?) 捕捉$/, '$1 → $2 trapped');
a(/^(\S+) → (.+?) (有効|効果なし)$/, (g, m) => `${g[1]} → ${g[2]} ${m[3] === '有効' ? 'effective' : 'no effect'}`);
a(/^(\S+?)：(破壊|沈没|撤退|損傷)(（勝利点を得た）|（勝利点は終了時に半分）)?$/, (g, m) => `${m[1]}: ${{ 破壊: 'destroyed', 沈没: 'sunk', 撤退: 'withdrawn', 損傷: 'damaged' }[m[2]]}${m[3] ? (m[3].includes('得た') ? ' (VP scored)' : ' (half VP at the end of the game)') : ''}`);
a(/^砲(\w+) 戦力(\S+) 指定ゾーン(\S*?)(（射撃済み）)?$/, (g, m) => `Gun ${m[1]}  strength ${m[2]}  designated zones ${m[3] === 'なし' ? 'none' : m[3]}${m[4] ? ' (fired)' : ''}`);
a(/^砲(\w+)：(機能停止（このゲーム中は撃てない）|混乱（次の復旧まで撃てない）)$/, (g, m) => `Gun ${m[1]}: ${m[2].startsWith('機能停止') ? 'out of action (cannot fire for the rest of the game)' : 'disrupted (cannot fire until restored)'}`);
a(/^探照灯(\d+) 照射(\w*)$/, 'Searchlight $1  beam zones $2');
a(/^探照灯(\d+)：(機能停止|混乱)$/, (g, m) => `Searchlight ${m[1]}: ${RES[m[2]]}`);
a(/^(.+?)：(沈没|爆発)$/, (g, m) => `${g[1]}: ${m[2] === '沈没' ? 'sunk' : 'exploded'}`);
a(/^(.+?)（エリア([\w-]+)）$/, '$1 (area $2)');
a(/^(\S+?)：爆薬危険（爆発しなかった爆薬。ドイツ兵に見つかると撤去される。爆破フェイズでもう一度爆破できる）$/, '$1: charges at risk (charges that failed to blow; removed if German troops find them; can be blown again in the Demolition Phase)');
a(/^(\S+?)：爆薬設置済み（(\w*)班。次のターン以降の爆破フェイズで爆破できる）$/, '$1: charges set ($2 team; can be blown in the Demolition Phase from next turn on)');
a(/^(\w+)班（(爆破班 主目標(\S+?)|強襲班)）戦力(\d+) 弾薬(\d+)$/, (g, m) => `${m[1]} team (${m[3] ? 'demolition team, primary target ' + m[3] : 'assault team'})  strength ${m[4]}  ammo ${m[5]}`);
a(/^(\w+)班：全滅（地点([\w-]+)）$/, '$1 team: eliminated (area $2)');
a(/^(\w+) 全滅$/, '$1 eliminated');
a(/^上陸エリア (\d+)$/, 'Landing area $1');
a(/^上陸(\d+)$/, 'landing $1');
a(/^(\w+)班の主目標 (\d+)$/, '$1 team primary target $2');
a(/^魚雷の目標：(.+)$/, 'Torpedo target: $1');
a(/^埠頭砲(\d+)$/, 'Dockside guns $1');
a(/^予定上陸$/, 'planned landing');
a(/^：(.+)$/, ': $1');
a(/^ゾーン(\w)から入る。現在 (.+?)、上陸エリアまで (\d+) MF（このターン残り (\d+) MF）$/, 'entered from zone $1. Now at $2; $3 MF to the landing area ($4 MF left this turn)');
a(/^爆破目標：(\w+)班 → (\d+)（(\d+)勝利点）$/, 'Demolition target: $1 team → $2 ($3 VP)');
a(/^撤収（(.+)）$/, 'Evacuated ($1)');
a(/^(.+?)に乗船$/, 'Aboard $1');
a(/^地点([\w-]+)$/, 'area $1');
a(/^上陸地点(\d+)$/, 'landing area $1');
a(/^(.+)（(\d+) MF(・強行上陸を試みる|・体当たり)?）$/, (g, m) => `${g[1]} (${m[2]} MF${m[3] ? (m[3].includes('体当たり') ? ', ram' : ', attempt a forced landing') : ''})`);
a(/^盤上に残った（(.+?)）　乗員(\d+)　救助者(\d+)$/, 'Remained on the map ($1) — crew $2, survivors $3');
a(/^イギリスへ帰還　乗員(\d+)　救助者(\d+)$/, 'Returned to England — crew $1, survivors $2');
a(/^全滅（地点([\w-]+)）$/, 'Eliminated (area $1)');
a(/^地点([\w-]+)に残った（戦力(\d+)）$/, 'Remained in area $1 (strength $2)');
a(/^(魚雷|遅動魚雷|爆発|爆破)で(.+?)を破壊（(\d+)点）$/, (g, m) => `Destroyed ${g[2]} by ${HOW[m[1]]} (${m[3]} pts)`);
a(/^(魚雷|遅動魚雷|爆発|爆破)で(.+?)を損傷(?:（(\d+)点）)?$/, (g, m) => `Damaged ${g[2]} by ${HOW[m[1]]}${m[3] ? ` (${m[3]} pts)` : ''}`);
a(/^艦船(\S+)$/, 'ship $1');
a(/^(\d+)（閘門・ケーソン）$/, '$1 (lock gate / caisson)');
a(/^建物・施設(\d+)$/, 'installation $1');
a(/^ドイツ兵の戦力を(\d+)減らした$/, 'Reduced German strength by $1');
a(/^(\d+)部隊を除去$/, (g) => `Eliminated ${g[1]} ${g[1] === '1' ? 'unit' : 'units'}`);
a(/^(\d+)を主目標にしている班が(\d+)つあります（1か所は1班だけ）$/, '$2 teams have $1 as their primary target (only one team per area)');
a(/^(\w+)班の目標が重なっています$/, 'The $1 team\'s targets overlap');
a(/^([\d-]+)（(\d+)点(・艦船)?）$/, (g, m) => `${m[1]} (${m[2]} ${m[2] === '1' ? 'pt' : 'pts'}${m[3] ? ', ship' : ''})`);
a(/^閘門(\d+)（遅動）$/, 'Lock gate $1 (delayed-action)');
a(/^(\w+)（キャンベルタウン）$/, '$1 (Campbeltown)');
a(/^上陸 (\d+)隻(（ここ）)?$/, (g, m) => `Landing: ${m[1]} boats${m[2] ? ' (here)' : ''}`);
a(/^(上陸|魚雷) (\w+)$/, (g, m) => `${m[1] === '上陸' ? 'Land' : 'Torp'} ${m[2]}`);

// --- 状況の書き出し
a(/^(\S+) (.+?) (\S+) (\S+) 乗員(\d+)\/(\d+) 砲(\d+) (魚雷あり|魚雷なし) 救助者(\d+)(.*)$/, (g, m) => `${m[1]} ${g[2]} ${g[3]} ${m[4]} crew ${m[5]}/${m[6]} guns ${m[7]} ${m[8] === '魚雷あり' ? 'torpedo' : 'no torpedo'} survivors ${m[9]}${m[10] ? ' ' + tr(m[10].trim()) : ''}`);
a(/^(\w+) (爆破班|強襲班) (\S+) (\S+) (艇に収容|全滅\/離脱|上陸|未上陸) (\S+) 戦力(\d+)\/(\d+) 弾薬(\d+)$/, (g, m) => `${m[1]} ${m[2] === '爆破班' ? 'demolition' : 'assault'} ${m[3]} ${m[4]} ${{ 艇に収容: 'evacuated', '全滅/離脱': 'eliminated/left', 上陸: 'ashore', 未上陸: 'not landed' }[m[5]]} ${g[6]} strength ${m[7]}/${m[8]} ammo ${m[9]}`);
a(/^(\w+) エリア(\S+) 戦力(\S+) 指定(\S+) (\S+?)( 射撃済み)?$/, (g, m) => `${m[1]} area ${m[2]} strength ${m[3]} zones ${m[4] === 'なし' ? 'none' : m[4]} ${g[5]}${m[6] ? ' fired' : ''}`);
a(/^(\d+) 照射(\w*) (\S+?)( 消灯)?( 光束→.+)?$/, (g, m) => `${m[1]} beam zones ${m[2]} ${g[3]}${m[4] ? ' unpowered' : ''}${m[5] ? ' beam → ' + tr(m[5].replace(/^ 光束→/, '')) : ''}`);
a(/^遅動魚雷（終了時に解決）: (.+)$/, 'Delayed-action torpedoes (resolved at the end): $1');

a(/^独軍(.+)$/, (g) => 'German ' + g[1].replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()));
a(/^(.+?)を射撃$/, 'fire at $1');
a(/^(.+?)[ 　](\d+)門、命中値(\d+)$/, '$1 — $2 guns, hit number $3');
a(/^(.+?)に命中[ 　](.+)$/, 'Hit on $1 — $2');

// ===== 語句の置き換え（型が合わなかった文の残り。長い語句から） =====
const P = []; // [正規表現, 置き換え]（$1 はさらに訳さない。数字・英字だけ）
const p = (re, out) => P.push([new RegExp(re.source, 'gu'), out]);
p(/命中時は戦力−1〜6/, ' strength −1 to −6 on a hit ');
p(/（＋砲(\d+)）/, ' (+$1 for guns) ');
p(/爆薬を設置/, ' set charges ');
p(/成功で弾薬1/, ' 1 ammo on success ');
p(/自動命中/, ' automatic hit ');
p(/爆薬を爆破/, ' blow the charges ');
p(/(\d+(?:\.\d+)?)勝利点/, ' $1 VP ');
p(/建物・施設(\d+)/, ' installation $1 ');
p(/上陸エリア ?(\d+)/, ' landing area $1 ');
p(/上陸地点(\d+)/, ' landing area $1 ');
p(/（上陸([\w-]+)）/, ' (landed $1) ');
p(/\/弾(\d+)/, '/ammo $1');
p(/([A-Z][A-Za-z]+)班/, ' $1 team ');
p(/(\d+)班/, ' $1 teams ');
p(/(\d+)隻/, ' $1 boats ');
p(/敵(\d+)ユニット\+(\d+)/, ' $1 enemy units +$2 ');
p(/(\d+)ユニット/, ' $1 units ');
p(/(\d+)部隊/, ' $1 units ');
p(/(\d+)区画/, ' $1 boxes ');
p(/(\d+)点/, ' $1 pts ');
p(/エリア([\d-]+)/, ' area $1 ');
p(/地点([\d-]+)/, ' area $1 ');
p(/陸上ゾーン(\d)/, ' land zone $1 ');
p(/ゾーン([A-Z\d])/, ' zone $1 ');
p(/高射砲塔(\w+)/, ' flak tower $1 ');
p(/探照灯(\d+)/, ' searchlight $1 ');
p(/閘門(\d+)/, ' lock gate $1 ');
p(/光束(\d+)捕捉−1/, ' beam $1 trapped −1 ');
p(/光束(\d+)/, ' beam $1 ');
p(/艦船(\d+)/, ' ship $1 ');
p(/砲(\d[\dA-Z]*)/, ' gun $1 ');
p(/突撃隊L(\d)\((\d)\)/, ' Stosstrupp L$1($2) ');
p(/残存隊\((\d)\)/, ' Remnant($1) ');
p(/警戒レベル(\d)/, ' alert level $1 ');
p(/戦力−(\d+)/, ' strength −$1 ');
p(/戦力(-?\d+)/, ' strength $1 ');
p(/弾薬残り(\d+)/, ' ammo left $1 ');
p(/弾薬(\d+)/, ' ammo $1 ');
p(/乗員(\d+)/, ' crew $1 ');
p(/救助者(\d+)/, ' survivors $1 ');
p(/残りMF (\d+)/, ' MF left $1 ');
p(/残り ?(\d+) ?MF/, ' $1 MF left ');
p(/MF(\d+)/, ' MF $1 ');
p(/主目標(\d+)/, ' primary target $1 ');
p(/目標(\d+)/, ' target $1 ');
p(/(\d+)以下で命中/, ' hits on $1 or less ');
p(/戦力(\d+)以下で命中/, ' hits on strength $1 or less ');
p(/命中率(\d+%)/, ' hit chance $1 ');
p(/(命中|破壊|機能停止|混乱|全滅|黙らせる|効果なし|損傷|成功)(\d+%)/, (m, w, n) => ` ${pctWord[w]} ${n} `);
p(/敵(\d+)ユニット\+(\d+)/, ' $1 enemy units +$2 ');
p(/進入\+2/, ' entering +2 ');
p(/（(\d+)回目）/, ' (attack $1) ');
p(/(\d+)以下で/, ' $1 or less: ');
p(/ターン (\d{4})/, ' Turn $1 ');
p(/MF-(\d+)/, ' MF −$1 ');
p(/(\w+)欄/, ' $1 box ');

const TERMS = {
  '複数損失(MC)': 'multiple casualties (MC)', '砲破壊(KO)': 'gun knocked out (KO)', '損失(C)': 'casualty (C)', '進路変更': 'turn away (TA)', '回避': 'evasive action (EV)',
  '魚雷攻撃': 'torpedo attack', '援護射撃終了': 'covering fire ends', '遅動魚雷を発射': 'delayed-action torpedo fired', '複数損失': 'multiple casualties',
  '外れたら援護射撃終了': 'a miss ends covering fire', '命中時の損失 平均3.5': 'average loss on a hit 3.5', '破壊はできない': 'cannot destroy',
  '成功で弾薬1': '1 ammo on success', '準備dr': 'preparation dr', '修正': 'modifier', '命中時は戦力−1〜6': 'strength −1 to −6 on a hit',
  '強襲班': 'assault team', '爆破班': 'demolition team', '同じエリア': 'same area', '防御地形': 'defensive terrain',
  '攻撃を受けた': 'fired on', '攻撃した': 'fired', '主目標': 'primary target', '損傷済み': 'already damaged', 'ケーソン': 'caisson',
  '爆薬危険': 'charges at risk', '六角形': 'hex', '炎上': 'on fire', '航行不能': 'dead in the water', '捕捉中': 'trapped',
  '爆薬設置済み': 'charges set', '体当たり済': 'rammed', '沈没中': 'sinking', '減速': 'speed loss', '自沈': 'scuttled', '消灯': 'unpowered',
  '強行上陸を試みる': 'attempt a forced landing', '体当たり': 'ram', '作戦の記入どおり': 'as planned', '（ここ）': ' (here) ',
  '（破壊済）': ' (destroyed) ', '（危険）': ' (at risk) ', '（キャンベルタウン）': ' (Campbeltown) ', '（遅動）': ' (delayed-action) ',
  '（勝利点を得た）': ' (VP scored) ', '（勝利点は終了時に半分）': ' (half VP at the end of the game) ',
  '（閘門・ケーソン）': ' (lock gate / caisson) ', '・艦船': ', ship', '（六角形なので1ユニットだけ）': ' (hex: one unit only) ',
  '（作戦の記入どおり）': ' (as planned) ', '（射撃済み）': ' (fired) ',
  'シュペルブレッヒャー137': 'Sperrbrecher 137', 'キャンベルタウン': 'Campbeltown', 'Uボート掩体壕': 'U-boat pens',
  '南側ケーソン': 'southern caisson', '前港(Z)': 'Z (Outer Harbour)', '進入(近)': 'Near Approach', '外洋': 'Open Sea', 'イギリス': 'England',
  '第705大隊': '705th Battalion', '第703大隊': '703rd Battalion', '第2作業中隊': '2nd Works Company', '第4作業中隊': '4th Works Company',
  '突撃隊': 'Stosstrupp', '装甲車': 'armoured car', '残存隊': 'remnant', '港湾防御射撃': 'harbour defence fire', '港湾防御': 'harbour defence',
  '埠頭防御射撃': 'dockside defence fire', '埠頭砲': 'dockside guns', '援護射撃': 'covering fire', '艦隊砲力': 'flotilla guns',
  '遅動魚雷': 'delayed-action torpedo', '魚雷あり': 'torpedo', '魚雷なし': 'no torpedo', '魚雷': 'torpedo', '迫撃砲': 'mortar', '手榴弾': 'grenade',
  'コマンド部隊': 'Commandos', 'ドイツ兵': 'German troops', 'ドイツ軍': 'Germans', 'イギリス軍': 'British', '英軍艦隊': 'British flotilla',
  '独軍': 'German', '駆逐艦': 'destroyer', '哨戒艇': 'patrol boat', '航空機': 'aircraft',
  '探照灯': 'searchlight', '高射砲塔': 'flak tower', '光束': 'beam', '爆薬': 'charges', '弾薬': 'ammo', '乗員': 'crew', '救助者': 'survivors',
  '戦力': 'strength', '砲力': 'gun strength', '勝利点': 'VP', '生存者': 'survivors', '搭乗': 'aboard',
  '機能停止': 'out of action', '混乱': 'disrupted', '作動': 'functioning', '破壊': 'destroyed', '損傷': 'damaged', '効果なし': 'no effect',
  '全滅': 'eliminated', '除去': 'eliminated', '沈没': 'sunk', '爆発': 'exploded', '撤退': 'withdraw', '撤収': 'evacuated',
  '命中': 'hit', '外れ': 'miss', '捕捉': 'trapped', '有効': 'effective', '成功': 'success', '失敗': 'failed',
  '上陸': 'landing', '強行上陸': 'forced landing', '指定': 'designated', '照射': 'beam', 'トライアド': 'triad', '選択': 'selection',
  '現在': 'now at', '予定上陸': 'planned landing', '残り': 'left', '強襲': 'assault', '爆破': 'demolition', '艇': 'boat', '班': 'team',
  'なし': 'none', 'ターン': 'Turn', 'フェイズ': 'Phase', '欄': ' box', '進入': 'Approach',
};
const TERM_RE = new RegExp(Object.keys(TERMS).sort((x, y) => y.length - x.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
const PUNCT = { '（': ' (', '）': ') ', '［': ' [', '］': '] ', '：': ': ', '、': ', ', '・': ', ', '＝': ' = ', '＞': ' > ', '＋': '+', '〜': '–', '｜': ' | ', '。': '. ', '「': ' "', '」': '" ', '！': '!', '？': '?', '／': ' / ', '　': ' ', '－': '−', '★': '★', '▶': '▶' };
const PUNCT_RE = /[（）［］：、・＝＞＋〜｜。「」！？／　－]/g;

const JP = /[぀-ヿ一-鿿！-｠　-〿]/;
const JPCHAR = /[぀-ヿ一-鿿]/;
const cache = new Map();

// かっこの外にある区切りで分ける
function splitTop(s, sep) {
  const out = []; let depth = 0, last = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if ('（(［['.includes(ch)) depth++;
    else if ('）)］]'.includes(ch)) depth = Math.max(0, depth - 1);
    else if (depth === 0 && s.startsWith(sep, i)) { out.push(s.slice(last, i)); i += sep.length - 1; last = i + 1; }
  }
  out.push(s.slice(last));
  return out;
}
function fill(out, m) {
  const g = m.map((x, i) => i === 0 ? x : (x == null ? '' : tr(x)));
  if (typeof out === 'function') return out(g, m);
  return out.replace(/\$(\d)/g, (_, i) => g[+i] || '');
}
function tidy(s) {
  return s.replace(/ {2,}/g, ' ').replace(/ +([),.:;\]?!])/g, '$1').replace(/([(\[]) +/g, '$1').replace(/([A-Za-z0-9)])\(/g, '$1 (')
    .replace(/([A-Za-z)])([+−]\d)/g, '$1 $2').replace(/: :/g, ':').replace(/ ?  ?/g, ' ').trim();
}
function phraseOnly(core) {
  let s = core;
  for (const [re, out] of P) s = s.replace(re, out);
  s = s.replace(TERM_RE, k => ' ' + TERMS[k] + ' ');
  s = s.replace(PUNCT_RE, c => PUNCT[c]);
  return tidy(s);
}
// 日本語の文を英語に（中身の訳し直しにも使う）
function tr(s) {
  if (s == null) return s;
  s = String(s);
  if (!JP.test(s)) return s;
  if (cache.has(s)) return cache.get(s);
  let out;
  if (s.includes('\n')) out = s.split('\n').map(tr).join('\n');
  else {
    const lead = s.match(/^[\s　]*/)[0], trail = s.match(/[\s　]*$/)[0];
    const core = s.slice(lead.length, s.length - trail.length);
    out = core ? trCore(core) : '';
    out = lead.replace(/　/g, ' ') + out + trail.replace(/　/g, ' ');
  }
  cache.set(s, out);
  return out;
}
function trCore(core) {
  if (EXACT[core] !== undefined) return EXACT[core];
  if (core.endsWith('。')) return tr(core.slice(0, -1)) + '.';
  if (core.endsWith('！') && EXACT[core.slice(0, -1)]) return EXACT[core.slice(0, -1)] + '!';
  for (const [re, out] of A) { const m = core.match(re); if (m) return tidy(fill(out, m)); }
  for (const sep of ['。', ' → ', '→ ', '　', '：', '、']) {
    const parts = splitTop(core, sep);
    if (parts.length > 1 && parts.every(x => x.trim())) {
      const join = { '。': '. ', ' → ': ' → ', '→ ': ' → ', '　': ' — ', '：': ': ', '、': ', ' }[sep];
      return tidy(parts.map(x => tr(x.trim())).join(join));
    }
  }
  return phraseOnly(core);
}
// 画面に出す訳（文の頭を大文字に）
function langTranslate(s) {
  const out = tr(s);
  if (out === s) return s;
  return out.replace(/^(\s*)([a-z])/, (m, w, c) => /^(\s*)dr\b/.test(out) ? m : w + c.toUpperCase());
}
window.rosnTr = langTranslate;

// ===== 言語の切り替え =====
const LANGS = ['ja', 'en'];
let LANG = 'ja';
try {
  const q = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(q)) { LANG = q; localStorage.setItem('rosnLang', q); }
  else if (LANGS.includes(localStorage.getItem('rosnLang'))) LANG = localStorage.getItem('rosnLang');
} catch (e) {}
const needs = s => s != null && JP.test(s);

// 文字ごとに元の日本語と英語を覚えておき、切り替えで戻せるようにする
const recText = new WeakMap(), recAttr = new WeakMap();
const ATTRS = ['title', 'alt'];
let applying = false;
function ctxKey(node, v) {
  const p = node.parentElement; if (!p) return null;
  const core = v.trim();
  for (const c of p.classList) if (CTX[c + '|' + core] !== undefined) return CTX[c + '|' + core];
  if (CTX[p.tagName.toLowerCase() + '|' + core] !== undefined) return CTX[p.tagName.toLowerCase() + '|' + core];
  return null;
}
function applyText(node) {
  const v = node.nodeValue;
  const rec = recText.get(node);
  if (rec && ((rec.lang === LANG && v === rec.en) || (v === rec.ja && LANG === 'ja'))) return;
  if (!needs(v)) { if (rec) recText.delete(node); return; }
  const c = ctxKey(node, v);
  const r = { ja: v, en: c != null ? c : langTranslate(v), lang: LANG };
  recText.set(node, r);
  if (LANG !== 'ja' && r.en !== v) node.nodeValue = r.en;
}
function applyAttr(el) {
  let recs = recAttr.get(el); if (!recs) recAttr.set(el, recs = {});
  for (const at of ATTRS) {
    const v = el.getAttribute(at); if (v == null) continue;
    const rec = recs[at];
    if (rec && ((rec.lang === LANG && v === rec.en) || (v === rec.ja && LANG === 'ja'))) continue;
    if (!needs(v)) { delete recs[at]; continue; }
    const r = { ja: v, en: langTranslate(v), lang: LANG };
    recs[at] = r;
    if (LANG !== 'ja' && r.en !== v) el.setAttribute(at, r.en);
  }
}
function walk(root, fn) {
  if (root.nodeType === 3) { fn.text(root); return; }
  if (root.nodeType !== 1) return;
  if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
  if (root.classList && root.classList.contains('no-lang')) return; // 言語の選択（日本語 / English）は訳さない
  if (root.hasAttribute('title') || root.hasAttribute('alt')) fn.attr(root);
  for (const c of root.childNodes) walk(c, fn);
}
function applyAll() { applying = true; walk(document.body, { text: applyText, attr: applyAttr }); applying = false; }
function restoreAll() {
  walk(document.body, {
    text: n => { const r = recText.get(n); if (r && n.nodeValue === r.en) n.nodeValue = r.ja; },
    attr: el => { const recs = recAttr.get(el) || {}; for (const at of ATTRS) { const r = recs[at]; if (r && el.getAttribute(at) === r.en) el.setAttribute(at, r.ja); } },
  });
}
const observer = new MutationObserver(muts => {
  if (LANG === 'ja' || applying) return;
  applying = true;
  for (const m of muts) {
    if (m.type === 'characterData') applyText(m.target);
    else if (m.type === 'attributes') applyAttr(m.target);
    else m.addedNodes.forEach(n => walk(n, { text: applyText, attr: applyAttr }));
  }
  applying = false;
});
let docTitleJa = null;
function setLang(lang) {
  if (!LANGS.includes(lang)) lang = 'ja';
  if (docTitleJa == null) docTitleJa = document.title;
  if (LANG !== 'ja') restoreAll();
  LANG = lang;
  try { localStorage.setItem('rosnLang', lang); } catch (e) {}
  document.documentElement.lang = lang;
  document.title = lang === 'ja' ? docTitleJa : 'Raid on St Nazaire';
  document.body.classList.toggle('lang-en', lang === 'en');
  document.querySelectorAll('.langsw button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  if (lang !== 'ja') {
    applyAll();
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  } else {
    observer.disconnect();
    restoreAll();
  }
}
window.rosnSetLang = setLang;
window.rosnLang = () => LANG;

// アラート・確認のダイアログ
{
  const al = window.alert.bind(window), cf = window.confirm.bind(window);
  window.alert = msg => al(LANG !== 'ja' ? langTranslate(String(msg)) : msg);
  window.confirm = msg => cf(LANG !== 'ja' ? langTranslate(String(msg)) : msg);
}
// ダウンロード（活躍の記録・状況の書き出し）も英語にする
{
  const OrigBlob = window.Blob;
  const trDoc = html => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const tw = doc.createTreeWalker(doc.documentElement, NodeFilter.SHOW_TEXT);
    const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
    for (const n of nodes) {
      if (n.parentElement && n.parentElement.tagName === 'STYLE') continue;
      if (!needs(n.nodeValue)) continue;
      const pt = n.parentElement && n.parentElement.tagName.toLowerCase();
      const c = CTX[pt + '|' + n.nodeValue.trim()];
      n.nodeValue = c != null ? c : langTranslate(n.nodeValue);
    }
    doc.documentElement.lang = 'en';
    return '<!DOCTYPE html>' + doc.documentElement.outerHTML;
  };
  function LangBlob(parts, opts) {
    if (LANG !== 'ja' && opts && /^text\/(html|plain)/.test(opts.type || '') && Array.isArray(parts) && parts.every(x => typeof x === 'string')) {
      const text = parts.join('');
      parts = [/^text\/html/.test(opts.type) ? trDoc(text) : text.split('\n').map(l => langTranslate(l)).join('\n')];
    }
    return new OrigBlob(parts, opts);
  }
  LangBlob.prototype = OrigBlob.prototype;
  window.Blob = LangBlob;
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.langsw button').forEach(b => { b.onclick = () => setLang(b.dataset.lang); });
  setLang(LANG);
});
})();
