# 字幕タイミング練習ツール

[![CI](https://github.com/akaka63/subtitle-timing/actions/workflows/ci.yml/badge.svg)](https://github.com/akaka63/subtitle-timing/actions/workflows/ci.yml)

**デモ：** https://akaka63.github.io/subtitle-timing/

動画の再生位置に合わせて、字幕の表示タイミングを調整するためのツールです。動画はアップロードせず、ブラウザ内だけで再生します。
インストール・ログイン不要で、PC・スマートフォンのブラウザで動きます。

## 主な機能

- 端末の動画ファイルの読み込み・再生・速度変更
- 再生時刻に合わせた字幕の重ね表示
- 再生位置から開始・終了時刻を設定（I / O キー）
- 字幕の一括入力と一覧での編集
- 時刻未設定・逆転・重なりの検出
- SRT 形式での書き出し

## 技術構成

- **TypeScript**（`strict` モード）／ フレームワークは使わず DOM API を直接操作
- **Vite**：開発サーバーと静的サイトのビルド
- **Vitest**：単体テスト
- **GitHub Actions**：push ごとに型チェック・テスト・ビルドを自動実行

## 構成

```
├── index.html          画面の構造
├── public/             アイコン
└── src/
    ├── main.ts         画面の操作（DOM の読み書き・イベント処理）
    ├── logic.ts        計算・判定（DOM に依存しない純粋な関数）
    ├── logic.test.ts   logic.ts の単体テスト
    ├── dom.ts          DOM の小さな補助関数
    ├── base.css        共通のスタイル（ライト／ダークモード対応）
    └── style.css       このアプリ固有のスタイル
```

計算・判定の部分は `logic.ts` に分け、ブラウザ無しでテストできるようにしています。テストしている主な処理：

- 「分:秒.小数」の時刻の整形と解析（全角記号にも対応）
- 表示中の字幕の判定
- 重なり・逆転の検出
- SRT 形式への変換

## データの扱い

データベース・LocalStorage・Cookie・外部APIは使用しません。入力内容はページを開いている間のメモリにだけ保持され、再読み込みやタブを閉じると消えます。

## 動かし方

Node.js 20 以上が必要です。

```bash
npm install
npm run dev        # 開発サーバー（http://localhost:5173）
npm test           # 単体テスト
npm run typecheck  # 型チェック
npm run build      # dist/ に静的サイトを出力
```
