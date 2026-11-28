"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const crudRouter_1 = require("../utils/crudRouter");
const schema_1 = require("../db/schema");
const router = (0, express_1.Router)();
const DATE_FIELDS = ['applicationDate', 'interviewDate', 'followUpDate', 'deadline'];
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
        for (const key of DATE_FIELDS) {
            if (req.body[key] === '')
                req.body[key] = null;
        }
        if (req.method === 'POST') {
            if (!req.body.company || !String(req.body.company).trim()) {
                return res.status(400).json({ error: 'Company name is required' });
            }
            if (!req.body.role || !String(req.body.role).trim()) {
                return res.status(400).json({ error: 'Role is required' });
            }
        }
        for (const urlField of ['jobUrl', 'companyWebsite']) {
            const val = req.body[urlField];
            if (val && typeof val === 'string' && val.trim() !== '' && !isValidHttpUrl(val.trim())) {
                return res.status(400).json({ error: `Invalid URL for ${urlField}` });
            }
        }
        if (req.body.recruiterEmail && typeof req.body.recruiterEmail === 'string' && req.body.recruiterEmail.trim() !== '') {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.recruiterEmail.trim())) {
                return res.status(400).json({ error: 'Invalid recruiter email address' });
            }
        }
    }
    next();
});
router.use('/', (0, crudRouter_1.createCrudRouter)(schema_1.applications, 'application'));
exports.default = router;
