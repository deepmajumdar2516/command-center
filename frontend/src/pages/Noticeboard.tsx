import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArrowUpDown,
  Bell,
  Calendar as CalIcon,
  Check,
  Clock,
  Download,
  Eye,
  FileDown,
  Filter,
  FolderArchive,
  LayoutGrid,
  List as ListIcon,
  Loader2,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  StickyNote,
  Tag,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { useNotifications, useSettings, useWorking } from '../stores';
import { useToast } from '../components/Toaster';
import {
  exportNoticesToJson,
  exportNoticesToPdfPrint,
  formatDateTimeLabel,
  getNoticePlainCopyText,
  getNoticePreviewText,
  getNoticeReminderState,
  isNoticeExpired,
  PRIORITY_CONFIG,
  type NoticeAttachment,
  type NoticeCategory,
  type NoticeItem,
  type NoticePinFilter,
  type NoticePriority,
  type NoticeScopeTab,
  type NoticeSortOption,
  type NoticeStatusFilter,
  type NoticeViewMode,
} from '../utils/noticeboard';
import { NoticeCard, NoticeListRow } from '../components/noticeboard/NoticeCard';
import { NoticeFormModal } from '../components/noticeboard/NoticeFormModal';
import { NoticeDetailModal } from '../components/noticeboard/NoticeDetailModal';
import { NoticeCategoryManagerModal } from '../components/noticeboard/NoticeCategoryManagerModal';
import { NoticeAttachmentPreviewModal } from '../components/noticeboard/NoticeAttachmentPreviewModal';
import { NoticeConfirmModal } from '../components/noticeboard/NoticeConfirmModal';
import { NoticeCalendarView } from '../components/noticeboard/NoticeCalendarView';

interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  danger: boolean;
  onConfirm: () => Promise<void> | void;
}

