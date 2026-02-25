import { useState } from 'react';
import { useUserStore } from '@/store/userStore';
import { verifyMember } from '@/lib/api';

interface UserSetupModalProps {
  onEnter: () => void;
}

export function UserSetupModal({ onEnter }: UserSetupModalProps) {
  const { setUser } = useUserStore();
  const [userId, setUserId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = userId.trim();
    if (!trimmed) { setError('IDを入力してください'); return; }

    setLoading(true);
    setError('');
    try {
      const member = await verifyMember(trimmed);
      setUser(member.userId, member.displayName);
      onEnter();
    } catch {
      setError('そのIDは登録されていません。管理者に確認してください。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm">
      <div className="bg-gray-900 rounded-2xl p-8 w-full max-w-sm shadow-2xl space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-bold text-white">キャンバスに参加</h1>
          <p className="text-sm text-gray-400">管理者から受け取ったIDを入力してください</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-gray-300">
              ユーザーID
            </label>
            <input
              className={`w-full bg-gray-800 border rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-gray-500 transition-colors ${error ? 'border-red-500' : 'border-gray-700'}`}
              placeholder="例: taro_suzuki"
              value={userId}
              onChange={e => { setUserId(e.target.value); setError(''); }}
              autoFocus
              autoComplete="off"
              disabled={loading}
            />
            {error && <p className="text-red-400 text-xs">{error}</p>}
          </div>

          <div className="bg-gray-800 rounded-lg px-4 py-3 text-xs text-gray-400">
            <p>TwitterのIDなど、管理者から指定されたIDを入力してください。</p>
            <p className="mt-1">一度入力するとこの端末では次回から自動でログインされます。</p>
          </div>

          <button
            type="submit"
            disabled={!userId.trim() || loading}
            className="w-full py-2.5 rounded-lg bg-white text-black font-medium text-sm hover:bg-gray-200 transition-colors disabled:opacity-40"
          >
            {loading ? '確認中...' : '入る'}
          </button>
        </form>
      </div>
    </div>
  );
}
