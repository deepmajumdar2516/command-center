"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const db_1 = require("./db");
const tasks_1 = __importDefault(require("./routes/tasks"));
const projects2_1 = require("./routes/projects2");
const project2Files_1 = require("./routes/project2Files");
const project2Links_1 = require("./routes/project2Links");
const notes_1 = __importDefault(require("./routes/notes"));
const calendar_1 = __importDefault(require("./routes/calendar"));
const ideas_1 = __importDefault(require("./routes/ideas"));
const applications_1 = __importDefault(require("./routes/applications"));
const learning_1 = __importDefault(require("./routes/learning"));
const worksheets_1 = __importDefault(require("./routes/worksheets"));
const goals_1 = __importDefault(require("./routes/goals"));
const settings_1 = __importDefault(require("./routes/settings"));
const activity_1 = __importDefault(require("./routes/activity"));
const whiteboards_1 = require("./routes/whiteboards");
const whiteboards2_1 = require("./routes/whiteboards2");
const search_1 = require("./routes/search");
const notifications_1 = require("./routes/notifications");
const analytics_1 = require("./routes/analytics");
const backup_1 = require("./routes/backup");
const working_1 = __importDefault(require("./routes/working"));
const notices_1 = require("./routes/notices");
const path_1 = __importDefault(require("path"));
const express_basic_auth_1 = __importDefault(require("express-basic-auth"));
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 5000;
app.use((0, cors_1.default)());
app.use(express_1.default.json({ limit: '50mb' }));
// Basic Authentication for production
if (process.env.AUTH_USERNAME && process.env.AUTH_PASSWORD) {
    app.use((0, express_basic_auth_1.default)({
        users: { [process.env.AUTH_USERNAME]: process.env.AUTH_PASSWORD },
        challenge: true,
    }));
}
app.use('/uploads', express_1.default.static(path_1.default.join(__dirname, '../../uploads')));
app.get('/api/health', async (req, res) => {
    try {
        if (!process.env.DATABASE_URL) {
            throw new Error('DATABASE_URL environment variable is missing on Render!');
        }
        const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout waiting for Neon database to wake up')), 15000));
        await Promise.race([db_1.pool.query('SELECT 1'), timeout]);
        res.json({ status: 'ok', database: 'connected' });
    }
    catch (error) {
        console.error('[Health Check] Database connection failed:', error);
        res.status(200).json({ status: 'error', database: 'offline', error: error.message || String(error) });
    }
});
app.use('/api/tasks', tasks_1.default);
app.use('/api/projects2', projects2_1.projects2Router);
app.use('/api/project2Files', project2Files_1.project2FilesRouter);
app.use('/api/project2Links', project2Links_1.project2LinksRouter);
app.use('/api/notes', notes_1.default);
app.use('/api/calendar', calendar_1.default);
app.use('/api/ideas', ideas_1.default);
app.use('/api/applications', applications_1.default);
app.use('/api/learning', learning_1.default);
app.use('/api/worksheets', worksheets_1.default);
app.use('/api/goals', goals_1.default);
app.use('/api/settings', settings_1.default);
app.use('/api/activity', activity_1.default);
app.use('/api/whiteboards', whiteboards_1.whiteboardsRouter);
app.use('/api/whiteboards2', whiteboards2_1.whiteboards2Router);
app.use('/api/search', search_1.searchRouter);
app.use('/api/notifications', notifications_1.notificationsRouter);
app.use('/api/analytics', analytics_1.analyticsRouter);
app.use('/api/backup', backup_1.backupRouter);
app.use('/api/working', working_1.default);
app.use('/api/notices', notices_1.noticesRouter);
async function ensureSchemaUpdates() {
    try {
        await db_1.pool.query(`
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
        await (0, notices_1.ensureDefaultNoticeCategories)();
    }
    catch (error) {
        console.error('[Startup] Failed to ensure schema updates:', error);
    }
}
void ensureSchemaUpdates();
// Serve frontend in production
const frontendPath = path_1.default.join(__dirname, '../../frontend/dist');
app.use(express_1.default.static(frontendPath));
app.use((req, res) => {
    res.sendFile(path_1.default.join(frontendPath, 'index.html'));
});
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
// touch
