"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const crudRouter_1 = require("../utils/crudRouter");
const schema_1 = require("../db/schema");
const router = (0, express_1.Router)();
const DATE_AND_UUID_FIELDS = ['startDate', 'targetDate', 'completionDate', 'sourceIdeaId'];
function isValidHttpUrl(value) {
    try {
        const u = new URL(value);
        return u.protocol === 'http:' || u.protocol === 'https:';
    }
    catch {
        return false;
    }
}
router.use((req, res, next) => {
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
        if (req.body.startDate && req.body.targetDate) {
            if (new Date(req.body.targetDate).getTime() < new Date(req.body.startDate).getTime()) {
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
router.use('/', (0, crudRouter_1.createCrudRouter)(schema_1.projects, 'project'));
exports.default = router;
