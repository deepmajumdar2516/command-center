import React, { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { Bell, Calendar as CalIcon, ChevronLeft, ChevronRight, Pin, Plus } from 'lucide-react';
import { toIsoDateOnly } from '../../utils/dateFormat';
import {
  formatDateTimeLabel,
  getNoticeReminderState,
  PRIORITY_CONFIG,
  type NoticeCategory,
  type NoticeItem,
} from '../../utils/noticeboard';

interface NoticeCalendarViewProps {
  notices: NoticeItem[];
  categories: NoticeCategory[];
  onOpenNotice: (notice: NoticeItem) => void;
  onCreateForDate: (isoDate: string) => void;
}

type DateSourceMode = 'REMINDERS_EXPIRY' | 'ALL_DATES';

export function NoticeCalendarView({
  notices,
  categories,
  onOpenNotice,
  onCreateForDate,
}: NoticeCalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(new Date());
  const [dateMode, setDateMode] = useState<DateSourceMode>('REMINDERS_EXPIRY');

  const dayEntries = useMemo(() => {
    const map = new Map<string, { notice: NoticeItem; kind: 'REMINDER' | 'EXPIRY' | 'CREATED' }[]>();
    const pushEntry = (isoKey: string, notice: NoticeItem, kind: 'REMINDER' | 'EXPIRY' | 'CREATED') => {
      if (!isoKey) return;
      const list = map.get(isoKey) || [];
      list.push({ notice, kind });
      map.set(isoKey, list);
    };

    for (const n of notices) {
      if (n.deletedAt) continue;
      if (n.reminderAt) {
        pushEntry(toIsoDateOnly(n.reminderAt), n, 'REMINDER');
      }
      if (n.expiresAt) {
        pushEntry(toIsoDateOnly(n.expiresAt), n, 'EXPIRY');
      }
      if (dateMode === 'ALL_DATES' && !n.reminderAt && !n.expiresAt) {
        pushEntry(toIsoDateOnly(n.createdAt), n, 'CREATED');
      }
    }
    return map;
  }, [notices, dateMode]);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const gridStart = startOfWeek(monthStart);
  const gridEnd = endOfWeek(monthEnd);

  const days: Date[] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }

  const selectedKey = toIsoDateOnly(selectedDay);
  const selectedDayItems = dayEntries.get(selectedKey) || [];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Calendar Grid */}
      <div className="xl:col-span-8 bg-[var(--surface)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--border)] bg-[var(--surface-2)]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="p-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <ChevronLeft size={16} />
            </button>
            <h3 className="font-mono font-bold text-base text-[var(--text-primary)] min-w-[140px] text-center">
              {format(currentMonth, 'MMMM yyyy')}
            </h3>
            <button
              type="button"
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                const today = new Date();
                setCurrentMonth(today);
                setSelectedDay(today);
              }}
              className="px-2.5 py-1 rounded-md text-xs font-mono bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text-muted)] hover:text-[var(--accent)]"
            >
              Today
            </button>
          </div>

          <div className="inline-flex rounded-lg p-0.5 bg-[var(--surface)] border border-[var(--border)] text-xs">
            <button
              type="button"
              onClick={() => setDateMode('REMINDERS_EXPIRY')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                dateMode === 'REMINDERS_EXPIRY'
                  ? 'bg-[var(--accent)] text-black'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Reminders & Expiry
            </button>
            <button
              type="button"
              onClick={() => setDateMode('ALL_DATES')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                dateMode === 'ALL_DATES'
                  ? 'bg-[var(--accent)] text-black'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Include Created Dates
            </button>
          </div>
        </div>

        {/* Day Headers */}
        <div className="grid grid-cols-7 border-b border-[var(--border)] bg-[var(--surface-2)]/40 text-center">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-2 text-[11px] font-mono font-bold text-[var(--text-muted)] uppercase">
              {d}
            </div>
          ))}
        </div>

        {/* Day Cells */}
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const key = toIsoDateOnly(day);
            const entries = dayEntries.get(key) || [];
            const inMonth = isSameMonth(day, monthStart);
            const isToday = isSameDay(day, new Date());
            const isSelected = isSameDay(day, selectedDay);

            return (
              <div
                key={key}
                onClick={() => setSelectedDay(day)}
                className={`min-h-[96px] p-1.5 border-r border-b border-[var(--border)]/60 cursor-pointer transition-colors flex flex-col gap-1 ${
                  !inMonth ? 'opacity-40 bg-[var(--background)]/40' : 'hover:bg-[var(--surface-2)]/50'
                } ${isSelected ? 'bg-[var(--accent)]/10 ring-1 ring-inset ring-[var(--accent)]/50' : ''}`}
              >
                <div className="flex items-center justify-between px-1">
                  <span
                    className={`text-xs font-mono font-bold w-6 h-6 flex items-center justify-center rounded-full ${
                      isToday
                        ? 'bg-[var(--accent)] text-black'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {format(day, 'd')}
                  </span>
                  {entries.length > 0 && (
                    <span className="text-[10px] font-mono text-[var(--text-dim)]">
                      {entries.length}
                    </span>
                  )}
                </div>

                <div className="space-y-1 overflow-hidden">
                  {entries.slice(0, 3).map(({ notice, kind }) => {
                    const cat = categories.find(
                      (c) =>
                        c.id === notice.categoryId ||
                        c.name.toLowerCase() === (notice.category || '').toLowerCase()
                    );
                    const remState = getNoticeReminderState(notice);
                    const chipColor =
                      kind === 'REMINDER' && remState === 'OVERDUE'
                        ? '#ff4466'
                        : cat?.color || '#00d4aa';

                    return (
                      <button
                        key={`${notice.id}-${kind}`}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenNotice(notice);
                        }}
                        style={{
                          borderColor: `${chipColor}55`,
                          backgroundColor: `${chipColor}1a`,
                          color: 'var(--text-primary)',
                        }}
                        className="w-full px-1.5 py-0.5 rounded border text-[10px] text-left truncate flex items-center gap-1 hover:brightness-110"
                        title={`${notice.title} (${kind})`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: chipColor }}
                        />
                        <span className="truncate">{notice.title}</span>
                      </button>
                    );
                  })}
                  {entries.length > 3 && (
                    <div className="text-[10px] font-mono text-[var(--accent)] px-1">
                      +{entries.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Date Panel */}
      <div className="xl:col-span-4 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5 flex flex-col gap-4 shadow-md h-fit">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div>
            <div className="text-xs font-mono uppercase text-[var(--text-muted)]">
              {format(selectedDay, 'EEEE')}
            </div>
            <h3 className="font-bold text-lg text-[var(--text-primary)] font-mono">
              {format(selectedDay, 'dd MMM yyyy')}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onCreateForDate(selectedKey)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--accent)] text-black hover:brightness-110"
          >
            <Plus size={14} /> Add Notice
          </button>
        </div>

        {selectedDayItems.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <CalIcon size={30} className="mx-auto text-[var(--text-dim)]" />
            <p className="text-sm text-[var(--text-muted)]">No notices scheduled for this date.</p>
            <button
              type="button"
              onClick={() => onCreateForDate(selectedKey)}
              className="text-xs text-[var(--accent)] hover:underline font-semibold"
            >
              + Create a notice with reminder for {format(selectedDay, 'dd MMM')}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {selectedDayItems.map(({ notice, kind }) => {
              const priorityInfo = PRIORITY_CONFIG[notice.priority] || PRIORITY_CONFIG.MEDIUM;
              const remState = getNoticeReminderState(notice);
              return (
                <div
                  key={`${notice.id}-${kind}`}
                  onClick={() => onOpenNotice(notice)}
                  className="p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--accent)] cursor-pointer transition-all space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)]">
                      {kind === 'REMINDER'
                        ? `Reminder · ${remState}`
                        : kind === 'EXPIRY'
                        ? 'Expires'
                        : 'Created'}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${priorityInfo.badgeClass}`}>
                      {priorityInfo.label}
                    </span>
                  </div>
                  <div className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-1.5">
                    {notice.pinned && <Pin size={12} className="text-[var(--accent)] shrink-0" />}
                    <span className="truncate">{notice.title}</span>
                  </div>
                  {notice.reminderAt && (
                    <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-1">
                      <Bell size={11} /> {formatDateTimeLabel(notice.reminderAt)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
