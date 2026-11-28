import { Router } from 'express';
import { db } from '../db';
import { workingItems } from '../db/schema';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import {
  WORKING_ENTITY_CONFIG,
  WorkingCategoryGroup,
  WorkingEntityType,
  getRequestUserId,
  isValidUuid,
  parseEntityType,
} from '../utils/workingRegistry';

const router = Router();

const PRIORITY_RANK: Record<string, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const VALID_CATEGORIES = new Set<WorkingCategoryGroup | 'ALL'>([
  'ALL',
  'PROJECTS',
  'TASKS',
  'GOALS',
  'IDEAS',
  'APPLICATIONS',
  'LEARNING',
  'NOTES',
  'OTHER',
]);

export interface HydratedWorkingItem {
  id: string;
  entityType: WorkingEntityType;
  entityId: string;
  categoryGroup: WorkingCategoryGroup;
  sectionLabel: string;
  routePath: string;
  resourceKey: string;
  supportsDelete: boolean;
  addedAt: Date;
  title: string;
  description: string | null;
  status: string | null;
  priority: string | null;
  tags: string[];
  category: string | null;
  progress: number | null;
  dueDate: Date | string | null;
  updatedAt: Date | string | null;
  entity: any;
}

function emptyCategoryCounts(): Record<WorkingCategoryGroup | 'ALL', number> {
  return {
    ALL: 0,
    PROJECTS: 0,
    TASKS: 0,
    GOALS: 0,
    IDEAS: 0,
    APPLICATIONS: 0,
    LEARNING: 0,
    NOTES: 0,
    OTHER: 0,
  };
}

async function fetchOriginalEntity(entityType: WorkingEntityType, entityId: string) {
  const config = WORKING_ENTITY_CONFIG[entityType];
  const whereClause = config.hasDeletedAt
    ? and(eq(config.table.id, entityId), isNull(config.table.deletedAt))
    : eq(config.table.id, entityId);
  const rows = (await db.select().from(config.table).where(whereClause)) as any[];
  return rows[0] || null;
}

async function hydrateWorkingItemsForUser(userId: string) {
  const rows = await db
    .select()
    .from(workingItems)
    .where(eq(workingItems.userId, userId))
    .orderBy(desc(workingItems.createdAt));

  if (rows.length === 0) {
    return {
      allItems: [] as HydratedWorkingItem[],
      stats: { total: 0, projects: 0, tasks: 0, other: 0 },
      categoryCounts: emptyCategoryCounts(),
    };
  }

  // Group entityIds by entityType for batched queries
  const groupedIds = new Map<WorkingEntityType, string[]>();
  const invalidRowIds: string[] = [];

  for (const row of rows) {
    const parsedType = parseEntityType(row.entityType);
    if (!parsedType || !isValidUuid(row.entityId)) {
      invalidRowIds.push(row.id);
      continue;
    }
    const list = groupedIds.get(parsedType) || [];
    list.push(row.entityId);
    groupedIds.set(parsedType, list);
  }

  const fetchedByKey = new Map<string, any>();

  await Promise.all(
    Array.from(groupedIds.entries()).map(async ([entityType, ids]) => {
      const config = WORKING_ENTITY_CONFIG[entityType];
      const uniqueIds = Array.from(new Set(ids));
      if (uniqueIds.length === 0) return;

      const whereClause = config.hasDeletedAt
        ? and(inArray(config.table.id, uniqueIds), isNull(config.table.deletedAt))
        : inArray(config.table.id, uniqueIds);

      const records = (await db.select().from(config.table).where(whereClause)) as any[];
      for (const rec of records) {
        fetchedByKey.set(`${entityType}:${rec.id}`, rec);
      }
    })
  );

  const staleIds: string[] = [...invalidRowIds];
  const allItems: HydratedWorkingItem[] = [];

  for (const row of rows) {
    const entityType = parseEntityType(row.entityType);
    if (!entityType) continue;
    const rec = fetchedByKey.get(`${entityType}:${row.entityId}`);
    if (!rec) {
      staleIds.push(row.id);
      continue;
    }
    const config = WORKING_ENTITY_CONFIG[entityType];
    const meta = config.extractMeta(rec);
    allItems.push({
      id: row.id,
      entityType,
      entityId: row.entityId,
      categoryGroup: config.categoryGroup,
      sectionLabel: config.sectionLabel,
      routePath: config.routePath,
      resourceKey: config.resourceKey,
      supportsDelete: config.supportsDelete,
      addedAt: row.createdAt,
      ...meta,
      entity: rec,
    });
  }

  // Clean up orphaned/deleted entity references safely
  if (staleIds.length > 0) {
    await db
      .delete(workingItems)
      .where(and(eq(workingItems.userId, userId), inArray(workingItems.id, staleIds)));
  }

  const categoryCounts = emptyCategoryCounts();
  let projectsCount = 0;
  let tasksCount = 0;
  let otherCount = 0;

  for (const item of allItems) {
    categoryCounts.ALL += 1;
    categoryCounts[item.categoryGroup] += 1;
    if (item.categoryGroup === 'PROJECTS') {
      projectsCount += 1;
    } else if (item.categoryGroup === 'TASKS') {
      tasksCount += 1;
    } else {
      otherCount += 1;
    }
  }

  return {
    allItems,
    stats: {
      total: allItems.length,
      projects: projectsCount,
      tasks: tasksCount,
      other: otherCount,
    },
    categoryCounts,
  };
}

