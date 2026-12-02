import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Edit2, Loader2, Pin, Plus, Search, StickyNote, Trash2, X } from 'lucide-react';
import { useNotices } from '../stores';
import { formatDateDDMMYYYY } from '../utils/dateFormat';

interface SimpleNotice {
  id: string;
  title: string;
  content?: string | null;
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

function formatStamp(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${formatDateDDMMYYYY(d)} · ${time}`;
}

export function Noticeboard() {
  const { items, loading, fetch, add, update, remove } = useNotices();
  const [searchParams, setSearchParams] = useSearchParams();

  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const composerRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    void fetch();
  }, [fetch]);

  // Support optional deep-linking from Command Palette (?item=...)
  useEffect(() => {
    const targetId = searchParams.get('item');
    if (!targetId || items.length === 0) return;
    const match = items.find((n: SimpleNotice) => n.id === targetId);
    if (match) {
      setHighlightedId(targetId);
      setTimeout(() => setHighlightedId(null), 2500);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, items, setSearchParams]);

  const adjustHeight = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 260)}px`;
  };

  const handleSaveNew = async () => {
    const text = draft.trim();
    if (!text || saving) return;
    setSaving(true);
    try {
      const created = await add({ content: text, pinned: false });
      if (created) {
        setDraft('');
        if (composerRef.current) {
          composerRef.current.style.height = 'auto';
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item: SimpleNotice) => {
    setEditingId(item.id);
    setEditValue(item.content || item.title || '');
  };

  const handleSaveEdit = async (id: string) => {
    const text = editValue.trim();
    if (!text) return;
    await update(id, { content: text });
    setEditingId(null);
    setEditValue('');
  };

  const handleTogglePin = async (item: SimpleNotice) => {
    await update(item.id, { pinned: !item.pinned });
  };

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: SimpleNotice[] = (Array.isArray(items) ? items : []).filter((n: SimpleNotice) => {
      if (!q) return true;
      const body = (n.content || n.title || '').toLowerCase();
      return body.includes(q);
    });

    return [...list].sort((a, b) => {
      const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      if (pinDiff !== 0) return pinDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [items, search]);

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Minimal Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-mono text-[var(--accent)] flex items-center gap-2">
            <StickyNote size={22} />
            <span>Noticeboard</span>
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Drop quick thoughts, reminders, or anything you don&apos;t want to forget.
          </p>
        </div>

        {items.length > 0 && (
          <div className="relative w-full sm:w-64">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search thoughts..."
              className="w-full bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg pl-8 pr-8 py-1.5 text-xs text-[var(--text-primary)] outline-none transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X size={13} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Instant Thought Composer */}
      <div className="bg-[var(--surface)] border border-[var(--border)] focus-within:border-[var(--accent)] rounded-xl p-4 transition-colors shadow-sm">
        <textarea
          ref={composerRef}
          rows={3}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            adjustHeight(e.target);
          }}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              void handleSaveNew();
            }
          }}
          placeholder="Type something here so you don't forget..."
          className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] outline-none resize-none leading-relaxed"
        />
        <div className="flex items-center justify-between gap-3 pt-3 mt-2 border-t border-[var(--border)]/60">
          <span className="text-[11px] font-mono text-[var(--text-dim)]">
            Press Ctrl + Enter to save
          </span>
          <button
            type="button"
            onClick={() => void handleSaveNew()}
            disabled={!draft.trim() || saving}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-[var(--accent)] text-black hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            <span>Save Note</span>
          </button>
        </div>
      </div>

      {/* Saved Thoughts Board */}
      {loading && items.length === 0 ? (
        <div className="py-12 text-center text-[var(--text-muted)] text-sm flex items-center justify-center gap-2">
          <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
          <span>Loading notes...</span>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="py-14 text-center border border-dashed border-[var(--border)] rounded-xl bg-[var(--surface)]/40">
          <p className="text-sm text-[var(--text-muted)]">
            {search.trim()
              ? `No notes matching "${search.trim()}"`
              : 'Nothing pinned here yet. Write anything above whenever a thought comes to mind.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
          {visibleItems.map((item) => {
            const isEditing = editingId === item.id;
            const isHighlighted = highlightedId === item.id;
            const textBody = item.content || item.title || '';

            return (
              <div
                key={item.id}
                className={`group rounded-xl border p-4 flex flex-col justify-between gap-3 transition-all bg-[var(--surface)] ${
                  isHighlighted
                    ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                    : item.pinned
                    ? 'border-[var(--accent)]/45 shadow-md'
                    : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <textarea
                      rows={4}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                          e.preventDefault();
                          void handleSaveEdit(item.id);
                        } else if (e.key === 'Escape') {
                          setEditingId(null);
                        }
                      }}
                      autoFocus
                      className="w-full bg-[var(--surface-2)] border border-[var(--accent)] rounded-lg p-2.5 text-sm text-[var(--text-primary)] outline-none resize-y leading-relaxed"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 rounded text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-[var(--surface-2)] border border-[var(--border)]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveEdit(item.id)}
                        disabled={!editValue.trim()}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded text-xs font-bold bg-[var(--accent)] text-black hover:brightness-110 disabled:opacity-40"
                      >
                        <Check size={12} /> Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      onClick={() => startEdit(item)}
                      title="Click to edit"
                      className="text-sm text-[var(--text-primary)] whitespace-pre-wrap break-words leading-relaxed cursor-text min-h-[2.5rem]"
                    >
                      {textBody}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--border)]/60">
                      <span className="text-[11px] font-mono text-[var(--text-dim)]">
                        {formatStamp(item.updatedAt || item.createdAt)}
                      </span>

                      <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => void handleTogglePin(item)}
                          title={item.pinned ? 'Unpin' : 'Pin to top'}
                          className={`p-1.5 rounded hover:bg-[var(--surface-2)] transition-colors ${
                            item.pinned
                              ? 'text-[var(--accent)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--accent)]'
                          }`}
                        >
                          <Pin size={13} className={item.pinned ? 'fill-current' : ''} />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          title="Edit"
                          className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-2)] transition-colors"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void remove(item.id)}
                          title="Remove"
                          className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger)]/10 transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
