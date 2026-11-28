import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGoals, useWorking } from '../stores';
import {
  Plus, Search, Trash2, Edit2, Target, Calendar, ArrowUpDown,
  Eye, X, Check, CheckCircle2, Circle, Flag, Zap, ListChecks
} from 'lucide-react';
import { DateInput } from '../components/DateInput';
import { CollapsibleSection, FormField } from '../components/FormSection';
import { WorkingFormSwitch, WorkingToggle } from '../components/WorkingToggle';
import { formatDateDDMMYYYY, isoDateOnlyToTimestamp, toIsoDateOnly } from '../utils/dateFormat';

const GOAL_STATUSES = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'COMPLETED', label: 'Completed' },
];

const GOAL_CATEGORIES = [
  'Career',
  'Education',
  'Financial',
  'Health & Fitness',
  'Personal Development',
  'Projects',
  'Business',
  'Lifestyle',
  'Other',
];

const STATUS_BADGE_COLORS: Record<string, string> = {
  ACTIVE: 'bg-[var(--purple)]/15 text-[var(--purple)] border-[var(--purple)]/30',
  PAUSED: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30',
  COMPLETED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
};

type SortField = 'targetDate' | 'progress' | 'createdAt' | 'name';
type SortDir = 'asc' | 'desc';

interface MilestoneItem {
  id: string;
  name: string;
  description: string;
  targetDate: string; // YYYY-MM-DD or ''
  completed: boolean;
}

interface GoalFormState {
  name: string;
  description: string;
  status: string;
  category: string;
  progress: number;
  startDate: string;
  targetDate: string;
  whyGoal: string;
  successCriteria: string;
  milestones: MilestoneItem[];
  autoProgress: boolean;
  nextAction: string;
  notes: string;
}

const inputClass =
  'w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors';
const errorInputClass =
  'w-full bg-[var(--surface-2)] border border-[var(--danger)] rounded px-3 py-2 text-[var(--text-primary)] outline-none focus:border-[var(--danger)] transition-colors';

function createClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ms-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeMilestones(raw?: any[]): MilestoneItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((m: any) => ({
    id: m.id || createClientId(),
    name: m.name || '',
    description: m.description || '',
    targetDate: m.targetDate ? toIsoDateOnly(m.targetDate) : '',
    completed: Boolean(m.completed),
  }));
}

function calcMilestoneProgress(milestones: MilestoneItem[]): number {
  if (milestones.length === 0) return 0;
  const done = milestones.filter((m) => m.completed).length;
  return Math.round((done / milestones.length) * 100);
}

function buildFormFromGoal(goal?: any): GoalFormState {
  if (!goal) {
    return {
      name: '',
      description: '',
      status: 'ACTIVE',
      category: '',
      progress: 0,
      startDate: '',
      targetDate: '',
      whyGoal: '',
      successCriteria: '',
      milestones: [],
      autoProgress: false,
      nextAction: '',
      notes: '',
    };
  }
  return {
    name: goal.name || '',
    description: goal.description || '',
    status: goal.status || 'ACTIVE',
    category: goal.category || '',
    progress: typeof goal.progress === 'number' ? Math.min(100, Math.max(0, goal.progress)) : 0,
    startDate: toIsoDateOnly(goal.startDate),
    targetDate: toIsoDateOnly(goal.targetDate),
    whyGoal: goal.whyGoal || '',
    successCriteria: goal.successCriteria || '',
    milestones: normalizeMilestones(goal.milestones),
    autoProgress: Boolean(goal.autoProgress),
    nextAction: goal.nextAction || '',
    notes: goal.notes || '',
  };
}

function InlineGoalProgressSlider({
  initialProgress,
  onCommit,
  onClose,
}: {
  initialProgress: number;
  onCommit: (val: number) => void;
  onClose: () => void;
}) {
  const [val, setVal] = useState(initialProgress);
  return (
    <div className="mt-2 flex items-center gap-2 bg-[var(--surface-2)] p-2 rounded border border-[var(--border)]">
      <input
        type="range"
        min={0}
        max={100}
        value={val}
        onChange={(e) => setVal(Number(e.target.value))}
        onPointerUp={() => onCommit(val)}
        onKeyUp={() => onCommit(val)}
        className="flex-1 accent-[var(--purple)] cursor-pointer"
      />
      <span className="font-mono text-[11px] text-[var(--purple)] w-9 text-right">{val}%</span>
      <button
        type="button"
        onClick={() => {
          if (val !== initialProgress) onCommit(val);
          onClose();
        }}
        className="p-1 text-[var(--accent)] hover:bg-[var(--surface-3)] rounded"
        title="Done"
      >
        <Check size={12} />
      </button>
    </div>
  );
}

