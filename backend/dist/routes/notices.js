"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_NOTICE_CATEGORIES = exports.noticesRouter = void 0;
exports.ensureDefaultNoticeCategories = ensureDefaultNoticeCategories;
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const drizzle_orm_1 = require("drizzle-orm");
const db_1 = require("../db");
const schema_1 = require("../db/schema");
const workingRegistry_1 = require("../utils/workingRegistry");
exports.noticesRouter = (0, express_1.Router)();
exports.DEFAULT_NOTICE_CATEGORIES = [
    { name: 'Important', color: '#ff4466', sortOrder: 0 },
    { name: 'Reminder', color: '#ffaa00', sortOrder: 1 },
    { name: 'Announcement', color: '#4488ff', sortOrder: 2 },
    { name: 'Personal', color: '#00d4aa', sortOrder: 3 },
    { name: 'Reference', color: '#aa66ff', sortOrder: 4 },
    { name: 'General', color: '#8888a0', sortOrder: 5 },
];
const VALID_PRIORITIES = new Set(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);
const VALID_CONTENT_FORMATS = new Set(['RICHTEXT', 'MARKDOWN']);
const VALID_REMINDER_STATUSES = new Set(['NONE', 'PENDING', 'COMPLETED', 'DISMISSED']);
const noticeUploadDir = path_1.default.join(__dirname, '../../uploads/notices');
const storage = multer_1.default.diskStorage({
    destination: (_req, _file, cb) => {
        if (!fs_1.default.existsSync(noticeUploadDir)) {
            fs_1.default.mkdirSync(noticeUploadDir, { recursive: true });
        }
        cb(null, noticeUploadDir);
    },
    filename: (_req, file, cb) => {
        const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
        cb(null, `${Date.now()}-${crypto_1.default.randomUUID().slice(0, 8)}-${safeName}`);
    },
});
const upload = (0, multer_1.default)({
    storage,
    limits: { fileSize: 25 * 1024 * 1024 },
});
async function ensureDefaultNoticeCategories() {
    const existing = await db_1.db.select().from(schema_1.noticeCategories).orderBy((0, drizzle_orm_1.asc)(schema_1.noticeCategories.sortOrder), (0, drizzle_orm_1.asc)(schema_1.noticeCategories.createdAt));
    if (existing.length > 0) {
        return existing;
    }
    const inserted = await db_1.db
        .insert(schema_1.noticeCategories)
        .values(exports.DEFAULT_NOTICE_CATEGORIES.map((cat) => ({
        name: cat.name,
        color: cat.color,
        isDefault: true,
        sortOrder: cat.sortOrder,
    })))
        .returning();
    return inserted.sort((a, b) => a.sortOrder - b.sortOrder);
}
function parseOptionalDate(value) {
    if (value === null || value === undefined || value === '')
        return null;
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value;
    }
    if (typeof value === 'string') {
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    return null;
}
function normalizeTags(raw) {
    if (!Array.isArray(raw))
        return [];
    const seen = new Set();
    const result = [];
    for (const item of raw) {
        if (typeof item !== 'string')
            continue;
        const trimmed = item.trim();
        if (!trimmed)
            continue;
        const key = trimmed.toLowerCase();
        if (seen.has(key))
            continue;
        seen.add(key);
        result.push(trimmed);
    }
    return result;
}
function normalizeAttachments(raw) {
    if (!Array.isArray(raw))
        return [];
    const result = [];
    for (const entry of raw) {
        if (!entry || typeof entry !== 'object')
            continue;
        const url = typeof entry.url === 'string' ? entry.url.trim() : '';
        const name = typeof entry.name === 'string' ? entry.name.trim() : '';
        if (!url || !name)
            continue;
        result.push({
            id: typeof entry.id === 'string' && entry.id ? entry.id : crypto_1.default.randomUUID(),
            kind: entry.kind === 'url' ? 'url' : 'file',
            name,
            url,
            mimeType: typeof entry.mimeType === 'string' ? entry.mimeType : undefined,
            size: typeof entry.size === 'number' ? entry.size : undefined,
            createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : new Date().toISOString(),
        });
    }
    return result;
}
function cleanupUnreferencedUploadedFiles(removedAttachments, remainingNotices) {
    const stillReferenced = new Set();
    for (const row of remainingNotices) {
        const list = Array.isArray(row.attachments) ? row.attachments : [];
        for (const att of list) {
            if (att.kind === 'file' && att.url)
                stillReferenced.add(att.url);
        }
    }
    for (const att of removedAttachments) {
        if (att.kind !== 'file' || !att.url || !att.url.startsWith('/uploads/notices/'))
            continue;
        if (stillReferenced.has(att.url))
            continue;
        const relPath = att.url.replace(/^\/+/, '');
        const fullPath = path_1.default.join(__dirname, '../..', relPath);
        if (fullPath.startsWith(noticeUploadDir) && fs_1.default.existsSync(fullPath)) {
            try {
                fs_1.default.unlinkSync(fullPath);
            }
            catch (err) {
                console.error('[Noticeboard] Failed to remove uploaded file:', err);
            }
        }
    }
}
async function resolveCategoryMeta(categoryId, categoryName) {
    const cats = await ensureDefaultNoticeCategories();
    if (categoryId) {
        const byId = cats.find((c) => c.id === categoryId);
        if (byId)
            return { categoryId: byId.id, category: byId.name };
    }
    if (categoryName && categoryName.trim()) {
        const normalized = categoryName.trim().toLowerCase();
        const byName = cats.find((c) => c.name.toLowerCase() === normalized);
        if (byName)
            return { categoryId: byName.id, category: byName.name };
        return { categoryId: null, category: categoryName.trim() };
    }
    const general = cats.find((c) => c.name.toLowerCase() === 'general') || cats[0];
    return { categoryId: general?.id ?? null, category: general?.name ?? 'General' };
}
async function getNextOrderValues() {
    const [agg] = await db_1.db
        .select({
        minPin: (0, drizzle_orm_1.sql) `COALESCE(MIN(${schema_1.notices.pinOrder}), 0)`,
        minSort: (0, drizzle_orm_1.sql) `COALESCE(MIN(${schema_1.notices.sortOrder}), 0)`,
    })
        .from(schema_1.notices);
    return {
        nextPinOrder: Number(agg?.minPin ?? 0) - 1,
        nextSortOrder: Number(agg?.minSort ?? 0) - 1,
    };
}
// =========================================================================
// CATEGORIES CRUD
// =========================================================================
exports.noticesRouter.get('/categories', async (_req, res) => {
    try {
        const cats = await ensureDefaultNoticeCategories();
        res.json(cats);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.post('/categories', async (req, res) => {
    try {
        const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
        const color = typeof req.body?.color === 'string' && req.body.color.trim() ? req.body.color.trim() : '#00d4aa';
        if (!rawName) {
            return res.status(400).json({ error: 'Category name is required' });
        }
        const cats = await ensureDefaultNoticeCategories();
        if (cats.some((c) => c.name.toLowerCase() === rawName.toLowerCase())) {
            return res.status(409).json({ error: `Category "${rawName}" already exists` });
        }
        const maxOrder = cats.reduce((m, c) => Math.max(m, c.sortOrder), 0);
        const [created] = await db_1.db
            .insert(schema_1.noticeCategories)
            .values({
            name: rawName,
            color,
            isDefault: false,
            sortOrder: maxOrder + 1,
        })
            .returning();
        res.status(201).json(created);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.put('/categories/:id', async (req, res) => {
    try {
        const [existing] = await db_1.db.select().from(schema_1.noticeCategories).where((0, drizzle_orm_1.eq)(schema_1.noticeCategories.id, req.params.id));
        if (!existing) {
            return res.status(404).json({ error: 'Category not found' });
        }
        const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : existing.name;
        const color = typeof req.body?.color === 'string' && req.body.color.trim() ? req.body.color.trim() : existing.color;
        if (!rawName) {
            return res.status(400).json({ error: 'Category name cannot be empty' });
        }
        const duplicate = await db_1.db
            .select()
            .from(schema_1.noticeCategories)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.ne)(schema_1.noticeCategories.id, req.params.id), (0, drizzle_orm_1.sql) `LOWER(${schema_1.noticeCategories.name}) = ${rawName.toLowerCase()}`));
        if (duplicate.length > 0) {
            return res.status(409).json({ error: `Category "${rawName}" already exists` });
        }
        const updated = await db_1.db.transaction(async (tx) => {
            const [cat] = await tx
                .update(schema_1.noticeCategories)
                .set({ name: rawName, color, updatedAt: new Date() })
                .where((0, drizzle_orm_1.eq)(schema_1.noticeCategories.id, req.params.id))
                .returning();
            if (rawName !== existing.name) {
                await tx
                    .update(schema_1.notices)
                    .set({ category: rawName, categoryId: cat.id })
                    .where((0, drizzle_orm_1.eq)(schema_1.notices.categoryId, cat.id));
                await tx
                    .update(schema_1.notices)
                    .set({ category: rawName, categoryId: cat.id })
                    .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.isNull)(schema_1.notices.categoryId), (0, drizzle_orm_1.eq)(schema_1.notices.category, existing.name)));
            }
            return cat;
        });
        res.json(updated);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.delete('/categories/:id', async (req, res) => {
    try {
        const [existing] = await db_1.db.select().from(schema_1.noticeCategories).where((0, drizzle_orm_1.eq)(schema_1.noticeCategories.id, req.params.id));
        if (!existing) {
            return res.status(404).json({ error: 'Category not found' });
        }
        if (existing.isDefault) {
            return res.status(400).json({ error: 'Default categories cannot be deleted' });
        }
        await db_1.db.transaction(async (tx) => {
            const [generalCat] = await tx
                .select()
                .from(schema_1.noticeCategories)
                .where((0, drizzle_orm_1.sql) `LOWER(${schema_1.noticeCategories.name}) = 'general'`)
                .limit(1);
            await tx
                .update(schema_1.notices)
                .set({
                categoryId: generalCat?.id ?? null,
                category: generalCat?.name ?? 'General',
            })
                .where((0, drizzle_orm_1.eq)(schema_1.notices.categoryId, existing.id));
            await tx.delete(schema_1.noticeCategories).where((0, drizzle_orm_1.eq)(schema_1.noticeCategories.id, existing.id));
        });
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// =========================================================================
// FILE UPLOAD FOR ATTACHMENTS
// =========================================================================
exports.noticesRouter.post('/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        const attachment = {
            id: crypto_1.default.randomUUID(),
            kind: 'file',
            name: req.file.originalname,
            url: `/uploads/notices/${req.file.filename}`,
            mimeType: req.file.mimetype,
            size: req.file.size,
            createdAt: new Date().toISOString(),
        };
        res.status(201).json(attachment);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// =========================================================================
// REMINDER NOTIFICATION CHECKER & ACTIONS (DUPLICATE-SAFE)
// =========================================================================
exports.noticesRouter.post('/reminders/check', async (_req, res) => {
    try {
        // Atomically mark reminder_notified_at so concurrent clients never duplicate notifications
        const dueResult = await db_1.pool.query(`
      UPDATE "notices"
      SET "reminder_notified_at" = NOW()
      WHERE "deleted_at" IS NULL
        AND "archived" = false
        AND "reminder_at" IS NOT NULL
        AND "reminder_at" <= NOW()
        AND "reminder_status" = 'PENDING'
        AND "reminder_notified_at" IS NULL
      RETURNING *
    `);
        const triggeredRows = dueResult.rows || [];
        const createdNotifications = [];
        for (const row of triggeredRows) {
            const existingUnread = await db_1.db
                .select()
                .from(schema_1.notifications)
                .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.notifications.type, 'NOTICE_REMINDER'), (0, drizzle_orm_1.eq)(schema_1.notifications.entityType, 'notice'), (0, drizzle_orm_1.eq)(schema_1.notifications.entityId, row.id), (0, drizzle_orm_1.eq)(schema_1.notifications.read, false)))
                .limit(1);
            if (existingUnread.length === 0) {
                const [notif] = await db_1.db
                    .insert(schema_1.notifications)
                    .values({
                    title: `Notice Reminder: ${row.title}`,
                    message: row.description
                        ? String(row.description).slice(0, 140)
                        : `Reminder due for notice in ${row.category || 'General'}`,
                    type: 'NOTICE_REMINDER',
                    entityId: row.id,
                    entityType: 'notice',
                    read: false,
                })
                    .returning();
                createdNotifications.push(notif);
            }
        }
        res.json({
            triggeredCount: triggeredRows.length,
            triggeredNoticeIds: triggeredRows.map((r) => r.id),
            notifications: createdNotifications,
        });
    }
    catch (error) {
        console.error('[Noticeboard] Reminder check error:', error);
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.post('/:id/reminder', async (req, res) => {
    try {
        const action = typeof req.body?.action === 'string' ? req.body.action.toUpperCase() : '';
        if (!['COMPLETE', 'DISMISS', 'RESET'].includes(action)) {
            return res.status(400).json({ error: 'Invalid reminder action' });
        }
        const [existing] = await db_1.db.select().from(schema_1.notices).where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id));
        if (!existing) {
            return res.status(404).json({ error: 'Notice not found' });
        }
        const nextStatus = action === 'COMPLETE' ? 'COMPLETED' : action === 'DISMISS' ? 'DISMISSED' : existing.reminderAt ? 'PENDING' : 'NONE';
        const [updated] = await db_1.db
            .update(schema_1.notices)
            .set({
            reminderStatus: nextStatus,
            reminderNotifiedAt: action === 'RESET' ? null : existing.reminderNotifiedAt ?? new Date(),
            updatedAt: new Date(),
        })
            .where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id))
            .returning();
        if (action === 'COMPLETE' || action === 'DISMISS') {
            await db_1.db
                .update(schema_1.notifications)
                .set({ read: true })
                .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.notifications.type, 'NOTICE_REMINDER'), (0, drizzle_orm_1.eq)(schema_1.notifications.entityType, 'notice'), (0, drizzle_orm_1.eq)(schema_1.notifications.entityId, req.params.id)));
        }
        res.json(updated);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// =========================================================================
// REORDER, IMPORT, VIEW TRACKING, DUPLICATE, EMPTY TRASH
// =========================================================================
exports.noticesRouter.post('/reorder', async (req, res) => {
    try {
        const pinnedIds = Array.isArray(req.body?.pinnedIds) ? req.body.pinnedIds : [];
        const noticeIds = Array.isArray(req.body?.noticeIds) ? req.body.noticeIds : [];
        await db_1.db.transaction(async (tx) => {
            for (let i = 0; i < pinnedIds.length; i++) {
                await tx
                    .update(schema_1.notices)
                    .set({ pinOrder: i })
                    .where((0, drizzle_orm_1.eq)(schema_1.notices.id, pinnedIds[i]));
            }
            for (let i = 0; i < noticeIds.length; i++) {
                await tx
                    .update(schema_1.notices)
                    .set({ sortOrder: i })
                    .where((0, drizzle_orm_1.eq)(schema_1.notices.id, noticeIds[i]));
            }
        });
        res.json({ success: true });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.post('/import', async (req, res) => {
    try {
        const rawItems = Array.isArray(req.body)
            ? req.body
            : Array.isArray(req.body?.notices)
                ? req.body.notices
                : [];
        if (!Array.isArray(rawItems) || rawItems.length === 0) {
            return res.status(400).json({ error: 'No valid notices found in JSON payload' });
        }
        const cats = await ensureDefaultNoticeCategories();
        const { nextPinOrder, nextSortOrder } = await getNextOrderValues();
        let pinCursor = nextPinOrder;
        let sortCursor = nextSortOrder;
        const imported = [];
        await db_1.db.transaction(async (tx) => {
            for (const item of rawItems) {
                if (!item || typeof item !== 'object')
                    continue;
                const title = typeof item.title === 'string' && item.title.trim() ? item.title.trim() : 'Imported Notice';
                const rawCat = typeof item.category === 'string' && item.category.trim() ? item.category.trim() : 'General';
                let catRow = cats.find((c) => c.name.toLowerCase() === rawCat.toLowerCase());
                if (!catRow) {
                    const [newCat] = await tx
                        .insert(schema_1.noticeCategories)
                        .values({
                        name: rawCat,
                        color: typeof item.categoryColor === 'string' ? item.categoryColor : '#00d4aa',
                        isDefault: false,
                        sortOrder: cats.length + 1,
                    })
                        .returning();
                    catRow = newCat;
                    cats.push(newCat);
                }
                const priority = VALID_PRIORITIES.has(String(item.priority || '').toUpperCase())
                    ? String(item.priority).toUpperCase()
                    : 'MEDIUM';
                const contentFormat = VALID_CONTENT_FORMATS.has(String(item.contentFormat || '').toUpperCase())
                    ? String(item.contentFormat).toUpperCase()
                    : 'RICHTEXT';
                const reminderAt = parseOptionalDate(item.reminderAt);
                const expiresAt = parseOptionalDate(item.expiresAt);
                const pinned = Boolean(item.pinned);
                const [created] = await tx
                    .insert(schema_1.notices)
                    .values({
                    title,
                    description: typeof item.description === 'string' ? item.description : null,
                    content: typeof item.content === 'string' ? item.content : '',
                    contentFormat,
                    categoryId: catRow.id,
                    category: catRow.name,
                    priority,
                    important: Boolean(item.important),
                    color: typeof item.color === 'string' && item.color.trim() ? item.color.trim() : 'default',
                    tags: normalizeTags(item.tags),
                    attachments: normalizeAttachments(item.attachments),
                    pinned,
                    pinOrder: pinned ? pinCursor-- : 0,
                    sortOrder: sortCursor--,
                    reminderAt,
                    reminderStatus: reminderAt ? 'PENDING' : 'NONE',
                    reminderNotifiedAt: null,
                    expiresAt,
                    archived: Boolean(item.archived),
                })
                    .returning();
                imported.push(created);
            }
        });
        res.status(201).json({ importedCount: imported.length, items: imported });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.delete('/trash/empty', async (_req, res) => {
    try {
        const trashed = await db_1.db.select().from(schema_1.notices).where((0, drizzle_orm_1.isNotNull)(schema_1.notices.deletedAt));
        if (trashed.length === 0) {
            return res.json({ deletedCount: 0 });
        }
        const removedAttachments = trashed.flatMap((n) => (Array.isArray(n.attachments) ? n.attachments : []));
        await db_1.db.transaction(async (tx) => {
            await tx.delete(schema_1.notices).where((0, drizzle_orm_1.isNotNull)(schema_1.notices.deletedAt));
        });
        for (const n of trashed) {
            await (0, workingRegistry_1.removeWorkingReferencesForEntity)('NOTICE', n.id);
        }
        const remaining = await db_1.db.select({ attachments: schema_1.notices.attachments }).from(schema_1.notices);
        cleanupUnreferencedUploadedFiles(removedAttachments, remaining);
        res.json({ deletedCount: trashed.length });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.post('/:id/view', async (req, res) => {
    try {
        const [updated] = await db_1.db
            .update(schema_1.notices)
            .set({ lastViewedAt: new Date() })
            .where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id))
            .returning();
        if (!updated)
            return res.status(404).json({ error: 'Notice not found' });
        res.json(updated);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.post('/:id/duplicate', async (req, res) => {
    try {
        const [source] = await db_1.db.select().from(schema_1.notices).where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id));
        if (!source)
            return res.status(404).json({ error: 'Notice not found' });
        const { nextSortOrder } = await getNextOrderValues();
        const [copy] = await db_1.db
            .insert(schema_1.notices)
            .values({
            title: `${source.title} (Copy)`,
            description: source.description,
            content: source.content,
            contentFormat: source.contentFormat,
            categoryId: source.categoryId,
            category: source.category,
            priority: source.priority,
            important: source.important,
            color: source.color,
            tags: source.tags || [],
            attachments: source.attachments || [],
            pinned: false,
            pinOrder: 0,
            sortOrder: nextSortOrder,
            reminderAt: source.reminderAt,
            reminderStatus: source.reminderAt ? 'PENDING' : 'NONE',
            reminderNotifiedAt: null,
            expiresAt: source.expiresAt,
            archived: false,
            lastViewedAt: null,
        })
            .returning();
        res.status(201).json(copy);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// =========================================================================
// STANDARD NOTICE CRUD & SOFT DELETE
// =========================================================================
exports.noticesRouter.get('/', async (req, res) => {
    try {
        await ensureDefaultNoticeCategories();
        let records;
        if (req.query.deleted === 'true') {
            records = await db_1.db
                .select()
                .from(schema_1.notices)
                .where((0, drizzle_orm_1.isNotNull)(schema_1.notices.deletedAt))
                .orderBy((0, drizzle_orm_1.desc)(schema_1.notices.deletedAt));
        }
        else if (req.query.includeDeleted === 'true') {
            records = await db_1.db
                .select()
                .from(schema_1.notices)
                .orderBy((0, drizzle_orm_1.desc)(schema_1.notices.pinned), (0, drizzle_orm_1.asc)(schema_1.notices.pinOrder), (0, drizzle_orm_1.asc)(schema_1.notices.sortOrder), (0, drizzle_orm_1.desc)(schema_1.notices.createdAt));
        }
        else {
            records = await db_1.db
                .select()
                .from(schema_1.notices)
                .where((0, drizzle_orm_1.isNull)(schema_1.notices.deletedAt))
                .orderBy((0, drizzle_orm_1.desc)(schema_1.notices.pinned), (0, drizzle_orm_1.asc)(schema_1.notices.pinOrder), (0, drizzle_orm_1.asc)(schema_1.notices.sortOrder), (0, drizzle_orm_1.desc)(schema_1.notices.createdAt));
        }
        res.json(records);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.get('/:id', async (req, res) => {
    try {
        const [record] = await db_1.db.select().from(schema_1.notices).where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id));
        if (!record)
            return res.status(404).json({ error: 'Notice not found' });
        res.json(record);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.post('/', async (req, res) => {
    try {
        const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
        if (!title) {
            return res.status(400).json({ error: 'Notice title is required' });
        }
        const catMeta = await resolveCategoryMeta(req.body?.categoryId, req.body?.category);
        const { nextPinOrder, nextSortOrder } = await getNextOrderValues();
        const priorityRaw = String(req.body?.priority || 'MEDIUM').toUpperCase();
        const priority = VALID_PRIORITIES.has(priorityRaw) ? priorityRaw : 'MEDIUM';
        const formatRaw = String(req.body?.contentFormat || 'RICHTEXT').toUpperCase();
        const contentFormat = VALID_CONTENT_FORMATS.has(formatRaw) ? formatRaw : 'RICHTEXT';
        const reminderAt = parseOptionalDate(req.body?.reminderAt);
        const requestedRemStatus = String(req.body?.reminderStatus || '').toUpperCase();
        const reminderStatus = reminderAt
            ? VALID_REMINDER_STATUSES.has(requestedRemStatus) && requestedRemStatus !== 'NONE'
                ? requestedRemStatus
                : 'PENDING'
            : 'NONE';
        const expiresAt = parseOptionalDate(req.body?.expiresAt);
        const pinned = Boolean(req.body?.pinned);
        const [created] = await db_1.db
            .insert(schema_1.notices)
            .values({
            title,
            description: typeof req.body?.description === 'string' ? req.body.description : null,
            content: typeof req.body?.content === 'string' ? req.body.content : '',
            contentFormat,
            categoryId: catMeta.categoryId,
            category: catMeta.category,
            priority,
            important: Boolean(req.body?.important),
            color: typeof req.body?.color === 'string' && req.body.color.trim() ? req.body.color.trim() : 'default',
            tags: normalizeTags(req.body?.tags),
            attachments: normalizeAttachments(req.body?.attachments),
            pinned,
            pinOrder: typeof req.body?.pinOrder === 'number' ? req.body.pinOrder : pinned ? nextPinOrder : 0,
            sortOrder: typeof req.body?.sortOrder === 'number' ? req.body.sortOrder : nextSortOrder,
            reminderAt,
            reminderStatus,
            reminderNotifiedAt: null,
            expiresAt,
            archived: Boolean(req.body?.archived),
        })
            .returning();
        res.status(201).json(created);
    }
    catch (error) {
        console.error('[Noticeboard] POST error:', error);
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.put('/:id', async (req, res) => {
    try {
        const [existing] = await db_1.db.select().from(schema_1.notices).where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id));
        if (!existing)
            return res.status(404).json({ error: 'Notice not found' });
        const body = req.body || {};
        const updates = { updatedAt: new Date() };
        if (body.title !== undefined) {
            const nextTitle = typeof body.title === 'string' ? body.title.trim() : '';
            if (!nextTitle)
                return res.status(400).json({ error: 'Notice title cannot be empty' });
            updates.title = nextTitle;
        }
        if (body.description !== undefined) {
            updates.description = typeof body.description === 'string' ? body.description : null;
        }
        if (body.content !== undefined) {
            updates.content = typeof body.content === 'string' ? body.content : '';
        }
        if (body.contentFormat !== undefined) {
            const fmt = String(body.contentFormat).toUpperCase();
            if (VALID_CONTENT_FORMATS.has(fmt))
                updates.contentFormat = fmt;
        }
        if (body.categoryId !== undefined || body.category !== undefined) {
            const catMeta = await resolveCategoryMeta(body.categoryId ?? null, body.category ?? null);
            updates.categoryId = catMeta.categoryId;
            updates.category = catMeta.category;
        }
        if (body.priority !== undefined) {
            const p = String(body.priority).toUpperCase();
            if (VALID_PRIORITIES.has(p))
                updates.priority = p;
        }
        if (body.important !== undefined)
            updates.important = Boolean(body.important);
        if (body.color !== undefined) {
            updates.color = typeof body.color === 'string' && body.color.trim() ? body.color.trim() : 'default';
        }
        if (body.tags !== undefined)
            updates.tags = normalizeTags(body.tags);
        if (body.attachments !== undefined)
            updates.attachments = normalizeAttachments(body.attachments);
        if (body.pinned !== undefined) {
            const nextPinned = Boolean(body.pinned);
            updates.pinned = nextPinned;
            if (nextPinned && !existing.pinned) {
                const { nextPinOrder } = await getNextOrderValues();
                updates.pinOrder = nextPinOrder;
            }
        }
        if (typeof body.pinOrder === 'number')
            updates.pinOrder = body.pinOrder;
        if (typeof body.sortOrder === 'number')
            updates.sortOrder = body.sortOrder;
        if (body.archived !== undefined) {
            updates.archived = Boolean(body.archived);
            if (updates.archived)
                updates.pinned = false;
        }
        if (body.expiresAt !== undefined) {
            updates.expiresAt = parseOptionalDate(body.expiresAt);
        }
        if (body.reminderAt !== undefined) {
            const nextReminderAt = parseOptionalDate(body.reminderAt);
            const prevTime = existing.reminderAt ? new Date(existing.reminderAt).getTime() : null;
            const nextTime = nextReminderAt ? nextReminderAt.getTime() : null;
            updates.reminderAt = nextReminderAt;
            if (nextTime === null) {
                updates.reminderStatus = 'NONE';
                updates.reminderNotifiedAt = null;
            }
            else if (prevTime !== nextTime) {
                // Rescheduled reminder -> reset notification lock cleanly
                updates.reminderStatus =
                    VALID_REMINDER_STATUSES.has(String(body.reminderStatus || '').toUpperCase()) &&
                        String(body.reminderStatus).toUpperCase() !== 'NONE'
                        ? String(body.reminderStatus).toUpperCase()
                        : 'PENDING';
                updates.reminderNotifiedAt = null;
            }
        }
        if (body.reminderStatus !== undefined && body.reminderAt === undefined) {
            const rs = String(body.reminderStatus).toUpperCase();
            if (VALID_REMINDER_STATUSES.has(rs)) {
                updates.reminderStatus = rs;
                if (rs === 'PENDING') {
                    updates.reminderNotifiedAt = null;
                }
            }
        }
        if (body.deletedAt !== undefined) {
            updates.deletedAt = parseOptionalDate(body.deletedAt);
            if (updates.deletedAt)
                updates.pinned = false;
        }
        const [updated] = await db_1.db
            .update(schema_1.notices)
            .set(updates)
            .where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id))
            .returning();
        if (updated?.deletedAt) {
            await (0, workingRegistry_1.removeWorkingReferencesForEntity)('NOTICE', updated.id);
        }
        res.json(updated);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.noticesRouter.delete('/:id', async (req, res) => {
    try {
        const [existing] = await db_1.db.select().from(schema_1.notices).where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id));
        if (!existing)
            return res.status(404).json({ error: 'Notice not found' });
        let record;
        if (req.query.permanent === 'true') {
            const [deleted] = await db_1.db.delete(schema_1.notices).where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id)).returning();
            record = deleted;
            const removedAtts = Array.isArray(existing.attachments) ? existing.attachments : [];
            const remaining = await db_1.db.select({ attachments: schema_1.notices.attachments }).from(schema_1.notices);
            cleanupUnreferencedUploadedFiles(removedAtts, remaining);
        }
        else {
            const [softDeleted] = await db_1.db
                .update(schema_1.notices)
                .set({ deletedAt: new Date(), pinned: false, updatedAt: new Date() })
                .where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id))
                .returning();
            record = softDeleted;
        }
        await (0, workingRegistry_1.removeWorkingReferencesForEntity)('NOTICE', req.params.id);
        res.json({ success: true, record });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
