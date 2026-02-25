const express = require('express');
const router = express.Router();
const {
    createCanvas,
    getCanvases,
    getCanvasById,
    updateCanvas,
    getTrashedCanvases,
    updateCanvasStatus,
    getCanvasUsers,
} = require('../controllers/canvasController');
const optionalAuth = require('../middleware/optionalAuth');
const auth = require('../middleware/authMiddleware');
const requireProjectMember = require('../middleware/requireProjectMember');
const requireMember = require('../middleware/requireMember');

// @route   POST /api/canvases
router.post('/', optionalAuth, createCanvas);

// @route   GET /api/canvases
router.get('/', optionalAuth, getCanvases);

// @route   GET /api/canvases/trash
router.get('/trash', optionalAuth, getTrashedCanvases);

// @route   GET /api/canvases/:id — プロジェクト所属の場合はメンバーチェック
router.get('/:id', optionalAuth, requireProjectMember, getCanvasById);

// @route   PUT /api/canvases/:id — 登録済みメンバーのみ書き込み可
router.put('/:id', optionalAuth, requireMember, requireProjectMember, updateCanvas);

// @route   PATCH /api/canvases/:id/status
router.patch('/:id/status', optionalAuth, requireProjectMember, updateCanvasStatus);

// @route   GET /api/canvases/:id/users — キャンバス参加者一覧（管理者用）
router.get('/:id/users', getCanvasUsers);

module.exports = router;