// GET /api/working - Fetch all Working items with optional search, category filter, and sorting
router.get('/', async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const { allItems, stats, categoryCounts } = await hydrateWorkingItemsForUser(userId);

    const rawCategory = typeof req.query.category === 'string' ? req.query.category.trim().toUpperCase() : 'ALL';
    const category = VALID_CATEGORIES.has(rawCategory as any) ? rawCategory : 'ALL';
    const query = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim().toLowerCase() : 'recent';
    const dir = req.query.dir === 'asc' ? 'asc' : req.query.dir === 'desc' ? 'desc' : sort === 'alpha' ? 'asc' : 'desc';

    let filtered = allItems.filter((item) => {
      if (category !== 'ALL' && item.categoryGroup !== category) return false;
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        (item.description && item.description.toLowerCase().includes(query)) ||
        item.sectionLabel.toLowerCase().includes(query) ||
        (item.category && item.category.toLowerCase().includes(query)) ||
        item.tags.some((t) => t.toLowerCase().includes(query))
      );
    });

    filtered = [...filtered].sort((a, b) => {
      if (sort === 'alpha') {
        const cmp = a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
        return dir === 'asc' ? cmp : -cmp;
      }
      if (sort === 'priority') {
        const rankA = a.priority ? PRIORITY_RANK[a.priority.toUpperCase()] || 0 : -1;
        const rankB = b.priority ? PRIORITY_RANK[b.priority.toUpperCase()] || 0 : -1;
        if (rankA === -1 && rankB !== -1) return 1;
        if (rankB === -1 && rankA !== -1) return -1;
        if (rankA !== rankB) {
          return dir === 'asc' ? rankA - rankB : rankB - rankA;
        }
        return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
      }
      // Default: recently added
      const timeA = new Date(a.addedAt).getTime();
      const timeB = new Date(b.addedAt).getTime();
      return dir === 'asc' ? timeA - timeB : timeB - timeA;
    });

    res.json({
      items: filtered,
      stats,
      categoryCounts,
    });
  } catch (error: any) {
    console.error('GET /api/working error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch working items' });
  }
});

// GET /api/working/stats - Fetch Working statistics dynamically
router.get('/stats', async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const { stats, categoryCounts } = await hydrateWorkingItemsForUser(userId);
    res.json({ ...stats, categoryCounts });
  } catch (error: any) {
    console.error('GET /api/working/stats error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch working stats' });
  }
});

// GET /api/working/ids - Lightweight list of active Working references
router.get('/ids', async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const { allItems, stats, categoryCounts } = await hydrateWorkingItemsForUser(userId);
    res.json({
      items: allItems.map((item) => ({
        id: item.id,
        entityType: item.entityType,
        entityId: item.entityId,
        addedAt: item.addedAt,
      })),
      stats,
      categoryCounts,
    });
  } catch (error: any) {
    console.error('GET /api/working/ids error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch working IDs' });
  }
});

// GET /api/working/item/:entityType/:entityId - Open original record using original ID
router.get('/item/:entityType/:entityId', async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const entityType = parseEntityType(req.params.entityType);
    const entityId = req.params.entityId;

    if (!entityType) {
      return res.status(400).json({ error: 'Invalid entityType' });
    }
    if (!isValidUuid(entityId)) {
      return res.status(400).json({ error: 'Invalid entityId format' });
    }

    const record = await fetchOriginalEntity(entityType, entityId);
    if (!record) {
      await db
        .delete(workingItems)
        .where(
          and(
            eq(workingItems.userId, userId),
            eq(workingItems.entityType, entityType),
            eq(workingItems.entityId, entityId)
          )
        );
      return res.status(404).json({ error: 'Original record not found or deleted' });
    }

    const [workingRow] = await db
      .select()
      .from(workingItems)
      .where(
        and(
          eq(workingItems.userId, userId),
          eq(workingItems.entityType, entityType),
          eq(workingItems.entityId, entityId)
        )
      );

    const config = WORKING_ENTITY_CONFIG[entityType];
    const meta = config.extractMeta(record);

    res.json({
      inWorking: Boolean(workingRow),
      workingItem: workingRow || null,
      entityType,
      entityId,
      categoryGroup: config.categoryGroup,
      sectionLabel: config.sectionLabel,
      routePath: config.routePath,
      resourceKey: config.resourceKey,
      supportsDelete: config.supportsDelete,
      ...meta,
      entity: record,
    });
  } catch (error: any) {
    console.error('GET /api/working/item error:', error);
    res.status(500).json({ error: error.message || 'Failed to load original record' });
  }
});

