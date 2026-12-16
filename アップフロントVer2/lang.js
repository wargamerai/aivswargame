// Up Front - 英語/日本語の切り替え（海の戦いの lang.js と同じ仕組み）
// ゲームの処理には手を入れず、画面に出た日本語を対訳表で英語に置き換える
//   - 言語: ?lang=en|ja → 保存した言語 → 日本語
//   - 英語のとき、文字の変化を見張って置き換える。アラート・確認・入力のダイアログも置き換える
//   - 日本語に戻すときは、元の文字に戻す（ゲームは続けたまま）

// 文全体が一致したときの訳（語句の置き換えより先に使う）
const LANG_EXACT = {
  // 陣営選択
  'ゲームモード': 'Game mode',
  '国別対戦表': 'National matchups',
  '攻撃 ↓': 'Attack ↓',
  '防御 →': 'Defense →',
  '操作する側': 'Choose your side',
  '操作する国': 'Choose your side',
  'シナリオ': 'Scenario',
  'シナリオを選ぶ': 'Choose a scenario',
  'エディタ': 'Editor',
  '入札型DYO': 'Bid DYO',
  '守備隊を決め、AIと攻撃側を入札で争います。': 'Agree on the defense and bid against the AI for the right to attack.',
  'オンライン対戦': 'Online Versus',
  'チャレンジ': 'Challenge',
  'キャンペーン': 'Campaign',
  'スタート': 'Start',
  '部隊編成、特別ルール、勝利条件を設定してシナリオを作成できます。': 'Create scenarios by setting the forces, special rules, and victory conditions.',
  '自軍を編成します。相手国と敵の編成は対戦開始時に決まります。': 'Build your force. The opposing nation and its force are decided when the game starts.',
  'シナリオ:': 'Scenario:',
  'A: パトロール（遭遇戦）': 'A: Patrol (meeting engagement)',
  'B: 市街戦': 'B: Street Fighting',
  'C: 要塞強襲（非対称）': 'C: Fortress Assault (asymmetric)',
  'D: 後衛戦（非対称）': 'D: Rear Guard (asymmetric)',
  'パトロール（遭遇戦）': 'Patrol (meeting engagement)',
  '市街戦': 'Street Fighting',
  '要塞強襲（非対称）': 'Fortress Assault (asymmetric)',
  '後衛戦（非対称）': 'Rear Guard (asymmetric)',
  '機甲偵察（AFV、非対称）': 'Armored Recon Patrol (AFV, asymmetric)',
  'サ. 奇襲': 'Surprise Attack',
  '奇襲': 'Surprise Attack',
  '守備側は3グループに編成します。': 'Divide the defending force into three groups.',
  '攻撃側は建物を1枚以上占領し、占領枚数で守備側に並ぶか上回れば勝ち。山札3巡まで守れば守備側の勝ち。': 'The attacker wins by occupying at least as many buildings as the defender, with a minimum of one. The defender wins by holding out until the end of the third deck.',
  '先攻:': 'First player:',
  'プレイヤー（攻撃側）': 'Player (attacker)',
  'AI（防御側）': 'AI (defender)',
  '時間帯:': 'Time of day:',
  '昼': 'Day',
  '夜': 'Night',
  'ドイツ': 'Germany',
  'ソ連': 'Soviet Union',
  'アメリカ': 'USA',
  '日本': 'Japan',
  'イギリス': 'Britain',
  'イタリア': 'Italy',
  'フランス': 'France',
  'フィンランド': 'Finland',
  '🇩🇪 ドイツ': '🇩🇪 Germany',
  '🇷🇺 ソ連': '🇷🇺 Soviet Union',
  '🇺🇸 アメリカ': '🇺🇸 USA',
  '🇯🇵 日本': '🇯🇵 Japan',
  '🇬🇧 イギリス': '🇬🇧 Britain',
  '🇮🇹 イタリア': '🇮🇹 Italy',
  '🇫🇷 フランス': '🇫🇷 France',
  '🇫🇮 フィンランド': '🇫🇮 Finland',
  'キャンペーン編成': 'Campaign Roster',
  // キャンペーン編成
  'シナリオ開始': 'Start Scenario',
  'エクスポート': 'Export',
  'インポート': 'Import',
  'リセット': 'Reset',
  '戻る': 'Back',
  // 編成
  '編成': 'Setup',
  '配置先グループ': 'Target group',
  'を選択 → 未配置兵士をクリックで連続配置': ': select it, then click unassigned soldiers to place them one after another',
  'グループ内兵士をクリック→選択 → 別グループクリックで移動 ／ クルー設定: クルー兵器持ちを選択 →': 'Click a soldier in a group to select, then click another group to move / Crew: select a soldier with a crew weapon →',
  'クルー設定': 'Set Crew',
  'ボタン → 同じグループの別兵士をアシスタント指定': 'button → pick another soldier in the same group as assistant',
  'モラル順 ↓': 'By Morale ↓',
  '爆薬': 'Demo',
  'ゲーム開始': 'Start Game',
  '未配置の兵士 (': 'Unassigned soldiers (',
  '名)': ')',
  // メイン画面
  '敵': 'Enemy',
  '自軍': 'Player',
  '手札:': 'Hand:',
  '手札を補充': 'Refill hand',
  '枚 / 補充': 'cards / Draw',
  'サイクル': 'Cycle',
  '山札': 'Deck',
  '捨て札': 'Discard',
  '除去': 'Removed',
  '判定': 'RNC',
  '判定 (有効化されたら押す)': 'Random Number Card (press when enabled)',
  '射撃': 'Fire',
  '迫撃砲': 'Mortar',
  '移動': 'Movement',
  '側面': 'Flank',
  '包囲': 'Encircle',
  '回復': 'Rally',
  '狙撃': 'Sniper',
  '狙撃兵チェック': 'Sniper Check',
  '地形配置': 'Terrain',
  '修理': 'Repair',
  '鉄条網除去': 'Remove Wire',
  '地雷原排除': 'Clear Mines',
  '監視役交代': 'Change Guard',
  'アクション外': 'Non-Action',
  'あまり使わない': 'Other Actions',
  'シナリオ・得点': 'Scenario / Score',
  '車両・砲': 'Vehicles / Guns',
  'が再び負傷しました。ヒーローカードを使って戦死を防ぎますか？（§33.7）': ' was wounded again. Play a Hero card to prevent KIA? (§33.7)',
  'の再負傷にヒーローカードを使い、戦死を防ぎました（§33.7）': ' was wounded again; a Hero card prevented KIA (§33.7)',
  '新しいデッキ: 負傷兵': 'New deck: wounded soldier',
  'の耐久判定の前に、ヒーローカードで免除しますか？（§33.7）': ' — play a Hero card to exempt him from the endurance check? (§33.7)',
  '§33.7 新しいデッキ: 負傷兵の耐久判定': '§33.7 New deck: endurance check for wounded soldiers',
  'ヒーローカードで免除': 'exempted by Hero card',
  ' → 戦死': ' → KIA',
  ' → 無事': ' → survives',
  'は修理を試みられませんでした（赤の RNC §33.4）': ' could not attempt repair (red RNC §33.4)',
  '負傷兵': 'Wounded soldier',
  'ヒーローカードの使い方を番号で選んでください（§33.9）:': 'Choose how to use the Hero card (§33.9):',
  '0: ピン状態の兵士の回復に使う': '0: rally a pinned soldier',
  'の負傷の効果を止める': ': suspend wound effects',
  'ヒーローカード: このプレイヤーターンの間、負傷の効果を止めます（§33.9）': 'Hero card: wound effects are suspended for this player turn (§33.9)',
  '負傷 §33.5': 'wounded §33.5',
  '負傷': 'Wounded',
  '捕虜を取りますか？（攻撃側の CCV −2。白兵戦に勝てば、敗れた兵は捕虜になる §32.11）': 'Take prisoners? (attacker CCV −2. If you win the Close Combat, the loser becomes a prisoner §32.11)',
  '捕虜の監視役を選択（番号）§32.2:': 'Choose the guard for the prisoner (number) §32.2:',
  '新しい監視役を選択（番号）:': 'Choose the new guard (number):',
  'このグループには捕虜がいません': 'This group has no prisoners',
  '監視役の交代は、このターンにほかの行動をしていないグループだけができます（§32.2）': 'Only a group that has taken no other action this turn can change its guard (§32.2)',
  '新しい監視役にできる兵士がいません（ピン状態・補助乗員は不可）': 'No soldier can become the new guard (not pinned, not an assistant crewman)',
  '捕虜を取るグループを選択（番号）:': 'Choose the group that takes the prisoner (number):',
  'が敗走しようとしています。降伏させて捕虜にしますか？（捕虜 5点・しなければ敗走 §32.12）': ' is about to rout. Take him prisoner instead? (prisoner = 5 VP; otherwise he routs §32.12)',
  'に降伏し、捕虜になりました': ' and became a prisoner',
  'は敵の GROUP': ' surrendered to enemy GROUP',
  '人が解放されました（捕獲側はその勝利点を失います）': ' released (the captor loses those Victory Points)',
  '（捕虜）': ' (prisoner)',
  '監視役': 'Guard',
  '侵入': 'Infiltrate',
  '白兵戦': 'Close Combat',
  '個人移送': 'Transfer',
  '移送受け取り': 'Receive Transfer',
  '側方移送': 'Group Shift',
  '兵器を拾う': 'Take Weapon',
  '侵入解除': 'End Infiltration',
  'クルー': 'Crew',
  '索敵': 'Scout',
  '照明弾': 'Flare',
  '塹壕': 'Entrench',
  '確定': 'Confirm',
  '平地として置く': 'Place as Open Ground',
  '終了': 'End',
  // ダイアログ
  '移動方向を選択': 'Choose direction of movement',
  '▲ 前進': '▲ Advance',
  '◀▶ 横移動': '◀▶ Sideways',
  '▼ 後退': '▼ Retreat',
  'キャンセル': 'Cancel',
  '受け入れ': 'Accept',
  '拒否（横移動）': 'Refuse (move sideways)',
  '隠蔽カードを使用しますか？': 'Play a Concealment card?',
  '使う': 'Play',
  '使わない': 'Don\'t play',
  '配置を終える': 'Finish placing',
  '全部表': 'All face up',
  '全部裏': 'All face down',
  'ここまでの状態をファイルに保存する': 'Save the game so far to a file',
  'セーブファイルを読み込んで続きから遊ぶ': 'Load a save file and continue',
  '自分の手番の間だけセーブできます': 'You can only save during your own turn',
  '自分の手番の間だけロードできます': 'You can only load during your own turn',
  'アクションの途中ではセーブできません。アクションを終えるか取り消してからセーブしてください': 'You cannot save in the middle of an action. Finish or cancel the action first',
  'アクションの途中ではロードできません。アクションを終えるか取り消してからロードしてください': 'You cannot load in the middle of an action. Finish or cancel the action first',
  'セーブファイルを読み込めませんでした': 'Could not read the save file',
  'アップフロントのセーブファイルではありません': 'This is not an Up Front save file',
  'ロードしました': 'Loaded',
  // シナリオE（2026-11-06）
  'E: 機甲偵察（AFV、非対称）': 'E: Armored Recon Patrol (AFV, asymmetric)',
  '機甲偵察': 'Armored Recon Patrol',
  '攻撃側に装甲車が1両つく。距離4で、ピン状態でない4枚が身を隠せる地形に入れば勝ち。時間切れは防御側の勝ち。': 'The attacker has one armored vehicle. Win by getting 4 unpinned cards into protective terrain at range 4. The defender wins on time.',
  'シナリオEはドイツ・ソ連・アメリカ・イギリス・日本だけです': 'Scenario E is for Germany, the Soviet Union, the USA, Britain and Japan only',
};

