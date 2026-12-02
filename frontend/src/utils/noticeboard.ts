import { BASE_URL } from '../services/api';
import { formatDateDDMMYYYY } from './dateFormat';

export type NoticePriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type NoticeContentFormat = 'RICHTEXT' | 'MARKDOWN';
export type NoticeReminderStatus = 'NONE' | 'PENDING' | 'COMPLETED' | 'DISMISSED';
export type NoticeScopeTab = 'BOARD' | 'RECENT_UPDATED' | 'RECENT_VIEWED' | 'ARCHIVED' | 'TRASH';
export type NoticeViewMode = 'GRID' | 'LIST' | 'CALENDAR';
export type NoticeSortOption =
  | 'CUSTOM'
  | 'NEWEST'
  | 'OLDEST'
  | 'UPDATED'
  | 'PRIORITY'
  | 'REMINDER'
  | 'ALPHA';
export type NoticePinFilter = 'ALL' | 'PINNED' | 'UNPINNED';
export type NoticeStatusFilter =
  | 'ACTIVE'
  | 'ARCHIVED'
  | 'ALL'
  | 'WITH_REMINDERS'
  | 'OVERDUE'
  | 'UPCOMING'
  | 'IMPORTANT'
  | 'EXPIRED';

export interface NoticeAttachment {
  id: string;
  kind: 'file' | 'url';
  name: string;
  url: string;
  mimeType?: string;
  size?: number;
  createdAt?: string;
}

