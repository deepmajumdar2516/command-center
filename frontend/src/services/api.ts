export const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');
export const BASE_URL = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/api$/, '') : (import.meta.env.PROD ? '' : 'http://localhost:5000');

export async function apiFetch(endpoint: string, options: RequestInit = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    credentials: 'same-origin',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (!response.ok) {
    let errMsg = `API error: ${response.statusText}`;
    try {
      const body = await response.json();
      if (body?.error) errMsg = body.error;
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(errMsg);
  }
  return response.json();
}

export function createCrudApi<T>(resource: string) {
  return {
    getAll: () => apiFetch(`/${resource}`),
    getDeleted: () => apiFetch(`/${resource}?deleted=true`),
    getOne: (id: string) => apiFetch(`/${resource}/${id}`),
    create: (data: Partial<T>) => apiFetch(`/${resource}`, { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<T>) => apiFetch(`/${resource}/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => apiFetch(`/${resource}/${id}`, { method: 'DELETE' }),
    hardDelete: (id: string) => apiFetch(`/${resource}/${id}?permanent=true`, { method: 'DELETE' }),
    restore: (id: string) => apiFetch(`/${resource}/${id}`, { method: 'PUT', body: JSON.stringify({ deletedAt: null }) }),
  };
}

export const api = {
  tasks: createCrudApi('tasks'),
  projects2: {
    ...createCrudApi('projects2'),
    getFiles: (id: string) => apiFetch(`/projects2/${id}/files`),
    getLinks: (id: string) => apiFetch(`/projects2/${id}/links`),
  },
  project2Files: {
    ...createCrudApi('project2Files'),
    upload: async (projectId: string, file: File) => {
      const formData = new FormData();
      formData.append('projectId', projectId);
      formData.append('file', file);
      const response = await fetch(`${API_URL}/project2Files`, {
        method: 'POST',
        credentials: 'same-origin',
        body: formData,
      });
      if (!response.ok) throw new Error('Upload failed');
      return response.json();
    }
  },
  project2Links: createCrudApi('project2Links'),
  notes: createCrudApi('notes'),
  notices: {
    ...createCrudApi('notices'),
    getCategories: () => apiFetch('/notices/categories'),
    createCategory: (data: { name: string; color: string }) =>
      apiFetch('/notices/categories', { method: 'POST', body: JSON.stringify(data) }),
    updateCategory: (id: string, data: { name?: string; color?: string }) =>
      apiFetch(`/notices/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteCategory: (id: string) =>
      apiFetch(`/notices/categories/${id}`, { method: 'DELETE' }),
    uploadAttachment: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch(`${API_URL}/notices/upload`, {
        method: 'POST',
        credentials: 'same-origin',
        body: formData,
      });
      if (!response.ok) {
        let msg = 'Upload failed';
        try {
          const b = await response.json();
          if (b?.error) msg = b.error;
        } catch {}
        throw new Error(msg);
      }
      return response.json();
    },
    duplicate: (id: string) => apiFetch(`/notices/${id}/duplicate`, { method: 'POST' }),
    markViewed: (id: string) => apiFetch(`/notices/${id}/view`, { method: 'POST' }),
    reorder: (payload: { pinnedIds?: string[]; noticeIds?: string[] }) =>
      apiFetch('/notices/reorder', { method: 'POST', body: JSON.stringify(payload) }),
    importJson: (notices: any[]) =>
      apiFetch('/notices/import', { method: 'POST', body: JSON.stringify({ notices }) }),
    emptyTrash: () => apiFetch('/notices/trash/empty', { method: 'DELETE' }),
    checkReminders: () => apiFetch('/notices/reminders/check', { method: 'POST' }),
    reminderAction: (id: string, action: 'COMPLETE' | 'DISMISS' | 'RESET') =>
      apiFetch(`/notices/${id}/reminder`, { method: 'POST', body: JSON.stringify({ action }) }),
  },
  calendar: createCrudApi('calendar'),
  ideas: createCrudApi('ideas'),
  applications: createCrudApi('applications'),
  learning: createCrudApi('learning'),
  worksheets: createCrudApi('worksheets'),
  goals: createCrudApi('goals'),
  activity: createCrudApi('activity'),
  whiteboards: createCrudApi('whiteboards'),
  whiteboards2: createCrudApi('whiteboards2'),
  notifications: {
    ...createCrudApi('notifications'),
    markAllRead: () => apiFetch('/notifications/mark-all-read', { method: 'POST' }),
    markRead: (id: string, read: boolean) => apiFetch(`/notifications/${id}/read`, { method: 'PUT', body: JSON.stringify({ read }) }),
  },
  analytics: {
    get: () => apiFetch('/analytics'),
  },
  backup: {
    export: () => window.open(`${API_URL}/backup/export`, '_blank'),
    import: (data: any) => apiFetch('/backup/import', { method: 'POST', body: JSON.stringify(data) }),
  },
  settings: {
    get: () => apiFetch('/settings'),
    update: (data: any) => apiFetch('/settings', { method: 'PUT', body: JSON.stringify(data) }),
  },
  working: {
    getAll: (params?: { category?: string; q?: string; sort?: string; dir?: string }) => {
      const searchParams = new URLSearchParams();
      if (params?.category) searchParams.set('category', params.category);
      if (params?.q) searchParams.set('q', params.q);
      if (params?.sort) searchParams.set('sort', params.sort);
      if (params?.dir) searchParams.set('dir', params.dir);
      const qs = searchParams.toString();
      return apiFetch(`/working${qs ? `?${qs}` : ''}`);
    },
    getStats: () => apiFetch('/working/stats'),
    getIds: () => apiFetch('/working/ids'),
    getItem: (entityType: string, entityId: string) =>
      apiFetch(`/working/item/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}`),
    add: (entityType: string, entityId: string) =>
      apiFetch('/working', { method: 'POST', body: JSON.stringify({ entityType, entityId }) }),
    remove: (entityType: string, entityId: string) =>
      apiFetch(`/working/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}`, {
        method: 'DELETE',
      }),
    toggle: (entityType: string, entityId: string, active?: boolean) =>
      apiFetch('/working/toggle', {
        method: 'POST',
        body: JSON.stringify(typeof active === 'boolean' ? { entityType, entityId, active } : { entityType, entityId }),
      }),
  },
  health: () => apiFetch('/health'),
};
