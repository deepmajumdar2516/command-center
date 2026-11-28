import { create } from 'zustand';
import { api } from '../services/api';
import { useToast } from '../components/Toaster';

export type WorkingEntityType =
  | 'PROJECT'
  | 'PROJECT2'
  | 'TASK'
  | 'GOAL'
  | 'IDEA'
  | 'APPLICATION'
  | 'LEARNING'
  | 'NOTE'
  | 'WORKSHEET'
  | 'CALENDAR_EVENT'
  | 'WHITEBOARD'
  | 'WHITEBOARD2';

export type WorkingCategoryGroup =
  | 'PROJECTS'
  | 'TASKS'
  | 'GOALS'
  | 'IDEAS'
  | 'APPLICATIONS'
  | 'LEARNING'
  | 'NOTES'
  | 'OTHER';

export interface WorkingItem {
  id: string;
  entityType: WorkingEntityType;
  entityId: string;
  categoryGroup: WorkingCategoryGroup;
  sectionLabel: string;
  routePath: string;
  resourceKey: string;
  supportsDelete: boolean;
  addedAt: string;
  title: string;
  description: string | null;
  status: string | null;
  priority: string | null;
  tags: string[];
  category: string | null;
  progress: number | null;
  dueDate: string | null;
  updatedAt: string | null;
  entity: any;
}

export interface WorkingStats {
  total: number;
  projects: number;
  tasks: number;
  other: number;
}

export type WorkingCategoryCounts = Record<WorkingCategoryGroup | 'ALL', number>;

const EMPTY_STATS: WorkingStats = { total: 0, projects: 0, tasks: 0, other: 0 };
const EMPTY_COUNTS: WorkingCategoryCounts = {
  ALL: 0,
  PROJECTS: 0,
  TASKS: 0,
  GOALS: 0,
  IDEAS: 0,
  APPLICATIONS: 0,
  LEARNING: 0,
  NOTES: 0,
  OTHER: 0,
};

export function makeWorkingKey(entityType: string, entityId: string): string {
  return `${entityType}:${entityId}`;
}

export function createCrudStore<T extends { id: string }>(resource: keyof typeof api) {
  return create<any>((set: any) => ({
    items: [] as T[],
    loading: false,
    error: null,
    fetch: async () => {
      set({ loading: true, error: null });
      try {
        const items = await (api[resource] as any).getAll();
        set({ items, loading: false });
      } catch (error: any) {
        set({ error: error.message, loading: false });
        useToast.getState().addToast(`Failed to fetch ${resource}`, 'error');
      }
    },
    add: async (data: Partial<T>) => {
      try {
        const item = await (api[resource] as any).create(data);
        set((state: any) => ({ items: [...state.items, item] }));
        api.activity
          .create({
            type: 'CREATE',
            message: `Created ${resource.replace(/s$/, '')}: ${(data as any).title || (data as any).name || (data as any).company || 'Item'}`,
            entityId: item.id,
            entityType: resource,
          })
          .catch(console.error);
        useToast
          .getState()
          .addToast(`${resource.replace(/s$/, '')} created`, 'success', undefined, `${resource}-create`);
        return item;
      } catch (error: any) {
        set({ error: error.message });
        useToast
          .getState()
          .addToast(
            `Failed to create ${resource.replace(/s$/, '')}`,
            'error',
            undefined,
            `${resource}-create`
          );
        return null;
      }
    },
    update: async (id: string, data: Partial<T>) => {
      useToast.getState().addToast(`Saving...`, 'info', undefined, `${resource}-update-${id}`);
      try {
        const updated = await (api[resource] as any).update(id, data);
        set((state: any) => ({
          items: state.items.map((i: any) => (i.id === id ? updated : i)),
        }));
        api.activity
          .create({
            type: 'UPDATE',
            message: `Updated ${resource.replace(/s$/, '')}: ${(data as any).title || (data as any).name || (data as any).company || 'Item'}`,
            entityId: id,
            entityType: resource,
          })
          .catch(console.error);
        useToast
          .getState()
          .addToast(`Saved successfully`, 'success', undefined, `${resource}-update-${id}`);
        useWorking.getState().syncAfterEntityChange();
        return updated;
      } catch (error: any) {
        set({ error: error.message });
        useToast
          .getState()
          .addToast(
            `Failed to update ${resource.replace(/s$/, '')}`,
            'error',
            undefined,
            `${resource}-update-${id}`
          );
        return null;
      }
    },
    remove: async (id: string) => {
      try {
        await (api[resource] as any).delete(id);
        set((state: any) => ({
          items: state.items.filter((i: any) => i.id !== id),
        }));
        useWorking.getState().removeLocallyByEntityId(id);
        api.activity
          .create({
            type: 'DELETE',
            message: `Deleted ${resource.replace(/s$/, '')}`,
            entityId: id,
            entityType: resource,
          })
          .catch(console.error);
        useToast.getState().addToast(
          `${resource.replace(/s$/, '')} deleted`,
          'info',
          {
            label: 'UNDO',
            onClick: async () => {
              await (api[resource] as any).restore(id);
              const items = await (api[resource] as any).getAll();
              set({ items });
            },
          },
          `${resource}-delete-${id}`
        );
      } catch (error: any) {
        set({ error: error.message });
        useToast
          .getState()
          .addToast(
            `Failed to delete ${resource.replace(/s$/, '')}`,
            'error',
            undefined,
            `${resource}-delete-${id}`
          );
      }
    },
    restoreItem: async (id: string) => {
      try {
        await (api[resource] as any).restore(id);
        const items = await (api[resource] as any).getAll();
        set({ items });
      } catch (e) {
        console.error(e);
      }
    },
    hardRemove: async (id: string) => {
      try {
        await (api[resource] as any).hardDelete(id);
        useWorking.getState().removeLocallyByEntityId(id);
      } catch (e) {
        console.error(e);
      }
    },
  }));
}

