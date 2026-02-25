# Nexus をローカルで動かす（MongoDB もローカル）

**MONGO_URI** = Nexus がデータを保存する「MongoDB」というデータベースの住所です。  
ここでは **Docker で MongoDB を自分のPCで動かして**、その住所を教えるやり方です。

## 手順

### 1. MongoDB を Docker で起動

Nexus のフォルダで:

```bash
docker compose up -d
```

これで MongoDB が `localhost:27017` で動きます。

### 2. サーバー用の .env を作る

```bash
cd server
cp .env.example .env
```

`.env` を開いて **JWT_SECRET** だけ適当に書き換える（例: `my_secret_key_12345_long_enough`）。  
**MONGO_URI** はそのまま `mongodb://localhost:27017/nexus` でOK。

### 3. サーバーとクライアントを起動

**ターミナル1（サーバー）**
```bash
cd server
npm install
npm start
```

**ターミナル2（クライアント）**
```bash
cd client
npm install
npm run dev
```

ブラウザで http://localhost:5173 を開く。

---

止めるとき: `docker compose down` で MongoDB を止められます。