// 語句の訳（長い語句から順に置き換える）
const LANG_TERMS = {
  // ===== 第2段階: メッセージ・ログ・ダイアログ =====
  // 地雷原・鉄条網
  '地雷原脱出には横移動カード2枚必要です': 'Escaping a minefield requires 2 sideways Movement cards',
  '地雷原脱出 (横移動1枚): 全員攻撃 (Atk': 'Minefield escape (1 sideways card): attack on all (Atk',
  '地雷原攻撃:': 'Minefield attack:',
  'このグループに鉄条網がありません': 'This group has no Wire',
  'PIN状態の兵士がいると鉄条網を除去できません': 'Wire cannot be removed while a soldier is pinned',
  'このグループに地雷原がありません': 'This group has no Minefield',
  '地雷原排除を試みる兵士がいません（全員ピン/戦死）': 'No soldier can attempt mine clearing (all pinned / KIA)',
  '地雷原排除を試みる兵士を選択（番号）:': 'Choose the soldier to attempt mine clearing (number):',
  'の地雷原排除判定:': ' mine clearing check:',
  '→ 除去成功（黒 RNC ≧': '→ Cleared (black RNC ≥',
  '）。地雷原はゲームから除外。': '). The Minefield is removed from the game.',
  '）。地雷原は裏返して平地になった。': '). The Minefield is flipped over and becomes Open Ground.',
  '§24.31 地雷原攻撃': '§24.31 Minefield attack',
  '→ 排除失敗（赤 RNC >': '→ Clearing failed (red RNC >',
  '→ 排除失敗（条件不一致）。地雷原はそのまま。': '→ Clearing failed (conditions not met). The Minefield stays.',
  '→ 排除失敗（条件不一致）': '→ Clearing failed (conditions not met)',
  'AI 地雷原排除:': 'AI mine clearing:',
  'AI: 横移動（地雷原脱出）': 'AI: sideways (minefield escape)',
  'に攻撃 →': ' attacked →',
  'で攻撃 →': ' attack →',
  'に Atk': ' Atk',
  // 武器・故障
  '火炎放射器故障:': 'Flamethrower malfunction:',
  'アシスタント被弾:': 'Assistant hit:',
  '— 火力一時-1 (': '— Firepower temporarily -1 (',
  '武器故障:': 'Weapon malfunction:',
  '— 射撃途中の火力÷2切り上げ (': '— remaining firepower halved, rounded up (',
  '火炎放射器を使い 1/2 火力で撃ちますか？': 'Fire the flamethrower at 1/2 firepower?',
  '火炎放射器を廃棄': 'Discard flamethrower',
  'の火炎放射器を廃棄しますか？(以後使用不可、kia ペナルティ解除)': '\'s flamethrower: discard it? (cannot be used again; the KIA penalty is lifted)',
  '移動中は修理できません': 'Cannot repair while moving',
  '湿地内では修理できません': 'Cannot repair in a Marsh',
  '河川内では修理できません': 'Cannot repair in a Stream',
  '修理可能な故障武器がありません': 'No malfunctioned weapon can be repaired',
  'この武器の修理データがありません': 'No repair data for this weapon',
  '武器破壊:': 'Weapon eliminated:',
  '修理成功:': 'Repaired:',
  '修理失敗:': 'Repair failed:',
  '件の武器を修理しました': ' weapon(s) repaired',
  // 風・煙幕
  '風: 煙幕': 'Wind: Smoke',
  '枚除去': ' card(s) removed',
  // シナリオの終了
  'シナリオA 勝利！ —': 'Scenario A victory! —',
  'シナリオE 勝利！ —': 'Scenario E victory! —',
  'シナリオB 終了：引き分け (VP': 'Scenario B over: draw (VP',
  'シナリオB 終了：': 'Scenario B over: ',
  'シナリオC 終了：': 'Scenario C over: ',
  'シナリオD 終了：': 'Scenario D over: ',
  'の勝利！ (防御側がトーチカを守り切った)': ' wins! (the defender held the Pillbox)',
  'の勝利！ (防御側が持ちこたえた)': ' wins! (the defender held out)',
  'の勝利！ (敵グループ消滅 & 損害優位': ' wins! (enemy groups eliminated & casualty advantage',
  'の勝利！ (トーチカ守備隊全滅)': ' wins! (Pillbox garrison eliminated)',
  'の勝利！ (トーチカ放棄)': ' wins! (Pillbox abandoned)',
  'が距離5に5人到達)': ' reached range 5 with 5 men)',
  'の勝利！ (GROUP': ' wins! (GROUP',
  'の勝利！ (VP': ' wins! (VP',
  'の過半数が損害を受けました。': ': a majority has become casualties.',
  'の勝利です！': ' wins!',
  '地形デッキの制限サイクル（': 'The terrain deck reached its cycle limit (',
  '）に達しました。シナリオによるゲーム終了です。': '). The game ends per the scenario.',
  // 読み込み
  '地形カード読込:': 'Terrain cards loaded:',
  '兵士カード読込: US=': 'Soldier cards loaded: US=',
  '埋め込み兵士CSV:': 'Embedded soldier CSV:',
  '地形CSV読込失敗:': 'Failed to load terrain CSV:',
  'シナリオ未読込': 'Scenario not loaded',
  'ルールエンジン未読込': 'Rules engine not loaded',
  '地形デッキ未読込': 'Terrain deck not loaded',
  '地形デッキがありません': 'No terrain deck',
  '読み込み失敗:': 'Load failed:',
  '読み込みました': 'Loaded',
  // 編成
  '攻撃側・先攻': 'Attacker, moves first',
  '防御側・後攻': 'Defender, moves second',
  '編成 — シナリオ': 'Setup — Scenario',
  'クルー操作兵器: アシスタント要': 'Crew-served weapon: needs an assistant',
  'アシスタントクルー (自身の火力は使用不可)': 'Assistant crew (cannot use own firepower)',
  'アシスタントクルー (火力使用不可)': 'Assistant crew (no firepower)',
  'アシスタント設定済み': 'Assistant set',
  '爆薬保持': 'Carrying Demo charge',
  'グループ内のクルー兵器持ちを選択してください': 'Select a soldier with a crew weapon in the group',
  'グループ内の兵士を選択してください': 'Select a soldier in the group',
  'この兵士はクルー操作兵器を持っていません': 'This soldier has no crew-served weapon',
  '同じグループ内の兵士を選んでください': 'Choose a soldier in the same group',
  'この兵士は既に他のクルーのアシスタントです': 'This soldier is already another crew\'s assistant',
  'この兵士は既にクルー主です': 'This soldier is already a crew owner',
  '守備側のBグループは最大3名までです': 'The defender\'s group B can have at most 3 men',
  '守備側のBグループはトーチカ専用です': 'The defender\'s group B is for the Pillbox only',
  'トーチカはBグループにのみ配置できます': 'The Pillbox can only be placed with group B',
  '初期配置では1グループに地形1枚までです': 'At setup, at most 1 terrain card per group',
  '現在のクルーペア:': 'Current crew pairs:',
  '[OK] 全クリア　[キャンセル] クリアしない': '[OK] clear all  [Cancel] keep',
  '兵士一覧:': 'Soldiers:',
  'ペア入力: オーナー アシスタント の順に番号をスペース区切りで入力': 'Enter pairs: owner then assistant numbers, separated by spaces',
  '例: 3 17 5 18 → #3→#17, #5→#18': 'Example: 3 17 5 18 → #3→#17, #5→#18',
  '空欄でキャンセル': 'Leave blank to cancel',
  // キャンペーン
  'キャンペーン結果 —': 'Campaign result —',
  'キャンペーン:': 'Campaign:',
  'キャンペーン記録を読み込みました': 'Campaign record loaded',
  '全キャンペーン記録をリセットしますか?': 'Reset the whole campaign record?',
  '全戦歴をリセットします。よろしいですか?': 'Reset the whole service record. OK?',
  '名の補充兵を追加しました': ' replacement(s) added',
  '昇進テーブルがありません': 'No promotion table',
  '昇進対象者はいません': 'No one is eligible for promotion',
  '次のシナリオへ': 'Next scenario',
  '書き出し': 'Export',
  '読み込み': 'Import',
  '補充兵': 'Replacement',
  '戦目)': ')',
  '戦目': ' battle #',
  'KIA値': 'KIA value',
  '気力使用': 'Use Elan points',
  '気力不足': 'Not enough Elan points',
  '気力': 'Elan points',
  '上限到達または制約': 'At limit or restricted',
  '最高位': 'Highest rank',
  '転任候補なし': 'No transfer candidate',
  'SLピン状態': 'SL pinned',
  'モラルチェック失敗': 'Morale check failed',
  'モラル+1': 'Morale +1',
  'パニック+1': 'Panic +1',
  '適用不可': 'Not applicable',
  '昇進:': 'Promotion:',
  '昇進': 'Promotion',
  '生存': 'Survived',
  '勝+': 'Wins +',
  'ピン+': 'Pins +',
  '負傷+': 'Wounds +',
  '英雄+': 'Heroes +',
  '爆薬+': 'Demo +',
  '名前': 'Name',
  '階級': 'Rank',
  // 状態・目印
  '▶側面': '▶Flank',
  '⚠包囲': '⚠Encircled',
  '◎補足': '◎Spotted',
  '@距離': '@Range',
  'クルー主': 'Crew owner',
  'クルー副': 'Crew assistant',
  '侵入中': 'Infiltrating',
  '狂暴兵': 'Berserk',
  '狂暴': 'Berserk',
  '武器故障': 'Weapon malfunction',
  '武器破壊': 'Weapon eliminated',
  '裏向き地形カード（平地扱い）': 'Face-down terrain card (treated as Open Ground)',
  '塹壕（防御 -1）': 'Entrenchment (defense -1)',
  '塹壕 -1': 'Entrenchment -1',
  '— アクション/射撃 (FP合計': '— Action / Fire (FP total',
  '— 地形': '— Terrain',
  'KIA(パニック)': 'KIA (panic)',
  '無傷': 'Unhurt',
  '潰走': 'Routed',
  '負傷': 'Wounded',
  '戦死': 'KIA',
  '離脱': 'Out of action',
  // 武器
  'BAR自動小銃': 'BAR',
  'ボルトアクション小銃': 'Bolt-action rifle',
  'ボルトアクション': 'Bolt-action',
  '半自動小銃': 'Semi-automatic rifle',
  '自動小銃': 'Automatic rifle',
  '短機関銃': 'SMG',
  '中機関銃': 'MMG',
  '軽機関銃': 'LMG',
  '機関銃': 'Machine gun',
  'カービン銃': 'Carbine',
  'カービン': 'Carbine',
  '突撃銃': 'Assault rifle',
  '小銃': 'Rifle',
  'ライフル': 'Rifle',
  '無線機': 'Radio',
  '対戦車ライフル': 'Anti-tank rifle',
  'パンツァーシュレック': 'Panzerschreck',
  'パンツァーファウスト': 'Panzerfaust',
  'パンツァー': 'Panzer',
  'バズーカ': 'Bazooka',
  '60mm迫撃砲': '60mm mortar',
  '50mm迫撃砲': '50mm mortar',
  '擲弾筒': 'Knee mortar',
  '歩兵砲': 'Infantry gun',
  '火炎放射器': 'Flamethrower',
  '非武装': 'Unarmed',
  // 階級・役職
  '副分隊長': 'Assistant Squad Leader',
  '分隊長': 'Squad Leader',
  '政治委員': 'Commissar',
  '兵卒': 'Private',
  '上等兵': 'Private First Class',
  '伍長': 'Corporal',
  '軍曹': 'Sergeant',
  '曹長': 'Staff Sergeant',
  'コミッサール処刑:': 'Commissar execution:',
  // 行動の制限
  '全滅したグループは選択できません': 'An eliminated group cannot be selected',
  'このグループは今ターン既にアクション済みです': 'This group has already taken an action this turn',
  'PIN状態の兵士がいるグループは移動できません': 'A group with a pinned soldier cannot move',
  '移動カードを選択してください': 'Select Movement cards',
  '側面射撃は敵隣接グループに対してのみ可能です': 'Flank fire is only possible against an adjacent enemy group',
  'トーチカ持ちグループには側面射撃できません': 'A group in a Pillbox cannot be flanked',
  '側面射撃成立: GROUP': 'Flank established: GROUP',
  '側面射撃(兵士火力×2)': 'Flank fire (soldier firepower ×2)',
  '認知した敵にのみ照明弾を打てます': 'Flares can only be fired at spotted enemies',
  '相対距離1〜5 の敵に照明弾を打てます': 'Flares can be fired at enemies at relative range 1-5',
  'ピンでない分隊長がグループにいる必要があります': 'An unpinned Squad Leader must be in the group',
  'そのグループは既に照らされています': 'That group is already lit',
  '照明弾発射: GROUP': 'Flare fired: GROUP',
  'とその周辺を 2 ターン照らします': ' and its surroundings are lit for 2 turns',
  'ピン状態の兵士がいるグループでは塹壕を作れません': 'A group with a pinned soldier cannot entrench',
  '塹壕は平地・森・丘・ブッシュにのみ作成可能です': 'Entrenchment is only possible in Open Ground, Woods, Hill or Brush',
  '塹壕構築成功 (RNC=0)': 'Entrenched (RNC=0)',
  '塹壕構築失敗 (RNC=': 'Entrenching failed (RNC=',
  '涸れ谷からは「相対距離5」「迫撃砲」「丘の上」 にのみ索敵できます': 'From a Gully you can only scout "relative range 5", "mortar" or "on a Hill"',
  '索敵成功 (RNC': 'Scouting succeeded (RNC',
  '索敵失敗 (RNC': 'Scouting failed (RNC',
  ') — アクション消費なし': ') — no action used',
  ') — アクション消費': ') — action used',
  'トーチカ持ちグループは包囲できません': 'A group in a Pillbox cannot be encircled',
  '包囲は敵隣接グループに対してのみ可能です': 'Encirclement is only possible against an adjacent enemy group',
  '包囲を構成するもう1つの自軍グループがありません': 'There is no second friendly group to complete the encirclement',
  '包囲不成立: 相対距離': 'No encirclement: relative range',
  '（両方4以下必要）': ' (both must be 4 or less)',
  '包囲成立: GROUP': 'Encirclement: GROUP',
  'を包囲': ' encircled',
  'このシナリオではこのカードを地形として使用できません': 'This card cannot be used as terrain in this scenario',
  '移動中（最上が移動カード）のグループにのみ地形を配置できます': 'Terrain can only be placed on a moving group (top card is Movement)',
  '移動中のグループにのみ地形を配置できます': 'Terrain can only be placed on a moving group',
  '湿地に地形カードを置くには移動カード2枚が必要です': 'Placing terrain in a Marsh requires 2 Movement cards',
  '涸れ谷に地形カードを置くには移動カードが必要です': 'Placing terrain in a Gully requires a Movement card',
  '河川に地形カードを置くには渡河成功＋移動カード合計2枚が必要です': 'Placing terrain in a Stream requires a successful crossing + 2 Movement cards in total',
  '煙幕/鉄条網は地形の上にのみ置けます（移動中は不可）': 'Smoke / Wire can only be placed on terrain (not while moving)',
  'AI: 地形カードを拒否しました（横移動モードに変更）': 'AI: refused the terrain card (changed to sideways movement)',
  'このグループにPIN状態の兵士がいません': 'This group has no pinned soldier',
  'が回復しました': ' rallied',
  '回復(': 'Rally (',
  '攻撃側は狙撃カードを使用できません': 'The attacker cannot use Sniper cards',
  '狙撃 →': 'Sniper →',
  '夜間: 認知されていない敵には侵入できません': 'Night: cannot infiltrate an unspotted enemy',
  '夜間: 認知されていない敵には射撃できません（索敵してください）': 'Night: cannot fire at an unspotted enemy (scout first)',
  '夜間: 認知されていない敵には迫撃砲射撃できません': 'Night: cannot fire a mortar at an unspotted enemy',
  '移送できる兵士がいません': 'No soldier can be transferred',
  '爆薬を使用できる兵士がいません（爆薬保有・侵入したターンの兵士のみ）': 'No soldier can use a Demo charge (only soldiers carrying one who infiltrated this turn)',
  '侵入先のグループが特定できません': 'Cannot determine the group to infiltrate',
  // 地形カードの配置
  '地形カード「': 'Terrain card "',
  '」が配置されました': '" was placed',
  '拒否すると移動カードが横移動モードになり、距離が戻ります。': 'If you refuse, the Movement card becomes sideways movement and the range is restored.',
  '移動カードがないため拒否できません。': 'Cannot refuse: no Movement card.',
  '河川は拒否できません。': 'A Stream cannot be refused.',
  '煙幕は拒否できません。': 'Smoke cannot be refused.',
  '横移動中は拒否できません（縦移動のみ拒否可）。': 'Cannot refuse while moving sideways (only forward / back movement can refuse).',
  '相対距離5のため前進できません（§5.7）': 'Cannot advance: relative range is 5 (§5.7)',
  '渡河成功（渡河カード使用）': 'Crossed (Stream card used)',
  '渡河成功（RNC 黒）': 'Crossed (RNC black)',
  '渡河失敗（RNC 赤）— カードは捨て札': 'Crossing failed (RNC red) — card discarded',
  '地形配置フェーズ §3.6': 'Terrain placement phase §3.6',
  '／ 手番:': '/ Turn:',
  '／ 配置可能な地形カード:': '/ Terrain cards that can be placed:',
  // 射撃
  '涸れ谷にいるグループは攻撃できません（例外: 狙撃、迫撃砲、丘上、相対距離5）': 'A group in a Gully cannot attack (except Sniper, mortar, on a Hill, relative range 5)',
  '涸れ谷にいるグループは攻撃できません': 'A group in a Gully cannot attack',
  '「射撃」カードを選択してください': 'Select "Fire" cards',
  '射撃カードを1枚選択してください（数字は無視されます）': 'Select 1 Fire card (its number is ignored)',
  '射撃カードを選択してください': 'Select Fire cards',
  '火力不足: 必要': 'Not enough firepower: need',
  '/ 利用可能': '/ available',
  'ターン累積FP超過: 既使用': 'Turn FP total exceeded: used',
  '+ 今回': '+ now',
  '> 火力': '> firepower',
  '別のカードを選択してください': 'Select another card',
  '射撃力超過: 合計射撃力': 'Fire strength exceeded: total',
  '> 味方火力': '> friendly firepower',
  '選択カード数を減らしてください': 'Select fewer cards',
  '日本軍/イギリス軍は黒の英雄カードでないと使えません': 'Japan / Britain can only use black Hero cards',
  '攻撃側移動カード': 'Attacker Movement card',
  '防御側移動カード': 'Defender Movement card',
  '日本ルール': 'Japanese rule',
  '基礎射撃力': 'Base fire strength',
  '修正項目:': 'Modifiers:',
  'このグループには迫撃砲を持つ生存兵士がいません': 'No surviving soldier in this group has a mortar',
  'は迫撃砲の射程外（NA）です — 通常の射撃で撃ってください': ' is out of mortar range (NA) — use normal fire',
  '建物からは迫撃砲を撃てません': 'A mortar cannot fire from a Building',
  'トーチカからは迫撃砲を撃てません': 'A mortar cannot fire from a Pillbox',
  '河川内からは迫撃砲を撃てません': 'A mortar cannot fire from a Stream',
  '湿地内からは迫撃砲を撃てません': 'A mortar cannot fire from a Marsh',
  '味方側に煙幕があるため迫撃砲を撃てません（補足中の敵には可）': 'A mortar cannot fire because of friendly Smoke (allowed against a spotted enemy)',
  '迫撃砲: index.html 側の resolveMortarAction を使用してください': 'Mortar: use resolveMortarAction in index.html',
  '補足: +1': 'Spotted: +1',
  '壁: -1': 'Wall: -1',
  '煙幕越し: -1': 'Through Smoke: -1',
  '隠蔽: -': 'Concealment: -',
  '命中不能': 'Cannot hit',
  '（移動中: 赤は外れ）': ' (moving: red misses)',
  '基本命中ランク: 0-': 'Base hit range: 0-',
  '最終命中ランク:': 'Final hit range:',
  '(移動半減→': '(moving, halved →',
  '移動半減 -': 'Moving, halved -',
  '夜間半減 -': 'Night fire, halved -',
  '夜間半減あり': 'fire strength halved at night',
  '夜間半減なし': 'no night fire penalty',
  '照明弾で照らされている': 'Lit by a starshell',
  'トーチカとの射撃半減 -': 'Pillbox fire, halved -',
  '射撃 距離': 'Fire, range',
  '→ 最終火力': '→ final firepower',
  '→ 最終': '→ final',
  '→ 合計': '→ total',
  '射撃カード': 'Fire card',
  // グループの移動
  'を作成して移動': ' created and moved',
  '＋ 新グループ作成 (上限A〜Z)': '+ New group (A-Z max)',
  '＋ 新グループ': '+ New group',
  'を移動': ' moved',
  '※ 左クリック=裏/表, 右クリック=移動': '* Left click = flip, right click = move',
  '枚)  ※ クリックで裏/表': ' cards)  * click to flip',
  '※ クリックで裏/表': '* click to flip',
  '次のグループ →': 'Next group →',
  // AI
  'AI: cower 捨て札': 'AI: cower discard',
  'AI: 塹壕構築成功 → GROUP': 'AI: entrenched → GROUP',
  'AI: 塹壕構築失敗 (RNC=': 'AI: entrenching failed (RNC=',
  'AI: 照明弾 → GROUP': 'AI: Flare → GROUP',
  'AI: 索敵成功 → GROUP': 'AI: scouting succeeded → GROUP',
  'AI: 索敵失敗 → GROUP': 'AI: scouting failed → GROUP',
  'AI: 迫撃砲射撃 → GROUP': 'AI: mortar fire → GROUP',
  'AI: 側面射撃 → GROUP': 'AI: flank fire → GROUP',
  'AI: 包囲 → GROUP': 'AI: encircle → GROUP',
  'AI: 地形配置 → GROUP': 'AI: terrain → GROUP',
  'AI: 渡河成功（渡河カード）': 'AI: crossed (Stream card)',
  'AI: 渡河成功（RNC 黒）': 'AI: crossed (RNC black)',
  'AI: 渡河失敗（RNC 赤）': 'AI: crossing failed (RNC red)',
  'AI: 横移動（脱出）': 'AI: sideways (escape)',
  'AI: 煙幕配置 (自軍)': 'AI: Smoke placed (own side)',
  'AI: クルー設定 (GROUP': 'AI: crew set (GROUP',
  'AI: 鉄条網除去': 'AI: Wire removed',
  'AI: 修理成功': 'AI: repaired',
  'AI: 修理失敗': 'AI: repair failed',
  'AI: 地形配置': 'AI: terrain',
  'AI: 白兵戦': 'AI: Close Combat',
  'AI: 侵入': 'AI: Infiltrate',
  "AI: AFV に肉薄": "AI: Close assault on AFV",
  "AI: AFV に肉薄（士気チェック失敗でピン）": "AI: Close assault on AFV (morale check failed, pinned)",
  "AI: スタック脱出成功": "AI: AFV freed from bog",
  "AI: スタック脱出失敗": "AI: AFV still bogged",
  "AI: オーバーラン": "AI: Overrun",
  "AI: AFV 主砲": "AI: AFV main gun",
  'AI: 捨て札': 'AI: discard',
  'AI: 射撃': 'AI: Fire',
  'AI: 移動': 'AI: Movement',
  'AI: 回復': 'AI: Rally',
  'AI: 狙撃 →': 'AI: Sniper →',
  'AI狙撃 →': 'AI Sniper →',
  'AI侵入シフト': 'AI infiltration shift',
  'AI射撃': 'AI fire',
  'AI侵入 —': 'AI infiltration —',
  'AI白兵戦 —': 'AI Close Combat —',
  '→ プレイヤー': '→ Player',
  '湿地防御': 'Marsh defense',
  // 侵入・白兵戦
  '相対距離が': 'Relative range is',
  'です（5が必要）': ' (5 is required)',
  '真正面または隣接グループにのみ侵入可能 (§20.2)': 'Infiltration is only possible into the group directly opposite or adjacent (§20.2)',
  '河川内からは侵入できません': 'Cannot infiltrate from a Stream',
  '地雷原または鉄条網内からは侵入できません': 'Cannot infiltrate from a Minefield or Wire',
  '地雷原にいるグループには侵入できません': 'Cannot infiltrate a group in a Minefield',
  'ピン状態でない兵士がいません': 'No unpinned soldier',
  '防御側生存数(基礎)': 'Defender survivors (base)',
  '攻撃側地形シフト': 'Attacker terrain shift',
  '防御側地形シフト': 'Defender terrain shift',
  'ピン状態防御兵': 'Pinned defenders',
  '攻撃側移動中': 'Attacker moving',
  '防御側移動中': 'Defender moving',
  '攻撃側既侵入': 'Attacker already infiltrated',
  '日本軍 左1': 'Japan, left 1',
  '攻撃側煙幕×': 'Attacker Smoke ×',
  '防御側煙幕×': 'Defender Smoke ×',
  'クランプ(1-10)': 'Clamp (1-10)',
  '侵入 —': 'Infiltration —',
  '→ 敵': '→ enemy',
  '防御兵数:': 'Defenders:',
  '| 最終コラム:': '| final column:',
  '手札の移動カード:': 'Movement cards in hand:',
  '(ピン状態)': '(pinned)',
  '移動カード必要:': 'Movement cards needed:',
  '枚 / 手札:': ' / in hand:',
  '兵士を選択してください': 'Select soldiers',
  '移動カードが足りません': 'Not enough Movement cards',
  '移動カード(免除)': 'Movement card (exempt)',
  '免除(移動)': 'Exempt (moving)',
  'モラル通過:': 'Passed morale:',
  '名 / 全': ' / all',
  'コラム内訳': 'Column breakdown',
  '最終列': 'Final column',
  '侵入成功:': 'Infiltrated:',
  '侵入成功': 'Infiltrated',
  '名 / 判定': ' / check',
  '白兵戦結果 —': 'Close Combat result —',
  '白兵戦 —': 'Close Combat —',
  '隠ぺいカード（相手のCCVを減少）:': 'Concealment card (reduces the opponent\'s CCV):',
  '隠ぺい(値': 'Concealment (value',
  '隠ぺい)': 'concealment)',
  '移動カード手札:': 'Movement cards in hand:',
  '参加する兵士を選択してください': 'Select the soldiers taking part',
  '攻撃: CCV': 'Attack: CCV',
  '防御: CCV': 'Defense: CCV',
  '人数)': 'men)',
  '両者 KIA': 'Both KIA',
  '兵器捕獲 (§20.74)': 'Weapon capture (§20.74)',
  'を捕獲できます。': ' can be captured.',
  '捕獲する': 'Capture',
  '除去する': 'Remove',
  'モラルチェック —': 'Morale check —',
  'モラルチェック': 'Morale check',
  '侵入チェック —': 'Infiltration check —',
  '侵入中の兵士がいません': 'No soldier is infiltrating',
  '侵入先グループが見つかりません': 'The infiltrated group was not found',
  'が爆薬を保有しています。爆薬攻撃(FP8)を使用しますか？': ' carries a Demo charge. Make a Demo attack (FP8)?',
  '(使用すると以降このグループの攻撃は不可)': '(if used, this group cannot attack afterwards)',
  'のあるグループには白兵戦は挑めません（爆薬攻撃のみ可）': ': a group with this cannot be engaged in Close Combat (Demo attack only)',
  'CC参加に成功した兵士がいません': 'No soldier succeeded in joining the Close Combat',
  '[味方]': '[friendly]',
  '爆薬故障 (赤6) — 攻撃失敗 / 爆薬喪失': 'Demo malfunction (red 6) — attack failed / charge lost',
  '爆薬攻撃 —': 'Demo attack —',
  'トーチカ内のグループはCC不可（火力2倍や爆薬のみ有効）': 'A group in a Pillbox cannot be engaged in CC (only double firepower or Demo work)',
  '[狂暴]': '[berserk]',
  '狂暴兵CC —': 'Berserk CC —',
  // シナリオの説明
  '斥候同士の遭遇戦。両軍は互いに前進し、相対距離を詰めて勝利点を稼ぐ。': 'A meeting engagement between patrols. Both sides advance, close the relative range and earn victory points.',
  '市街での戦闘。建物の占拠がVPの鍵。': 'Fighting in a town. Holding buildings is the key to VP.',
  '攻撃側が防御側のトーチカを破壊せよ。': 'The attacker must destroy the defender\'s Pillbox.',
  '攻撃側はトーチカ内の人格カード全滅または放棄で勝利': 'The attacker wins if all personality cards in the Pillbox are eliminated or it is abandoned',
  '攻撃側が防御側の後衛部隊を突破する。': 'The attacker breaks through the defender\'s rear guard.',
  'パトロール': 'Patrol',
  '市街戦': 'Street Fighting',
  '要塞強襲': 'Fortress Assault',
  '後衛戦': 'Rear Guard',
  // 捨て札
  'アクション後は捨て札できません（米・ソ §4.3）': 'Cannot discard after an action (US / Soviet §4.3)',
  'このターンの捨て札上限に達しています': 'The discard limit for this turn has been reached',
  '国籍ルールにより': 'By nationality rule, only',
  '枚のみ捨て札しました': ' card(s) discarded',
  // ===== 第3段階: カードのデータ（武器名）。階級は上の「階級・役職」 =====
  'M1トンプソン': 'M1 Thompson',
  'M1ガーランド': 'M1 Garand',
  'M1バズーカ2.36インチ': 'M1 Bazooka 2.36 in',
  'ブローニングM1919A6 .30口径': 'Browning M1919A6 .30 cal',
  'M1 .30口径カービン': 'M1 .30 cal Carbine',
  'M1903スプリングフィールド': 'M1903 Springfield',
  'トカレフ SVT-40': 'Tokarev SVT-40',
  'モシン・ナガン M1891/30': 'Mosin-Nagant M1891/30',
  'マキシム PM1910': 'Maxim PM1910',
  'アリサカ三八式': 'Arisaka Type 38',
  '十一年式軽機関銃': 'Type 11 LMG',
  '九二式重機関銃': 'Type 92 HMG',
  '九三式火炎放射器': 'Type 93 Flamethrower',
  '百式機関短銃': 'Type 100 SMG',
  '八九式重擲弾筒': 'Type 89 Grenade Discharger',
  '九六式軽機関銃': 'Type 96 LMG',
  '九七式自動砲': 'Type 97 AT Rifle',
  '九四式三十七粍砲': 'Type 94 37mm Gun',
  '一式四十七粍砲': 'Type 1 47mm Gun',
  '九七式中戦車新砲塔': 'Type 97 Chi-Ha Shinhoto',
  '九七式中戦車': 'Type 97 Chi-Ha',
  '九七式軽戦車': 'Type 97 Te-Ke',
  '九五式軽戦車': 'Type 95 Ha-Go',
  '三式中戦車': 'Type 3 Chi-Nu',
  '一式七糎半自走砲': 'Type 1 Ho-Ni 75mm SPG',
  '九二式装甲自動車': 'Type 92 Armored Car',
  '一式装甲兵員輸送車': 'Type 1 Ho-Ki APC',
  'ステンMk II': 'Sten Mk II',
  'リー・エンフィールドMk I': 'Lee-Enfield Mk I',
  'ヴィッカースMk I': 'Vickers Mk I',
  '携帯型No.5 Mk I': 'Portable No.5 Mk I',
  '2インチ迫撃砲': '2-inch Mortar',
  'ボーイズ': 'Boys',
  '2ポンド砲 L52': '2-pdr L52',
  '6ポンド砲 L45': '6-pdr L45',
  'Mk VIA軽戦車': 'Mk VIA Light Tank',
  'T17E1装甲車': 'T17E1 Armored Car',
  'WASP ブレンキャリア火炎放射型': 'Wasp Bren Carrier Flamethrower',
  'ブレンキャリアMk I': 'Bren Carrier Mk I',
  'ブレン': 'Bren',
  'A15CS クルセイダー': 'A15CS Crusader',
  'A15 クルセイダー': 'A15 Crusader',
  'A12 マチルダII': 'A12 Matilda II',
  'シャーマンVCファイアフライ': 'Sherman VC Firefly',
  'A22 チャーチルVII': 'A22 Churchill VII',
  'A10 巡航戦車': 'A10 Cruiser Tank',
  'A27M クロムウェルIV': 'A27M Cromwell IV',
  'セクストン 25ポンド自走砲': 'Sexton 25-pdr SPG',
  // 文の中に埋め込まれた短い語
  '▶ あなたの手番': '▶ Your turn',
  'の手番': '\'s turn',
  '勝利！': 'Victory!',
  '敗北': 'Defeat',
  '(侵入+': '(infiltration +',
  '[クルー無]': '[no crew]',
  'なし': 'None',
  '自軍': 'own side',
  '自': 'own ',
  '敵': 'enemy ',
  // 表の見出し・短い語
  '射撃力': 'Fire strength',
  '兵士': 'Soldier',
  '状態': 'Status',
  '火力': 'Firepower',
  '合計': 'Total',
  '士気': 'Morale',
  '結果': 'Result',
  '結果:': 'Result:',
  'モラル': 'Morale',
  'パニック': 'Panic',
  '攻撃側': 'Attacker',
  '防御側': 'Defender',
  '隠蔽': 'Concealment',
  '故障': 'Malfunction',
  '距離': 'Range',
  '修正:': 'Modifier:',
  '修正': 'Modifier',
  '命中': 'Hit',
  '外れ': 'Miss',
  '確認': 'OK',
  '方法': 'Method',
  '実行': 'Execute',
  '通過': 'Passed',
  '失敗': 'Failed',
  'クルーなし': 'no crew',
  '機動': 'Maneuver',
  '支援': 'Support',
  '守備': 'Hold',
  '突撃': 'Assault',
  'ピン状態の兵士 — 攻撃への影響なし': 'pinned soldier — no effect on the attack',
  '機関銃の助手': 'MG assistant',
  'この距離では火力のない兵器': 'weapon with no FP at this range',
  '助手': 'assistant',
  '（故障）': ' (malfunctioned)',
  'すでに故障': 'already malfunctioned',
  '送出': 'out',
  '受入待': 'incoming',
  '鉄条網1': 'Wire 1',
  '戦闘': 'Combat',
  '使わない': 'Don\'t use',
  '(なし)': '(none)',
  '(兵士': '(soldiers',
  '(距離': '(range',
  '/ 兵士': '/ soldiers',
  '[手札': '[hand',
  '湿地': 'Marsh',
  '涸れ谷': 'Gully',
  '河川': 'Stream',
  '渡河': 'Stream crossing',
  '煙幕': 'Smoke',
  '鉄条網': 'Wire',
  '地雷原': 'Minefield',
  'トーチカ': 'Pillbox',
  '建物': 'Building',
  '平地': 'Open Ground',
  'ブッシュ': 'Brush',
  '森': 'Woods',
  '丘': 'Hill',
  '壁': 'Wall',
  '夜間': 'Night',
  '風': 'Wind',
  'ピン': 'Pinned',
  'プレイヤー': 'Player',
  '日本軍': 'Japan',
  'イギリス軍': 'Britain',
  '黒': 'Black',
  '赤': 'Red',
  '裏': 'Back',
  'ドイツ': 'Germany',
  'ソ連': 'Soviet Union',
  'アメリカ': 'USA',
  '日本': 'Japan',
  'イギリス': 'Britain',
  '独': 'GER',
  'ソ': 'SOV',
  '日': 'JPN',
  '米': 'US',
  '英': 'UK',
  '戦': ' battles',
  '指': 'L',
  '主': 'C',
  '副': 'A',
  '侵': 'I',
  '故': 'M',
  '破': 'X',
  '名)': ')',
  '名': '',
  '枚': ' cards',
  '人)': ' men)',
  'は': ':',
  'の': '\'s ',
  'へ (': ' to (',
  '／': ' / ',
  '〜': '-',
  '。': '. ',
  '、': ', ',
  '・': ', ',
  '「': ' "',
  '」': '" ',
  '？': '?',
  '！': '!',
  '：': ': ',
  '（': ' (',
  '）': ')',
  '　': ' ',
};

