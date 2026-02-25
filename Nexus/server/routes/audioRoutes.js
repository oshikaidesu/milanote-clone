const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const { promisify } = require('util');
const execFileAsync = promisify(execFile);

const UPLOAD_DIR = path.join(__dirname, '../public/uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const ext = path.extname(file.originalname);
    cb(null, `audio-${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 }, // 200MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['.wav', '.mp3', '.ogg', '.flac', '.aiff', '.aif'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('audio files only'));
  },
});

/** ffmpeg で波形画像を生成する。失敗しても null を返すだけ */
async function generateWaveform(inputPath, baseName) {
  const waveformFilename = `${baseName}-waveform.png`;
  const waveformPath = path.join(UPLOAD_DIR, waveformFilename);
  try {
    await execFileAsync('ffmpeg', [
      '-i', inputPath,
      '-filter_complex', 'showwavespic=s=600x80:colors=#6366f1[out]',
      '-map', '[out]',
      '-frames:v', '1',
      '-y', waveformPath,
    ]);
    return { waveformFilename, waveformUrl: `/uploads/${waveformFilename}` };
  } catch (e) {
    console.warn('waveform generation failed:', e.message);
    return { waveformFilename: null, waveformUrl: null };
  }
}

// POST /api/audio/upload
router.post('/upload', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

  let originalName = req.file.originalname;
  try {
    originalName = Buffer.from(originalName, 'latin1').toString('utf8');
  } catch { /* そのまま使用 */ }

  const ext = path.extname(req.file.filename).toLowerCase();
  const baseName = req.file.filename.replace(/\.[^.]+$/, '');

  // WAV 以外はそのまま（MP3変換不要）、波形だけ生成
  if (ext !== '.wav') {
    const { waveformUrl } = await generateWaveform(req.file.path, baseName);
    return res.json({
      mp3Url: `/uploads/${req.file.filename}`,
      mp3Filename: req.file.filename,
      wavFilename: null,
      waveformUrl,
      originalName,
      size: req.file.size,
    });
  }

  // WAV → MP3 変換 + 波形生成（並列）
  const mp3Filename = `${baseName}.mp3`;
  const mp3Path = path.join(UPLOAD_DIR, mp3Filename);

  try {
    await execFileAsync('ffmpeg', [
      '-i', req.file.path,
      '-codec:a', 'libmp3lame', '-qscale:a', '2',
      '-y', mp3Path,
    ]);
  } catch (err) {
    console.error('ffmpeg mp3 error:', err.message);
    const { waveformUrl } = await generateWaveform(req.file.path, baseName);
    return res.json({
      mp3Url: `/uploads/${req.file.filename}`,
      mp3Filename: req.file.filename,
      wavFilename: req.file.filename,
      waveformUrl,
      originalName,
      size: req.file.size,
      conversionError: true,
    });
  }

  const { waveformUrl } = await generateWaveform(mp3Path, baseName);

  res.json({
    mp3Url: `/uploads/${mp3Filename}`,
    mp3Filename,
    wavFilename: req.file.filename,
    waveformUrl,
    originalName,
    size: req.file.size,
  });
});

// GET /api/audio/:filename/download
router.get('/:filename/download', (req, res) => {
  const filePath = path.join(UPLOAD_DIR, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'File not found' });
  const downloadName = req.query.name || req.params.filename;
  const encoded = encodeURIComponent(downloadName).replace(/'/g, '%27');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encoded}`);
  res.sendFile(filePath);
});

module.exports = router;
