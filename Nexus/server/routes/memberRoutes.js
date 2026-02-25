const express = require('express');
const router = express.Router();
const Member = require('../models/Member');

const checkAdmin = (req, res) => {
  const pw = req.header('X-Admin-Password');
  if (!pw || pw !== process.env.ADMIN_PASSWORD) {
    res.status(403).json({ msg: '管理者パスワードが正しくありません' });
    return false;
  }
  return true;
};

// GET /api/members — 全メンバー一覧（管理者用）
router.get('/', async (req, res) => {
  if (!checkAdmin(req, res)) return;
  try {
    const members = await Member.find().sort({ createdAt: -1 });
    res.json(members);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// POST /api/members — メンバー登録（管理者用）
router.post('/', async (req, res) => {
  if (!checkAdmin(req, res)) return;
  const { userId, displayName } = req.body;
  if (!userId || !displayName) {
    return res.status(400).json({ msg: 'userId と displayName は必須です' });
  }
  try {
    const member = await Member.create({ userId: userId.trim(), displayName: displayName.trim() });
    res.status(201).json(member);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ msg: 'そのIDはすでに登録されています' });
    }
    res.status(500).json({ msg: 'Server error' });
  }
});

// DELETE /api/members/:userId — メンバー削除（管理者用）
router.delete('/:userId', async (req, res) => {
  if (!checkAdmin(req, res)) return;
  try {
    await Member.deleteOne({ userId: req.params.userId });
    res.json({ msg: '削除しました' });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// POST /api/members/verify — IDが登録済みか確認（ユーザー用）
router.post('/verify', async (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ msg: 'userId は必須です' });
  try {
    const member = await Member.findOne({ userId: userId.trim() });
    if (!member) return res.status(404).json({ msg: 'そのIDは登録されていません' });
    res.json({ userId: member.userId, displayName: member.displayName });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;
