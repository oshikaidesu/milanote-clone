import { useCanvasStore } from '@/store/canvasStore';
import { useAuthStore } from '@/store/authStore';
import { uploadImage, uploadAudio } from '@/lib/api';
import { createShapeAtPosition } from '@/lib/shapeFactory';
import { toast } from 'sonner';
import type { Shape, ShapeType } from '@/types/canvas';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';
const AUDIO_EXTS = ['.wav', '.mp3', '.ogg', '.flac', '.aiff', '.aif'];

export function useCanvasDragDrop(
  containerRef: React.RefObject<HTMLDivElement | null>,
  stageX: number,
  stageY: number,
  stageScale: number,
) {
  const { addShape } = useCanvasStore();

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const newPos = {
      x: (e.clientX - rect.left - stageX) / stageScale,
      y: (e.clientY - rect.top - stageY) / stageScale,
    };

    const droppedFiles = Array.from(e.dataTransfer.files);

    // 音声ファイルのドロップ
    const audioFiles = droppedFiles.filter(f => {
      const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase();
      return AUDIO_EXTS.includes(ext);
    });
    if (audioFiles.length > 0) {
      for (const [i, file] of audioFiles.entries()) {
        try {
          toast.info(`音声ファイルをアップロード中: ${file.name}`);
          const uploaded = await uploadAudio(file);
          const base = createShapeAtPosition(
            { x: newPos.x + i * 20, y: newPos.y + i * 20 },
            'audio', undefined
          );
          if (base) addShape({
            ...base,
            author: useAuthStore.getState().user?.name ?? 'Guest',
            mp3Url: `${API_URL}${uploaded.mp3Url}`,
            mp3Filename: uploaded.mp3Filename,
            wavFilename: uploaded.wavFilename ?? undefined,
            audioOriginalName: uploaded.originalName,
            waveformUrl: uploaded.waveformUrl ? `${API_URL}${uploaded.waveformUrl}` : undefined,
            width: 320,
            height: 130,
          });
          toast.success(`音声ファイルを追加しました: ${file.name}`);
        } catch (err) {
          console.error('音声アップロード失敗:', err);
          toast.error(`音声のアップロードに失敗しました: ${file.name}`);
        }
      }
      return;
    }

    // 画像ファイルのドロップ
    const imageFiles = droppedFiles.filter(f => f.type.startsWith('image/'));
    if (imageFiles.length > 0) {
      for (const [i, file] of imageFiles.entries()) {
        try {
          const uploaded = await uploadImage(file);
          const fullUrl = `${API_URL}${uploaded.url}`;
          const img = new window.Image();
          img.onload = () => {
            const maxW = 400;
            const scale = img.width > maxW ? maxW / img.width : 1;
            const base = createShapeAtPosition(
              { x: newPos.x + i * 20, y: newPos.y + i * 20 },
              'image', undefined
            );
            if (base) addShape({
              ...base,
              author: useAuthStore.getState().user?.name ?? 'Guest',
              src: fullUrl,
              originalName: uploaded.originalName,
              serverFilename: uploaded.filename,
              width: Math.round(img.width * scale),
              height: Math.round(img.height * scale),
            });
          };
          img.src = fullUrl;
        } catch (err) {
          console.error('画像アップロード失敗:', err);
          toast.error(`画像のアップロードに失敗しました: ${file.name}`);
        }
      }
      return;
    }

    // サイドバーからのシェイプドロップ
    const type = e.dataTransfer.getData('application/reactflow') as ShapeType;
    const subType = e.dataTransfer.getData('application/subtype') as Shape['subType'];
    const emojiNative = e.dataTransfer.getData('application/emoji');
    if (!type) return;
    const author = useAuthStore.getState().user?.name ?? 'Guest';
    const newShape = createShapeAtPosition(newPos, type, subType, { author, emoji: emojiNative || undefined });
    if (newShape) addShape(newShape);
  };

  return { handleDrop };
}