export interface NoticeCategory {
  id: string;
  name: string;
  color: string;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  description?: string | null;
  content?: string | null;
  contentFormat: NoticeContentFormat;
  categoryId?: string | null;
  category: string;
  priority: NoticePriority;
  important: boolean;
  color: string;
  tags: string[];
  attachments: NoticeAttachment[];
  pinned: boolean;
  pinOrder: number;
  sortOrder: number;
  reminderAt?: string | null;
  reminderStatus: NoticeReminderStatus;
  reminderNotifiedAt?: string | null;
  expiresAt?: string | null;
  archived: boolean;
  lastViewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export const PRIORITY_CONFIG: Record<
  NoticePriority,
  { label: string; badgeClass: string; dotColor: string; weight: number }
> = {
  CRITICAL: {
    label: 'Critical',
    badgeClass: 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/40',
    dotColor: '#ff4466',
    weight: 4,
  },
  HIGH: {
    label: 'High',
    badgeClass: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/40',
    dotColor: '#ffaa00',
    weight: 3,
  },
  MEDIUM: {
    label: 'Medium',
    badgeClass: 'bg-[var(--info)]/15 text-[var(--info)] border-[var(--info)]/35',
    dotColor: '#4488ff',
    weight: 2,
  },
  LOW: {
    label: 'Low',
    badgeClass: 'bg-[var(--surface-3)] text-[var(--text-muted)] border-[var(--border)]',
    dotColor: '#8888a0',
    weight: 1,
  },
};

export interface StickyColorPreset {
  key: string;
  label: string;
  swatch: string;
  accent: string;
  darkBg: string;
  darkBorder: string;
  lightBg: string;
  lightBorder: string;
}

export const STICKY_COLOR_PRESETS: StickyColorPreset[] = [
  {
    key: 'default',
    label: 'Default',
    swatch: '#2a2a3a',
    accent: '#00d4aa',
    darkBg: 'var(--surface)',
    darkBorder: 'var(--border)',
    lightBg: '#ffffff',
    lightBorder: '#d5dce6',
  },
  {
    key: 'amber',
    label: 'Sticky Gold',
    swatch: '#f59e0b',
    accent: '#f59e0b',
    darkBg: '#231c0f',
    darkBorder: '#6e5018',
    lightBg: '#fef3c7',
    lightBorder: '#f59e0b',
  },
  {
    key: 'emerald',
    label: 'Mint Emerald',
    swatch: '#10b981',
    accent: '#10b981',
    darkBg: '#0d221c',
    darkBorder: '#16604d',
    lightBg: '#d1fae5',
    lightBorder: '#10b981',
  },
  {
    key: 'sky',
    label: 'Ocean Sky',
    swatch: '#38bdf8',
    accent: '#38bdf8',
    darkBg: '#0f1e2c',
    darkBorder: '#1d4f79',
    lightBg: '#e0f2fe',
    lightBorder: '#38bdf8',
  },
  {
    key: 'rose',
    label: 'Coral Rose',
    swatch: '#fb7185',
    accent: '#fb7185',
    darkBg: '#27121a',
    darkBorder: '#792542',
    lightBg: '#ffe4e6',
    lightBorder: '#fb7185',
  },
  {
    key: 'purple',
    label: 'Violet Note',
    swatch: '#a78bfa',
    accent: '#a78bfa',
    darkBg: '#1c142b',
    darkBorder: '#533587',
    lightBg: '#ede9fe',
    lightBorder: '#a78bfa',
  },
  {
    key: 'orange',
    label: 'Sunset Orange',
    swatch: '#fb923c',
    accent: '#fb923c',
    darkBg: '#26170f',
    darkBorder: '#7a3f1a',
    lightBg: '#ffedd5',
    lightBorder: '#fb923c',
  },
  {
    key: 'slate',
    label: 'Blueprint Slate',
    swatch: '#64748b',
    accent: '#94a3b8',
    darkBg: '#161b26',
    darkBorder: '#3b4861',
    lightBg: '#e2e8f0',
    lightBorder: '#64748b',
  },
];

function getHexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 0;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getCardColorStyle(
  colorValue: string | undefined | null,
  isLightTheme: boolean
): {
  backgroundColor: string;
  borderColor: string;
  accentColor: string;
  textColor?: string;
  mutedColor?: string;
  isCustomHex: boolean;
} {
  const key = (colorValue || 'default').trim();
  const preset = STICKY_COLOR_PRESETS.find((p) => p.key === key);
  if (preset) {
    return {
      backgroundColor: isLightTheme ? preset.lightBg : preset.darkBg,
      borderColor: isLightTheme ? preset.lightBorder : preset.darkBorder,
      accentColor: preset.accent,
      isCustomHex: false,
    };
  }

  if (key.startsWith('#')) {
    const lum = getHexLuminance(key);
    const brightBg = lum > 0.52;
    return {
      backgroundColor: key,
      borderColor: brightBg ? 'rgba(15, 23, 42, 0.22)' : 'rgba(255, 255, 255, 0.16)',
      accentColor: brightBg ? '#0f172a' : '#00d4aa',
      textColor: brightBg ? '#0f172a' : '#f1f5f9',
      mutedColor: brightBg ? '#334155' : '#94a3b8',
      isCustomHex: true,
    };
  }

  return getCardColorStyle('default', isLightTheme);
}

export function resolveAssetUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${parseFloat((bytes / Math.pow(1024, idx)).toFixed(1))} ${units[idx]}`;
}

export function stripHtml(html?: string | null): string {
  if (!html) return '';
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|blockquote|pre)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function stripMarkdown(md?: string | null): string {
  if (!md) return '';
  return md
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```/g, '').trim())
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/(\*\*|__|\*|_|~~)/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function getNoticePreviewText(notice: Partial<NoticeItem>): string {
  if (notice.description && notice.description.trim()) {
    return notice.description.trim();
  }
  if (notice.contentFormat === 'MARKDOWN') {
    return stripMarkdown(notice.content);
  }
  return stripHtml(notice.content);
}

