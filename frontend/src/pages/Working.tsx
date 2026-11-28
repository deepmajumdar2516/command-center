import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BriefcaseBusiness,
  Search,
  X,
  ArrowUpDown,
  Eye,
  Edit2,
  Trash2,
  Folder,
  CheckSquare,
  Target,
  Lightbulb,
  Briefcase,
  BookOpen,
  FileText,
  Table,
  Calendar,
  Monitor,
  Clock,
  RotateCcw,
  CircleMinus,
} from 'lucide-react';
import {
  useWorking,
  STORE_BY_RESOURCE,
  type WorkingCategoryGroup,
  type WorkingEntityType,
  type WorkingItem,
} from '../stores';
import { api } from '../services/api';
import { useToast } from '../components/Toaster';
import { formatDateDDMMYYYY } from '../utils/dateFormat';

type CategoryFilter = WorkingCategoryGroup | 'ALL' | 'OTHER_ALL';
type SortField = 'recent' | 'alpha' | 'priority';
type SortDir = 'asc' | 'desc';

const CATEGORY_TABS: { key: WorkingCategoryGroup | 'ALL'; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'PROJECTS', label: 'Projects' },
  { key: 'TASKS', label: 'Tasks' },
  { key: 'GOALS', label: 'Goals' },
  { key: 'IDEAS', label: 'Ideas' },
  { key: 'APPLICATIONS', label: 'Applications' },
  { key: 'LEARNING', label: 'Learning' },
  { key: 'NOTES', label: 'Notes' },
  { key: 'OTHER', label: 'Other' },
];

const PRIORITY_RANK: Record<string, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const PRIORITY_BADGE_STYLES: Record<string, string> = {
  CRITICAL: 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/30',
  HIGH: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30',
  MEDIUM: 'bg-[var(--surface-3)] text-[var(--text-muted)] border-[var(--border)]',
  LOW: 'bg-[var(--surface-2)] text-[var(--text-dim)] border-[var(--border)]',
};

const SECTION_STYLE_MAP: Record<
  WorkingEntityType,
  { icon: React.ElementType; badgeClass: string }
> = {
  PROJECT: {
    icon: Folder,
    badgeClass: 'text-[var(--info)] bg-[var(--info)]/10 border-[var(--info)]/30',
  },
  PROJECT2: {
    icon: Folder,
    badgeClass: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
  },
  TASK: {
    icon: CheckSquare,
    badgeClass: 'text-[var(--accent)] bg-[var(--accent)]/10 border-[var(--accent)]/30',
  },
  GOAL: {
    icon: Target,
    badgeClass: 'text-[var(--purple)] bg-[var(--purple)]/10 border-[var(--purple)]/30',
  },
  IDEA: {
    icon: Lightbulb,
    badgeClass: 'text-[var(--warning)] bg-[var(--warning)]/10 border-[var(--warning)]/30',
  },
  APPLICATION: {
    icon: Briefcase,
    badgeClass: 'text-sky-400 bg-sky-500/10 border-sky-500/30',
  },
  LEARNING: {
    icon: BookOpen,
    badgeClass: 'text-teal-400 bg-teal-500/10 border-teal-500/30',
  },
  NOTE: {
    icon: FileText,
    badgeClass: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
  },
  WORKSHEET: {
    icon: Table,
    badgeClass: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
  },
  CALENDAR_EVENT: {
    icon: Calendar,
    badgeClass: 'text-violet-400 bg-violet-500/10 border-violet-500/30',
  },
  WHITEBOARD: {
    icon: Monitor,
    badgeClass: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30',
  },
  WHITEBOARD2: {
    icon: Monitor,
    badgeClass: 'text-fuchsia-400 bg-fuchsia-500/10 border-fuchsia-500/30',
  },
};

function formatStatusLabel(status?: string | null): string {
  if (!status) return '';
  return status.replace(/_/g, ' ');
}

