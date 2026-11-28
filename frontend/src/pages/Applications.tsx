import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApplications, useWorking } from '../stores';
import {
  Plus, Search, Trash2, Edit2, LayoutList, Columns, Briefcase,
  MapPin, DollarSign, Calendar, Clock, ExternalLink, Globe, Mail,
  User, FileText, ArrowRight, ArrowUpDown, Eye, X, Building2
} from 'lucide-react';
import { DateInput } from '../components/DateInput';
import { CollapsibleSection, FormField } from '../components/FormSection';
import { WorkingFormSwitch, WorkingToggle } from '../components/WorkingToggle';
import { formatDateDDMMYYYY, isoDateOnlyToTimestamp, toIsoDateOnly } from '../utils/dateFormat';
import { isValidEmail, isValidHttpUrl } from '../utils/validation';

const PIPELINE_STATUSES = [
  { value: 'WISHLIST', label: 'Wishlist' },
  { value: 'APPLIED', label: 'Applied' },
  { value: 'ASSESSMENT', label: 'Assessment' },
  { value: 'INTERVIEW', label: 'Interview' },
  { value: 'OFFER', label: 'Offer' },
];

const FINAL_STATUSES = [
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
];

const ALL_STATUSES = [...PIPELINE_STATUSES, ...FINAL_STATUSES];

const JOB_TYPES = [
  { value: 'FULL_TIME', label: 'Full-time' },
  { value: 'PART_TIME', label: 'Part-time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERNSHIP', label: 'Internship' },
];

const JOB_SOURCES = [
  'LinkedIn',
  'Naukri',
  'Indeed',
  'Referral',
  'Company Website',
  'Internshala',
  'Other',
];

const INTERVIEW_ROUNDS = [
  'Aptitude',
  'Technical',
  'HR',
  'Managerial',
  'Coding',
  'Final Round',
  'Other',
];

const STATUS_BADGE_COLORS: Record<string, string> = {
  WISHLIST: 'bg-[var(--surface-3)] text-[var(--text-muted)] border-[var(--border)]',
  APPLIED: 'bg-[var(--info)]/15 text-[var(--info)] border-[var(--info)]/30',
  ASSESSMENT: 'bg-[var(--purple)]/15 text-[var(--purple)] border-[var(--purple)]/30',
  INTERVIEW: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30',
  OFFER: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  REJECTED: 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/30',
  WITHDRAWN: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
};

const JOB_BOARD_HOSTS = [
  'linkedin.com',
  'indeed.com',
  'naukri.com',
  'internshala.com',
  'glassdoor.com',
  'wellfound.com',
  'greenhouse.io',
  'lever.co',
  'workday.com',
  'myworkdayjobs.com',
  'ashbyhq.com',
];

type SortField = 'applicationDate' | 'updatedAt';
type SortDir = 'asc' | 'desc';

interface ApplicationFormState {
  company: string;
  role: string;
  status: string;
  jobType: string;
  location: string;
  salary: string;
  applicationDate: string;
  jobUrl: string;
  companyWebsite: string;
  jobSource: string;
  recruiterName: string;
  recruiterEmail: string;
  resumeUsed: string;
  notes: string;
  interviewDate: string;
  interviewRound: string;
  followUpDate: string;
  feedback: string;
}

const inputClass =
  'w-full bg-[var(--surface-2)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors';
const errorInputClass =
  'w-full bg-[var(--surface-2)] border border-[var(--danger)] rounded px-3 py-2 text-[var(--text-primary)] outline-none focus:border-[var(--danger)] transition-colors';

function getStatusLabel(val: string): string {
  return ALL_STATUSES.find((s) => s.value === val)?.label || val;
}

function getJobTypeLabel(val?: string | null): string {
  if (!val) return '';
  return JOB_TYPES.find((t) => t.value === val)?.label || val;
}

function extractCompanyDomain(companyWebsite?: string | null, jobUrl?: string | null): string | null {
  for (const [candidate, allowJobBoard] of [
    [companyWebsite, true],
    [jobUrl, false],
  ] as [string | null | undefined, boolean][]) {
    if (!candidate) continue;
    try {
      const host = new URL(candidate).hostname.replace(/^www\./, '').toLowerCase();
      if (!host) continue;
      if (!allowJobBoard && JOB_BOARD_HOSTS.some((jb) => host === jb || host.endsWith(`.${jb}`))) {
        continue;
      }
      return host;
    } catch {
      continue;
    }
  }
  return null;
}

