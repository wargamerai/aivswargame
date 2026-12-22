// 遊び方（アプリの操作の説明）/ How to use this app
// 上のボタン［遊び方］で開く。言葉は画面の言葉（html の lang）に合わせる。
(function () {
  'use strict';
  const HELP = {
    ja: `
<h2>遊び方（このアプリの操作）</h2>
<p class="small">ゲームのルールは、ルールブック（再編集版 1.3a）をご覧ください。ここでは、このアプリの操作だけを説明します。</p>

<h3>1. はじめ方</h3>
<ol>
<li>［新しいゲーム］を押すと、はじめの画面になります。</li>
<li><b>プレイヤーの人数</b>（3〜6）、<b>あなたの席の番号</b>（1番が最初の手番）、<b>ラウンドの数</b>を、数字のボタンで選びます。</li>
<li>使いたい選択ルールに印を付けます。「AIにずるをさせる」に印を付けると、AI はほかの人の手札と本当の忠誠を見て判断します。</li>
<li>［始める］を押します。続きがあるときは、はじめの画面の［続きから］で前の続きを遊べます。</li>
</ol>
<p>最初に、手札から最初のグループを作ります。手札のカードを選んで［選んだカードで政府軍グループにする］か［…反政府軍グループにする］を押します。いくつでも作れます。全部作ったら［これで確定］を押します。手札のコンプレックスは、全部置かなければなりません。</p>

<h3>2. 画面の見方</h3>
<ul>
<li><b>左の上</b>：いまの状態（手番、残りアクション、山札・捨札の数、悪天候など）。</li>
<li><b>左の真ん中</b>：場のグループ。プレイヤーごとに並び、緑が政府軍、茶が反政府軍です。</li>
<li><b>左の下［サポート（おすすめ・見込み）］</b>：開くと、いまできる行動のおすすめと、戦闘の見込みが出ます。</li>
<li><b>右の上</b>：手番の操作をする所（A〜F と「待伏せ」のボタン）。</li>
<li><b>右の真ん中</b>：あなたの忠誠と、表明・欲しい・頼み。ほかのプレイヤーの忠誠の予想も出ます。</li>
<li><b>右の下</b>：あなたの手札。</li>
<li><b>右の端［◀ 行動の記録］</b>：押すと、全員の行動の記録が開きます。もう一度押すとたたみます。</li>
</ul>

<h3>3. カードの扱い</h3>
<ul>
<li>カードの上にマウスを置くと、そのカードの効果が出ます。</li>
<li>クリックで選びます。もう一度クリックすると選ぶのをやめます。［選択を解除］で全部やめます。</li>
<li>Shift＋クリックで大きく見られます。クリック・Esc・Shift＋クリックで閉じます。</li>
</ul>

<h3>4. 自分の手番の進め方</h3>
<p>手番は A 撤退 → B 攻撃 → C 配備 → D 交渉 → E 捨札 → F 引く の順に進みます。右の上の大きなボタンを押すと、そのフェイズへ進み、その下にできる行動が出ます。前のフェイズへは戻れません。「待伏せ」（待伏せマーカーを買う）は、いつでも押せます。</p>
<p>行動のやり方は、二通りあります。</p>
<ol>
<li><b>行動のボタンを先に押す</b>：たとえば［攻撃］を押し、出てくる説明のとおりにカードを選んで［決定］を押します。できない行動のボタンは押せません。ボタンの上にマウスを置くと、できない理由が出ます。</li>
<li><b>カードを先に選ぶ</b>：場や手札のカードを選ぶと、その選び方でできる行動のボタンが出ます。押せばその行動をします。できない時は、その理由が出ます。</li>
</ol>
<ul>
<li>攻撃は、<b>自分のグループのカード</b>と、<b>狙う相手のグループのカード</b>の両方を選びます。</li>
<li>使ったアクションの数は「残りアクション」に出ます。銀行を持っていると「＋銀行」が付きます。</li>
<li>終わる時は［手番を終える］を押します。まだカードを引ける時は、本当に終えるか聞いてきます。赤いカードを引いた時は、手番はそこで終わりです。</li>
<li>［1つ前に戻る］で、自分の手番の中の一つ前の行動の前に戻れます（サイの目と山札の順も前に戻ります）。</li>
</ul>

<h3>5. 戦闘</h3>
<p>戦闘が始まると、戦闘の窓が出ます。［サイを振る］と［次へ］で進めます。取り除くユニットを選ぶ時は、合計が足りるように選んで［決定］を押します。待伏せマーカーや、戦闘で使えるカードを使うかどうかも、ここで聞いてきます。</p>

<h3>6. トレード（D 交渉）</h3>
<ol>
<li>D の［トレード…］を押します（1アクション）。</li>
<li>出すカードを手札から選びます（表向きでも裏向きでも出せます）。向ける相手と、見返りに欲しいもの（3つまで）を選び、［申し出る］を押します。</li>
<li>ほかのプレイヤーが順に見返りを出します。一つを［これを受け入れる］か、［すべて断る］を押します。申し出は、出した後は変えられません。約束は守らなくてもかまいません。</li>
</ol>
<p>ほかの人の申し出が来た時は、手札から見返りを作って［この見返りを出す］か、［見返りを出さない（パス）］を押します。「ほかの人に向けた申し出は、これからは聞かずにパスする」に印を付けると、自分に向いていない申し出は聞かれなくなります。</p>
<p>ほかのプレイヤーの吹き出しの印にマウスを置くと、その人の「欲しい」と「頼み」が出ます。「欲しい：…」をクリックすると、その人に向けたトレードの申し出を作れます。印が橙色で跳ねている時は、中身が変わった合図です。</p>

<h3>7. 表明・欲しい・頼み（このアプリの独自ルール）</h3>
<ul>
<li><b>表明</b>：自分がどちらの側かを、全員に言います。うそでもかまいません。いつでもアクションなしで変えられます。</li>
<li><b>欲しい</b>（2つまで）・<b>頼み</b>（2つまで）：公開で、無料で、アクションも要りません。守らなくてもかまいません。</li>
<li>［おまかせ］を押すと、欲しい・頼みを AI と同じやり方で自動で書きます。もう一度押すと解除します。</li>
</ul>

<h3>8. AI の手番を見る</h3>
<ul>
<li><b>AIの速さ</b>：ゆっくり・ふつう・速い・すぐ から選びます。</li>
<li><b>AIの手を1つずつ止める</b>：印を付けると、AI の行動ごとに止まります。画面の下の真ん中の［次へ］で進めます。</li>
<li>AI の手番が終わると、その手番のまとめが出ます。</li>
</ul>

<h3>9. 保存とそのほか</h3>
<ul>
<li>［セーブ］で、ゲームをファイルに保存します。［ロード］で、保存したファイルから続けます。ブラウザを閉じても、はじめの画面の［続きから］で続けられます。</li>
<li>［記録を保存］で、行動の記録を文字のファイルに保存します。</li>
<li>［文字−］［文字＋］で、文字の大きさを変えます。</li>
<li>［English］で英語の画面に、［日本語］で日本語の画面に変わります。</li>
<li>AI の手札と忠誠は、ラウンドの終わりまで見せません。ラウンドが終わると、全員の忠誠と得点が出ます。</li>
</ul>
`,
    en: `
<h2>How to use this app</h2>
<p class="small">For the game rules, see the rulebook (re-edited version 1.3a). This page explains only how to operate the app.</p>

<h3>1. Starting a game</h3>
<ol>
<li>Press [New game] to open the start screen.</li>
<li>Use the number buttons to choose the <b>number of players</b> (3–6), <b>your seat</b> (seat 1 plays first) and the <b>number of rounds</b>.</li>
<li>Tick any optional rules you want. With "Let the AI cheat", the AIs look at other hands and true loyalties when they decide.</li>
<li>Press [Start]. If there is a saved game, [Resume] on the start screen continues it.</li>
</ol>
<p>First you make your initial groups from your hand. Select hand cards and press [Make a Government group] or [Make a Rebel group]. You can make as many groups as you like. When you are done, press [Confirm]. All Complexes in your hand must be placed.</p>

<h3>2. The screen</h3>
<ul>
<li><b>Top left</b>: the game status (whose turn, actions left, deck and discard, Bad Weather and so on).</li>
<li><b>Middle left</b>: the groups in play, by player. Green is Government, brown is Rebel.</li>
<li><b>Bottom left [Support (suggestions, odds)]</b>: open it to see suggested actions and battle odds.</li>
<li><b>Top right</b>: your turn controls (the A–F and Ambush buttons).</li>
<li><b>Middle right</b>: your loyalty, with your declaration, wants and requests, and the loyalty estimates for the other players.</li>
<li><b>Bottom right</b>: your hand.</li>
<li><b>Right edge [◀ Action log]</b>: opens the log of everyone's actions. Press again to fold it.</li>
</ul>

<h3>3. Cards</h3>
<ul>
<li>Hover over a card to see its effect.</li>
<li>Click to select; click again to deselect. [Clear selection] deselects everything.</li>
<li>Shift+click enlarges a card. Click, Esc or Shift+click closes it.</li>
</ul>

<h3>4. Your turn</h3>
<p>A turn goes A Withdraw → B Attack → C Deploy → D Trade → E Discard → F Draw. Press one of the large buttons at the top right to move to that phase; its actions appear underneath. You cannot go back to an earlier phase. Ambush (buying ambush markers) can be pressed at any time.</p>
<p>There are two ways to take an action.</p>
<ol>
<li><b>Action first</b>: for example press [Attack], pick the cards as the hint says, then press [OK]. Buttons for actions you cannot take are disabled; hover over one to see why.</li>
<li><b>Cards first</b>: select cards in play or in your hand, and buttons appear for the actions that selection allows. Press one to do it. If nothing is possible, the reason is shown.</li>
</ol>
<ul>
<li>To attack, pick <b>a card in your own group</b> and <b>a card in the target group</b>.</li>
<li>"Actions left" shows how many actions remain; "+bank" appears when you control the Bank.</li>
<li>Press [End turn] to finish. If you can still draw, the app asks if you really want to end. Drawing a red card ends your turn at once.</li>
<li>[Undo] goes back to before your last action in this turn (the dice and the deck order go back too).</li>
</ul>

<h3>5. Battles</h3>
<p>A battle window opens for each battle. Use [Roll] and [Next] to go on. When you choose units to remove, pick enough to cover the total, then press [OK]. The window also asks whether to use ambush markers and battle cards.</p>

<h3>6. Trading (D Trade)</h3>
<ol>
<li>Press [Trade…] in phase D (1 action).</li>
<li>Pick the cards you give from your hand (face up or face down). Choose who the offer is aimed at and what you want in return (up to 3), then press [Offer].</li>
<li>The others answer in turn. Press [Accept this] on one answer, or [Refuse all]. The offer cannot change once made. Promises are not binding.</li>
</ol>
<p>When someone else makes an offer, build an answer from your hand and press [Give this answer], or press [No answer (pass)]. Tick "From now on, pass automatically on offers aimed at someone else" to skip offers not aimed at you.</p>
<p>Hover over another player's speech-bubble mark to see their wants and requests. Click "Want: …" to make a trade offer aimed at that player. A mark that bounces in orange has changed.</p>

<h3>7. Declarations, wants and requests (house rule of this app)</h3>
<ul>
<li><b>Declare</b>: tell everyone which side you are on. It may be a lie. You can change it at any time at no action cost.</li>
<li><b>Want</b> (up to 2) and <b>Requests</b> (up to 2): public, free, no action; nobody has to keep them.</li>
<li>[Auto] fills in wants and requests the same way the AI does. Press it again to turn it off.</li>
</ul>

<h3>8. Watching the AI</h3>
<ul>
<li><b>AI speed</b>: slow, normal, fast or instant.</li>
<li><b>Pause after each AI move</b>: when ticked, the game stops after every AI action. Press [Next] at the bottom centre to go on.</li>
<li>After each AI turn, a summary of that turn is shown.</li>
</ul>

<h3>9. Saving and other controls</h3>
<ul>
<li>[Save] saves the game to a file; [Load] continues from a saved file. Even after closing the browser, [Resume] on the start screen continues the game.</li>
<li>[Save log] saves the action log as a text file.</li>
<li>[Text −] and [Text +] change the text size.</li>
<li>[English] / [日本語] switches the language.</li>
<li>AI hands and loyalties stay hidden until the end of the round. At the end of a round, everyone's loyalty and score are shown.</li>
</ul>
`,
  };
  const lang = () => (document.documentElement.lang === 'en' ? 'en' : 'ja');
  const css = document.createElement('style');
  css.textContent = `
#helpWrap { position:fixed; inset:0; background:rgba(0,0,0,.55); z-index:9999; display:none; align-items:center; justify-content:center; }
#helpWrap.on { display:flex; }
#helpBox { background:#f7f4ea; color:#222; width:min(860px, 94vw); max-height:88vh; overflow:auto; border-radius:12px; padding:18px 26px 22px; font-size:calc(15px * var(--fz, 1)); line-height:1.65; box-shadow:0 10px 40px rgba(0,0,0,.5); }
#helpBox h2 { margin:0 0 6px; } #helpBox h3 { margin:16px 0 4px; border-bottom:1px solid #c9c0a6; padding-bottom:2px; }
#helpBox ol, #helpBox ul { margin:4px 0 6px; padding-left:24px; } #helpBox li { margin:2px 0; }
#helpBox .small { color:#555; font-size:.9em; }
#helpClose { position:sticky; top:0; float:right; }`;
  document.head.appendChild(css);
  const wrap = document.createElement('div'); wrap.id = 'helpWrap';
  wrap.innerHTML = '<div id="helpBox"><button id="helpClose"></button><div id="helpBody"></div></div>';
  document.body.appendChild(wrap);
  const btn = document.createElement('button'); btn.id = 'btnHelp';
  const hdr = document.querySelector('header'), lb = document.getElementById('btnLang');
  hdr.insertBefore(btn, lb);
  const label = () => { btn.textContent = lang() === 'en' ? 'How to use' : '遊び方'; document.getElementById('helpClose').textContent = lang() === 'en' ? 'Close' : '閉じる'; };
  const open = () => { document.getElementById('helpBody').innerHTML = HELP[lang()]; label(); wrap.classList.add('on'); document.getElementById('helpBox').scrollTop = 0; };
  const close = () => wrap.classList.remove('on');
  btn.onclick = open;
  document.getElementById('helpClose').onclick = close;
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && wrap.classList.contains('on')) close(); });
  new MutationObserver(() => { label(); if (wrap.classList.contains('on')) document.getElementById('helpBody').innerHTML = HELP[lang()]; }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  label();
})();