function GoalDetailModal({
  goal,
  onClose,
  onEdit,
  onDelete,
  onQuickUpdate,
}: {
  goal: any;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onQuickUpdate: (id: string, patch: any) => Promise<void>;
}) {
  const milestones = normalizeMilestones(goal.milestones);
  const completedCount = milestones.filter((m) => m.completed).length;
  const progressVal = typeof goal.progress === 'number' ? goal.progress : 0;
  const [sliderVal, setSliderVal] = useState(progressVal);

  useEffect(() => {
    setSliderVal(progressVal);
  }, [progressVal]);

  const handleStatusSelect = (newStatus: string) => {
    if (newStatus === 'COMPLETED') {
      onQuickUpdate(goal.id, {
        status: 'COMPLETED',
        progress: 100,
        completedAt: new Date().toISOString(),
      });
    } else {
      // Preserve current progress when switching to Active or Paused
      onQuickUpdate(goal.id, {
        status: newStatus,
        completedAt: null,
      });
    }
  };

  const handleToggleMilestone = (milestoneId: string) => {
    const updatedMilestones = milestones.map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
    const serialized = updatedMilestones.map((m) => ({
      ...m,
      targetDate: m.targetDate ? isoDateOnlyToTimestamp(m.targetDate) : null,
    }));
    const patch: any = { milestones: serialized };
    if (goal.autoProgress && goal.status !== 'COMPLETED' && updatedMilestones.length > 0) {
      patch.progress = calcMilestoneProgress(updatedMilestones);
    }
    onQuickUpdate(goal.id, patch);
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-[var(--surface)] rounded-lg border border-[var(--border)] w-full max-w-2xl shadow-xl m-auto max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border)] p-5 flex justify-between items-start z-10">
          <div className="flex-1 min-w-0 mr-4">
            <h2 className="text-xl font-bold text-[var(--text-primary)]">{goal.name}</h2>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <select
                value={goal.status}
                onChange={(e) => handleStatusSelect(e.target.value)}
                className={`text-[11px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider outline-none cursor-pointer ${
                  STATUS_BADGE_COLORS[goal.status] || 'bg-[var(--surface-3)] text-[var(--text-muted)]'
                }`}
              >
                {GOAL_STATUSES.map((s) => (
                  <option
                    key={s.value}
                    value={s.value}
                    className="bg-[var(--surface-2)] text-[var(--text-primary)]"
                  >
                    {s.label}
                  </option>
                ))}
              </select>
              {goal.category && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)] font-bold uppercase tracking-wider">
                  {goal.category}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <WorkingToggle entityType="GOAL" entityId={goal.id} variant="compact" />
            <button
              onClick={onEdit}
              className="p-2 text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
              title="Edit Goal"
            >
              <Edit2 size={16} />
            </button>
            <button
              onClick={onDelete}
              className="p-2 text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors"
              title="Delete Goal"
            >
              <Trash2 size={16} />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-[var(--text-muted)] hover:text-white transition-colors"
              title="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Dates */}
          <div className="flex flex-wrap gap-4 text-xs text-[var(--text-muted)]">
            {goal.startDate && <span>Start Date: {formatDateDDMMYYYY(goal.startDate)}</span>}
            {goal.targetDate && <span>Target Date: {formatDateDDMMYYYY(goal.targetDate)}</span>}
            {goal.completedAt && (
              <span className="text-emerald-400">Completed: {formatDateDDMMYYYY(goal.completedAt)}</span>
            )}
          </div>

          {goal.description && (
            <div>
              <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">
                Description
              </h4>
              <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap">{goal.description}</p>
            </div>
          )}

          {/* Progress Box */}
          <div className="bg-[var(--surface-2)] p-4 rounded-lg border border-[var(--border)] space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-[var(--text-muted)] font-bold uppercase tracking-wider">Progress</span>
              <span className="font-mono text-[var(--purple)] font-bold">{sliderVal}%</span>
            </div>
            <div className="h-2 w-full bg-[var(--surface-3)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--purple)] transition-all"
                style={{ width: `${sliderVal}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={sliderVal}
              onChange={(e) => setSliderVal(Number(e.target.value))}
              onPointerUp={() => {
                if (sliderVal !== progressVal) onQuickUpdate(goal.id, { progress: sliderVal });
              }}
              onKeyUp={() => {
                if (sliderVal !== progressVal) onQuickUpdate(goal.id, { progress: sliderVal });
              }}
              className="w-full accent-[var(--purple)] cursor-pointer"
            />
            {sliderVal === 100 && goal.status !== 'COMPLETED' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)] text-xs">
                <span className="text-emerald-400">Progress reached 100%! Ready to mark as completed?</span>
                <button
                  type="button"
                  onClick={() => handleStatusSelect('COMPLETED')}
                  className="px-3 py-1 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold hover:bg-emerald-500 hover:text-black transition-colors"
                >
                  Confirm & Complete
                </button>
              </div>
            )}
          </div>

          {/* Why & Success Criteria */}
          {(goal.whyGoal || goal.successCriteria || goal.nextAction) && (
            <div className="space-y-3 border-t border-[var(--border)] pt-4">
              {goal.whyGoal && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">
                    Why This Goal?
                  </h4>
                  <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap">{goal.whyGoal}</p>
                </div>
              )}
              {goal.successCriteria && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">
                    Success Criteria
                  </h4>
                  <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap">{goal.successCriteria}</p>
                </div>
              )}
              {goal.nextAction && (
                <div className="p-3 rounded bg-[var(--accent)]/10 border border-[var(--accent)]/25">
                  <h4 className="text-[10px] text-[var(--accent)] font-bold uppercase tracking-wider mb-1 flex items-center gap-1">
                    <Zap size={12} /> Next Action
                  </h4>
                  <p className="text-sm text-[var(--text-primary)]">{goal.nextAction}</p>
                </div>
              )}
            </div>
          )}

          {/* Milestones Checklist */}
          {milestones.length > 0 && (
            <div className="space-y-3 border-t border-[var(--border)] pt-4">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--purple)] flex items-center gap-1.5">
                  <ListChecks size={14} /> Milestones ({completedCount}/{milestones.length})
                </h3>
                {goal.status !== 'COMPLETED' && (
                  <button
                    type="button"
                    onClick={() =>
                      onQuickUpdate(goal.id, { progress: calcMilestoneProgress(milestones) })
                    }
                    className="text-xs px-2.5 py-1 rounded bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--purple)] text-[var(--text-muted)] hover:text-[var(--purple)] transition-colors"
                  >
                    Sync Progress ({calcMilestoneProgress(milestones)}%)
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {milestones.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => handleToggleMilestone(m.id)}
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      m.completed
                        ? 'bg-[var(--surface-2)]/50 border-[var(--purple)]/30 opacity-80'
                        : 'bg-[var(--surface-2)] border-[var(--border)] hover:border-[var(--purple)]/50'
                    }`}
                  >
                    <div className="mt-0.5 text-[var(--purple)] shrink-0">
                      {m.completed ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`font-semibold text-sm ${
                            m.completed ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {m.name}
                        </span>
                        {m.targetDate && (
                          <span className="text-[11px] font-mono text-[var(--text-dim)] flex items-center gap-1">
                            <Calendar size={10} /> {formatDateDDMMYYYY(m.targetDate)}
                          </span>
                        )}
                      </div>
                      {m.description && (
                        <p className="text-xs text-[var(--text-muted)] mt-1 whitespace-pre-wrap">
                          {m.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {goal.notes && (
            <div className="border-t border-[var(--border)] pt-4">
              <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">
                Notes
              </h4>
              <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap bg-[var(--surface-2)] p-3 rounded border border-[var(--border)]">
                {goal.notes}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function Goals() {
  const { items, fetch, add, update, remove, loading } = useGoals();
  const { isWorking, addWorking, removeWorking } = useWorking();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortField, setSortField] = useState<SortField>('targetDate');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<any>(null);
  const [viewingGoal, setViewingGoal] = useState<any>(null);
  const [editingProgressId, setEditingProgressId] = useState<string | null>(null);
  const [formAddToWorking, setFormAddToWorking] = useState(false);

  const [form, setForm] = useState<GoalFormState>(() => buildFormFromGoal());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dateValidity, setDateValidity] = useState<{
    startDate: boolean;
    targetDate: boolean;
    milestones: Record<string, boolean>;
  }>({ startDate: true, targetDate: true, milestones: {} });

  useEffect(() => {
    fetch();
  }, [fetch]);

  useEffect(() => {
    const targetId = searchParams.get('item');
    if (!targetId || items.length === 0) return;
    const found = items.find((g: any) => g.id === targetId);
    if (!found) return;
    if (searchParams.get('mode') === 'edit') {
      openEditGoal(found);
    } else {
      setViewingGoal(found);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, items, setSearchParams]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(GOAL_CATEGORIES);
    items.forEach((g: any) => {
      if (g.category && typeof g.category === 'string' && g.category.trim()) {
        set.add(g.category.trim());
      }
    });
    return Array.from(set);
  }, [items]);

  const openNewGoal = () => {
    setEditingGoal(null);
    setForm(buildFormFromGoal());
    setFormAddToWorking(false);
    setErrors({});
    setDateValidity({ startDate: true, targetDate: true, milestones: {} });
    setIsModalOpen(true);
  };

  const openEditGoal = (goal: any) => {
    setEditingGoal(goal);
    setViewingGoal(null);
    setForm(buildFormFromGoal(goal));
    setFormAddToWorking(isWorking('GOAL', goal.id));
    setErrors({});
    setDateValidity({ startDate: true, targetDate: true, milestones: {} });
    setIsModalOpen(true);
  };

  const clearFieldError = (field: string) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleFormStatusChange = (newStatus: string) => {
    setForm((prev) => ({
      ...prev,
      status: newStatus,
      progress: newStatus === 'COMPLETED' ? 100 : prev.progress,
    }));
    clearFieldError('status');
    clearFieldError('progress');
  };

  const updateMilestonesInForm = (nextMilestones: MilestoneItem[], nextAuto?: boolean) => {
    setForm((prev) => {
      const auto = nextAuto !== undefined ? nextAuto : prev.autoProgress;
      let nextProgress = prev.progress;
      if (auto && prev.status !== 'COMPLETED' && nextMilestones.length > 0) {
        nextProgress = calcMilestoneProgress(nextMilestones);
      }
      return {
        ...prev,
        milestones: nextMilestones,
        autoProgress: auto,
        progress: nextProgress,
      };
    });
  };

  const addMilestoneRow = () => {
    const newRow: MilestoneItem = {
      id: createClientId(),
      name: '',
      description: '',
      targetDate: '',
      completed: false,
    };
    updateMilestonesInForm([...form.milestones, newRow]);
  };

  const removeMilestoneRow = (id: string) => {
    const next = form.milestones.filter((m) => m.id !== id);
    setDateValidity((prev) => {
      const copy = { ...prev.milestones };
      delete copy[id];
      return { ...prev, milestones: copy };
    });
    updateMilestonesInForm(next);
  };

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};

    if (!form.name.trim()) {
      nextErrors.name = 'Goal Name is required.';
    }
    if (!form.description.trim()) {
      nextErrors.description = 'Description is required.';
    }
    if (!form.status) {
      nextErrors.status = 'Status is required.';
    }
    if (!form.category.trim()) {
      nextErrors.category = 'Category is required.';
    }
    if (Number.isNaN(form.progress) || form.progress < 0 || form.progress > 100) {
      nextErrors.progress = 'Progress must be between 0% and 100%.';
    }
    if (!dateValidity.startDate) {
      nextErrors.startDate = 'Please enter a valid Start Date (DD-MM-YYYY).';
    }
    if (!dateValidity.targetDate) {
      nextErrors.targetDate = 'Please enter a valid Target Date (DD-MM-YYYY).';
    } else if (form.startDate && form.targetDate && form.targetDate < form.startDate) {
      nextErrors.targetDate = 'Target Date cannot be earlier than Start Date.';
    }

    for (const m of form.milestones) {
      if (!m.name.trim()) {
        nextErrors[`milestone_name_${m.id}`] = 'Milestone Name is required.';
      }
      if (dateValidity.milestones[m.id] === false) {
        nextErrors[`milestone_date_${m.id}`] = 'Invalid Milestone Target Date (DD-MM-YYYY).';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validateForm()) return;

    const finalProgress =
      form.status === 'COMPLETED'
        ? 100
        : Math.min(100, Math.max(0, Math.round(Number(form.progress) || 0)));

    const serializedMilestones = form.milestones.map((m) => ({
      id: m.id,
      name: m.name.trim(),
      description: m.description.trim(),
      targetDate: m.targetDate ? isoDateOnlyToTimestamp(m.targetDate) : null,
      completed: Boolean(m.completed),
    }));

    const payload: any = {
      name: form.name.trim(),
      description: form.description.trim(),
      status: form.status,
      category: form.category.trim(),
      progress: finalProgress,
      startDate: form.startDate ? isoDateOnlyToTimestamp(form.startDate) : null,
      targetDate: form.targetDate ? isoDateOnlyToTimestamp(form.targetDate) : null,
      completedAt:
        form.status === 'COMPLETED'
          ? editingGoal?.completedAt || new Date().toISOString()
          : null,
      whyGoal: form.whyGoal.trim() || null,
      successCriteria: form.successCriteria.trim() || null,
      milestones: serializedMilestones,
      autoProgress: Boolean(form.autoProgress),
      nextAction: form.nextAction.trim() || null,
      notes: form.notes.trim() || null,
    };

    if (editingGoal) {
      const updated = await update(editingGoal.id, payload);
      if (updated) {
        const wasWorking = isWorking('GOAL', editingGoal.id);
        if (formAddToWorking && !wasWorking) {
          await addWorking('GOAL', editingGoal.id);
        } else if (!formAddToWorking && wasWorking) {
          await removeWorking('GOAL', editingGoal.id);
        }
      }
    } else {
      const created = await add(payload);
      if (created?.id && formAddToWorking) {
        await addWorking('GOAL', created.id);
      }
    }

    setIsModalOpen(false);
    setEditingGoal(null);
  };

  const handleQuickUpdate = async (id: string, patch: any) => {
    await update(id, patch);
    if (viewingGoal && viewingGoal.id === id) {
      setViewingGoal((prev: any) => (prev ? { ...prev, ...patch } : null));
    }
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'targetDate' ? 'asc' : 'desc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((g: any) => {
      const matchesSearch =
        !q ||
        g.name.toLowerCase().includes(q) ||
        (g.description && g.description.toLowerCase().includes(q)) ||
        (g.nextAction && g.nextAction.toLowerCase().includes(q));
      const matchesStatus = statusFilter === 'ALL' || g.status === statusFilter;
      const matchesCategory = categoryFilter === 'ALL' || g.category === categoryFilter;
      return matchesSearch && matchesStatus && matchesCategory;
    });

    list.sort((a: any, b: any) => {
      let aVal: any;
      let bVal: any;
      if (sortField === 'name') {
        aVal = (a.name || '').toLowerCase();
        bVal = (b.name || '').toLowerCase();
      } else if (sortField === 'progress') {
        aVal = typeof a.progress === 'number' ? a.progress : 0;
        bVal = typeof b.progress === 'number' ? b.progress : 0;
      } else if (sortField === 'targetDate') {
        aVal = a.targetDate ? new Date(a.targetDate).getTime() : sortDir === 'asc' ? Infinity : -Infinity;
        bVal = b.targetDate ? new Date(b.targetDate).getTime() : sortDir === 'asc' ? Infinity : -Infinity;
      } else {
        aVal = new Date(a.createdAt).getTime();
        bVal = new Date(b.createdAt).getTime();
      }
      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
  }, [items, search, statusFilter, categoryFilter, sortField, sortDir]);

  const activeGoals = filteredAndSorted.filter((g: any) => g.status === 'ACTIVE' || g.status === 'PAUSED');
  const completedGoals = filteredAndSorted.filter((g: any) => g.status === 'COMPLETED');

  const renderGoalCard = (goal: any) => {
    const progressVal = typeof goal.progress === 'number' ? goal.progress : 0;
    const milestones = normalizeMilestones(goal.milestones);
    const doneMilestones = milestones.filter((m) => m.completed).length;
    const isOverdue =
      goal.targetDate &&
      goal.status !== 'COMPLETED' &&
      toIsoDateOnly(goal.targetDate) < toIsoDateOnly(new Date());

    const handleCardStatusChange = (newStatus: string) => {
      if (newStatus === 'COMPLETED') {
        handleQuickUpdate(goal.id, {
          status: 'COMPLETED',
          progress: 100,
          completedAt: new Date().toISOString(),
        });
      } else {
        handleQuickUpdate(goal.id, {
          status: newStatus,
          completedAt: null,
        });
      }
    };

    return (
      <div
        key={goal.id}
        className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-4 flex flex-col group hover:border-[var(--purple)]/40 transition-colors"
      >
        <div className="flex justify-between items-start gap-2 mb-2">
          <h3
            onClick={() => setViewingGoal(goal)}
            className="font-bold text-lg text-[var(--text-primary)] hover:text-[var(--purple)] cursor-pointer line-clamp-1 flex-1"
          >
            {goal.name}
          </h3>
          <div className="flex gap-1 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => setViewingGoal(goal)}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
              title="View Details"
            >
              <Eye size={15} />
            </button>
            <button
              onClick={() => openEditGoal(goal)}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
              title="Edit Goal"
            >
              <Edit2 size={15} />
            </button>
            <button
              onClick={() => {
                if (window.confirm(`Delete goal "${goal.name}"?`)) remove(goal.id);
              }}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)]"
              title="Delete Goal"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        <p className="text-sm text-[var(--text-muted)] mb-3 line-clamp-3 flex-1">
          {goal.description || 'No description provided.'}
        </p>

        {goal.nextAction && (
          <div className="mb-3 px-2.5 py-1.5 rounded bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text-muted)] flex items-center gap-1.5">
            <Zap size={12} className="text-[var(--accent)] shrink-0" />
            <span className="truncate">{goal.nextAction}</span>
          </div>
        )}

        <div className="space-y-3 mt-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <select
              value={goal.status}
              onChange={(e) => handleCardStatusChange(e.target.value)}
              aria-label="Quick status update"
              className={`px-2 py-0.5 rounded border text-[11px] font-bold uppercase tracking-wider outline-none cursor-pointer ${
                STATUS_BADGE_COLORS[goal.status] || 'bg-[var(--surface-3)] text-[var(--text-muted)]'
              }`}
            >
              {GOAL_STATUSES.map((s) => (
                <option
                  key={s.value}
                  value={s.value}
                  className="bg-[var(--surface-2)] text-[var(--text-primary)]"
                >
                  {s.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              {milestones.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)] font-mono flex items-center gap-1">
                  <Flag size={10} /> {doneMilestones}/{milestones.length}
                </span>
              )}
              {goal.category && (
                <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
                  {goal.category}
                </span>
              )}
            </div>
          </div>

          {/* Progress Bar + Inline Update */}
          <div>
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="text-[var(--text-muted)]">Progress</span>
              <button
                type="button"
                onClick={() =>
                  setEditingProgressId(editingProgressId === goal.id ? null : goal.id)
                }
                className="font-mono text-[var(--purple)] hover:underline cursor-pointer"
                title="Click to update progress"
              >
                {progressVal}%
              </button>
            </div>
            <div className="h-1.5 w-full bg-[var(--surface-3)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--purple)] transition-all"
                style={{ width: `${progressVal}%` }}
              />
            </div>

            {editingProgressId === goal.id && (
              <InlineGoalProgressSlider
                initialProgress={progressVal}
                onCommit={(val) => handleQuickUpdate(goal.id, { progress: val })}
                onClose={() => setEditingProgressId(null)}
              />
            )}

            {progressVal === 100 && goal.status !== 'COMPLETED' && (
              <button
                type="button"
                onClick={() => handleCardStatusChange('COMPLETED')}
                className="mt-2 w-full py-1 px-2 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold hover:bg-emerald-500 hover:text-black transition-colors"
              >
                100% reached — Confirm & Mark Completed
              </button>
            )}
          </div>

          <div className="pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-dim)]">
            <div className="flex flex-wrap items-center gap-3">
              {goal.startDate && (
                <span className="flex items-center gap-1">
                  <Calendar size={10} /> Start: {formatDateDDMMYYYY(goal.startDate)}
                </span>
              )}
              {goal.targetDate && (
                <span
                  className={`flex items-center gap-1 ${
                    isOverdue ? 'text-[var(--danger)] font-semibold' : ''
                  }`}
                >
                  <Calendar size={10} /> Target: {formatDateDDMMYYYY(goal.targetDate)}
                </span>
              )}
            </div>
            <WorkingToggle entityType="GOAL" entityId={goal.id} variant="compact" className="ml-auto" />
          </div>
        </div>
      </div>
    );
  };

  const hasPlanningInfo = Boolean(
    editingGoal &&
      (editingGoal.whyGoal ||
        editingGoal.successCriteria ||
        (Array.isArray(editingGoal.milestones) && editingGoal.milestones.length > 0) ||
        editingGoal.nextAction ||
        editingGoal.notes)
  );

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shrink-0">
        <h1 className="text-2xl font-bold font-mono text-[var(--accent)] flex items-center gap-2">
          <Target size={24} /> Goals
        </h1>
        <button
          onClick={openNewGoal}
          className="flex items-center gap-2 bg-[var(--accent)] text-black px-4 py-2 rounded font-bold hover:brightness-110 transition-all text-sm"
        >
          <Plus size={16} /> New Goal
        </button>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row gap-3 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={16} />
          <input
            type="text"
            placeholder="Search goals by name, description, or next action..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--surface)] border border-[var(--border)] rounded pl-10 pr-4 py-2 focus:border-[var(--accent)] outline-none text-[var(--text-primary)]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[var(--surface)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none text-sm"
          >
            <option value="ALL">All Statuses</option>
            {GOAL_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-[var(--surface)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none text-sm"
          >
            <option value="ALL">All Categories</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Sort Controls */}
      <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
        <span className="text-[var(--text-muted)] py-1">Sort by:</span>
        {(
          [
            ['targetDate', 'Target Date'],
            ['progress', 'Progress'],
            ['createdAt', 'Created Date'],
            ['name', 'Name'],
          ] as [SortField, string][]
        ).map(([field, label]) => (
          <button
            key={field}
            onClick={() => toggleSort(field)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded transition-colors ${
              sortField === field
                ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {label}
            {sortField === field && <ArrowUpDown size={12} className={sortDir === 'asc' ? 'rotate-180' : ''} />}
          </button>
        ))}
      </div>

      {/* Goals Grid */}
      <div className="flex-1 overflow-y-auto space-y-6 pr-1">
        {loading ? (
          <div className="text-[var(--text-muted)]">Loading goals...</div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="text-center py-16">
            <Target size={48} className="mx-auto text-[var(--text-dim)] mb-4" />
            <p className="text-[var(--text-muted)] mb-2">No goals found.</p>
            <p className="text-[var(--text-dim)] text-sm">Click "New Goal" to set your next milestone.</p>
          </div>
        ) : statusFilter === 'ALL' ? (
          <>
            <div>
              <h2 className="text-base font-bold mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[var(--purple)]" /> Active & Paused Goals ({activeGoals.length})
              </h2>
              {activeGoals.length === 0 ? (
                <p className="text-[var(--text-muted)] text-sm mb-4">No active or paused goals.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
                  {activeGoals.map(renderGoalCard)}
                </div>
              )}
            </div>

            <div>
              <h2 className="text-base font-bold mb-3 flex items-center gap-2 text-[var(--text-muted)]">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> Completed Goals ({completedGoals.length})
              </h2>
              {completedGoals.length === 0 ? (
                <p className="text-[var(--text-muted)] text-sm">No completed goals yet.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 opacity-80 hover:opacity-100 transition-opacity pb-4">
                  {completedGoals.map(renderGoalCard)}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-4">
            {filteredAndSorted.map(renderGoalCard)}
          </div>
        )}
      </div>

      {/* Detail View Modal */}
      {viewingGoal && (
        <GoalDetailModal
          goal={viewingGoal}
          onClose={() => setViewingGoal(null)}
          onEdit={() => openEditGoal(viewingGoal)}
          onDelete={() => {
            if (window.confirm(`Delete goal "${viewingGoal.name}"?`)) {
              remove(viewingGoal.id);
              setViewingGoal(null);
            }
          }}
          onQuickUpdate={handleQuickUpdate}
        />
      )}

      {/* Create / Edit Goal Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 overflow-y-auto p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <form
            noValidate
            onSubmit={handleSubmit}
            className="bg-[var(--surface)] rounded-lg border border-[var(--border)] w-full max-w-2xl shadow-xl m-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border)] p-5 flex justify-between items-center z-10">
              <div>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">
                  {editingGoal ? 'Edit Goal' : 'New Goal'}
                </h2>
                <p className="text-xs text-[var(--text-dim)] mt-0.5">
                  Name, Description, Status, and Category are required.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-[var(--text-muted)] hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Section 1: Basic Information */}
              <CollapsibleSection title="Basic Information" defaultOpen={true}>
                <FormField label="Name" required error={errors.name}>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => {
                      setForm({ ...form, name: e.target.value });
                      clearFieldError('name');
                    }}
                    placeholder="e.g., Launch SaaS MVP, Run a Half Marathon"
                    className={errors.name ? errorInputClass : inputClass}
                  />
                </FormField>

                <FormField label="Description" required error={errors.description}>
                  <textarea
                    value={form.description}
                    onChange={(e) => {
                      setForm({ ...form, description: e.target.value });
                      clearFieldError('description');
                    }}
                    placeholder="Detailed description of what you want to achieve..."
                    rows={3}
                    className={`${errors.description ? errorInputClass : inputClass} resize-y`}
                  />
                </FormField>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Status" required error={errors.status}>
                    <select
                      value={form.status}
                      onChange={(e) => handleFormStatusChange(e.target.value)}
                      className={errors.status ? errorInputClass : inputClass}
                    >
                      {GOAL_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Category" required error={errors.category}>
                    <select
                      value={form.category}
                      onChange={(e) => {
                        setForm({ ...form, category: e.target.value });
                        clearFieldError('category');
                      }}
                      className={errors.category ? errorInputClass : inputClass}
                    >
                      <option value="">Select category</option>
                      {availableCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>

                {/* Progress Control & Visual Bar */}
                <FormField label="Progress (%)" error={errors.progress}>
                  <div className="space-y-2 bg-[var(--surface-2)] p-3 rounded-lg border border-[var(--border)]">
                    <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={form.progress}
                        onChange={(e) => {
                          setForm({ ...form, progress: Number(e.target.value) });
                          clearFieldError('progress');
                        }}
                        className="flex-1 accent-[var(--purple)]"
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={form.progress}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : Number(e.target.value);
                            setForm({ ...form, progress: val });
                            clearFieldError('progress');
                          }}
                          className="w-20 bg-[var(--surface)] border border-[var(--border)] rounded px-2.5 py-1 text-right font-mono text-[var(--purple)] outline-none focus:border-[var(--accent)]"
                        />
                        <span className="font-mono text-sm text-[var(--text-muted)]">%</span>
                      </div>
                    </div>

                    <div className="h-2 w-full bg-[var(--surface-3)] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[var(--purple)] transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, form.progress))}%` }}
                      />
                    </div>

                    {form.progress === 100 && form.status !== 'COMPLETED' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                        <span className="text-emerald-400">
                          Progress is at 100%. Would you like to mark this goal Completed?
                        </span>
                        <button
                          type="button"
                          onClick={() => handleFormStatusChange('COMPLETED')}
                          className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-semibold hover:bg-emerald-500 hover:text-black transition-colors"
                        >
                          Mark Completed
                        </button>
                      </div>
                    )}
                  </div>
                </FormField>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Start Date" optional error={errors.startDate} hint="Format: DD-MM-YYYY">
                    <DateInput
                      value={form.startDate}
                      onChange={(iso) => {
                        setForm((prev) => ({ ...prev, startDate: iso }));
                        clearFieldError('startDate');
                        clearFieldError('targetDate');
                      }}
                      onValidityChange={(valid) => setDateValidity((prev) => ({ ...prev, startDate: valid }))}
                      hasError={Boolean(errors.startDate)}
                    />
                  </FormField>

                  <FormField label="Target Date" optional error={errors.targetDate} hint="Format: DD-MM-YYYY">
                    <DateInput
                      value={form.targetDate}
                      min={form.startDate || undefined}
                      onChange={(iso) => {
                        setForm((prev) => ({ ...prev, targetDate: iso }));
                        clearFieldError('targetDate');
                      }}
                      onValidityChange={(valid) => setDateValidity((prev) => ({ ...prev, targetDate: valid }))}
                      hasError={Boolean(errors.targetDate)}
                    />
                  </FormField>
                </div>
              </CollapsibleSection>

              {/* Section 2: Goal Planning */}
              <CollapsibleSection title="Goal Planning" subtitle="Optional" defaultOpen={hasPlanningInfo}>
                <FormField label="Why This Goal?" optional>
                  <textarea
                    value={form.whyGoal}
                    onChange={(e) => setForm({ ...form, whyGoal: e.target.value })}
                    placeholder="What motivates you to achieve this goal?"
                    rows={2}
                    className={`${inputClass} resize-y`}
                  />
                </FormField>

                <FormField label="Success Criteria" optional>
                  <textarea
                    value={form.successCriteria}
                    onChange={(e) => setForm({ ...form, successCriteria: e.target.value })}
                    placeholder="How will you measure that this goal is truly completed?"
                    rows={2}
                    className={`${inputClass} resize-y`}
                  />
                </FormField>

                {/* Milestones Builder */}
                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm text-[var(--text-muted)]">
                      Milestones <span className="text-[11px] text-[var(--text-dim)]">(Optional)</span>
                    </label>
                    <div className="flex items-center gap-3">
                      {form.milestones.length > 0 && (
                        <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.autoProgress}
                            onChange={(e) => updateMilestonesInForm(form.milestones, e.target.checked)}
                            className="accent-[var(--purple)]"
                          />
                          <span>Auto-calculate progress</span>
                        </label>
                      )}
                      <button
                        type="button"
                        onClick={addMilestoneRow}
                        className="flex items-center gap-1 text-xs px-2.5 py-1 rounded bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--accent)] transition-colors"
                      >
                        <Plus size={13} /> Add Milestone
                      </button>
                    </div>
                  </div>

                  {form.milestones.length === 0 ? (
                    <div className="text-xs text-[var(--text-dim)] bg-[var(--surface-2)] border border-dashed border-[var(--border)] rounded p-3 text-center">
                      No milestones yet. Break your goal into smaller steps if helpful.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {form.milestones.map((ms, idx) => (
                        <div
                          key={ms.id}
                          className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer font-medium">
                              <input
                                type="checkbox"
                                checked={ms.completed}
                                onChange={(e) => {
                                  const next = form.milestones.map((item) =>
                                    item.id === ms.id ? { ...item, completed: e.target.checked } : item
                                  );
                                  updateMilestonesInForm(next);
                                }}
                                className="accent-[var(--purple)]"
                              />
                              <span>Milestone #{idx + 1} Completed</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => removeMilestoneRow(ms.id)}
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors"
                              title="Remove milestone"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <input
                                type="text"
                                value={ms.name}
                                onChange={(e) => {
                                  const next = form.milestones.map((item) =>
                                    item.id === ms.id ? { ...item, name: e.target.value } : item
                                  );
                                  setForm((prev) => ({ ...prev, milestones: next }));
                                  clearFieldError(`milestone_name_${ms.id}`);
                                }}
                                placeholder="Milestone Name *"
                                className={errors[`milestone_name_${ms.id}`] ? errorInputClass : inputClass}
                              />
                              {errors[`milestone_name_${ms.id}`] && (
                                <p className="text-xs text-[var(--danger)] mt-1">
                                  {errors[`milestone_name_${ms.id}`]}
                                </p>
                              )}
                            </div>

                            <div>
                              <DateInput
                                value={ms.targetDate}
                                placeholder="Target Date (DD-MM-YYYY)"
                                onChange={(iso) => {
                                  const next = form.milestones.map((item) =>
                                    item.id === ms.id ? { ...item, targetDate: iso } : item
                                  );
                                  setForm((prev) => ({ ...prev, milestones: next }));
                                  clearFieldError(`milestone_date_${ms.id}`);
                                }}
                                onValidityChange={(valid) =>
                                  setDateValidity((prev) => ({
                                    ...prev,
                                    milestones: { ...prev.milestones, [ms.id]: valid },
                                  }))
                                }
                                hasError={Boolean(errors[`milestone_date_${ms.id}`])}
                              />
                              {errors[`milestone_date_${ms.id}`] && (
                                <p className="text-xs text-[var(--danger)] mt-1">
                                  {errors[`milestone_date_${ms.id}`]}
                                </p>
                              )}
                            </div>
                          </div>

                          <input
                            type="text"
                            value={ms.description}
                            onChange={(e) => {
                              const next = form.milestones.map((item) =>
                                item.id === ms.id ? { ...item, description: e.target.value } : item
                              );
                              setForm((prev) => ({ ...prev, milestones: next }));
                            }}
                            placeholder="Milestone description (optional)"
                            className={inputClass}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <FormField label="Next Action" optional>
                  <input
                    type="text"
                    value={form.nextAction}
                    onChange={(e) => setForm({ ...form, nextAction: e.target.value })}
                    placeholder="Immediate next step to move forward"
                    className={inputClass}
                  />
                </FormField>

                <FormField label="Notes" optional>
                  <textarea
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Additional notes or resources related to this goal..."
                    rows={3}
                    className={`${inputClass} resize-y`}
                  />
                </FormField>
              </CollapsibleSection>

              <WorkingFormSwitch checked={formAddToWorking} onChange={setFormAddToWorking} />
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-[var(--surface)] border-t border-[var(--border)] p-5 flex justify-end gap-3 z-10">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2 rounded text-[var(--text-muted)] hover:text-white border border-[var(--border)] hover:border-[var(--text-muted)] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded bg-[var(--accent)] text-black font-bold hover:brightness-110 transition-all"
              >
                {editingGoal ? 'Save Changes' : 'Save Goal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
