const express = require("express");
const router = express.Router();
const {
  registerUser,
  loginUser,
  getMe,
  changePassword,
  loginSimple,
  adminCreateUser,
  adminGetUsers,
  updateProfile,
} = require("../controllers/authController");
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const AVATAR_DIR = path.join(__dirname, '../public/uploads/avatars');
if (!fs.existsSync(AVATAR_DIR)) fs.mkdirSync(AVATAR_DIR, { recursive: true });

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, AVATAR_DIR),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${unique}${ext}`);
  },
});
const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('image files only'));
  },
});
const auth = require("../middleware/authMiddleware");
const passport = require("passport");
const jwt = require("jsonwebtoken");

//
// AUTH ROUTES
//

// Register
router.post("/register", registerUser);

// Login
router.post("/login", loginUser);

// Simple login (username only, admin-created accounts)
router.post("/login-simple", loginSimple);

// Change password
router.put("/change-password", auth, changePassword);

// Google OAuth start
router.get(
  "/google",
  passport.authenticate("google", { scope: ["profile", "email"] })
);

//
// GOOGLE CALLBACK — defensive fixed version
//
router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: "/login",
    session: false,
  }),
  async (req, res) => {
    try {
      if (!req.user || !req.user._id) {
        console.error("OAuth Error: User missing in callback.");
        // If CLIENT_URL missing, use root path so redirect is safe
        const safeFrontend = process.env.CLIENT_URL || "/";
        return res.redirect(`${safeFrontend}login?error=NoUser`);
      }

      // Create token
      const token = jwt.sign(
        { user: { id: req.user._id } },
        process.env.JWT_SECRET,
        { expiresIn: "5d" }
      );

      // FRONTEND URL: support common env names and fallback, but log if missing
      const frontendUrl =
        process.env.CLIENT_URL || process.env.FRONTEND_URL || process.env.VITE_CLIENT_URL || null;

      if (!frontendUrl) {
        console.error(
          "FATAL: CLIENT_URL not defined in environment. Set CLIENT_URL to your frontend URL (e.g. https://your-frontend.vercel.app)."
        );
        // Fallback to absolute safe path on same host (avoids creating 'undefined' path)
        const fallback = `/login/success/${req.user._id}?token=${encodeURIComponent(token)}`;
        console.warn("Using fallback redirect:", fallback);
        return res.redirect(fallback);
      }

      // Redirect to frontend success page (encode token)
      const redirectUrl = `${frontendUrl.replace(/\/$/, "")}/google-auth-success?token=${encodeURIComponent(token)}`;

      console.log("OAuth Redirect →", redirectUrl);

      return res.redirect(redirectUrl);
    } catch (err) {
      console.error("Google OAuth Error:", err.message);

      const safeFrontend = process.env.CLIENT_URL || "/";
      return res.redirect(`${safeFrontend}login?error=OAuthFailed`);
    }
  }
);

// Get user info
router.get("/me", auth, getMe);

// Admin: ユーザー一覧取得（X-Admin-Password ヘッダーで認証）
router.get("/admin/users", adminGetUsers);

// Admin: ユーザー作成（X-Admin-Password ヘッダーで認証）
router.post("/admin/create-user", adminCreateUser);

// Profile: ニックネーム更新
router.patch("/profile", auth, updateProfile);

// Profile: アバター画像アップロード
router.post("/profile/avatar", auth, uploadAvatar.single('avatar'), async (req, res) => {
  if (!req.file) return res.status(400).json({ msg: 'No file uploaded' });
  const User = require('../models/User');
  const avatarUrl = `/uploads/avatars/${req.file.filename}`;
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { avatarUrl },
    { new: true, select: '-password' }
  );
  res.json({ avatarUrl: user.avatarUrl, user });
});

module.exports = router;
