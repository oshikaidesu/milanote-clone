const express = require('express');
const http = require('http');
const dotenv = require('dotenv');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');
const net = require('net');
const { Server: SocketServer } = require('socket.io');

dotenv.config();

/** Docker 用: MongoDB のポートが開くまで待つ（固定秒数より確実） */
function waitForMongoPort(uri, maxAttempts = 60, intervalMs = 2000) {
  const m = uri && uri.match(/^mongodb:\/\/([^:/]+):(\d+)/);
  if (!m) return Promise.resolve();
  const [, host, port] = m;
  const portNum = parseInt(port, 10);
  return new Promise((resolve, reject) => {
    let attempts = 0;
    function tryConnect() {
      const socket = net.createConnection(portNum, host, () => {
        socket.destroy();
        console.log(`MongoDB at ${host}:${portNum} is accepting connections.`);
        resolve();
      });
      socket.on('error', () => {
        attempts++;
        if (attempts >= maxAttempts) {
          reject(new Error(`MongoDB at ${host}:${portNum} did not become ready in time.`));
          return;
        }
        console.log(`Waiting for MongoDB at ${host}:${portNum}... (${attempts}/${maxAttempts})`);
        setTimeout(tryConnect, intervalMs);
      });
    }
    tryConnect();
  });
}

// --- Google OAuth Environment Variable Logging ---
console.log("--- Loading Google OAuth Environment Variables ---");
console.log("GOOGLE_CLIENT_ID:", process.env.GOOGLE_CLIENT_ID ? "Loaded" : "MISSING");
console.log("GOOGLE_CLIENT_SECRET:", process.env.GOOGLE_CLIENT_SECRET ? "Loaded" : "MISSING");
console.log("GOOGLE_CALLBACK_URL:", process.env.GOOGLE_CALLBACK_URL || "MISSING");
console.log("CLIENT_URL (Frontend Redirect):", process.env.CLIENT_URL || "MISSING");
console.log("-------------------------------------------------");

// Validate Environment Variables
if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
  console.error('FATAL ERROR: MONGO_URI and JWT_SECRET must be defined in .env file');
  console.log('DEBUG: MONGO_URI:', process.env.MONGO_URI ? 'DEFINED' : 'UNDEFINED');
  console.log('DEBUG: JWT_SECRET:', process.env.JWT_SECRET ? 'DEFINED' : 'UNDEFINED');
  process.exit(1);
}

const authRoutes = require('./routes/authRoutes');
const canvasRoutes = require('./routes/canvasRoutes');
const contactRoutes = require('./routes/contactRoutes');
const userRoutes = require('./routes/userRoutes');
const subscriptionRoutes = require('./routes/subscriptionRoutes');
const suggestionRoutes = require('./routes/suggestionRoutes');
const ogpRoutes = require('./routes/ogpRoutes');
const imageRoutes = require('./routes/imageRoutes');
const audioRoutes = require('./routes/audioRoutes');
const projectRoutes = require('./routes/projectRoutes');
const memberRoutes = require('./routes/memberRoutes');
const passport = require('passport');

// Passport config
require('./config/passport')(passport);



const app = express();
const httpServer = http.createServer(app);

const io = new SocketServer(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id);

  socket.on('join-canvas', (canvasId) => {
    socket.join(`canvas:${canvasId}`);
    console.log(`${socket.id} joined canvas:${canvasId}`);
  });

  socket.on('shape-add', ({ canvasId, shape }) => {
    socket.to(`canvas:${canvasId}`).emit('shape-add', shape);
  });

  socket.on('shape-update', ({ canvasId, shape }) => {
    socket.to(`canvas:${canvasId}`).emit('shape-update', shape);
  });

  socket.on('shape-delete', ({ canvasId, shapeId }) => {
    socket.to(`canvas:${canvasId}`).emit('shape-delete', shapeId);
  });

  socket.on('disconnect', () => {
    console.log('Socket disconnected:', socket.id);
  });
});

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ limit: '5mb', extended: true }));

// Passport middleware
app.use(passport.initialize());

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

const connectDB = async (retries = 3) => {
  const opts = {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  };
  for (let i = 0; i < retries; i++) {
    try {
      await mongoose.connect(process.env.MONGO_URI, opts);
      console.log('MongoDB Connected...');
      return;
    } catch (err) {
      console.error(`MongoDB Connection Error (attempt ${i + 1}/${retries}):`, err.message);
      if (i < retries - 1) {
        console.log('Retrying in 2 seconds...');
        await new Promise((r) => setTimeout(r, 2000));
      } else {
        console.error('MongoDB could not connect. Start MongoDB (e.g. run `mongod` or use Docker).');
        process.exit(1);
      }
    }
  }
};

app.use('/api/auth', authRoutes);
app.use('/api/canvases', canvasRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/users', userRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.use('/api/suggestions', suggestionRoutes);
app.use('/api/ogp', ogpRoutes);
app.use('/api/images', imageRoutes);
app.use('/api/audio', audioRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/members', memberRoutes);

app.get('/', (req, res) => {
  res.send('API is running...');
});

const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV !== 'test') {
  (async () => {
    // Docker で mongodb サービス名でつなぐとき、ポートが開くまで待つ
    if (process.env.MONGO_URI && process.env.MONGO_URI.includes('mongodb://mongodb')) {
      await waitForMongoPort(process.env.MONGO_URI).catch((err) => {
        console.error(err.message);
        process.exit(1);
      });
    }
    await connectDB();
    httpServer.listen(PORT, () => console.log(`Server started on port ${PORT}`));
  })();
}

module.exports = app;
