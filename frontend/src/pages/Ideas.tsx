import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useIdeas, useWorking } from '../stores';
import { Plus, Search, Trash2, Edit2, Lightbulb, ChevronDown, ChevronRight, X, ExternalLink, Calendar, ArrowUpDown, Eye, Rocket } from 'lucide-react';
import { WorkingFormSwitch, WorkingToggle } from '../components/WorkingToggle';

const STATUSES = ['EXPLORING', 'VALIDATED', 'BUILDING', 'COMPLETED', 'ABANDONED'];
const PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const CATEGORIES = ['AI/ML', 'Web Development', 'Mobile App', 'Automation', 'IoT', 'Data Science', 'Business', 'Research', 'Other'];

const STATUS_COLORS: Record<string, string> = {
  EXPLORING: 'bg-[var(--info)]/15 text-[var(--info)] border-[var(--info)]/25',
  VALIDATED: 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/25',
  BUILDING: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/25',
  COMPLETED: 'bg-green-500/15 text-green-400 border-green-500/25',
  ABANDONED: 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/25',
};

const PRIORITY_COLORS: Record<string, string> = {
  CRITICAL: 'text-[var(--danger)]',
  HIGH: 'text-[var(--warning)]',
  MEDIUM: 'text-[var(--text-muted)]',
  LOW: 'text-[var(--text-dim)]',
};

type SortField = 'createdAt' | 'deadline' | 'title';
type SortDir = 'asc' | 'desc';

function CollapsibleSection({ title, defaultOpen = false, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-[var(--border)] rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-4 py-3 bg-[var(--surface-2)] hover:bg-[var(--surface-3)] transition-colors text-left"
      >
        {open ? <ChevronDown size={16} className="text-[var(--accent)]" /> : <ChevronRight size={16} className="text-[var(--text-muted)]" />}
        <span className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">{title}</span>
      </button>
      {open && <div className="p-4 space-y-4 bg-[var(--surface)]">{children}</div>}
    </div>
  );
}

