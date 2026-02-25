import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getProjects, createProject, deleteProject,
  createProjectCanvas, getProjectById,
  getCanvasUsers,
  getMembers, createMember, deleteMember,
  type ProjectData, type CanvasUser, type MemberData,
} from '@/lib/api';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Lock, Copy, Users, ChevronDown, ChevronRight, ExternalLink, Trash2 } from 'lucide-react';

const ADMIN_PW_KEY = 'nexus_admin_pw';

// ---- Cookie ユーティリティ ----
function setCookie(key: string, value: string) {
  const expires = new Date(Date.now() + 30 * 864e5).toUTCString();
  document.cookie = `${key}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}
function getCookie(key: string): string | null {
  const match = document.cookie.split('; ').find(r => r.startsWith(`${key}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}
function deleteCookie(key: string) {
  document.cookie = `${key}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
}

// ---- パスワードロック画面 ----
function PasswordGate({ onUnlock, error }: { onUnlock: (pw: string) => void; error: boolean }) {
  const [pw, setPw] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUnlock(pw);
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="bg-gray-900 rounded-2xl p-8 w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-2">
          <div className="bg-gray-800 rounded-full p-4">
            <Lock className="w-8 h-8 text-gray-300" />
          </div>
          <h1 className="text-xl font-bold text-white">管理者パネル</h1>
          <p className="text-sm text-gray-400">管理者パスワードを入力してください</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            type="password"
            placeholder="パスワード"
            value={pw}
            onChange={e => setPw(e.target.value)}
            className="bg-gray-800 border-gray-700 text-white"
            autoFocus
          />
          {error && <p className="text-red-400 text-xs">パスワードが正しくありません</p>}
          <Button type="submit" className="w-full">ログイン</Button>
        </form>
      </div>
    </div>
  );
}

// ---- キャンバスカード ----
function CanvasCard({
  canvas,
  adminPw,
  onDelete,
}: {
  canvas: { _id: string; name: string; updatedAt: string };
  adminPw: string;
  onDelete: (id: string) => void;
}) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const [users, setUsers] = useState<CanvasUser[] | null>(null);
  const [loading, setLoading] = useState(false);
  const url = `${window.location.origin}/canvas/${canvas._id}`;

  const handleExpand = async () => {
    if (!expanded && users === null) {
      setLoading(true);
      try {
        const u = await getCanvasUsers(adminPw, canvas._id);
        setUsers(u);
      } catch {
        setUsers([]);
      } finally {
        setLoading(false);
      }
    }
    setExpanded(v => !v);
  };

  return (
    <div className="bg-gray-800 rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 p-3">
        {/* 展開ボタン */}
        <button onClick={handleExpand} className="text-gray-400 hover:text-white flex-shrink-0">
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>

        {/* キャンバス名 */}
        <span className="flex-1 text-sm font-medium truncate">{canvas.name}</span>

        {/* URL コピー */}
        <button
          onClick={() => { navigator.clipboard.writeText(url); toast.success('URLをコピーしました'); }}
          className="text-blue-400 hover:text-blue-300 flex items-center gap-1 text-xs flex-shrink-0"
          title="URLをコピー"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>

        {/* 開く */}
        <button
          onClick={() => navigate(`/canvas/${canvas._id}`)}
          className="text-gray-400 hover:text-white flex-shrink-0"
          title="キャンバスを開く"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </button>

        {/* 削除 */}
        <button
          onClick={() => onDelete(canvas._id)}
          className="text-red-500 hover:text-red-400 flex-shrink-0"
          title="削除"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* URL 表示 */}
      <div className="px-3 pb-2">
        <div className="text-xs text-gray-500 font-mono truncate bg-gray-900 rounded px-2 py-1">{url}</div>
      </div>

      {/* 参加者一覧（展開時） */}
      {expanded && (
        <div className="border-t border-gray-700 px-3 py-2">
          <div className="flex items-center gap-1 text-xs text-gray-400 mb-2">
            <Users className="w-3 h-3" />
            <span>参加ユーザー</span>
          </div>
          {loading && <p className="text-xs text-gray-500">読み込み中...</p>}
          {!loading && users && users.length === 0 && (
            <p className="text-xs text-gray-500">まだ誰もオブジェクトを作成していません</p>
          )}
          {!loading && users && users.length > 0 && (
            <div className="space-y-1">
              {users.map(u => (
                <div key={u.displayName} className="flex items-center justify-between text-xs">
                  <span className="text-gray-300">{u.displayName}</span>
                  <span className="text-gray-500">{u.shapeCount} 個</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---- メイン管理画面 ----
export default function AdminPage() {
  const navigate = useNavigate();

  const [adminPw, setAdminPw] = useState<string | null>(() => getCookie(ADMIN_PW_KEY));
  const [unlocked, setUnlocked] = useState(false);
  const [pwError, setPwError] = useState(false);
  const [tab, setTab] = useState<'members' | 'projects'>('members');

  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [selectedProject, setSelectedProject] = useState<ProjectData | null>(null);
  const [newProjectName, setNewProjectName] = useState('');
  const [newCanvasName, setNewCanvasName] = useState('');

  const [members, setMembers] = useState<MemberData[]>([]);
  const [newMemberId, setNewMemberId] = useState('');
  const [newMemberName, setNewMemberName] = useState('');

  const tryUnlock = async (pw: string) => {
    try {
      const [p, m] = await Promise.all([getProjects(), getMembers(pw)]);
      setProjects(p);
      setMembers(m);
      setAdminPw(pw);
      setCookie(ADMIN_PW_KEY, pw);
      setUnlocked(true);
      setPwError(false);
    } catch {
      setPwError(true);
      deleteCookie(ADMIN_PW_KEY);
    }
  };

  useEffect(() => {
    if (adminPw && !unlocked) {
      tryUnlock(adminPw);
    }
  }, []);

  const handleLock = () => {
    deleteCookie(ADMIN_PW_KEY);
    setAdminPw(null);
    setUnlocked(false);
  };

  const handleCreateProject = async () => {
    if (!adminPw || !newProjectName) { toast.error('プロジェクト名は必須です'); return; }
    try {
      const p = await createProject(adminPw, newProjectName);
      setProjects(prev => [p, ...prev]);
      setNewProjectName('');
      toast.success(`プロジェクト "${p.name}" を作成しました`);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : '作成失敗');
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (!adminPw || !confirm('このプロジェクトを削除しますか？')) return;
    try {
      await deleteProject(adminPw, id);
      setProjects(prev => prev.filter(p => p._id !== id));
      if (selectedProject?._id === id) setSelectedProject(null);
      toast.success('プロジェクトを削除しました');
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : '削除失敗');
    }
  };

  const handleCreateCanvas = async () => {
    if (!adminPw || !selectedProject || !newCanvasName) return;
    try {
      await createProjectCanvas(adminPw, selectedProject._id, newCanvasName);
      const updated = await getProjectById(selectedProject._id);
      setSelectedProject(updated);
      setProjects(prev => prev.map(p => p._id === updated._id ? updated : p));
      setNewCanvasName('');
      toast.success('キャンバスを作成しました');
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : '作成失敗');
    }
  };

  const handleCreateMember = async () => {
    if (!adminPw || !newMemberId || !newMemberName) { toast.error('IDと表示名は必須です'); return; }
    try {
      const m = await createMember(adminPw, newMemberId, newMemberName);
      setMembers(prev => [m, ...prev]);
      setNewMemberId(''); setNewMemberName('');
      toast.success(`"${m.userId}" を登録しました`);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : '登録失敗');
    }
  };

  const handleDeleteMember = async (userId: string) => {
    if (!adminPw || !confirm(`"${userId}" を削除しますか？`)) return;
    try {
      await deleteMember(adminPw, userId);
      setMembers(prev => prev.filter(m => m.userId !== userId));
      toast.success('削除しました');
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : '削除失敗');
    }
  };

  const handleDeleteCanvas = async (canvasId: string) => {
    if (!confirm('このキャンバスを削除しますか？')) return;
    // キャンバス削除APIがあれば呼ぶ（今は楽観的UIのみ）
    if (selectedProject) {
      const updated = { ...selectedProject, canvases: selectedProject.canvases.filter(c => c._id !== canvasId) };
      setSelectedProject(updated);
      setProjects(prev => prev.map(p => p._id === updated._id ? updated : p));
    }
    toast.info('キャンバスをリストから削除しました');
  };

  if (!unlocked) {
    return <PasswordGate onUnlock={tryUnlock} error={pwError} />;
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-5xl mx-auto">
        {/* ヘッダー */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold">管理者パネル</h1>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              className="text-yellow-400 hover:text-yellow-300 text-xs"
              onClick={() => {
                // 全Cookieを削除してリロード
                document.cookie.split(';').forEach(c => {
                  const key = c.trim().split('=')[0];
                  document.cookie = `${key}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
                });
                window.location.reload();
              }}
            >
              Cookieをリセット
            </Button>
            <Button variant="ghost" onClick={() => navigate('/')}>← 戻る</Button>
            <Button variant="ghost" className="text-gray-400" onClick={handleLock}>
              <Lock className="w-4 h-4 mr-1" />ロック
            </Button>
          </div>
        </div>

        {/* タブ */}
        <div className="flex gap-2 mb-6 border-b border-gray-800 pb-2">
          <button
            onClick={() => setTab('members')}
            className={`px-4 py-2 rounded-t text-sm font-medium transition-colors ${tab === 'members' ? 'text-white border-b-2 border-white' : 'text-gray-500 hover:text-gray-300'}`}
          >
            メンバー管理
          </button>
          <button
            onClick={() => setTab('projects')}
            className={`px-4 py-2 rounded-t text-sm font-medium transition-colors ${tab === 'projects' ? 'text-white border-b-2 border-white' : 'text-gray-500 hover:text-gray-300'}`}
          >
            プロジェクト管理
          </button>
        </div>

        {/* メンバー管理タブ */}
        {tab === 'members' && (
          <div className="space-y-4">
            {/* 新規メンバー登録 */}
            <div className="bg-gray-900 rounded-xl p-5">
              <h2 className="text-lg font-semibold mb-3">メンバー登録</h2>
              <p className="text-xs text-gray-400 mb-3">TwitterのIDなど、ユーザーが覚えているIDを登録してください。</p>
              <div className="flex gap-2 mb-2">
                <Input
                  placeholder="ユーザーID (例: taro_suzuki)"
                  value={newMemberId}
                  onChange={e => setNewMemberId(e.target.value)}
                  className="bg-gray-800 border-gray-700"
                />
                <Input
                  placeholder="表示名 (例: たろう)"
                  value={newMemberName}
                  onChange={e => setNewMemberName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleCreateMember()}
                  className="bg-gray-800 border-gray-700"
                />
                <Button onClick={handleCreateMember} className="flex-shrink-0">登録</Button>
              </div>
            </div>

            {/* メンバー一覧 */}
            <div className="bg-gray-900 rounded-xl p-5">
              <h2 className="text-lg font-semibold mb-3">登録済みメンバー ({members.length})</h2>
              <div className="space-y-2">
                {members.map(m => (
                  <div key={m._id} className="flex items-center justify-between p-3 bg-gray-800 rounded-lg">
                    <div>
                      <span className="font-medium text-white">{m.displayName}</span>
                      <span className="text-gray-400 text-sm ml-2 font-mono">@{m.userId}</span>
                    </div>
                    <button
                      onClick={() => handleDeleteMember(m.userId)}
                      className="text-red-500 hover:text-red-400 p-1"
                      title="削除"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {members.length === 0 && (
                  <p className="text-gray-500 text-sm text-center py-4">登録済みメンバーがいません</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* プロジェクト管理タブ */}
        {tab === 'projects' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 左: プロジェクト一覧 */}
          <div className="space-y-4">
            {/* 新規プロジェクト作成 */}
            <div className="bg-gray-900 rounded-xl p-5">
              <h2 className="text-lg font-semibold mb-3">新規プロジェクト作成</h2>
              <div className="flex gap-2">
                <Input
                  placeholder="プロジェクト名"
                  value={newProjectName}
                  onChange={e => setNewProjectName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleCreateProject()}
                  className="bg-gray-800 border-gray-700"
                />
                <Button onClick={handleCreateProject}>作成</Button>
              </div>
            </div>

            {/* プロジェクト一覧 */}
            <div className="bg-gray-900 rounded-xl p-5">
              <h2 className="text-lg font-semibold mb-3">プロジェクト一覧 ({projects.length})</h2>
              <div className="space-y-2">
                {projects.map(p => (
                  <div
                    key={p._id}
                    className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors ${
                      selectedProject?._id === p._id ? 'bg-blue-900/60 border border-blue-700' : 'bg-gray-800 hover:bg-gray-700'
                    }`}
                    onClick={() => setSelectedProject(p)}
                  >
                    <div>
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-gray-400 mt-0.5">{p.canvases.length} キャンバス</div>
                    </div>
                    <button
                      className="text-red-500 hover:text-red-400 p-1"
                      onClick={e => { e.stopPropagation(); handleDeleteProject(p._id); }}
                      title="削除"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {projects.length === 0 && (
                  <p className="text-gray-500 text-sm text-center py-4">プロジェクトがありません</p>
                )}
              </div>
            </div>
          </div>

          {/* 右: 選択中プロジェクトの詳細 */}
          {selectedProject ? (
            <div className="space-y-4">
              <div className="bg-gray-900 rounded-xl p-5">
                <h2 className="text-lg font-semibold mb-4">{selectedProject.name}</h2>

                {/* キャンバス一覧 */}
                <h3 className="text-sm font-medium text-gray-400 mb-2">
                  キャンバス ({selectedProject.canvases.length})
                </h3>
                <div className="space-y-2 mb-4">
                  {selectedProject.canvases.map(c => (
                    <CanvasCard
                      key={c._id}
                      canvas={c}
                      adminPw={adminPw!}
                      onDelete={handleDeleteCanvas}
                    />
                  ))}
                  {selectedProject.canvases.length === 0 && (
                    <p className="text-gray-500 text-sm text-center py-3">キャンバスがありません</p>
                  )}
                </div>

                {/* キャンバス作成 */}
                <div className="flex gap-2 pt-3 border-t border-gray-800">
                  <Input
                    placeholder="新しいキャンバス名"
                    value={newCanvasName}
                    onChange={e => setNewCanvasName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleCreateCanvas()}
                    className="bg-gray-800 border-gray-700 text-sm"
                  />
                  <Button size="sm" onClick={handleCreateCanvas}>作成</Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-gray-900/50 rounded-xl p-5 flex items-center justify-center text-gray-600">
              <p>プロジェクトを選択してください</p>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
}