export function Noticeboard() {
  const { addToast } = useToast();
  const { settings } = useSettings();
  const fetchNotifications = useNotifications((s) => s.fetch);
  const { isWorking, addWorking, removeWorking, removeLocallyByEntityId, syncAfterEntityChange } = useWorking();
  const [searchParams, setSearchParams] = useSearchParams();
  const importInputRef = useRef<HTMLInputElement>(null);

  const isLightTheme = useMemo(() => {
    if (settings?.theme === 'light') return true;
    if (settings?.theme === 'system' && typeof window !== 'undefined') {
      return window.matchMedia?.('(prefers-color-scheme: light)')?.matches ?? false;
    }
    return false;
  }, [settings?.theme]);

  // Core data state
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [trashedNotices, setTrashedNotices] = useState<NoticeItem[]>([]);
  const [categories, setCategories] = useState<NoticeCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Navigation & View state
  const [scopeTab, setScopeTab] = useState<NoticeScopeTab>('BOARD');
  const [viewMode, setViewMode] = useState<NoticeViewMode>('GRID');

  // Search, Filters & Sort
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | NoticePriority>('ALL');
  const [pinFilter, setPinFilter] = useState<NoticePinFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<NoticeStatusFilter>('ACTIVE');
  const [sortBy, setSortBy] = useState<NoticeSortOption>('CUSTOM');

  // Modals & Interactive State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<NoticeItem | null>(null);
  const [initialReminderDate, setInitialReminderDate] = useState('');
  const [detailNotice, setDetailNotice] = useState<NoticeItem | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<NoticeAttachment | null>(null);
  const [showRemindersDrawer, setShowRemindersDrawer] = useState(true);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState>({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    danger: true,
    onConfirm: () => {},
  });

  // Drag-and-drop state
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragGroup, setDragGroup] = useState<'PINNED' | 'REGULAR' | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const loadNoticeboardData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [activeRes, trashRes, catsRes] = await Promise.all([
        api.notices.getAll(),
        api.notices.getDeleted(),
        api.notices.getCategories(),
      ]);
      setNotices(Array.isArray(activeRes) ? activeRes : []);
      setTrashedNotices(Array.isArray(trashRes) ? trashRes : []);
      setCategories(Array.isArray(catsRes) ? catsRes : []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Noticeboard data');
      if (!silent) addToast('Failed to load Noticeboard', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [addToast]);

  const checkDueReminders = useCallback(async () => {
    try {
      const res: any = await api.notices.checkReminders();
      if (res?.triggeredCount > 0) {
        await fetchNotifications();
        await loadNoticeboardData(true);
      }
    } catch (err) {
      console.error('Reminder check error:', err);
    }
  }, [fetchNotifications, loadNoticeboardData]);

  useEffect(() => {
    void loadNoticeboardData();
    void checkDueReminders();
    const timer = setInterval(() => {
      void checkDueReminders();
    }, 30000);
    return () => clearInterval(timer);
  }, [loadNoticeboardData, checkDueReminders]);

  // Open notice helper (tracks lastViewedAt without altering updatedAt)
  const openNoticeDetail = useCallback(async (notice: NoticeItem) => {
    setDetailNotice(notice);
    try {
      const updated = await api.notices.markViewed(notice.id);
      setNotices((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      setDetailNotice(updated);
    } catch {
      // Non-critical if offline briefly
    }
  }, []);

  // Deep linking (?item=<id>&mode=edit|view)
  useEffect(() => {
    const targetId = searchParams.get('item');
    if (!targetId) return;
    const target = [...notices, ...trashedNotices].find((n) => n.id === targetId);
    if (!target) return;
    const mode = searchParams.get('mode');
    if (target.deletedAt) {
      setScopeTab('TRASH');
    } else if (target.archived) {
      setScopeTab('ARCHIVED');
    }
    if (mode === 'edit' && !target.deletedAt) {
      setEditingNotice(target);
      setInitialReminderDate('');
      setIsFormOpen(true);
    } else {
      void openNoticeDetail(target);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, notices, trashedNotices, setSearchParams, openNoticeDetail]);

  // Keyboard shortcut: Alt+N or 'n' (when not typing in inputs/editors)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isFormOpen || isCategoryModalOpen || Boolean(previewAttachment) || confirmState.open) {
        if (e.key === 'Escape') {
          setIsFormOpen(false);
          setDetailNotice(null);
          setIsCategoryModalOpen(false);
          setPreviewAttachment(null);
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.altKey && e.key.toLowerCase() === 'n') || (!isEditable && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'n')) {
        e.preventDefault();
        setEditingNotice(null);
        setInitialReminderDate('');
        setIsFormOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFormOpen, isCategoryModalOpen, previewAttachment, confirmState.open]);

  // Upcoming & overdue reminders (active non-archived notices only)
  const reminderSummary = useMemo(() => {
    const overdue: NoticeItem[] = [];
    const upcoming: NoticeItem[] = [];
    const now = Date.now();
    for (const n of notices) {
      if (n.archived || n.deletedAt || !n.reminderAt) continue;
      const state = getNoticeReminderState(n, now);
      if (state === 'OVERDUE') overdue.push(n);
      else if (state === 'DUE_SOON' || state === 'UPCOMING') upcoming.push(n);
    }
    overdue.sort((a, b) => new Date(a.reminderAt!).getTime() - new Date(b.reminderAt!).getTime());
    upcoming.sort((a, b) => new Date(a.reminderAt!).getTime() - new Date(b.reminderAt!).getTime());
    return { overdue, upcoming };
  }, [notices]);

  // Active vs Archived counts
  const counts = useMemo(() => {
    const active = notices.filter((n) => !n.archived);
    const archived = notices.filter((n) => n.archived);
    const recentViewed = notices.filter((n) => Boolean(n.lastViewedAt));
    const catCounts: Record<string, number> = { ALL: active.length };
    for (const n of active) {
      const key = n.categoryId || n.category || 'General';
      catCounts[key] = (catCounts[key] || 0) + 1;
      if (n.category) {
        catCounts[`name:${n.category.toLowerCase()}`] =
          (catCounts[`name:${n.category.toLowerCase()}`] || 0) + 1;
      }
    }
    return {
      activeCount: active.length,
      pinnedCount: active.filter((n) => n.pinned).length,
      archivedCount: archived.length,
      trashCount: trashedNotices.length,
      recentViewedCount: recentViewed.length,
      catCounts,
    };
  }, [notices, trashedNotices]);

  // Filtered & sorted list according to scope tab and filters
  const visibleNotices = useMemo(() => {
    const now = Date.now();
    let poolList: NoticeItem[] = [];

    if (scopeTab === 'TRASH') {
      poolList = [...trashedNotices];
    } else if (scopeTab === 'ARCHIVED') {
      poolList = notices.filter((n) => n.archived);
    } else if (scopeTab === 'RECENT_UPDATED') {
      poolList = [...notices];
    } else if (scopeTab === 'RECENT_VIEWED') {
      poolList = notices.filter((n) => Boolean(n.lastViewedAt));
    } else {
      // BOARD scope honors statusFilter
      if (statusFilter === 'ACTIVE') poolList = notices.filter((n) => !n.archived);
      else if (statusFilter === 'ARCHIVED') poolList = notices.filter((n) => n.archived);
      else if (statusFilter === 'ALL') poolList = [...notices];
      else {
        poolList = notices.filter((n) => {
          if (n.archived) return false;
          if (statusFilter === 'WITH_REMINDERS') return Boolean(n.reminderAt);
          if (statusFilter === 'OVERDUE') return getNoticeReminderState(n, now) === 'OVERDUE';
          if (statusFilter === 'UPCOMING') {
            const st = getNoticeReminderState(n, now);
            return st === 'DUE_SOON' || st === 'UPCOMING';
          }
          if (statusFilter === 'IMPORTANT') return Boolean(n.important);
          if (statusFilter === 'EXPIRED') return isNoticeExpired(n, now);
          return true;
        });
      }
    }

    const q = searchQuery.trim().toLowerCase();
    const filtered = poolList.filter((n) => {
      if (selectedCategory !== 'ALL') {
        const matchedCat = categories.find((c) => c.id === selectedCategory);
        const matchesId = n.categoryId === selectedCategory;
        const matchesName = matchedCat
          ? (n.category || '').toLowerCase() === matchedCat.name.toLowerCase()
          : (n.category || '') === selectedCategory;
        if (!matchesId && !matchesName) return false;
      }

      if (priorityFilter !== 'ALL' && n.priority !== priorityFilter) {
        return false;
      }

      if (scopeTab === 'BOARD') {
        if (pinFilter === 'PINNED' && !n.pinned) return false;
        if (pinFilter === 'UNPINNED' && n.pinned) return false;
      }

      if (q) {
        const titleHit = (n.title || '').toLowerCase().includes(q);
        const descHit = (n.description || '').toLowerCase().includes(q);
        const bodyHit = getNoticePreviewText(n).toLowerCase().includes(q);
        const rawHit = (n.content || '').toLowerCase().includes(q);
        const tagHit = (n.tags || []).some((t) => t.toLowerCase().includes(q));
        const catHit = (n.category || '').toLowerCase().includes(q);
        if (!titleHit && !descHit && !bodyHit && !rawHit && !tagHit && !catHit) return false;
      }

      return true;
    });

    if (scopeTab === 'RECENT_UPDATED') {
      return [...filtered].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    }
    if (scopeTab === 'RECENT_VIEWED') {
      return [...filtered].sort(
        (a, b) =>
          new Date(b.lastViewedAt || 0).getTime() - new Date(a.lastViewedAt || 0).getTime()
      );
    }

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'NEWEST':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'OLDEST':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'UPDATED':
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        case 'PRIORITY': {
          const diff =
            (PRIORITY_CONFIG[b.priority]?.weight || 0) -
            (PRIORITY_CONFIG[a.priority]?.weight || 0);
          return diff !== 0
            ? diff
            : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        case 'REMINDER': {
          const at = a.reminderAt ? new Date(a.reminderAt).getTime() : Number.MAX_SAFE_INTEGER;
          const bt = b.reminderAt ? new Date(b.reminderAt).getTime() : Number.MAX_SAFE_INTEGER;
          return at - bt;
        }
        case 'ALPHA':
          return (a.title || '').localeCompare(b.title || '');
        case 'CUSTOM':
        default: {
          if (a.pinned && b.pinned) {
            return (a.pinOrder ?? 0) - (b.pinOrder ?? 0);
          }
          const orderDiff = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
          return orderDiff !== 0
            ? orderDiff
            : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
      }
    });
  }, [
    scopeTab,
    notices,
    trashedNotices,
    statusFilter,
    searchQuery,
    selectedCategory,
    categories,
    priorityFilter,
    pinFilter,
    sortBy,
  ]);

  const pinnedBoardNotices = useMemo(() => {
    if (scopeTab !== 'BOARD' || pinFilter === 'UNPINNED') return [];
    const list = visibleNotices.filter((n) => n.pinned);
    if (sortBy === 'CUSTOM') {
      return [...list].sort((a, b) => (a.pinOrder ?? 0) - (b.pinOrder ?? 0));
    }
    return list;
  }, [scopeTab, pinFilter, visibleNotices, sortBy]);

  const regularBoardNotices = useMemo(() => {
    if (scopeTab !== 'BOARD') return visibleNotices;
    return visibleNotices.filter((n) => !n.pinned);
  }, [scopeTab, visibleNotices]);

  // Drag-and-drop works on Board tab with CUSTOM sort
  const canReorder = scopeTab === 'BOARD' && sortBy === 'CUSTOM';
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== 'ALL' ||
    priorityFilter !== 'ALL' ||
    pinFilter !== 'ALL' ||
    statusFilter !== 'ACTIVE';

  // CRUD handlers
  const handleSaveNotice = async (
    payload: Record<string, any>,
    editingId: string | null,
    wantWorking: boolean
  ) => {
    if (editingId) {
      const updated = await api.notices.update(editingId, payload);
      setNotices((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      if (detailNotice?.id === updated.id) setDetailNotice(updated);

      const wasWorking = isWorking('NOTICE', editingId);
      if (wantWorking && !wasWorking) await addWorking('NOTICE', editingId);
      else if (!wantWorking && wasWorking) await removeWorking('NOTICE', editingId);
      syncAfterEntityChange();
      addToast('Notice updated', 'success');
    } else {
      const created = await api.notices.create(payload);
      setNotices((prev) => [created, ...prev]);
      if (wantWorking && created?.id) {
        await addWorking('NOTICE', created.id);
      }
      addToast('Notice published', 'success');
    }
    void checkDueReminders();
  };

  const handleTogglePin = async (notice: NoticeItem) => {
    try {
      const updated = await api.notices.update(notice.id, { pinned: !notice.pinned });
      setNotices((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      if (detailNotice?.id === updated.id) setDetailNotice(updated);
      addToast(updated.pinned ? 'Notice pinned to top' : 'Notice unpinned', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to update pin state', 'error');
    }
  };

  const handleToggleImportant = async (notice: NoticeItem) => {
    try {
      const updated = await api.notices.update(notice.id, { important: !notice.important });
      setNotices((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      if (detailNotice?.id === updated.id) setDetailNotice(updated);
      addToast(
        updated.important ? 'Marked as important' : 'Removed important flag',
        'info'
      );
    } catch (err: any) {
      addToast(err?.message || 'Failed to update importance', 'error');
    }
  };

  const handleToggleArchive = async (notice: NoticeItem) => {
    try {
      const updated = await api.notices.update(notice.id, { archived: !notice.archived });
      setNotices((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      if (detailNotice?.id === updated.id) setDetailNotice(updated);
      addToast(
        updated.archived ? 'Notice archived' : 'Notice restored from archive',
        'success'
      );
    } catch (err: any) {
      addToast(err?.message || 'Failed to update archive state', 'error');
    }
  };

  const handleDuplicate = async (notice: NoticeItem) => {
    try {
      const copy = await api.notices.duplicate(notice.id);
      setNotices((prev) => [copy, ...prev]);
      addToast('Notice duplicated', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to duplicate notice', 'error');
    }
  };

  const handleCopyContent = async (notice: NoticeItem) => {
    try {
      const text = getNoticePlainCopyText(notice);
      await navigator.clipboard.writeText(text);
      addToast('Notice content copied to clipboard', 'success');
    } catch {
      addToast('Clipboard permission denied', 'error');
    }
  };

  const handleReminderAction = async (
    noticeId: string,
    action: 'COMPLETE' | 'DISMISS' | 'RESET'
  ) => {
    try {
      const updated = await api.notices.reminderAction(noticeId, action);
      setNotices((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      if (detailNotice?.id === updated.id) setDetailNotice(updated);
      void fetchNotifications();
      const msg =
        action === 'COMPLETE'
          ? 'Reminder completed'
          : action === 'DISMISS'
          ? 'Reminder dismissed'
          : 'Reminder reopened';
      addToast(msg, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to update reminder', 'error');
    }
  };

  const requestSoftDelete = (notice: NoticeItem) => {
    setConfirmState({
      open: true,
      title: 'Move Notice to Trash?',
      message: `"${notice.title}" will be moved to Trash. You can restore it or permanently delete it from the Trash tab anytime.`,
      confirmLabel: 'Move to Trash',
      danger: true,
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const res: any = await api.notices.delete(notice.id);
          setNotices((prev) => prev.filter((n) => n.id !== notice.id));
          if (res?.record) setTrashedNotices((prev) => [res.record, ...prev]);
          else void loadNoticeboardData(true);
          removeLocallyByEntityId(notice.id);
          if (detailNotice?.id === notice.id) setDetailNotice(null);
          addToast('Notice moved to Trash', 'info', {
            label: 'UNDO',
            onClick: async () => {
              await api.notices.restore(notice.id);
              void loadNoticeboardData(true);
              addToast('Notice restored', 'success');
            },
          });
          setConfirmState((s) => ({ ...s, open: false }));
        } catch (err: any) {
          addToast(err?.message || 'Failed to delete notice', 'error');
        } finally {
          setConfirmLoading(false);
        }
      },
    });
  };

  const handleRestoreFromTrash = async (notice: NoticeItem) => {
    try {
      const restored = await api.notices.restore(notice.id);
      setTrashedNotices((prev) => prev.filter((n) => n.id !== notice.id));
      setNotices((prev) => [restored, ...prev]);
      addToast('Notice restored from Trash', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to restore notice', 'error');
    }
  };

  const requestPermanentDelete = (notice: NoticeItem) => {
    setConfirmState({
      open: true,
      title: 'Delete Notice Permanently?',
      message: `This will permanently delete "${notice.title}" and remove any uploaded attachments associated only with this notice. This action cannot be undone.`,
      confirmLabel: 'Delete Permanently',
      danger: true,
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          await api.notices.hardDelete(notice.id);
          setTrashedNotices((prev) => prev.filter((n) => n.id !== notice.id));
          removeLocallyByEntityId(notice.id);
          if (detailNotice?.id === notice.id) setDetailNotice(null);
          addToast('Notice permanently deleted', 'success');
          setConfirmState((s) => ({ ...s, open: false }));
        } catch (err: any) {
          addToast(err?.message || 'Failed to permanently delete notice', 'error');
        } finally {
          setConfirmLoading(false);
        }
      },
    });
  };

  const requestEmptyTrash = () => {
    if (trashedNotices.length === 0) return;
    setConfirmState({
      open: true,
      title: 'Empty Noticeboard Trash?',
      message: `Permanently delete all ${trashedNotices.length} trashed notice${
        trashedNotices.length === 1 ? '' : 's'
      }? This cannot be undone.`,
      confirmLabel: 'Empty Trash',
      danger: true,
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          await api.notices.emptyTrash();
          setTrashedNotices([]);
          addToast('Trash emptied permanently', 'success');
          setConfirmState((s) => ({ ...s, open: false }));
        } catch (err: any) {
          addToast(err?.message || 'Failed to empty trash', 'error');
        } finally {
          setConfirmLoading(false);
        }
      },
    });
  };

  // Drag & drop reorder persistence
  const handleDropReorder = async (group: 'PINNED' | 'REGULAR', targetId: string) => {
    if (!draggedId || dragGroup !== group || draggedId === targetId || !canReorder) {
      setDraggedId(null);
      setDragGroup(null);
      setDropTargetId(null);
      return;
    }

    const sourceList = group === 'PINNED' ? [...pinnedBoardNotices] : [...regularBoardNotices];
    const fromIdx = sourceList.findIndex((n) => n.id === draggedId);
    const toIdx = sourceList.findIndex((n) => n.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;

    const reordered = [...sourceList];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    const orderMap = new Map(reordered.map((item, idx) => [item.id, idx]));
    setNotices((prev) =>
      prev.map((n) => {
        if (!orderMap.has(n.id)) return n;
        const idx = orderMap.get(n.id)!;
        return group === 'PINNED' ? { ...n, pinOrder: idx } : { ...n, sortOrder: idx };
      })
    );

    setDraggedId(null);
    setDragGroup(null);
    setDropTargetId(null);

    try {
      await api.notices.reorder(
        group === 'PINNED'
          ? { pinnedIds: reordered.map((n) => n.id) }
          : { noticeIds: reordered.map((n) => n.id) }
      );
    } catch (err: any) {
      addToast(err?.message || 'Failed to save new order', 'error');
      void loadNoticeboardData(true);
    }
  };

  // Categories handlers
  const handleCreateCategory = async (name: string, color: string) => {
    try {
      const created = await api.notices.createCategory({ name, color });
      setCategories((prev) => [...prev, created]);
      addToast(`Category "${created.name}" created`, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to create category', 'error');
    }
  };

  const handleUpdateCategory = async (id: string, name: string, color: string) => {
    try {
      const updated = await api.notices.updateCategory(id, { name, color });
      setCategories((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      void loadNoticeboardData(true);
      addToast(`Category updated`, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to update category', 'error');
    }
  };

  const requestDeleteCategory = (cat: NoticeCategory) => {
    setConfirmState({
      open: true,
      title: `Delete Category "${cat.name}"?`,
      message: `Custom category "${cat.name}" will be deleted. Any existing notices in this category will safely move to General.`,
      confirmLabel: 'Delete Category',
      danger: true,
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          await api.notices.deleteCategory(cat.id);
          setCategories((prev) => prev.filter((c) => c.id !== cat.id));
          if (selectedCategory === cat.id) setSelectedCategory('ALL');
          void loadNoticeboardData(true);
          addToast(`Category "${cat.name}" deleted`, 'success');
          setConfirmState((s) => ({ ...s, open: false }));
        } catch (err: any) {
          addToast(err?.message || 'Failed to delete category', 'error');
        } finally {
          setConfirmLoading(false);
        }
      },
    });
  };

  // JSON Import
  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.notices)
        ? parsed.notices
        : [];
      if (list.length === 0) {
        addToast('No notices array found in selected JSON file', 'error');
        return;
      }
      const res: any = await api.notices.importJson(list);
      await loadNoticeboardData(true);
      addToast(`Imported ${res?.importedCount ?? list.length} notice(s)`, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Invalid JSON file', 'error');
    } finally {
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const renderNoticeCollection = (
    items: NoticeItem[],
    group: 'PINNED' | 'REGULAR'
  ) => {
    if (viewMode === 'LIST') {
      return (
        <div className="space-y-2.5">
          {items.map((notice) => (
            <NoticeListRow
              key={notice.id}
              notice={notice}
              categories={categories}
              isLightTheme={isLightTheme}
              canDrag={canReorder}
              isDragging={draggedId === notice.id}
              isDropTarget={dropTargetId === notice.id && dragGroup === group}
              onDragStart={(id) => {
                setDraggedId(id);
                setDragGroup(group);
              }}
              onDragOver={(_e, tid) => setDropTargetId(tid)}
              onDrop={(tid) => void handleDropReorder(group, tid)}
              onDragEnd={() => {
                setDraggedId(null);
                setDragGroup(null);
                setDropTargetId(null);
              }}
              onOpen={(n) => void openNoticeDetail(n)}
              onEdit={(n) => {
                setEditingNotice(n);
                setInitialReminderDate('');
                setIsFormOpen(true);
              }}
              onDuplicate={handleDuplicate}
              onCopy={handleCopyContent}
              onTogglePin={handleTogglePin}
              onToggleImportant={handleToggleImportant}
              onToggleArchive={handleToggleArchive}
              onSoftDelete={requestSoftDelete}
              onRestore={handleRestoreFromTrash}
              onPermanentDelete={requestPermanentDelete}
              onReminderAction={handleReminderAction}
              onPreviewAttachment={setPreviewAttachment}
            />
          ))}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
        {items.map((notice) => (
          <NoticeCard
            key={notice.id}
            notice={notice}
            categories={categories}
            isLightTheme={isLightTheme}
            canDrag={canReorder}
            isDragging={draggedId === notice.id}
            isDropTarget={dropTargetId === notice.id && dragGroup === group}
            onDragStart={(id) => {
              setDraggedId(id);
              setDragGroup(group);
            }}
            onDragOver={(_e, tid) => setDropTargetId(tid)}
            onDrop={(tid) => void handleDropReorder(group, tid)}
            onDragEnd={() => {
              setDraggedId(null);
              setDragGroup(null);
              setDropTargetId(null);
            }}
            onOpen={(n) => void openNoticeDetail(n)}
            onEdit={(n) => {
              setEditingNotice(n);
              setInitialReminderDate('');
              setIsFormOpen(true);
            }}
            onDuplicate={handleDuplicate}
            onCopy={handleCopyContent}
            onTogglePin={handleTogglePin}
            onToggleImportant={handleToggleImportant}
            onToggleArchive={handleToggleArchive}
            onSoftDelete={requestSoftDelete}
            onRestore={handleRestoreFromTrash}
            onPermanentDelete={requestPermanentDelete}
            onReminderAction={handleReminderAction}
            onPreviewAttachment={setPreviewAttachment}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <StickyNote size={24} className="text-[var(--accent)]" />
            <h1 className="text-2xl font-bold font-mono text-[var(--accent)]">Noticeboard</h1>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-muted)]">
              {counts.activeCount} Active · {counts.pinnedCount} Pinned
            </span>
          </div>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Personal digital board for pinned updates, sticky reminders, quick references, and documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJsonFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setIsCategoryModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text-primary)] transition-colors"
          >
            <Tag size={14} className="text-[var(--accent)]" /> Categories
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text-primary)] transition-colors"
            title="Import notices from JSON"
          >
            <Upload size={14} /> Import JSON
          </button>

          <button
            type="button"
            onClick={() => {
              const target = scopeTab === 'TRASH' ? trashedNotices : visibleNotices;
              exportNoticesToJson(target, categories);
              addToast(`Exported ${target.length} notice(s) to JSON`, 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text-primary)] transition-colors"
            title="Export visible notices to JSON"
          >
            <Download size={14} /> JSON
          </button>

          <button
            type="button"
            onClick={() => {
              const target = scopeTab === 'TRASH' ? trashedNotices : visibleNotices;
              if (target.length === 0) {
                addToast('No notices to export to PDF', 'info');
                return;
              }
              exportNoticesToPdfPrint(target);
              addToast('Opened print view to save as PDF', 'info');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text-primary)] transition-colors"
            title="Export visible notices to PDF"
          >
            <FileDown size={14} /> PDF
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingNotice(null);
              setInitialReminderDate('');
              setIsFormOpen(true);
            }}
            title="Shortcut: N or Alt+N"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold bg-[var(--accent)] text-black hover:brightness-110 transition-all shadow-lg"
          >
            <Plus size={16} />
            <span>Add New Notice</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono rounded bg-black/15">
              N
            </kbd>
          </button>
        </div>
      </div>

      {/* Overdue & Upcoming Reminders Banner */}
      {(reminderSummary.overdue.length > 0 || reminderSummary.upcoming.length > 0) && (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <Bell size={16} className="text-[var(--accent)]" />
              <span className="font-mono font-bold text-xs uppercase tracking-wider text-[var(--text-primary)]">
                Reminders Tracker
              </span>
              {reminderSummary.overdue.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setScopeTab('BOARD');
                    setStatusFilter('OVERDUE');
                  }}
                  className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[var(--danger)]/15 text-[var(--danger)] border border-[var(--danger)]/40"
                >
                  {reminderSummary.overdue.length} Overdue
                </button>
              )}
              {reminderSummary.upcoming.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setScopeTab('BOARD');
                    setStatusFilter('UPCOMING');
                  }}
                  className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[var(--warning)]/15 text-[var(--warning)] border border-[var(--warning)]/40"
                >
                  {reminderSummary.upcoming.length} Upcoming
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowRemindersDrawer(!showRemindersDrawer)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] font-mono"
            >
              {showRemindersDrawer ? 'Hide' : 'Show'}
            </button>
          </div>

          {showRemindersDrawer && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[...reminderSummary.overdue, ...reminderSummary.upcoming].slice(0, 6).map((item) => {
                const state = getNoticeReminderState(item);
                const isOverdue = state === 'OVERDUE';
                return (
                  <div
                    key={item.id}
                    onClick={() => void openNoticeDetail(item)}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isOverdue
                        ? 'bg-[var(--danger)]/10 border-[var(--danger)]/35 hover:border-[var(--danger)]'
                        : 'bg-[var(--surface-2)] border-[var(--border)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {item.title}
                      </div>
                      <div
                        className={`text-[11px] font-mono mt-0.5 ${
                          isOverdue ? 'text-[var(--danger)]' : 'text-[var(--warning)]'
                        }`}
                      >
                        {isOverdue ? 'OVERDUE · ' : ''}
                        {formatDateTimeLabel(item.reminderAt)}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => void handleReminderAction(item.id, 'COMPLETE')}
                        title="Complete reminder"
                        className="p-1.5 rounded-md bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)] hover:text-black transition-colors"
                      >
                        <Check size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReminderAction(item.id, 'DISMISS')}
                        title="Dismiss reminder"
                        className="p-1.5 rounded-md bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border)]"
                      >
                        <XCircle size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Scope Tabs + View Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'BOARD', label: 'All Notices', count: counts.activeCount, icon: StickyNote },
            { id: 'RECENT_UPDATED', label: 'Recently Updated', count: notices.length, icon: Clock },
            { id: 'RECENT_VIEWED', label: 'Recently Viewed', count: counts.recentViewedCount, icon: Eye },
            { id: 'ARCHIVED', label: 'Archived', count: counts.archivedCount, icon: Archive },
            { id: 'TRASH', label: 'Trash', count: counts.trashCount, icon: Trash2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = scopeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScopeTab(tab.id as NoticeScopeTab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  active
                    ? 'bg-[var(--accent)]/15 border-[var(--accent)]/50 text-[var(--accent)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon size={13} />
                <span>{tab.label}</span>
                <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-black/15">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {scopeTab === 'TRASH' && trashedNotices.length > 0 && (
            <button
              type="button"
              onClick={requestEmptyTrash}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--danger)]/15 text-[var(--danger)] border border-[var(--danger)]/40 hover:bg-[var(--danger)] hover:text-white transition-colors"
            >
              <Trash2 size={13} /> Empty Trash
            </button>
          )}

          {scopeTab !== 'TRASH' && (
            <div className="inline-flex items-center rounded-lg p-0.5 bg-[var(--surface)] border border-[var(--border)]">
              {[
                { mode: 'GRID', label: 'Grid', icon: LayoutGrid },
                { mode: 'LIST', label: 'List', icon: ListIcon },
                { mode: 'CALENDAR', label: 'Calendar', icon: CalIcon },
              ].map((v) => {
                const Icon = v.icon;
                const active = viewMode === v.mode;
                return (
                  <button
                    key={v.mode}
                    type="button"
                    onClick={() => setViewMode(v.mode as NoticeViewMode)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--accent)] text-black'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon size={13} />
                    <span>{v.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Category Pills & Search/Filter/Sort Controls */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
        {/* Category Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
              selectedCategory === 'ALL'
                ? 'bg-[var(--accent)] text-black border-[var(--accent)] font-bold'
                : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text-primary)]'
            }`}
          >
            All Categories
            <span className="font-mono text-[10px] opacity-80">{counts.activeCount}</span>
          </button>

          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            const catCount =
              counts.catCounts[cat.id] ??
              counts.catCounts[`name:${cat.name.toLowerCase()}`] ??
              0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(active ? 'ALL' : cat.id)}
                style={
                  active
                    ? {
                        backgroundColor: `${cat.color}25`,
                        borderColor: cat.color,
                        color: 'var(--text-primary)',
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? 'font-bold'
                    : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: cat.color || '#00d4aa' }}
                />
                <span>{cat.name}</span>
                <span className="font-mono text-[10px] opacity-75">{catCount}</span>
              </button>
            );
          })}
        </div>

        {/* Search + Dropdown Filters + Sort */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div className="md:col-span-4 relative flex items-center">
            <Search size={15} className="absolute left-3 text-[var(--text-muted)] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notices by title, content, or #tag..."
              className="w-full bg-[var(--surface-2)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg pl-9 pr-8 py-2 text-xs text-[var(--text-primary)] outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="md:col-span-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as any)}
              className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none"
              title="Filter by Priority"
            >
              <option value="ALL">All Priorities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>

          {scopeTab === 'BOARD' && (
            <>
              <div className="md:col-span-2">
                <select
                  value={pinFilter}
                  onChange={(e) => setPinFilter(e.target.value as NoticePinFilter)}
                  className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none"
                  title="Filter by Pin Status"
                >
                  <option value="ALL">Pinned & Unpinned</option>
                  <option value="PINNED">Pinned Only</option>
                  <option value="UNPINNED">Unpinned Only</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as NoticeStatusFilter)}
                  className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none"
                  title="Filter by Status or Reminder"
                >
                  <option value="ACTIVE">Active Notices</option>
                  <option value="WITH_REMINDERS">With Reminders</option>
                  <option value="OVERDUE">Overdue Reminders</option>
                  <option value="UPCOMING">Upcoming Reminders</option>
                  <option value="IMPORTANT">Important Only</option>
                  <option value="EXPIRED">Expired Only</option>
                  <option value="ARCHIVED">Archived</option>
                  <option value="ALL">Active + Archived</option>
                </select>
              </div>
            </>
          )}

          <div className={`${scopeTab === 'BOARD' ? 'md:col-span-2' : 'md:col-span-6'} flex items-center gap-2`}>
            <div className="flex-1 flex items-center gap-1.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg px-2.5 py-2">
              <ArrowUpDown size={13} className="text-[var(--accent)] shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as NoticeSortOption)}
                className="w-full bg-transparent text-xs text-[var(--text-primary)] outline-none"
                title="Sort notices"
              >
                <option value="CUSTOM">Custom Order (Drag)</option>
                <option value="NEWEST">Newest First</option>
                <option value="OLDEST">Oldest First</option>
                <option value="UPDATED">Recently Updated</option>
                <option value="PRIORITY">Priority (High to Low)</option>
                <option value="REMINDER">Reminder Date</option>
                <option value="ALPHA">Alphabetical (A–Z)</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('ALL');
                  setPriorityFilter('ALL');
                  setPinFilter('ALL');
                  setStatusFilter('ACTIVE');
                }}
                className="p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--danger)] text-[var(--text-muted)] hover:text-[var(--danger)]"
                title="Reset all filters"
              >
                <Filter size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-16 text-center space-y-3">
          <Loader2 size={28} className="mx-auto animate-spin text-[var(--accent)]" />
          <p className="text-sm font-mono text-[var(--text-muted)]">Loading Noticeboard...</p>
        </div>
      ) : error ? (
        <div className="bg-[var(--surface)] border border-[var(--danger)]/40 rounded-2xl p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-[var(--danger)]">{error}</p>
          <button
            type="button"
            onClick={() => void loadNoticeboardData()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs font-semibold text-[var(--text-primary)]"
          >
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      ) : scopeTab !== 'TRASH' && viewMode === 'CALENDAR' ? (
        <NoticeCalendarView
          notices={visibleNotices}
          categories={categories}
          onOpenNotice={(n) => void openNoticeDetail(n)}
          onCreateForDate={(isoDate) => {
            setEditingNotice(null);
            setInitialReminderDate(isoDate);
            setIsFormOpen(true);
          }}
        />
      ) : visibleNotices.length === 0 ? (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-14 text-center space-y-3">
          {scopeTab === 'TRASH' ? (
            <Trash2 size={38} className="mx-auto text-[var(--text-dim)]" />
          ) : scopeTab === 'ARCHIVED' ? (
            <FolderArchive size={38} className="mx-auto text-[var(--text-dim)]" />
          ) : (
            <StickyNote size={38} className="mx-auto text-[var(--text-dim)]" />
          )}

          <h3 className="font-bold text-base text-[var(--text-primary)]">
            {scopeTab === 'TRASH'
              ? 'Trash is empty'
              : scopeTab === 'ARCHIVED'
              ? 'No archived notices'
              : scopeTab === 'RECENT_VIEWED'
              ? 'No recently viewed notices yet'
              : hasActiveFilters
              ? 'No notices match your current filters'
              : 'Your Noticeboard is empty'}
          </h3>

          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
            {scopeTab === 'TRASH'
              ? 'Deleted notices stay safely in Trash until you restore them or delete them permanently.'
              : scopeTab === 'ARCHIVED'
              ? 'Archive older notices to keep your board focused while retaining them for reference.'
              : hasActiveFilters
              ? 'Try clearing search or filter criteria to see more notices.'
              : 'Create your first sticky notice with rich formatting, color coding, attachments, and smart reminders.'}
          </p>

          {scopeTab === 'BOARD' && !hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setEditingNotice(null);
                setInitialReminderDate('');
                setIsFormOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-[var(--accent)] text-black hover:brightness-110 mt-2"
            >
              <Plus size={14} /> Add First Notice
            </button>
          )}
        </div>
      ) : scopeTab === 'BOARD' ? (
        <div className="space-y-7">
          {/* Pinned Notices Section */}
          {pinnedBoardNotices.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Pin size={15} className="text-[var(--accent)] fill-current" />
                  <h2 className="font-mono font-bold text-xs uppercase tracking-widest text-[var(--text-primary)]">
                    Pinned Notices ({pinnedBoardNotices.length})
                  </h2>
                </div>
                {canReorder && pinnedBoardNotices.length > 1 && (
                  <span className="text-[11px] font-mono text-[var(--text-dim)]">
                    Drag cards to reorder pinned items
                  </span>
                )}
              </div>
              {renderNoticeCollection(pinnedBoardNotices, 'PINNED')}
            </section>
          )}

          {/* All / Other Notices Section */}
          {regularBoardNotices.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <StickyNote size={15} className="text-[var(--text-muted)]" />
                  <h2 className="font-mono font-bold text-xs uppercase tracking-widest text-[var(--text-primary)]">
                    {pinnedBoardNotices.length > 0
                      ? `All Notices (${regularBoardNotices.length})`
                      : `Notices (${regularBoardNotices.length})`}
                  </h2>
                </div>
                {canReorder && regularBoardNotices.length > 1 && (
                  <span className="text-[11px] font-mono text-[var(--text-dim)]">
                    Drag cards to reorder
                  </span>
                )}
              </div>
              {renderNoticeCollection(regularBoardNotices, 'REGULAR')}
            </section>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {scopeTab === 'TRASH' && (
            <div className="px-4 py-2.5 rounded-xl bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-xs text-[var(--text-muted)] flex items-center justify-between">
              <span>
                Items in Trash are soft-deleted and hidden from your board. Restore any item or delete forever.
              </span>
            </div>
          )}
          {renderNoticeCollection(visibleNotices, 'REGULAR')}
        </div>
      )}

      {/* Modals */}
      <NoticeFormModal
        open={isFormOpen}
        editingNotice={editingNotice}
        categories={categories}
        initialReminderDate={initialReminderDate}
        initialWorking={editingNotice ? isWorking('NOTICE', editingNotice.id) : false}
        onClose={() => {
          setIsFormOpen(false);
          setEditingNotice(null);
          setInitialReminderDate('');
        }}
        onSave={handleSaveNotice}
        onOpenCategoryManager={() => setIsCategoryModalOpen(true)}
        onPreviewAttachment={setPreviewAttachment}
      />

      <NoticeDetailModal
        notice={detailNotice}
        categories={categories}
        isLightTheme={isLightTheme}
        onClose={() => setDetailNotice(null)}
        onEdit={(n) => {
          setEditingNotice(n);
          setInitialReminderDate('');
          setIsFormOpen(true);
        }}
        onDuplicate={handleDuplicate}
        onCopy={handleCopyContent}
        onTogglePin={handleTogglePin}
        onToggleImportant={handleToggleImportant}
        onToggleArchive={handleToggleArchive}
        onSoftDelete={requestSoftDelete}
        onRestore={handleRestoreFromTrash}
        onPermanentDelete={requestPermanentDelete}
        onReminderAction={handleReminderAction}
        onPreviewAttachment={setPreviewAttachment}
      />

      <NoticeCategoryManagerModal
        open={isCategoryModalOpen}
        categories={categories}
        onClose={() => setIsCategoryModalOpen(false)}
        onCreate={handleCreateCategory}
        onUpdate={handleUpdateCategory}
        onRequestDelete={requestDeleteCategory}
      />

      <NoticeAttachmentPreviewModal
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />

      <NoticeConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        loading={confirmLoading}
        onConfirm={() => void confirmState.onConfirm()}
        onCancel={() => !confirmLoading && setConfirmState((s) => ({ ...s, open: false }))}
      />
    </div>
  );
}
