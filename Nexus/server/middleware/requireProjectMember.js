// シンプル共有キャンバスモデルではメンバー制限なし — 常に通過
module.exports = function requireProjectMember(req, res, next) {
  next();
};
