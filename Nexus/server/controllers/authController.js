const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const registerUser = async (req, res) => {
  const { name, username, password } = req.body;

    try {
        const normalizedUsername = (username || '').trim().toLowerCase();
        if (!normalizedUsername) {
            return res.status(400).json({ msg: 'Username is required' });
        }

        let user = await User.findOne({ username: normalizedUsername });
        if (user) {
            return res.status(400).json({ msg: 'Username already taken' });
        }

        user = new User({
            name: name || normalizedUsername,
            username: normalizedUsername,
            password,
        });

        await user.save();

        const payload = { user: { id: user.id } };
        jwt.sign(
            payload,
            process.env.JWT_SECRET,
            { expiresIn: '5d' },
            (err, token) => {
                if (err) throw err;
                res.status(201).json({
                    token,
                    user: {
                        id: user.id,
                        name: user.name,
                        username: user.username,
                    },
                });
            }
        );
    } catch (err) {
        console.error(err);
        res.status(500).json({ msg: 'Server error' });
    }
};

const loginUser = async (req, res) => {
  const { username, password } = req.body;

    try {
        const normalizedUsername = (username || '').trim().toLowerCase();
        if (!normalizedUsername) {
            return res.status(400).json({ msg: 'Username is required' });
        }

        let user = await User.findOne({ username: normalizedUsername }).select('+password');
        if (!user) {
            return res.status(400).json({ msg: 'Invalid credentials' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ msg: 'Invalid credentials' });
        }

        const payload = { user: { id: user.id } };
        jwt.sign(
            payload,
            process.env.JWT_SECRET,
            { expiresIn: '5d' },
            (err, token) => {
                if (err) throw err;
                res.json({
                    token,
                    user: {
                        id: user.id,
                        name: user.name,
                        username: user.username,
                    },
                });
            }
        );
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server error' });
    }
};

const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    res.json(user);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
};

const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (!currentPassword || !newPassword) {
        return res.status(400).json({ msg: 'Please provide both current and new passwords.' });
    }

    try {
        const user = await User.findById(userId).select('+password');

        if (!user) {
            return res.status(404).json({ msg: 'User not found.' });
        }

        // If user signed up with Google, they don't have a password
        if (user.provider !== 'local') {
            return res.status(400).json({ msg: 'Cannot change password for accounts created with Google.' });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);

        if (!isMatch) {
            return res.status(401).json({ msg: 'Incorrect current password.' });
        }

        user.password = newPassword; // The pre-save hook in User.js will hash it
        await user.save();

        res.json({ msg: 'Password updated successfully.' });

    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

/** ユーザー名のみでログイン（管理者が事前作成したアカウントのみ許可） */
const loginSimple = async (req, res) => {
  const { username } = req.body;
  try {
    const normalizedUsername = (username || '').trim().toLowerCase();
    if (!normalizedUsername) {
      return res.status(400).json({ msg: 'Username is required' });
    }
    const user = await User.findOne({ username: normalizedUsername });
    if (!user) {
      return res.status(401).json({ msg: 'ユーザーが見つかりません' });
    }
    const payload = { user: { id: user.id } };
    jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '30d' }, (err, token) => {
      if (err) throw err;
      res.json({ token, user: { id: user.id, name: user.name, username: user.username } });
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

/** 管理者がユーザーを作成する（管理者パスワード必須） */
const adminCreateUser = async (req, res) => {
  try {
    const adminPw = req.header('X-Admin-Password');
    if (!adminPw || adminPw !== process.env.ADMIN_PASSWORD) {
      return res.status(403).json({ msg: '管理者パスワードが正しくありません' });
    }
    const { username, name, nickname } = req.body;
    if (!username || !name) {
      return res.status(400).json({ msg: 'username と name は必須です' });
    }
    const normalized = username.trim().toLowerCase();
    const exists = await User.findOne({ username: normalized });
    if (exists) return res.status(400).json({ msg: 'そのユーザー名は既に使われています' });

    const user = await User.create({
      username: normalized,
      name,
      nickname: nickname || null,
      password: Math.random().toString(36).slice(-10), // ダミーパスワード（login-simple 用）
    });

    res.status(201).json({
      id: user._id,
      username: user.username,
      name: user.name,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

/** 全ユーザー一覧取得（管理者パスワード必須） */
const adminGetUsers = async (req, res) => {
  try {
    const adminPw = req.header('X-Admin-Password');
    if (!adminPw || adminPw !== process.env.ADMIN_PASSWORD) {
      return res.status(403).json({ msg: '管理者パスワードが正しくありません' });
    }
    const users = await User.find({}).select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

/** ユーザー自身が nickname を更新する */
const updateProfile = async (req, res) => {
  try {
    const { nickname } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { nickname: nickname ?? null },
      { new: true, select: '-password' }
    );
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

module.exports = { registerUser, loginUser, getMe, changePassword, loginSimple, adminCreateUser, adminGetUsers, updateProfile };