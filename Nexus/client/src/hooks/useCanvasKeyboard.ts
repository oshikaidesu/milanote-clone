import { useEffect } from 'react';
import { useCanvasStore } from '@/store/canvasStore';

export function useCanvasKeyboard() {
  const { selectedIds, deleteSelectedShapes, moveSelectedShape, undo, redo } = useCanvasStore();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isMod = event.metaKey || event.ctrlKey;
      if (isMod && event.key === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (selectedIds.length === 0) return;

      if (event.key === 'Backspace' || event.key === 'Delete') {
        const tag = (event.target as HTMLElement)?.tagName;
        const isEditable = tag === 'TEXTAREA' || tag === 'INPUT' || (event.target as HTMLElement)?.isContentEditable;
        if (isEditable) return;
        event.preventDefault();
        deleteSelectedShapes();
        return;
      }

      const moveAmount = event.shiftKey ? 10 : 1;
      let moved = false;

      const activeTag = (event.target as HTMLElement)?.tagName;
      const isEditingText = activeTag === 'TEXTAREA' || activeTag === 'INPUT' || (event.target as HTMLElement)?.isContentEditable;
      if (isEditingText) return;

      switch (event.key) {
        case 'ArrowUp':
          moveSelectedShape(0, -moveAmount);
          moved = true;
          break;
        case 'ArrowDown':
          moveSelectedShape(0, moveAmount);
          moved = true;
          break;
        case 'ArrowLeft':
          moveSelectedShape(-moveAmount, 0);
          moved = true;
          break;
        case 'ArrowRight':
          moveSelectedShape(moveAmount, 0);
          moved = true;
          break;
        default:
          break;
      }

      if (moved) {
        event.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedIds, deleteSelectedShapes, moveSelectedShape, undo, redo]);
}
