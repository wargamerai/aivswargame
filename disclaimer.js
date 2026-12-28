// 自己責任の注意書きと、ダウンロードの前の確認（2026-12-28、ユーザーの指示）
// ・ページの下に注意書きを出す
// ・ダウンロードのリンク（download 付き、または zip / vmod などのファイル）を押すと、毎回まず確認の画面を出す。「同意する」でダウンロード
(() => {
  const ja = () => /^ja/i.test(document.documentElement.lang || "");
  const T = {
    en: {
      note: "Use at your own risk. Everything on this site — apps, extensions, patches, modules and other downloads — is provided as is, without any warranty. I take no responsibility for any trouble, loss or damage caused by using or downloading it, including viruses or other malware, lost data or problems with your computer. Please check downloads with your own antivirus software and keep backups of your files.",
      title: "Before you download",
      ok: "I agree — download",
      cancel: "Cancel",
    },
    ja: {
      note: "ご利用は自己責任でお願いします。このサイトのもの（アプリ・拡張機能・パッチ・モジュールなどのダウンロード）は、そのままの形でお渡しするもので、何も保証しません。使ったりダウンロードしたりして起きたトラブル・損失・損害（ウイルスなどの悪いプログラム、データが消えること、パソコンの不具合を含みます）について、当方は一切責任を負いません。ダウンロードしたものはご自分のウイルス対策ソフトで確かめ、ファイルの控えを取っておいてください。",
      title: "ダウンロードの前に",
      ok: "同意してダウンロード",
      cancel: "やめる",
    },
  };
  const t = () => T[ja() ? "ja" : "en"];
  const css = `
.wg-disclaimer{box-sizing:border-box;flex:0 0 auto;width:auto;max-width:900px;margin:28px auto 16px;padding:10px 14px;border:1px solid #b9a36a;border-radius:6px;background:#fff8e1;color:#4a3b10;font-size:13px;line-height:1.6;text-align:left;font-family:inherit}
.wg-disclaimer b{display:block;margin-bottom:2px}
.wg-dlg-back{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:2147483646;display:flex;align-items:center;justify-content:center;padding:16px}
.wg-dlg{max-width:520px;background:#fff;color:#222;border-radius:10px;padding:18px 20px;box-shadow:0 10px 40px rgba(0,0,0,.4);font:14px/1.65 system-ui,sans-serif;text-align:left}
.wg-dlg h3{margin:0 0 8px;font-size:17px}
.wg-dlg .row{display:flex;gap:10px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}
.wg-dlg button{font:inherit;padding:8px 16px;border-radius:6px;border:1px solid #888;background:#f2f2f2;cursor:pointer}
.wg-dlg button.ok{background:#1d4f91;border-color:#1d4f91;color:#fff;font-weight:700}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  // ページの下の注意書き
  function addNote() {
    if (document.querySelector(".wg-disclaimer")) return;
    const d = document.createElement("div"); d.className = "wg-disclaimer";
    const b = document.createElement("b"); b.textContent = ja() ? "自己責任でお使いください" : "At your own risk";
    const s = document.createElement("span"); s.textContent = t().note;
    d.append(b, s);
    // 体が横並び（flex・grid）のページでは、横に出てしまうので、中身の入れ物の下に入れる
    const disp = getComputedStyle(document.body).display;
    const box = /flex|grid/.test(disp) ? document.querySelector("body > .container, body > main, body > .wrap, body > .page, main") : null;
    (box || document.body).appendChild(d);
  }
  // 言葉を切り替えるページのため、言葉が変わったら書き直す
  new MutationObserver(() => { const d = document.querySelector(".wg-disclaimer"); if (d) { d.remove(); addNote(); } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  // ダウンロードの前の確認
  const FILE = /\.(zip|vmod|vmdx|vext|vsav|vlog|dmg|exe|jar|bat|command|pkg|app)(\?|#|$)/i;
  const isDl = (a) => a.hasAttribute("download") || FILE.test(a.getAttribute("href") || "");
  let pass = null; // 同意したあと、そのリンクだけを通す
  function ask(a) {
    const back = document.createElement("div"); back.className = "wg-dlg-back";
    const box = document.createElement("div"); box.className = "wg-dlg"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    const h = document.createElement("h3"); h.textContent = t().title;
    const p = document.createElement("div"); p.textContent = t().note;
    const row = document.createElement("div"); row.className = "row";
    const no = document.createElement("button"); no.textContent = t().cancel;
    const ok = document.createElement("button"); ok.className = "ok"; ok.textContent = t().ok;
    row.append(no, ok); box.append(h, p, row); back.appendChild(box); document.body.appendChild(back);
    const close = () => back.remove();
    no.onclick = close; back.onclick = (e) => { if (e.target === back) close(); };
    ok.onclick = () => { close(); pass = a; a.click(); };
    ok.focus();
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || !isDl(a)) return;
    if (pass === a) { pass = null; return; }
    e.preventDefault(); e.stopImmediatePropagation();
    ask(a);
  }, true);

  if (document.body) addNote(); else document.addEventListener("DOMContentLoaded", addNote);
})();
