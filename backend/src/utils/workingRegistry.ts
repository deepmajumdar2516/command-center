import type { Request } from 'express';
import {
  applications,
  calendarEvents,
  goals,
  ideas,
  learningItems,
  notes,
  projects,
  projects2,
  tasks,
  whiteboards,
  whiteboards2,
  worksheets,
  workingItems,
} from '../db/schema';
import { db } from '../db';
import { and, eq } from 'drizzle-orm';

export type WorkingEntityType =
  | 'PROJECT'
  | 'PROJECT2'
  | 'TASK'
  | 'GOAL'
  | 'IDEA'
  | 'APPLICATION'
  | 'LEARNING'
  | 'NOTE'
  | 'WORKSHEET'
  | 'CALENDAR_EVENT'
  | 'WHITEBOARD'
  | 'WHITEBOARD2';

export type WorkingCategoryGroup =
  | 'PROJECTS'
  | 'TASKS'
  | 'GOALS'
  | 'IDEAS'
  | 'APPLICATIONS'
  | 'LEARNING'
  | 'NOTES'
  | 'OTHER';

export interface NormalizedWorkingMeta {
  title: string;
  description: string | null;
  status: string | null;
  priority: string | null;
  tags: string[];
  category: string | null;
  progress: number | null;
  dueDate: Date | string | null;
  updatedAt: Date | string | null;
}

