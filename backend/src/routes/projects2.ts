import { Router } from "express";
import { createCrudRouter } from "../utils/crudRouter";
import { projects2, project2Files, project2Links } from "../db/schema";
import { db } from "../db";
import { eq, isNull, and } from "drizzle-orm";

const DATE_AND_UUID_FIELDS = ['startDate', 'dueDate', 'completionDate', 'sourceIdeaId'];

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export const projects2Router = Router();

projects2Router.use((req, res, next) => {
  if ((req.method === 'POST' || req.method === 'PUT') && req.body && typeof req.body === 'object') {
    for (const key of DATE_AND_UUID_FIELDS) {
      if (req.body[key] === '') req.body[key] = null;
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
projects2Router.get("/:id/files", async (req, res) => {
  try {
    const files = await db.select().from(project2Files).where(
      and(eq(project2Files.projectId, req.params.id), isNull(project2Files.deletedAt))
    );
    res.json(files);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

projects2Router.get("/:id/links", async (req, res) => {
  try {
    const links = await db.select().from(project2Links).where(
      and(eq(project2Links.projectId, req.params.id), isNull(project2Links.deletedAt))
    );
    res.json(links);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

projects2Router.use('/', createCrudRouter(projects2, 'project2'));
