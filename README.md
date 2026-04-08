# 配送計画 Web アプリ

拠点、配送先、車両を地図上で設定し、容量制約付き配送計画問題（CVRP）の配送ルートを自動作成する実用向け Web アプリです。距離・所要時間行列は OSRM の道路ネットワークベースで生成し、研究用途の比較ツールではなく、現場担当者がそのまま使いやすい操作と表現を重視しています。

## 主な機能

- 地図上クリックで拠点・配送先を登録
- 配送先マーカーのドラッグ移動、編集、削除
- 車両の台数追加と積載量設定
- OSRM の table API による道路距離・所要時間行列生成
- OR-Tools を使った CVRP 求解
- 最適化基準の切替
  - 総所要時間最小
  - 総距離最小
- 総走行距離、総所要時間、車両ごとの距離・所要時間・積載率、未割当配送先の表示
- 問題設定の JSON 保存・読み込み
- ブラウザローカル保存
- 配送先 CSV 取り込み
- サンプルデータ読み込み

## 技術構成

- フロントエンド: Next.js, TypeScript, React, Leaflet, react-leaflet
- バックエンド: FastAPI, Pydantic
- 行列プロバイダー: OSRM
- 最適化エンジン: OR-Tools
- 開発環境: Docker, docker-compose

## ディレクトリ構成

```text
frontend/            Next.js フロントエンド
backend/             FastAPI + OR-Tools バックエンド
osrm-data/           OSRM の元データと前処理済みファイル
samples/             サンプル問題データ
docker-compose.yml   一括起動設定
README.md
```

## セットアップ

### Docker で起動

```bash
docker compose up --build
```

起動後のアクセス先:

- フロントエンド: [http://localhost:3000](http://localhost:3000)
- バックエンド API: [http://localhost:8000](http://localhost:8000)
- OSRM: [http://localhost:5000](http://localhost:5000)

初回起動時は、既定で Monaco の OpenStreetMap データをダウンロードし、`osrm-extract` / `osrm-partition` / `osrm-customize` を実行するため数分かかります。軽量な既定データで素早く試せるようにしつつ、後から対象地域を差し替えられる構成にしています。

### ローカルで起動

バックエンド:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

フロントエンド:

```bash
cd frontend
npm install
npm run dev
```

フロントエンドは `NEXT_PUBLIC_BACKEND_URL` を未設定の場合、`http://localhost:8000` を参照します。
バックエンドは `OSRM_BASE_URL` を未設定の場合、`http://localhost:5000` の OSRM を参照します。

### 対象地域を差し替える

`docker compose` 実行時に以下を上書きすると、OSRM の対象データを差し替えられます。

- `OSRM_PBF_URL`
- `OSRM_FILE_STEM`

例:

```bash
OSRM_PBF_URL=https://download.geofabrik.de/europe/andorra-latest.osm.pbf \
OSRM_FILE_STEM=andorra-latest \
docker compose up --build
```

## 使い方

1. 「拠点を地図に置く」を選んで地図をクリックし、デポを設定します。
2. 「配送先を追加」を選んで地図をクリックし、配送先を登録します。
3. 左側で配送先の需要量と車両の積載量を調整します。
4. 最適化基準を「総所要時間」または「総距離」から選びます。
5. 「配送計画を作成」を押すと、右側にルートと集計結果が表示されます。
6. 必要に応じて JSON 保存やサンプル読込を利用します。

## API 概要

### `GET /api/health`

ヘルスチェックを返します。

### `POST /api/validate`

入力された配送計画設定の妥当性確認を行います。

入力:

- `depot`
- `customers`
- `vehicles`
- `options`

出力:

- `valid`
- `errors`

### `POST /api/solve`

CVRP を求解して配送計画を返します。

入力:

- `depot`
- `customers`
- `vehicles`
- `options`

出力:

- `status`
- `summary`
- `routes`
- `unassigned_customers`
- `violations`
- `elapsed_ms`

`summary` と `routes` には、距離に加えて所要時間も含まれます。

## 主要なドメインモデル

- `Depot`
- `Customer`
- `Vehicle`
- `ProblemDefinition`
- `SolveOptions`
- `SolveResponse`
- `Route`
- `RouteStop`
- `ValidationResult`
- `MatrixProvider`

## テスト

バックエンド:

```bash
cd backend
pytest
```

フロントエンド:

```bash
cd frontend
npm test
```

## サンプルデータ

- JSON サンプル: `samples/mvp-sample.json`
- 画面上の「サンプルを読み込む」ボタンでも同等データを読み込めます。

## 実装上のポイント

- バリデーションはフロントとバックの両方で実施
- ソルバーは `solver` 層に分離し、将来の差し替えをしやすい構成
- 行列取得は `matrix` 層に分離し、将来の Google Routes API や Mapbox Matrix API への差し替えをしやすい構成
- 最適化は距離または所要時間を目的関数に選択可能
- UI では専門用語を抑え、「配送計画」「積載量」「配送先」などの業務用語を優先

## 今後の拡張案

- 時間窓付き配送計画
- 複数デポ対応
- 実道路距離 API 連携
- 行列プロバイダーの追加
- 手修正ルートの固定再最適化
- ドライバー勤務時間や訪問時間の制約追加
- 配送先 CSV のフォーマットテンプレート配布
