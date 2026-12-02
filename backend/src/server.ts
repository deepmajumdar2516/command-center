import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { db, pool } from './db';
import { sql } from 'drizzle-orm';
import { activityLogs } from './db/schema';

import tasksRouter from './routes/tasks';
import { projects2Router } from './routes/projects2';
import { project2FilesRouter } from './routes/project2Files';
import { project2LinksRouter } from './routes/project2Links';
import notesRouter from './routes/notes';
import calendarRouter from './routes/calendar';
import ideasRouter from './routes/ideas';
import applicationsRouter from './routes/applications';
import learningRouter from './routes/learning';
import worksheetsRouter from './routes/worksheets';
import goalsRouter from './routes/goals';
import settingsRouter from './routes/settings';
import activityRouter from './routes/activity';

import { whiteboardsRouter } from './routes/whiteboards';
import { whiteboards2Router } from './routes/whiteboards2';
import { searchRouter } from './routes/search';
import { notificationsRouter } from './routes/notifications';
import { analyticsRouter } from './routes/analytics';
import { backupRouter } from './routes/backup';
import workingRouter from './routes/working';
import { noticesRouter, ensureDefaultNoticeCategories } from './routes/notices';

import path from 'path';
import basicAuth from 'express-basic-auth';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Basic Authentication for production
if (process.env.AUTH_USERNAME && process.env.AUTH_PASSWORD) {
  app.use(basicAuth({
    users: { [process.env.AUTH_USERNAME]: process.env.AUTH_PASSWORD },
    challenge: true,
  }));
}

app.use('/uploads', express.static(path.join(__dirname, '../../uploads')));

app.get('/api/health', async (req, res) => {
  try {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL environment variable is missing on Render!');
    }
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout waiting for Neon database to wake up')), 15000));
    await Promise.race([pool.query('SELECT 1'), timeout]);
    res.json({ status: 'ok', database: 'connected' });
  } catch (error: any) {
    console.error('[Health Check] Database connection failed:', error);
    res.status(200).json({ status: 'error', database: 'offline', error: error.message || String(error) });
  }
});

app.use('/api/tasks', tasksRouter);
app.use('/api/projects2', projects2Router);
app.use('/api/project2Files', project2FilesRouter);
app.use('/api/project2Links', project2LinksRouter);
app.use('/api/notes', notesRouter);
app.use('/api/calendar', calendarRouter);
app.use('/api/ideas', ideasRouter);
app.use('/api/applications', applicationsRouter);
app.use('/api/learning', learningRouter);
app.use('/api/worksheets', worksheetsRouter);
app.use('/api/goals', goalsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/activity', activityRouter);
app.use('/api/whiteboards', whiteboardsRouter);
app.use('/api/whiteboards2', whiteboards2Router);
app.use('/api/search', searchRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/backup', backupRouter);
app.use('/api/working', workingRouter);
app.use('/api/notices', noticesRouter);

async function ensureSchemaUpdates() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "working_items" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" text DEFAULT 'global' NOT NULL,
        "entity_type" text NOT NULL,
        "entity_id" uuid NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "working_items_user_entity_unique_idx"
        ON "working_items" ("user_id", "entity_type", "entity_id");
      CREATE INDEX IF NOT EXISTS "working_items_user_created_idx"
        ON "working_items" ("user_id", "created_at");

      CREATE TABLE IF NOT EXISTS "notice_categories" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "name" text NOT NULL,
        "color" text DEFAULT '#00d4aa' NOT NULL,
        "is_default" boolean DEFAULT false NOT NULL,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS "notices" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "title" text NOT NULL,
        "description" text,
        "content" text,
        "content_format" text DEFAULT 'RICHTEXT' NOT NULL,
        "category_id" uuid,
        "category" text DEFAULT 'General' NOT NULL,
        "priority" text DEFAULT 'MEDIUM' NOT NULL,
        "important" boolean DEFAULT false NOT NULL,
        "color" text DEFAULT 'default' NOT NULL,
        "tags" json DEFAULT '[]'::json,
        "attachments" json DEFAULT '[]'::json,
        "pinned" boolean DEFAULT false NOT NULL,
        "pin_order" integer DEFAULT 0 NOT NULL,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "reminder_at" timestamp,
        "reminder_status" text DEFAULT 'NONE' NOT NULL,
        "reminder_notified_at" timestamp,
        "expires_at" timestamp,
        "archived" boolean DEFAULT false NOT NULL,
        "last_viewed_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL,
        "deleted_at" timestamp
      );
      CREATE INDEX IF NOT EXISTS "notices_pinned_order_idx"
        ON "notices" ("pinned", "pin_order", "sort_order");
      CREATE INDEX IF NOT EXISTS "notices_reminder_idx"
        ON "notices" ("reminder_at", "reminder_status");

      ALTER TABLE "projects2" ADD COLUMN IF NOT EXISTS "completion_date" timestamp;
      ALTER TABLE "projects2" ADD COLUMN IF NOT EXISTS "tech_stack" json;
      ALTER TABLE "projects2" ADD COLUMN IF NOT EXISTS "notes" text;
      ALTER TABLE "projects2" ADD COLUMN IF NOT EXISTS "project_goals" text;
      ALTER TABLE "projects2" ADD COLUMN IF NOT EXISTS "github_repo" text;
      ALTER TABLE "projects2" ADD COLUMN IF NOT EXISTS "additional_notes" text;
      ALTER TABLE "projects2" ADD COLUMN IF NOT EXISTS "source_idea_id" uuid;
    `);
    await ensureDefaultNoticeCategories();
  } catch (error) {
    console.error('[Startup] Failed to ensure schema updates:', error);
  }
}

void ensureSchemaUpdates();

// Serve frontend in production
const frontendPath = path.join(__dirname, '../../frontend/dist');
app.use(express.static(frontendPath));

app.use((req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// touch
