const mongoose = require('mongoose');

// 管理者が事前登録するメンバー（TwitterIDなど）
const MemberSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  displayName: {
    type: String,
    required: true,
    trim: true,
  },
}, { timestamps: true });

module.exports = mongoose.model('Member', MemberSchema);
