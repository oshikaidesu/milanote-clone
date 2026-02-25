import { useEffect } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { useAppStore } from '@/store/appStore';
import { updateCanvas } from '@/lib/api';
import { toast } from 'sonner';

export function useCanvasAutoSave(canvasId: string | undefined, isLoading: boolean) {
  const { shapes, backgroundColor, backgroundPattern } = useCanvasStore();

  useEffect(() => {
    if (isLoading || !canvasId) return;

    const handler = setTimeout(() => {
      const saveData = async () => {
        const { setIsSaving, setLastSaved } = useAppStore.getState();
        setIsSaving(true);
        try {
          await updateCanvas(canvasId, {
            data: { shapes },
            backgroundColor,
            backgroundPattern,
          });
          setLastSaved(new Date());
        } catch (error) {
          console.error('Failed to save canvas:', error);
          toast.error(`Failed to save canvas: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
          setIsSaving(false);
        }
      };
      saveData();
    }, 1500);

    return () => {
      clearTimeout(handler);
    };
  }, [shapes, backgroundColor, backgroundPattern, canvasId, isLoading]);
}
