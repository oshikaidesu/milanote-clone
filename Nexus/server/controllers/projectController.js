const Project = require('../models/Project');
const Canvas = require('../models/Canvas');
const User = require('../models/User');

// POST /api/projects — プロジェクト作成（管理者パスワード必須）
const createProject = async (req, res) => {
  try {
    const adminPw = req.header('X-Admin-Password');
    if (!adminPw || adminPw !== process.env.ADMIN_PASSWORD) {
      return res.status(403).json({ msg: '管理者パスワードが正しくありません' });
    }
    const { name, isPrivate } = req.body;
    if (!name) return res.status(400).json({ msg: 'プロジェクト名は必須です' });

    const project = await Project.create({
      name,
      isPrivate: isPrivate !== false,
    });
    res.status(201).json(project);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// GET /api/projects — 全プロジェクト一覧
const getProjects = async (req, res) => {
  try {
    const projects = await Project.find()
      .populate('canvases', 'name updatedAt')
      .sort({ createdAt: -1 });
    res.json(projects);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// GET /api/projects/:id — プロジェクト詳細
const getProjectById = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('canvases', 'name updatedAt');

    if (!project) return res.status(404).json({ msg: 'プロジェクトが見つかりません' });

    res.json(project);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// POST /api/projects/:id/members — メンバー追加（管理者パスワード必須）
const addMember = async (req, res) => {
  try {
    const adminPw = req.header('X-Admin-Password');
    if (!adminPw || adminPw !== process.env.ADMIN_PASSWORD) {
      return res.status(403).json({ msg: '管理者パスワードが正しくありません' });
    }
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ msg: 'プロジェクトが見つかりません' });

    const { username } = req.body;
    if (!username) return res.status(400).json({ msg: 'username は必須です' });

    const targetUser = await User.findOne({ username: username.trim().toLowerCase() });
    if (!targetUser) return res.status(404).json({ msg: 'ユーザーが見つかりません' });

    if (project.members.map(id => id.toString()).includes(targetUser._id.toString())) {
      return res.status(400).json({ msg: 'すでにメンバーです' });
    }

    project.members.push(targetUser._id);
    await project.save();

    const updated = await Project.findById(project._id)
      .populate('owner', 'name username nickname avatarUrl')
      .populate('members', 'name username nickname avatarUrl');
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// DELETE /api/projects/:id/members/:userId — メンバー削除（管理者パスワード必須）
const removeMember = async (req, res) => {
  try {
    const adminPw = req.header('X-Admin-Password');
    if (!adminPw || adminPw !== process.env.ADMIN_PASSWORD) {
      return res.status(403).json({ msg: '管理者パスワードが正しくありません' });
    }
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ msg: 'プロジェクトが見つかりません' });
    if (project.owner.toString() === req.params.userId) {
      return res.status(400).json({ msg: 'オーナー自身は削除できません' });
    }

    project.members = project.members.filter(m => m.toString() !== req.params.userId);
    await project.save();

    const updated = await Project.findById(project._id)
      .populate('owner', 'name username nickname avatarUrl')
      .populate('members', 'name username nickname avatarUrl');
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// POST /api/projects/:id/canvases — プロジェクト内にキャンバス作成（管理者パスワード必須）
const createProjectCanvas = async (req, res) => {
  try {
    const adminPw = req.header('X-Admin-Password');
    if (!adminPw || adminPw !== process.env.ADMIN_PASSWORD) {
      return res.status(403).json({ msg: '管理者パスワードが正しくありません' });
    }

    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ msg: 'プロジェクトが見つかりません' });

    const { name } = req.body;
    if (!name) return res.status(400).json({ msg: 'キャンバス名は必須です' });

    const canvas = await Canvas.create({
      name,
      project: project._id,
    });

    project.canvases.push(canvas._id);
    await project.save();

    res.status(201).json(canvas);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// DELETE /api/projects/:id — プロジェクト削除（管理者パスワード必須）
const deleteProject = async (req, res) => {
  try {
    const adminPw = req.header('X-Admin-Password');
    if (!adminPw || adminPw !== process.env.ADMIN_PASSWORD) {
      return res.status(403).json({ msg: '管理者パスワードが正しくありません' });
    }
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ msg: 'プロジェクトが見つかりません' });
    await project.deleteOne();
    res.json({ msg: 'プロジェクトを削除しました' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

module.exports = { createProject, getProjects, getProjectById, addMember, removeMember, createProjectCanvas, deleteProject };
