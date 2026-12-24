# 人生ゲームOnline!

最大8人で遊べるオンラインの人生すごろくです。iPhone、Android、Windowsなどのブラウザで動きます。

## 手元で動かす

Node.js 22.13以上が必要です。

```
npm install
npm start
```

`http://localhost:3000` を開きます。同じWi-Fiのスマホからは `http://(PCのIPアドレス):3000` で入れます。

## 設定（環境変数）

| 名前 | 内容 |
|---|---|
| `PORT` | 待ち受ける番号（はじめは3000） |
| `DATA_DIR` | ユーザー、マップ、スタンプを保存するフォルダ（はじめは `data`） |
| `ADMIN_LOGINS` | 管理者のログインID。カンマ区切り。このIDの人にだけ「スタンプの管理」が出る |
| `ADMIN_PASSWORD` | 管理者のパスワード（12文字以上）。設定すると、起動のたびに管理者が自動で用意される |
| `TRUST_PROXY` | 中継サーバーを通すとき、`X-Forwarded-For` のどれを利用者とみなすか。先頭なら `first`（Render）、末尾なら `last` |
| `NOTICE` | 登録画面に出すお知らせ |

`ADMIN_PASSWORD` を設定しない場合、`ADMIN_LOGINS` のIDはURLを人に教える前に自分で登録してください。先に登録した人が管理者になります。

## 公開するとき

- WebSocketが使え、`DATA_DIR` が再起動後も残るサーバーが必要です。残らないと、登録したユーザーが消えます。
- サーバーは1台で動かします。進行中の部屋はメモリ上にあるため、再起動すると消えます。
- 必ずHTTPSで公開してください。

### Renderの無料プラン

`render.yaml` に設定が入っています。Renderで New → Blueprint を選び、このリポジトリをつなぐと、管理者のIDとパスワードだけを聞かれます。無料プランではディスクに保存できないため、休止や再起動のたびにユーザー、マップ、スタンプが消えます。

## 変えたいとき

- タイトル: `public/shared/title.js`
- 職業カード、お宝、家、保険、金額のきまり: `public/shared/catalog.js`
- はじめから入っているマップ: `public/shared/presets.js`
- 道の形とマスの間隔: `public/shared/track.js`
- ルール: `public/shared/engine.js`

## テストと体験版

`npm test` でルールとサーバーを確認します。`npm run build:trial` で、CPUとだけ遊べるサーバー不要の体験版を `dist/trial` に作ります。
