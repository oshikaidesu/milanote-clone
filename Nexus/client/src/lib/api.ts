import { useAuthStore } from '@/store/authStore';

// .env の VITE_API_URL を使用（Docker: 5001 / ローカル: 5000）
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

/**
 * A wrapper around the native fetch function that automatically adds the
 * authentication token to the request headers and handles automatic logout
 * for 401 Unauthorized responses.
 *
 * @param endpoint The API endpoint to call (e.g., '/users/me').
 * @param options Optional fetch options (method, body, etc.).
 * @returns A promise that resolves to the JSON response.
 */
export const api = async <T>(endpoint: string, options: RequestInit = {}): Promise<T> => {
  const { token, logout } = useAuthStore.getState();

  const headers = new Headers(options.headers || {});
  if (token) {
    headers.append('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.append('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    // Token is invalid or expired, log the user out
    logout();
    // Optionally, redirect to login page or show a message
    // window.location.href = '/login'; 
    throw new Error('Unauthorized');
  }

  if (!response.ok) {
    // Handle other HTTP errors
    const errorData = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(errorData.message || 'An error occurred');
  }

  // If the response has no content, return an empty object or null
  const contentType = response.headers.get('content-type');
  if (!contentType || !contentType.includes('application/json')) {
    return {} as T;
  }

  return response.json() as Promise<T>;
};


/**
 * Updates a canvas with new data.
 *
 * @param canvasId The ID of the canvas to update.
 * @param canvasData The data to update (e.g., name, content).
 * @returns A promise that resolves to the updated canvas data.
 */
export const updateCanvas = async (canvasId: string, canvasData: { name?: string; data?: unknown; backgroundColor?: string, backgroundPattern?: string }) => {
  return api(`/api/canvases/${canvasId}`, {
    method: 'PUT',
    body: JSON.stringify(canvasData),
  });
};

/**
 * Fetches all canvases marked as 'trashed' for the current user.
 */
export const getTrashedCanvases = async () => {
  return api('/api/canvases/trash');
};

/**
 * Updates the status of a specific canvas.
 *
 * @param canvasId The ID of the canvas to update.
 * @param status The new status: 'active', 'trashed', or 'archived'.
 * @returns A promise that resolves to the updated canvas data.
 */
export interface OgpData {
  title: string | null;
  description: string | null;
  image: string | null;
  url: string;
}

export interface UploadedImage {
  url: string;       // 表示用 URL（例: /uploads/xxx.jpg）
  filename: string;  // サーバー保存ファイル名
  originalName: string;
  size: number;
}

/** 画像ファイルをサーバーにアップロードし、表示用 URL を返す */
export const uploadImage = async (file: File): Promise<UploadedImage> => {
  const formData = new FormData();
  formData.append('file', file);
  const { token } = useAuthStore.getState();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_URL}/api/images/upload`, { method: 'POST', headers, body: formData });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message || 'Upload failed');
  }
  return res.json();
};

/** 元ファイルをダウンロードする */
export const downloadImage = (filename: string, originalName: string) => {
  const url = `${API_URL}/api/images/${encodeURIComponent(filename)}/download?name=${encodeURIComponent(originalName)}`;
  const a = document.createElement('a');
  a.href = url;
  a.download = originalName;
  a.click();
};

export interface UploadedAudio {
  mp3Url: string;
  mp3Filename: string;
  wavFilename: string | null;
  waveformUrl: string | null;
  originalName: string;
  size: number;
  conversionError?: boolean;
}

/** 音声ファイルをサーバーにアップロードし、MP3変換後の情報を返す */
export const uploadAudio = async (file: File): Promise<UploadedAudio> => {
  const formData = new FormData();
  formData.append('file', file);
  const { token } = useAuthStore.getState();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_URL}/api/audio/upload`, { method: 'POST', headers, body: formData });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message || 'Audio upload failed');
  }
  return res.json();
};

/** 元音声ファイル（WAV）をダウンロードする */
export const downloadAudio = (filename: string, originalName: string) => {
  const url = `${API_URL}/api/audio/${encodeURIComponent(filename)}/download?name=${encodeURIComponent(originalName)}`;
  const a = document.createElement('a');
  a.href = url;
  a.download = originalName;
  a.click();
};