export interface WorkingEntityConfig {
  entityType: WorkingEntityType;
  table: any;
  hasDeletedAt: boolean;
  categoryGroup: WorkingCategoryGroup;
  sectionLabel: string;
  routePath: string;
  resourceKey: string;
  supportsDelete: boolean;
  extractMeta: (record: any) => NormalizedWorkingMeta;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function stripHtml(html?: string | null): string {
  if (!html || typeof html !== 'string') return '';
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((t) => (typeof t === 'string' ? t.trim() : '')).filter(Boolean);
}

export const WORKING_ENTITY_CONFIG: Record<WorkingEntityType, WorkingEntityConfig> = {
  PROJECT: {
    entityType: 'PROJECT',
    table: projects,
    hasDeletedAt: true,
    categoryGroup: 'PROJECTS',
    sectionLabel: 'Projects',
    routePath: '/projects',
    resourceKey: 'projects',
    supportsDelete: true,
    extractMeta: (r) => ({
      title: r.name || 'Untitled Project',
      description: r.description || null,
      status: r.status || null,
      priority: r.priority || null,
      tags: normalizeTags(r.tags).length > 0 ? normalizeTags(r.tags) : normalizeTags(r.techStack),
      category: r.category || null,
      progress: typeof r.progress === 'number' ? r.progress : null,
      dueDate: r.targetDate || null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
  PROJECT2: {
    entityType: 'PROJECT2',
    table: projects2,
    hasDeletedAt: true,
    categoryGroup: 'PROJECTS',
    sectionLabel: 'Project2',
    routePath: '/projects2',
    resourceKey: 'projects2',
    supportsDelete: true,
    extractMeta: (r) => ({
      title: r.name || 'Untitled Project',
      description: r.description || stripHtml(r.detailedContent) || null,
      status: r.status || null,
      priority: r.priority || null,
      tags: normalizeTags(r.tags),
      category: r.category || null,
      progress: typeof r.progress === 'number' ? r.progress : null,
      dueDate: r.dueDate || null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
  TASK: {
    entityType: 'TASK',
    table: tasks,
    hasDeletedAt: true,
    categoryGroup: 'TASKS',
    sectionLabel: 'Tasks',
    routePath: '/tasks',
    resourceKey: 'tasks',
    supportsDelete: true,
    extractMeta: (r) => ({
      title: r.title || 'Untitled Task',
      description: r.description || null,
      status: r.status || null,
      priority: r.priority || null,
      tags: normalizeTags(r.tags),
      category: r.category || null,
      progress: null,
      dueDate: r.dueDate || null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
  GOAL: {
    entityType: 'GOAL',
    table: goals,
    hasDeletedAt: true,
    categoryGroup: 'GOALS',
    sectionLabel: 'Goals',
    routePath: '/goals',
    resourceKey: 'goals',
    supportsDelete: true,
    extractMeta: (r) => ({
      title: r.name || 'Untitled Goal',
      description: r.description || r.nextAction || null,
      status: r.status || null,
      priority: null,
      tags: [],
      category: r.category || null,
      progress: typeof r.progress === 'number' ? r.progress : null,
      dueDate: r.targetDate || null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
  IDEA: {
    entityType: 'IDEA',
    table: ideas,
    hasDeletedAt: true,
    categoryGroup: 'IDEAS',
    sectionLabel: 'Idea Vault',
    routePath: '/ideas',
    resourceKey: 'ideas',
    supportsDelete: true,
    extractMeta: (r) => ({
      title: r.title || 'Untitled Idea',
      description: r.solution || r.problem || null,
      status: r.status || null,
      priority: r.priority || null,
      tags: Array.from(new Set([...normalizeTags(r.tags), ...normalizeTags(r.techStack)])),
      category: r.category || null,
      progress: null,
      dueDate: r.deadline || null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
  APPLICATION: {
    entityType: 'APPLICATION',
    table: applications,
    hasDeletedAt: true,
    categoryGroup: 'APPLICATIONS',
    sectionLabel: 'Applications',
    routePath: '/applications',
    resourceKey: 'applications',
    supportsDelete: true,
    extractMeta: (r) => ({
      title:
        r.role && r.company
          ? `${r.role} at ${r.company}`
          : r.company || r.role || 'Untitled Application',
      description: [r.location, r.salary, r.notes].filter(Boolean).join(' • ') || null,
      status: r.status || null,
      priority: null,
      tags: [r.jobType, r.jobSource].filter((v): v is string => Boolean(v)),
      category: r.company || null,
      progress: null,
      dueDate: r.interviewDate || r.followUpDate || r.deadline || r.applicationDate || null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
  LEARNING: {
    entityType: 'LEARNING',
    table: learningItems,
    hasDeletedAt: true,
    categoryGroup: 'LEARNING',
    sectionLabel: 'Learning',
    routePath: '/learning',
    resourceKey: 'learning',
    supportsDelete: true,
    extractMeta: (r) => ({
      title: r.title || 'Untitled Learning Item',
      description: r.notes || null,
      status: r.status || null,
      priority: null,
      tags: [r.type, r.difficulty].filter((v): v is string => Boolean(v)),
      category: r.type || null,
      progress: typeof r.progress === 'number' ? r.progress : null,
      dueDate: r.targetDate || null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
  NOTE: {
    entityType: 'NOTE',
    table: notes,
    hasDeletedAt: true,
    categoryGroup: 'NOTES',
    sectionLabel: 'Notes',
    routePath: '/notes',
    resourceKey: 'notes',
    supportsDelete: true,
    extractMeta: (r) => ({
      title: r.title || 'Untitled Note',
      description: stripHtml(r.content) || null,
      status: r.pinned ? 'PINNED' : r.archived ? 'ARCHIVED' : 'ACTIVE',
      priority: null,
      tags: normalizeTags(r.tags),
      category: r.category || null,
      progress: null,
      dueDate: null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
  WORKSHEET: {
    entityType: 'WORKSHEET',
    table: worksheets,
    hasDeletedAt: true,
    categoryGroup: 'OTHER',
    sectionLabel: 'Worksheets',
    routePath: '/worksheets',
    resourceKey: 'worksheets',
    supportsDelete: true,
    extractMeta: (r) => ({
      title: r.name || 'Untitled Worksheet',
      description: `${Array.isArray(r.rows) ? r.rows.length : 0} rows · ${Array.isArray(r.columns) ? r.columns.length : 0} columns`,
      status: 'ACTIVE',
      priority: null,
      tags: [],
      category: 'Worksheet',
      progress: null,
      dueDate: null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
  CALENDAR_EVENT: {
    entityType: 'CALENDAR_EVENT',
    table: calendarEvents,
    hasDeletedAt: true,
    categoryGroup: 'OTHER',
    sectionLabel: 'Calendar',
    routePath: '/calendar',
    resourceKey: 'calendar',
    supportsDelete: true,
    extractMeta: (r) => ({
      title: r.title || 'Untitled Event',
      description: r.description || r.notes || null,
      status: 'SCHEDULED',
      priority: null,
      tags: [],
      category: 'Event',
      progress: null,
      dueDate: r.start || null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
  WHITEBOARD: {
    entityType: 'WHITEBOARD',
    table: whiteboards,
    hasDeletedAt: true,
    categoryGroup: 'OTHER',
    sectionLabel: 'Whiteboard',
    routePath: '/whiteboard',
    resourceKey: 'whiteboards',
    supportsDelete: false,
    extractMeta: (r) => ({
      title: r.name || 'Whiteboard',
      description: `${Array.isArray(r.data) ? r.data.length : 0} canvas elements`,
      status: 'ACTIVE',
      priority: null,
      tags: [],
      category: 'Canvas',
      progress: null,
      dueDate: null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
  WHITEBOARD2: {
    entityType: 'WHITEBOARD2',
    table: whiteboards2,
    hasDeletedAt: true,
    categoryGroup: 'OTHER',
    sectionLabel: 'Whiteboard 2',
    routePath: '/whiteboard2',
    resourceKey: 'whiteboards2',
    supportsDelete: true,
    extractMeta: (r) => ({
      title: r.name || 'Whiteboard 2',
      description: 'Interactive Tldraw Board',
      status: 'ACTIVE',
      priority: null,
      tags: [],
      category: 'Tldraw',
      progress: null,
      dueDate: null,
      updatedAt: r.updatedAt || r.createdAt || null,
    }),
  },
};

export function parseEntityType(raw: unknown): WorkingEntityType | null {
  if (typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase() as WorkingEntityType;
  return upper in WORKING_ENTITY_CONFIG ? upper : null;
}

export function getEntityTypeForTable(table: any): WorkingEntityType | null {
  for (const config of Object.values(WORKING_ENTITY_CONFIG)) {
    if (config.table === table) {
      return config.entityType;
    }
  }
  return null;
}

export function getRequestUserId(req: Request): string {
  const authReq = req as Request & {
    auth?: { user?: string };
    user?: { id?: string; username?: string };
  };
  return authReq.user?.id || authReq.user?.username || authReq.auth?.user || 'global';
}

export async function removeWorkingReferencesForEntity(
  entityType: WorkingEntityType,
  entityId: string
): Promise<void> {
  if (!isValidUuid(entityId)) return;
  await db
    .delete(workingItems)
    .where(and(eq(workingItems.entityType, entityType), eq(workingItems.entityId, entityId)));
}
