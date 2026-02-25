import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { getProjects, getProjectById, type ProjectData } from '@/lib/api';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Frame, Lock, Users } from 'lucide-react';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:5001';

const AvatarImg = ({ avatarUrl, name, size = 24 }: { avatarUrl?: string | null; name: string; size?: number }) => {
  const src = avatarUrl ? `${API_URL}${avatarUrl}` : null;
  return src ? (
    <img src={src} alt={name} className="rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <div
      className="rounded-full bg-gray-600 flex items-center justify-center text-white font-bold"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
};

/** プロジェクト一覧ページ */
export function ProjectsPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { navigate('/'); return; }
    getProjects()
      .then(setProjects)
      .catch(() => toast.error('プロジェクトの取得に失敗しました'))
      .finally(() => setLoading(false));
  }, [user]);

  if (loading) return <div className="flex items-center justify-center h-full text-gray-400">読み込み中...</div>;

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold">プロジェクト</h1>
          {user?.isAdmin && (
            <Button variant="outline" onClick={() => navigate('/admin')}>管理者パネル</Button>
          )}
        </div>

        {projects.length === 0 ? (
          <div className="text-center py-20 text-gray-500">
            <p>参加しているプロジェクトがありません</p>
            <p className="text-sm mt-2">管理者に招待してもらってください</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map(p => (
              <div
                key={p._id}
                className="bg-gray-900 rounded-xl p-5 cursor-pointer hover:bg-gray-800 transition-colors border border-gray-800"
                onClick={() => navigate(`/projects/${p._id}`)}
              >
                <div className="flex items-start justify-between mb-3">
                  <h2 className="font-semibold text-lg">{p.name}</h2>
                  {p.isPrivate && <Lock className="w-4 h-4 text-gray-500 mt-1" />}
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-400 mb-3">
                  <Users className="w-4 h-4" />
                  <span>{p.members.length} メンバー</span>
                  <Frame className="w-4 h-4 ml-2" />
                  <span>{p.canvases.length} キャンバス</span>
                </div>
                <div className="flex -space-x-2">
                  {p.members.slice(0, 5).map(m => (
                    <div key={m._id} title={m.nickname || m.name}>
                      <AvatarImg avatarUrl={m.avatarUrl} name={m.nickname || m.name} size={28} />
                    </div>
                  ))}
                  {p.members.length > 5 && (
                    <div className="w-7 h-7 rounded-full bg-gray-700 flex items-center justify-center text-xs text-gray-300">
                      +{p.members.length - 5}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** プロジェクト詳細ページ（キャンバス一覧） */
export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !id) { navigate('/'); return; }
    getProjectById(id)
      .then(setProject)
      .catch(() => { toast.error('プロジェクトの取得に失敗しました'); navigate('/projects'); })
      .finally(() => setLoading(false));
  }, [id, user]);

  if (loading) return <div className="flex items-center justify-center h-full text-gray-400">読み込み中...</div>;
  if (!project) return null;

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <Button variant="ghost" onClick={() => navigate('/projects')}>← プロジェクト一覧</Button>
          <h1 className="text-2xl font-bold">{project.name}</h1>
        </div>

        <div className="mb-6">
          <h2 className="text-lg font-semibold mb-3">メンバー</h2>
          <div className="flex flex-wrap gap-3">
            {project.members.map(m => (
              <div key={m._id} className="flex items-center gap-2 bg-gray-900 rounded-full px-3 py-1.5">
                <AvatarImg avatarUrl={m.avatarUrl} name={m.nickname || m.name} size={24} />
                <span className="text-sm">{m.nickname || m.name}</span>
              </div>
            ))}
          </div>
        </div>

        <h2 className="text-lg font-semibold mb-3">キャンバス ({project.canvases.length})</h2>
        {project.canvases.length === 0 ? (
          <p className="text-gray-500 text-sm">キャンバスがありません</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {project.canvases.map(c => (
              <div
                key={c._id}
                className="bg-gray-900 rounded-xl p-5 cursor-pointer hover:bg-gray-800 transition-colors border border-gray-800"
                onClick={() => navigate(`/app/canvas/${c._id}`)}
              >
                <div className="flex items-center gap-2 mb-2">
                  <Frame className="w-5 h-5 text-blue-400" />
                  <h3 className="font-medium">{c.name}</h3>
                </div>
                <p className="text-xs text-gray-500">更新: {new Date(c.updatedAt).toLocaleDateString('ja-JP')}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
