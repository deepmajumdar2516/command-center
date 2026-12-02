import React from 'react';
import {
  Archive,
  Bell,
  Calendar,
  Check,
  Clock,
  Copy,
  Edit2,
  ExternalLink,
  FileText,
  FolderArchive,
  Layers,
  Link2,
  Paperclip,
  Pin,
  PinOff,
  RotateCcw,
  Star,
  Tag,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { formatDateDDMMYYYY } from '../../utils/dateFormat';
import { WorkingToggle } from '../WorkingToggle';
import {
  formatDateTimeLabel,
  formatFileSize,
  getCardColorStyle,
  getNoticeReminderState,
  isNoticeExpired,
  markdownToHtml,
  PRIORITY_CONFIG,
  resolveAssetUrl,
  type NoticeAttachment,
  type NoticeCategory,
  type NoticeItem,
} from '../../utils/noticeboard';
import { isImageAttachment } from './NoticeAttachmentPreviewModal';

interface NoticeDetailModalProps {
  notice: NoticeItem | null;
  categories: NoticeCategory[];
  isLightTheme: boolean;
  onClose: () => void;
  onEdit: (notice: NoticeItem) => void;
  onDuplicate: (notice: NoticeItem) => void;
  onCopy: (notice: NoticeItem) => void;
  onTogglePin: (notice: NoticeItem) => void;
  onToggleImportant: (notice: NoticeItem) => void;
  onToggleArchive: (notice: NoticeItem) => void;
  onSoftDelete: (notice: NoticeItem) => void;
  onRestore: (notice: NoticeItem) => void;
  onPermanentDelete: (notice: NoticeItem) => void;
  onReminderAction: (noticeId: string, action: 'COMPLETE' | 'DISMISS' | 'RESET') => void;
  onPreviewAttachment: (att: NoticeAttachment) => void;
}

export function NoticeDetailModal({
  notice,
  categories,
  isLightTheme,
  onClose,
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
}: NoticeDetailModalProps) {
  if (!notice) return null;

  const isTrashed = Boolean(notice.deletedAt);
  const categoryObj =
    categories.find((c) => c.id === notice.categoryId) ||
    categories.find((c) => c.name.toLowerCase() === (notice.category || '').toLowerCase());
  const priorityInfo = PRIORITY_CONFIG[notice.priority] || PRIORITY_CONFIG.MEDIUM;
  const colorStyle = getCardColorStyle(notice.color, isLightTheme);
  const remState = getNoticeReminderState(notice);
  const expired = isNoticeExpired(notice);

  const renderedContentHtml =
    notice.contentFormat === 'MARKDOWN'
      ? markdownToHtml(notice.content)
      : notice.content || '';

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: colorStyle.borderColor,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top colored accent bar */}
        <div className="h-1.5 w-full" style={{ backgroundColor: colorStyle.accentColor }} />

        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border)] bg-[var(--surface-2)]/70 flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border"
                style={{
                  borderColor: `${categoryObj?.color || '#00d4aa'}55`,
                  backgroundColor: `${categoryObj?.color || '#00d4aa'}18`,
                  color: categoryObj?.color || 'var(--accent)',
                }}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: categoryObj?.color || '#00d4aa' }}
                />
                {categoryObj?.name || notice.category || 'General'}
              </span>

              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold font-mono border ${priorityInfo.badgeClass}`}
              >
                {priorityInfo.label}
              </span>

              {notice.pinned && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/35">
                  <Pin size={11} /> PINNED
                </span>
              )}

              {notice.important && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-[var(--warning)]/15 text-[var(--warning)] border border-[var(--warning)]/35">
                  <Star size={11} className="fill-current" /> IMPORTANT
                </span>
              )}

              {notice.archived && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-[var(--surface-3)] text-[var(--text-muted)] border border-[var(--border)]">
                  <Archive size={11} /> ARCHIVED
                </span>
              )}

              {expired && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-[var(--danger)]/15 text-[var(--danger)] border border-[var(--danger)]/35">
                  EXPIRED
                </span>
              )}
            </div>

            <h2 className="text-xl font-bold text-[var(--text-primary)] leading-snug">
              {notice.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] transition-colors shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Reminder Alert Box */}
          {notice.reminderAt && (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border ${
                remState === 'OVERDUE'
                  ? 'bg-[var(--danger)]/10 border-[var(--danger)]/40 text-[var(--danger)]'
                  : remState === 'DUE_SOON'
                  ? 'bg-[var(--warning)]/10 border-[var(--warning)]/40 text-[var(--warning)]'
                  : remState === 'COMPLETED'
                  ? 'bg-[var(--accent)]/10 border-[var(--accent)]/40 text-[var(--accent)]'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-primary)]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Bell size={16} />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider">
                    Reminder · {remState.replace('_', ' ')}
                  </div>
                  <div className="text-xs font-mono opacity-90">
                    {formatDateTimeLabel(notice.reminderAt)}
                  </div>
                </div>
              </div>

              {!isTrashed && (
                <div className="flex items-center gap-2">
                  {remState !== 'COMPLETED' && remState !== 'DISMISSED' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onReminderAction(notice.id, 'COMPLETE')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-[var(--accent)] text-black hover:brightness-110"
                      >
                        <Check size={12} /> Complete
                      </button>
                      <button
                        type="button"
                        onClick={() => onReminderAction(notice.id, 'DISMISS')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <XCircle size={12} /> Dismiss
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onReminderAction(notice.id, 'RESET')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)]"
                    >
                      <RotateCcw size={12} /> Reopen Reminder
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Description */}
          {notice.description && (
            <div className="text-sm text-[var(--text-muted)] bg-[var(--surface-2)]/70 border border-[var(--border)] rounded-xl p-3.5">
              {notice.description}
            </div>
          )}

          {/* Formatted Content */}
          {renderedContentHtml ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/35 p-5">
              <div
                className="tiptap ProseMirror !min-h-0 text-sm"
                dangerouslySetInnerHTML={{ __html: renderedContentHtml }}
              />
            </div>
          ) : (
            !notice.description && (
              <div className="text-sm text-[var(--text-dim)] italic">No additional content.</div>
            )
          )}

          {/* Tags */}
          {Array.isArray(notice.tags) && notice.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag size={13} className="text-[var(--text-dim)] mr-1" />
              {notice.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-muted)]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Attachments */}
          {Array.isArray(notice.attachments) && notice.attachments.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Paperclip size={13} /> Attachments ({notice.attachments.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {notice.attachments.map((att) => {
                  const isImg = isImageAttachment(att);
                  return (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => onPreviewAttachment(att)}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--accent)] transition-all text-left group"
                    >
                      {isImg ? (
                        <img
                          src={resolveAssetUrl(att.url)}
                          alt={att.name}
                          className="w-11 h-11 rounded-lg object-cover border border-[var(--border)] shrink-0"
                        />
                      ) : att.kind === 'url' ? (
                        <div className="w-11 h-11 rounded-lg bg-[var(--info)]/10 text-[var(--info)] flex items-center justify-center shrink-0">
                          <Link2 size={18} />
                        </div>
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center shrink-0">
                          <FileText size={18} />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--accent)]">
                          {att.name}
                        </div>
                        <div className="text-[10px] font-mono text-[var(--text-dim)] truncate">
                          {att.kind === 'url' ? att.url : formatFileSize(att.size) || 'Preview file'}
                        </div>
                      </div>
                      <ExternalLink size={14} className="text-[var(--text-dim)] group-hover:text-[var(--accent)] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Timestamps Footer */}
          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-[var(--text-dim)] pt-3 border-t border-[var(--border)]">
            <span className="inline-flex items-center gap-1">
              <Calendar size={12} /> Created: {formatDateTimeLabel(notice.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock size={12} /> Updated: {formatDateTimeLabel(notice.updatedAt)}
            </span>
            {notice.expiresAt && (
              <span className={expired ? 'text-[var(--danger)]' : ''}>
                Expires: {formatDateDDMMYYYY(notice.expiresAt)}
              </span>
            )}
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="px-6 py-3.5 border-t border-[var(--border)] bg-[var(--surface-2)]/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {!isTrashed && <WorkingToggle entityType="NOTICE" entityId={notice.id} variant="compact" />}
            <button
              type="button"
              onClick={() => onCopy(notice)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text-primary)]"
            >
              <Copy size={13} /> Copy Content
            </button>
            {!isTrashed && (
              <button
                type="button"
                onClick={() => onDuplicate(notice)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text-primary)]"
              >
                <Layers size={13} /> Duplicate
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isTrashed ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onRestore(notice);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[var(--accent)] text-black hover:brightness-110"
                >
                  <RotateCcw size={13} /> Restore Notice
                </button>
                <button
                  type="button"
                  onClick={() => onPermanentDelete(notice)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[var(--danger)]/15 border border-[var(--danger)]/40 text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white"
                >
                  <Trash2 size={13} /> Delete Forever
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onTogglePin(notice)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text-primary)]"
                >
                  {notice.pinned ? <PinOff size={13} /> : <Pin size={13} />}
                  {notice.pinned ? 'Unpin' : 'Pin'}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleImportant(notice)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--warning)] text-[var(--text-primary)]"
                >
                  <Star size={13} className={notice.important ? 'fill-[var(--warning)] text-[var(--warning)]' : ''} />
                  {notice.important ? 'Unmark' : 'Important'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleArchive(notice);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text-primary)]"
                >
                  <FolderArchive size={13} />
                  {notice.archived ? 'Restore' : 'Archive'}
                </button>
                <button
                  type="button"
                  onClick={() => onSoftDelete(notice)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white"
                >
                  <Trash2 size={13} /> Trash
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(notice);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-[var(--accent)] text-black hover:brightness-110"
                >
                  <Edit2 size={13} /> Edit
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
