"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.noticesRouter = void 0;
const express_1 = require("express");
const drizzle_orm_1 = require("drizzle-orm");
const db_1 = require("../db");
const schema_1 = require("../db/schema");
const workingRegistry_1 = require("../utils/workingRegistry");
exports.noticesRouter = (0, express_1.Router)();
function deriveTitle(content, explicitTitle) {
    if (typeof explicitTitle === 'string' && explicitTitle.trim()) {
        return explicitTitle.trim().slice(0, 120);
    }
    if (typeof content === 'string') {
        const firstLine = content
            .split(/\r?\n/)
            .map((line) => line.trim())
            .find(Boolean);
        if (firstLine) {
            return firstLine.length > 90 ? `${firstLine.slice(0, 87)}...` : firstLine;
        }
    }
    return 'Quick Note';
}
exports.noticesRouter.get('/', async (req, res) => {
    try {
        const records = req.query.deleted === 'true'
            ? await db_1.db
                .select()
                .from(schema_1.notices)
                .where((0, drizzle_orm_1.isNotNull)(schema_1.notices.deletedAt))
                .orderBy((0, drizzle_orm_1.desc)(schema_1.notices.deletedAt))
            : await db_1.db
                .select()
                .from(schema_1.notices)
                .where((0, drizzle_orm_1.isNull)(schema_1.notices.deletedAt))
                .orderBy((0, drizzle_orm_1.desc)(schema_1.notices.pinned), (0, drizzle_orm_1.desc)(schema_1.notices.createdAt));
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
        const rawContent = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
        const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
        if (!rawContent && !rawTitle) {
            return res.status(400).json({ error: 'Please write something before saving' });
        }
        const content = rawContent || rawTitle;
        const title = deriveTitle(content, rawTitle);
        const [created] = await db_1.db
            .insert(schema_1.notices)
            .values({
            title,
            content,
            pinned: Boolean(req.body?.pinned),
        })
            .returning();
        res.status(201).json(created);
    }
    catch (error) {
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
        if (body.content !== undefined) {
            const nextContent = typeof body.content === 'string' ? body.content.trim() : '';
            if (!nextContent && !(typeof body.title === 'string' && body.title.trim())) {
                return res.status(400).json({ error: 'Note text cannot be empty' });
            }
            updates.content = nextContent;
            if (body.title === undefined) {
                updates.title = deriveTitle(nextContent);
            }
        }
        if (body.title !== undefined) {
            updates.title = deriveTitle(updates.content ?? existing.content, body.title);
        }
        if (body.pinned !== undefined) {
            updates.pinned = Boolean(body.pinned);
        }
        if (body.deletedAt !== undefined) {
            updates.deletedAt =
                body.deletedAt === null || body.deletedAt === ''
                    ? null
                    : new Date(body.deletedAt);
            if (updates.deletedAt) {
                updates.pinned = false;
            }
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
        let record;
        if (req.query.permanent === 'true') {
            const [deleted] = await db_1.db.delete(schema_1.notices).where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id)).returning();
            record = deleted;
        }
        else {
            const [softDeleted] = await db_1.db
                .update(schema_1.notices)
                .set({ deletedAt: new Date(), pinned: false, updatedAt: new Date() })
                .where((0, drizzle_orm_1.eq)(schema_1.notices.id, req.params.id))
                .returning();
            record = softDeleted;
        }
        if (!record)
            return res.status(404).json({ error: 'Notice not found' });
        await (0, workingRegistry_1.removeWorkingReferencesForEntity)('NOTICE', req.params.id);
        res.json({ success: true, record });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
