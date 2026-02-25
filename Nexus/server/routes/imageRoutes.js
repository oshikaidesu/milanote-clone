const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const UPLOAD_DIR = path.join(__dirname, '../public/uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('image files only'));
  },
});

// POST /api/images/upload
// multipart/form-data { file: <image> }
// returns { url, filename, originalName }
router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  const url = `/uploads/${req.file.filename}`;
  // multer が latin1 で受け取った originalname を UTF-8 に再デコード
  let originalName = req.file.originalname;
  try {
    originalName = Buffer.from(originalName, 'latin1').toString('utf8');
  } catch {
    // デコード失敗時はそのまま使用
  }
  res.json({
    url,
    filename: req.file.filename,
    originalName,
    size: req.file.size,
  });
});

// GET /api/images/:filename/download
// forces download with original filename stored in query ?name=xxx
router.get('/:filename/download', (req, res) => {
  const filePath = path.join(UPLOAD_DIR, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'File not found' });
  const downloadName = req.query.name || req.params.filename;
  // RFC 5987 形式で UTF-8 ファイル名を指定（日本語ファイル名の文字化け対策）
  const encoded = encodeURIComponent(downloadName).replace(/'/g, '%27');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encoded}`);
  res.sendFile(filePath);
});

module.exports = router;
