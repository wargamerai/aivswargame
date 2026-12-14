# 共通ロビーのサーバー

リポジトリのルートで Node.js 20 以降を使い、`node server/start.mjs` を実行します。[ロビー](http://127.0.0.1:8080/online-lobby/)から War at Sea、Up Front、帆船の戦いを選べます。追加パッケージのインストールは不要です。

- `HOST` と `PORT` で待受先を指定できます。既定値は `127.0.0.1` と `8080` です。
- 外部公開する場合は、HTTPS のリバースプロキシから Node に転送し、元の `Host` ヘッダーを渡します。ゲームのページと `/api/rooms`、`/online/` は同じオリジンで配信します。GitHub Pages は静的配信のため、対戦の募集・参加・観戦・チャットには別途この Node サーバーが必要です。
- 部屋とチャットはプロセス内に保持します。本番では同じ Node プロセスにリクエストを転送します。対戦を保存すると、サーバー再起動後も保存ファイルから新しい部屋で再開できます。
- Up Front のオンライン保存に使う暗号鍵は既定で `server/.up-front-saves.key` に初回保存時に生成します。`UP_FRONT_SAVE_KEY_FILE` で永続領域のファイルを指定できます。サーバーを更新・移設する際には保存ファイルと同じ期間、鍵を非公開で引き継いでください。

## Firebase Spark で使う場合

Firebase 版は、Firebase Authentication の匿名ログインと Realtime Database を使います。募集者が対戦画面を開いている間、そのブラウザーが対戦を進めます。募集者が画面を閉じると対戦が止まります。Up Front は募集者が保存し、保存したブラウザーで読み込みます。

ローカルでは、Firebase CLI で `firebase emulators:start --config firebase.local.json --project demo-common-lobby --only auth,database` を実行します。その後、同じディレクトリで `PORT=8844 node server/start.mjs` を実行し、[Firebase 版ロビー](http://127.0.0.1:8844/online-lobby/?firebase=1)を開きます。

外部公開時は、Spark プロジェクトに匿名ログインを設定し、`online-lobby/firebase-rules.json` をそのロビー専用 Realtime Database に適用します。別のアプリが使っているデータベースに、このルールをそのまま上書きすると、そのアプリのアクセス規則も変わります。

`online-lobby/firebase-deployment.mjs` の `firebaseDeployment` に `{ config: { ... } }` の形で Firebase のウェブアプリ設定を入れると、公開 HTTPS 上の `online-lobby/?firebase=1` が Firebase 版を開きます。課金プランの変更や、Cloud Run の起動は不要です。
