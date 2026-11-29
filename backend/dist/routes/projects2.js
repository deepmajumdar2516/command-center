"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.projects2Router = void 0;
const express_1 = require("express");
const crudRouter_1 = require("../utils/crudRouter");
const schema_1 = require("../db/schema");
const db_1 = require("../db");
const drizzle_orm_1 = require("drizzle-orm");
const DATE_AND_UUID_FIELDS = ['startDate', 'dueDate', 'completionDate', 'sourceIdeaId'];
function isValidHttpUrl(value) {
    try {
        const u = new URL(value);
        return u.protocol === 'http:' || u.protocol === 'https:';
    }
    catch {
        return false;
    }
}
exports.projects2Router = (0, express_1.Router)();
exports.projects2Router.use((req, res, next) => {
    if ((req.method === 'POST' || req.method === 'PUT') && req.body && typeof req.body === 'object') {
        for (const key of DATE_AND_UUID_FIELDS) {
            if (req.body[key] === '')
                req.body[key] = null;
        }
        if (req.method === 'POST' && (!req.body.name || !String(req.body.name).trim())) {
            return res.status(400).json({ error: 'Project name is required' });
        }
        if (req.body.progress !== undefined && req.body.progress !== null) {
            const p = Number(req.body.progress);
            if (Number.isNaN(p) || p < 0 || p > 100) {
                return res.status(400).json({ error: 'Progress must be between 0 and 100' });
            }
            req.body.progress = Math.round(p);
        }
        if (req.body.startDate && req.body.dueDate) {
            if (new Date(req.body.dueDate).getTime() < new Date(req.body.startDate).getTime()) {
                return res.status(400).json({ error: 'Due Date cannot be earlier than Start Date' });
            }
        }
        if (req.body.githubRepo && typeof req.body.githubRepo === 'string' && req.body.githubRepo.trim() !== '') {
            if (!isValidHttpUrl(req.body.githubRepo.trim())) {
                return res.status(400).json({ error: 'Invalid GitHub Repository URL' });
            }
        }
    }
    next();
});
// Add custom endpoints to get files and links (filtering out deleted items)
exports.projects2Router.get("/:id/files", async (req, res) => {
    try {
        const files = await db_1.db.select().from(schema_1.project2Files).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.project2Files.projectId, req.params.id), (0, drizzle_orm_1.isNull)(schema_1.project2Files.deletedAt)));
        res.json(files);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.projects2Router.get("/:id/links", async (req, res) => {
    try {
        const links = await db_1.db.select().from(schema_1.project2Links).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.project2Links.projectId, req.params.id), (0, drizzle_orm_1.isNull)(schema_1.project2Links.deletedAt)));
        res.json(links);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.projects2Router.use('/', (0, crudRouter_1.createCrudRouter)(schema_1.projects2, 'project2'));
