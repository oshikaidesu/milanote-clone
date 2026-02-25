const express = require('express');
const router = express.Router();
const optionalAuth = require('../middleware/optionalAuth');
const {
  createProject,
  getProjects,
  getProjectById,
  addMember,
  removeMember,
  createProjectCanvas,
  deleteProject,
} = require('../controllers/projectController');

// 一覧・詳細はゲストでも閲覧可
router.get('/', optionalAuth, getProjects);
router.get('/:id', optionalAuth, getProjectById);

// 作成・削除は X-Admin-Password ヘッダーで認証
router.post('/', createProject);
router.delete('/:id', deleteProject);

// メンバー管理・キャンバス作成は X-Admin-Password ヘッダーで認証
router.post('/:id/members', addMember);
router.delete('/:id/members/:userId', removeMember);
router.post('/:id/canvases', optionalAuth, createProjectCanvas);

module.exports = router;
