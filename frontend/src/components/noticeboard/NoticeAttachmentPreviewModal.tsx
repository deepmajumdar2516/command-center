import React from 'react';
import { X, ExternalLink, Download, FileText, Image as ImageIcon } from 'lucide-react';
import {
  formatFileSize,
  resolveAssetUrl,
  type NoticeAttachment,
} from '../../utils/noticeboard';

interface NoticeAttachmentPreviewModalProps {
  attachment: NoticeAttachment | null;
  onClose: () => void;
}

export function isImageAttachment(att: NoticeAttachment): boolean {
  if (att.mimeType?.startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(att.url || att.name);
}

export function isPdfAttachment(att: NoticeAttachment): boolean {
  if (att.mimeType === 'application/pdf') return true;
  return /\.pdf(\?.*)?$/i.test(att.url || att.name);
}

export function NoticeAttachmentPreviewModal({
  attachment,
  onClose,
}: NoticeAttachmentPreviewModalProps) {
  if (!attachment) return null;

  const fullUrl = resolveAssetUrl(attachment.url);
  const isImage = isImageAttachment(attachment);
  const isPdf = isPdfAttachment(attachment);

  return (
    <div
      className="fixed inset-0 z-[105] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-[var(--surface)] border border-[var(--border-strong)] rounded-xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border)] bg-[var(--surface-2)]">
          <div className="flex items-center gap-2.5 min-w-0">
            {isImage ? (
              <ImageIcon size={18} className="text-[var(--accent)] shrink-0" />
            ) : (
              <FileText size={18} className="text-[var(--info)] shrink-0" />
            )}
            <div className="min-w-0">
              <div className="font-bold text-sm text-[var(--text-primary)] truncate">
                {attachment.name}
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)]">
                {attachment.kind === 'url' ? attachment.url : attachment.mimeType || 'File'}
                {attachment.size ? ` · ${formatFileSize(attachment.size)}` : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={fullUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--surface-3)] text-[var(--text-primary)] border border-[var(--border)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
            >
              <ExternalLink size={13} /> Open
            </a>
            {attachment.kind === 'file' && (
              <a
                href={fullUrl}
                download={attachment.name}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--accent)] text-black hover:brightness-110 transition-all"
              >
                <Download size={13} /> Download
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-[300px] overflow-auto bg-[var(--background)]/70 flex items-center justify-center p-4">
          {isImage ? (
            <img
              src={fullUrl}
              alt={attachment.name}
              className="max-w-full max-h-[72vh] object-contain rounded-lg border border-[var(--border)] shadow-lg"
            />
          ) : isPdf ? (
            <iframe
              src={fullUrl}
              title={attachment.name}
              className="w-full h-[72vh] rounded-lg border border-[var(--border)] bg-white"
            />
          ) : (
            <div className="text-center max-w-md py-12 px-6 bg-[var(--surface)] border border-[var(--border)] rounded-xl space-y-3">
              <FileText size={40} className="mx-auto text-[var(--info)]" />
              <div className="font-bold text-[var(--text-primary)]">{attachment.name}</div>
              <p className="text-xs text-[var(--text-muted)]">
                Inline preview is available for images and PDFs. Open or download this{' '}
                {attachment.kind === 'url' ? 'resource link' : 'document'} in a new tab.
              </p>
              <a
                href={fullUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-[var(--accent)] text-black hover:brightness-110"
              >
                <ExternalLink size={14} /> Open Attachment
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
