const Canvas = require('../models/Canvas');

// @route   GET /api/canvases/:id
const getCanvasById = async (req, res) => {
  try {
    const canvas = await Canvas.findById(req.params.id);
    if (!canvas) return res.status(404).json({ msg: 'Canvas not found' });
    res.json(canvas);
  } catch (err) {
    console.error(err.message);
    if (err.kind === 'ObjectId') return res.status(404).json({ msg: 'Canvas not found' });
    res.status(500).send('Server Error');
  }
};

// @route   PUT /api/canvases/:id
const updateCanvas = async (req, res) => {
  const { name, data, backgroundColor, backgroundPattern } = req.body;
  try {
    let canvas = await Canvas.findById(req.params.id);
    if (!canvas) return res.status(404).json({ msg: 'Canvas not found' });

    if (name !== undefined) canvas.name = name;
    if (data !== undefined) {
      canvas.data = data;
      canvas.markModified('data'); // #region agent log - MongooseはObjectフィールドの変更を自動検知しないため必須
    }
    if (backgroundColor !== undefined) canvas.backgroundColor = backgroundColor;
    if (backgroundPattern !== undefined) canvas.backgroundPattern = backgroundPattern;

    canvas = await canvas.save();
    res.json(canvas);
  } catch (err) {
    console.error('--- ERROR IN updateCanvas ---', err.message);
    if (err.kind === 'ObjectId') return res.status(404).json({ msg: 'Canvas not found' });
    res.status(500).send('Server Error');
  }
};

// @route   PATCH /api/canvases/:id/status
const updateCanvasStatus = async (req, res) => {
  const { status } = req.body;
  const allowedStatuses = ['active', 'trashed', 'archived'];
  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ msg: 'Invalid status update.' });
  }
  try {
    const canvas = await Canvas.findById(req.params.id);
    if (!canvas) return res.status(404).json({ msg: 'Canvas not found' });
    canvas.status = status;
    await canvas.save();
    res.json(canvas);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};

// @route   GET /api/canvases (未使用だが残す)
const getCanvases = async (req, res) => {
  try {
    const canvases = await Canvas.find({ status: 'active' }).sort({ updatedAt: -1 });
    res.json(canvases);
  } catch (err) {
    res.status(500).send('Server Error');
  }
};

const getTrashedCanvases = async (req, res) => {
  try {
    const canvases = await Canvas.find({ status: 'trashed' }).sort({ updatedAt: -1 });
    res.json(canvases);
  } catch (err) {
    res.status(500).send('Server Error');
  }
};

// @route   POST /api/canvases (未使用だが残す)
const createCanvas = async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ msg: 'Canvas name is required' });
  try {
    const canvas = await Canvas.create({ name });
    res.status(201).json(canvas);
  } catch (err) {
    res.status(500).json({ message: err.message || 'Server Error' });
  }
};

// @route   GET /api/canvases/:id/users — キャンバス参加者一覧（管理者用）
const getCanvasUsers = async (req, res) => {
  try {
    const adminPw = req.header('X-Admin-Password');
    if (!adminPw || adminPw !== process.env.ADMIN_PASSWORD) {
      return res.status(403).json({ msg: '管理者パスワードが正しくありません' });
    }
    const canvas = await Canvas.findById(req.params.id);
    if (!canvas) return res.status(404).json({ msg: 'Canvas not found' });

    const shapes = canvas.data?.shapes ?? [];
    const userMap = {};
    for (const shape of shapes) {
      if (shape.author) {
        if (!userMap[shape.author]) {
          userMap[shape.author] = { displayName: shape.author, shapeCount: 0 };
        }
        userMap[shape.author].shapeCount++;
      }
    }
    res.json(Object.values(userMap));
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};

module.exports = {
  createCanvas,
  getCanvases,
  getCanvasById,
  updateCanvas,
  getTrashedCanvases,
  updateCanvasStatus,
  getCanvasUsers,
};