// 文の型（{0} は何でも入る所、{0#} は数字だけが入る所）。入った部分も続けて訳す。型のない文は LANG_EXACT に入る
const LANG_PATTERNS_SRC = [
  ["直前の相手ターンに狙撃された時、グループの1アクションで狙撃兵を探す（§14.4）", "If you were sniped in the opponent's last turn, use one group action to search for the sniper (§14.4)"],
  ["前のターン以降に移送してきた兵士を、このグループの1アクションで受け取る（§17.8）", "Receive soldiers transferred since the previous turn, as one action of this group (§17.8)"],
  ["侵入兵が自分で侵入状態を解く（グループの1アクション §20.56）", "Infiltrators end their own infiltration (one group action §20.56)"],
  ["グループに残った兵器を、ピン状態でない兵士が1アクションで拾う（黒のRNCで成功 §18.2）", "An unpinned soldier picks up a weapon left in the group as one action (succeeds on a black RNC §18.2)"],
  ["横向きの移動カードで、隣の空いた位置へ移る／隣のグループと入れ替わる（§17.7）", "With a sideways Movement card, move to an adjacent empty position / swap with the adjacent group (§17.7)"],
  ["アクション外", "Non-Action"],
  ["あまり使わない", "Other Actions"],
  ["シナリオ・得点", "Scenario / Score"],
  ["車両・砲", "Vehicles / Guns"],
  ["アクション", "Actions"],
  ["{0}: 攻撃力{1} {2}（RNC {3}）→ {4}", "{0}: Attack {1} {2} (RNC {3}) → {4}"],
  ["§24.31 地雷原攻撃（GROUP {0} の位置 {1}）", "§24.31 Minefield attack (GROUP {0}, position {1})"],
  ["§24.4 地雷原から移動カード1枚で出た — 全員が攻撃を受けます", "§24.4 Left the Minefield with one Movement card — every soldier is attacked"],
  ["地雷原から出るには、先に移動カードが必要です", "A Movement card is needed first to leave the Minefield"],
  ["§19 迫撃砲故障: {0}（赤{1}）", "§19 Mortar malfunction: {0} (red {1})"],
  ["§19.2 兵器除去: {0} の兵器は再び故障してプレイから除かれました（{1}）", "§19.2 Weapon eliminated: {0}'s weapon malfunctioned again and is removed from play ({1})"],
  ["§19 兵器故障: {0}（{1}）", "§19 Weapon malfunction: {0} ({1})"],
  ["§20.741 捕獲兵器の故障: {0} の捕獲兵器は除去されました（赤{1}）", "§20.741 Captured weapon malfunction: {0}'s captured weapon is removed (red {1})"],
  ["赤6・射撃中の兵器が1つだけ — 残りの防御側の攻撃は解決しない §19.11", "Red 6 with only one weapon firing — the rest of the attack is not resolved §19.11"],
  ["赤6 RPC 位置{0}", "Red 6 RPC position {0}"],
  ["・ピン状態の兵士 — 攻撃への影響なし §19.14", "- Pinned soldier — no effect on the attack §19.14"],
  ["§19.13 一時的な故障: {0}（{1}）— 残りの射撃力 -1、兵器は故障しない ({2})", "§19.13 Temporary malfunction: {0} ({1}) — remaining Fire Strength -1, the weapon does not malfunction ({2})"],
  ["夜間シナリオでは煙幕は非機能カードです（置けません）", "Smoke is a non-functional card in night scenarios (cannot be placed)"],
  ["風が出たターンには煙幕を置けません", "Smoke cannot be placed in a turn when a Breeze was drawn"],
  ["湿地には移動カード2枚を置くまで煙幕を置けません", "Smoke cannot be placed in a Marsh until two Movement cards are on it"],
  ["ピン状態でない指揮官（SL・ASL）がいるグループにのみ煙幕を置けます", "Smoke can be placed only on a group with an unpinned leader (SL/ASL)"],
  ["煙幕除去: {0} GROUP {1}（{2}）", "Smoke removed: {0} GROUP {1} ({2})"],
  ["トーチカにいるグループには鉄条網を置けません", "Wire cannot be placed on a group in a Pillbox"],
  ["湿地には移動カード2枚を置くまで鉄条網を置けません", "Wire cannot be placed in a Marsh until two Movement cards are on it"],
  ["河川には渡河に成功した後でなければ鉄条網を置けません", "Wire cannot be placed in a Stream until the crossing has succeeded"],
  ["移動カード2枚", "2 Movement cards"],
  ["目標のグループがいません", "There is no target group"],
  ["側面射撃はアルファベットが直前・直後の敵グループに対してのみ可能です（§17.2）", "Flanking is possible only against the enemy group just before or after in letter order (§17.2)"],
  ["目標のグループが真正面の相手と向き合っていないため、側面にまわり込めません（§17.2）", "The target group is not facing a group directly opposite, so you cannot move to its flank (§17.2)"],
  ["自分に側面射撃をしているグループには、側面にまわり込めません（§17.2）", "You cannot flank a group that is flanking you (§17.2)"],
  ["このグループは包囲を行っているため、側面にまわり込めません（§17.6）", "This group is encircling, so it cannot flank (§17.6)"],
  ["包囲する敵グループの真正面に味方のグループがいなければなりません（§17.6）", "A friendly group must be directly opposite the enemy group to be encircled (§17.6)"],
  ["包囲するには、その敵グループの背後（相対距離5を通り過ぎて4以下）にいなければなりません（§17.6）", "To encircle, you must be behind that enemy group (past relative range 5, at 4 or less) (§17.6)"],
  ["そのグループはすでに包囲されています", "That group is already encircled"],
  ["このグループはすでに別のグループを包囲しています（§17.6）", "This group is already encircling another group (§17.6)"],
  ["このグループは側面にまわり込んでいるため、包囲できません（§17.6）", "This group is flanking, so it cannot encircle (§17.6)"],
  ["送り出すグループがありません", "There is no group to send from"],
  ["包囲下のグループは個人移送できません（§17.611）", "An encircled group cannot make individual transfers (§17.611)"],
  ["地雷原・鉄条網にいるグループは個人移送できません（§17.8）", "A group in a Minefield or Wire cannot make individual transfers (§17.8)"],
  ["未渡河の河川からは、渡河に成功するまで個人移送できません（§17.81）", "No individual transfer from an uncrossed Stream until the crossing succeeds (§17.81)"],
  ["湿地からは、先に移動カードを使っていなければ個人移送できません（§17.81）", "No individual transfer from a Marsh unless a Movement card was used first (§17.81)"],
  ["ピン状態・侵入中・移送中の兵士は移送できません（§17.8）", "Pinned, infiltrating or transferring soldiers cannot transfer (§17.8)"],
  ["新しいグループを作るには、同時に2名以上を移送しなければなりません（§17.91）", "To form a new group, at least two soldiers must transfer at once (§17.91)"],
  ["移送にはピン状態でないリーダーが必要です（§17.8）", "A transfer needs an unpinned leader (§17.8)"],
  ["包囲下のグループへは個人移送できません（§17.611）", "No individual transfer into an encircled group (§17.611)"],
  ["同じ距離チットの隣接グループにしか移送できません（§17.8）", "Transfers are possible only to an adjacent group on the same range chit (§17.8)"],
  ["どちらかのグループにピン状態でないリーダーが必要です（§17.8）", "One of the groups needs an unpinned leader (§17.8)"],
  ["移送でグループの兵員を11名以上にすることはできません（§17.82）", "A transfer cannot bring a group to 11 or more men (§17.82)"],
  ["§17.7 グループ側方移送が成立しました（GROUP {0} → GROUP {1}）", "§17.7 Group lateral transfer completed (GROUP {0} → GROUP {1})"],
  ["時間切れ（山札{0}回）：{1} の勝利！ (勝利ポイント {2} vs {3})", "Time up (deck {0} times): {1} wins! (Victory Points {2} vs {3})"],
  ["時間切れ（山札{0}回）：引き分け (勝利ポイント {1} vs {2})", "Time up (deck {0} times): draw (Victory Points {1} vs {2})"],
  ["捕獲兵器:", "Captured weapon:"],
  ["捕獲兵器: {0}", "Captured weapon: {0}"],
  ["拾った兵器: {0}", "Picked-up weapon: {0}"],
  ["捕:{0}", "Cap: {0}"],
  ["拾:{0}", "Pick: {0}"],
  ["グループに残っている兵器（拾える §18.2）: {0}", "Weapons left in the group (can be picked up §18.2): {0}"],
  ["拾った兵器:", "Picked-up weapon:"],
  ["捕:", "Cap:"],
  ["拾:", "Pick:"],
  ["移送中 → GROUP {0}（§17.8）", "Transferring → GROUP {0} (§17.8)"],
  ["移送", "Transfer"],
  ["移送 {0}", "Transfer {0}"],
  ["{0} の兵士はトーチカ（Bグループ）に入れません（§23.3）", "{0} cannot enter the Pillbox (group B) (§23.3)"],
  ["[AI性格] {0}: {1}", "[AI personality] {0}: {1}"],
  ["勝利条件", "Victory conditions"],
  ["シナリオ{0}「{1}」{2}", "Scenario {0} \"{1}\"{2}"],
  ["シナリオ{0}「{1}」", "Scenario {0} \"{1}\""],
  ["（自軍は攻撃側）", " (you are the attacker)"],
  ["（自軍は防御側）", " (you are the defender)"],
  ["敵の兵の過半数に損害を与えれば勝ち（§16.5）", "Win by inflicting casualties on more than half of the enemy soldiers (§16.5)"],
  ["相対射程{0}以内で、侵入されておらず、ピン状態でない兵{1}人以上が守りになる地形にいるグループを作れば勝ち", "Win with a group within relative range {0}, not infiltrated, with {1}+ unpinned soldiers in protective terrain"],
  ["デッキ{0}巡の時間切れで、勝利点の多い側が勝ち（距離の点は建物にいる兵だけ）", "When time runs out after {0} decks, the side with more Victory Points wins (range points only for soldiers in Buildings)"],
  ["デッキ{0}巡の時間切れで、勝利点の多い側が勝ち", "When time runs out after {0} decks, the side with more Victory Points wins"],
  ["攻撃側はトーチカの兵を全滅か放棄させれば勝ち", "The attacker wins by eliminating or forcing out the soldiers in the Pillbox"],
  ["攻撃側はトーチカ内の人格カード全滅または放棄で勝利", "The attacker wins by eliminating or forcing out the personalities in the Pillbox"],
  ["攻撃側: ピン状態でない兵{0}人以上が相対射程{1}で、守りになる地形にいれば勝ち", "Attacker: wins with {0}+ unpinned soldiers at relative range {1} in protective terrain"],
  ["攻撃側: ピン状態でない兵{0}人以上が相対射程{1}にいれば勝ち", "Attacker: wins with {0}+ unpinned soldiers at relative range {1}"],
  ["兵の過半数が損害を受けた側は負け（§16.5）", "A side that loses more than half its soldiers loses (§16.5)"],
  ["勝利点・損害", "Victory Points / Casualties"],
  ["勝利点", "VP"],
  ["損害/負け", "Lost/Limit"],
  ["損害/負け: 失った兵 / この数で負け", "Lost/Limit: soldiers lost / the number that loses"],
  ["自軍", "Own"],
  ["敵", "Enemy"],
  ["設立中", "Forming"],
  ["→{0}へ側方移送中", "→ lateral transfer to {0}"],
  ["捕{0#}", "P{0}"],
  ["監視役（捕虜 {0} 人）火力・CCV 半分", "Guard ({0} prisoners): FP and CCV halved"],
  ["負(止)", "W(off)"],
  ["負", "W"],
  ["負傷（ヒーローでこのターンは効果なし）", "Wounded (no effect this turn: Hero card)"],
  ["負傷: 火力½・移動射撃不可・CCV低下・潜入不可", "Wounded: FP ½, no moving fire, lower CCV, cannot infiltrate"],
  ["相手が前のターンに何もしなかったため、このターンはアクションか捨て札をしてください（§4.6）", "The opponent did nothing last turn, so this turn you must take an action or discard (§4.6)"],
  ["このターンは捨て札（狙撃・相手への地形配置を含む）をしたため、アクションはできません（§4.3・§14.1）", "You discarded this turn (including sniping and placing terrain on the opponent), so you cannot take an action (§4.3, §14.1)"],
  ["鉄条網があるグループは移動できません（移動カードで鉄条網を除去してください）", "A group with Wire cannot move (remove the Wire with a Movement card)"],
  ["側面射撃には「側面移動」カード（FLANK）が必要です（§17.1）", "Flanking needs a \"Flank\" Movement card (FLANK) (§17.1)"],
  ["照明弾は、このターンにほかの行動をしていないグループだけが置けます（§38.5）", "A Starshell can be placed only by a group that has taken no other action this turn (§38.5)"],
  ["照明弾発射: GROUP {0} とその周辺を、相手の次のターンの終わりまで照らします", "Starshell: GROUP {0} and the nearby groups are illuminated until the end of the opponent's next turn"],
  ["このグループはこのターン、すでに観測を試みています（観測できる敵グループは1つだけ §38.2）", "This group has already attempted observation this turn (only one enemy group can be observed §38.2)"],
  ["涸れ谷からは「相対射程5」「迫撃砲のため」「丘にいる目標」にのみ観測できます（§38.2）", "From a Gully, observation is possible only at relative range 5, for a Mortar, or of a target on a Hill (§38.2)"],
  ["包囲成立: GROUP {0} を包囲（後方 GROUP {1}・前方 GROUP {2}）", "Encirclement: GROUP {0} is encircled (rear GROUP {1}, front GROUP {2})"],
  ["平地は自分のグループに置いてください", "Place Open Ground on your own group"],
  ["移動中（最上が移動カード）のグループにのみ平地を置けます", "Open Ground can be placed only on a moving group (Movement card on top)"],
  ["鉄条網は相手のグループにのみ置けます", "Wire can be placed only on an opponent's group"],
  ["煙幕は自分のグループにのみ置けます", "Smoke can be placed only on your own group"],
  ["夜間に後退中の相手グループに地形カードを置くには、そのグループを観測している必要があります（§38.7）", "At night, placing a terrain card on a retrograding enemy group requires having observed that group (§38.7)"],
  ["捨て札の枚数制限により、このターンは相手に地形を置けません（§7.3・§4.3）", "Discard limit reached: you cannot place terrain on the opponent this turn (§7.3, §4.3)"],
  ["地形カードを拒否", "Refuse terrain card"],
  ["地形カードを配置", "Place terrain card"],
  ["鉄条網の除去には移動カードを選択してください", "Select a Movement card to remove the Wire"],
  ["移動中のグループの兵士は修理できません（§19.3）", "Soldiers of a moving group cannot repair (§19.3)"],
  ["負傷兵 {0} は修理を試みられませんでした（赤の RNC §33.4）", "Wounded soldier {0} could not attempt repair (red RNC §33.4)"],
  ["{0#}: #{1#} {2} の負傷の効果を止める", "{0}: suspend the wound effects of #{1} {2}"],
  ["ヒーローカードの使い方を番号で選んでください（§33.9）:", "Choose how to use the Hero card by number (§33.9):"],
  ["0: ピン状態の兵士の回復に使う", "0: rally a pinned soldier"],
  ["ヒーローカード: このプレイヤーターンの間、負傷の効果を止めます（§33.9）", "Hero card: wound effects are suspended for this player turn (§33.9)"],
  ["全回復: GROUP {0} のピン状態の兵士も回復しますか？（GROUP {1} も1アクションを使います）", "Rally All: also rally the pinned soldiers of GROUP {0}? (GROUP {1} also uses one action)"],
  ["全回復: GROUP {0} の {1} が回復しました", "Rally All: {1} of GROUP {0} rallied"],
  ["狙撃兵は発見・除去されたため、狙撃カードは使えません（§14.4）", "Your sniper was found and removed, so Sniper cards cannot be used (§14.4)"],
  ["捨て札の枚数制限により、このターンは狙撃できません（§14.1・§4.3）", "Discard limit reached: you cannot snipe this turn (§14.1, §4.3)"],
  ["夜間に後退中の相手グループを狙撃するには、そのグループを観測している必要があります（§38.7）", "At night, sniping a retrograding enemy group requires having observed that group (§38.7)"],
  ["このグループに侵入兵はいません", "This group has no infiltrators"],
  ["侵入状態を解く兵士の番号を入力してください（スペース区切り、空欄なら全員）", "Enter the numbers of the infiltrators that end infiltration (space-separated; blank for all)"],
  ["§20.56 {0}名の侵入状態を解きました", "§20.56 Ended the infiltration of {0} soldier(s)"],
  ["このグループ（と侵入先）に拾える兵器はありません", "There are no weapons this group (or its infiltrated group) can pick up"],
  ["拾う兵器を番号で選んでください", "Choose the weapon to pick up by number"],
  ["番号が正しくありません", "Invalid number"],
  ["クルー兵器は元の助手 {0} だけが所有できます（RNCなしで自動 §18.22）。所有させますか？", "Only the former assistant {0} can take the crew weapon (automatic, no RNC §18.22). Take it?"],
  ["兵器を拾えるピン状態でない兵士がいません", "No unpinned soldier can pick up a weapon"],
  ["兵器を拾う兵士を番号で選んでください", "Choose the soldier who picks up the weapon by number"],
  ["§18.2 {0} が {1} を所有しました（助手の自動所有）", "§18.2 {0} took {1} (assistant, automatic)"],
  ["§18.2 {0} が {1} を所有しました（黒のRNC）", "§18.2 {0} took {1} (black RNC)"],
  ["§18.2 赤のRNC — 兵器の所有に失敗しました（アクションは使いました）", "§18.2 Red RNC — failed to take the weapon (the action is used)"],
  ["設立中のグループは、地形カードを置くと設立が完了して兵士が入ります（§17.92）", "A forming group is completed, and its soldiers join, when a terrain card is placed on it (§17.92)"],
  ["受け取れる移送中の兵士がいません（移送を始めたターンには受け取れません §17.8）", "There are no transferring soldiers to receive (not in the turn the transfer began §17.8)"],
  ["§17.8 GROUP {0} が {1}名を受け取りました", "§17.8 GROUP {0} received {1} soldier(s)"],
  ["グループがありません", "No group"],
  ["GROUP {0} は今ターン既にアクション済みです", "GROUP {0} has already acted this turn"],
  ["GROUP {0} にピン状態の兵士がいるため移動カードを置けません", "GROUP {0} has a pinned soldier and cannot place a Movement card"],
  ["GROUP {0} は鉄条網があるため移動できません", "GROUP {0} has Wire and cannot move"],
  ["河川にいる GROUP {0} はグループ側方移送できません（§17.7）", "GROUP {0} in a Stream cannot make a group lateral transfer (§17.7)"],
  ["敵グループに侵入している GROUP {0} はグループ側方移送できません（§17.7）", "GROUP {0} is infiltrating an enemy group and cannot make a group lateral transfer (§17.7)"],
  ["GROUP {0} はすでにグループ側方移送の途中です", "GROUP {0} is already making a group lateral transfer"],
  ["移れる隣の位置がありません（§17.7）", "There is no adjacent position to move to (§17.7)"],
  ["グループ側方移送の先を番号で選んでください", "Choose the destination of the group lateral transfer by number"],
  ["§17.7 湿地のため、移動カード1枚で GROUP {0} への側方移送が成立します", "§17.7 Because of the Marsh, the lateral transfer to GROUP {0} completes with one Movement card"],
  ["§17.7 GROUP {0} へ側方移送を宣言しました。この横向きの移動カードの上に地形カードが置かれて認められると成立します", "§17.7 Declared a lateral transfer to GROUP {0}. It completes when a terrain card is placed and accepted on this sideways Movement card"],
  ["入れ替えには移動カードが2枚必要です（うち1枚は側面移動カード §17.7）", "A swap needs two Movement cards (one of them a Flank Movement card §17.7)"],
  ["入れ替えには側面移動カードが1枚必要です（§17.7）", "A swap needs one Flank Movement card (§17.7)"],
  ["§17.7 GROUP {0} と GROUP {1} の入れ替えを宣言しました。両方の横向きの移動カードの上に地形カードが置かれて認められると成立します", "§17.7 Declared a swap of GROUP {0} and GROUP {1}. It completes when terrain cards are placed and accepted on both sideways Movement cards"],
  ["相手の狙撃兵はすでに除去されています", "The opponent's sniper has already been removed"],
  ["直前の相手ターンに狙撃を受けていないため、狙撃兵チェックはできません（§14.4）", "You were not sniped in the opponent's last turn, so you cannot make a Sniper Check (§14.4)"],
  ["ピン状態でない兵士がいないグループは狙撃兵チェックができません", "A group without an unpinned soldier cannot make a Sniper Check"],
  ["狙撃兵チェック成功: 黒{0} > {1}。相手の狙撃カードは以後使えません", "Sniper Check succeeded: black {0} > {1}. The opponent's Sniper cards can no longer be used"],
  ["狙撃兵チェック失敗: {0}（狙撃のRNC {1} より大きい黒が必要）", "Sniper Check failed: {0} (a black RNC higher than the sniping RNC {1} is needed)"],
  ["移動カードを選んでください（移送する兵士1名につき1枚）", "Select Movement cards (one per soldier transferring)"],
  ["移送できる隣のグループ・空いた位置がありません", "There is no adjacent group or empty position to transfer to"],
  ["移送先を番号で選んでください", "Choose the transfer destination by number"],
  ["移送する兵士を番号で選んでください（スペース区切り、{0}名まで）", "Choose the soldiers to transfer by number (space-separated, up to {0})"],
  ["兵士が選ばれていません", "No soldier selected"],
  ["移動カードが足りません（兵士 {0} 名に移動カード {1} 枚が必要）", "Not enough Movement cards ({0} soldiers need {1} Movement cards)"],
  ["§17.9 GROUP {0} を設立中（{1}名 移送中）。新グループに地形カードを置くと設立が完了します", "§17.9 Forming GROUP {0} ({1} transferring). Placing a terrain card on the new group completes it"],
  ["§17.8 {0}名を GROUP {1} へ移送中。次のターン以降、「移送受け取り」で受け取れます", "§17.8 Transferring {0} soldier(s) to GROUP {1}. From the next turn they can be received with \"Receive Transfer\""],
  ["GROUP {0} が撃たれます。ヒーローカードで {1} を回復しますか？", "GROUP {0} is being fired on. Rally {1} with a Hero card?"],
  ["GROUP {0} が撃たれます。ヒーローカードで回復する兵士を番号で選んでください（使わない時はキャンセル）", "GROUP {0} is being fired on. Choose the soldier to rally with a Hero card by number (Cancel to not use it)"],
  ["{0} が再び負傷しました。ヒーローカードを使って戦死を防ぎますか？（§33.7）", "{0} was wounded again. Play a Hero card to prevent KIA? (§33.7)"],
  ["AI: {0} の再負傷にヒーローカードを使い、戦死を防ぎました（§33.7）", "AI: {0} was wounded again; a Hero card prevented KIA (§33.7)"],
  ["新しいデッキ: 負傷兵 {0} の耐久判定の前に、ヒーローカードで免除しますか？（§33.7）", "New deck: exempt wounded soldier {0} from the endurance check with a Hero card? (§33.7)"],
  ["§33.7 新しいデッキ: 負傷兵の耐久判定", "§33.7 New deck: endurance check for wounded soldiers"],
  ["{0} — ヒーローカードで免除", "{0} — exempted by a Hero card"],
  ["{0} — RNC {1} → 戦死", "{0} — RNC {1} → KIA"],
  ["{0} — RNC {1} → 無事", "{0} — RNC {1} → survives"],
  ["{0} が敗走しようとしています。降伏させて捕虜にしますか？（捕虜 5点・しなければ敗走 §32.12）", "{0} is about to rout. Take him prisoner instead? (prisoner = 5 VP; otherwise he routs §32.12)"],
  ["§32.12 {0} は敵の GROUP {1} に降伏し、捕虜になりました", "§32.12 {0} surrendered to enemy GROUP {1} and became a prisoner"],
  ["§32.22 捕虜 {0} 人が解放されました（捕獲側はその勝利点を失います）", "§32.22 {0} prisoner(s) released (the captor loses those Victory Points)"],
  ["捕虜を取りますか？（攻撃側の CCV −2。白兵戦に勝てば、敗れた兵は捕虜になる §32.11）", "Take prisoners? (attacker CCV −2. If you win the Close Combat, the loser becomes a prisoner §32.11)"],
  ["捕虜の監視役を選択（番号）§32.2:", "Choose the guard for the prisoner (number) §32.2:"],
  ["新しい監視役を選択（番号）:", "Choose the new guard (number):"],
  ["このグループには捕虜がいません", "This group has no prisoners"],
  ["監視役の交代は、このターンにほかの行動をしていないグループだけができます（§32.2）", "Only a group that has taken no other action this turn can change its guard (§32.2)"],
  ["新しい監視役にできる兵士がいません（ピン状態・補助乗員は不可）", "No soldier can become the new guard (not pinned, not an assistant crewman)"],
  ["捕虜を取るグループを選択（番号）:", "Choose the group that takes the prisoner (number):"],
  ["{0}（捕虜）", "{0} (prisoner)"],
  ["監視役交代", "Change Guard"],
  ["地雷原は拒否できません。", "A Minefield cannot be refused."],
  ["鉄条網は拒否できません。", "Wire cannot be refused."],
  ["横移動中に拒否すると、その移動カードは捨て札になります。", "If you refuse during a sideways move, that Movement card is discarded."],
  ["一番近い敵グループとの相対距離が0より小さくなるため、後退できません（§5.51）", "Cannot retreat: the relative range to the nearest enemy group would go below 0 (§5.51)"],
  ["距離チットがマイナスになる後退には、赤いRNCの移動カードが必要です（§5.51）", "A retreat that takes the range chit below zero needs a Movement card with a red RNC (§5.51)"],
  ["侵入兵は射撃に参加するかを選べます（§20.531）。参加しない侵入兵の番号を入力してください（スペース区切り、空欄なら全員参加）", "Infiltrators may choose whether to join the fire (§20.531). Enter the numbers of infiltrators that do not join (space-separated; blank for all to join)"],
  ["参加すると、射撃のあと侵入状態でなくなります", "If they join, they stop infiltrating after the fire"],
  ["火炎放射器をこの攻撃に参加させますか？（キャンセル: 参加させない §22.2）", "Include the flamethrower in this attack? (Cancel: do not include §22.2)"],
  ["トーチカと、その背後（距離チット6）にいるグループは互いに射撃できません（§23.7）", "A Pillbox and a group behind it (range chit 6) cannot fire at each other (§23.7)"],
  ["ヒーローカードで火力が上がる兵士がいません", "No soldier's firepower can be raised by a Hero card"],
  ["ヒーローカードで火力を上げる兵士を番号で選んでください", "Choose the soldier whose firepower the Hero card raises by number"],
  ["射撃 {0}→{1} 距離{2} 基礎射撃力{3}", "Fire {0}→{1} range {2} base Fire Strength {3}"],
  ["グループ火力{0}（必要{1}）", "Group firepower {0} (needed {1})"],
  ["ヒーロー: {0}（火力 +{1}）", "Hero: {0} (firepower +{1})"],
  ["移動中のグループは迫撃砲を撃てません（§12.12）", "A moving group cannot fire a Mortar (§12.12)"],
  ["目標が壁: 火力 -1", "Target behind Wall: FP -1"],
  ["目標が煙幕: -1", "Target in Smoke: -1"],
  ["監視役: -1", "Guard: -1"],
  ["負傷: -1", "Wounded: -1"],
  ["夜間: -1", "Night: -1"],
  ["迫撃砲 {0}→{1} 距離{2}", "Mortar {0}→{1} range {2}"],
  ["GROUP {0} クルー指定", "GROUP {0} crew assignment"],
  ["変更: {0}（1回のアクションで変更できるのは1つです）", "Change: {0} (only one change per action)"],
  ["{0} の助手にする兵士を押してください", "Click the soldier to become {0}'s assistant"],
  ["クルー兵器を持つ兵士（黄色の枠）を押して、次に助手を押してください。組んでいるクルーは「解除」で解けます", "Click a soldier with a crew weapon (yellow frame), then click the assistant. An existing crew can be dissolved with \"Dissolve\""],
  ["主 → 助手 #{0}", "Owner → assistant #{0}"],
  ["助手（#{0} の）", "Assistant (of #{0})"],
  ["クルー兵器（助手なし）", "Crew weapon (no assistant)"],
  ["解除", "Dissolve"],
  ["解除不可（ピン）", "Cannot dissolve (pinned)"],
  ["{0} のクルーを解除", "Dissolve {0}'s crew"],
  ["{0} の助手を {1} に", "Make {1} the assistant of {0}"],
  ["決定（1アクション）", "Confirm (1 action)"],
  ["やり直す", "Reset"],
  ["やめる", "Cancel"],
  ["§15.51 コミッサール {0} を一番大きなグループ GROUP {1} に移しました", "§15.51 Moved Commissar {0} to the largest group, GROUP {1}"],
  ["コミッサール処刑: {0}（GROUP {1} の位置 {2}）", "Commissar execution: {0} (GROUP {1}, position {2})"],
  ["移動カード {0}枚 +{1}", "Movement cards {0} +{1}"],
  ["このターンに射撃を受けた +1", "Fired on this turn +1"],
  ["直前のターンに射撃した +1", "Fired in its last turn +1"],
  ["AI: 平地配置（地雷原から脱出できず）", "AI: placed Open Ground (cannot leave the Minefield)"],
  ["AI: 平地として配置", "AI: placed as Open Ground"],
  ["AI: 負傷兵 {0} は修理を試みられない（赤の RNC）", "AI: wounded soldier {0} cannot attempt repair (red RNC)"],
  ["AI: 狙撃兵チェック {0}（{1} / 狙撃のRNC {2}） — あなたの狙撃カードは以後使えません", "AI: Sniper Check {0} ({1} / sniping RNC {2}) — your Sniper cards can no longer be used"],
  ["AI: 狙撃兵チェック {0}（{1} / 狙撃のRNC {2}）", "AI: Sniper Check {0} ({1} / sniping RNC {2})"],
  ["AI: 兵器を拾う — {0} → {1} 成功", "AI: pick up weapon — {0} → {1} succeeded"],
  ["AI: 兵器を拾う — {0} → {1} 失敗（赤のRNC）", "AI: pick up weapon — {0} → {1} failed (red RNC)"],
  ["AI: 個人移送 — {0} を GROUP {1} へ", "AI: individual transfer — {0} to GROUP {1}"],
  ["AI: 移送の受け取り — GROUP {0} が {1}名を受け取り", "AI: receive transfer — GROUP {0} receives {1}"],
  ["成功", "Succeeded"],
  ["結果", "Result"], ["盤面と出来事", "Board and events"], ["詳しい記録", "Detailed log"], ["前へ", "Prev"], ["次へ", "Next"], ["相対距離", "Relative range"], ["消滅", "Eliminated"], ["なし", "none"], ["侵入", "Infiltrating"], ["無事", "OK"], ["ピン", "Pinned"],
  ["投了", "Resign"], ["ゲーム終了", "Game over"], ["レポートを保存", "Save report"], ["閉じる", "Close"],
  ["投了しますか？（AI の勝ちとしてゲームを終わり、ここまでのレポートを保存できます）", "Resign? (The game ends as an AI victory, and you can save the report so far)"],
  ["負けを認めてゲームを終わり、ここまでのレポートを保存できる", "Concede the game and save the report so far"],
  ["勝敗・損害・行動の回数・手番ごとの出来事のレポートを、このパソコンに保存できます。", "You can save a report of the result, casualties, action counts and turn-by-turn events to this computer."],
  ["{0} の投了（手番 {1}）— {2} の勝利", "{0} resigned (turn {1}) — {2} wins"],
  ["対戦レポート", "Game Report"], ["行動の回数", "Action counts"], ["手番ごとの出来事", "Events by turn"], ["手番", "Turn"],
  ["シナリオ", "Scenario"], ["国", "Nation"], ["役割", "Role"], ["攻撃側", "Attacker"], ["防御側", "Defender"],
  ["AIの性格・作戦", "AI personality / strategy"], ["兵の数", "Soldiers"], ["戦死", "KIA"], ["敗走", "Routed"],
  ["捕虜になった", "Taken prisoner"], ["生存（うち負傷）", "Alive (wounded)"], ["手番の数", "Turns played"],
  ["昼間", "Day"], ["夜間", "Night"], ["攻撃的", "Aggressive"], ["バランス", "Balanced"], ["防御的", "Defensive"], ["射撃", "Fire"],
  ["AI: 爆薬", "AI: demolition charge"],
  ["AI作戦: {0}（{1}）", "AI strategy: {0} ({1})"], ["AI作戦: {0}", "AI strategy: {0}"],
  ["敵の作戦", "Enemy strategy"],
  ["人海戦術", "Human wave"], ["小分け", "Small groups"], ["火力と機動", "Fire and maneuver"],
  ["AI: 監視役交代 — GROUP {0} の新しい監視役は {1}（§32.2）", "AI: guard change — the new guard of GROUP {0} is {1} (§32.2)"],
  ["AI: ヒーローカードで {0} の負傷の効果を止める（§33.9）", "AI: a Hero card suspends the wound effects of {0} (§33.9)"],
  ["AI: グループ側方移送 — GROUP {0} → {1} の位置へ（§17.7）", "AI: group lateral transfer — GROUP {0} → position {1} (§17.7)"],
  ["AI: 侵入解除 — GROUP {0} の侵入兵 {1}名（CCV 平均 {2}・{3}・§20.56）", "AI: ends infiltration — {1} infiltrator(s) of GROUP {0} (average CCV {2}, rank {3}, §20.56)"],
  ["低", "low"], ["中", "mid"], ["高", "high"],
  ["＋", "+"],
  ["対戦車砲", "Anti-tank gun"],
  ["{0} はピン状態になりました。ヒーローカードで回復して、もう一度{1}を試みますか？（§10.43）", "{0} was pinned. Rally with a Hero card and try {1} again? (§10.43)"],
  ["トーチカにいるグループからは侵入できません（§23.5）", "A group in a Pillbox cannot infiltrate (§23.5)"],
  ["湿地からは、移動カードが2枚のせられるまで侵入できません（§20.24）", "Cannot infiltrate from a Marsh until two Movement cards are on it (§20.24)"],
  ["ピン状態でない兵士がいません（監視役・負傷兵は潜入できません）", "No unpinned soldiers (guards and wounded soldiers cannot infiltrate)"],
  ["攻撃側が侵入を受けている", "Attacker is being infiltrated"],
  ["§20.74 {0} が CC で倒した {1} の兵器「{2}」を捕獲しますか？", "§20.74 Capture the weapon \"{2}\" of {1}, whom {0} defeated in CC?"],
  ["（キャンセル: プレイから除去）", "(Cancel: remove from play)"],
  ["CCV を下げる防御側の兵士を番号で選んでください（隠ぺいカード §20.621）", "Choose the defending soldier whose CCV is lowered by number (Concealment card §20.621)"],
  ["CCV を下げる攻撃側の兵士を番号で選んでください（隠ぺいカード §20.621）", "Choose the attacking soldier whose CCV is lowered by number (Concealment card §20.621)"],
  ["自動", "Auto"],
  ["河川（移動カードが必要）", "Stream (Movement card needed)"],
  ["移動カード・渡河成功（RNC黒）", "Movement card, crossing succeeded (black RNC)"],
  ["移動カード・渡河失敗（RNC赤）", "Movement card, crossing failed (red RNC)"],
  ["渡河カード（渡河成功）", "Ford card (crossing succeeded)"],
  ["モラルチェック（ヒーローで再試行）", "Morale check (retry with Hero)"],
  ["CC参加", "Joins CC"],
  ["森林からは迫撃砲を撃てません", "A Mortar cannot fire from Woods"],
  ["戦車: 使えません", "Tank: not available"],
  ["対戦車砲: 使えません", "Anti-tank gun: not available"],
  ["バズーカ: 使えません", "Bazooka: not available"],
  ["火炎放射器: 使えません", "Flamethrower: not available"],
  // 撃たれる時の予告・§20.53/§20.55 の後退
  ["敵の GROUP {0} が あなたの GROUP {1} を射撃します", "Enemy GROUP {0} is firing at your GROUP {1}"],
  ["敵の GROUP {0} が迫撃砲で あなたの GROUP {1} を撃ちます", "Enemy GROUP {0} is firing its mortar at your GROUP {1}"],
  ["攻撃の火力 {0#}（射撃カード {1#}・攻撃側の地形 {2#}・防御側の地形 {3#}）", "Attack strength {0} (Fire card {1}, attacker's terrain {2}, defender's terrain {3})"],
  ["攻撃の火力 {0#}（射撃カード {1#}・攻撃側の地形 {2#}・防御側の地形 {3#}・日本軍 -1）", "Attack strength {0} (Fire card {1}, attacker's terrain {2}, defender's terrain {3}, Japanese -1)"],
  ["射撃カードの火力 {0#} は、移動中・夜間のため {1#}", "Fire card strength {0} becomes {1} (moving / night)"],
  ["距離 {0#}", "Range {0}"],
  ["隠蔽カードを使うと、その数字だけ火力が下がります", "A Concealment card lowers the attack strength by its number"],
  ["隠蔽カード1枚で命中の数字が1ランク下がります", "Each Concealment card lowers the hit number by one rank"],
  ["侵入されたグループが相対距離5より下がっているので、白兵戦はできません（§20.55）", "The infiltrated group has fallen back below relative range 5, so close combat is not possible (§20.55)"],
  ["GROUP {0} が相対距離3まで下がったので、敵の侵入兵 {1#}名は侵入状態でなくなりました（§20.53）", "GROUP {0} fell back to relative range 3, so {1} enemy infiltrator(s) are no longer infiltrating (§20.53)"],
  ["GROUP {0} が相対距離4で地形カードを置いたので、敵の侵入兵 {1#}名は侵入状態でなくなりました（§20.53）", "GROUP {0} played a terrain card at relative range 4, so {1} enemy infiltrator(s) are no longer infiltrating (§20.53)"],
  ["AI: 後退 — GROUP {0}（白兵戦を避ける・§20.55）", "AI: falls back — GROUP {0} (avoiding close combat, §20.55)"],
  ["AI: GROUP {0} が相対距離3まで下がったので、侵入兵 {1#}名は侵入状態でなくなりました（§20.53）", "AI: GROUP {0} fell back to relative range 3, so {1} infiltrator(s) are no longer infiltrating (§20.53)"],
  ["AI: GROUP {0} が相対距離4で地形カードを置いたので、侵入兵 {1#}名は侵入状態でなくなりました（§20.53）", "AI: GROUP {0} played a terrain card at relative range 4, so {1} infiltrator(s) are no longer infiltrating (§20.53)"],
  // §33.6 負傷兵の兵器（主兵器と爆薬の両方は持てない）
  ["負傷した {0} は、主兵器と爆薬の両方は持てません（§33.6）。「OK」で爆薬を捨てて主兵器を残します。「キャンセル」で主兵器を捨てて爆薬を残します。", "Wounded {0} cannot carry both a primary weapon and a Demolition Charge (§33.6). OK: drop the Demolition Charge and keep the primary weapon. Cancel: drop the primary weapon and keep the Demolition Charge."],
  ["AI: 負傷した {0} は爆薬を捨てました（§33.6）", "AI: wounded {0} dropped the Demolition Charge (§33.6)"],
  ["AI: 負傷した {0} は主兵器を捨てて爆薬を残しました（§33.6）", "AI: wounded {0} dropped the primary weapon and kept the Demolition Charge (§33.6)"],
  ["爆薬を持てる兵士がいません（§21.1 小銃・突撃銃・カービン・BAR・短機関銃か非武装で、爆薬を持っていない兵士。負傷兵は主兵器と両方は持てない §33.6）", "No soldier can carry the Demolition Charge (§21.1: unarmed, or armed with a rifle, assault rifle, carbine, BAR or machine pistol, and not already carrying one; a wounded man cannot carry it with a primary weapon §33.6)"],
  // AFV とシナリオE（2026-11-06）
  ["ピン状態でない指揮官（SL・ASL）か AFV がいるグループにのみ煙幕を置けます", "Smoke can be placed only on a group with an unpinned leader (SL/ASL) or AFV"],
  ["{0} が回復しました（回復の強さ {1}）", "{0} rallied (Rally strength {1})"],
  ["{0} はピンのまま（回復の強さ {1}/3。次の回復カードと合わせられます §28.42）", "{0} stays pinned (Rally {1}/3; later Rally cards add to it §28.42)"],
  ["主砲が使えなくなった: {0} — {1}", "Main gun out of action: {0} — {1}"],
  ["AI: {0} の主砲が使えなくなった", "AI: {0}'s main gun is out of action"],
  ["AI: {0} 回復", "AI: {0} rallied"],
  ["AI: {0} に回復を積む（{1}/3）", "AI: Rally added to {0} ({1}/3)"],
  ["シナリオ{0} 勝利！ — {1}（GROUP {2}）", "Scenario {0} victory! — {1} (GROUP {2})"],
  ["敵 {0} に発見された ・ 夜間半減あり", "Spotted by enemy {0} · Fire strength halved"],
  ["味方 {0} が発見 ・ 夜間半減あり", "Spotted by friendly {0} · Fire strength halved"],
  ["敵 {0} に発見された", "Spotted by enemy {0}"],
  ["味方 {0} が発見", "Spotted by friendly {0}"],
  ["照明弾で照らされている ・ 夜間半減なし", "Lit by a starshell · No night fire penalty"],
  ["残り{0#}ターン", "{0} turns left"],
  ["カードの射撃力 {0#}", "Printed fire strength {0}"],
  ["隠蔽前の火力 {0#}", "Fire strength before concealment {0}"],
  ["AI: 射撃取り消し {0}→{1}", "AI: cancelled fire {0}→{1}"],
  ["隠蔽修正 {0#}、最終火力 {1#}。射撃を判定しますか？（キャンセルでも射撃カードと行動を消費）", "Concealment modifier {0}, final Fire Strength {1}. Resolve the attack? Cancel still spends the Fire cards and the action."],
  ["涸れ谷からの通常射撃には相対距離5が必要です（§8.2）", "Regular fire from a gully requires Relative Range 5 (§8.2)"],
  ["最終火力 {0#}", "Final fire strength {0}"],
  ["兵士ごとの修正は判定結果に表示", "Modifiers for individual soldiers appear in the results"],
  ["AI: 索敵成功 → あなたの GROUP {0} を敵 GROUP {1} が発見（夜間半減あり）", "AI: Enemy GROUP {1} spotted your GROUP {0} (fire strength still halved at night)"],
  ["AI: 照明弾 → あなたの GROUP {0} と周辺（索敵不要・夜間半減なし）", "AI: Starshell lights your GROUP {0} and nearby groups (no scouting needed or night fire penalty)"],
  ["照明弾発射: GROUP {0} と周辺（索敵不要・夜間半減なし）", "Starshell lights GROUP {0} and nearby groups (no scouting needed or night fire penalty)"],
  ["GROUP {0} が GROUP {1} を発見。夜間半減あり。", "GROUP {0} spotted GROUP {1}. Fire strength is still halved at night."],
  ["射撃カード {0#} → {1#}（{2}）", "Fire cards {0} → {1} ({2})"],
  // 行動ログ（どのグループに何をしたか。2026-12-15）
  ["行動: {0} → GROUP {1}（{2}）", "Action: {0} → GROUP {1} ({2})"],
  ["行動: {0} → 「{1}」→ 敵の GROUP {2}", "Action: {0}: {1} → enemy GROUP {2}"],
  ["行動: {0} → 「{1}」→ GROUP {2}", "Action: {0}: {1} → GROUP {2}"],
  ["行動: {0} → GROUP {1} → 敵の GROUP {2}", "Action: {0} → GROUP {1} → enemy GROUP {2}"],
  ["行動: {0} → GROUP {1} → GROUP {2}", "Action: {0} → GROUP {1} → GROUP {2}"],
  ["行動: {0} → 敵の GROUP {1}", "Action: {0} → enemy GROUP {1}"],
  ["行動: {0} → GROUP {1}", "Action: {0} → GROUP {1}"],
  ["行動: {0}", "Action: {0}"],
  // オンライン対戦で相手に見せる行動の知らせ（uf_data.js・uf_actions.js・uf_phases_ui.js の publishAction）
  ["GROUP {0} が{1}（距離 {2}）", "GROUP {0}: {1} (range {2})"],
  ["地形配置 → あなたの GROUP {0} に「{1}」", "Terrain → your GROUP {0}: {1}"],
  ["地形配置 → GROUP {0} に「{1}」", "Terrain → GROUP {0}: {1}"],
  ["平地として配置 → GROUP {0}", "Placed as Open Ground → GROUP {0}"],
  ["GROUP {0} の負傷兵にヒーローカードを使用", "GROUP {0}: Hero card used on a wounded soldier"],
  ["GROUP {0} — {1} のピンを解除", "GROUP {0} — {1} rallied"],
  ["{0} — 全回復", "{0} — Rally All"],
];
// 行動ログの向き・地形の名前
Object.assign(LANG_EXACT, { '前進': 'Advance', '横移動': 'Sideways', '後退': 'Retreat', '森林': 'Woods', '繁み': 'Brush' });
const scenarioTitles = window.UF_I18N?.scenarioTitles || {};
for (const [ja, en, it] of Object.values(scenarioTitles)) {
  LANG_EXACT[ja] = en;
  window.UF_I18N.it[en] = it;
}
for (const [ja, en, it] of window.UF_I18N?.scenarioUI || []) {
  LANG_PATTERNS_SRC.push([ja, en]);
  window.UF_I18N.it[en] = it;
}
const LANG_PATTERNS = [];
LANG_PATTERNS_SRC.forEach(([ja, en]) => {
  if (!/\{\d+#?\}/.test(ja)) { LANG_EXACT[ja] = en; return; }
  const keys = [];
  const body = ja.split(/(\{\d+#?\})/).map(part => {
    const m = part.match(/^\{(\d+)(#?)\}$/);
    if (m) { keys.push(+m[1]); return m[2] ? '([-+]?\\d+)' : '([\\s\\S]+?)'; }
    return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('');
  LANG_PATTERNS.push({ re: new RegExp('^' + body + '$'), keys, en, lit: ja.replace(/\{\d+#?\}/g, '').length });
});
LANG_PATTERNS.sort((a, b) => b.lit - a.lit); // 決まった文字の多い（具体的な）型から先に試す
// 文の型に当てはまれば英語にする（当てはまらなければ null）
// 英語の文をいまの言語へ（イタリア語は uf_i18n.js の表。2026-11-08）
const LANGS = ['ja', 'en', 'it'];
const langX = en => {
  if(LANG === 'it'){ const d = window.UF_I18N && window.UF_I18N.it; if(d && d[en] !== undefined) return d[en]; }
  return en;
};
function langMatchPattern(core){
  for (const p of LANG_PATTERNS) {
    const m = core.match(p.re);
    if (!m) continue;
    let out = langX(p.en);
    p.keys.forEach((k, i) => { out = out.split('{' + k + '}').join(langTranslate(m[i + 1])); });
    return out;
  }
  return null;
}

const LANG_JP = /[぀-ヿ一-鿿！-｠　-〿]/;
const LANG_TERM_RE = new RegExp(
  Object.keys(LANG_TERMS).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
const langCache = new Map();

const scenarioNations = {
  US: ['アメリカ', 'USA', 'Stati Uniti'],
  GE: ['ドイツ', 'Germany', 'Germania'],
  RUS: ['ソ連', 'Soviet Union', 'Unione Sovietica'],
  JAP: ['日本', 'Japan', 'Giappone'],
  UK: ['イギリス', 'Britain', 'Gran Bretagna'],
  ITA: ['イタリア', 'Italy', 'Italia'],
  FRA: ['フランス', 'France', 'Francia'],
  FIN: ['フィンランド', 'Finland', 'Finlandia'],
};

// セーブとシナリオの定義には元の名前を残す。画面には翻訳切り替え用の日本語原文を渡す。
function scenarioNameForDisplay(name, { includeMatchup = true } = {}) {
  const matchup = /^(.*) ([A-Z]+) vs ([A-Z]+)( JUNGLE RULES)?$/.exec(name);
  const title = matchup?.[1] ?? name;
  if (!Object.hasOwn(scenarioTitles, title)) return name;
  const [ja, en, it] = scenarioTitles[title];
  if (!matchup || !includeMatchup) return ja;
  const [, , attacker, defender, jungle] = matchup;
  const attack = scenarioNations[attacker];
  const defense = scenarioNations[defender];
  if (!attack || !defense) return ja;
  const label = `${ja}（${attack[0]}対${defense[0]}${jungle ? '・ジャングル戦ルール' : ''}）`;
  const english = `${en} (${attack[1]} vs ${defense[1]}${jungle ? ', jungle rules' : ''})`;
  LANG_EXACT[label] = english;
  window.UF_I18N.it[english] = `${it} (${attack[2]} contro ${defense[2]}${jungle ? ', regole della giungla' : ''})`;
  return label;
}

// 日本語の文字列を英語にする
function langTranslate(s){
  if(!LANG_JP.test(s)) return s;
  if(langCache.has(s)) return langCache.get(s);
  const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
  const core = s.trim();
  let out, pm;
  if(core.indexOf('\n') >= 0){
    // 複数行のメッセージは 1行ずつ訳す
    out = core.split('\n').map(l => langTranslate(l)).join('\n');
  } else if(LANG_EXACT[core] !== undefined){
    out = langX(LANG_EXACT[core]);
  } else if((pm = langMatchPattern(core)) !== null){
    out = pm;
  } else if((pm = core.match(/^([A-X]\d?:?)\s+(.+)$/)) && LANG_EXACT[pm[2]] !== undefined){
    out = pm[1] + ' ' + langX(LANG_EXACT[pm[2]]);
  } else {
    // 語句を置き換え、英単語どうしや数字と続くところに空白を入れる
    out = '';
    let last = 0, m, prevTerm = false;
    LANG_TERM_RE.lastIndex = 0;
    while((m = LANG_TERM_RE.exec(core))){
      const raw = core.slice(last, m.index);
      if(raw){
        if(prevTerm && /[A-Za-z0-9À-ÿ)]$/.test(out) && /^[A-Za-z0-9À-ÿ]/.test(raw)) out += ' ';
        out += raw;
      }
      const en = langX(LANG_TERMS[m[0]]);
      if(/[A-Za-z0-9À-ÿ)\]]$/.test(out) && /^[A-Za-z0-9À-ÿ(]/.test(en)) out += ' ';
      out += en;
      last = m.index + m[0].length;
      prevTerm = true;
    }
    const rest = core.slice(last);
    if(rest && prevTerm && /[A-Za-z0-9À-ÿ)]$/.test(out) && /^[A-Za-z0-9À-ÿ]/.test(rest)) out += ' ';
    out += rest;
    out = out.replace(/ {2,}/g, ' ').replace(/ ([,.:;)\]?!])/g, '$1').replace(/\( /g, '(').trim();
  }
  out = lead + out + trail;
  langCache.set(s, out);
  return out;
}

let LANG = 'ja';
try {
  const q = new URLSearchParams(location.search).get('lang');
  if(LANGS.includes(q)){ LANG = q; localStorage.setItem('ufLang', q); }
  else if(LANGS.includes(localStorage.getItem('ufLang'))) LANG = localStorage.getItem('ufLang');
} catch(e){}

// 文字ごとに元の日本語と英語を覚えておき、切り替えで戻せるようにする
const langText = new WeakMap(), langAttributes = new WeakMap();
const customScenarioTitles = new WeakMap();
const customScenarioNameMarker = '\ue000';

function setCustomScenarioTitle(element, source, name) {
  const text = document.createTextNode('');
  const custom = { source, name };
  customScenarioTitles.set(text, custom);
  applyCustomScenarioTitle(text, custom, LANG);
  element.replaceChildren(text);
}

function applyCustomScenarioTitle(node, { source, name }, lang) {
  const translated = lang === 'ja' ? source : langTranslate(source);
  const value = translated.replace(customScenarioNameMarker, () => name);
  if (node.nodeValue !== value) node.nodeValue = value;
}

const localizableAttributes = ['title', 'aria-label', 'placeholder', 'alt'];
let langApplying = false;
function langApplyText(node){
  if(node.parentNode && node.parentNode.classList && node.parentNode.classList.contains('lang-btn')) return; // 切り替えボタン自身は訳さない
  const custom = customScenarioTitles.get(node);
  if (custom) return applyCustomScenarioTitle(node, custom, LANG);
  const v = node.nodeValue;
  const rec = langText.get(node);
  if(rec && ((rec.lang === LANG && v === rec.en) || (v === rec.ja && LANG === 'ja'))) return;
  if(!LANG_JP.test(v)){ if(rec) langText.delete(node); return; }
  const r = { ja: v, en: langTranslate(v), lang: LANG };
  langText.set(node, r);
  if(LANG !== 'ja' && r.en !== v) node.nodeValue = r.en;
}
// 画面の文字を、訳す前の日本語で返す（記録を日本語で残すため）
function langSourceText(el){
  let out = '';
  for(const n of el.childNodes){
    if(n.nodeType === 3){
      const r = langText.get(n);
      out += r && LANG !== 'ja' && n.nodeValue === r.en ? r.ja : n.nodeValue;
    } else if(n.nodeType === 1) out += langSourceText(n);
  }
  return out;
}
function langApplyAttribute(el, name){
  const value = el.getAttribute(name);
  if(value == null) return;
  let records = langAttributes.get(el);
  const record = records?.get(name);
  if(record && ((record.lang === LANG && value === record.en) || (value === record.ja && LANG === 'ja'))) return;
  if(!LANG_JP.test(value)){ records?.delete(name); return; }
  const translated = langTranslate(value);
  if(!records){ records = new Map(); langAttributes.set(el, records); }
  records.set(name, { ja: value, en: translated, lang: LANG });
  if(LANG !== 'ja' && translated !== value) el.setAttribute(name, translated);
}
function langWalk(root, fn){
  if(root.nodeType === 3){ fn.text(root); return; }
  if(root.nodeType !== 1) return;
  if(root.tagName === 'SCRIPT' || root.tagName === 'STYLE' || root.classList.contains('lang-btn')) return;
  for(const name of localizableAttributes) {
    if(root.hasAttribute(name)) fn.attribute(root, name);
  }
  for(const c of root.childNodes) langWalk(c, fn);
}
function langApplyAll(){
  langApplying = true;
  langWalk(document.body, { text: langApplyText, attribute: langApplyAttribute });
  langApplying = false;
}
function langRestoreAll(){
  langWalk(document.body, {
    text: n => {
      const custom = customScenarioTitles.get(n);
      if (custom) return applyCustomScenarioTitle(n, custom, 'ja');
      const r = langText.get(n);
      if(r && n.nodeValue === r.en) n.nodeValue = r.ja;
    },
    attribute: (el, name) => {
      const record = langAttributes.get(el)?.get(name);
      if(record && el.getAttribute(name) === record.en) el.setAttribute(name, record.ja);
    },
  });
}
const langObserver = new MutationObserver(muts => {
  if(LANG === 'ja' || langApplying) return;
  langApplying = true;
  for(const m of muts){
    if(m.type === 'characterData') langApplyText(m.target);
    else if(m.type === 'attributes') langApplyAttribute(m.target, m.attributeName);
    else m.addedNodes.forEach(n => langWalk(n, { text: langApplyText, attribute: langApplyAttribute }));
  }
  langApplying = false;
});

function setLang(lang){
  if(!LANGS.includes(lang)) lang = 'ja';
  if(LANG !== 'ja' && LANG !== lang){ langObserver.disconnect(); langRestoreAll(); } // 別の言語へ移るときは、いったん日本語に戻す
  LANG = lang;
  langCache.clear();
  try { localStorage.setItem('ufLang', lang); } catch(e){}
  document.documentElement.lang = lang;
  if(lang !== 'ja'){
    langApplyAll();
    langObserver.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: localizableAttributes });
  } else {
    langObserver.disconnect();
    langRestoreAll();
  }
  // 切り替えボタン（各画面にある）: 押すと次の言語へ（日本語 → English → Italiano → 日本語）。ボタンには次の言語を出す
  document.querySelectorAll('.lang-btn').forEach(b => { b.textContent = { ja: '🌐 English', en: '🌐 Italiano', it: '🌐 日本語' }[lang]; });
}
function toggleLang(){ setLang({ ja: 'en', en: 'it', it: 'ja' }[LANG] || 'ja'); }

// アラート・確認・入力のダイアログ
{
  const a = window.alert.bind(window), c = window.confirm.bind(window), p = window.prompt.bind(window);
  window.alert = msg => a(LANG !== 'ja' ? langTranslate(String(msg)) : msg);
  window.confirm = msg => c(LANG !== 'ja' ? langTranslate(String(msg)) : msg);
  window.prompt = (msg, def) => p(LANG !== 'ja' ? langTranslate(String(msg)) : msg, def);
}

document.addEventListener('DOMContentLoaded', () => setLang(LANG));

// カウンター: 言語ごとに別の行で数える。言語が決まってから1回だけ送る
window.goatcounter = window.goatcounter || {};
window.goatcounter.no_onload = true;
let langCounted = false;
function langCount(){
  if(langCounted) return;
  langCounted = true;
  let tries = 0;
  (function send(){
    const g = window.goatcounter;
    if(g && g.count) g.count({ path: decodeURI(location.pathname).replace(/index\.html$/, '') + '?lang=' + LANG });
    else if(tries++ < 40) setTimeout(send, 500);
  })();
}
// 言語の切り替え以外を最初に押した時点の言語で数える
document.addEventListener('click', e => { if(!(e.target.closest && e.target.closest('.lang-btn'))) langCount(); }, true);