export const useTasks = createCrudStore('tasks');
export const useProjects = createCrudStore('projects');
export const useProjects2 = createCrudStore('projects2');
export const useProject2Files = createCrudStore('project2Files');
export const useProject2Links = createCrudStore('project2Links');
export const useNotes = createCrudStore('notes');
export const useCalendar = createCrudStore('calendar');
export const useIdeas = createCrudStore('ideas');
export const useApplications = createCrudStore('applications');
export const useLearning = createCrudStore('learning');
export const useWorksheets = createCrudStore('worksheets');
export const useGoals = createCrudStore('goals');
export const useActivity = createCrudStore('activity');
export const useWhiteboards = createCrudStore('whiteboards');
export const useWhiteboards2 = createCrudStore('whiteboards2');
export const useNotifications = createCrudStore('notifications');

interface WorkingStoreState {
  items: WorkingItem[];
  stats: WorkingStats;
  categoryCounts: WorkingCategoryCounts;
  activeKeys: Record<string, boolean>;
  loading: boolean;
  initialized: boolean;
  pendingKeys: Record<string, boolean>;
  fetch: (opts?: { silent?: boolean }) => Promise<void>;
  fetchIds: () => Promise<void>;
  isWorking: (entityType: WorkingEntityType, entityId?: string | null) => boolean;
  addWorking: (entityType: WorkingEntityType, entityId: string, silentToast?: boolean) => Promise<boolean>;
  removeWorking: (entityType: WorkingEntityType, entityId: string, silentToast?: boolean) => Promise<boolean>;
  toggleWorking: (entityType: WorkingEntityType, entityId: string) => Promise<boolean>;
  removeLocallyByEntityId: (entityId: string) => void;
  syncAfterEntityChange: () => void;
}

