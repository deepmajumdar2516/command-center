import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Paperclip,
  Pin,
  Plus,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../Toaster';
import { DateInput } from '../DateInput';
import { FormField } from '../FormSection';
import { RichTextEditor } from '../RichTextEditor';
import { WorkingFormSwitch } from '../WorkingToggle';
import { isValidHttpUrl } from '../../utils/validation';
import { formatDateDDMMYYYY, isoDateOnlyToTimestamp, toIsoDateOnly } from '../../utils/dateFormat';
import {
  combineLocalDateAndTime,
  formatDateTimeLabel,
  formatFileSize,
  markdownToHtml,
  resolveAssetUrl,
  STICKY_COLOR_PRESETS,
  stripHtml,
  toTimeInputValue,
  type NoticeAttachment,
  type NoticeCategory,
  type NoticeContentFormat,
  type NoticeItem,
  type NoticePriority,
} from '../../utils/noticeboard';
import { isImageAttachment } from './NoticeAttachmentPreviewModal';

interface NoticeFormModalProps {
  open: boolean;
  editingNotice: NoticeItem | null;
  categories: NoticeCategory[];
  initialReminderDate?: string; // YYYY-MM-DD when opened from Calendar View
  initialWorking?: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, any>, editingId: string | null, addToWorking: boolean) => Promise<void>;
  onOpenCategoryManager: () => void;
  onPreviewAttachment: (att: NoticeAttachment) => void;
}