// POST /api/working - Add an item to Working
router.post('/', async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const entityType = parseEntityType(req.body?.entityType);
    const entityId = req.body?.entityId;

    if (!entityType) {
      return res.status(400).json({ error: 'Invalid or unsupported entityType' });
    }
    if (!isValidUuid(entityId)) {
      return res.status(400).json({ error: 'Invalid entityId format' });
    }

    const original = await fetchOriginalEntity(entityType, entityId);
    if (!original) {
      return res.status(404).json({ error: 'Original record not found or deleted' });
    }

    const inserted = await db
      .insert(workingItems)
      .values({
        userId,
        entityType,
        entityId,
      })
      .onConflictDoNothing({
        target: [workingItems.userId, workingItems.entityType, workingItems.entityId],
      })
      .returning();

    const [workingRow] =
      inserted.length > 0
        ? inserted
        : await db
            .select()
            .from(workingItems)
            .where(
              and(
                eq(workingItems.userId, userId),
                eq(workingItems.entityType, entityType),
                eq(workingItems.entityId, entityId)
              )
            );

    const config = WORKING_ENTITY_CONFIG[entityType];
    const meta = config.extractMeta(original);

    res.status(inserted.length > 0 ? 201 : 200).json({
      added: true,
      alreadyExists: inserted.length === 0,
      workingItem: workingRow,
      item: {
        id: workingRow.id,
        entityType,
        entityId,
        categoryGroup: config.categoryGroup,
        sectionLabel: config.sectionLabel,
        routePath: config.routePath,
        resourceKey: config.resourceKey,
        supportsDelete: config.supportsDelete,
        addedAt: workingRow.createdAt,
        ...meta,
        entity: original,
      },
    });
  } catch (error: any) {
    console.error('POST /api/working error:', error);
    res.status(500).json({ error: error.message || 'Failed to add item to Working' });
  }
});

// POST /api/working/toggle - Toggle or set Working state atomically
router.post('/toggle', async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const entityType = parseEntityType(req.body?.entityType);
    const entityId = req.body?.entityId;
    const requestedActive = req.body?.active;

    if (!entityType) {
      return res.status(400).json({ error: 'Invalid or unsupported entityType' });
    }
    if (!isValidUuid(entityId)) {
      return res.status(400).json({ error: 'Invalid entityId format' });
    }

    const [existing] = await db
      .select()
      .from(workingItems)
      .where(
        and(
          eq(workingItems.userId, userId),
          eq(workingItems.entityType, entityType),
          eq(workingItems.entityId, entityId)
        )
      );

    const shouldBeActive = typeof requestedActive === 'boolean' ? requestedActive : !existing;

    if (shouldBeActive) {
      const original = await fetchOriginalEntity(entityType, entityId);
      if (!original) {
        if (existing) {
          await db.delete(workingItems).where(eq(workingItems.id, existing.id));
        }
        return res.status(404).json({ error: 'Original record not found or deleted' });
      }

      const inserted = await db
        .insert(workingItems)
        .values({ userId, entityType, entityId })
        .onConflictDoNothing({
          target: [workingItems.userId, workingItems.entityType, workingItems.entityId],
        })
        .returning();

      const workingRow =
        inserted[0] ||
        existing ||
        (
          await db
            .select()
            .from(workingItems)
            .where(
              and(
                eq(workingItems.userId, userId),
                eq(workingItems.entityType, entityType),
                eq(workingItems.entityId, entityId)
              )
            )
        )[0];

      const config = WORKING_ENTITY_CONFIG[entityType];
      const meta = config.extractMeta(original);

      return res.json({
        active: true,
        workingItem: workingRow,
        item: {
          id: workingRow.id,
          entityType,
          entityId,
          categoryGroup: config.categoryGroup,
          sectionLabel: config.sectionLabel,
          routePath: config.routePath,
          resourceKey: config.resourceKey,
          supportsDelete: config.supportsDelete,
          addedAt: workingRow.createdAt,
          ...meta,
          entity: original,
        },
      });
    } else {
      await db
        .delete(workingItems)
        .where(
          and(
            eq(workingItems.userId, userId),
            eq(workingItems.entityType, entityType),
            eq(workingItems.entityId, entityId)
          )
        );
      return res.json({
        active: false,
        workingItem: null,
        item: null,
      });
    }
  } catch (error: any) {
    console.error('POST /api/working/toggle error:', error);
    res.status(500).json({ error: error.message || 'Failed to toggle Working state' });
  }
});

// DELETE /api/working/:entityType/:entityId - Remove an item from Working
router.delete('/:entityType/:entityId', async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const entityType = parseEntityType(req.params.entityType);
    const entityId = req.params.entityId;

    if (!entityType) {
      return res.status(400).json({ error: 'Invalid or unsupported entityType' });
    }
    if (!isValidUuid(entityId)) {
      return res.status(400).json({ error: 'Invalid entityId format' });
    }

    const deleted = await db
      .delete(workingItems)
      .where(
        and(
          eq(workingItems.userId, userId),
          eq(workingItems.entityType, entityType),
          eq(workingItems.entityId, entityId)
        )
      )
      .returning();

    res.json({ success: true, removed: deleted.length > 0 });
  } catch (error: any) {
    console.error('DELETE /api/working error:', error);
    res.status(500).json({ error: error.message || 'Failed to remove item from Working' });
  }
});

export default router;