export function Working() {
  const navigate = useNavigate();
  const { items, stats, categoryCounts, loading, fetch, removeWorking } = useWorking();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [sortField, setSortField] = useState<SortField>('recent');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  useEffect(() => {
    void fetch();
  }, [fetch]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'alpha' ? 'asc' : 'desc');
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (categoryFilter === 'OTHER_ALL') {
        if (item.categoryGroup === 'PROJECTS' || item.categoryGroup === 'TASKS') return false;
      } else if (categoryFilter !== 'ALL' && item.categoryGroup !== categoryFilter) {
        return false;
      }

      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.description && item.description.toLowerCase().includes(q)) ||
        item.sectionLabel.toLowerCase().includes(q) ||
        (item.category && item.category.toLowerCase().includes(q)) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortField === 'alpha') {
        const cmp = a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
        return sortDir === 'asc' ? cmp : -cmp;
      }
      if (sortField === 'priority') {
        const rankA = a.priority ? PRIORITY_RANK[a.priority.toUpperCase()] || 0 : -1;
        const rankB = b.priority ? PRIORITY_RANK[b.priority.toUpperCase()] || 0 : -1;
        if (rankA === -1 && rankB !== -1) return 1;
        if (rankB === -1 && rankA !== -1) return -1;
        if (rankA !== rankB) {
          return sortDir === 'asc' ? rankA - rankB : rankB - rankA;
        }
        return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
      }
      const timeA = new Date(a.addedAt).getTime();
      const timeB = new Date(b.addedAt).getTime();
      return sortDir === 'asc' ? timeA - timeB : timeB - timeA;
    });
  }, [items, search, categoryFilter, sortField, sortDir]);

  const handleOpenItem = (item: WorkingItem, mode: 'view' | 'edit') => {
    navigate(`${item.routePath}?item=${encodeURIComponent(item.entityId)}&mode=${mode}`);
  };

  const handleDeleteOriginal = async (item: WorkingItem) => {
    if (!item.supportsDelete) return;
    if (
      !window.confirm(
        `Delete "${item.title}" from ${item.sectionLabel}? This will also remove it from Working.`
      )
    ) {
      return;
    }

    const key = `${item.entityType}:${item.entityId}`;
    setDeletingKey(key);
    try {
      const resourceApi = (api as any)[item.resourceKey];
      if (!resourceApi || typeof resourceApi.delete !== 'function') {
        throw new Error('Deletion is not supported for this module');
      }
      await resourceApi.delete(item.entityId);
      await fetch({ silent: true });
      const moduleStore = STORE_BY_RESOURCE[item.resourceKey];
      if (moduleStore) {
        void moduleStore.getState().fetch();
      }
      useToast.getState().addToast(`Deleted "${item.title}"`, 'info');
    } catch (error: any) {
      console.error('Failed to delete original item from Working:', error);
      useToast.getState().addToast(error?.message || 'Failed to delete item', 'error');
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="h-full flex flex-col space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shrink-0">
        <div>
          <h1 className="text-2xl font-bold font-mono text-[var(--accent)] flex items-center gap-2.5">
            <BriefcaseBusiness size={24} /> Working
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Centralized workspace for everything you are actively working on across all sections.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetch()}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-xs font-mono text-[var(--text-primary)] transition-colors disabled:opacity-50"
          title="Refresh Working items"
        >
          <RotateCcw size={14} className={loading ? 'animate-spin text-[var(--accent)]' : ''} />
          <span>Sync</span>
        </button>
      </div>

      {/* Overview Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 shrink-0">
        {[
          {
            label: 'Total Active Items',
            count: stats.total,
            color: 'var(--accent)',
            filter: 'ALL' as CategoryFilter,
          },
          {
            label: 'Active Projects',
            count: stats.projects,
            color: 'var(--info)',
            filter: 'PROJECTS' as CategoryFilter,
          },
          {
            label: 'Active Tasks',
            count: stats.tasks,
            color: 'var(--warning)',
            filter: 'TASKS' as CategoryFilter,
          },
          {
            label: 'Other Active Items',
            count: stats.other,
            color: 'var(--purple)',
            filter: 'OTHER_ALL' as CategoryFilter,
          },
        ].map((stat) => {
          const isSelected = categoryFilter === stat.filter;
          return (
            <button
              key={stat.label}
              type="button"
              onClick={() =>
                setCategoryFilter((prev) => (prev === stat.filter ? 'ALL' : stat.filter))
              }
              className={`text-left bg-[var(--surface)] border rounded-lg p-4 flex flex-col justify-between transition-all cursor-pointer ${
                isSelected && stat.filter !== 'ALL'
                  ? 'border-[var(--accent)] bg-[var(--surface-2)]'
                  : 'border-[var(--border)] hover:border-[var(--text-muted)] hover:bg-[var(--surface-2)]'
              }`}
            >
              <span className="text-xs sm:text-sm text-[var(--text-muted)] font-bold">
                {stat.label}
              </span>
              <span className="text-3xl sm:text-4xl font-mono font-bold mt-2" style={{ color: stat.color }}>
                {stat.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {CATEGORY_TABS.map((tab) => {
          const count = categoryCounts[tab.key] || 0;
          const active = categoryFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setCategoryFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--accent)] text-black border-[var(--accent)] font-bold'
                  : 'bg-[var(--surface)] text-[var(--text-primary)] border-[var(--border)] hover:border-[var(--accent)]/50'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                  active ? 'bg-black/20 text-black' : 'bg-[var(--surface-3)] text-[var(--text-muted)]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
        {categoryFilter === 'OTHER_ALL' && (
          <span className="text-xs font-mono text-[var(--purple)] px-2 py-1 bg-[var(--purple)]/10 border border-[var(--purple)]/30 rounded-lg flex items-center gap-1.5">
            Filtered: Goals, Ideas, Applications, Learning, Notes & Other
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className="hover:text-white"
              title="Clear filter"
            >
              <X size={12} />
            </button>
          </span>
        )}
      </div>

      {/* Search & Sort Controls */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between shrink-0">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            size={16}
          />
          <input
            type="text"
            placeholder="Search active items by title, description, section, or tags..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg pl-10 pr-8 py-2 focus:border-[var(--accent)] outline-none text-[var(--text-primary)] transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-white"
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)] py-1">Sort by:</span>
          {(
            [
              ['recent', 'Recently Added'],
              ['alpha', 'Alphabetical'],
              ['priority', 'Priority'],
            ] as [SortField, string][]
          ).map(([field, label]) => (
            <button
              key={field}
              type="button"
              onClick={() => toggleSort(field)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition-colors ${
                sortField === field
                  ? 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/40'
                  : 'bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{label}</span>
              {sortField === field && (
                <ArrowUpDown size={12} className={sortDir === 'asc' ? 'rotate-180' : ''} />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Currently Working On List / Grid */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {loading && items.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-[var(--text-muted)] font-mono text-sm">
            Loading active workspace...
          </div>
        ) : items.length === 0 ? (
          <div className="bg-[var(--surface)] border border-dashed border-[var(--border)] rounded-xl p-12 text-center max-w-xl mx-auto mt-6">
            <BriefcaseBusiness size={44} className="mx-auto text-[var(--accent)]/60 mb-3" />
            <h2 className="text-lg font-bold text-[var(--text-primary)] mb-1">
              Nothing in Working yet
            </h2>
            <p className="text-sm text-[var(--text-muted)] mb-5">
              Enable the <span className="text-[var(--accent)] font-semibold">Add to Working</span> toggle on any project, task, goal, idea, application, learning item, or note to track it here without duplicating it.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/projects')}
                className="px-3.5 py-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--text-primary)] transition-colors"
              >
                Browse Projects
              </button>
              <button
                type="button"
                onClick={() => navigate('/tasks')}
                className="px-3.5 py-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--text-primary)] transition-colors"
              >
                Browse Tasks
              </button>
              <button
                type="button"
                onClick={() => navigate('/ideas')}
                className="px-3.5 py-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--text-primary)] transition-colors"
              >
                Browse Idea Vault
              </button>
            </div>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-10 text-center">
            <p className="text-[var(--text-muted)] text-sm mb-3">
              No active items match your current search or category filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('ALL');
              }}
              className="px-3.5 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--accent)] hover:border-[var(--accent)] transition-colors"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-4">
            {filteredItems.map((item) => {
              const sectionMeta = SECTION_STYLE_MAP[item.entityType] || {
                icon: BriefcaseBusiness,
                badgeClass: 'text-[var(--accent)] bg-[var(--accent)]/10 border-[var(--accent)]/30',
              };
              const SectionIcon = sectionMeta.icon;
              const isDeleting = deletingKey === `${item.entityType}:${item.entityId}`;

              return (
                <div
                  key={item.id}
                  className="bg-[var(--surface)] border border-[var(--border)] rounded-lg flex flex-col overflow-hidden hover:border-[var(--accent)]/45 transition-colors group"
                >
                  {/* Card Header */}
                  <div className="p-4 border-b border-[var(--border)] bg-[var(--surface-2)] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-mono font-semibold ${sectionMeta.badgeClass}`}
                      >
                        <SectionIcon size={12} />
                        <span>{item.sectionLabel}</span>
                      </span>

                      <div className="flex items-center gap-1.5">
                        {item.priority && (
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${
                              PRIORITY_BADGE_STYLES[item.priority.toUpperCase()] ||
                              'bg-[var(--surface-3)] text-[var(--text-muted)] border-[var(--border)]'
                            }`}
                          >
                            {item.priority}
                          </span>
                        )}
                        {item.status && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-primary)] border border-[var(--border)] font-mono uppercase tracking-wider">
                            {formatStatusLabel(item.status)}
                          </span>
                        )}
                      </div>
                    </div>

                    <h3
                      onClick={() => handleOpenItem(item, 'view')}
                      className="font-bold text-base text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer line-clamp-2 transition-colors"
                    >
                      {item.title}
                    </h3>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 flex-1 flex flex-col space-y-3">
                    {item.description ? (
                      <p className="text-sm text-[var(--text-muted)] line-clamp-3 flex-1 whitespace-pre-wrap">
                        {item.description}
                      </p>
                    ) : (
                      <p className="text-xs text-[var(--text-dim)] italic flex-1">
                        No description available.
                      </p>
                    )}

                    {typeof item.progress === 'number' && (
                      <div>
                        <div className="flex justify-between text-[11px] text-[var(--text-muted)] mb-1">
                          <span>Progress</span>
                          <span className="font-mono text-[var(--accent)] font-semibold">
                            {item.progress}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[var(--surface-3)] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[var(--accent)] transition-all"
                            style={{ width: `${Math.min(100, Math.max(0, item.progress))}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {(item.category || item.tags.length > 0) && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.category && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)] border border-[var(--border)]">
                            {item.category}
                          </span>
                        )}
                        {item.tags.slice(0, 4).map((tag, idx) => (
                          <span
                            key={`${tag}-${idx}`}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20"
                          >
                            {tag}
                          </span>
                        ))}
                        {item.tags.length > 4 && (
                          <span className="text-[10px] px-1.5 py-0.5 text-[var(--text-dim)]">
                            +{item.tags.length - 4}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-dim)] font-mono">
                      <span className="flex items-center gap-1" title="Date added to Working">
                        <Clock size={11} /> Added: {formatDateDDMMYYYY(item.addedAt)}
                      </span>
                      {item.dueDate && (
                        <span className="flex items-center gap-1 text-[var(--text-muted)]">
                          <Calendar size={11} /> Due: {formatDateDDMMYYYY(item.dueDate)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Actions Footer */}
                  <div className="px-4 py-2.5 bg-[var(--surface-2)] border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenItem(item, 'view')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--surface-3)] hover:bg-[var(--accent)] hover:text-black text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
                        title="Open original detail page"
                      >
                        <Eye size={13} />
                        <span>Open</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenItem(item, 'edit')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--surface-3)] hover:border-[var(--accent)] border border-transparent text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                        title="Edit original record"
                      >
                        <Edit2 size={13} />
                        <span>Edit</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void removeWorking(item.entityType, item.entityId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--warning)]/60 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--warning)] transition-colors cursor-pointer"
                        title="Remove from Working (keeps original record)"
                      >
                        <CircleMinus size={13} />
                        <span>Remove</span>
                      </button>
                      {item.supportsDelete && (
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleDeleteOriginal(item)}
                          className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger)]/10 transition-colors cursor-pointer disabled:opacity-50"
                          title={`Delete original ${item.sectionLabel} record`}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