export function NoticeFormModal({
  open,
  editingNotice,
  categories,
  initialReminderDate = '',
  initialWorking = false,
  onClose,
  onSave,
  onOpenCategoryManager,
  onPreviewAttachment,
}: NoticeFormModalProps) {
  const { addToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [contentFormat, setContentFormat] = useState<NoticeContentFormat>('RICHTEXT');
  const [editorSessionKey, setEditorSessionKey] = useState('new-0');

  const [categoryId, setCategoryId] = useState<string>('');
  const [priority, setPriority] = useState<NoticePriority>('MEDIUM');
  const [important, setImportant] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [color, setColor] = useState('default');
  const [addToWorking, setAddToWorking] = useState(false);

  const [reminderDate, setReminderDate] = useState('');
  const [reminderTime, setReminderTime] = useState('09:00');
  const [reminderDateValid, setReminderDateValid] = useState(true);

  const [expiryDate, setExpiryDate] = useState('');
  const [expiryDateValid, setExpiryDateValid] = useState(true);

  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');

  const [attachments, setAttachments] = useState<NoticeAttachment[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState('');

  const [titleError, setTitleError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (editingNotice) {
      setTitle(editingNotice.title || '');
      setDescription(editingNotice.description || '');
      setContent(editingNotice.content || '');
      setContentFormat(editingNotice.contentFormat === 'MARKDOWN' ? 'MARKDOWN' : 'RICHTEXT');
      setEditorSessionKey(`edit-${editingNotice.id}-${Date.now()}`);

      const matchedCat =
        categories.find((c) => c.id === editingNotice.categoryId) ||
        categories.find((c) => c.name.toLowerCase() === (editingNotice.category || '').toLowerCase()) ||
        categories.find((c) => c.name.toLowerCase() === 'general') ||
        categories[0];
      setCategoryId(matchedCat?.id || '');
      setPriority((editingNotice.priority as NoticePriority) || 'MEDIUM');
      setImportant(Boolean(editingNotice.important));
      setPinned(Boolean(editingNotice.pinned));
      setColor(editingNotice.color || 'default');
      setAddToWorking(Boolean(initialWorking));

      setReminderDate(editingNotice.reminderAt ? toIsoDateOnly(editingNotice.reminderAt) : '');
      setReminderTime(editingNotice.reminderAt ? toTimeInputValue(editingNotice.reminderAt) : '09:00');
      setReminderDateValid(true);

      setExpiryDate(editingNotice.expiresAt ? toIsoDateOnly(editingNotice.expiresAt) : '');
      setExpiryDateValid(true);

      setTags(Array.isArray(editingNotice.tags) ? editingNotice.tags : []);
      setAttachments(Array.isArray(editingNotice.attachments) ? editingNotice.attachments : []);
    } else {
      const defaultCat =
        categories.find((c) => c.name.toLowerCase() === 'general') || categories[0];
      setTitle('');
      setDescription('');
      setContent('');
      setContentFormat('RICHTEXT');
      setEditorSessionKey(`new-${Date.now()}`);
      setCategoryId(defaultCat?.id || '');
      setPriority('MEDIUM');
      setImportant(false);
      setPinned(false);
      setColor('default');
      setAddToWorking(false);
      setReminderDate(initialReminderDate || '');
      setReminderTime('09:00');
      setReminderDateValid(true);
      setExpiryDate('');
      setExpiryDateValid(true);
      setTags([]);
      setAttachments([]);
    }

    setTagInput('');
    setLinkTitle('');
    setLinkUrl('');
    setLinkError('');
    setTitleError('');
  }, [open, editingNotice, categories, initialReminderDate, initialWorking]);

  if (!open) return null;

  const handleFormatSwitch = (nextFmt: NoticeContentFormat) => {
    if (nextFmt === contentFormat) return;
    if (nextFmt === 'MARKDOWN') {
      // Convert HTML to readable plain/markdown starter text when moving from rich text
      if (content && /<[^>]+>/.test(content)) {
        setContent(stripHtml(content));
      }
    } else {
      // Convert Markdown to clean HTML when moving to Rich Text
      if (content && !/<[a-z][\s\S]*>/i.test(content)) {
        setContent(markdownToHtml(content));
      }
      setEditorSessionKey(`switch-${Date.now()}`);
    }
    setContentFormat(nextFmt);
  };

  const applyReminderPreset = (hoursFromNow: number | null, morningTomorrow = false) => {
    const target = new Date();
    if (morningTomorrow) {
      target.setDate(target.getDate() + 1);
      target.setHours(9, 0, 0, 0);
    } else if (hoursFromNow !== null) {
      target.setTime(target.getTime() + hoursFromNow * 60 * 60 * 1000);
    }
    setReminderDate(toIsoDateOnly(target));
    setReminderTime(toTimeInputValue(target));
    setReminderDateValid(true);
  };

  const handleAddTag = (raw?: string) => {
    const candidate = (raw ?? tagInput).replace(/,$/g, '').trim();
    if (!candidate) return;
    if (!tags.some((t) => t.toLowerCase() === candidate.toLowerCase())) {
      setTags((prev) => [...prev, candidate]);
    }
    setTagInput('');
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingFile(true);
    try {
      const uploadedList: NoticeAttachment[] = [];
      for (const file of Array.from(files)) {
        const uploaded = await api.notices.uploadAttachment(file);
        uploadedList.push(uploaded);
      }
      setAttachments((prev) => [...prev, ...uploadedList]);
      addToast(
        `Uploaded ${uploadedList.length} attachment${uploadedList.length > 1 ? 's' : ''}`,
        'success'
      );
    } catch (err: any) {
      addToast(err?.message || 'Failed to upload file', 'error');
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddLink = () => {
    const rawUrl = linkUrl.trim();
    if (!rawUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    if (!isValidHttpUrl(normalizedUrl)) {
      setLinkError('Please enter a valid http:// or https:// URL');
      return;
    }
    let derivedName = linkTitle.trim();
    if (!derivedName) {
      try {
        derivedName = new URL(normalizedUrl).hostname;
      } catch {
        derivedName = normalizedUrl;
      }
    }
    setAttachments((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        kind: 'url',
        name: derivedName,
        url: normalizedUrl,
        createdAt: new Date().toISOString(),
      },
    ]);
    setLinkTitle('');
    setLinkUrl('');
    setLinkError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError('Title is required');
      return;
    }
    if (reminderDate && !reminderDateValid) {
      addToast('Please enter a valid reminder date (DD-MM-YYYY)', 'error');
      return;
    }
    if (expiryDate && !expiryDateValid) {
      addToast('Please enter a valid expiry date (DD-MM-YYYY)', 'error');
      return;
    }

    const selectedCat = categories.find((c) => c.id === categoryId);
    const reminderAtIso = reminderDate ? combineLocalDateAndTime(reminderDate, reminderTime) : null;
    const expiresAtIso = expiryDate ? isoDateOnlyToTimestamp(expiryDate) : null;

    const payload: Record<string, any> = {
      title: trimmedTitle,
      description: description.trim() || null,
      content,
      contentFormat,
      categoryId: selectedCat?.id || null,
      category: selectedCat?.name || 'General',
      priority,
      important,
      pinned,
      color,
      tags,
      attachments,
      reminderAt: reminderAtIso,
      expiresAt: expiresAtIso,
    };

    setSaving(true);
    try {
      await onSave(payload, editingNotice?.id || null, addToWorking);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-[var(--surface)] border border-[var(--border-strong)] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] bg-[var(--surface-2)]">
          <div>
            <h2 className="font-bold text-lg text-[var(--text-primary)] font-mono">
              {editingNotice ? 'Edit Notice' : 'Create New Notice'}
            </h2>
            {editingNotice ? (
              <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                Created {formatDateDDMMYYYY(editingNotice.createdAt)} · Last updated{' '}
                {formatDateTimeLabel(editingNotice.updatedAt)}
              </p>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                Pin reminders, format notes cleanly, attach files, and customize card styling.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Title & Description */}
          <div className="grid grid-cols-1 gap-4">
            <FormField label="Notice Title" required error={titleError}>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (titleError) setTitleError('');
                }}
                placeholder="e.g., Sprint review deck & deployment checklist"
                autoFocus
                className={`w-full bg-[var(--surface-2)] border rounded-lg px-3.5 py-2.5 text-sm font-semibold text-[var(--text-primary)] outline-none transition-colors ${
                  titleError ? 'border-[var(--danger)]' : 'border-[var(--border)] focus:border-[var(--accent)]'
                }`}
              />
            </FormField>

            <FormField
              label="Short Description / Summary"
              optional
              hint="Shown on sticky-note cards cleanly above full content."
            >
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief one-line summary for fast scanning..."
                className="w-full bg-[var(--surface-2)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg px-3.5 py-2 text-sm text-[var(--text-primary)] outline-none"
              />
            </FormField>
          </div>

          {/* Rich Text / Markdown Content */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm text-[var(--text-muted)]">Detailed Content</label>
              <div className="inline-flex rounded-lg p-0.5 bg-[var(--surface-2)] border border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => handleFormatSwitch('RICHTEXT')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    contentFormat === 'RICHTEXT'
                      ? 'bg-[var(--accent)] text-black'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Rich Text
                </button>
                <button
                  type="button"
                  onClick={() => handleFormatSwitch('MARKDOWN')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    contentFormat === 'MARKDOWN'
                      ? 'bg-[var(--accent)] text-black'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Markdown
                </button>
              </div>
            </div>

            {contentFormat === 'RICHTEXT' ? (
              <div className="h-[300px] flex flex-col border border-[var(--border)] rounded-xl overflow-hidden">
                <RichTextEditor
                  key={editorSessionKey}
                  noteId={editorSessionKey}
                  initialContent={content}
                  onChange={setContent}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex flex-col">
                  <div className="text-[11px] font-mono text-[var(--text-dim)] mb-1">
                    Markdown Source (# Heading, **bold**, - [ ] checklist, ```code```)
                  </div>
                  <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    rows={10}
                    placeholder="Write Markdown notes here..."
                    className="w-full h-64 bg-[var(--surface-2)] border border-[var(--border)] focus:border-[var(--accent)] rounded-xl p-3.5 text-xs font-mono text-[var(--text-primary)] outline-none resize-none"
                  />
                </div>
                <div className="flex flex-col">
                  <div className="text-[11px] font-mono text-[var(--text-dim)] mb-1">Live Preview</div>
                  <div
                    className="tiptap ProseMirror h-64 overflow-y-auto bg-[var(--surface-2)]/60 border border-[var(--border)] rounded-xl p-3.5 text-sm !min-h-0"
                    dangerouslySetInnerHTML={{
                      __html:
                        markdownToHtml(content) ||
                        '<p style="color: var(--text-dim);">Nothing to preview yet...</p>',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Classification & Toggles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm text-[var(--text-muted)]">Category</label>
                <button
                  type="button"
                  onClick={onOpenCategoryManager}
                  className="text-[11px] text-[var(--accent)] hover:underline font-semibold"
                >
                  + Manage Categories
                </button>
              </div>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-[var(--surface-2)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <FormField label="Priority">
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as NoticePriority)}
                className="w-full bg-[var(--surface-2)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] outline-none"
              >
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </FormField>
          </div>

          {/* Pin / Important / Working toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setPinned(!pinned)}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-all text-left ${
                pinned
                  ? 'bg-[var(--accent)]/12 border-[var(--accent)]/50 text-[var(--accent)]'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--border-strong)]'
              }`}
            >
              <span className="flex items-center gap-2 text-xs font-semibold">
                <Pin size={15} /> Pin Notice
              </span>
              <span className="font-mono text-[10px] uppercase">{pinned ? 'PINNED' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setImportant(!important)}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-all text-left ${
                important
                  ? 'bg-[var(--warning)]/15 border-[var(--warning)]/50 text-[var(--warning)]'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--border-strong)]'
              }`}
            >
              <span className="flex items-center gap-2 text-xs font-semibold">
                <Star size={15} className={important ? 'fill-current' : ''} /> Mark Important
              </span>
              <span className="font-mono text-[10px] uppercase">{important ? 'YES' : 'OFF'}</span>
            </button>

            <WorkingFormSwitch checked={addToWorking} onChange={setAddToWorking} />
          </div>

          {/* Reminders & Expiry */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)]/60 border border-[var(--border)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                <Bell size={14} className="text-[var(--accent)]" /> Reminder & Expiry Dates
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => applyReminderPreset(1)}
                  className="px-2 py-1 rounded text-[11px] font-mono bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text-muted)] hover:text-[var(--accent)]"
                >
                  +1 Hour
                </button>
                <button
                  type="button"
                  onClick={() => applyReminderPreset(null, true)}
                  className="px-2 py-1 rounded text-[11px] font-mono bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text-muted)] hover:text-[var(--accent)]"
                >
                  Tomorrow 9 AM
                </button>
                <button
                  type="button"
                  onClick={() => applyReminderPreset(24 * 7)}
                  className="px-2 py-1 rounded text-[11px] font-mono bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text-muted)] hover:text-[var(--accent)]"
                >
                  +7 Days
                </button>
                {reminderDate && (
                  <button
                    type="button"
                    onClick={() => {
                      setReminderDate('');
                      setReminderTime('09:00');
                      setReminderDateValid(true);
                    }}
                    className="px-2 py-1 rounded text-[11px] font-mono bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-[var(--danger)]"
                  >
                    Clear Reminder
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Reminder Date" optional>
                <DateInput
                  value={reminderDate}
                  onChange={setReminderDate}
                  onValidityChange={setReminderDateValid}
                />
              </FormField>

              <FormField label="Reminder Time" optional>
                <input
                  type="time"
                  value={reminderTime}
                  disabled={!reminderDate}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="w-full bg-[var(--surface-2)] border border-[var(--border)] focus:border-[var(--accent)] rounded px-3 py-2 text-sm text-[var(--text-primary)] outline-none disabled:opacity-40"
                />
              </FormField>

              <FormField label="Expiry Date" optional>
                <DateInput
                  value={expiryDate}
                  onChange={setExpiryDate}
                  onValidityChange={setExpiryDateValid}
                />
              </FormField>
            </div>
          </div>

          {/* Sticky-Note Background Color */}
          <div className="space-y-2">
            <label className="block text-sm text-[var(--text-muted)]">Sticky-Note Background Color</label>
            <div className="flex flex-wrap items-center gap-2">
              {STICKY_COLOR_PRESETS.map((preset) => {
                const selected = color === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => setColor(preset.key)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-all ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--text-primary)] font-semibold'
                        : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/30"
                      style={{ backgroundColor: preset.swatch }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}

              <label
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
                  color.startsWith('#')
                    ? 'border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--text-primary)] font-semibold'
                    : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)]'
                }`}
                title="Pick custom sticky note color"
              >
                <input
                  type="color"
                  value={color.startsWith('#') ? color : '#1e293b'}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                />
                <span>Custom</span>
              </label>
            </div>
          </div>

          {/* Custom Tags */}
          <div className="space-y-2">
            <label className="text-sm text-[var(--text-muted)] flex items-center gap-1.5">
              <Tag size={14} /> Custom Tags
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="Type a tag and press Enter..."
                className="flex-1 bg-[var(--surface-2)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] outline-none"
              />
              <button
                type="button"
                onClick={() => handleAddTag()}
                className="px-3 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--text-primary)]"
              >
                Add Tag
              </button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono bg-[var(--accent)]/12 text-[var(--accent)] border border-[var(--accent)]/30"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                      className="hover:text-[var(--danger)]"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Attachments (Files & URLs) */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)]/60 border border-[var(--border)] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-2">
                <Paperclip size={14} className="text-[var(--accent)]" /> Attachments (Images, PDFs, Documents, URLs)
              </span>
              <span className="text-[11px] font-mono text-[var(--text-dim)]">
                {attachments.length} attached
              </span>
            </div>

            {/* File dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFiles(true);
              }}
              onDragLeave={() => setIsDraggingFiles(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingFiles(false);
                void handleFilesSelected(e.dataTransfer.files);
              }}
              className={`border-2 border-dashed rounded-xl p-4 text-center transition-colors ${
                isDraggingFiles
                  ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                  : 'border-[var(--border-strong)] hover:border-[var(--accent)]/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.txt,.md,.csv,.xlsx,.ppt,.pptx,.zip,.json"
                onChange={(e) => void handleFilesSelected(e.target.files)}
                className="hidden"
              />
              <div className="flex flex-col items-center gap-1.5">
                {uploadingFile ? (
                  <Loader2 size={20} className="animate-spin text-[var(--accent)]" />
                ) : (
                  <Upload size={20} className="text-[var(--accent)]" />
                )}
                <div className="text-xs text-[var(--text-primary)] font-medium">
                  {uploadingFile
                    ? 'Uploading file...'
                    : 'Drag & drop files here or click to browse'}
                </div>
                <button
                  type="button"
                  disabled={uploadingFile}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1 rounded-md bg-[var(--surface-3)] border border-[var(--border)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--text-primary)] mt-1"
                >
                  Choose Files
                </button>
              </div>
            </div>

            {/* URL link input */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
              <input
                type="text"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="Link label (optional)"
                className="sm:col-span-4 bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] outline-none"
              />
              <div className="sm:col-span-6">
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => {
                    setLinkUrl(e.target.value);
                    if (linkError) setLinkError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLink();
                    }
                  }}
                  placeholder="https://example.com/resource"
                  className="w-full bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] outline-none"
                />
                {linkError && <p className="text-[11px] text-[var(--danger)] mt-1">{linkError}</p>}
              </div>
              <button
                type="button"
                onClick={handleAddLink}
                className="sm:col-span-2 px-3 py-2 rounded-lg bg-[var(--surface-3)] border border-[var(--border)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-1"
              >
                <Plus size={13} /> URL
              </button>
            </div>

            {/* Attached items list */}
            {attachments.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {attachments.map((att) => {
                  const isImg = isImageAttachment(att);
                  return (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]"
                    >
                      <button
                        type="button"
                        onClick={() => onPreviewAttachment(att)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                      >
                        {isImg ? (
                          <img
                            src={resolveAssetUrl(att.url)}
                            alt={att.name}
                            className="w-9 h-9 rounded object-cover border border-[var(--border)] shrink-0"
                          />
                        ) : att.kind === 'url' ? (
                          <div className="w-9 h-9 rounded bg-[var(--info)]/10 text-[var(--info)] flex items-center justify-center shrink-0">
                            <Link2 size={16} />
                          </div>
                        ) : (
                          <div className="w-9 h-9 rounded bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center shrink-0">
                            <FileText size={16} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {att.name}
                          </div>
                          <div className="text-[10px] font-mono text-[var(--text-dim)] truncate">
                            {att.kind === 'url' ? att.url : formatFileSize(att.size) || 'Document'}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                        }
                        className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger)]/10 shrink-0"
                        title="Remove attachment"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Actions Footer */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--surface-3)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingFile}
              className="px-5 py-2 rounded-lg text-sm font-bold bg-[var(--accent)] text-black hover:brightness-110 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingNotice ? 'Save Changes' : 'Publish Notice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