export const fetchOgp = async (url: string): Promise<OgpData> => {
  const encoded = encodeURIComponent(url);
  return api<OgpData>(`/api/ogp?url=${encoded}`);
};

export const updateCanvasStatus = async (canvasId: string, status: 'active' | 'trashed' | 'archived') => {
  return api(`/api/canvases/${canvasId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
};

// ---- Project API ----

export interface ProjectMember {
  _id: string;
  name: string;
  username: string;
  nickname?: string | null;
  avatarUrl?: string | null;
}

export interface ProjectData {
  _id: string;
  name: string;
  isPrivate: boolean;
  canvases: { _id: string; name: string; updatedAt: string }[];
  createdAt: string;
}

export const getProjects = () => api<ProjectData[]>('/api/projects');
export const getProjectById = (id: string) => api<ProjectData>(`/api/projects/${id}`);
export const createProject = (pw: string, name: string) =>
  api<ProjectData>('/api/projects', { method: 'POST', headers: { 'X-Admin-Password': pw }, body: JSON.stringify({ name }) });
export const deleteProject = (pw: string, id: string) =>
  api(`/api/projects/${id}`, { method: 'DELETE', headers: { 'X-Admin-Password': pw } });
export const addProjectMember = (pw: string, projectId: string, username: string) =>
  api<ProjectData>(`/api/projects/${projectId}/members`, { method: 'POST', headers: { 'X-Admin-Password': pw }, body: JSON.stringify({ username }) });
export const removeProjectMember = (pw: string, projectId: string, userId: string) =>
  api<ProjectData>(`/api/projects/${projectId}/members/${userId}`, { method: 'DELETE', headers: { 'X-Admin-Password': pw } });
export const createProjectCanvas = (pw: string, projectId: string, name: string) =>
  api(`/api/projects/${projectId}/canvases`, { method: 'POST', headers: { 'X-Admin-Password': pw }, body: JSON.stringify({ name }) });

export interface CanvasUser {
  displayName: string;
  shapeCount: number;
}
export const getCanvasUsers = (pw: string, canvasId: string) =>
  api<CanvasUser[]>(`/api/canvases/${canvasId}/users`, { headers: { 'X-Admin-Password': pw } });

// ---- Member API ----

export interface MemberData {
  _id: string;
  userId: string;
  displayName: string;
  createdAt: string;
}

export const getMembers = (pw: string) =>
  api<MemberData[]>('/api/members', { headers: { 'X-Admin-Password': pw } });
export const createMember = (pw: string, userId: string, displayName: string) =>
  api<MemberData>('/api/members', { method: 'POST', headers: { 'X-Admin-Password': pw }, body: JSON.stringify({ userId, displayName }) });
export const deleteMember = (pw: string, userId: string) =>
  api(`/api/members/${encodeURIComponent(userId)}`, { method: 'DELETE', headers: { 'X-Admin-Password': pw } });
export const verifyMember = (userId: string) =>
  api<{ userId: string; displayName: string }>('/api/members/verify', { method: 'POST', body: JSON.stringify({ userId }) });

// ---- Admin API ----

export interface UserData {
  _id: string;
  name: string;
  username: string;
  nickname?: string | null;
  avatarUrl?: string | null;
  isAdmin: boolean;
  createdAt: string;
}

const adminHeaders = (pw: string) => ({ 'X-Admin-Password': pw });

export const adminGetUsers = (pw: string) =>
  api<UserData[]>('/api/auth/admin/users', { headers: adminHeaders(pw) });
export const adminCreateUser = (pw: string, data: { username: string; name: string; nickname?: string }) =>
  api<UserData>('/api/auth/admin/create-user', { method: 'POST', headers: adminHeaders(pw), body: JSON.stringify(data) });

// ---- Profile API ----

export const updateProfile = (nickname: string) =>
  api('/api/auth/profile', { method: 'PATCH', body: JSON.stringify({ nickname }) });

export const uploadAvatar = async (file: File): Promise<{ avatarUrl: string }> => {
  const formData = new FormData();
  formData.append('avatar', file);
  const { token } = useAuthStore.getState();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_URL}/api/auth/profile/avatar`, { method: 'POST', headers, body: formData });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message || 'Avatar upload failed');
  }
  return res.json();
};
