import React, { useState } from 'react';
import { Check, Edit2, Plus, Tag, Trash2, X } from 'lucide-react';
import { type NoticeCategory } from '../../utils/noticeboard';

const CATEGORY_SWATCHES = [
  '#ff4466',
  '#ffaa00',
  '#4488ff',
  '#00d4aa',
  '#aa66ff',
  '#8888a0',
  '#f472b6',
  '#fb923c',
  '#38bdf8',
  '#a3e635',
];

interface NoticeCategoryManagerModalProps {
  open: boolean;
  categories: NoticeCategory[];
  onClose: () => void;
  onCreate: (name: string, color: string) => Promise<void>;
  onUpdate: (id: string, name: string, color: string) => Promise<void>;
  onRequestDelete: (category: NoticeCategory) => void;
}

export function NoticeCategoryManagerModal({
  open,
  categories,
  onClose,
  onCreate,
  onUpdate,
  onRequestDelete,
}: NoticeCategoryManagerModalProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#00d4aa');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#00d4aa');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreate(newName.trim(), newColor);
      setNewName('');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (cat: NoticeCategory) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color || '#00d4aa');
  };

  const handleSaveEdit = async (id: string) => {
    if (!editName.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onUpdate(id, editName.trim(), editColor);
      setEditingId(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[var(--surface)] border border-[var(--border-strong)] rounded-xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)] bg-[var(--surface-2)]">
          <div className="flex items-center gap-2">
            <Tag size={18} className="text-[var(--accent)]" />
            <div>
              <h2 className="font-bold text-base text-[var(--text-primary)]">Manage Categories</h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Create custom categories, rename, or recolor existing ones.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Create new custom category */}
        <form onSubmit={handleCreate} className="p-4 border-b border-[var(--border)] bg-[var(--surface-2)]/40 space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New custom category name..."
              className="flex-1 bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] outline-none"
            />
            <input
              type="color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="w-10 h-9 p-0.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] cursor-pointer"
              title="Category color"
            />
            <button
              type="submit"
              disabled={!newName.trim() || submitting}
              className="px-3.5 py-2 rounded-lg bg-[var(--accent)] text-black font-bold text-xs flex items-center gap-1.5 hover:brightness-110 disabled:opacity-50"
            >
              <Plus size={14} /> Add
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {CATEGORY_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setNewColor(swatch)}
                style={{ backgroundColor: swatch }}
                className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                  newColor.toLowerCase() === swatch.toLowerCase()
                    ? 'border-[var(--text-primary)] scale-110 ring-2 ring-[var(--accent)]/40'
                    : 'border-black/30'
                }`}
                title={swatch}
              />
            ))}
          </div>
        </form>

        {/* Category list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {categories.map((cat) => {
            const isEditing = editingId === cat.id;
            return (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]"
              >
                {isEditing ? (
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={editColor}
                      onChange={(e) => setEditColor(e.target.value)}
                      className="w-8 h-8 p-0.5 rounded bg-[var(--surface)] border border-[var(--border)] cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSaveEdit(cat.id);
                        } else if (e.key === 'Escape') {
                          setEditingId(null);
                        }
                      }}
                      autoFocus
                      className="flex-1 bg-[var(--surface)] border border-[var(--accent)] rounded px-2.5 py-1.5 text-sm text-[var(--text-primary)] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveEdit(cat.id)}
                      disabled={!editName.trim() || submitting}
                      className="p-1.5 rounded bg-[var(--accent)] text-black hover:brightness-110"
                      title="Save"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      title="Cancel"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/20"
                        style={{ backgroundColor: cat.color || '#00d4aa' }}
                      />
                      <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
                        {cat.name}
                      </span>
                      {cat.isDefault && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-dim)] border border-[var(--border)]">
                          DEFAULT
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(cat)}
                        className="p-1.5 rounded hover:bg-[var(--surface-3)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        title="Rename or recolor"
                      >
                        <Edit2 size={14} />
                      </button>
                      {!cat.isDefault && (
                        <button
                          type="button"
                          onClick={() => onRequestDelete(cat)}
                          className="p-1.5 rounded hover:bg-[var(--danger)]/15 text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors"
                          title="Delete custom category"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
