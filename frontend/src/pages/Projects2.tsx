import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useIdeas, useProjects2, useWorking } from '../stores';
import { api, BASE_URL } from '../services/api';
import {
  Folder, Plus, Search, Calendar, ArrowUpDown, Trash2, Edit2,
  Link as LinkIcon, FileText, CheckSquare, Clock, Paperclip,
  ExternalLink, Download, GitBranch, Eye, X, Lightbulb, Sparkles, Check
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

type SortField = 'startDate' | 'dueDate' | 'createdAt' | 'name';
type SortDir = 'asc' | 'desc';

interface Project2FormState {
  name: string;
  description: string;
  status: string;
  priority: string;
  startDate: string;
  dueDate: string;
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

function buildFormFromIdea(idea: any): Project2FormState {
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
    dueDate: idea.deadline ? toIsoDateOnly(idea.deadline) : '',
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

function buildFormFromProject(project?: any): Project2FormState {
  if (!project) {
    return {
      name: '',
      description: '',
      status: 'PLANNING',
      priority: 'MEDIUM',
      startDate: toIsoDateOnly(new Date()),
      dueDate: '',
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
    dueDate: toIsoDateOnly(project.dueDate),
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

function Project2DetailModal({
  project,
  onClose,
  onEdit,
  onOpenWorkspace,
  onQuickUpdate,
}: {
  project: any;
  onClose: () => void;
  onEdit: () => void;
  onOpenWorkspace: () => void;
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
                className={`text-[11px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider outline-none cursor-pointer bg-[var(--surface-2)] ${
                  STATUS_BADGE_COLORS[project.status] || 'text-[var(--text-muted)] border-[var(--border)]'
                }`}
              >
                {statusOptions.map((s) => (
                  <option key={s.value} value={s.value} className="bg-[var(--surface-2)] text-[var(--text-primary)]">
                    {s.label}
                  </option>
                ))}
              </select>
              <span
                className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${
                  PRIORITY_COLORS[project.priority] || ''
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
            <WorkingToggle entityType="PROJECT2" entityId={project.id} variant="compact" />
            <button
              onClick={onOpenWorkspace}
              className="px-2.5 py-1.5 rounded bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
              title="Open Workspace Tabs"
            >
              Workspace
            </button>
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
            {project.dueDate && <span>Due Date: {formatDateDDMMYYYY(project.dueDate)}</span>}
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
    <div
      className="mt-2 flex items-center gap-2 bg-[var(--surface-2)] p-2 rounded border border-[var(--border)]"
      onClick={(e) => e.stopPropagation()}
    >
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

export function Projects2() {
  const { items, fetch, add, update, remove, loading } = useProjects2();
  const { items: ideas, fetch: fetchIdeas } = useIdeas();
  const { isWorking, addWorking, removeWorking } = useWorking();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('overview');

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

  const [form, setForm] = useState<Project2FormState>(() => buildFormFromProject());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dateValidity, setDateValidity] = useState({ startDate: true, dueDate: true });

  useEffect(() => {
    fetch();
    fetchIdeas();
  }, [fetch, fetchIdeas]);

  const selectedProject = useMemo(
    () => (selectedProjectId ? items.find((p: any) => p.id === selectedProjectId) || null : null),
    [items, selectedProjectId]
  );

  // Support deep linking from Working / Search (?item=<id>&mode=view|edit)
  useEffect(() => {
    const targetId = searchParams.get('item');
    if (!targetId || items.length === 0) return;
    const found = items.find((p: any) => p.id === targetId);
    if (!found) return;
    if (searchParams.get('mode') === 'edit') {
      openEditProject(found);
    } else {
      setSelectedProjectId(found.id);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, items, setSearchParams]);

  // Support navigating with idea conversion payload
  useEffect(() => {
    const state = location.state as { convertFromIdea?: any } | null;
    if (state?.convertFromIdea) {
      const idea = state.convertFromIdea;
      setEditingProject(null);
      setConvertingIdea(idea);
      setForm(buildFormFromIdea(idea));
      setFormAddToWorking(false);
      setErrors({});
      setDateValidity({ startDate: true, dueDate: true });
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
    setDateValidity({ startDate: true, dueDate: true });
    setIsModalOpen(true);
  };

  const openEditProject = (project: any) => {
    setEditingProject(project);
    setConvertingIdea(null);
    setViewingProject(null);
    setForm(buildFormFromProject(project));
    setFormAddToWorking(isWorking('PROJECT2', project.id));
    setErrors({});
    setDateValidity({ startDate: true, dueDate: true });
    setIsModalOpen(true);
  };

  const startConvertFromIdea = (idea: any) => {
    setIsIdeaPickerOpen(false);
    setEditingProject(null);
    setConvertingIdea(idea);
    setForm(buildFormFromIdea(idea));
    setFormAddToWorking(false);
    setErrors({});
    setDateValidity({ startDate: true, dueDate: true });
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

    if (!dateValidity.dueDate) {
      nextErrors.dueDate = 'Please enter a valid Due Date in DD-MM-YYYY format.';
    } else if (form.startDate && form.dueDate && form.dueDate < form.startDate) {
      nextErrors.dueDate = 'Due Date cannot be earlier than Start Date.';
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
      dueDate: form.dueDate ? isoDateOnlyToTimestamp(form.dueDate) : null,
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
        const wasWorking = isWorking('PROJECT2', editingProject.id);
        if (formAddToWorking && !wasWorking) {
          await addWorking('PROJECT2', editingProject.id);
        } else if (!formAddToWorking && wasWorking) {
          await removeWorking('PROJECT2', editingProject.id);
        }
      }
    } else {
      const created = await add(payload);
      if (created?.id && formAddToWorking) {
        await addWorking('PROJECT2', created.id);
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
      } else if (sortField === 'dueDate') {
        aVal = a.dueDate ? new Date(a.dueDate).getTime() : sortDir === 'asc' ? Infinity : -Infinity;
        bVal = b.dueDate ? new Date(b.dueDate).getTime() : sortDir === 'asc' ? Infinity : -Infinity;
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

  const projectFormModal = isModalOpen && (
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
                    clearFieldError('dueDate');
                  }}
                  onValidityChange={(valid) => setDateValidity((prev) => ({ ...prev, startDate: valid }))}
                  hasError={Boolean(errors.startDate)}
                />
              </FormField>

              <FormField label="Due Date" optional error={errors.dueDate} hint="Format: DD-MM-YYYY">
                <DateInput
                  value={form.dueDate}
                  min={form.startDate || undefined}
                  onChange={(iso) => {
                    setForm((prev) => ({ ...prev, dueDate: iso }));
                    clearFieldError('dueDate');
                  }}
                  onValidityChange={(valid) => setDateValidity((prev) => ({ ...prev, dueDate: valid }))}
                  hasError={Boolean(errors.dueDate)}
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
  );

  if (selectedProject) {
    return (
      <>
        <ProjectDetail
          project={selectedProject}
          onBack={() => {
            setSelectedProjectId(null);
            fetch();
          }}
          onEdit={() => openEditProject(selectedProject)}
          onQuickUpdate={handleQuickUpdate}
          onDelete={async () => {
            if (window.confirm(`Delete project "${selectedProject.name}"?`)) {
              await remove(selectedProject.id);
              setSelectedProjectId(null);
              fetch();
            }
          }}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />
        {projectFormModal}
      </>
    );
  }

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold font-mono text-[var(--accent)] flex items-center gap-2">
            <Folder size={24} /> Project2 Workspace
          </h1>
          <p className="text-[var(--text-muted)] text-xs mt-0.5">Detailed personal project workspace</p>
        </div>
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
            ['dueDate', 'Due Date'],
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
                project.dueDate &&
                project.status !== 'COMPLETED' &&
                project.status !== 'CANCELLED' &&
                toIsoDateOnly(project.dueDate) < toIsoDateOnly(new Date());

              return (
                <div
                  key={project.id}
                  onClick={() => setSelectedProjectId(project.id)}
                  className="bg-[var(--surface)] border border-[var(--border)] rounded-lg flex flex-col group overflow-hidden hover:border-[var(--accent)]/40 transition-colors cursor-pointer"
                >
                  {/* Card Header */}
                  <div className="p-4 border-b border-[var(--border)] bg-[var(--surface-2)]">
                    <div className="flex justify-between items-start gap-2 mb-2.5">
                      <h3 className="font-bold text-base text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors line-clamp-1 flex-1">
                        {project.name}
                      </h3>
                      <div
                        className="flex gap-1 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                      >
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

                    <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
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
                        className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider outline-none cursor-pointer ${
                          STATUS_BADGE_COLORS[project.status] || 'bg-[var(--surface-3)] text-[var(--text-muted)]'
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
                        className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${
                          PRIORITY_COLORS[project.priority] || ''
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
                    <div className="pt-1" onClick={(e) => e.stopPropagation()}>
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
                  <div
                    className="px-4 py-2.5 bg-[var(--surface-2)] border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      {project.startDate && (
                        <span className="flex items-center gap-1" title="Start Date">
                          <Calendar size={11} /> Start: {formatDateDDMMYYYY(project.startDate)}
                        </span>
                      )}
                      {project.dueDate && (
                        <span
                          className={`flex items-center gap-1 ${isOverdue ? 'text-[var(--danger)] font-semibold' : ''}`}
                          title="Due Date"
                        >
                          <Calendar size={11} /> Due: {formatDateDDMMYYYY(project.dueDate)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 ml-auto">
                      {project.githubRepo && (
                        <a
                          href={project.githubRepo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--text-muted)] hover:text-[var(--accent)] inline-flex items-center gap-1"
                          title="Open GitHub Repository"
                        >
                          <GitBranch size={13} />
                        </a>
                      )}
                      <WorkingToggle entityType="PROJECT2" entityId={project.id} variant="compact" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Idea Picker Modal (Convert from Idea entry point on Project2 page) */}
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
        <Project2DetailModal
          project={viewingProject}
          onClose={() => setViewingProject(null)}
          onEdit={() => openEditProject(viewingProject)}
          onOpenWorkspace={() => {
            const id = viewingProject.id;
            setViewingProject(null);
            setSelectedProjectId(id);
          }}
          onQuickUpdate={handleQuickUpdate}
        />
      )}

      {/* Create / Edit Project Modal */}
      {projectFormModal}
    </div>
  );
}

function ProjectDetail({
  project,
  onBack,
  onEdit,
  onQuickUpdate,
  onDelete,
  activeTab,
  setActiveTab,
}: any) {
  const [content, setContent] = useState(project.detailedContent || '');
  const [tasksContent, setTasksContent] = useState(project.tasksContent || '');
  const [notesContent, setNotesContent] = useState(project.notesContent || '');
  const [timelineContent, setTimelineContent] = useState(project.timelineContent || '');
  const [saveStatus, setSaveStatus] = useState('');

  const progressVal = typeof project.progress === 'number' ? project.progress : 0;
  const [sliderVal, setSliderVal] = useState(progressVal);

  useEffect(() => {
    setSliderVal(progressVal);
  }, [progressVal]);

  useEffect(() => {
    setContent(project.detailedContent || '');
    setTasksContent(project.tasksContent || '');
    setNotesContent(project.notesContent || '');
    setTimelineContent(project.timelineContent || '');
  }, [project.id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const hasChanges =
        content !== (project.detailedContent || '') ||
        tasksContent !== (project.tasksContent || '') ||
        notesContent !== (project.notesContent || '') ||
        timelineContent !== (project.timelineContent || '');

      if (hasChanges) {
        setSaveStatus('Saving...');
        onQuickUpdate(project.id, {
          detailedContent: content,
          tasksContent,
          notesContent,
          timelineContent,
        }).then(() => {
          setSaveStatus('Saved');
          setTimeout(() => setSaveStatus(''), 2000);
        });
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [content, tasksContent, notesContent, timelineContent]);

  const tags = getProjectTags(project);
  const notes = project.additionalNotes ?? project.notes;
  const statusOptions = PROJECT_STATUSES.some((s) => s.value === project.status)
    ? PROJECT_STATUSES
    : [...PROJECT_STATUSES, { value: project.status, label: getStatusLabel(project.status) }];

  return (
    <div className="flex flex-col h-full bg-[var(--background)] -mx-8 -mb-8">
      {/* Header */}
      <div className="px-8 py-4 border-b border-[var(--border)] bg-[var(--surface)] flex flex-col gap-4 sticky top-0 z-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={onBack} className="text-[var(--text-muted)] hover:text-white">
              ← Back
            </button>
            <h1 className="text-2xl font-bold font-mono text-[var(--text-primary)]">{project.name}</h1>
            <select
              value={project.status}
              onChange={(e) => {
                const newStatus = e.target.value;
                onQuickUpdate(project.id, {
                  status: newStatus,
                  completionDate: newStatus === 'COMPLETED' ? new Date().toISOString() : null,
                });
              }}
              className={`text-[11px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider outline-none cursor-pointer bg-[var(--surface-2)] ${
                STATUS_BADGE_COLORS[project.status] || 'text-[var(--text-muted)] border-[var(--border)]'
              }`}
            >
              {statusOptions.map((s) => (
                <option key={s.value} value={s.value} className="bg-[var(--surface-2)] text-[var(--text-primary)]">
                  {s.label}
                </option>
              ))}
            </select>
            {project.priority && (
              <span
                className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${
                  PRIORITY_COLORS[project.priority] || ''
                }`}
              >
                {project.priority}
              </span>
            )}
            {project.category && (
              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)] font-bold uppercase tracking-wider">
                {project.category}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm font-mono text-[var(--text-muted)]">
              {saveStatus && <span className="text-[var(--accent)]">{saveStatus}</span>}
            </div>
            <WorkingToggle entityType="PROJECT2" entityId={project.id} variant="pill" />
            <button
              onClick={onEdit}
              className="px-3 py-1.5 bg-[var(--surface-3)] hover:bg-[var(--surface-4)] text-white text-sm rounded flex items-center gap-2"
            >
              Edit
            </button>
            <button
              onClick={onDelete}
              className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-sm rounded flex items-center gap-2"
            >
              Delete
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-6 border-b border-[var(--border)] overflow-x-auto">
          <TabButton active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} icon={<FileText size={16} />} label="Overview" />
          <TabButton active={activeTab === 'tasks'} onClick={() => setActiveTab('tasks')} icon={<CheckSquare size={16} />} label="Tasks" />
          <TabButton active={activeTab === 'files'} onClick={() => setActiveTab('files')} icon={<Paperclip size={16} />} label="Files" />
          <TabButton active={activeTab === 'links'} onClick={() => setActiveTab('links')} icon={<LinkIcon size={16} />} label="Links" />
          <TabButton active={activeTab === 'notes'} onClick={() => setActiveTab('notes')} icon={<FileText size={16} />} label="Notes" />
          <TabButton active={activeTab === 'timeline'} onClick={() => setActiveTab('timeline')} icon={<Clock size={16} />} label="Timeline" />
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-8 relative">
        {activeTab === 'overview' && (
          <div className="max-w-5xl mx-auto flex flex-col space-y-5">
            {/* Project Metadata Summary Panel */}
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap gap-4 text-xs text-[var(--text-muted)]">
                {project.startDate && <span>Start Date: {formatDateDDMMYYYY(project.startDate)}</span>}
                {project.dueDate && <span>Due Date: {formatDateDDMMYYYY(project.dueDate)}</span>}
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

            <div className="flex-1 bg-white text-black rounded-lg overflow-hidden flex flex-col min-h-[380px]">
              <RichTextEditor value={content} onChange={setContent} />
            </div>
          </div>
        )}

        {activeTab === 'files' && <ProjectFiles projectId={project.id} />}
        {activeTab === 'links' && <ProjectLinks projectId={project.id} />}
        {activeTab === 'tasks' && (
          <div className="max-w-5xl mx-auto h-full flex flex-col">
            <div className="flex-1 bg-white text-black rounded-lg overflow-hidden flex flex-col">
              <RichTextEditor value={tasksContent} onChange={setTasksContent} />
            </div>
          </div>
        )}
        {activeTab === 'notes' && (
          <div className="max-w-5xl mx-auto h-full flex flex-col">
            <div className="flex-1 bg-white text-black rounded-lg overflow-hidden flex flex-col">
              <RichTextEditor value={notesContent} onChange={setNotesContent} />
            </div>
          </div>
        )}
        {activeTab === 'timeline' && (
          <div className="max-w-5xl mx-auto h-full flex flex-col">
            <div className="flex-1 bg-white text-black rounded-lg overflow-hidden flex flex-col">
              <RichTextEditor value={timelineContent} onChange={setTimelineContent} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TabButton({ active, onClick, icon, label }: any) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 pb-3 border-b-2 transition-colors ${
        active
          ? 'border-[var(--accent)] text-[var(--accent)]'
          : 'border-transparent text-[var(--text-muted)] hover:text-white hover:border-[var(--surface-3)]'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function RichTextEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value;
    }
  }, []);

  const handleInput = () => {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const exec = (cmd: string, val?: string) => {
    document.execCommand(cmd, false, val);
    handleInput();
    editorRef.current?.focus();
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-wrap gap-2 p-2 border-b border-gray-300 bg-gray-100 text-sm">
        <button type="button" onClick={() => exec('formatBlock', 'H1')} className="px-2 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50 font-bold">H1</button>
        <button type="button" onClick={() => exec('formatBlock', 'H2')} className="px-2 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50 font-bold">H2</button>
        <div className="w-px h-6 bg-gray-300 mx-1 self-center"></div>
        <button type="button" onClick={() => exec('bold')} className="px-2 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50 font-bold">B</button>
        <button type="button" onClick={() => exec('italic')} className="px-2 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50 italic">I</button>
        <button type="button" onClick={() => exec('underline')} className="px-2 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50 underline">U</button>
        <div className="w-px h-6 bg-gray-300 mx-1 self-center"></div>
        <button type="button" onClick={() => exec('insertUnorderedList')} className="px-2 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50">• List</button>
        <button type="button" onClick={() => exec('insertOrderedList')} className="px-2 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50">1. List</button>
        <div className="w-px h-6 bg-gray-300 mx-1 self-center"></div>
        <button
          type="button"
          onClick={() => {
            const url = prompt('Enter URL:');
            if (url) exec('createLink', url);
          }}
          className="px-2 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-1"
        >
          <LinkIcon size={12} /> Link
        </button>
      </div>
      <div
        ref={editorRef}
        contentEditable
        onInput={handleInput}
        className="flex-1 p-6 outline-none overflow-y-auto prose max-w-none"
        style={{ minHeight: '300px' }}
      />
    </div>
  );
}

// ----------------- FILES -----------------

function ProjectFiles({ projectId }: { projectId: string }) {
  const [files, setFiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.projects2.getFiles(projectId).then((res) => {
      setFiles(res);
      setLoading(false);
    });
  }, [projectId]);

  const onFileDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const droppedFiles = Array.from(e.dataTransfer.files);
    await handleFiles(droppedFiles);
  };

  const handleFiles = async (fileList: File[]) => {
    for (const f of fileList) {
      try {
        const newFile = await api.project2Files.upload(projectId, f);
        setFiles((prev) => [...prev, newFile]);
      } catch (err) {
        console.error('Upload failed', err);
      }
    }
  };

  const deleteFile = async (id: string) => {
    if (window.confirm('Delete file?')) {
      await api.project2Files.delete(id);
      setFiles((prev) => prev.filter((f) => f.id !== id));
    }
  };

  if (loading) return <div>Loading files...</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={onFileDrop}
        className="border-2 border-dashed border-[var(--border)] rounded-lg p-10 flex flex-col items-center justify-center text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
        onClick={() => document.getElementById('file-upload')?.click()}
      >
        <Download size={32} className="mb-2" />
        <p className="font-bold">Click or drag files here to upload</p>
        <p className="text-sm opacity-70">Supports PDF, DOCX, Images, ZIP, etc.</p>
        <input
          id="file-upload"
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) handleFiles(Array.from(e.target.files));
          }}
        />
      </div>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-[var(--surface-2)] border-b border-[var(--border)]">
            <tr>
              <th className="p-3 font-mono text-sm text-[var(--text-muted)]">Name</th>
              <th className="p-3 font-mono text-sm text-[var(--text-muted)]">Type</th>
              <th className="p-3 font-mono text-sm text-[var(--text-muted)]">Size</th>
              <th className="p-3 font-mono text-sm text-[var(--text-muted)] text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {files.map((f) => (
              <tr key={f.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-2)]">
                <td className="p-3 flex items-center gap-2">
                  <FileText size={16} className="text-[var(--text-muted)]" />
                  <span className="truncate max-w-[300px]">{f.name}</span>
                </td>
                <td className="p-3 text-sm text-[var(--text-muted)]">{f.type}</td>
                <td className="p-3 text-sm text-[var(--text-muted)]">{(f.size / 1024).toFixed(1)} KB</td>
                <td className="p-3 text-right">
                  <div className="flex justify-end gap-2">
                    <a
                      href={f.url.startsWith('http') ? f.url : `${BASE_URL}${f.url}`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 text-blue-400 hover:bg-blue-400/20 rounded"
                    >
                      <ExternalLink size={16} />
                    </a>
                    <button onClick={() => deleteFile(f.id)} className="p-1.5 text-red-400 hover:bg-red-400/20 rounded">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {files.length === 0 && (
              <tr>
                <td colSpan={4} className="p-6 text-center text-[var(--text-muted)]">
                  No files attached to this project.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ----------------- LINKS -----------------

function ProjectLinks({ projectId }: { projectId: string }) {
  const [links, setLinks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  const fetchLinks = () => {
    api.projects2.getLinks(projectId).then((res) => {
      setLinks(res);
      setLoading(false);
    });
  };

  useEffect(() => {
    fetchLinks();
  }, [projectId]);

  const deleteLink = async (id: string) => {
    if (window.confirm('Delete link?')) {
      await api.project2Links.delete(id);
      fetchLinks();
    }
  };

  if (loading) return <div>Loading links...</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex justify-end">
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-3 py-1.5 bg-[var(--surface-3)] hover:bg-[var(--surface-4)] text-white rounded"
        >
          <Plus size={16} /> Add Link
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {links.map((link) => (
          <div key={link.id} className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-4 flex flex-col">
            <div className="flex justify-between items-start mb-2">
              <h3 className="font-bold flex items-center gap-2">
                <LinkIcon size={16} className="text-[var(--accent)]" />
                {link.title}
              </h3>
              <button onClick={() => deleteLink(link.id)} className="text-[var(--text-muted)] hover:text-red-400">
                <Trash2 size={14} />
              </button>
            </div>
            <p className="text-sm text-[var(--text-muted)] mb-3 flex-1">{link.description}</p>
            <a
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--accent)] text-sm flex items-center gap-1 hover:underline truncate"
            >
              {link.url}
            </a>
          </div>
        ))}
      </div>

      {links.length === 0 && (
        <div className="py-12 text-center border border-dashed border-[var(--border)] rounded-lg text-[var(--text-muted)]">
          No links added yet. Connect your GitHub, Figma, Docs, etc.
        </div>
      )}

      {showAdd && (
        <AddLinkModal
          projectId={projectId}
          onClose={() => setShowAdd(false)}
          onAdded={() => {
            setShowAdd(false);
            fetchLinks();
          }}
        />
      )}
    </div>
  );
}

function AddLinkModal({ projectId, onClose, onAdded }: any) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.project2Links.create({ projectId, title, url, description: desc, category });
    onAdded();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center">
      <form onSubmit={submit} className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-6 w-full max-w-md shadow-2xl">
        <h2 className="text-xl font-bold mb-4">Add Link</h2>
        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-xs font-mono text-[var(--text-muted)] mb-1">Title *</label>
            <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-white" />
          </div>
          <div>
            <label className="block text-xs font-mono text-[var(--text-muted)] mb-1">URL *</label>
            <input required type="url" value={url} onChange={(e) => setUrl(e.target.value)} className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-white" />
          </div>
          <div>
            <label className="block text-xs font-mono text-[var(--text-muted)] mb-1">Description</label>
            <input type="text" value={desc} onChange={(e) => setDesc(e.target.value)} className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-white" />
          </div>
          <div>
            <label className="block text-xs font-mono text-[var(--text-muted)] mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-white">
              <option value="">None</option>
              <option value="GitHub">GitHub</option>
              <option value="Documentation">Documentation</option>
              <option value="Website">Website</option>
              <option value="Figma">Figma</option>
              <option value="Video">Video</option>
              <option value="Drive">Drive</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-4 py-2 text-[var(--text-muted)] hover:text-white">
            Cancel
          </button>
          <button type="submit" className="px-4 py-2 bg-[var(--accent)] text-black font-bold rounded">
            Add Link
          </button>
        </div>
      </form>
    </div>
  );
}