export function getNoticePlainCopyText(notice: NoticeItem): string {
  const body =
    notice.contentFormat === 'MARKDOWN'
      ? notice.content || ''
      : stripHtml(notice.content || '');
  const parts = [
    notice.title,
    notice.description ? notice.description.trim() : '',
    body.trim(),
  ].filter(Boolean);
  return parts.join('\n\n');
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInlineMarkdown(escaped: string): string {
  return escaped
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}

/**
 * Safe lightweight Markdown-to-HTML renderer without external dependencies.
 */
export function markdownToHtml(md?: string | null): string {
  if (!md || !md.trim()) return '';

  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const htmlChunks: string[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];
  let listMode: 'ul' | 'ol' | null = null;

  const closeList = () => {
    if (listMode) {
      htmlChunks.push(listMode === 'ul' ? '</ul>' : '</ol>');
      listMode = null;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('```')) {
      closeList();
      if (inCodeBlock) {
        htmlChunks.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        codeLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      continue;
    }

    if (!trimmed) {
      closeList();
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      closeList();
      htmlChunks.push('<hr />');
      continue;
    }

    const headingMatch = rawLine.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      closeList();
      const level = headingMatch[1].length;
      htmlChunks.push(`<h${level}>${formatInlineMarkdown(escapeHtml(headingMatch[2]))}</h${level}>`);
      continue;
    }

    const quoteMatch = rawLine.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      closeList();
      htmlChunks.push(`<blockquote>${formatInlineMarkdown(escapeHtml(quoteMatch[1]))}</blockquote>`);
      continue;
    }

    const taskMatch = rawLine.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.+)$/);
    if (taskMatch) {
      if (listMode !== 'ul') {
        closeList();
        listMode = 'ul';
        htmlChunks.push('<ul>');
      }
      const checked = taskMatch[1].toLowerCase() === 'x';
      htmlChunks.push(
        `<li style="list-style:none;margin-left:-1.25rem;"><span style="opacity:0.8;margin-right:0.4rem;">${
          checked ? '☑' : '☐'
        }</span>${formatInlineMarkdown(escapeHtml(taskMatch[2]))}</li>`
      );
      continue;
    }

    const ulMatch = rawLine.match(/^\s*[-*+]\s+(.+)$/);
    if (ulMatch) {
      if (listMode !== 'ul') {
        closeList();
        listMode = 'ul';
        htmlChunks.push('<ul>');
      }
      htmlChunks.push(`<li>${formatInlineMarkdown(escapeHtml(ulMatch[1]))}</li>`);
      continue;
    }

    const olMatch = rawLine.match(/^\s*\d+\.\s+(.+)$/);
    if (olMatch) {
      if (listMode !== 'ol') {
        closeList();
        listMode = 'ol';
        htmlChunks.push('<ol>');
      }
      htmlChunks.push(`<li>${formatInlineMarkdown(escapeHtml(olMatch[1]))}</li>`);
      continue;
    }

    closeList();
    htmlChunks.push(`<p>${formatInlineMarkdown(escapeHtml(rawLine))}</p>`);
  }

  if (inCodeBlock && codeLines.length > 0) {
    htmlChunks.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }
  closeList();
  return htmlChunks.join('\n');
}

export type DerivedReminderState =
  | 'NONE'
  | 'OVERDUE'
  | 'DUE_SOON'
  | 'UPCOMING'
  | 'COMPLETED'
  | 'DISMISSED';

export function getNoticeReminderState(
  notice: Partial<NoticeItem>,
  nowMs = Date.now()
): DerivedReminderState {
  if (!notice.reminderAt) return 'NONE';
  if (notice.reminderStatus === 'COMPLETED') return 'COMPLETED';
  if (notice.reminderStatus === 'DISMISSED') return 'DISMISSED';

  const ts = new Date(notice.reminderAt).getTime();
  if (Number.isNaN(ts)) return 'NONE';
  if (ts <= nowMs) return 'OVERDUE';
  if (ts - nowMs <= 24 * 60 * 60 * 1000) return 'DUE_SOON';
  return 'UPCOMING';
}

export function isNoticeExpired(notice: Partial<NoticeItem>, nowMs = Date.now()): boolean {
  if (!notice.expiresAt) return false;
  const ts = new Date(notice.expiresAt).getTime();
  if (Number.isNaN(ts)) return false;
  return ts < nowMs;
}

export function formatDateTimeLabel(value?: string | Date | null): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const dStr = formatDateDDMMYYYY(date);
  const tStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${dStr} · ${tStr}`;
}

export function toTimeInputValue(value?: string | Date | null): string {
  if (!value) return '09:00';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '09:00';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function combineLocalDateAndTime(isoDate: string, timeStr: string): string | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const [hhRaw, mmRaw] = (timeStr || '09:00').split(':').map(Number);
  const hh = Number.isFinite(hhRaw) ? hhRaw : 9;
  const mm = Number.isFinite(mmRaw) ? mmRaw : 0;
  return new Date(y, m - 1, d, hh, mm, 0).toISOString();
}

export function exportNoticesToJson(notices: NoticeItem[], categories: NoticeCategory[]) {
  const payload = {
    exportedAt: new Date().toISOString(),
    source: 'DEEP // Command Center - Noticeboard',
    categories: categories.map((c) => ({ name: c.name, color: c.color })),
    notices: notices.map((n) => ({
      title: n.title,
      description: n.description || '',
      content: n.content || '',
      contentFormat: n.contentFormat || 'RICHTEXT',
      category: n.category || 'General',
      priority: n.priority || 'MEDIUM',
      important: Boolean(n.important),
      color: n.color || 'default',
      tags: Array.isArray(n.tags) ? n.tags : [],
      attachments: Array.isArray(n.attachments) ? n.attachments : [],
      pinned: Boolean(n.pinned),
      reminderAt: n.reminderAt || null,
      expiresAt: n.expiresAt || null,
      archived: Boolean(n.archived),
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
    })),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `noticeboard-export-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Generates a print-ready noticeboard report via an isolated hidden iframe so the browser
 * triggers native Save-to-PDF without external PDF dependencies or popup-blocker issues.
 */
