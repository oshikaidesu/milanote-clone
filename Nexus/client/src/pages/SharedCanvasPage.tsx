import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuthStore } from '@/store/authStore';
import { useCanvasStore } from '@/store/canvasStore';
import { verifyMember } from '@/lib/api';
import InfiniteCanvasPage from './infinite-canvas';
import { Pencil, X } from 'lucide-react';

// ---- メンバーIDゲート（未認証時） ----
function MemberGate({ onEnter }: { onEnter: () => void }) {
  const { login } = useAuthStore();
  const [memberId, setMemberId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = memberId.trim();
    if (!trimmed) { setError('IDを入力してください'); return; }
    setLoading(true);
    setError('');
    try {
      const member = await verifyMember(trimmed);
      // authStore に仮トークンとしてセット（サーバー認証なしの簡易ログイン）
      login('member:' + member.userId, {
        id: member.userId,
        name: member.displayName,
        username: member.userId,
      });
      onEnter();
    } catch {
      setError('そのIDは登録されていません。管理者に確認してください。');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 flex items-center justify-center bg-black/75 backdrop-blur-sm" style={{ zIndex: 9999 }}>
      <div className="bg-gray-900 rounded-2xl p-8 w-full max-w-sm shadow-2xl space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-bold text-white">キャンバスに参加</h1>
          <p className="text-sm text-gray-400">管理者から受け取ったIDを入力してください</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-300">ユーザーID</label>
            <input
              className={`w-full bg-gray-800 border rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-gray-500 transition-colors ${error ? 'border-red-500' : 'border-gray-700'}`}
              placeholder="例: taro_suzuki"
              value={memberId}
              onChange={e => { setMemberId(e.target.value); setError(''); }}
              autoFocus
              autoComplete="off"
              disabled={loading}
            />
            {error && <p className="text-red-400 text-xs">{error}</p>}
          </div>
          <div className="bg-gray-800 rounded-lg px-4 py-3 text-xs text-gray-400">
            <p>管理者から指定されたIDを入力してください。</p>
            <p className="mt-1">一度入力するとこの端末では次回から自動でログインされます。</p>
          </div>
          <button
            type="submit"
            disabled={!memberId.trim() || loading}
            className="w-full py-2.5 rounded-lg bg-white text-black font-medium text-sm hover:bg-gray-200 transition-colors disabled:opacity-40"
          >
            {loading ? '確認中...' : '入る'}
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
}

// ---- 名前変更モーダル ----
function EditNameModal({ onClose }: { onClose: () => void }) {
  const { user, setUser } = useAuthStore();
  const { shapes, updateShape } = useCanvasStore();
  const [draft, setDraft] = useState(user?.name ?? '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !user) return;
    shapes
      .filter(s => s.author === user.name)
      .forEach(s => updateShape({ id: s.id, author: trimmed }));
    setUser({ ...user, name: trimmed });
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm" style={{ zIndex: 9999 }}>
      <div className="bg-gray-900 rounded-2xl p-6 w-full max-w-xs shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-white font-semibold">表示名を変更</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-300">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSave} className="space-y-3">
          <input
            className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:border-gray-500"
            value={draft}
            onChange={e => setDraft(e.target.value)}
            autoFocus
            maxLength={20}
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 rounded-lg bg-gray-800 text-gray-300 text-sm hover:bg-gray-700 transition-colors"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={!draft.trim()}
              className="flex-1 py-2 rounded-lg bg-white text-black text-sm font-medium hover:bg-gray-200 transition-colors disabled:opacity-40"
            >
              保存
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

// ---- 左上バッジ（名前表示・変更） ----
export function UserBadge() {
  const { user } = useAuthStore();
  const [showEditModal, setShowEditModal] = useState(false);

  if (!user) return null;

  return (
    <>
      <div className="fixed top-4 left-4 z-40 flex items-center gap-1 bg-black/60 backdrop-blur-sm rounded-full px-3 py-1.5">
        <button
          onClick={() => setShowEditModal(true)}
          className="flex items-center gap-1.5 text-white text-sm hover:text-gray-200 transition-colors"
        >
          <span className="max-w-[120px] truncate">{user.name}</span>
          <Pencil className="w-3 h-3 text-gray-400 flex-shrink-0" />
        </button>
      </div>
      {showEditModal && <EditNameModal onClose={() => setShowEditModal(false)} />}
    </>
  );
}

// ---- メインページ ----
export default function SharedCanvasPage() {
  const { isAuthenticated, user, logout } = useAuthStore();
  // 認証済みでも name が未設定・Guest の場合は再ログインさせる
  const isValidUser = isAuthenticated && user?.name && user.name !== 'Guest';
  const [entered, setEntered] = useState(isValidUser);

  const handleEnter = () => setEntered(true);

  if (!entered) {
    // 不正なセッションをクリアしてからゲートを表示
    if (isAuthenticated && !isValidUser) logout();
    return <MemberGate onEnter={handleEnter} />;
  }

  return <InfiniteCanvasPage />;
}
