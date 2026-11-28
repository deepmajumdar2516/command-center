import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useIdeas, useProjects, useWorking } from '../stores';
import {
  Plus, Search, Trash2, Edit2, Folder, Calendar, ArrowUpDown,
  ExternalLink, GitBranch, Eye, X, Lightbulb, Sparkles, Check
} from 'lucide-react';
import { DateInput } from '../components/DateInput';
import { CollapsibleSection, FormField } from '../components/FormSection';
import { WorkingFormSwitch, WorkingToggle } from '../components/WorkingToggle';
import { formatDateDDMMYYYY, isoDateOnlyToTimestamp, toIsoDateOnly } from '../utils/dateFormat';
import { isValidHttpUrl } from '../utils/validation';

const PROJECT_STATUSES = [
  { value: 'PLANNING', label: 'Planning' },
  { value: 'NOT_STARTED', label: 'Not Started' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'ON_HOLD', label: 'On Hold' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const LEGACY_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Active',
  ARCHIVED: 'Archived',
};

const PRIORITIES = [
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
];

const DEFAULT_CATEGORIES = [
  'Work',
  'Personal',
  'Learning',
  'Academic',
  'Freelance',
  'Business',
  'Research',
  'Other',
];

const STATUS_BADGE_COLORS: Record<string, string> = {
  PLANNING: 'bg-[var(--info)]/15 text-[var(--info)] border-[var(--info)]/30',
  NOT_STARTED: 'bg-[var(--surface-3)] text-[var(--text-muted)] border-[var(--border)]',
  IN_PROGRESS: 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/30',
  ACTIVE: 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/30',
  ON_HOLD: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30',
  COMPLETED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  CANCELLED: 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/30',
  ARCHIVED: 'bg-[var(--surface-3)] text-[var(--text-dim)] border-[var(--border)]',
};

const PRIORITY_COLORS: Record<string, string> = {
  CRITICAL: 'text-[var(--danger)] bg-[var(--danger)]/10 border-[var(--danger)]/25',
  HIGH: 'text-[var(--warning)] bg-[var(--warning)]/10 border-[var(--warning)]/25',
  MEDIUM: 'text-[var(--text-muted)] bg-[var(--surface-3)] border-[var(--border)]',
  LOW: 'text-[var(--text-dim)] bg-[var(--surface-2)] border-[var(--border)]',
};

type SortField = 'startDate' | 'targetDate' | 'createdAt' | 'name';
type SortDir = 'asc' | 'desc';

interface ProjectFormState {
  name: string;
  description: string;
  status: string;
  priority: string;
  startDate: string;
  targetDate: string;
  category: string;
  customCategory: string;
  isCustomCategory: boolean;
  tags: string;
  progress: number;
  projectGoals: string;
  githubRepo: string;
  additionalNotes: string;
  sourceIdeaId: string | null;
}

const inputClass =
  'w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors';
const errorInputClass =
  'w-full bg-[var(--surface-2)] border border-[var(--danger)] rounded px-3 py-2 text-[var(--text-primary)] outline-none focus:border-[var(--danger)] transition-colors';

function getStatusLabel(status: string): string {
  const found = PROJECT_STATUSES.find((s) => s.value === status);
  if (found) return found.label;
  return LEGACY_STATUS_LABELS[status] || status;
}

function getProjectTags(project: any): string[] {
  if (Array.isArray(project?.tags) && project.tags.length > 0) return project.tags;
  if (Array.isArray(project?.techStack) && project.techStack.length > 0) return project.techStack;
  return [];
}

function buildNotesFromIdea(idea: any): string {
  const parts: string[] = [];
  if (Array.isArray(idea.referenceLinks) && idea.referenceLinks.length > 0) {
    parts.push(`Reference Links:\n${idea.referenceLinks.map((l: string) => `- ${l}`).join('\n')}`);
  }
  if (idea.designLink) {
    parts.push(`Design / Figma Link: ${idea.designLink}`);
  }
  const extra = idea.additionalNotes || idea.notes;
  if (extra) {
    parts.push(extra);
  }
  return parts.join('\n\n');
}

function buildFormFromIdea(idea: any): ProjectFormState {
  const ideaCategory = (idea.category || '').trim();
  const isPreset = DEFAULT_CATEGORIES.includes(ideaCategory);
  const combinedTags = Array.from(
    new Set([...(Array.isArray(idea.techStack) ? idea.techStack : []), ...(Array.isArray(idea.tags) ? idea.tags : [])])
  );

  return {
    name: idea.title || '',
    description: idea.solution || idea.problem || '',
    status: 'PLANNING',
    priority: PRIORITIES.some((p) => p.value === idea.priority) ? idea.priority : 'MEDIUM',
    startDate: toIsoDateOnly(new Date()),
    targetDate: idea.deadline ? toIsoDateOnly(idea.deadline) : '',
    category: isPreset ? ideaCategory : ideaCategory ? '__CUSTOM__' : '',
    customCategory: isPreset ? '' : ideaCategory,
    isCustomCategory: Boolean(ideaCategory && !isPreset),
    tags: combinedTags.join(', '),
    progress: 0,
    projectGoals: idea.projectGoals || '',
    githubRepo: idea.githubRepo || '',
    additionalNotes: buildNotesFromIdea(idea),
    sourceIdeaId: idea.id || null,
  };
}

function buildFormFromProject(project?: any): ProjectFormState {
  if (!project) {
    return {
      name: '',
      description: '',
      status: 'PLANNING',
      priority: 'MEDIUM',
      startDate: toIsoDateOnly(new Date()),
      targetDate: '',
      category: '',
      customCategory: '',
      isCustomCategory: false,
      tags: '',
      progress: 0,
      projectGoals: '',
      githubRepo: '',
      additionalNotes: '',
      sourceIdeaId: null,
    };
  }

  const rawCategory = (project.category || '').trim();
  const isPreset = DEFAULT_CATEGORIES.includes(rawCategory);
  const tags = getProjectTags(project);

  return {
    name: project.name || '',
    description: project.description || '',
    status: project.status || 'PLANNING',
    priority: project.priority || 'MEDIUM',
    startDate: toIsoDateOnly(project.startDate),
    targetDate: toIsoDateOnly(project.targetDate),
    category: isPreset ? rawCategory : rawCategory ? '__CUSTOM__' : '',
    customCategory: isPreset ? '' : rawCategory,
    isCustomCategory: Boolean(rawCategory && !isPreset),
    tags: tags.join(', '),
    progress: typeof project.progress === 'number' ? Math.min(100, Math.max(0, project.progress)) : 0,
    projectGoals: project.projectGoals || '',
    githubRepo: project.githubRepo || '',
    additionalNotes: project.additionalNotes ?? project.notes ?? '',
    sourceIdeaId: project.sourceIdeaId || null,
  };
}

function ProjectDetailModal({
  project,
  onClose,
  onEdit,
  onQuickUpdate,
}: {
  project: any;
  onClose: () => void;
  onEdit: () => void;
  onQuickUpdate: (id: string, data: any) => void;
}) {
  const tags = getProjectTags(project);
  const notes = project.additionalNotes ?? project.notes;
  const progressVal = typeof project.progress === 'number' ? project.progress : 0;
  const [sliderVal, setSliderVal] = useState(progressVal);

  useEffect(() => {
    setSliderVal(progressVal);
  }, [progressVal]);

  const statusOptions = PROJECT_STATUSES.some((s) => s.value === project.status)
    ? PROJECT_STATUSES
    : [...PROJECT_STATUSES, { value: project.status, label: getStatusLabel(project.status) }];

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-[var(--surface)] rounded-lg border border-[var(--border)] w-full max-w-2xl shadow-xl m-auto max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border)] p-5 flex justify-between items-start z-10">
          <div className="flex-1 min-w-0 mr-4">
            <h2 className="text-xl font-bold text-[var(--text-primary)]">{project.name}</h2>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <select
                value={project.status}
                onChange={(e) => {
                  const newStatus = e.target.value;
                  onQuickUpdate(project.id, {
                    status: newStatus,
                    completionDate: newStatus === 'COMPLETED' ? new Date().toISOString() : null,
                  });
                }}
                className={`text-[11px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider outline-none cursor-pointer bg-[var(--surface-2)] ${STATUS_BADGE_COLORS[project.status] || 'text-[var(--text-muted)] border-[var(--border)]'
                  }`}
              >
                {statusOptions.map((s) => (
                  <option key={s.value} value={s.value} className="bg-[var(--surface-2)] text-[var(--text-primary)]">
                    {s.label}
                  </option>
                ))}
              </select>
              <span
                className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${PRIORITY_COLORS[project.priority] || ''
                  }`}
              >
                {project.priority}
              </span>
              {project.category && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)] font-bold uppercase tracking-wider">
                  {project.category}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <WorkingToggle entityType="PROJECT" entityId={project.id} variant="compact" />
            <button
              onClick={onEdit}
              className="p-2 text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
              title="Edit Project"
            >
              <Edit2 size={16} />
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
          <div className="flex flex-wrap gap-4 text-xs text-[var(--text-muted)]">
            {project.startDate && <span>Start Date: {formatDateDDMMYYYY(project.startDate)}</span>}
            {project.targetDate && <span>Due Date: {formatDateDDMMYYYY(project.targetDate)}</span>}
            <span>Created: {formatDateDDMMYYYY(project.createdAt)}</span>
          </div>

          {project.description && (
            <div>
              <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">
                Short Description
              </h4>
              <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap">{project.description}</p>
            </div>
          )}

          <div className="bg-[var(--surface-2)] p-4 rounded-lg border border-[var(--border)]">
            <div className="flex justify-between items-center text-xs mb-2">
              <span className="text-[var(--text-muted)] font-bold uppercase tracking-wider">Progress</span>
              <span className="font-mono text-[var(--accent)] font-bold">{sliderVal}%</span>
            </div>
            <div className="h-2 w-full bg-[var(--surface-3)] rounded-full overflow-hidden mb-3">
              <div
                className="h-full bg-[var(--accent)] transition-all"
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
                if (sliderVal !== progressVal) onQuickUpdate(project.id, { progress: sliderVal });
              }}
              onKeyUp={() => {
                if (sliderVal !== progressVal) onQuickUpdate(project.id, { progress: sliderVal });
              }}
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
          </div>

          {project.projectGoals && (
            <div>
              <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">
                Project Goals
              </h4>
              <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap">{project.projectGoals}</p>
            </div>
          )}

          {tags.length > 0 && (
            <div>
              <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-2">Tags</h4>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag: string, i: number) => (
                  <span
                    key={i}
                    className="text-[11px] px-2 py-0.5 rounded bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {project.githubRepo && (
            <div>
              <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">
                GitHub Repository
              </h4>
              <a
                href={project.githubRepo}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-[var(--accent)] hover:underline inline-flex items-center gap-1.5 break-all"
              >
                <GitBranch size={14} /> {project.githubRepo} <ExternalLink size={12} />
              </a>
            </div>
          )}

          {notes && (
            <div>
              <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">
                Additional Notes
              </h4>
              <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap bg-[var(--surface-2)] p-3 rounded border border-[var(--border)]">
                {notes}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function InlineProgressSlider({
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
        className="flex-1 accent-[var(--accent)] cursor-pointer"
      />
      <span className="font-mono text-[11px] text-[var(--accent)] w-9 text-right">{val}%</span>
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

export function Projects() {
  const { items, fetch, add, update, remove, loading } = useProjects();
  const { items: ideas, fetch: fetchIdeas } = useIdeas();
  const { isWorking, addWorking, removeWorking } = useWorking();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortField, setSortField] = useState<SortField>('startDate');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<any>(null);
  const [convertingIdea, setConvertingIdea] = useState<any>(null);
  const [isIdeaPickerOpen, setIsIdeaPickerOpen] = useState(false);
  const [viewingProject, setViewingProject] = useState<any>(null);
  const [editingProgressId, setEditingProgressId] = useState<string | null>(null);
  const [formAddToWorking, setFormAddToWorking] = useState(false);

  const [form, setForm] = useState<ProjectFormState>(() => buildFormFromProject());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dateValidity, setDateValidity] = useState({ startDate: true, targetDate: true });

  useEffect(() => {
    fetch();
    fetchIdeas();
  }, [fetch, fetchIdeas]);

  // Support deep linking from Working / Search (?item=<id>&mode=view|edit)
  useEffect(() => {
    const targetId = searchParams.get('item');
    if (!targetId || items.length === 0) return;
    const target = items.find((p: any) => p.id === targetId);
    if (!target) return;
    const mode = searchParams.get('mode');
    if (mode === 'edit') {
      openEditProject(target);
    } else {
      setViewingProject(target);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, items, setSearchParams]);

  // Support navigating from Ideas page with conversion payload
  useEffect(() => {
    const state = location.state as { convertFromIdea?: any } | null;
    if (state?.convertFromIdea) {
      const idea = state.convertFromIdea;
      setEditingProject(null);
      setConvertingIdea(idea);
      setForm(buildFormFromIdea(idea));
      setErrors({});
      setDateValidity({ startDate: true, targetDate: true });
      setIsModalOpen(true);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    items.forEach((p: any) => {
      if (p.category && typeof p.category === 'string' && p.category.trim()) {
        set.add(p.category.trim());
      }
    });
    return Array.from(set);
  }, [items]);

  const openNewProject = () => {
    setEditingProject(null);
    setConvertingIdea(null);
    setForm(buildFormFromProject());
    setFormAddToWorking(false);
    setErrors({});
    setDateValidity({ startDate: true, targetDate: true });
    setIsModalOpen(true);
  };

  const openEditProject = (project: any) => {
    setEditingProject(project);
    setConvertingIdea(null);
    setViewingProject(null);
    setForm(buildFormFromProject(project));
    setFormAddToWorking(isWorking('PROJECT', project.id));
    setErrors({});
    setDateValidity({ startDate: true, targetDate: true });
    setIsModalOpen(true);
  };

  const startConvertFromIdea = (idea: any) => {
    setIsIdeaPickerOpen(false);
    setEditingProject(null);
    setConvertingIdea(idea);
    setForm(buildFormFromIdea(idea));
    setFormAddToWorking(false);
    setErrors({});
    setDateValidity({ startDate: true, targetDate: true });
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

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};

    if (!form.name.trim()) {
      nextErrors.name = 'Project Name is required.';
    }
    if (!form.description.trim()) {
      nextErrors.description = 'Short Description is required.';
    }
    if (!form.status) {
      nextErrors.status = 'Status is required.';
    }
    if (!form.priority) {
      nextErrors.priority = 'Priority is required.';
    }

    if (!dateValidity.startDate) {
      nextErrors.startDate = 'Please enter a valid Start Date in DD-MM-YYYY format.';
    } else if (!form.startDate) {
      nextErrors.startDate = 'Start Date is required.';
    }

    if (!dateValidity.targetDate) {
      nextErrors.targetDate = 'Please enter a valid Due Date in DD-MM-YYYY format.';
    } else if (form.startDate && form.targetDate && form.targetDate < form.startDate) {
      nextErrors.targetDate = 'Due Date cannot be earlier than Start Date.';
    }

    const finalCategory = form.isCustomCategory ? form.customCategory.trim() : form.category.trim();
    if (!finalCategory) {
      nextErrors.category = 'Category is required.';
    }

    if (Number.isNaN(form.progress) || form.progress < 0 || form.progress > 100) {
      nextErrors.progress = 'Progress must be between 0% and 100%.';
    }

    if (form.githubRepo.trim() && !isValidHttpUrl(form.githubRepo)) {
      nextErrors.githubRepo = 'Please enter a valid URL starting with http:// or https://';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validateForm()) return;

    const parsedTags = form.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const finalCategory = form.isCustomCategory ? form.customCategory.trim() : form.category.trim();

    const payload: any = {
      name: form.name.trim(),
      description: form.description.trim(),
      status: form.status,
      priority: form.priority,
      startDate: isoDateOnlyToTimestamp(form.startDate),
      targetDate: form.targetDate ? isoDateOnlyToTimestamp(form.targetDate) : null,
      category: finalCategory,
      tags: parsedTags,
      progress: Math.min(100, Math.max(0, Math.round(Number(form.progress) || 0))),
      projectGoals: form.projectGoals.trim() || null,
      githubRepo: form.githubRepo.trim() || null,
      additionalNotes: form.additionalNotes.trim() || null,
      completionDate:
        form.status === 'COMPLETED'
          ? editingProject?.completionDate || new Date().toISOString()
          : null,
    };

    if (form.sourceIdeaId) {
      payload.sourceIdeaId = form.sourceIdeaId;
    }

    if (editingProject) {
      const updated = await update(editingProject.id, payload);
      if (updated) {
        const wasWorking = isWorking('PROJECT', editingProject.id);
        if (formAddToWorking && !wasWorking) {
          await addWorking('PROJECT', editingProject.id);
        } else if (!formAddToWorking && wasWorking) {
          await removeWorking('PROJECT', editingProject.id);
        }
      }
    } else {
      const created = await add(payload);
      if (created?.id && formAddToWorking) {
        await addWorking('PROJECT', created.id);
      }
    }

    setIsModalOpen(false);
    setEditingProject(null);
    setConvertingIdea(null);
  };

  const handleQuickUpdate = async (id: string, patch: any) => {
    await update(id, patch);
    if (viewingProject && viewingProject.id === id) {
      setViewingProject((prev: any) => (prev ? { ...prev, ...patch } : null));
    }
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item: any) => {
      const tags = getProjectTags(item);
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.description && item.description.toLowerCase().includes(q)) ||
        tags.some((t) => t.toLowerCase().includes(q));
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchesPriority = priorityFilter === 'ALL' || item.priority === priorityFilter;
      const matchesCategory = categoryFilter === 'ALL' || item.category === categoryFilter;
      return matchesSearch && matchesStatus && matchesPriority && matchesCategory;
    });

    list.sort((a: any, b: any) => {
      let aVal: any;
      let bVal: any;
      if (sortField === 'name') {
        aVal = (a.name || '').toLowerCase();
        bVal = (b.name || '').toLowerCase();
      } else if (sortField === 'startDate') {
        aVal = a.startDate ? new Date(a.startDate).getTime() : sortDir === 'asc' ? Infinity : -Infinity;
        bVal = b.startDate ? new Date(b.startDate).getTime() : sortDir === 'asc' ? Infinity : -Infinity;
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
  }, [items, search, statusFilter, priorityFilter, categoryFilter, sortField, sortDir]);

  const formStatusOptions =
    editingProject && !PROJECT_STATUSES.some((s) => s.value === editingProject.status)
      ? [...PROJECT_STATUSES, { value: editingProject.status, label: getStatusLabel(editingProject.status) }]
      : PROJECT_STATUSES;

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <h1 className="text-2xl font-bold font-mono text-[var(--accent)] flex items-center gap-2">
          <Folder size={24} /> Projects
        </h1>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setIsIdeaPickerOpen(true)}
            className="flex items-center gap-2 bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] px-3.5 py-2 rounded font-bold transition-colors text-sm"
          >
            <Lightbulb size={16} /> Convert from Idea
          </button>
          <button
            onClick={openNewProject}
            className="flex items-center gap-2 bg-[var(--accent)] text-black px-4 py-2 rounded font-bold hover:brightness-110 transition-all text-sm"
          >
            <Plus size={16} /> New Project
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={16} />
          <input
            type="text"
            placeholder="Search projects by name, description, or tags..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--surface)] border border-[var(--border)] rounded pl-10 pr-4 py-2 focus:border-[var(--accent)] outline-none text-[var(--text-primary)] transition-colors"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[var(--surface)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none text-sm"
          >
            <option value="ALL">All Statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-[var(--surface)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none text-sm"
          >
            <option value="ALL">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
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
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-[var(--text-muted)] py-1">Sort by:</span>
        {(
          [
            ['startDate', 'Start Date'],
            ['targetDate', 'Due Date'],
            ['createdAt', 'Created Date'],
            ['name', 'Name'],
          ] as [SortField, string][]
        ).map(([field, label]) => (
          <button
            key={field}
            onClick={() => toggleSort(field)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded transition-colors ${sortField === field
              ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
          >
            {label}
            {sortField === field && <ArrowUpDown size={12} className={sortDir === 'asc' ? 'rotate-180' : ''} />}
          </button>
        ))}
      </div>

      {/* Projects Grid */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="text-[var(--text-muted)]">Loading projects...</div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-16">
            <Folder size={48} className="mx-auto text-[var(--text-dim)] mb-4" />
            <p className="text-[var(--text-muted)] mb-2">No projects found.</p>
            <p className="text-[var(--text-dim)] text-sm">
              Click "New Project" to create one or convert an existing idea.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-4">
            {filteredItems.map((project: any) => {
              const tags = getProjectTags(project);
              const progressVal = typeof project.progress === 'number' ? project.progress : 0;
              const statusOptions = PROJECT_STATUSES.some((s) => s.value === project.status)
                ? PROJECT_STATUSES
                : [...PROJECT_STATUSES, { value: project.status, label: getStatusLabel(project.status) }];
              const isOverdue =
                project.targetDate &&
                project.status !== 'COMPLETED' &&
                project.status !== 'CANCELLED' &&
                toIsoDateOnly(project.targetDate) < toIsoDateOnly(new Date());

              return (
                <div
                  key={project.id}
                  className="bg-[var(--surface)] border border-[var(--border)] rounded-lg flex flex-col group overflow-hidden hover:border-[var(--accent)]/40 transition-colors"
                >
                  {/* Card Header */}
                  <div className="p-4 border-b border-[var(--border)] bg-[var(--surface-2)]">
                    <div className="flex justify-between items-start gap-2 mb-2.5">
                      <h3
                        onClick={() => setViewingProject(project)}
                        className="font-bold text-base text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer line-clamp-1 flex-1"
                      >
                        {project.name}
                      </h3>
                      <div className="flex gap-1 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => setViewingProject(project)}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                          title="View Details"
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          onClick={() => openEditProject(project)}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                          title="Edit Project"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Delete project "${project.name}"?`)) remove(project.id);
                          }}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)]"
                          title="Delete Project"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={project.status}
                        onChange={(e) => {
                          const newStatus = e.target.value;
                          handleQuickUpdate(project.id, {
                            status: newStatus,
                            completionDate: newStatus === 'COMPLETED' ? new Date().toISOString() : null,
                          });
                        }}
                        aria-label="Quick status update"
                        className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider outline-none cursor-pointer ${STATUS_BADGE_COLORS[project.status] || 'bg-[var(--surface-3)] text-[var(--text-muted)]'
                          }`}
                      >
                        {statusOptions.map((s) => (
                          <option
                            key={s.value}
                            value={s.value}
                            className="bg-[var(--surface-2)] text-[var(--text-primary)]"
                          >
                            {s.label}
                          </option>
                        ))}
                      </select>

                      <span
                        className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${PRIORITY_COLORS[project.priority] || ''
                          }`}
                      >
                        {project.priority}
                      </span>

                      {project.category && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)]">
                          {project.category}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 flex-1 flex flex-col space-y-3">
                    <p className="text-sm text-[var(--text-muted)] line-clamp-3 flex-1">
                      {project.description || 'No description provided.'}
                    </p>

                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {tags.slice(0, 5).map((tag: string, i: number) => (
                          <span
                            key={i}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20"
                          >
                            {tag}
                          </span>
                        ))}
                        {tags.length > 5 && (
                          <span className="text-[10px] px-1.5 py-0.5 text-[var(--text-dim)]">+{tags.length - 5}</span>
                        )}
                      </div>
                    )}

                    {/* Progress Bar & Inline Updater */}
                    <div className="pt-1">
                      <div className="flex justify-between items-center text-xs mb-1">
                        <span className="text-[var(--text-muted)]">Progress</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProgressId(editingProgressId === project.id ? null : project.id)
                          }
                          className="font-mono text-[var(--accent)] hover:underline cursor-pointer"
                          title="Click to adjust progress"
                        >
                          {progressVal}%
                        </button>
                      </div>
                      <div className="h-1.5 w-full bg-[var(--surface-3)] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent)] transition-all"
                          style={{ width: `${progressVal}%` }}
                        />
                      </div>
                      {editingProgressId === project.id && (
                        <InlineProgressSlider
                          initialProgress={progressVal}
                          onCommit={(val) => handleQuickUpdate(project.id, { progress: val })}
                          onClose={() => setEditingProgressId(null)}
                        />
                      )}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="px-4 py-2.5 bg-[var(--surface-2)] border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <div className="flex flex-wrap items-center gap-3">
                      {project.startDate && (
                        <span className="flex items-center gap-1" title="Start Date">
                          <Calendar size={11} /> Start: {formatDateDDMMYYYY(project.startDate)}
                        </span>
                      )}
                      {project.targetDate && (
                        <span
                          className={`flex items-center gap-1 ${isOverdue ? 'text-[var(--danger)] font-semibold' : ''}`}
                          title="Due Date"
                        >
                          <Calendar size={11} /> Due: {formatDateDDMMYYYY(project.targetDate)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 ml-auto">
                      {project.githubRepo && (
                        <a
                          href={project.githubRepo}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-[var(--text-muted)] hover:text-[var(--accent)] inline-flex items-center gap-1"
                          title="Open GitHub Repository"
                        >
                          <GitBranch size={13} />
                        </a>
                      )}
                      <WorkingToggle entityType="PROJECT" entityId={project.id} variant="compact" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Idea Picker Modal (Convert from Idea entry point on Projects page) */}
      {isIdeaPickerOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setIsIdeaPickerOpen(false)}
        >
          <div
            className="bg-[var(--surface)] border border-[var(--border)] rounded-lg w-full max-w-lg max-h-[80vh] flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[var(--border)] flex justify-between items-center">
              <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Lightbulb size={18} className="text-[var(--accent)]" /> Convert Idea to Project
              </h2>
              <button onClick={() => setIsIdeaPickerOpen(false)} className="p-1 text-[var(--text-muted)] hover:text-white">
                <X size={18} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2">
              {ideas.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)] text-center py-8">
                  No saved ideas found in Idea Vault yet.
                </p>
              ) : (
                ideas.map((idea: any) => (
                  <button
                    key={idea.id}
                    type="button"
                    onClick={() => startConvertFromIdea(idea)}
                    className="w-full text-left p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--accent)] transition-colors"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <span className="font-bold text-sm text-[var(--text-primary)]">{idea.title}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)] shrink-0">
                        {idea.status}
                      </span>
                    </div>
                    {idea.solution && (
                      <p className="text-xs text-[var(--text-muted)] line-clamp-2 mt-1">{idea.solution}</p>
                    )}
                    {idea.category && (
                      <span className="inline-block text-[10px] text-[var(--accent)] mt-1.5">{idea.category}</span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Detail View Modal */}
      {viewingProject && (
        <ProjectDetailModal
          project={viewingProject}
          onClose={() => setViewingProject(null)}
          onEdit={() => openEditProject(viewingProject)}
          onQuickUpdate={handleQuickUpdate}
        />
      )}

      {/* Create / Edit Project Modal */}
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
            {/* Modal Header */}
            <div className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border)] p-5 flex justify-between items-center z-10">
              <div>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">
                  {editingProject ? 'Edit Project' : convertingIdea ? 'Convert Idea to Project' : 'New Project'}
                </h2>
                <p className="text-xs text-[var(--text-dim)] mt-0.5">Fields marked with * are mandatory</p>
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
              {convertingIdea && (
                <div className="p-3 rounded-lg bg-[var(--accent)]/10 border border-[var(--accent)]/30 text-xs text-[var(--text-primary)] flex items-start gap-2">
                  <Sparkles size={15} className="text-[var(--accent)] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[var(--accent)]">Converting from Idea:</span> "{convertingIdea.title}".
                    Review and edit any fields below before saving. The original idea will remain intact.
                  </div>
                </div>
              )}

              {/* Section 1: Project Information */}
              <CollapsibleSection title="Project Information" defaultOpen={true}>
                <FormField label="Project Name" required error={errors.name}>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => {
                      setForm({ ...form, name: e.target.value });
                      clearFieldError('name');
                    }}
                    placeholder="Enter project name"
                    className={errors.name ? errorInputClass : inputClass}
                  />
                </FormField>

                <FormField label="Short Description" required error={errors.description}>
                  <textarea
                    value={form.description}
                    onChange={(e) => {
                      setForm({ ...form, description: e.target.value });
                      clearFieldError('description');
                    }}
                    placeholder="Briefly describe what this project is about..."
                    rows={3}
                    className={`${errors.description ? errorInputClass : inputClass} resize-y`}
                  />
                </FormField>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Status" required error={errors.status}>
                    <select
                      value={form.status}
                      onChange={(e) => {
                        setForm({ ...form, status: e.target.value });
                        clearFieldError('status');
                      }}
                      className={errors.status ? errorInputClass : inputClass}
                    >
                      {formStatusOptions.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Priority" required error={errors.priority}>
                    <select
                      value={form.priority}
                      onChange={(e) => {
                        setForm({ ...form, priority: e.target.value });
                        clearFieldError('priority');
                      }}
                      className={errors.priority ? errorInputClass : inputClass}
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Start Date" required error={errors.startDate} hint="Format: DD-MM-YYYY">
                    <DateInput
                      required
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

                  <FormField label="Due Date" optional error={errors.targetDate} hint="Format: DD-MM-YYYY">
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Category" required error={errors.category}>
                    <div className="space-y-2">
                      <select
                        value={form.isCustomCategory ? '__CUSTOM__' : form.category}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__CUSTOM__') {
                            setForm({ ...form, category: '__CUSTOM__', isCustomCategory: true });
                          } else {
                            setForm({ ...form, category: val, isCustomCategory: false, customCategory: '' });
                          }
                          clearFieldError('category');
                        }}
                        className={errors.category ? errorInputClass : inputClass}
                      >
                        <option value="">Select category</option>
                        {DEFAULT_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                        <option value="__CUSTOM__">+ Custom Category...</option>
                      </select>

                      {form.isCustomCategory && (
                        <input
                          type="text"
                          value={form.customCategory}
                          onChange={(e) => {
                            setForm({ ...form, customCategory: e.target.value });
                            clearFieldError('category');
                          }}
                          placeholder="Enter custom category name"
                          className={errors.category ? errorInputClass : inputClass}
                        />
                      )}
                    </div>
                  </FormField>

                  <FormField label="Tags" optional hint="Comma-separated (e.g., react, node, api)">
                    <input
                      type="text"
                      value={form.tags}
                      onChange={(e) => setForm({ ...form, tags: e.target.value })}
                      placeholder="react, node, api"
                      className={inputClass}
                    />
                  </FormField>
                </div>
              </CollapsibleSection>

              {/* Section 2: Progress & Goals */}
              <CollapsibleSection title="Progress & Goals" defaultOpen={true}>
                <FormField label="Progress (%)" error={errors.progress}>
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
                      className="flex-1 accent-[var(--accent)]"
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={form.progress}
                        onChange={(e) => {
                          const raw = e.target.value === '' ? 0 : Number(e.target.value);
                          setForm({ ...form, progress: raw });
                          clearFieldError('progress');
                        }}
                        className="w-20 bg-[var(--surface-2)] border border-[var(--border)] rounded px-2.5 py-1.5 text-right font-mono text-[var(--accent)] outline-none focus:border-[var(--accent)]"
                      />
                      <span className="font-mono text-sm text-[var(--text-muted)]">%</span>
                    </div>
                  </div>
                </FormField>

                <FormField label="Project Goals" optional>
                  <textarea
                    value={form.projectGoals}
                    onChange={(e) => setForm({ ...form, projectGoals: e.target.value })}
                    placeholder="Describe the expected outcomes and milestones for this project..."
                    rows={3}
                    className={`${inputClass} resize-y`}
                  />
                </FormField>
              </CollapsibleSection>

              {/* Section 3: Resources & Notes */}
              <CollapsibleSection
                title="Resources & Notes"
                subtitle="Optional"
                defaultOpen={Boolean(form.githubRepo || form.additionalNotes)}
              >
                <FormField label="GitHub Repository" optional error={errors.githubRepo}>
                  <input
                    type="url"
                    value={form.githubRepo}
                    onChange={(e) => {
                      setForm({ ...form, githubRepo: e.target.value });
                      clearFieldError('githubRepo');
                    }}
                    placeholder="https://github.com/username/repository"
                    className={errors.githubRepo ? errorInputClass : inputClass}
                  />
                </FormField>

                <FormField label="Additional Notes" optional>
                  <textarea
                    value={form.additionalNotes}
                    onChange={(e) => setForm({ ...form, additionalNotes: e.target.value })}
                    placeholder="Any extra references, ideas, or implementation notes..."
                    rows={4}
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
                {editingProject ? 'Save Changes' : 'Save Project'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
