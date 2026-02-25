import { create } from 'zustand';
import type { Shape, ShapeType } from '@/types/canvas';
import { getPositionForCenter, createShapeAtPosition } from '@/lib/shapeFactory';
import { useAuthStore } from './authStore';
import { getSocket } from '@/lib/socket';

export type CanvasMode = 'select' | 'draw' | 'erase' | 'connector' | 'rangeSelect';
export type BackgroundPattern = 'solid' | 'dotted' | 'lined';

// The history will now store a tuple of [shapes, backgroundColor]
type HistoryEntry = [Shape[], string];

interface CanvasState {
  shapes: Shape[];
  backgroundColor: string;
  backgroundPattern: BackgroundPattern;
  history: HistoryEntry[];
  future: HistoryEntry[];
  selectedIds: string[];
  mode: CanvasMode;
  strokeColor: string;
  strokeWidth: number;
  stageScale: number;
  stageX: number;
  stageY: number;
  stageRef: React.RefObject<import('konva/lib/Stage').Stage> | null;
  editingShapeId: string | null;
  currentCanvasId: string | null;
  setCurrentCanvasId: (id: string | null) => void;

  addShapeAtViewportCenter: (type: ShapeType, subType?: Shape['subType'], options?: { emoji?: string }) => void;
  addShape: (newShape: Shape) => void;
  updateShape: (updatedShape: Partial<Shape> & { id: string }) => void;
  deleteShape: (id: string) => void;
  selectShape: (id: string | null) => void;
  setSelection: (ids: string[]) => void;
  addToSelection: (id: string) => void;
  removeFromSelection: (id: string) => void;
  toggleSelection: (id: string) => void;
  deleteSelectedShapes: () => void;
  setMode: (mode: CanvasMode) => void;
  setStrokeColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setBackgroundColor: (color: string) => void;
  setBackgroundPattern: (pattern: BackgroundPattern) => void;
  setStage: (stage: { scale?: number; x?: number; y?: number }) => void;
  setEditingShapeId: (id: string | null) => void;
  setStageRef: (ref: React.RefObject<import('konva/lib/Stage').Stage | null>) => void;
  pushToHistory: () => void;
  undo: () => void;
  redo: () => void;
  setCanvas: (shapes: Shape[], backgroundColor?: string) => void;
  moveSelectedShape: (dx: number, dy: number) => void;
  updateShapeAndPushHistory: (updatedShape: Partial<Shape> & { id: string }) => void;
  updateShapesAndPushHistory: (updates: Array<Partial<Shape> & { id: string }>) => void;
  toggleReaction: (shapeId: string, emoji: string, userId: string) => void;
}

