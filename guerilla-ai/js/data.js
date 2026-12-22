// ゲリラ（アバロンヒル）カードのデータ / Guerilla (Avalon Hill) card data
// 画像は GuerillaAH.vmod の images/ から写したもの。 Images are copied from GuerillaAH.vmod images/.
// 数値はカードの絵から読み取った。 Values were read from the card images.
'use strict';
var GUDATA = (function () {
  const cards = [];
  const add = o => { o.id = cards.length; cards.push(o); };

  // ユニット：画像の上半分が政府軍（緑の四角）、下半分が反政府軍（茶の丸）
  // Units: top half = Government (green square), bottom half = Rebel (brown circle)
  const UNITS = [[1,1],[1,2],[2,1],[2,2],[2,3],[3,2],[3,3],[3,4],[4,3],[4,4],[4,5],[5,4],[5,5],[5,6],[6,5],[6,6],[6,7],[7,6],[7,7]];
  for (const [g, r] of UNITS) for (let k = 1; k <= 3; k++)
    add({ k: 'unit', vname: `${g}-${r} (${k})`, img: `${g}-${r}35.png`, s: { G: g, R: r },
      n: { ja: `兵（政${g}／反${r}）`, en: `Infantry G${g}/R${r}` } });

  // リーダー：[政府の指揮値, 政府の修正, 反政府の指揮値, 反政府の修正, 日本語名]
  // Leaders: [Gov command, Gov modifier, Rebel command, Rebel modifier, Japanese name]
  const LEAD = {
    Alvarez: [3, 2, 3, 1, 'アルバレス'], Carrillo: [3, 1, 3, 0, 'カリージョ'], Diaz: [2, 1, 2, 0, 'ディアス'],
    Dominguez: [2, -1, 2, 0, 'ドミンゲス'], Garcia: [2, 2, 2, 3, 'ガルシア'], Gomez: [3, 3, 2, -1, 'ゴメス'],
    Gonzalez: [2, -1, 3, 3, 'ゴンサレス'], Ibarra: [2, 3, 2, 2, 'イバラ'], Iglesias: [3, -1, 3, 0, 'イグレシアス'],
    Jimenez: [3, 3, 3, 2, 'ヒメネス'], Lopez: [2, 2, 2, 1, 'ロペス'], Navarro: [3, 0, 3, -1, 'ナバロ'],
    Nunez: [3, 2, 3, 3, 'ヌニェス'], Oritz: [2, 0, 2, -1, 'オルティス'], Ortega: [2, 1, 2, 2, 'オルテガ'],
    Perez: [2, 3, 3, -1, 'ペレス'], Rodriguez: [3, 0, 3, 1, 'ロドリゲス'], Ruiz: [3, 1, 3, 2, 'ルイス'],
    Torres: [2, 0, 2, 1, 'トーレス'], Velasquez: [3, -1, 2, 3, 'ベラスケス'],
  };
  const LORDER = ['Alvarez','Carrillo','Diaz','Dominguez','Garcia','Gomez','Gonzalez','Ibarra','Iglesias','Jimenez','Lopez','Lopez','Navarro','Nunez','Oritz','Ortega','Perez','Rodriguez','Ruiz','Torres','Velasquez'];
  const seen = {};
  for (const name of LORDER) {
    const [gc, gm, rc, rm, ja] = LEAD[name];
    seen[name] = (seen[name] || 0) + 1;
    const two = LORDER.filter(x => x === name).length > 1;
    add({ k: 'leader', vname: name, img: `${name}35.png`, l: { G: { c: gc, m: gm }, R: { c: rc, m: rm } },
      n: { ja: ja + (two ? '（' + seen[name] + '）' : ''), en: (name === 'Oritz' ? 'Ortiz' : name) + (two ? ' (' + seen[name] + ')' : '') } });
  }

  // イベントカード / Event cards
  const EV = [
    ['ambinf', 9, 'Ambush', 'AmbushInformant35.png', '待ち伏せ／密告者', 'Ambush / Informant'],
    ['atrpress', 6, 'Atrocities', 'AtrocitiesPress35.png', '残虐行為／報道', 'Atrocities / Press'],
    ['assbody', 4, 'Assassin', 'AssassinBodyguard35.png', '暗殺／ボディーガード', 'Assassin / Bodyguard'],
    ['arms', 6, 'Arms Cache', 'ArmsCache35.png', '武器庫', 'Arms Cache'],
    ['armor', 3, 'Armor Column', 'ArmorColumn35.png', '機甲部隊', 'Armor Column'],
    ['aa', 3, 'Air Assault', 'AirAssault35.png', 'エアアサルト', 'Air Assault'],
    ['cut', 3, 'Supply Cut', 'SupplyCut35.png', '補給遮断', 'Supply Cut'],
    ['recon', 3, 'Recon Patrol', 'ReconPatrol35.png', '偵察哨戒', 'Recon Patrol'],
  ];
  for (const [k, cnt, vn, img, ja, en] of EV) for (let i = 1; i <= cnt; i++)
    add({ k, vname: `${vn} (${i})`, img, n: { ja, en } });
  add({ k: 'un', vname: 'U.N. Intervention', img: 'UNIntervention35.png', n: { ja: '国連の介入', en: 'U.N. Intervention' } });

  // 赤いカード / Red cards
  for (let i = 1; i <= 3; i++) add({ k: 'traitor', red: true, vname: `Traitor (${i})`, img: 'Traitor35.png', n: { ja: '裏切り', en: 'Traitors' } });
  // コンプレックス：勝利得点 vp・防御値 df（カードの六角形と DF の欄）
  const CX = [
    ['airfield', 'Airfield', 'Airfield35.png', 8, 7, '飛行場', 'Airfield'],
    ['badweather'],
    ['banco', 'Banco Nationale', 'BancoNationale35.png', 5, 7, '国立中央銀行', 'Banco de Nationale'],
    ['barracks', 'Barracks', 'Barracks35.png', 5, 6, '兵舎', 'Barracks'],
    ['bridge', 'Bridge', 'Bridge35.png', 4, 4, '橋梁', 'Bridge'],
    ['policia', 'Policia', 'Policia35.png', 6, 7, '警察署', 'Policia'],
    ['port', 'Port', 'Port35.png', 7, 5, '港湾', 'Port'],
    ['palace', 'Presidential Palace', 'PresidentialPalace35.png', 12, 8, '大統領官邸', 'Presidential Palace'],
    ['revolution'],
    ['tv', 'TV Station', 'TVStation35.png', 6, 5, 'テレビ局', 'TV Station'],
  ];
  for (const c of CX) {
    if (c[0] === 'badweather') add({ k: 'weather', red: true, vname: 'Bad Weather', img: 'BadWeather35.png', n: { ja: '悪天候', en: 'Bad Weather' } });
    else if (c[0] === 'revolution') add({ k: 'revo', red: true, vname: 'Revolution', img: 'Revolution35.png', n: { ja: '革命', en: 'Revolution' } });
    else add({ k: 'complex', red: true, key: c[0], vname: c[1], img: c[2], vp: c[3], df: c[4], n: { ja: c[5], en: c[6] } });
  }

  // カードの効果（短い説明）/ Short effect text
  const EFFECT = {
    unit: ['ユニット。上半分を政府軍、下半分を反政府軍として使う。', 'Infantry unit. Played as Government (top half) or Rebel (bottom half).'],
    leader: ['リーダー。指揮値の枚数だけユニットの戦力を合わせ、指揮修正を足す。', 'Leader. Combines as many units as its command value and adds its modifier.'],
    ambinf: ['待ち伏せ（B0）：戦闘でユニット1枚の戦力を2倍にする、または防御するユニットを1枚に決める。密告者（B0）：待ち伏せ1つを打ち消す、または反政府軍グループが戦闘前に退却する。', 'Ambush (B0): double one unit in a battle, or pick the single defending unit. Informant (B0): cancel one ambush, or let a Rebel group retreat before the battle.'],
    atrpress: ['戦闘の直後に誰でも使える。残虐行為：その戦闘の得点を半分。報道：その戦闘の得点を2倍。', 'Any player, right after a battle. Atrocities: halve the points of that battle. Press: double them.'],
    assbody: ['暗殺（B1）：リーダー1枚を狙う。サイ−指揮修正が6以上で死亡。ボディーガード（B0）：暗殺・警察署に対し、サイを追加で振らせて低い目を使わせる。', 'Assassin (B1): target a leader; it dies on die − modifier ≥ 6. Bodyguard (B0): vs. Assassin/Policia, the attacker rolls an extra die and uses the lowest.'],
    arms: ['反政府軍のみ。同じグループの2回目の攻撃（B0）、攻撃ユニット1枚を2倍（B0）、コンプレックスの解体攻撃（B1：6＋サイ 対 DF＋サイ）、孤立した反政府軍グループの救援（C1）。', 'Rebels only. Second attack by the same group (B0), double one attacking unit (B0), demolition of a Complex (B1: 6+die vs DF+die), relieve an isolated Rebel group (C1).'],
    armor: ['政府軍のエリート部隊（戦力8）。単独のグループ。反政府軍のユニットを1枚ずつ続けて攻撃する（1アクション）。', 'Government elite (strength 8). Always alone in its group. Attacks Rebel units one at a time, continuing (1 action).'],
    aa: ['政府軍のみ（B1）。手札から配備してすぐ攻撃、2つのグループの合同攻撃、孤立したグループの強化。悪天候では使えない。', 'Government only (B1). Deploy from hand and attack at once, combine two groups in one attack, or reinforce an isolated group. Not in Bad Weather.'],
    cut: ['補給遮断（B1）：歩兵グループの攻撃の代わりに、相手のグループを孤立させる。', 'Supply Cut (B1): instead of an attack, an infantry group isolates an opposing group.'],
    recon: ['偵察哨戒（B0）：単独の政府軍ユニットのグループで使う。相手の手札を見て、武器庫・待ち伏せ・暗殺を1枚もらうか捨てさせる。', 'Recon Patrol (B0): played with a lone Government unit group. Look at a hand and take or discard one Arms Cache, Ambush or Assassin.'],
    un: ['国連の介入（C1）：残虐行為の後だけ。守られたプレイヤーは暗殺・警察署・解体・プロパガンダ以外で攻撃できず、攻撃されない。防御値10。', 'U.N. Intervention (C1): only after an Atrocity. The protected player cannot attack or be attacked except by Assassin, Policia, demolition or propaganda. Defends at 10.'],
    traitor: ['引いたらすぐ使う。リーダーかコンプレックスを狙い、サイ＋指揮修正が6以上ならグループごと派閥が変わる。5以下ならリーダーは射殺。', 'Played when drawn. Target a leader or Complex: die + modifier ≥ 6 changes the whole group\'s faction; otherwise the leader is shot.'],
    revo: ['引いたらすぐ使う。2人の忠誠マーカーを交換してよい。政府軍グループ1つを反政府軍に変えなければならない。', 'Played when drawn. May swap two players\' loyalty markers; must change one Government group to Rebel.'],
    weather: ['引いた人の前に置く。エアアサルトと空爆を防ぐ。その人の手番の始めにサイ6以上で晴れる。', 'Placed before the drawer. Stops Air Assault and Air Strike. Clears on a 6+ at the start of that player\'s turn.'],
    airfield: ['飛行場（B1）：1手番に1回、相手派閥のユニットかコンプレックスに空爆（6＋サイ）。', 'Airfield (B1): once per turn, air strike (6+die) on an opposing unit or Complex.'],
    banco: ['国立中央銀行：所有者は1手番にアクションが1つ増える。', 'Banco: the owner gets one extra action per turn.'],
    barracks: ['兵舎（F0）：ドローフェイズに捨札から一番上のユニット・リーダー・偵察哨戒を1枚取る。', 'Barracks (F0): in the Draw phase take the topmost unit, leader or Recon Patrol from the discard pile.'],
    bridge: ['橋梁（A0/C0）：1手番に1回、橋の派閥のグループ1つをアクションなしで撤退か配備。', 'Bridge (A0/C0): once per turn, withdraw or deploy one group of the Bridge\'s faction for free.'],
    policia: ['警察署（B1）：1手番に1回、他のプレイヤーの同じ派閥のリーダーを暗殺（サイ−修正が6以上）。', 'Policia (B1): once per turn, try to kill another player\'s leader of the same faction (die − modifier ≥ 6).'],
    port: ['港湾：手札の上限が1枚増える。ドローフェイズに1アクションで捨札から武器庫（反政府）か機甲部隊・エアアサルト（政府）を取る。', 'Port: hand capacity +1. In the Draw phase, 1 action: take Arms Cache (Rebel) or Armor Column / Air Assault (Government) from the discard pile.'],
    palace: ['大統領官邸：革命・裏切りを受けない。1アクションで同じ派閥の他人のグループにリーダーを入れる（C1）。', 'Presidential Palace: immune to Revolution and Traitors. 1 action: place a leader into another player\'s group of the same faction (C1).'],
    tv: ['テレビ局（B0）：1手番に1回、相手派閥の一番弱いユニットにプロパガンダ攻撃（サイ−（戦力＋修正）が1以上で除去）。', 'TV Station (B0): once per turn, propaganda vs. the weakest opposing unit (removed if die − (strength + modifier) ≥ 1).'],
  };
  for (const c of cards) {
    const e = EFFECT[c.k === 'complex' ? c.key : c.k];
    c.fx = { ja: e[0], en: e[1] };
  }
  // 印の画像 / Marker images
  const MARKERS = { back: 'Back35.png', backRed: 'BackStop35.png', G: 'GovernmentLoyalty35.png', R: 'RebelLoyalty35.png', M: 'Mercenary35.png',
    loyBack: 'LoyaltyBack.png', rebelCtl: 'RebelControl35.png', atrocity: 'AtrocitiesCommitted35.png', endRound: 'EndOfRound35.png',
    dmg: n => `Damage-${n}35.png`, iso: n => `Isolated-${n}35.png`, amb: n => `Ambush-${n}35.png`, cutA: l => `SupplyCut${l}35.png`, cuttingA: l => `CuttingSupply${l}35.png`, cover: 'GuerillaCoverMedium.jpg' };
  return { cards, MARKERS };
})();
if (typeof module !== 'undefined') module.exports = GUDATA;
