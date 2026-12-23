# プロ野球ペナントシミュレータ

12球団のペナントレースを、日程進行・試合操作・オフシーズンまでブラウザ上で遊べるシミュレータです。

公開URL: https://proglab-kyobashi.github.io/npb-pennant-sim/

## ローカルでの動かし方

Node.js が必要です。

```bash
npm install
npm run dev
```

開発サーバーは `http://localhost:3000/npb-pennant-sim/` で開きます。

本番相当の確認:

```bash
npm run build
npm run preview
```

## GitHub Pages での公開

このリポジトリは `main` へ push すると GitHub Actions がビルドし、GitHub Pages に公開します。

初回だけ、リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** にしてください。
