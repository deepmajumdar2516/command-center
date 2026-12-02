import { Router } from 'express';
import { desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { db } from '../db';
import { notices } from '../db/schema';
import { removeWorkingReferencesForEntity } from '../utils/workingRegistry';

export const noticesRouter = Router();

function deriveTitle(content?: string | null, explicitTitle?: string | null): string {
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

noticesRouter.get('/', async (req, res) => {
  try {
    const records =
      req.query.deleted === 'true'
        ? await db
            .select()
            .from(notices)
            .where(isNotNull(notices.deletedAt))
            .orderBy(desc(notices.deletedAt))
        : await db
            .select()
            .from(notices)
            .where(isNull(notices.deletedAt))
            .orderBy(desc(notices.pinned), desc(notices.createdAt));

    res.json(records);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

noticesRouter.get('/:id', async (req, res) => {
  try {
    const [record] = await db.select().from(notices).where(eq(notices.id, req.params.id));
    if (!record) return res.status(404).json({ error: 'Notice not found' });
    res.json(record);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

noticesRouter.post('/', async (req, res) => {
  try {
    const rawContent = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';

    if (!rawContent && !rawTitle) {
      return res.status(400).json({ error: 'Please write something before saving' });
    }

    const content = rawContent || rawTitle;
    const title = deriveTitle(content, rawTitle);

    const [created] = await db
      .insert(notices)
      .values({
        title,
        content,
        pinned: Boolean(req.body?.pinned),
      })
      .returning();

    res.status(201).json(created);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

noticesRouter.put('/:id', async (req, res) => {
  try {
    const [existing] = await db.select().from(notices).where(eq(notices.id, req.params.id));
    if (!existing) return res.status(404).json({ error: 'Notice not found' });

    const body = req.body || {};
    const updates: Record<string, any> = { updatedAt: new Date() };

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

    const [updated] = await db
      .update(notices)
      .set(updates)
      .where(eq(notices.id, req.params.id))
      .returning();

    if (updated?.deletedAt) {
      await removeWorkingReferencesForEntity('NOTICE', updated.id);
    }

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

noticesRouter.delete('/:id', async (req, res) => {
  try {
    let record;
    if (req.query.permanent === 'true') {
      const [deleted] = await db.delete(notices).where(eq(notices.id, req.params.id)).returning();
      record = deleted;
    } else {
      const [softDeleted] = await db
        .update(notices)
        .set({ deletedAt: new Date(), pinned: false, updatedAt: new Date() })
        .where(eq(notices.id, req.params.id))
        .returning();
      record = softDeleted;
    }

    if (!record) return res.status(404).json({ error: 'Notice not found' });
    await removeWorkingReferencesForEntity('NOTICE', req.params.id);
    res.json({ success: true, record });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});
