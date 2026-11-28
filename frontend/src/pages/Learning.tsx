import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLearning, useWorking } from '../stores';
import { Plus, Trash2, Edit2, BookOpen, ChevronRight, ChevronDown, Eye, X } from 'lucide-react';
import { WorkingFormSwitch, WorkingToggle } from '../components/WorkingToggle';

const STATUSES = ['NOT_STARTED', 'LEARNING', 'REVIEW', 'COMPLETED'];
const TYPES = ['COURSE', 'SUBJECT', 'TOPIC'];
const DIFFICULTIES = ['HIGH', 'MEDIUM', 'LOW'];

export function Learning() {
  const { items, fetch, add, update, remove, loading } = useLearning();
  const { isWorking, addWorking, removeWorking } = useWorking();
  const [searchParams, setSearchParams] = useSearchParams();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [viewingItem, setViewingItem] = useState<any>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [formAddToWorking, setFormAddToWorking] = useState(false);

  useEffect(() => {
    fetch();
  }, [fetch]);

  useEffect(() => {
    const targetId = searchParams.get('item');
    if (!targetId || items.length === 0) return;
    const found = items.find((i: any) => i.id === targetId);
    if (!found) return;

    // Expand all ancestors so nested item is visible
    const ancestorsToExpand: Record<string, boolean> = {};
    let currentParentId = found.parentId;
    while (currentParentId) {
      ancestorsToExpand[currentParentId] = true;
      const parent = items.find((i: any) => i.id === currentParentId);
      currentParentId = parent?.parentId || null;
    }
    if (Object.keys(ancestorsToExpand).length > 0) {
      setExpanded((prev) => ({ ...prev, ...ancestorsToExpand }));
    }

    if (searchParams.get('mode') === 'edit') {
      openEditItem(found);
    } else {
      setViewingItem(found);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, items, setSearchParams]);

  const openNewItem = () => {
    setEditingItem(null);
    setFormAddToWorking(false);
    setIsModalOpen(true);
  };

  const openEditItem = (item: any) => {
    setViewingItem(null);
    setEditingItem(item);
    setFormAddToWorking(isWorking('LEARNING', item.id));
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = {
      title: formData.get('title') as string,
      type: formData.get('type') as string,
      status: formData.get('status') as string,
      difficulty: formData.get('difficulty') as string,
      progress: parseInt(formData.get('progress') as string) || 0,
      studyTime: parseInt(formData.get('studyTime') as string) || 0,
      parentId: (formData.get('parentId') as string) || null,
      notes: formData.get('notes') as string,
    };

    if (editingItem) {
      const updated = await update(editingItem.id, data);
      if (updated) {
        const wasWorking = isWorking('LEARNING', editingItem.id);
        if (formAddToWorking && !wasWorking) {
          await addWorking('LEARNING', editingItem.id);
        } else if (!formAddToWorking && wasWorking) {
          await removeWorking('LEARNING', editingItem.id);
        }
      }
    } else {
      const created = await add(data);
      if (created?.id && formAddToWorking) {
        await addWorking('LEARNING', created.id);
      }
    }

    setIsModalOpen(false);
    setEditingItem(null);
  };

  const toggleExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Build Hierarchy
  const buildHierarchy = (parentId: string | null = null): any[] => {
    return items
      .filter((i: any) => i.parentId === parentId)
      .map((i: any) => ({ ...i, children: buildHierarchy(i.id) }));
  };

  const hierarchy = buildHierarchy(null);

  const renderItem = (item: any, depth = 0) => (
    <div key={item.id} className="w-full">
      <div
        className="flex flex-wrap sm:flex-nowrap justify-between items-center gap-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg p-3 hover:border-[var(--accent)]/50 group transition-colors mb-2"
        style={{ marginLeft: `${depth * 24}px` }}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {item.children.length > 0 ? (
            <button onClick={() => toggleExpand(item.id)} className="text-[var(--text-muted)] hover:text-white">
              {expanded[item.id] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
          ) : (
            <div className="w-4" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                  item.type === 'COURSE'
                    ? 'bg-[var(--accent)]/20 text-[var(--accent)]'
                    : item.type === 'SUBJECT'
                    ? 'bg-[var(--info)]/20 text-[var(--info)]'
                    : 'bg-[var(--surface-3)] text-[var(--text-muted)]'
                }`}
              >
                {item.type}
              </span>
              <h3
                onClick={() => setViewingItem(item)}
                className="font-bold text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer truncate"
              >
                {item.title}
              </h3>
            </div>
            {item.notes && <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-2">{item.notes}</p>}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right hidden md:block">
            <div className="text-xs text-[var(--text-muted)] mb-1">
              <span className="font-bold text-white mr-2">{item.progress}%</span>
              <span className="text-[var(--text-dim)]">{item.status}</span>
            </div>
            <div className="h-1 w-24 bg-[var(--surface-3)] rounded-full overflow-hidden ml-auto">
              <div className="h-full bg-[var(--accent)] transition-all" style={{ width: `${item.progress}%` }} />
            </div>
          </div>

          <WorkingToggle entityType="LEARNING" entityId={item.id} variant="compact" />

          <div className="flex gap-1">
            <button
              onClick={() => setViewingItem(item)}
              className="p-1.5 bg-[var(--surface-2)] rounded hover:text-[var(--accent)]"
              title="View Details"
            >
              <Eye size={14} />
            </button>
            <button
              onClick={() => openEditItem(item)}
              className="p-1.5 bg-[var(--surface-2)] rounded hover:text-[var(--accent)]"
              title="Edit"
            >
              <Edit2 size={14} />
            </button>
            <button
              onClick={() => {
                if (window.confirm('Delete item? (Will delete children too)')) remove(item.id);
              }}
              className="p-1.5 bg-[var(--surface-2)] rounded hover:text-[var(--danger)]"
              title="Delete"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>

      {expanded[item.id] && item.children.length > 0 && (
        <div className="w-full">{item.children.map((child: any) => renderItem(child, depth + 1))}</div>
      )}
    </div>
  );

  return (
    <div className="h-full flex flex-col space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold font-mono text-[var(--accent)] flex items-center gap-2">
          <BookOpen size={24} /> Learning
        </h1>
        <button
          onClick={openNewItem}
          className="flex items-center gap-2 bg-[var(--accent)] text-black px-4 py-2 rounded font-bold hover:brightness-110"
        >
          <Plus size={16} /> New Subject
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="text-[var(--text-muted)]">Loading learning resources...</div>
        ) : hierarchy.length === 0 ? (
          <div className="text-[var(--text-muted)] py-8 text-center">No learning items found.</div>
        ) : (
          <div className="w-full">{hierarchy.map((item) => renderItem(item, 0))}</div>
        )}
      </div>

      {/* Learning Item Detail Modal */}
      {viewingItem && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setViewingItem(null)}
        >
          <div
            className="bg-[var(--surface)] border border-[var(--border)] rounded-lg w-full max-w-lg shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-[var(--border)] bg-[var(--surface-2)] flex justify-between items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--accent)]/15 text-[var(--accent)]">
                    {viewingItem.type}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)]">
                    {viewingItem.difficulty}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">{viewingItem.title}</h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <WorkingToggle entityType="LEARNING" entityId={viewingItem.id} variant="compact" />
                <button
                  onClick={() => openEditItem(viewingItem)}
                  className="p-2 text-[var(--text-muted)] hover:text-[var(--accent)]"
                  title="Edit"
                >
                  <Edit2 size={16} />
                </button>
                <button
                  onClick={() => setViewingItem(null)}
                  className="p-2 text-[var(--text-muted)] hover:text-white"
                  title="Close"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="bg-[var(--surface-2)] p-3 rounded border border-[var(--border)]">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-[var(--text-muted)] uppercase font-bold">{viewingItem.status}</span>
                  <span className="font-mono text-[var(--accent)] font-bold">{viewingItem.progress || 0}%</span>
                </div>
                <div className="h-2 bg-[var(--surface-3)] rounded-full overflow-hidden">
                  <div className="h-full bg-[var(--accent)]" style={{ width: `${viewingItem.progress || 0}%` }} />
                </div>
              </div>
              {viewingItem.notes ? (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">
                    Notes
                  </h4>
                  <p className="text-[var(--text-primary)] whitespace-pre-wrap">{viewingItem.notes}</p>
                </div>
              ) : (
                <p className="text-[var(--text-dim)] italic">No notes added.</p>
              )}
            </div>
            <div className="p-4 border-t border-[var(--border)] bg-[var(--surface-2)] flex justify-between items-center">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Delete item? (Will delete children too)')) {
                    remove(viewingItem.id);
                    setViewingItem(null);
                  }
                }}
                className="px-3 py-1.5 rounded text-xs text-[var(--danger)] hover:bg-[var(--danger)]/10"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => openEditItem(viewingItem)}
                className="px-4 py-1.5 rounded bg-[var(--accent)] text-black text-xs font-bold hover:brightness-110"
              >
                Edit Item
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 overflow-y-auto py-10 p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--surface)] p-6 rounded-lg border border-[var(--border)] w-full max-w-lg shadow-xl m-auto"
          >
            <h2 className="text-xl font-bold mb-4">{editingItem ? 'Edit Learning Item' : 'New Learning Item'}</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[var(--text-muted)] mb-1">Title</label>
                <input
                  required
                  name="title"
                  defaultValue={editingItem?.title}
                  className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[var(--text-muted)] mb-1">Type</label>
                  <select
                    name="type"
                    defaultValue={editingItem?.type || 'SUBJECT'}
                    className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none"
                  >
                    {TYPES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-[var(--text-muted)] mb-1">Status</label>
                  <select
                    name="status"
                    defaultValue={editingItem?.status || 'NOT_STARTED'}
                    className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-[var(--text-muted)] mb-1">Parent Item (Optional)</label>
                  <select
                    name="parentId"
                    defaultValue={editingItem?.parentId || ''}
                    className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none"
                  >
                    <option value="">None (Top Level)</option>
                    {items
                      .filter((i: any) => i.id !== editingItem?.id)
                      .map((i: any) => (
                        <option key={i.id} value={i.id}>
                          {i.title} ({i.type})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-[var(--text-muted)] mb-1">Difficulty</label>
                  <select
                    name="difficulty"
                    defaultValue={editingItem?.difficulty || 'MEDIUM'}
                    className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none"
                  >
                    {DIFFICULTIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm text-[var(--text-muted)] mb-1">Progress (%)</label>
                <div className="flex gap-4 items-center">
                  <input
                    type="range"
                    name="progress"
                    min="0"
                    max="100"
                    defaultValue={editingItem?.progress || 0}
                    className="flex-1 accent-[var(--accent)]"
                    onChange={(e) => {
                      const output = e.currentTarget.nextElementSibling as HTMLOutputElement;
                      if (output) output.value = e.currentTarget.value + '%';
                    }}
                  />
                  <output className="w-12 text-right font-mono text-[var(--accent)]">
                    {editingItem?.progress || 0}%
                  </output>
                </div>
              </div>
              <div>
                <label className="block text-sm text-[var(--text-muted)] mb-1">Notes</label>
                <textarea
                  name="notes"
                  defaultValue={editingItem?.notes}
                  className="w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none"
                  rows={2}
                />
              </div>
              <WorkingFormSwitch checked={formAddToWorking} onChange={setFormAddToWorking} />
            </div>
            <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-[var(--border)]">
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