export const useWorking = create<WorkingStoreState>((set, get) => ({
  items: [],
  stats: EMPTY_STATS,
  categoryCounts: EMPTY_COUNTS,
  activeKeys: {},
  loading: false,
  initialized: false,
  pendingKeys: {},

  fetch: async (opts) => {
    if (!opts?.silent) {
      set({ loading: true });
    }
    try {
      const data = await api.working.getAll();
      const items: WorkingItem[] = Array.isArray(data?.items) ? data.items : [];
      const activeKeys: Record<string, boolean> = {};
      for (const item of items) {
        activeKeys[makeWorkingKey(item.entityType, item.entityId)] = true;
      }
      set({
        items,
        stats: data?.stats || EMPTY_STATS,
        categoryCounts: data?.categoryCounts || EMPTY_COUNTS,
        activeKeys,
        loading: false,
        initialized: true,
      });
    } catch (error) {
      console.error('Failed to fetch working items:', error);
      set({ loading: false });
      if (!opts?.silent) {
        useToast.getState().addToast('Failed to load Working items', 'error');
      }
    }
  },

  fetchIds: async () => {
    try {
      const data = await api.working.getIds();
      const rows = Array.isArray(data?.items) ? data.items : [];
      const activeKeys: Record<string, boolean> = {};
      for (const row of rows) {
        activeKeys[makeWorkingKey(row.entityType, row.entityId)] = true;
      }
      set({
        activeKeys,
        stats: data?.stats || get().stats,
        categoryCounts: data?.categoryCounts || get().categoryCounts,
        initialized: true,
      });
    } catch (error) {
      console.error('Failed to fetch working IDs:', error);
    }
  },

  isWorking: (entityType, entityId) => {
    if (!entityId) return false;
    return Boolean(get().activeKeys[makeWorkingKey(entityType, entityId)]);
  },

  addWorking: async (entityType, entityId, silentToast = false) => {
    const key = makeWorkingKey(entityType, entityId);
    const prevActive = Boolean(get().activeKeys[key]);

    set((state) => ({
      activeKeys: { ...state.activeKeys, [key]: true },
      pendingKeys: { ...state.pendingKeys, [key]: true },
    }));

    try {
      const res = await api.working.add(entityType, entityId);
      set((state) => {
        const nextPending = { ...state.pendingKeys };
        delete nextPending[key];
        return { pendingKeys: nextPending };
      });
      await get().fetch({ silent: true });
      if (!silentToast && !res?.alreadyExists) {
        useToast.getState().addToast('Added to Working', 'success', undefined, `working-${key}`);
      }
      return true;
    } catch (error: any) {
      set((state) => {
        const nextKeys = { ...state.activeKeys };
        if (prevActive) nextKeys[key] = true;
        else delete nextKeys[key];
        const nextPending = { ...state.pendingKeys };
        delete nextPending[key];
        return { activeKeys: nextKeys, pendingKeys: nextPending };
      });
      useToast.getState().addToast(error?.message || 'Failed to add to Working', 'error');
      return false;
    }
  },

  removeWorking: async (entityType, entityId, silentToast = false) => {
    const key = makeWorkingKey(entityType, entityId);
    const prevActive = Boolean(get().activeKeys[key]);
    const prevItems = get().items;

    set((state) => {
      const nextKeys = { ...state.activeKeys };
      delete nextKeys[key];
      return {
        activeKeys: nextKeys,
        items: state.items.filter((i) => !(i.entityType === entityType && i.entityId === entityId)),
        pendingKeys: { ...state.pendingKeys, [key]: true },
      };
    });

    try {
      await api.working.remove(entityType, entityId);
      set((state) => {
        const nextPending = { ...state.pendingKeys };
        delete nextPending[key];
        return { pendingKeys: nextPending };
      });
      await get().fetch({ silent: true });
      if (!silentToast) {
        useToast.getState().addToast('Removed from Working', 'info', undefined, `working-${key}`);
      }
      return true;
    } catch (error: any) {
      set((state) => {
        const nextKeys = { ...state.activeKeys };
        if (prevActive) nextKeys[key] = true;
        const nextPending = { ...state.pendingKeys };
        delete nextPending[key];
        return { activeKeys: nextKeys, items: prevItems, pendingKeys: nextPending };
      });
      useToast.getState().addToast(error?.message || 'Failed to remove from Working', 'error');
      return false;
    }
  },

  toggleWorking: async (entityType, entityId) => {
    const currentlyActive = get().isWorking(entityType, entityId);
    if (currentlyActive) {
      const ok = await get().removeWorking(entityType, entityId);
      return ok ? false : true;
    } else {
      const ok = await get().addWorking(entityType, entityId);
      return ok ? true : false;
    }
  },

  removeLocallyByEntityId: (entityId) => {
    const hasMatch = Object.keys(get().activeKeys).some((k) => k.endsWith(`:${entityId}`));
    if (!hasMatch) return;
    set((state) => {
      const nextKeys: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(state.activeKeys)) {
        if (!k.endsWith(`:${entityId}`)) nextKeys[k] = v;
      }
      return {
        activeKeys: nextKeys,
        items: state.items.filter((i) => i.entityId !== entityId),
      };
    });
    void get().fetch({ silent: true });
  },

  syncAfterEntityChange: () => {
    if (get().initialized) {
      void get().fetch({ silent: true });
    }
  },
}));

export const useSettings = create<{
  settings: any;
  loading: boolean;
  fetch: () => Promise<void>;
  update: (data: any) => Promise<void>;
}>((set) => ({
  settings: null,
  loading: false,
  fetch: async () => {
    set({ loading: true });
    try {
      const data = await api.settings.get();
      set({ settings: data, loading: false });
    } catch (e) {
      set({ loading: false });
    }
  },
  update: async (data: any) => {
    const updated = await api.settings.update(data);
    set({ settings: updated });
  },
}));

export const useSystem = create<{
  databaseStatus: 'connected' | 'offline' | 'checking';
  setDatabaseStatus: (status: 'connected' | 'offline' | 'checking') => void;
  checkHealth: () => Promise<boolean>;
}>((set) => ({
  databaseStatus: 'checking',
  setDatabaseStatus: (status) => set({ databaseStatus: status }),
  checkHealth: async () => {
    try {
      const res: any = await api.health();
      if (res.status === 'error') {
        console.error('Health check returned error:', res.error);
        set({ databaseStatus: 'offline' });
        return false;
      }
      set({ databaseStatus: 'connected' });
      return true;
    } catch (err: any) {
      console.error('Health check fetch failed:', err.message || err);
      set({ databaseStatus: 'offline' });
      return false;
    }
  },
}));

export const refreshAllStores = () => {
  useTasks.getState().fetch();
  useProjects.getState().fetch();
  useProjects2.getState().fetch();
  useNotes.getState().fetch();
  useCalendar.getState().fetch();
  useIdeas.getState().fetch();
  useApplications.getState().fetch();
  useLearning.getState().fetch();
  useWorksheets.getState().fetch();
  useGoals.getState().fetch();
  useActivity.getState().fetch();
  useWhiteboards.getState().fetch();
  useWhiteboards2.getState().fetch();
  useNotifications.getState().fetch();
  useWorking.getState().fetch({ silent: true });
};

export const STORE_BY_RESOURCE: Record<string, any> = {
  tasks: useTasks,
  projects: useProjects,
  projects2: useProjects2,
  notes: useNotes,
  calendar: useCalendar,
  ideas: useIdeas,
  applications: useApplications,
  learning: useLearning,
  worksheets: useWorksheets,
  goals: useGoals,
  whiteboards: useWhiteboards,
  whiteboards2: useWhiteboards2,
};
