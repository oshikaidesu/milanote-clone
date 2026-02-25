/**
 * ゲストユーザーの書き込みを拒否するミドルウェア
 * optionalAuth の後に使用する
 * - isGuest フラグがある場合は 401 を返す
 * - 認証済みユーザー（JWT or member:）は通過
 */
module.exports = function requireMember(req, res, next) {
  if (req.user && req.user.isGuest) {
    return res.status(401).json({ msg: '書き込みには登録済みのメンバーIDが必要です' });
  }
  next();
};
