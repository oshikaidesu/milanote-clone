import { create } from 'zustand';
import { setCookie, getCookie, deleteCookie } from '@/lib/cookies';

const USER_ID_KEY = 'nexus_user_id';
const USER_NAME_KEY = 'nexus_user_name';

interface UserState {
  userId: string | null;
  displayName: string | null;
  setUser: (userId: string, displayName: string) => void;
  setDisplayName: (name: string) => void;
  clearUser: () => void;
}

export const useUserStore = create<UserState>((set, get) => ({
  userId: getCookie(USER_ID_KEY),
  displayName: getCookie(USER_NAME_KEY),

  setUser: (userId, displayName) => {
    setCookie(USER_ID_KEY, userId);
    setCookie(USER_NAME_KEY, displayName);
    set({ userId, displayName });

    const oldName = get().displayName;
    if (oldName && oldName !== displayName) {
      import('./canvasStore').then(({ useCanvasStore }) => {
        const { shapes, updateShape } = useCanvasStore.getState();
        shapes
          .filter(s => s.author === oldName)
          .forEach(s => updateShape({ id: s.id, author: displayName }));
      });
    }
  },

  setDisplayName: (name) => {
    const oldName = get().displayName;
    setCookie(USER_NAME_KEY, name);
    set({ displayName: name });

    if (oldName && oldName !== name) {
      import('./canvasStore').then(({ useCanvasStore }) => {
        const { shapes, updateShape } = useCanvasStore.getState();
        shapes
          .filter(s => s.author === oldName)
          .forEach(s => updateShape({ id: s.id, author: name }));
      });
    }
  },

  clearUser: () => {
    deleteCookie(USER_ID_KEY);
    deleteCookie(USER_NAME_KEY);
    set({ userId: null, displayName: null });
  },
}));

export function getDisplayName(): string {
  return getCookie(USER_NAME_KEY) ?? 'Guest';
}
