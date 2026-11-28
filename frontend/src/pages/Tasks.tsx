import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTasks, useWorking } from '../stores';
import { Plus, Search, Trash2, CheckCircle2, Circle, Edit2, Eye, X, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { extractDateFromText } from '../utils/dateExtractor';
import { WorkingFormSwitch, WorkingToggle } from '../components/WorkingToggle';

export function Tasks() {
  const { items, fetch, add, update, remove, loading } = useTasks();
  const { isWorking, addWorking, removeWorking } = useWorking();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<any>(null);
  const [viewingTask, setViewingTask] = useState<any>(null);
  const [formAddToWorking, setFormAddToWorking] = useState(false);

  useEffect(() => {
    fetch();
  }, [fetch]);

  useEffect(() => {
    const targetId = searchParams.get('item');
    if (!targetId || items.length === 0) return;
    const found = items.find((t: any) => t.id === targetId);
    if (!found) return;
    if (searchParams.get('mode') === 'edit') {
      setEditingTask(found);
      setFormAddToWorking(isWorking('TASK', found.id));
      setIsModalOpen(true);
    } else {
      setViewingTask(found);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, items, setSearchParams, isWorking]);

  const openNewTask = () => {
    setEditingTask(null);
    setFormAddToWorking(false);
    setIsModalOpen(true);
  };

  const openEditTask = (task: any) => {
    setViewingTask(null);
    setEditingTask(task);
    setFormAddToWorking(isWorking('TASK', task.id));
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const title = formData.get('title') as string;
    const description = (formData.get('description') as string) || '';
    const rawDueDate = formData.get('dueDate') as string;

    let dueDate: string | undefined;
    if (rawDueDate) {
      const [y, m, d] = rawDueDate.split('-').map(Number);
      dueDate = new Date(y, m - 1, d, 12, 0, 0).toISOString();
    } else {
      const extracted = extractDateFromText(`${title} ${description}`);
      if (extracted) {
        dueDate = extracted.toISOString();
      }
    }

    const data = {
      title,
      description,
      status: formData.get('status') as string,
      priority: formData.get('priority') as string,
      dueDate,
    };

    if (editingTask) {
      const updated = await update(editingTask.id, data);
      if (updated) {
        const wasWorking = isWorking('TASK', editingTask.id);
        if (formAddToWorking && !wasWorking) {
          await addWorking('TASK', editingTask.id);
        } else if (!formAddToWorking && wasWorking) {
          await removeWorking('TASK', editingTask.id);
        }
      }
    } else {
      const created = await add(data);
      if (created?.id && formAddToWorking) {
        await addWorking('TASK', created.id);
      }
    }
    setIsModalOpen(false);
    setEditingTask(null);
  };

  const toggleComplete = (task: any) => {
    const isComplete = task.status === 'COMPLETED';
    const patch = {
      status: isComplete ? 'TODO' : 'COMPLETED',
      completedAt: isComplete ? null : new Date().toISOString(),
    };
    update(task.id, patch);
    if (viewingTask?.id === task.id) {
      setViewingTask((prev: any) => (prev ? { ...prev, ...patch } : null));
    }
  };

  const filteredItems = items.filter((item: any) => {
    const matchesSearch =
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(search.toLowerCase()));
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="h-full flex flex-col space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold font-mono text-[var(--accent)]">Tasks</h1>
        <button
          onClick={openNewTask}
          className="flex items-center gap-2 bg-[var(--accent)] text-black px-4 py-2 rounded font-bold hover:brightness-110"
        >
          <Plus size={16} /> New Task
        </button>
      </div>

      <div className="flex gap-4 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={16} />
          <input
            type="text"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--surface)] border border-[var(--border)] rounded pl-10 pr-4 py-2 focus:border-[var(--accent)] outline-none text-[var(--text-primary)]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[var(--surface)] border border-[var(--border)] rounded px-4 py-2 text-[var(--text-primary)] outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="BACKLOG">Backlog</option>
          <option value="TODO">To Do</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="BLOCKED">Blocked</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2">
        {loading ? (
          <div className="text-[var(--text-muted)]">Loading tasks...</div>
        ) : filteredItems.length === 0 ? (
          <div className="text-[var(--text-muted)] text-center py-8">No tasks found.</div>
        ) : (
          filteredItems.map((task: any) => (
            <div
              key={task.id}
              className={`flex flex-wrap sm:flex-nowrap items-center gap-4 bg-[var(--surface)] p-4 rounded-lg border ${
                task.status === 'COMPLETED' ? 'border-[var(--accent)]/30 opacity-60' : 'border-[var(--border)]'
              }`}
            >
              <button onClick={() => toggleComplete(task)} className="text-[var(--accent)] hover:scale-110 transition-transform">
                {task.status === 'COMPLETED' ? <CheckCircle2 size={24} /> : <Circle size={24} />}
              </button>
              <div className="flex-1 min-w-0">
                <h3
                  onClick={() => setViewingTask(task)}
                  className={`font-bold cursor-pointer hover:text-[var(--accent)] transition-colors ${
                    task.status === 'COMPLETED' ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  {task.title}
                </h3>
                {task.description && <p className="text-sm text-[var(--text-muted)] mt-1">{task.description}</p>}
                <div className="flex flex-wrap gap-2 mt-2 text-xs">
                  <span className="px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)]">{task.priority}</span>
                  <span className="px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)]">{task.status}</span>
                  {task.dueDate && (
                    <span className="px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)]">
                      Due: {format(new Date(task.dueDate), 'MMM d, yyyy')}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <WorkingToggle entityType="TASK" entityId={task.id} variant="compact" />
                <button
                  onClick={() => setViewingTask(task)}
                  className="p-2 text-[var(--text-muted)] hover:text-[var(--accent)] rounded hover:bg-[var(--surface-3)]"
                  title="View Task"
                >
                  <Eye size={16} />
                </button>
                <button
                  onClick={() => openEditTask(task)}
                  className="p-2 text-[var(--text-muted)] hover:text-[var(--accent)] rounded hover:bg-[var(--surface-3)]"
                  title="Edit Task"
                >
                  <Edit2 size={16} />
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('Delete task?')) remove(task.id);
                  }}
                  className="p-2 text-[var(--text-muted)] hover:text-[var(--danger)] rounded hover:bg-[var(--danger)]/10"
                  title="Delete Task"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Task Detail Modal */}
      {viewingTask && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setViewingTask(null)}
        >
          <div
            className="bg-[var(--surface)] border border-[var(--border)] rounded-lg w-full max-w-lg shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-[var(--border)] bg-[var(--surface-2)] flex justify-between items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-[var(--text-primary)]">{viewingTask.title}</h2>
                <div className="flex flex-wrap gap-2 mt-2 text-xs">
                  <span className="px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--accent)] font-mono">
                    {viewingTask.status}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)] font-mono">
                    {viewingTask.priority}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <WorkingToggle entityType="TASK" entityId={viewingTask.id} variant="compact" />
                <button
                  onClick={() => openEditTask(viewingTask)}
                  className="p-2 text-[var(--text-muted)] hover:text-[var(--accent)]"
                  title="Edit Task"
                >
                  <Edit2 size={16} />
                </button>
                <button
                  onClick={() => setViewingTask(null)}
                  className="p-2 text-[var(--text-muted)] hover:text-white"
                  title="Close"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="p-5 space-y-4 text-sm">
              {viewingTask.description ? (
                <p className="text-[var(--text-primary)] whitespace-pre-wrap">{viewingTask.description}</p>
              ) : (
                <p className="text-[var(--text-dim)] italic">No description provided.</p>
              )}
              {viewingTask.dueDate && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Calendar size={14} className="text-[var(--accent)]" />
                  <span>Due: {format(new Date(viewingTask.dueDate), 'MMM d, yyyy')}</span>
                </div>
              )}
            </div>
            <div className="p-4 border-t border-[var(--border)] bg-[var(--surface-2)] flex justify-between items-center">
              <button
                type="button"
                onClick={() => toggleComplete(viewingTask)}
                className="px-3 py-1.5 rounded text-xs font-bold bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30 hover:bg-[var(--accent)] hover:text-black transition-colors"
              >
                {viewingTask.status === 'COMPLETED' ? 'Mark To Do' : 'Mark Completed'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Delete task?')) {
                    remove(viewingTask.id);
                    setViewingTask(null);
                  }
                }}
                className="px-3 py-1.5 rounded text-xs text-[var(--danger)] hover:bg-[var(--danger)]/10"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--surface)] p-6 rounded-lg border border-[var(--border)] w-full max-w-md shadow-xl"
          >
            <h2 className="text-xl font-bold mb-4">{editingTask ? 'Edit Task' : 'New Task'}</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[var(--text-muted)] mb-1">Title</label>
                <input
                  required
                  name="title"
                  defaultValue={editingTask?.title}
                  className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none"
                />
              </div>
              <div>
                <label className="block text-sm text-[var(--text-muted)] mb-1">Description</label>
                <textarea
                  name="description"
                  defaultValue={editingTask?.description}
                  className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none"
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[var(--text-muted)] mb-1">Status</label>
                  <select
                    name="status"
                    defaultValue={editingTask?.status || 'TODO'}
                    className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none"
                  >
                    <option value="BACKLOG">Backlog</option>
                    <option value="TODO">To Do</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="BLOCKED">Blocked</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-[var(--text-muted)] mb-1">Priority</label>
                  <select
                    name="priority"
                    defaultValue={editingTask?.priority || 'MEDIUM'}
                    className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none"
                  >
                    <option value="CRITICAL">Critical</option>
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm text-[var(--text-muted)] mb-1">
                  Due Date (or mention date in title/description)
                </label>
                <input
                  type="date"
                  name="dueDate"
                  defaultValue={editingTask?.dueDate ? format(new Date(editingTask.dueDate), 'yyyy-MM-dd') : ''}
                  className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none"
                />
              </div>
              <WorkingFormSwitch checked={formAddToWorking} onChange={setFormAddToWorking} />
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded text-[var(--text-muted)] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[var(--accent)] text-black font-bold hover:brightness-110"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