function CompanyLogo({
  company,
  companyWebsite,
  jobUrl,
  size = 'md',
}: {
  company: string;
  companyWebsite?: string | null;
  jobUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const domain = extractCompanyDomain(companyWebsite, jobUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [domain]);

  const sizeClass =
    size === 'sm' ? 'w-7 h-7 text-xs' : size === 'lg' ? 'w-11 h-11 text-base' : 'w-9 h-9 text-xs';
  const initials = (company || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || '?';

  if (domain && !imgFailed) {
    return (
      <div
        className={`${sizeClass} rounded-lg bg-white/95 border border-[var(--border)] flex items-center justify-center overflow-hidden shrink-0 p-1`}
      >
        <img
          src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`}
          alt={`${company} logo`}
          className="w-full h-full object-contain"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-lg bg-[var(--accent)]/15 border border-[var(--accent)]/30 text-[var(--accent)] font-mono font-bold flex items-center justify-center shrink-0`}
      title={company}
    >
      {initials}
    </div>
  );
}

function StatusWorkflow({
  currentStatus,
  onSelectStatus,
}: {
  currentStatus: string;
  onSelectStatus?: (status: string) => void;
}) {
  const activePipelineIdx = PIPELINE_STATUSES.findIndex((s) => s.value === currentStatus);
  const isFinal = FINAL_STATUSES.some((s) => s.value === currentStatus);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {PIPELINE_STATUSES.map((stage, idx) => {
          const isCurrent = stage.value === currentStatus;
          const isCompleted = activePipelineIdx > idx;
          return (
            <React.Fragment key={stage.value}>
              <button
                type="button"
                disabled={!onSelectStatus}
                onClick={() => onSelectStatus?.(stage.value)}
                className={`px-2.5 py-1 rounded text-xs font-semibold border transition-all ${
                  isCurrent
                    ? 'bg-[var(--accent)] text-black border-[var(--accent)] shadow-sm'
                    : isCompleted
                    ? 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/30 hover:bg-[var(--accent)]/25'
                    : isFinal
                    ? 'bg-[var(--surface-2)] text-[var(--text-dim)] border-[var(--border)] hover:border-[var(--text-muted)]'
                    : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--accent)]/40 hover:text-[var(--text-primary)]'
                } ${onSelectStatus ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {stage.label}
              </button>
              {idx < PIPELINE_STATUSES.length - 1 && (
                <ArrowRight size={13} className="text-[var(--text-dim)] shrink-0" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border)]/60">
        <span className="text-[11px] uppercase tracking-wider text-[var(--text-dim)] font-mono">
          Final Outcomes:
        </span>
        {FINAL_STATUSES.map((stage) => {
          const isCurrent = stage.value === currentStatus;
          return (
            <button
              key={stage.value}
              type="button"
              disabled={!onSelectStatus}
              onClick={() => onSelectStatus?.(stage.value)}
              className={`px-2.5 py-1 rounded text-xs font-semibold border transition-all ${
                isCurrent
                  ? stage.value === 'REJECTED'
                    ? 'bg-[var(--danger)] text-white border-[var(--danger)]'
                    : 'bg-zinc-600 text-white border-zinc-500'
                  : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--danger)]/40 hover:text-[var(--text-primary)]'
              } ${onSelectStatus ? 'cursor-pointer' : 'cursor-default'}`}
            >
              {stage.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function buildFormFromApp(app?: any): ApplicationFormState {
  if (!app) {
    return {
      company: '',
      role: '',
      status: 'WISHLIST',
      jobType: '',
      location: '',
      salary: '',
      applicationDate: '',
      jobUrl: '',
      companyWebsite: '',
      jobSource: '',
      recruiterName: '',
      recruiterEmail: '',
      resumeUsed: '',
      notes: '',
      interviewDate: '',
      interviewRound: '',
      followUpDate: '',
      feedback: '',
    };
  }
  return {
    company: app.company || '',
    role: app.role || '',
    status: app.status || 'WISHLIST',
    jobType: app.jobType || '',
    location: app.location || '',
    salary: app.salary || '',
    applicationDate: toIsoDateOnly(app.applicationDate),
    jobUrl: app.jobUrl || '',
    companyWebsite: app.companyWebsite || '',
    jobSource: app.jobSource || '',
    recruiterName: app.recruiterName || '',
    recruiterEmail: app.recruiterEmail || '',
    resumeUsed: app.resumeUsed || '',
    notes: app.notes || '',
    interviewDate: toIsoDateOnly(app.interviewDate),
    interviewRound: app.interviewRound || '',
    followUpDate: toIsoDateOnly(app.followUpDate),
    feedback: app.feedback || '',
  };
}

function ApplicationDetailModal({
  app,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
}: {
  app: any;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (status: string) => void;
}) {
  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-[var(--surface)] rounded-lg border border-[var(--border)] w-full max-w-2xl shadow-xl m-auto max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border)] p-5 flex justify-between items-start z-10">
          <div className="flex items-start gap-3 min-w-0 flex-1 mr-4">
            <CompanyLogo
              company={app.company}
              companyWebsite={app.companyWebsite}
              jobUrl={app.jobUrl}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-bold text-[var(--text-primary)] truncate">{app.company}</h2>
              <p className="text-sm text-[var(--accent)] font-medium">{app.role}</p>
              <div className="flex flex-wrap gap-2 mt-2 text-xs">
                <span
                  className={`px-2 py-0.5 rounded border font-bold uppercase tracking-wider text-[10px] ${
                    STATUS_BADGE_COLORS[app.status] || ''
                  }`}
                >
                  {getStatusLabel(app.status)}
                </span>
                {app.jobType && (
                  <span className="px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)] text-[10px] font-semibold">
                    {getJobTypeLabel(app.jobType)}
                  </span>
                )}
                {app.jobSource && (
                  <span className="px-2 py-0.5 rounded bg-[var(--surface-3)] text-[var(--text-muted)] text-[10px]">
                    via {app.jobSource}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <WorkingToggle entityType="APPLICATION" entityId={app.id} variant="compact" />
            <button
              onClick={onEdit}
              className="p-2 text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
              title="Edit Application"
            >
              <Edit2 size={16} />
            </button>
            <button
              onClick={onDelete}
              className="p-2 text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors"
              title="Delete Application"
            >
              <Trash2 size={16} />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-[var(--text-muted)] hover:text-white transition-colors"
              title="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Interactive Status Pipeline */}
          <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
              Application Status Workflow (click to update)
            </h3>
            <StatusWorkflow currentStatus={app.status} onSelectStatus={onStatusChange} />
          </div>

          {/* Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {app.location && (
              <div className="flex items-center gap-2 text-[var(--text-primary)]">
                <MapPin size={15} className="text-[var(--text-muted)] shrink-0" />
                <span>{app.location}</span>
              </div>
            )}
            {app.salary && (
              <div className="flex items-center gap-2 text-[var(--text-primary)]">
                <DollarSign size={15} className="text-[var(--text-muted)] shrink-0" />
                <span>{app.salary}</span>
              </div>
            )}
            {app.applicationDate && (
              <div className="flex items-center gap-2 text-[var(--text-primary)]">
                <Calendar size={15} className="text-[var(--text-muted)] shrink-0" />
                <span>Applied: {formatDateDDMMYYYY(app.applicationDate)}</span>
              </div>
            )}
            {app.updatedAt && (
              <div className="flex items-center gap-2 text-[var(--text-muted)]">
                <Clock size={15} className="shrink-0" />
                <span>Last Updated: {new Date(app.updatedAt).toLocaleString()}</span>
              </div>
            )}
          </div>

          {(app.jobUrl || app.companyWebsite) && (
            <div className="flex flex-wrap gap-3">
              {app.jobUrl && (
                <a
                  href={app.jobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--accent)] hover:border-[var(--accent)] transition-colors"
                >
                  <ExternalLink size={13} /> Job Description URL
                </a>
              )}
              {app.companyWebsite && (
                <a
                  href={app.companyWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--accent)] hover:border-[var(--accent)] transition-colors"
                >
                  <Globe size={13} /> Company Website
                </a>
              )}
            </div>
          )}

          {/* Additional Information */}
          {(app.recruiterName || app.recruiterEmail || app.resumeUsed || app.notes) && (
            <div className="space-y-3 border-t border-[var(--border)] pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                Additional Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                {app.recruiterName && (
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-[var(--text-muted)]" />
                    <span>HR / Recruiter: {app.recruiterName}</span>
                  </div>
                )}
                {app.recruiterEmail && (
                  <div className="flex items-center gap-2">
                    <Mail size={14} className="text-[var(--text-muted)]" />
                    <a href={`mailto:${app.recruiterEmail}`} className="text-[var(--accent)] hover:underline">
                      {app.recruiterEmail}
                    </a>
                  </div>
                )}
                {app.resumeUsed && (
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <FileText size={14} className="text-[var(--text-muted)]" />
                    <span>Resume Used: {app.resumeUsed}</span>
                  </div>
                )}
              </div>
              {app.notes && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">
                    Notes
                  </h4>
                  <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap bg-[var(--surface-2)] p-3 rounded border border-[var(--border)]">
                    {app.notes}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Interview & Follow-up */}
          {(app.interviewDate || app.interviewRound || app.followUpDate || app.feedback) && (
            <div className="space-y-3 border-t border-[var(--border)] pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                Interview & Follow-up Tracking
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                {app.interviewDate && (
                  <div className="p-2.5 rounded bg-[var(--surface-2)] border border-[var(--border)]">
                    <span className="block text-[10px] uppercase text-[var(--text-muted)]">Next Interview</span>
                    <span className="font-mono text-[var(--warning)] font-semibold">
                      {formatDateDDMMYYYY(app.interviewDate)}
                    </span>
                  </div>
                )}
                {app.interviewRound && (
                  <div className="p-2.5 rounded bg-[var(--surface-2)] border border-[var(--border)]">
                    <span className="block text-[10px] uppercase text-[var(--text-muted)]">Interview Round</span>
                    <span className="font-semibold text-[var(--text-primary)]">{app.interviewRound}</span>
                  </div>
                )}
                {app.followUpDate && (
                  <div className="p-2.5 rounded bg-[var(--surface-2)] border border-[var(--border)]">
                    <span className="block text-[10px] uppercase text-[var(--text-muted)]">Next Follow-up</span>
                    <span className="font-mono text-[var(--info)] font-semibold">
                      {formatDateDDMMYYYY(app.followUpDate)}
                    </span>
                  </div>
                )}
              </div>
              {app.feedback && (
                <div>
                  <h4 className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-wider mb-1">
                    Result / Feedback
                  </h4>
                  <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap bg-[var(--surface-2)] p-3 rounded border border-[var(--border)]">
                    {app.feedback}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function Applications() {
  const { items, fetch, add, update, remove, loading } = useApplications();
  const { isWorking, addWorking, removeWorking } = useWorking();
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState<'KANBAN' | 'TABLE'>('KANBAN');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [jobTypeFilter, setJobTypeFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [sortField, setSortField] = useState<SortField>('updatedAt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<any>(null);
  const [viewingApp, setViewingApp] = useState<any>(null);
  const [formAddToWorking, setFormAddToWorking] = useState(false);

  const [form, setForm] = useState<ApplicationFormState>(() => buildFormFromApp());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dateValidity, setDateValidity] = useState({
    applicationDate: true,
    interviewDate: true,
    followUpDate: true,
  });

  useEffect(() => {
    fetch();
  }, [fetch]);

  useEffect(() => {
    const targetId = searchParams.get('item');
    if (!targetId || items.length === 0) return;
    const found = items.find((a: any) => a.id === targetId);
    if (!found) return;
    if (searchParams.get('mode') === 'edit') {
      openEditApplication(found);
    } else {
      setViewingApp(found);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, items, setSearchParams]);

  const availableLocations = useMemo(() => {
    const set = new Set<string>();
    items.forEach((a: any) => {
      if (a.location && typeof a.location === 'string' && a.location.trim()) {
        set.add(a.location.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    ALL_STATUSES.forEach((s) => {
      counts[s.value] = 0;
    });
    items.forEach((a: any) => {
      counts[a.status] = (counts[a.status] || 0) + 1;
    });
    return counts;
  }, [items]);

  const openNewApplication = () => {
    setEditingApp(null);
    setForm(buildFormFromApp());
    setFormAddToWorking(false);
    setErrors({});
    setDateValidity({ applicationDate: true, interviewDate: true, followUpDate: true });
    setIsModalOpen(true);
  };

  const openEditApplication = (app: any) => {
    setEditingApp(app);
    setViewingApp(null);
    setForm(buildFormFromApp(app));
    setFormAddToWorking(isWorking('APPLICATION', app.id));
    setErrors({});
    setDateValidity({ applicationDate: true, interviewDate: true, followUpDate: true });
    setIsModalOpen(true);
  };

  const clearFieldError = (field: string) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};

    if (!form.company.trim()) {
      nextErrors.company = 'Company name is required.';
    }
    if (!form.role.trim()) {
      nextErrors.role = 'Role is required.';
    }
    if (!form.status) {
      nextErrors.status = 'Status is required.';
    }
    if (!dateValidity.applicationDate) {
      nextErrors.applicationDate = 'Please enter a valid Application Date (DD-MM-YYYY).';
    }
    if (!dateValidity.interviewDate) {
      nextErrors.interviewDate = 'Please enter a valid Next Interview Date (DD-MM-YYYY).';
    }
    if (!dateValidity.followUpDate) {
      nextErrors.followUpDate = 'Please enter a valid Next Follow-up Date (DD-MM-YYYY).';
    }
    if (form.jobUrl.trim() && !isValidHttpUrl(form.jobUrl)) {
      nextErrors.jobUrl = 'Please enter a valid URL starting with http:// or https://';
    }
    if (form.companyWebsite.trim() && !isValidHttpUrl(form.companyWebsite)) {
      nextErrors.companyWebsite = 'Please enter a valid URL starting with http:// or https://';
    }
    if (form.recruiterEmail.trim() && !isValidEmail(form.recruiterEmail)) {
      nextErrors.recruiterEmail = 'Please enter a valid email address.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validateForm()) return;

    const payload: any = {
      company: form.company.trim(),
      role: form.role.trim(),
      status: form.status,
      jobType: form.jobType || null,
      location: form.location.trim() || null,
      salary: form.salary.trim() || null,
      applicationDate: form.applicationDate ? isoDateOnlyToTimestamp(form.applicationDate) : null,
      jobUrl: form.jobUrl.trim() || null,
      companyWebsite: form.companyWebsite.trim() || null,
      jobSource: form.jobSource || null,
      recruiterName: form.recruiterName.trim() || null,
      recruiterEmail: form.recruiterEmail.trim() || null,
      resumeUsed: form.resumeUsed.trim() || null,
      notes: form.notes.trim() || null,
      interviewDate: form.interviewDate ? isoDateOnlyToTimestamp(form.interviewDate) : null,
      interviewRound: form.interviewRound || null,
      followUpDate: form.followUpDate ? isoDateOnlyToTimestamp(form.followUpDate) : null,
      feedback: form.feedback.trim() || null,
    };

    if (editingApp) {
      const updated = await update(editingApp.id, payload);
      if (updated) {
        const wasWorking = isWorking('APPLICATION', editingApp.id);
        if (formAddToWorking && !wasWorking) {
          await addWorking('APPLICATION', editingApp.id);
        } else if (!formAddToWorking && wasWorking) {
          await removeWorking('APPLICATION', editingApp.id);
        }
      }
    } else {
      const created = await add(payload);
      if (created?.id && formAddToWorking) {
        await addWorking('APPLICATION', created.id);
      }
    }

    setIsModalOpen(false);
    setEditingApp(null);
  };

  const handleQuickStatusUpdate = async (id: string, newStatus: string) => {
    await update(id, { status: newStatus });
    if (viewingApp && viewingApp.id === id) {
      setViewingApp((prev: any) => (prev ? { ...prev, status: newStatus, updatedAt: new Date().toISOString() } : null));
    }
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item: any) => {
      const matchesSearch =
        !q ||
        item.company.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchesJobType = jobTypeFilter === 'ALL' || item.jobType === jobTypeFilter;
      const matchesLocation =
        locationFilter === 'ALL' || (item.location && item.location.trim() === locationFilter);
      return matchesSearch && matchesStatus && matchesJobType && matchesLocation;
    });

    list.sort((a: any, b: any) => {
      let aVal: number;
      let bVal: number;
      if (sortField === 'applicationDate') {
        aVal = a.applicationDate ? new Date(a.applicationDate).getTime() : sortDir === 'asc' ? Infinity : -Infinity;
        bVal = b.applicationDate ? new Date(b.applicationDate).getTime() : sortDir === 'asc' ? Infinity : -Infinity;
      } else {
        aVal = new Date(a.updatedAt || a.createdAt).getTime();
        bVal = new Date(b.updatedAt || b.createdAt).getTime();
      }
      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
  }, [items, search, statusFilter, jobTypeFilter, locationFilter, sortField, sortDir]);

  const visibleKanbanStatuses =
    statusFilter === 'ALL' ? ALL_STATUSES : ALL_STATUSES.filter((s) => s.value === statusFilter);

  const hasAdditionalInfo = Boolean(
    editingApp &&
      (editingApp.jobSource ||
        editingApp.recruiterName ||
        editingApp.recruiterEmail ||
        editingApp.resumeUsed ||
        editingApp.notes)
  );
  const hasInterviewInfo = Boolean(
    editingApp &&
      (editingApp.interviewDate ||
        editingApp.interviewRound ||
        editingApp.followUpDate ||
        editingApp.feedback)
  );

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <h1 className="text-2xl font-bold font-mono text-[var(--accent)] flex items-center gap-2">
          <Briefcase size={24} /> Job Applications
        </h1>
        <div className="flex items-center gap-3">
          <div className="bg-[var(--surface-3)] p-1 rounded flex gap-1">
            <button
              onClick={() => setView('KANBAN')}
              className={`p-1.5 rounded ${
                view === 'KANBAN' ? 'bg-[var(--surface)] text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
              title="Kanban View"
            >
              <Columns size={16} />
            </button>
            <button
              onClick={() => setView('TABLE')}
              className={`p-1.5 rounded ${
                view === 'TABLE' ? 'bg-[var(--surface)] text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
              title="Table View"
            >
              <LayoutList size={16} />
            </button>
          </div>
          <button
            onClick={openNewApplication}
            className="flex items-center gap-2 bg-[var(--accent)] text-black px-4 py-2 rounded font-bold hover:brightness-110 transition-all text-sm"
          >
            <Plus size={16} /> New Application
          </button>
        </div>
      </div>

      {/* Pipeline Workflow Funnel Strip */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {PIPELINE_STATUSES.map((s, idx) => (
            <React.Fragment key={s.value}>
              <button
                type="button"
                onClick={() => setStatusFilter(statusFilter === s.value ? 'ALL' : s.value)}
                className={`px-2.5 py-1 rounded text-xs font-medium border flex items-center gap-1.5 transition-all ${
                  statusFilter === s.value
                    ? 'bg-[var(--accent)] text-black border-[var(--accent)] font-bold'
                    : 'bg-[var(--surface-2)] text-[var(--text-primary)] border-[var(--border)] hover:border-[var(--accent)]/50'
                }`}
              >
                <span>{s.label}</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.2 rounded ${
                    statusFilter === s.value ? 'bg-black/20 text-black' : 'bg-[var(--surface-3)] text-[var(--accent)]'
                  }`}
                >
                  {statusCounts[s.value] || 0}
                </span>
              </button>
              {idx < PIPELINE_STATUSES.length - 1 && (
                <ArrowRight size={12} className="text-[var(--text-dim)] shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>

        <div className="flex items-center gap-1.5 border-l border-[var(--border)] pl-3">
          {FINAL_STATUSES.map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setStatusFilter(statusFilter === s.value ? 'ALL' : s.value)}
              className={`px-2.5 py-1 rounded text-xs font-medium border flex items-center gap-1.5 transition-all ${
                statusFilter === s.value
                  ? 'bg-[var(--danger)] text-white border-[var(--danger)] font-bold'
                  : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:border-[var(--danger)]/40'
              }`}
            >
              <span>{s.label}</span>
              <span className="font-mono text-[10px] px-1.5 rounded bg-[var(--surface-3)]">
                {statusCounts[s.value] || 0}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={16} />
          <input
            type="text"
            placeholder="Search by company or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--surface)] border border-[var(--border)] rounded pl-10 pr-4 py-2 focus:border-[var(--accent)] outline-none text-[var(--text-primary)]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[var(--surface)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none text-sm"
          >
            <option value="ALL">All Statuses</option>
            {ALL_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            value={jobTypeFilter}
            onChange={(e) => setJobTypeFilter(e.target.value)}
            className="bg-[var(--surface)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none text-sm"
          >
            <option value="ALL">All Job Types</option>
            {JOB_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="bg-[var(--surface)] border border-[var(--border)] rounded px-3 py-2 text-[var(--text-primary)] outline-none text-sm"
          >
            <option value="ALL">All Locations</option>
            {availableLocations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Sort Controls */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-[var(--text-muted)] py-1">Sort by:</span>
        {(
          [
            ['applicationDate', 'Application Date'],
            ['updatedAt', 'Last Updated'],
          ] as [SortField, string][]
        ).map(([field, label]) => (
          <button
            key={field}
            onClick={() => toggleSort(field)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded transition-colors ${
              sortField === field
                ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {label}
            {sortField === field && <ArrowUpDown size={12} className={sortDir === 'asc' ? 'rotate-180' : ''} />}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden flex flex-col min-h-0">
        {loading ? (
          <div className="text-[var(--text-muted)]">Loading applications...</div>
        ) : view === 'KANBAN' ? (
          <div className="flex-1 overflow-x-auto overflow-y-hidden flex gap-4 pb-4">
            {visibleKanbanStatuses.map((statusObj) => {
              const colApps = filteredItems.filter((i: any) => i.status === statusObj.value);
              const isFinal = FINAL_STATUSES.some((f) => f.value === statusObj.value);
              return (
                <div
                  key={statusObj.value}
                  className={`w-80 flex-shrink-0 flex flex-col bg-[var(--surface)] rounded-lg border overflow-hidden ${
                    isFinal ? 'border-[var(--border)]/70 opacity-90' : 'border-[var(--border)]'
                  }`}
                >
                  <div className="p-3 border-b border-[var(--border)] bg-[var(--surface-2)] flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${
                          STATUS_BADGE_COLORS[statusObj.value] || ''
                        }`}
                      >
                        {statusObj.label}
                      </span>
                    </div>
                    <span className="text-xs font-mono bg-[var(--surface-3)] px-2 py-0.5 rounded text-[var(--text-muted)]">
                      {colApps.length}
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
                    {colApps.length === 0 ? (
                      <div className="text-xs text-[var(--text-dim)] text-center py-6">No applications</div>
                    ) : (
                      colApps.map((app: any) => (
                        <div
                          key={app.id}
                          onClick={() => setViewingApp(app)}
                          className="bg-[var(--surface-2)] border border-[var(--border)] rounded-lg p-3 hover:border-[var(--accent)]/50 group cursor-pointer transition-colors space-y-2.5"
                        >
                          <div className="flex items-start gap-2.5">
                            <CompanyLogo
                              company={app.company}
                              companyWebsite={app.companyWebsite}
                              jobUrl={app.jobUrl}
                              size="sm"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="font-bold text-sm text-[var(--text-primary)] truncate">
                                {app.company}
                              </div>
                              <div className="text-xs text-[var(--text-muted)] truncate">{app.role}</div>
                            </div>
                            <div
                              className="flex gap-1 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => openEditApplication(app)}
                                className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                                title="Edit"
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                onClick={() => {
                                  if (window.confirm(`Delete application for ${app.company}?`)) remove(app.id);
                                }}
                                className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)]"
                                title="Delete"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 text-[11px] text-[var(--text-muted)]">
                            {app.jobType && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-[10px]">
                                {getJobTypeLabel(app.jobType)}
                              </span>
                            )}
                            {app.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={10} /> {app.location}
                              </span>
                            )}
                            {app.salary && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-400">
                                <DollarSign size={10} /> {app.salary}
                              </span>
                            )}
                          </div>

                          <div className="space-y-1 text-[11px] text-[var(--text-dim)]">
                            {app.applicationDate && (
                              <div className="flex items-center gap-1">
                                <Calendar size={10} /> Applied: {formatDateDDMMYYYY(app.applicationDate)}
                              </div>
                            )}
                            {app.interviewDate && (
                              <div className="flex items-center gap-1 text-[var(--warning)]">
                                <Clock size={10} /> Interview: {formatDateDDMMYYYY(app.interviewDate)}
                                {app.interviewRound && ` (${app.interviewRound})`}
                              </div>
                            )}
                            {!app.interviewDate && app.followUpDate && (
                              <div className="flex items-center gap-1 text-[var(--info)]">
                                <Clock size={10} /> Follow-up: {formatDateDDMMYYYY(app.followUpDate)}
                              </div>
                            )}
                          </div>

                          {/* Quick status select & Add to Working */}
                          <div onClick={(e) => e.stopPropagation()} className="pt-1.5 border-t border-[var(--border)]/60 flex flex-col gap-1.5">
                            <select
                              value={app.status}
                              onChange={(e) => handleQuickStatusUpdate(app.id, e.target.value)}
                              aria-label="Quick status update"
                              className="w-full text-[11px] bg-[var(--surface)] border border-[var(--border)] rounded px-2 py-1 text-[var(--text-muted)] hover:border-[var(--accent)]/50 outline-none cursor-pointer"
                            >
                              {ALL_STATUSES.map((s) => (
                                <option key={s.value} value={s.value}>
                                  Move to: {s.label}
                                </option>
                              ))}
                            </select>
                            <WorkingToggle
                              entityType="APPLICATION"
                              entityId={app.id}
                              variant="compact"
                              className="w-full justify-center"
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex-1 overflow-auto bg-[var(--surface)] border border-[var(--border)] rounded-lg">
            {filteredItems.length === 0 ? (
              <div className="text-center py-16">
                <Building2 size={42} className="mx-auto text-[var(--text-dim)] mb-3" />
                <p className="text-[var(--text-muted)]">No job applications found.</p>
              </div>
            ) : (
              <table className="w-full text-left text-sm min-w-[900px]">
                <thead className="bg-[var(--surface-2)] border-b border-[var(--border)] sticky top-0 z-10 text-xs uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="p-3">Company</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Location</th>
                    <th className="p-3">Salary</th>
                    <th className="p-3">Applied</th>
                    <th className="p-3">Next Interview / Follow-up</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((app: any) => (
                    <tr
                      key={app.id}
                      onClick={() => setViewingApp(app)}
                      className="border-b border-[var(--border)]/50 hover:bg-[var(--surface-2)] cursor-pointer transition-colors"
                    >
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <CompanyLogo
                            company={app.company}
                            companyWebsite={app.companyWebsite}
                            jobUrl={app.jobUrl}
                            size="sm"
                          />
                          <span className="font-bold text-[var(--text-primary)]">{app.company}</span>
                        </div>
                      </td>
                      <td className="p-3 text-[var(--text-primary)]">{app.role}</td>
                      <td className="p-3" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={app.status}
                          onChange={(e) => handleQuickStatusUpdate(app.id, e.target.value)}
                          className={`px-2 py-1 rounded border text-xs font-semibold outline-none cursor-pointer ${
                            STATUS_BADGE_COLORS[app.status] || 'bg-[var(--surface-3)]'
                          }`}
                        >
                          {ALL_STATUSES.map((s) => (
                            <option
                              key={s.value}
                              value={s.value}
                              className="bg-[var(--surface-2)] text-[var(--text-primary)]"
                            >
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3 text-[var(--text-muted)]">{getJobTypeLabel(app.jobType) || '-'}</td>
                      <td className="p-3 text-[var(--text-muted)]">{app.location || '-'}</td>
                      <td className="p-3 text-emerald-400">{app.salary || '-'}</td>
                      <td className="p-3 font-mono text-xs text-[var(--text-muted)]">
                        {app.applicationDate ? formatDateDDMMYYYY(app.applicationDate) : '-'}
                      </td>
                      <td className="p-3 font-mono text-xs">
                        {app.interviewDate ? (
                          <span className="text-[var(--warning)]">
                            Int: {formatDateDDMMYYYY(app.interviewDate)}
                            {app.interviewRound ? ` (${app.interviewRound})` : ''}
                          </span>
                        ) : app.followUpDate ? (
                          <span className="text-[var(--info)]">F/U: {formatDateDDMMYYYY(app.followUpDate)}</span>
                        ) : (
                          <span className="text-[var(--text-dim)]">-</span>
                        )}
                      </td>
                      <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end items-center gap-1">
                          <WorkingToggle entityType="APPLICATION" entityId={app.id} variant="icon" />
                          <button
                            onClick={() => setViewingApp(app)}
                            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--accent)]"
                            title="View Details"
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            onClick={() => openEditApplication(app)}
                            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--accent)]"
                            title="Edit"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => {
                              if (window.confirm(`Delete application for ${app.company}?`)) remove(app.id);
                            }}
                            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)]"
                            title="Delete"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Detail View Modal */}
      {viewingApp && (
        <ApplicationDetailModal
          app={viewingApp}
          onClose={() => setViewingApp(null)}
          onEdit={() => openEditApplication(viewingApp)}
          onDelete={() => {
            if (window.confirm(`Delete application for ${viewingApp.company}?`)) {
              remove(viewingApp.id);
              setViewingApp(null);
            }
          }}
          onStatusChange={(newStatus) => handleQuickStatusUpdate(viewingApp.id, newStatus)}
        />
      )}

      {/* Create / Edit Application Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 overflow-y-auto p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <form
            noValidate
            onSubmit={handleSubmit}
            className="bg-[var(--surface)] rounded-lg border border-[var(--border)] w-full max-w-2xl shadow-xl m-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-[var(--surface)] border-b border-[var(--border)] p-5 flex justify-between items-center z-10">
              <div>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">
                  {editingApp ? 'Edit Application' : 'New Application'}
                </h2>
                <p className="text-xs text-[var(--text-dim)] mt-0.5">
                  Company, Role, and Status are required. All other fields are optional.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-[var(--text-muted)] hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Status Workflow Visual Preview inside Form */}
              <div className="p-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Status Workflow
                </span>
                <StatusWorkflow
                  currentStatus={form.status}
                  onSelectStatus={(s) => {
                    setForm({ ...form, status: s });
                    clearFieldError('status');
                  }}
                />
              </div>

              {/* Section 1: Basic Information */}
              <CollapsibleSection title="Basic Information" defaultOpen={true}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Company" required error={errors.company}>
                    <input
                      type="text"
                      value={form.company}
                      onChange={(e) => {
                        setForm({ ...form, company: e.target.value });
                        clearFieldError('company');
                      }}
                      placeholder="e.g., Google, Stripe"
                      className={errors.company ? errorInputClass : inputClass}
                    />
                  </FormField>

                  <FormField label="Role" required error={errors.role}>
                    <input
                      type="text"
                      value={form.role}
                      onChange={(e) => {
                        setForm({ ...form, role: e.target.value });
                        clearFieldError('role');
                      }}
                      placeholder="e.g., Software Engineer"
                      className={errors.role ? errorInputClass : inputClass}
                    />
                  </FormField>

                  <FormField label="Status" required error={errors.status}>
                    <select
                      value={form.status}
                      onChange={(e) => {
                        setForm({ ...form, status: e.target.value });
                        clearFieldError('status');
                      }}
                      className={errors.status ? errorInputClass : inputClass}
                    >
                      {ALL_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Job Type" optional>
                    <select
                      value={form.jobType}
                      onChange={(e) => setForm({ ...form, jobType: e.target.value })}
                      className={inputClass}
                    >
                      <option value="">Select job type</option>
                      {JOB_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Location" optional>
                    <input
                      type="text"
                      value={form.location}
                      onChange={(e) => setForm({ ...form, location: e.target.value })}
                      placeholder="e.g., Bangalore, Remote"
                      className={inputClass}
                    />
                  </FormField>

                  <FormField label="Salary" optional>
                    <input
                      type="text"
                      value={form.salary}
                      onChange={(e) => setForm({ ...form, salary: e.target.value })}
                      placeholder="e.g., 18 LPA or $120k"
                      className={inputClass}
                    />
                  </FormField>

                  <FormField
                    label="Application Date"
                    optional
                    error={errors.applicationDate}
                    hint="Format: DD-MM-YYYY"
                  >
                    <DateInput
                      value={form.applicationDate}
                      onChange={(iso) => {
                        setForm((prev) => ({ ...prev, applicationDate: iso }));
                        clearFieldError('applicationDate');
                      }}
                      onValidityChange={(valid) =>
                        setDateValidity((prev) => ({ ...prev, applicationDate: valid }))
                      }
                      hasError={Boolean(errors.applicationDate)}
                    />
                  </FormField>

                  <FormField label="Company Website" optional error={errors.companyWebsite}>
                    <input
                      type="url"
                      value={form.companyWebsite}
                      onChange={(e) => {
                        setForm({ ...form, companyWebsite: e.target.value });
                        clearFieldError('companyWebsite');
                      }}
                      placeholder="https://company.com"
                      className={errors.companyWebsite ? errorInputClass : inputClass}
                    />
                  </FormField>
                </div>

                <FormField label="Job Description URL" optional error={errors.jobUrl}>
                  <input
                    type="url"
                    value={form.jobUrl}
                    onChange={(e) => {
                      setForm({ ...form, jobUrl: e.target.value });
                      clearFieldError('jobUrl');
                    }}
                    placeholder="https://jobs.company.com/..."
                    className={errors.jobUrl ? errorInputClass : inputClass}
                  />
                </FormField>
              </CollapsibleSection>

              {/* Section 2: Additional Information */}
              <CollapsibleSection
                title="Additional Information"
                subtitle="Optional"
                defaultOpen={hasAdditionalInfo}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Job Source" optional>
                    <select
                      value={form.jobSource}
                      onChange={(e) => setForm({ ...form, jobSource: e.target.value })}
                      className={inputClass}
                    >
                      <option value="">Select source</option>
                      {JOB_SOURCES.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Resume Used" optional>
                    <input
                      type="text"
                      value={form.resumeUsed}
                      onChange={(e) => setForm({ ...form, resumeUsed: e.target.value })}
                      placeholder="e.g., FullStack_Resume_v3.pdf"
                      className={inputClass}
                    />
                  </FormField>

                  <FormField label="HR / Recruiter Name" optional>
                    <input
                      type="text"
                      value={form.recruiterName}
                      onChange={(e) => setForm({ ...form, recruiterName: e.target.value })}
                      placeholder="Recruiter's full name"
                      className={inputClass}
                    />
                  </FormField>

                  <FormField label="Recruiter Email" optional error={errors.recruiterEmail}>
                    <input
                      type="email"
                      value={form.recruiterEmail}
                      onChange={(e) => {
                        setForm({ ...form, recruiterEmail: e.target.value });
                        clearFieldError('recruiterEmail');
                      }}
                      placeholder="recruiter@company.com"
                      className={errors.recruiterEmail ? errorInputClass : inputClass}
                    />
                  </FormField>
                </div>

                <FormField label="Notes" optional>
                  <textarea
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Referral details, prep notes, compensation notes..."
                    rows={3}
                    className={`${inputClass} resize-y`}
                  />
                </FormField>
              </CollapsibleSection>

              {/* Section 3: Interview & Follow-up */}
              <CollapsibleSection
                title="Interview & Follow-up"
                subtitle="Optional"
                defaultOpen={hasInterviewInfo}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <FormField
                    label="Next Interview Date"
                    optional
                    error={errors.interviewDate}
                    hint="Format: DD-MM-YYYY"
                  >
                    <DateInput
                      value={form.interviewDate}
                      onChange={(iso) => {
                        setForm((prev) => ({ ...prev, interviewDate: iso }));
                        clearFieldError('interviewDate');
                      }}
                      onValidityChange={(valid) =>
                        setDateValidity((prev) => ({ ...prev, interviewDate: valid }))
                      }
                      hasError={Boolean(errors.interviewDate)}
                    />
                  </FormField>

                  <FormField label="Interview Round" optional>
                    <select
                      value={form.interviewRound}
                      onChange={(e) => setForm({ ...form, interviewRound: e.target.value })}
                      className={inputClass}
                    >
                      <option value="">Select round</option>
                      {INTERVIEW_ROUNDS.map((round) => (
                        <option key={round} value={round}>
                          {round}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField
                    label="Next Follow-up Date"
                    optional
                    error={errors.followUpDate}
                    hint="Format: DD-MM-YYYY"
                  >
                    <DateInput
                      value={form.followUpDate}
                      onChange={(iso) => {
                        setForm((prev) => ({ ...prev, followUpDate: iso }));
                        clearFieldError('followUpDate');
                      }}
                      onValidityChange={(valid) =>
                        setDateValidity((prev) => ({ ...prev, followUpDate: valid }))
                      }
                      hasError={Boolean(errors.followUpDate)}
                    />
                  </FormField>
                </div>

                {editingApp?.updatedAt && (
                  <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 bg-[var(--surface-2)] px-3 py-2 rounded border border-[var(--border)]">
                    <Clock size={13} />
                    <span>
                      Last Updated: {new Date(editingApp.updatedAt).toLocaleString()} (updates automatically on save)
                    </span>
                  </div>
                )}

                <FormField label="Result / Feedback" optional>
                  <textarea
                    value={form.feedback}
                    onChange={(e) => setForm({ ...form, feedback: e.target.value })}
                    placeholder="Interview feedback, recruiter response, or final outcome..."
                    rows={3}
                    className={`${inputClass} resize-y`}
                  />
                </FormField>
              </CollapsibleSection>

              <WorkingFormSwitch checked={formAddToWorking} onChange={setFormAddToWorking} />
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-[var(--surface)] border-t border-[var(--border)] p-5 flex justify-end gap-3 z-10">
              {editingApp && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete application for ${editingApp.company}?`)) {
                      remove(editingApp.id);
                      setIsModalOpen(false);
                    }
                  }}
                  className="mr-auto px-4 py-2 rounded text-[var(--danger)] hover:bg-[var(--danger)]/10 transition-colors"
                >
                  Delete
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2 rounded text-[var(--text-muted)] hover:text-white border border-[var(--border)] hover:border-[var(--text-muted)] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded bg-[var(--accent)] text-black font-bold hover:brightness-110 transition-all"
              >
                {editingApp ? 'Save Changes' : 'Save Application'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
