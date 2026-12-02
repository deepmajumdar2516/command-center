import React from 'react';
import {
  Archive,
  Bell,
  Calendar,
  Check,
  Copy,
  Edit2,
  FolderArchive,
  GripVertical,
  Layers,
  Paperclip,
  Pin,
  PinOff,
  RotateCcw,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { WorkingToggle } from '../WorkingToggle';
import {
  formatDateTimeLabel,
  getCardColorStyle,
  getNoticePreviewText,
  getNoticeReminderState,
  isNoticeExpired,
  PRIORITY_CONFIG,
  resolveAssetUrl,
  type NoticeAttachment,
  type NoticeCategory,
  type NoticeItem,
} from '../../utils/noticeboard';
import { isImageAttachment } from './NoticeAttachmentPreviewModal';

interface NoticeCardProps {
  notice: NoticeItem;
  categories: NoticeCategory[];
  isLightTheme: boolean;
  canDrag: boolean;
  isDragging?: boolean;
  isDropTarget?: boolean;
  onDragStart?: (id: string) => void;
  onDragOver?: (e: React.DragEvent, targetId: string) => void;
  onDrop?: (targetId: string) => void;
  onDragEnd?: () => void;
  onOpen: (notice: NoticeItem) => void;
  onEdit: (notice: NoticeItem) => void;
  onDuplicate: (notice: NoticeItem) => void;
  onCopy: (notice: NoticeItem) => void;
  onTogglePin: (notice: NoticeItem) => void;
  onToggleImportant: (notice: NoticeItem) => void;
  onToggleArchive: (notice: NoticeItem) => void;
  onSoftDelete: (notice: NoticeItem) => void;
  onRestore?: (notice: NoticeItem) => void;
  onPermanentDelete?: (notice: NoticeItem) => void;
  onReminderAction: (noticeId: string, action: 'COMPLETE' | 'DISMISS' | 'RESET') => void;
  onPreviewAttachment: (att: NoticeAttachment) => void;
}

function useNoticeCardMeta(notice: NoticeItem, categories: NoticeCategory[], isLightTheme: boolean) {
  const categoryObj =
    categories.find((c) => c.id === notice.categoryId) ||
    categories.find((c) => c.name.toLowerCase() === (notice.category || '').toLowerCase());
  const priorityInfo = PRIORITY_CONFIG[notice.priority] || PRIORITY_CONFIG.MEDIUM;
  const colorStyle = getCardColorStyle(notice.color, isLightTheme);
  const remState = getNoticeReminderState(notice);
  const expired = isNoticeExpired(notice);
  const previewText = getNoticePreviewText(notice);
  const attachments = Array.isArray(notice.attachments) ? notice.attachments : [];
  const tags = Array.isArray(notice.tags) ? notice.tags : [];
  const firstImage = attachments.find(isImageAttachment) || null;
  const isTrashed = Boolean(notice.deletedAt);

  return {
    categoryObj,
    priorityInfo,
    colorStyle,
    remState,
    expired,
    previewText,
    attachments,
    tags,
    firstImage,
    isTrashed,
  };
}

export function NoticeCard(props: NoticeCardProps) {
  const {
    notice,
    categories,
    isLightTheme,
    canDrag,
    isDragging,
    isDropTarget,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onOpen,
    onEdit,
    onDuplicate,
    onCopy,
    onTogglePin,
    onToggleImportant,
    onToggleArchive,
    onSoftDelete,
    onRestore,
    onPermanentDelete,
    onReminderAction,
    onPreviewAttachment,
  } = props;

  const {
    categoryObj,
    priorityInfo,
    colorStyle,
    remState,
    expired,
    previewText,
    attachments,
    tags,
    firstImage,
    isTrashed,
  } = useNoticeCardMeta(notice, categories, isLightTheme);

  const primaryTextStyle = colorStyle.textColor ? { color: colorStyle.textColor } : undefined;
  const mutedTextStyle = colorStyle.mutedColor ? { color: colorStyle.mutedColor } : undefined;

  return (
    <article
      draggable={canDrag && !isTrashed}
      onDragStart={(e) => {
        if (!canDrag || isTrashed) return;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', notice.id);
        onDragStart?.(notice.id);
      }}
      onDragOver={(e) => {
        if (!canDrag || isTrashed) return;
        e.preventDefault();
        onDragOver?.(e, notice.id);
      }}
      onDrop={(e) => {
        if (!canDrag || isTrashed) return;
        e.preventDefault();
        onDrop?.(notice.id);
      }}
      onDragEnd={onDragEnd}
      onClick={() => onOpen(notice)}
      style={{
        backgroundColor: colorStyle.backgroundColor,
        borderColor: isDropTarget ? 'var(--accent)' : colorStyle.borderColor,
      }}
      className={`group relative rounded-2xl border shadow-md hover:shadow-xl transition-all duration-200 flex flex-col overflow-hidden cursor-pointer hover:-translate-y-0.5 ${
        isDragging ? 'opacity-45 scale-[0.98]' : ''
      } ${isDropTarget ? 'ring-2 ring-[var(--accent)]/60' : ''}`}
    >
      {/* Top sticky-note accent bar */}
      <div
        className="h-1.5 w-full shrink-0"
        style={{
          backgroundColor:
            notice.priority === 'CRITICAL'
              ? '#ff4466'
              : categoryObj?.color || colorStyle.accentColor,
        }}
      />

      <div className="p-4 flex-1 flex flex-col gap-2.5 min-w-0">
        {/* Card Header: Category, Priority, Pin & Drag */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border"
              style={{
                borderColor: `${categoryObj?.color || '#00d4aa'}50`,
                backgroundColor: `${categoryObj?.color || '#00d4aa'}1a`,
                color: categoryObj?.color || 'var(--accent)',
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: categoryObj?.color || '#00d4aa' }}
              />
              {categoryObj?.name || notice.category || 'General'}
            </span>

            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${priorityInfo.badgeClass}`}
            >
              {priorityInfo.label}
            </span>

            {notice.important && (
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--warning)]/15 text-[var(--warning)] border border-[var(--warning)]/35"
                title="Marked as Important"
              >
                <Star size={10} className="fill-current" /> IMP
              </span>
            )}
          </div>

          <div
            className="flex items-center gap-1 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            {notice.pinned && !isTrashed && (
              <button
                type="button"
                onClick={() => onTogglePin(notice)}
                title="Pinned — click to unpin"
                className="p-1 rounded-md bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/35 hover:bg-[var(--accent)]/25 transition-colors"
              >
                <Pin size={12} className="fill-current" />
              </button>
            )}

            {canDrag && !isTrashed && (
              <span
                title="Drag card to reorder"
                className="p-1 rounded text-[var(--text-dim)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing opacity-60 group-hover:opacity-100"
              >
                <GripVertical size={13} />
              </span>
            )}
          </div>
        </div>

        {/* Title */}
        <h3
          className="font-bold text-[15px] text-[var(--text-primary)] leading-snug line-clamp-2 group-hover:text-[var(--accent)] transition-colors"
          style={primaryTextStyle}
        >
          {notice.title}
        </h3>

        {/* First image thumbnail preview (if image attached) */}
        {firstImage && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onPreviewAttachment(firstImage);
            }}
            className="relative h-28 w-full rounded-xl overflow-hidden border border-[var(--border)] bg-black/20"
            title={`Preview ${firstImage.name}`}
          >
            <img
              src={resolveAssetUrl(firstImage.url)}
              alt={firstImage.name}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
          </div>
        )}

        {/* Content preview */}
        {previewText ? (
          <p
            className="text-xs text-[var(--text-muted)] leading-relaxed line-clamp-4 whitespace-pre-line flex-1"
            style={mutedTextStyle}
          >
            {previewText}
          </p>
        ) : (
          <p className="text-xs text-[var(--text-dim)] italic flex-1">
            Click to view or add details...
          </p>
        )}

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-black/15 border border-[var(--border)] text-[var(--text-muted)]"
                style={mutedTextStyle}
              >
                #{tag}
              </span>
            ))}
            {tags.length > 3 && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono text-[var(--text-dim)]">
                +{tags.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Reminder Badge & Quick Controls */}
        {notice.reminderAt && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono ${
              remState === 'OVERDUE'
                ? 'bg-[var(--danger)]/15 border-[var(--danger)]/40 text-[var(--danger)]'
                : remState === 'DUE_SOON'
                ? 'bg-[var(--warning)]/15 border-[var(--warning)]/40 text-[var(--warning)]'
                : remState === 'COMPLETED'
                ? 'bg-[var(--accent)]/12 border-[var(--accent)]/35 text-[var(--accent)]'
                : remState === 'DISMISSED'
                ? 'bg-[var(--surface-3)]/70 border-[var(--border)] text-[var(--text-dim)] line-through'
                : 'bg-[var(--surface-2)]/80 border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
              <Bell size={11} className="shrink-0" />
              <span className="truncate">{formatDateTimeLabel(notice.reminderAt)}</span>
            </span>

            {!isTrashed && (remState === 'OVERDUE' || remState === 'DUE_SOON' || remState === 'UPCOMING') && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onReminderAction(notice.id, 'COMPLETE')}
                  title="Mark reminder completed"
                  className="p-0.5 rounded hover:bg-black/20"
                >
                  <Check size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => onReminderAction(notice.id, 'DISMISS')}
                  title="Dismiss reminder"
                  className="p-0.5 rounded hover:bg-black/20"
                >
                  <XCircle size={12} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Meta & Quick Action Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="px-4 py-2.5 border-t border-[var(--border)]/70 bg-black/15 flex items-center justify-between gap-2"
      >
        <div
          className="flex items-center gap-2 text-[10px] font-mono text-[var(--text-dim)] min-w-0"
          style={mutedTextStyle}
        >
          <span className="inline-flex items-center gap-1 shrink-0" title={`Created ${formatDateTimeLabel(notice.createdAt)}`}>
            <Calendar size={11} />
            {formatDateDDMMYYYY(notice.createdAt)}
          </span>
          {attachments.length > 0 && (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-2)]/80 border border-[var(--border)] text-[var(--text-muted)]"
              title={`${attachments.length} attachment${attachments.length > 1 ? 's' : ''}`}
            >
              <Paperclip size={10} /> {attachments.length}
            </span>
          )}
          {expired && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--danger)]/15 text-[var(--danger)] font-bold">
              EXP
            </span>
          )}
        </div>

        {/* Actions */}
        {isTrashed ? (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onRestore?.(notice)}
              title="Restore notice"
              className="px-2 py-1 rounded text-[11px] font-semibold bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)] hover:text-black flex items-center gap-1"
            >
              <RotateCcw size={12} /> Restore
            </button>
            <button
              type="button"
              onClick={() => onPermanentDelete?.(notice)}
              title="Delete permanently"
              className="p-1.5 rounded hover:bg-[var(--danger)]/20 text-[var(--text-muted)] hover:text-[var(--danger)]"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-0.5 shrink-0">
            <WorkingToggle entityType="NOTICE" entityId={notice.id} variant="icon" />
            <button
              type="button"
              onClick={() => onToggleImportant(notice)}
              title={notice.important ? 'Unmark Important' : 'Mark Important'}
              className={`p-1.5 rounded transition-colors ${
                notice.important
                  ? 'text-[var(--warning)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--warning)]'
              } hover:bg-[var(--surface-3)]`}
            >
              <Star size={13} className={notice.important ? 'fill-current' : ''} />
            </button>
            <button
              type="button"
              onClick={() => onTogglePin(notice)}
              title={notice.pinned ? 'Unpin notice' : 'Pin notice'}
              className={`p-1.5 rounded transition-colors ${
                notice.pinned
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--accent)]'
              } hover:bg-[var(--surface-3)]`}
            >
              {notice.pinned ? <PinOff size={13} /> : <Pin size={13} />}
            </button>
            <button
              type="button"
              onClick={() => onCopy(notice)}
              title="Copy content"
              className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)]"
            >
              <Copy size={13} />
            </button>
            <button
              type="button"
              onClick={() => onDuplicate(notice)}
              title="Duplicate notice"
              className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)]"
            >
              <Layers size={13} />
            </button>
            <button
              type="button"
              onClick={() => onEdit(notice)}
              title="Edit notice"
              className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-3)]"
            >
              <Edit2 size={13} />
            </button>
            <button
              type="button"
              onClick={() => onToggleArchive(notice)}
              title={notice.archived ? 'Restore from Archive' : 'Archive notice'}
              className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--warning)] hover:bg-[var(--surface-3)]"
            >
              {notice.archived ? <RotateCcw size={13} /> : <FolderArchive size={13} />}
            </button>
            <button
              type="button"
              onClick={() => onSoftDelete(notice)}
              title="Move to Trash"
              className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger)]/15"
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

export function NoticeListRow(props: NoticeCardProps) {
  const {
    notice,
    categories,
    isLightTheme,
    canDrag,
    isDragging,
    isDropTarget,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onOpen,
    onEdit,
    onDuplicate,
    onCopy,
    onTogglePin,
    onToggleImportant,
    onToggleArchive,
    onSoftDelete,
    onRestore,
    onPermanentDelete,
    onReminderAction,
  } = props;

  const {
    categoryObj,
    priorityInfo,
    colorStyle,
    remState,
    previewText,
    attachments,
    tags,
    isTrashed,
  } = useNoticeCardMeta(notice, categories, isLightTheme);

  return (
    <div
      draggable={canDrag && !isTrashed}
      onDragStart={(e) => {
        if (!canDrag || isTrashed) return;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', notice.id);
        onDragStart?.(notice.id);
      }}
      onDragOver={(e) => {
        if (!canDrag || isTrashed) return;
        e.preventDefault();
        onDragOver?.(e, notice.id);
      }}
      onDrop={(e) => {
        if (!canDrag || isTrashed) return;
        e.preventDefault();
        onDrop?.(notice.id);
      }}
      onDragEnd={onDragEnd}
      onClick={() => onOpen(notice)}
      style={{
        backgroundColor: colorStyle.backgroundColor,
        borderColor: isDropTarget ? 'var(--accent)' : colorStyle.borderColor,
      }}
      className={`group rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:shadow-lg transition-all ${
        isDragging ? 'opacity-45' : ''
      } ${isDropTarget ? 'ring-2 ring-[var(--accent)]/60' : ''}`}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
        {canDrag && !isTrashed && (
          <span
            onClick={(e) => e.stopPropagation()}
            className="p-1 text-[var(--text-dim)] cursor-grab active:cursor-grabbing shrink-0"
            title="Drag to reorder"
          >
            <GripVertical size={15} />
          </span>
        )}

        <div
          className="w-1.5 self-stretch rounded-full shrink-0"
          style={{ backgroundColor: categoryObj?.color || colorStyle.accentColor }}
        />

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {notice.pinned && <Pin size={13} className="text-[var(--accent)] fill-current shrink-0" />}
            {notice.important && (
              <Star size={13} className="text-[var(--warning)] fill-current shrink-0" />
            )}
            <span className="font-bold text-sm text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
              {notice.title}
            </span>
            <span
              className="px-2 py-0.5 rounded-full text-[10px] font-semibold border"
              style={{
                borderColor: `${categoryObj?.color || '#00d4aa'}50`,
                backgroundColor: `${categoryObj?.color || '#00d4aa'}18`,
                color: categoryObj?.color || 'var(--accent)',
              }}
            >
              {categoryObj?.name || notice.category || 'General'}
            </span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${priorityInfo.badgeClass}`}>
              {priorityInfo.label}
            </span>
            {notice.archived && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-[var(--surface-3)] text-[var(--text-muted)]">
                <Archive size={10} /> Archived
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
            {previewText && <span className="truncate max-w-md">{previewText}</span>}
            {tags.slice(0, 3).map((t) => (
              <span key={t} className="font-mono text-[10px] text-[var(--text-dim)]">
                #{t}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-wrap items-center gap-2 shrink-0 justify-end"
      >
        {notice.reminderAt && (
          <span
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono border ${
              remState === 'OVERDUE'
                ? 'bg-[var(--danger)]/15 border-[var(--danger)]/40 text-[var(--danger)]'
                : remState === 'DUE_SOON'
                ? 'bg-[var(--warning)]/15 border-[var(--warning)]/40 text-[var(--warning)]'
                : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            <Bell size={11} />
            {formatDateTimeLabel(notice.reminderAt)}
            {!isTrashed && (remState === 'OVERDUE' || remState === 'DUE_SOON' || remState === 'UPCOMING') && (
              <button
                type="button"
                onClick={() => onReminderAction(notice.id, 'COMPLETE')}
                className="ml-1 hover:text-[var(--accent)]"
                title="Mark reminder completed"
              >
                <Check size={12} />
              </button>
            )}
          </span>
        )}

        {attachments.length > 0 && (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--text-muted)] px-2 py-1 rounded bg-[var(--surface-2)] border border-[var(--border)]">
            <Paperclip size={11} /> {attachments.length}
          </span>
        )}

        <span className="text-[11px] font-mono text-[var(--text-dim)] hidden md:inline">
          {formatDateDDMMYYYY(notice.createdAt)}
        </span>

        {isTrashed ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onRestore?.(notice)}
              className="px-2.5 py-1 rounded-md text-xs font-bold bg-[var(--accent)] text-black hover:brightness-110"
            >
              Restore
            </button>
            <button
              type="button"
              onClick={() => onPermanentDelete?.(notice)}
              className="p-1.5 rounded hover:bg-[var(--danger)]/20 text-[var(--danger)]"
              title="Delete Forever"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-0.5">
            <WorkingToggle entityType="NOTICE" entityId={notice.id} variant="icon" />
            <button
              type="button"
              onClick={() => onToggleImportant(notice)}
              className={`p-1.5 rounded hover:bg-[var(--surface-3)] ${
                notice.important ? 'text-[var(--warning)]' : 'text-[var(--text-muted)]'
              }`}
              title="Important"
            >
              <Star size={14} className={notice.important ? 'fill-current' : ''} />
            </button>
            <button
              type="button"
              onClick={() => onTogglePin(notice)}
              className={`p-1.5 rounded hover:bg-[var(--surface-3)] ${
                notice.pinned ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
              title={notice.pinned ? 'Unpin' : 'Pin'}
            >
              {notice.pinned ? <PinOff size={14} /> : <Pin size={14} />}
            </button>
            <button
              type="button"
              onClick={() => onCopy(notice)}
              className="p-1.5 rounded hover:bg-[var(--surface-3)] text-[var(--text-muted)]"
              title="Copy content"
            >
              <Copy size={14} />
            </button>
            <button
              type="button"
              onClick={() => onDuplicate(notice)}
              className="p-1.5 rounded hover:bg-[var(--surface-3)] text-[var(--text-muted)]"
              title="Duplicate"
            >
              <Layers size={14} />
            </button>
            <button
              type="button"
              onClick={() => onEdit(notice)}
              className="p-1.5 rounded hover:bg-[var(--surface-3)] text-[var(--text-muted)] hover:text-[var(--accent)]"
              title="Edit"
            >
              <Edit2 size={14} />
            </button>
            <button
              type="button"
              onClick={() => onToggleArchive(notice)}
              className="p-1.5 rounded hover:bg-[var(--surface-3)] text-[var(--text-muted)] hover:text-[var(--warning)]"
              title={notice.archived ? 'Restore' : 'Archive'}
            >
              {notice.archived ? <RotateCcw size={14} /> : <FolderArchive size={14} />}
            </button>
            <button
              type="button"
              onClick={() => onSoftDelete(notice)}
              className="p-1.5 rounded hover:bg-[var(--danger)]/20 text-[var(--text-muted)] hover:text-[var(--danger)]"
              title="Delete"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
