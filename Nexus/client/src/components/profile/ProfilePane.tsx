import { useState, useEffect, useRef } from 'react';
import { useAuthStore } from '@/store/authStore';
import { updateProfile, uploadAvatar } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Camera } from 'lucide-react';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:5001';

export const ProfilePane = () => {
    const { user, setUser } = useAuthStore();
    const [nickname, setNickname] = useState(user?.nickname || '');
    const [isSaving, setIsSaving] = useState(false);
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setNickname(user?.nickname || '');
    }, [user?.nickname]);

    const getInitials = (name: string) => {
        const names = name.split(' ');
        if (names.length > 1) {
            return `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase();
        }
        return name.substring(0, 2).toUpperCase();
    };

    const handleAvatarClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setIsUploadingAvatar(true);
        try {
            const result = await uploadAvatar(file);
            setUser({ ...user!, avatarUrl: result.avatarUrl });
            toast.success('アバター画像を更新しました');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'アップロード失敗');
        } finally {
            setIsUploadingAvatar(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            const updated = await updateProfile(nickname);
            setUser({ ...user!, nickname: (updated as { nickname?: string | null }).nickname ?? null });
            toast.success('ニックネームを更新しました');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : '更新失敗');
        } finally {
            setIsSaving(false);
        }
    };

    const displayName = user?.nickname || user?.name || '';

    return (
        <div>
            <h2 className="text-2xl font-bold mb-6">プロフィール</h2>
            <div className="space-y-6 max-w-md">
                {/* アバター画像 */}
                <div className="flex items-center space-x-4">
                    <div className="relative">
                        <Avatar className="h-20 w-20">
                            <AvatarImage src={user?.avatarUrl ? `${API_URL}${user.avatarUrl}` : undefined} />
                            <AvatarFallback className="text-2xl">
                                {user?.name ? getInitials(user.name) : 'U'}
                            </AvatarFallback>
                        </Avatar>
                        <button
                            onClick={handleAvatarClick}
                            disabled={isUploadingAvatar}
                            className="absolute bottom-0 right-0 bg-gray-700 hover:bg-gray-600 rounded-full p-1.5 transition-colors"
                        >
                            <Camera className="w-3.5 h-3.5 text-white" />
                        </button>
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleFileChange}
                            accept="image/png, image/jpeg, image/gif, image/webp"
                            style={{ display: 'none' }}
                        />
                    </div>
                    <div>
                        <p className="font-medium">{displayName}</p>
                        <p className="text-sm text-muted-foreground">@{user?.username}</p>
                        <p className="text-xs text-muted-foreground mt-1">クリックして画像を変更 (最大5MB)</p>
                    </div>
                </div>

                <Separator />

                {/* ニックネーム */}
                <div className="space-y-2">
                    <Label htmlFor="nickname">ニックネーム（表示名）</Label>
                    <Input
                        id="nickname"
                        value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                        placeholder={user?.name || 'ニックネームを入力'}
                        className="col-span-3"
                    />
                    <p className="text-xs text-muted-foreground">キャンバス上に表示される名前です</p>
                </div>

                {/* ログインID（変更不可） */}
                <div className="space-y-2">
                    <Label htmlFor="username">ログインID</Label>
                    <Input
                        id="username"
                        value={user?.username || ''}
                        disabled
                        className="col-span-3 opacity-60"
                    />
                    <p className="text-xs text-muted-foreground">ログインIDは変更できません</p>
                </div>

                <Button onClick={handleSave} disabled={isSaving}>
                    {isSaving ? '保存中...' : '変更を保存'}
                </Button>
            </div>
        </div>
    );
};