export const useCanvasStore = create<CanvasState>()((set, get) => ({
      shapes: [],
      backgroundColor: '#F8F8F8', // Default background color
      backgroundPattern: 'solid',
      history: [],
      future: [],
      selectedIds: [],
      mode: 'select',
      strokeColor: '#000000',
      strokeWidth: 2,
      stageScale: 1,
      stageX: 0,
      stageY: 0,
      stageRef: null,
      editingShapeId: null,
      currentCanvasId: null,

      setCurrentCanvasId: (id) => set({ currentCanvasId: id }),

      addShapeAtViewportCenter: (type, subType, options) => {
        const state = get();
        const stage = state.stageRef?.current;
        if (!stage) return;
        const cx = (stage.width() / 2 - stage.x()) / stage.scaleX();
        const cy = (stage.height() / 2 - stage.y()) / stage.scaleY();
        const pos = getPositionForCenter(cx, cy, type, subType);
        const u = useAuthStore.getState().user;
        const author = u?.name ?? 'Unknown';
        const authorAvatarUrl = u?.avatarUrl ?? null;
        const shape = createShapeAtPosition(pos, type, subType, { author, authorAvatarUrl, emoji: options?.emoji });
        if (!shape) return;
        set((s) => {
          const newHistory: HistoryEntry[] = [...s.history, [s.shapes, s.backgroundColor]];
          return { shapes: [...s.shapes, shape], history: newHistory, future: [] };
        });
      },

      setEditingShapeId: (id) => set({ editingShapeId: id }),

      setStageRef: (ref) => set({ stageRef: ref }),

      pushToHistory: () => {
        set((state) => {
          // Don't push duplicate states
          if (state.history.length > 0) {
            const lastHistoryEntry = state.history[state.history.length - 1];
            if (
              JSON.stringify(lastHistoryEntry[0]) === JSON.stringify(state.shapes) &&
              lastHistoryEntry[1] === state.backgroundColor
            ) {
              return {};
            }
          }
          const newHistory: HistoryEntry[] = [...state.history, [state.shapes, state.backgroundColor]];
          return { history: newHistory, future: [] };
        });
      },

      addShape: (newShape) => {
        set((state) => {
          const newHistory: HistoryEntry[] = [...state.history, [state.shapes, state.backgroundColor]];
          const canvasId = state.currentCanvasId;
          if (canvasId) getSocket().emit('shape-add', { canvasId, shape: newShape });
          return {
            shapes: [...state.shapes, newShape],
            history: newHistory,
            future: [],
          };
        });
      },

      updateShape: (updatedShape) => {
        set((state) => {
          const canvasId = state.currentCanvasId;
          const merged = state.shapes.map((shape) =>
            shape.id === updatedShape.id ? { ...shape, ...updatedShape } : shape
          );
          const full = merged.find((s) => s.id === updatedShape.id);
          if (canvasId && full) getSocket().emit('shape-update', { canvasId, shape: full });
          return { shapes: merged };
        });
      },

      deleteShape: (id) => {
        set((state) => {
          const newHistory: HistoryEntry[] = [...state.history, [state.shapes, state.backgroundColor]];
          const canvasId = state.currentCanvasId;
          if (canvasId) getSocket().emit('shape-delete', { canvasId, shapeId: id });
          return {
            shapes: state.shapes.filter((shape) => shape.id !== id),
            selectedIds: state.selectedIds.filter((sid) => sid !== id),
            history: newHistory,
            future: [],
          };
        });
      },

      selectShape: (id) =>
        set({ selectedIds: id == null ? [] : [id] }),

      setSelection: (ids) => set({ selectedIds: ids }),

      addToSelection: (id) =>
        set((state) => ({
          selectedIds: state.selectedIds.includes(id) ? state.selectedIds : [...state.selectedIds, id],
        })),

      removeFromSelection: (id) =>
        set((state) => ({
          selectedIds: state.selectedIds.filter((sid) => sid !== id),
        })),

      toggleSelection: (id) =>
        set((state) => ({
          selectedIds: state.selectedIds.includes(id)
            ? state.selectedIds.filter((sid) => sid !== id)
            : [...state.selectedIds, id],
        })),

      deleteSelectedShapes: () => {
        set((state) => {
          if (state.selectedIds.length === 0) return state;
          const idSet = new Set(state.selectedIds);
          const newShapes = state.shapes.filter((s) => !idSet.has(s.id));
          const newHistory: HistoryEntry[] = [...state.history, [state.shapes, state.backgroundColor]];
          return {
            shapes: newShapes,
            selectedIds: [],
            history: newHistory,
            future: [],
          };
        });
      },

      setMode: (mode) => set({ mode }),

      setStrokeColor: (color) => set({ strokeColor: color }),

      setStrokeWidth: (width) => set({ strokeWidth: width }),

      setStage: (stage) => set((state) => ({ 
        stageScale: stage.scale ?? state.stageScale, 
        stageX: stage.x ?? state.stageX, 
        stageY: stage.y ?? state.stageY 
      })),

      setBackgroundColor: (color) => {
        set({ backgroundColor: color });
      },

      setBackgroundPattern: (pattern) => set({ backgroundPattern: pattern }),

      undo: () => {
        set((state) => {
          if (state.history.length === 0) return state;

          const [previousShapes, previousBgColor] = state.history[state.history.length - 1];
          const newHistory = state.history.slice(0, -1);
          const newFuture: HistoryEntry[] = [[state.shapes, state.backgroundColor], ...state.future];

          return {
            shapes: previousShapes,
            backgroundColor: previousBgColor,
            history: newHistory,
            future: newFuture,
            selectedIds: [],
          };
        });
      },

      redo: () => {
        set((state) => {
          if (state.future.length === 0) return state;

          const [nextShapes, nextBgColor] = state.future[0];
          const newFuture = state.future.slice(1);
          const newHistory: HistoryEntry[] = [...state.history, [state.shapes, state.backgroundColor]];

          return {
            shapes: nextShapes,
            backgroundColor: nextBgColor,
            history: newHistory,
            future: newFuture,
            selectedIds: [],
          };
        });
      },

      setCanvas: (shapes, backgroundColor, backgroundPattern) => {
        set({
          shapes: shapes,
          backgroundColor: backgroundColor || '#F8F8F8',
          backgroundPattern: backgroundPattern || 'solid',
          history: [],
          future: [],
          selectedIds: [],
        });
      },

      moveSelectedShape: (dx, dy) => {
        set((state) => {
          if (state.selectedIds.length === 0) return state;
          const idSet = new Set(state.selectedIds);
          const newShapes = state.shapes.map((shape) =>
            idSet.has(shape.id)
              ? { ...shape, x: shape.x + dx, y: shape.y + dy }
              : shape
          );
          const newHistory: HistoryEntry[] = [...state.history, [state.shapes, state.backgroundColor]];
          return { shapes: newShapes, history: newHistory, future: [] };
        });
      },

      updateShapeAndPushHistory: (updatedShape) => {
        set((state) => {
          const newShapes = state.shapes.map((shape) =>
            shape.id === updatedShape.id
              ? { ...shape, ...updatedShape }
              : shape
          );

          const newHistory: HistoryEntry[] = [...state.history, [state.shapes, state.backgroundColor]];
          return { shapes: newShapes, history: newHistory, future: [] };
        });
      },

      updateShapesAndPushHistory: (updates) => {
        if (updates.length === 0) return;
        set((state) => {
          const updateMap = new Map(updates.map((u) => [u.id, u]));
          const newShapes = state.shapes.map((shape) => {
            const upd = updateMap.get(shape.id);
            return upd ? { ...shape, ...upd } : shape;
          });
          const newHistory: HistoryEntry[] = [...state.history, [state.shapes, state.backgroundColor]];
          return { shapes: newShapes, history: newHistory, future: [] };
        });
      },

      toggleReaction: (shapeId, emoji, userId) => {
        const state = get();
        const shape = state.shapes.find((s) => s.id === shapeId);
        if (!shape) return;
        const prev = shape.reactions ?? {};
        const users = prev[emoji] ?? [];
        const alreadyReacted = users.includes(userId);
        const nextUsers = alreadyReacted
          ? users.filter((id) => id !== userId)
          : [...users, userId];
        const nextReactions = { ...prev };
        if (nextUsers.length === 0) {
          delete nextReactions[emoji];
        } else {
          nextReactions[emoji] = nextUsers;
        }
        // updateShape経由でSocket.io送信 + ローカル更新
        state.updateShape({ id: shapeId, reactions: nextReactions });
      },
}));