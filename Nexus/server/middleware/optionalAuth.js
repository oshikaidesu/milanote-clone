const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Member = require('../models/Member');

/**
 * 認証ミドルウェア
 * - Bearer JWT（通常ユーザー）→ req.user にセット
 * - Bearer member:<userId>（メンバーIDゲート経由）→ メンバーDB確認後 req.user にセット
 * - どちらもなし → ゲストとして通過（読み取り専用操作用）
 */
module.exports = async function (req, res, next) {
  const authHeader = req.header('Authorization');

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];

    // member: プレフィックスのトークン（メンバーIDゲート経由）
    if (token.startsWith('member:')) {
      const memberId = token.slice('member:'.length);
      try {
        const member = await Member.findOne({ userId: memberId });
        if (!member) return res.status(401).json({ msg: '登録されていないメンバーIDです' });
        req.user = { id: member._id.toString(), name: member.displayName, isMember: true };
        return next();
      } catch (err) {
        return res.status(500).json({ msg: 'Server error' });
      }
    }

    // 通常 JWT
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded.user;
      return next();
    } catch (err) {
      // トークン無効 → ゲスト扱い（後続のミドルウェアで制限）
    }
  }

  // 認証なし → ゲストユーザーとして通過
  try {
    let guest = await User.findOne({ username: 'guest' });
    if (!guest) {
      guest = await User.create({
        name: 'Guest',
        username: 'guest',
        password: 'guest_' + Date.now(),
        provider: 'local',
      });
    }
    req.user = { id: guest._id.toString(), isGuest: true };
    next();
  } catch (err) {
    console.error('optionalAuth guest error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};
