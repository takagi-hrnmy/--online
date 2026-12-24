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
| `DATA_DIR` | 名前とアイコン、スタンプを保存するフォルダ（はじめは `data`） |
| `ADMIN_LOGINS` | 管理者のログインID。カンマ区切り。設定画面の「管理者ログイン」で使う |
| `ADMIN_PASSWORD` | 管理者のパスワード（12文字以上）。決めないと管理者ログインは使えない |
| `STAMP_REPO` | 追加したスタンプの控えを置くGitHubリポジトリ（`持ち主/名前`）。非公開をすすめます |
| `STAMP_TOKEN` | `STAMP_REPO` だけに Contents の読み書きを許した、GitHubの鍵（fine-grained token）。両方そろうと、再起動してもスタンプが戻る |
| `TRUST_PROXY` | 中継サーバーを通すとき、`X-Forwarded-For` のどれを利用者とみなすか。先頭なら `first`（Render）、末尾なら `last` |

ガチャの値段、確率、飾りの一覧は `public/shared/wear.js` で変えられます。全財産と飾りは遊ぶ人の端末に保存されます。サーバーは持ち物を確かめないので、飾り以外のことには使わないでください。

遊ぶ人の登録やパスワードはありません。名前、アイコン、自作マップは遊ぶ人の端末（ブラウザ）に保存され、サーバーのデータが消えても次に開いたときに自動で入り直します。

## 公開するとき

- WebSocketが使え、`DATA_DIR` が再起動後も残るサーバーが必要です。残らない場合は `STAMP_REPO` と `STAMP_TOKEN` を決めると、追加したスタンプだけは残せます。控えの状態は `/healthz` で確かめられ、`stamps=saved` なら保存済みです。`off` や `failed` のときは続けて理由が出ます。`playing` は、いま人がいる部屋の数です。0のときに更新すると、遊んでいる人の邪魔になりません。
- サーバーは1台で動かします。進行中の部屋はメモリ上にあるため、再起動すると消えます。
- 必ずHTTPSで公開してください。

### Renderの無料プラン

`render.yaml` に設定が入っています。Renderで New → Blueprint を選び、このリポジトリをつなぐと、管理者のIDとパスワードだけを聞かれます。無料プランではディスクに保存できないため、追加したスタンプは `STAMP_REPO` に控えを置きます。`STAMP_TOKEN` は Environment の画面で入れてください。入れないと、休止や再起動のたびに消えます。

## 変えたいとき

- タイトル: `public/shared/title.js`
- 職業カード、お宝、家、保険、金額のきまり: `public/shared/catalog.js`
- はじめから入っているマップ: `public/shared/presets.js`
- 道の形とマスの間隔: `public/shared/track.js`
- BGM: `public/js/bgm.js`
- 設定画面のリンク先: `public/js/main.js` の `REPO`
- ルール: `public/shared/engine.js`

## テストと体験版

`npm test` でルールとサーバーを確認します。`npm run build:trial` で、CPUとだけ遊べるサーバー不要の体験版を `dist/trial` に作ります。
