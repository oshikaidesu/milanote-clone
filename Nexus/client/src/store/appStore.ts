import { create } from 'zustand';

export type ActiveModal = 'profile' | 'pricing' | 'delete' | 'create' | null;

interface AppState {
  videoModalUrl: string | null;
  setVideoModalUrl: (url: string | null) => void;
  activeModal: ActiveModal;
  openModal: (modal: NonNullable<ActiveModal>) => void;
  closeModal: () => void;
  currentCanvasName: string | null;
  setCurrentCanvasName: (name: string | null) => void;
  isSaving: boolean;
  setIsSaving: (isSaving: boolean) => void;
  lastSaved: Date | null;
  setLastSaved: (date: Date | null) => void;
  triggerAddComment: number;
  fireAddComment: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  videoModalUrl: null,
  setVideoModalUrl: (url) => set({ videoModalUrl: url }),
  activeModal: null,
  openModal: (modal) => set({ activeModal: modal }),
  closeModal: () => set({ activeModal: null }),
  currentCanvasName: null,
  isSaving: false,
  lastSaved: null,
  setCurrentCanvasName: (name) => set({ currentCanvasName: name }),
  setIsSaving: (isSaving) => set({ isSaving }),
  setLastSaved: (date) => set({ lastSaved: date }),
  triggerAddComment: 0,
  fireAddComment: () => set((state) => ({ triggerAddComment: state.triggerAddComment + 1 })),
}));