export function exportNoticesToPdfPrint(notices: NoticeItem[]) {
  const renderedCards = notices
    .map((n) => {
      const bodyHtml =
        n.contentFormat === 'MARKDOWN'
          ? markdownToHtml(n.content || '')
          : n.content || '';
      const tagsHtml = (n.tags || [])
        .map((t) => `<span class="tag">#${escapeHtml(t)}</span>`)
        .join(' ');
      return `
        <article class="card">
          <div class="meta-top">
            <span class="badge">${escapeHtml(n.category || 'General')}</span>
            <span class="badge priority-${escapeHtml(n.priority || 'MEDIUM')}">${escapeHtml(n.priority || 'MEDIUM')}</span>
            ${n.pinned ? '<span class="badge pin">PINNED</span>' : ''}
            ${n.important ? '<span class="badge imp">IMPORTANT</span>' : ''}
          </div>
          <h2>${escapeHtml(n.title)}</h2>
          ${n.description ? `<p class="desc">${escapeHtml(n.description)}</p>` : ''}
          ${bodyHtml ? `<div class="content">${bodyHtml}</div>` : ''}
          ${tagsHtml ? `<div class="tags">${tagsHtml}</div>` : ''}
          <div class="dates">
            <span>Created: ${escapeHtml(formatDateDDMMYYYY(n.createdAt))}</span>
            ${n.reminderAt ? `<span>Reminder: ${escapeHtml(formatDateTimeLabel(n.reminderAt))}</span>` : ''}
            ${n.expiresAt ? `<span>Expires: ${escapeHtml(formatDateDDMMYYYY(n.expiresAt))}</span>` : ''}
          </div>
        </article>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Noticeboard Export</title>
  <style>
    body { font-family: Inter, -apple-system, sans-serif; color: #111827; padding: 24px; margin: 0; }
    header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #00a888; padding-bottom: 10px; margin-bottom: 18px; }
    h1 { margin: 0; font-size: 20px; }
    .sub { color: #4b5563; font-size: 12px; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    .card { border: 1px solid #d1d5db; border-radius: 10px; padding: 14px; break-inside: avoid; background: #ffffff; }
    .meta-top { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
    .badge { font-size: 10px; font-weight: 700; text-transform: uppercase; padding: 2px 7px; border-radius: 999px; background: #f3f4f6; color: #374151; }
    .priority-CRITICAL { background: #fee2e2; color: #b91c1c; }
    .priority-HIGH { background: #fef3c7; color: #b45309; }
    .priority-MEDIUM { background: #dbeafe; color: #1d4ed8; }
    .pin { background: #d1fae5; color: #065f46; }
    .imp { background: #fce7f3; color: #be185d; }
    h2 { margin: 0 0 6px; font-size: 15px; }
    .desc { margin: 0 0 8px; font-size: 12px; color: #4b5563; }
    .content { font-size: 12px; line-height: 1.5; color: #1f2937; }
    .content h1, .content h2, .content h3 { font-size: 13px; margin: 6px 0 3px; }
    .tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
    .tag { font-size: 10px; background: #eef2ff; color: #4338ca; padding: 1px 6px; border-radius: 4px; }
    .dates { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; padding-top: 8px; border-top: 1px solid #e5e7eb; font-size: 10px; color: #6b7280; }
    @media print { body { padding: 8px; } }
  </style>
</head>
<body>
  <header>
    <h1>DEEP // Noticeboard Export</h1>
    <div class="sub">${notices.length} notice${notices.length === 1 ? '' : 's'} · Exported ${escapeHtml(formatDateTimeLabel(new Date()))}</div>
  </header>
  <section class="grid">${renderedCards}</section>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1500);
    }, 250);
  }
}