function FormField({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm text-[var(--text-muted)] mb-1">
        {label}{required && <span className="text-[var(--danger)] ml-1">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputClass = "w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors";
const textareaClass = `${inputClass} resize-y`;

function IdeaDetailModal({ idea, onClose, onEdit, onConvertToProject }: { idea: any; onClose: () => void; onEdit: () => void; onConvertToProject: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 overflow-y-auto py-6" onClick={onClose}>
      <div className="bg-[var(--surface)] rounded-lg border border-[var(--border)] w-full max-w-2xl shadow-xl m-auto max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border)] p-5 flex justify-between items-start z-10">
          <div className="flex-1 min-w-0 mr-4">
            <h2 className="text-xl font-bold text-[var(--text-primary)] truncate">{idea.title}</h2>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${STATUS_COLORS[idea.status] || ''}`}>{idea.status}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${PRIORITY_COLORS[idea.priority] || ''}`}>{idea.priority}</span>
              {idea.category && <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)] font-bold uppercase tracking-wider">{idea.category}</span>}
            </div>
          </div>
          <div className="flex gap-2 shrink-0 items-center">
            <WorkingToggle entityType="IDEA" entityId={idea.id} variant="compact" />
            <button
              onClick={onConvertToProject}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30 hover:bg-[var(--accent)] hover:text-black text-xs font-bold transition-colors"
              title="Convert to Project"
            >
              <Rocket size={14} /> Convert to Project
            </button>
            <button onClick={onEdit} className="p-2 text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors" title="Edit"><Edit2 size={16} /></button>
            <button onClick={onClose} className="p-2 text-[var(--text-muted)] hover:text-white transition-colors" title="Close"><X size={16} /></button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Dates row */}
          <div className="flex flex-wrap gap-4 text-xs text-[var(--text-muted)]">
            <span>Created: {new Date(idea.createdAt).toLocaleDateString()}</span>
            {idea.deadline && <span>Deadline: {new Date(idea.deadline).toLocaleDateString()}</span>}
          </div>

          {/* Problem & Solution */}
          {(idea.problem || idea.solution) && (
            <div className="space-y-3">
              {idea.problem && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">The Problem</h4>
                  <p className="text-[var(--text-primary)] text-sm whitespace-pre-wrap">{idea.problem}</p>
                </div>
              )}
              {idea.solution && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">The Solution</h4>
                  <p className="text-[var(--text-primary)] text-sm whitespace-pre-wrap">{idea.solution}</p>
                </div>
              )}
            </div>
          )}

          {/* Target Audience & Unique Value */}
          {(idea.targetAudience || idea.uniqueValue) && (
            <div className="space-y-3">
              {idea.targetAudience && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">Target Audience</h4>
                  <p className="text-[var(--text-primary)] text-sm whitespace-pre-wrap">{idea.targetAudience}</p>
                </div>
              )}
              {idea.uniqueValue && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">Unique Value</h4>
                  <p className="text-[var(--text-primary)] text-sm whitespace-pre-wrap">{idea.uniqueValue}</p>
                </div>
              )}
            </div>
          )}

          {/* Tech Stack */}
          {idea.techStack && idea.techStack.length > 0 && (
            <div>
              <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-2">Tech Stack</h4>
              <div className="flex flex-wrap gap-1.5">
                {idea.techStack.map((tech: string, i: number) => (
                  <span key={i} className="text-[10px] px-2 py-0.5 rounded bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20">{tech}</span>
                ))}
              </div>
            </div>
          )}

          {/* Project Execution */}
          {(idea.projectGoals || idea.keyFeatures || idea.milestones || idea.tasksNextSteps) && (
            <div className="space-y-3 border-t border-[var(--border)] pt-4">
              <h3 className="text-xs font-bold text-[var(--accent)] uppercase tracking-wider">Project Execution</h3>
              {idea.projectGoals && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">Project Goals</h4>
                  <p className="text-[var(--text-primary)] text-sm whitespace-pre-wrap">{idea.projectGoals}</p>
                </div>
              )}
              {idea.keyFeatures && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">Key Features</h4>
                  <p className="text-[var(--text-primary)] text-sm whitespace-pre-wrap">{idea.keyFeatures}</p>
                </div>
              )}
              {idea.milestones && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">Milestones</h4>
                  <p className="text-[var(--text-primary)] text-sm whitespace-pre-wrap">{idea.milestones}</p>
                </div>
              )}
              {idea.tasksNextSteps && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">Tasks / Next Steps</h4>
                  <p className="text-[var(--text-primary)] text-sm whitespace-pre-wrap">{idea.tasksNextSteps}</p>
                </div>
              )}
            </div>
          )}

          {/* Resources & References */}
          {(idea.githubRepo || (idea.referenceLinks && idea.referenceLinks.length > 0) || idea.designLink || idea.additionalNotes) && (
            <div className="space-y-3 border-t border-[var(--border)] pt-4">
              <h3 className="text-xs font-bold text-[var(--accent)] uppercase tracking-wider">Resources & References</h3>
              {idea.githubRepo && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">GitHub Repository</h4>
                  <a href={idea.githubRepo} target="_blank" rel="noopener noreferrer" className="text-sm text-[var(--accent)] hover:underline inline-flex items-center gap-1">
                    {idea.githubRepo} <ExternalLink size={12} />
                  </a>
                </div>
              )}
              {idea.referenceLinks && idea.referenceLinks.length > 0 && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">Reference Links</h4>
                  <div className="space-y-1">
                    {idea.referenceLinks.map((link: string, i: number) => (
                      <a key={i} href={link} target="_blank" rel="noopener noreferrer" className="block text-sm text-[var(--accent)] hover:underline truncate">
                        {link} <ExternalLink size={10} className="inline" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
              {idea.designLink && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">Design / Figma Link</h4>
                  <a href={idea.designLink} target="_blank" rel="noopener noreferrer" className="text-sm text-[var(--accent)] hover:underline inline-flex items-center gap-1">
                    {idea.designLink} <ExternalLink size={12} />
                  </a>
                </div>
              )}
              {idea.additionalNotes && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">Additional Notes</h4>
                  <p className="text-[var(--text-primary)] text-sm whitespace-pre-wrap">{idea.additionalNotes}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function Ideas() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { items, fetch, add, update, remove, loading } = useIdeas();
  const { isWorking, addWorking, removeWorking } = useWorking();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIdea, setEditingIdea] = useState<any>(null);
  const [viewingIdea, setViewingIdea] = useState<any>(null);
  const [formAddToWorking, setFormAddToWorking] = useState(false);

  useEffect(() => {
    fetch();
  }, [fetch]);

  useEffect(() => {
    const targetId = searchParams.get('item');
    if (!targetId || items.length === 0) return;
    const found = items.find((i: any) => i.id === targetId);
    if (!found) return;
    if (searchParams.get('mode') === 'edit') {
      openEditIdea(found);
    } else {
      setViewingIdea(found);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, items, setSearchParams]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const techStackRaw = formData.get('techStack') as string;
    const techStack = techStackRaw ? techStackRaw.split(',').map(t => t.trim()).filter(Boolean) : [];

    const refLinksRaw = formData.get('referenceLinks') as string;
    const referenceLinks = refLinksRaw ? refLinksRaw.split('\n').map(l => l.trim()).filter(Boolean) : [];

    const deadlineRaw = formData.get('deadline') as string;

    const data: any = {
      title: formData.get('title') as string,
      problem: formData.get('problem') as string || null,
      solution: formData.get('solution') as string || null,
      status: formData.get('status') as string,
      priority: formData.get('priority') as string,
      category: formData.get('category') as string || null,
      techStack: techStack.length > 0 ? techStack : null,
      targetAudience: formData.get('targetAudience') as string || null,
      uniqueValue: formData.get('uniqueValue') as string || null,
      projectGoals: formData.get('projectGoals') as string || null,
      keyFeatures: formData.get('keyFeatures') as string || null,
      milestones: formData.get('milestones') as string || null,
      tasksNextSteps: formData.get('tasksNextSteps') as string || null,
      deadline: deadlineRaw ? new Date(deadlineRaw).toISOString() : null,
      githubRepo: formData.get('githubRepo') as string || null,
      referenceLinks: referenceLinks.length > 0 ? referenceLinks : null,
      designLink: formData.get('designLink') as string || null,
      additionalNotes: formData.get('additionalNotes') as string || null,
    };

    if (editingIdea) {
      const updated = await update(editingIdea.id, data);
      if (updated) {
        const wasWorking = isWorking('IDEA', editingIdea.id);
        if (formAddToWorking && !wasWorking) {
          await addWorking('IDEA', editingIdea.id);
        } else if (!formAddToWorking && wasWorking) {
          await removeWorking('IDEA', editingIdea.id);
        }
      }
    } else {
      const created = await add(data);
      if (created?.id && formAddToWorking) {
        await addWorking('IDEA', created.id);
      }
    }

    setIsModalOpen(false);
    setEditingIdea(null);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const filteredItems = useMemo(() => {
    let result = items.filter((item: any) => {
      const matchesSearch = !search || item.title.toLowerCase().includes(search.toLowerCase()) ||
        (item.problem && item.problem.toLowerCase().includes(search.toLowerCase())) ||
        (item.solution && item.solution.toLowerCase().includes(search.toLowerCase()));
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchesPriority = priorityFilter === 'ALL' || item.priority === priorityFilter;
      const matchesCategory = categoryFilter === 'ALL' || item.category === categoryFilter;
      return matchesSearch && matchesStatus && matchesPriority && matchesCategory;
    });

    result.sort((a: any, b: any) => {
      let aVal: any, bVal: any;
      if (sortField === 'title') {
        aVal = a.title.toLowerCase();
        bVal = b.title.toLowerCase();
      } else if (sortField === 'deadline') {
        aVal = a.deadline ? new Date(a.deadline).getTime() : (sortDir === 'asc' ? Infinity : -Infinity);
        bVal = b.deadline ? new Date(b.deadline).getTime() : (sortDir === 'asc' ? Infinity : -Infinity);
      } else {
        aVal = new Date(a.createdAt).getTime();
        bVal = new Date(b.createdAt).getTime();
      }
      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [items, search, statusFilter, priorityFilter, categoryFilter, sortField, sortDir]);

  const openNewIdea = () => {
    setEditingIdea(null);
    setFormAddToWorking(false);
    setIsModalOpen(true);
  };
  const openEditIdea = (idea: any) => {
    setEditingIdea(idea);
    setFormAddToWorking(isWorking('IDEA', idea.id));
    setIsModalOpen(true);
    setViewingIdea(null);
  };
  const handleConvertToProject = (idea: any) => {
    setViewingIdea(null);
    navigate('/projects2', { state: { convertFromIdea: idea } });
  };

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <h1 className="text-2xl font-bold font-mono text-[var(--accent)] flex items-center gap-2"><Lightbulb size={24} /> Idea Vault</h1>
        <button onClick={openNewIdea} className="flex items-center gap-2 bg-[var(--accent)] text-black px-4 py-2 rounded font-bold hover:brightness-110 transition-all">
          <Plus size={16} /> New Idea
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={16} />
          <input
            type="text"
            placeholder="Search ideas by title, problem, or solution..."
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
            {STATUSES.map(s => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-[var(--surface)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none text-sm"
          >
            <option value="ALL">All Priorities</option>
            {PRIORITIES.map(p => <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</option>)}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-[var(--surface)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none text-sm"
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {/* Sort Controls */}
      <div className="flex gap-2 text-xs">
        <span className="text-[var(--text-muted)] py-1">Sort by:</span>
        {([['createdAt', 'Created Date'], ['deadline', 'Deadline'], ['title', 'Title']] as [SortField, string][]).map(([field, label]) => (
          <button
            key={field}
            onClick={() => toggleSort(field)}
            className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${sortField === field ? 'bg-[var(--accent)]/15 text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
          >
            {label}
            {sortField === field && <ArrowUpDown size={12} className={sortDir === 'asc' ? 'rotate-180' : ''} />}
          </button>
        ))}
      </div>

      {/* Ideas Grid */}
      <div className="flex-1 overflow-y-auto">
        {loading ? <div className="text-[var(--text-muted)]">Loading ideas...</div> :
          filteredItems.length === 0 ? (
            <div className="text-center py-16">
              <Lightbulb size={48} className="mx-auto text-[var(--text-dim)] mb-4" />
              <p className="text-[var(--text-muted)] mb-2">No ideas found.</p>
              <p className="text-[var(--text-dim)] text-sm">Click "New Idea" to capture your first idea.</p>
            </div>
          ) :
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredItems.map((idea: any) => (
              <div key={idea.id} className="bg-[var(--surface)] border border-[var(--border)] rounded-lg flex flex-col group overflow-hidden hover:border-[var(--accent)]/30 transition-colors">
                <div className="p-4 border-b border-[var(--border)] bg-[var(--surface-2)]">
                  <div className="flex justify-between items-start mb-2">
                    <h3
                      onClick={() => setViewingIdea(idea)}
                      className="font-bold text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer line-clamp-2 flex-1 mr-2"
                    >
                      {idea.title}
                    </h3>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button onClick={() => handleConvertToProject(idea)} className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)]" title="Convert to Project"><Rocket size={14} /></button>
                      <button onClick={() => setViewingIdea(idea)} className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)]" title="View"><Eye size={14} /></button>
                      <button onClick={() => openEditIdea(idea)} className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)]" title="Edit"><Edit2 size={14} /></button>
                      <button onClick={() => { if (window.confirm('Delete this idea?')) remove(idea.id); }} className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)]" title="Delete"><Trash2 size={14} /></button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${STATUS_COLORS[idea.status] || 'text-[var(--text-dim)]'}`}>{idea.status}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${PRIORITY_COLORS[idea.priority] || ''}`}>{idea.priority}</span>
                    {idea.category && <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)]">{idea.category}</span>}
                  </div>
                </div>

                <div className="p-4 flex-1 space-y-3 text-sm">
                  {idea.problem && (
                    <div>
                      <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">Problem</h4>
                      <p className="text-[var(--text-primary)] italic line-clamp-2">{idea.problem}</p>
                    </div>
                  )}
                  {idea.solution && (
                    <div>
                      <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">Solution</h4>
                      <p className="text-[var(--text-primary)] line-clamp-2">{idea.solution}</p>
                    </div>
                  )}
                </div>

                {/* Footer: dates + tech stack + working toggle */}
                <div className="px-4 py-2 bg-[var(--surface-2)] border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-[10px] text-[var(--text-dim)]">
                    <span>{new Date(idea.createdAt).toLocaleDateString()}</span>
                    {idea.deadline && (
                      <span className="flex items-center gap-1 text-[var(--warning)]">
                        <Calendar size={10} /> {new Date(idea.deadline).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 ml-auto">
                    {idea.techStack && idea.techStack.length > 0 && (
                      <div className="flex flex-wrap gap-1 justify-end">
                        {idea.techStack.slice(0, 2).map((tech: string, i: number) => (
                          <span key={i} className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20">{tech}</span>
                        ))}
                        {idea.techStack.length > 2 && <span className="text-[9px] px-1.5 py-0.5 text-[var(--text-dim)]">+{idea.techStack.length - 2}</span>}
                      </div>
                    )}
                    <WorkingToggle entityType="IDEA" entityId={idea.id} variant="compact" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        }
      </div>

      {/* Detail View Modal */}
      {viewingIdea && (
        <IdeaDetailModal
          idea={viewingIdea}
          onClose={() => setViewingIdea(null)}
          onEdit={() => openEditIdea(viewingIdea)}
          onConvertToProject={() => handleConvertToProject(viewingIdea)}
        />
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 overflow-y-auto py-6" onClick={() => setIsModalOpen(false)}>
          <form
            onSubmit={handleSubmit}
            className="bg-[var(--surface)] rounded-lg border border-[var(--border)] w-full max-w-2xl shadow-xl m-auto max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border)] p-5 flex justify-between items-center z-10">
              <h2 className="text-xl font-bold text-[var(--text-primary)]">{editingIdea ? 'Edit Idea' : 'New Idea'}</h2>
              <button type="button" onClick={() => setIsModalOpen(false)} className="p-1 text-[var(--text-muted)] hover:text-white"><X size={20} /></button>
            </div>

            <div className="p-5 space-y-4">
              {/* Section A: Basic Information */}
              <CollapsibleSection title="Basic Information" defaultOpen={true}>
                <FormField label="Title" required>
                  <input required name="title" defaultValue={editingIdea?.title} placeholder="Project or idea name" className={inputClass} />
                </FormField>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <FormField label="Status" required>
                    <select name="status" defaultValue={editingIdea?.status || 'EXPLORING'} className={inputClass}>
                      {STATUSES.map(s => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}
                    </select>
                  </FormField>
                  <FormField label="Priority" required>
                    <select name="priority" defaultValue={editingIdea?.priority || 'MEDIUM'} className={inputClass}>
                      {PRIORITIES.map(p => <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</option>)}
                    </select>
                  </FormField>
                  <FormField label="Category">
                    <select name="category" defaultValue={editingIdea?.category || ''} className={inputClass}>
                      <option value="">Select category</option>
                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </FormField>
                </div>
              </CollapsibleSection>

              {/* Section B: Idea Definition */}
              <CollapsibleSection title="Idea Definition" defaultOpen={!editingIdea}>
                <FormField label="The Problem" required>
                  <textarea required name="problem" defaultValue={editingIdea?.problem} placeholder="What real-world problem does this idea address?" className={textareaClass} rows={3} />
                </FormField>
                <FormField label="The Solution" required>
                  <textarea required name="solution" defaultValue={editingIdea?.solution} placeholder="How does this project solve the problem?" className={textareaClass} rows={3} />
                </FormField>
                <FormField label="Target Audience">
                  <textarea name="targetAudience" defaultValue={editingIdea?.targetAudience} placeholder="Who will use this project?" className={textareaClass} rows={2} />
                </FormField>
                <FormField label="Unique Value">
                  <textarea name="uniqueValue" defaultValue={editingIdea?.uniqueValue} placeholder="What makes this different from existing solutions?" className={textareaClass} rows={2} />
                </FormField>
                <FormField label="Tech Stack">
                  <input name="techStack" defaultValue={editingIdea?.techStack?.join(', ')} placeholder="React, Node.js, PostgreSQL, AWS..." className={inputClass} />
                  <p className="text-[10px] text-[var(--text-dim)] mt-1">Comma-separated technologies, frameworks, languages, APIs, databases</p>
                </FormField>
              </CollapsibleSection>

              {/* Section C: Project Execution */}
              <CollapsibleSection title="Project Execution">
                <FormField label="Project Goals">
                  <textarea name="projectGoals" defaultValue={editingIdea?.projectGoals} placeholder="What should this project achieve?" className={textareaClass} rows={3} />
                </FormField>
                <FormField label="Key Features">
                  <textarea name="keyFeatures" defaultValue={editingIdea?.keyFeatures} placeholder="Main functionalities planned for the project" className={textareaClass} rows={3} />
                </FormField>
                <FormField label="Milestones">
                  <textarea name="milestones" defaultValue={editingIdea?.milestones} placeholder="Major development stages" className={textareaClass} rows={3} />
                </FormField>
                <FormField label="Tasks / Next Steps">
                  <textarea name="tasksNextSteps" defaultValue={editingIdea?.tasksNextSteps} placeholder="Immediate actions required to move forward" className={textareaClass} rows={3} />
                </FormField>
                <FormField label="Deadline / Target Date">
                  <input type="date" name="deadline" defaultValue={editingIdea?.deadline ? new Date(editingIdea.deadline).toISOString().split('T')[0] : ''} className={inputClass} />
                </FormField>
              </CollapsibleSection>

              {/* Section D: Resources & References */}
              <CollapsibleSection title="Resources & References">
                <FormField label="GitHub Repository">
                  <input type="url" name="githubRepo" defaultValue={editingIdea?.githubRepo} placeholder="https://github.com/username/repo" className={inputClass} />
                </FormField>
                <FormField label="Documentation / Reference Links">
                  <textarea name="referenceLinks" defaultValue={editingIdea?.referenceLinks?.join('\n')} placeholder="One URL per line" className={textareaClass} rows={3} />
                  <p className="text-[10px] text-[var(--text-dim)] mt-1">Enter one URL per line</p>
                </FormField>
                <FormField label="Design / Figma Link">
                  <input type="url" name="designLink" defaultValue={editingIdea?.designLink} placeholder="https://figma.com/file/..." className={inputClass} />
                </FormField>
                <FormField label="Additional Notes">
                  <textarea name="additionalNotes" defaultValue={editingIdea?.additionalNotes} placeholder="Any other information..." className={textareaClass} rows={3} />
                </FormField>
              </CollapsibleSection>

              <WorkingFormSwitch checked={formAddToWorking} onChange={setFormAddToWorking} />
            </div>

            {/* Footer buttons */}
            <div className="sticky bottom-0 bg-[var(--surface)] border-t border-[var(--border)] p-5 flex justify-end gap-3">
              <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2 rounded text-[var(--text-muted)] hover:text-white border border-[var(--border)] hover:border-[var(--text-muted)] transition-colors">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded bg-[var(--accent)] text-black font-bold hover:brightness-110 transition-all">
                {editingIdea ? 'Save Changes' : 'Save Idea'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
