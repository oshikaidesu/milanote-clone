# Google ログインを有効にする手順

Google ログインは **Google Cloud で OAuth の設定をしないと動きません**。以下で発行した値だけサーバーの `.env` に書けば使えます。

---

## 1. Google Cloud でプロジェクトを作る

1. [Google Cloud Console](https://console.cloud.google.com/) を開く
2. 画面上部のプロジェクト選択 → **「新しいプロジェクト」** で適当な名前（例: `nexus-local`）で作成
3. そのプロジェクトを選択した状態にする

---

## 2. OAuth 同意画面を用意する

1. 左メニュー **「API とサービス」** → **「OAuth 同意画面」**
2. **「外部」** を選んで **「作成」**
3. **アプリ名**（例: Nexus Local）と **ユーザーサポートメール** を入力 → **「保存して次へ」**
4. **スコープ** はそのまま **「保存して次へ」**
5. **テストユーザー** は、ログインに使う自分の Gmail を追加 → **「保存して次へ」**
6. **「ダッシュボードに戻る」** で完了

---

## 3. OAuth クライアント ID を発行する

1. **「API とサービス」** → **「認証情報」**
2. **「＋ 認証情報を作成」** → **「OAuth クライアント ID」**
3. **アプリケーションの種類**: **「ウェブアプリケーション」**
4. **名前**: 任意（例: Nexus Web）
5. **承認済みのリダイレクト URI** に以下を **1件だけ追加**（ローカル用）:
   ```text
   http://localhost:5000/api/auth/google/callback
   ```
6. **「作成」** を押す
7. 表示された **クライアント ID** と **クライアント シークレット** をコピー（あとで使う）

---

## 4. サーバーの .env に書く

`Nexus/server/.env` を開き、次の 4 つを追加または書き換える:

```env
# フロントの URL（ログイン後に戻る先）
CLIENT_URL=http://localhost:5173

# Google が認証後に叩くバックエンドの URL
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

# さっきコピーした値
GOOGLE_CLIENT_ID=ここにクライアントIDを貼る
GOOGLE_CLIENT_SECRET=ここにクライアントシークレットを貼る
```

- `CLIENT_URL` は普段フロントを開いている URL（Vite なら `http://localhost:5173`）
- 本番で動かすときは、その環境のフロント URL とコールバック URL に合わせて変える

---

## 5. サーバーを再起動

`.env` を保存したら、サーバーを止めて再度起動する:

```bash
cd Nexus/server
npm start
```

起動ログに `GOOGLE_CLIENT_ID: Loaded` のように出ていれば読み込めています。  
あとはブラウザで **「Google でログイン」** を押して動作を確認してください。

---

## うまくいかないとき

- **「リダイレクト URI が一致しない」**  
  → Google の **承認済みのリダイレクト URI** が  
    `http://localhost:5000/api/auth/google/callback` と **完全に同じ** か確認（`https` や末尾の `/` の有無も含む）
- **ログイン後に真っ白・エラー**  
  → `CLIENT_URL` が実際に開いているフロントの URL と一致しているか確認（例: `http://localhost:5173`）
- サーバー起動時に `GOOGLE_CLIENT_ID: MISSING` のまま  
  → `server/.env` に `GOOGLE_CLIENT_ID` と `GOOGLE_CLIENT_SECRET` が書かれているか、保存してから再起動したか確認
