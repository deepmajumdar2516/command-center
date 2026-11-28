"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WORKING_ENTITY_CONFIG = void 0;
exports.isValidUuid = isValidUuid;
exports.stripHtml = stripHtml;
exports.parseEntityType = parseEntityType;
exports.getEntityTypeForTable = getEntityTypeForTable;
exports.getRequestUserId = getRequestUserId;
exports.removeWorkingReferencesForEntity = removeWorkingReferencesForEntity;
const schema_1 = require("../db/schema");
const db_1 = require("../db");
const drizzle_orm_1 = require("drizzle-orm");
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUuid(value) {
    return typeof value === 'string' && UUID_REGEX.test(value.trim());
}
function stripHtml(html) {
    if (!html || typeof html !== 'string')
        return '';
    return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
function normalizeTags(raw) {
    if (!Array.isArray(raw))
        return [];
    return raw.map((t) => (typeof t === 'string' ? t.trim() : '')).filter(Boolean);
}
exports.WORKING_ENTITY_CONFIG = {
    PROJECT: {
        entityType: 'PROJECT',
        table: schema_1.projects,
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
        table: schema_1.projects2,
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
        table: schema_1.tasks,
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
        table: schema_1.goals,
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
        table: schema_1.ideas,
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
        table: schema_1.applications,
        hasDeletedAt: true,
        categoryGroup: 'APPLICATIONS',
        sectionLabel: 'Applications',
        routePath: '/applications',
        resourceKey: 'applications',
        supportsDelete: true,
        extractMeta: (r) => ({
            title: r.role && r.company
                ? `${r.role} at ${r.company}`
                : r.company || r.role || 'Untitled Application',
            description: [r.location, r.salary, r.notes].filter(Boolean).join(' • ') || null,
            status: r.status || null,
            priority: null,
            tags: [r.jobType, r.jobSource].filter((v) => Boolean(v)),
            category: r.company || null,
            progress: null,
            dueDate: r.interviewDate || r.followUpDate || r.deadline || r.applicationDate || null,
            updatedAt: r.updatedAt || r.createdAt || null,
        }),
    },
    LEARNING: {
        entityType: 'LEARNING',
        table: schema_1.learningItems,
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
            tags: [r.type, r.difficulty].filter((v) => Boolean(v)),
            category: r.type || null,
            progress: typeof r.progress === 'number' ? r.progress : null,
            dueDate: r.targetDate || null,
            updatedAt: r.updatedAt || r.createdAt || null,
        }),
    },
    NOTE: {
        entityType: 'NOTE',
        table: schema_1.notes,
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
        table: schema_1.worksheets,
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
        table: schema_1.calendarEvents,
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
        table: schema_1.whiteboards,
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
        table: schema_1.whiteboards2,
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
function parseEntityType(raw) {
    if (typeof raw !== 'string')
        return null;
    const upper = raw.trim().toUpperCase();
    return upper in exports.WORKING_ENTITY_CONFIG ? upper : null;
}
function getEntityTypeForTable(table) {
    for (const config of Object.values(exports.WORKING_ENTITY_CONFIG)) {
        if (config.table === table) {
            return config.entityType;
        }
    }
    return null;
}
function getRequestUserId(req) {
    const authReq = req;
    return authReq.user?.id || authReq.user?.username || authReq.auth?.user || 'global';
}
async function removeWorkingReferencesForEntity(entityType, entityId) {
    if (!isValidUuid(entityId))
        return;
    await db_1.db
        .delete(schema_1.workingItems)
        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.workingItems.entityType, entityType), (0, drizzle_orm_1.eq)(schema_1.workingItems.entityId, entityId)));
}
