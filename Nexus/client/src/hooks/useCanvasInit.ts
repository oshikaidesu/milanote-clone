import { useEffect, useRef } from 'react';
import { useCanvasStore } from '@/store/canvasStore';
import { useAppStore } from '@/store/appStore';
import { connectSocket, disconnectSocket, getSocket } from '@/lib/socket';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { useIsMobile } from '@/hooks/use-mobile';
import type { Shape } from '@/types/canvas';

interface CanvasData {
  _id: string;
  name: string;
  data: { shapes: Shape[] };
  backgroundColor?: string;
  backgroundPattern?: string;
}

export function useCanvasInit(
  canvasId: string | undefined,
  containerRef: React.RefObject<HTMLDivElement | null>,
  setDimensions: React.Dispatch<React.SetStateAction<{ width: number; height: number }>>,
  setIsLoading: React.Dispatch<React.SetStateAction<boolean>>,
  isLoading: boolean,
  dimensions: { width: number; height: number },
) {
  const { setCanvas, setCurrentCanvasId, shapes, setStage, setStageRef } = useCanvasStore();
  const { setCurrentCanvasName } = useAppStore();
  const isMobile = useIsMobile();
  const stageRefInternal = useRef<import('konva/lib/Stage').Stage | null>(null);

  // キャンバスデータ取得
  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    if (canvasId) {
      const fetchCanvasData = async () => {
        try {
          const canvasData = await api<CanvasData>(`/api/canvases/${canvasId}`);
          if (isMounted) {
            if (canvasData) {
              setCanvas(canvasData.data?.shapes || [], canvasData.backgroundColor, canvasData.backgroundPattern);
              setCurrentCanvasName(canvasData.name);
            } else {
              setCanvas([]);
              setCurrentCanvasName(null);
            }
          }
        } catch (error) {
          console.error('Failed to load canvas:', error);
          if (isMounted) {
            toast.error(`Failed to load canvas: ${error instanceof Error ? error.message : String(error)}`);
            setCurrentCanvasName(null);
          }
        } finally {
          if (isMounted) {
            setIsLoading(false);
          }
        }
      };
      fetchCanvasData();
    } else {
      setCanvas([]);
      setCurrentCanvasName(null);
      setIsLoading(false);
    }
    return () => {
      isMounted = false;
    };
  }, [canvasId, setCanvas, setCurrentCanvasName, setIsLoading]);

  // Socket.io: join canvas room and handle real-time updates
  useEffect(() => {
    if (!canvasId) return;
    setCurrentCanvasId(canvasId);
    connectSocket();
    const socket = getSocket();
    socket.emit('join-canvas', canvasId);

    const handleShapeAdd = (shape: Shape) => {
      useCanvasStore.setState((s) => ({ shapes: [...s.shapes, shape] }));
    };
    const handleShapeUpdate = (shape: Shape) => {
      useCanvasStore.setState((s) => ({
        shapes: s.shapes.map((sh) => (sh.id === shape.id ? { ...sh, ...shape } : sh)),
      }));
    };
    const handleShapeDelete = (shapeId: string) => {
      useCanvasStore.setState((s) => ({
        shapes: s.shapes.filter((sh) => sh.id !== shapeId),
        selectedIds: s.selectedIds.filter((id) => id !== shapeId),
      }));
    };

    socket.on('shape-add', handleShapeAdd);
    socket.on('shape-update', handleShapeUpdate);
    socket.on('shape-delete', handleShapeDelete);

    return () => {
      socket.off('shape-add', handleShapeAdd);
      socket.off('shape-update', handleShapeUpdate);
      socket.off('shape-delete', handleShapeDelete);
      setCurrentCanvasId(null);
      disconnectSocket();
    };
  }, [canvasId, setCurrentCanvasId]);

  // コンテナのリサイズ監視
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateDimensions = () => {
      const w = container.offsetWidth;
      const h = container.offsetHeight;
      setDimensions({
        width: w > 0 ? w : window.innerWidth,
        height: h > 0 ? h : window.innerHeight,
      });
    };

    const observer = new ResizeObserver(updateDimensions);
    observer.observe(container);
    const raf = requestAnimationFrame(() => {
      updateDimensions();
    });
    const fallback = setTimeout(updateDimensions, 100);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(fallback);
      observer.disconnect();
    };
  }, [containerRef, setDimensions]);

  // コンテンツのセンタリング
  useEffect(() => {
    if (isLoading || dimensions.width === 0) return;

    const scale = isMobile ? 0.6 : 1;

    if (shapes.length > 0) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      shapes.forEach(shape => {
        const x = shape.x;
        const y = shape.y;
        const width = shape.width || (shape.radius ? shape.radius * 2 : 0);
        const height = shape.height || (shape.radius ? shape.radius * 2 : 0);
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x + width);
        maxY = Math.max(maxY, y + height);
      });

      const contentWidth = maxX - minX;
      const contentHeight = maxY - minY;
      const contentCenterX = minX + contentWidth / 2;
      const contentCenterY = minY + contentHeight / 2;

      setStage({
        scale,
        x: dimensions.width / 2 - contentCenterX * scale,
        y: dimensions.height / 2 - contentCenterY * scale,
      });
    } else {
      setStage({
        scale,
        x: dimensions.width / 2,
        y: dimensions.height / 2,
      });
    }
  }, [isLoading, dimensions, isMobile, setStage, shapes]);

  return { stageRefInternal, setStageRef };
}
