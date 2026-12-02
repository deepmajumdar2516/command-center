import { pgTable, uuid, text, timestamp, boolean, integer, json, uniqueIndex, index } from "drizzle-orm/pg-core";

export const tasks = pgTable("tasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").notNull().default("TODO"),
  priority: text("priority").notNull().default("MEDIUM"),
  category: text("category"),
  tags: json("tags").$type<string[]>(),
  dueDate: timestamp("due_date"),
  subtasks: json("subtasks").$type<any[]>(),
  notes: text("notes"),
  archived: boolean("archived").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  deletedAt: timestamp("deleted_at"),
});

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").notNull().default("PLANNING"),
  priority: text("priority").notNull().default("MEDIUM"),
  progress: integer("progress").default(0),
  category: text("category"),
  tags: json("tags").$type<string[]>(),
  techStack: json("tech_stack").$type<string[]>(),
  notes: text("notes"),
  projectGoals: text("project_goals"),
  githubRepo: text("github_repo"),
  additionalNotes: text("additional_notes"),
  sourceIdeaId: uuid("source_idea_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  startDate: timestamp("start_date"),
  targetDate: timestamp("target_date"),
  completionDate: timestamp("completion_date"),
  deletedAt: timestamp("deleted_at"),
});

export const projects2 = pgTable("projects2", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category"),
  status: text("status").notNull().default("PLANNING"),
  priority: text("priority").notNull().default("MEDIUM"),
  progress: integer("progress").default(0),
  startDate: timestamp("start_date"),
  dueDate: timestamp("due_date"),
  completionDate: timestamp("completion_date"),
  tags: json("tags").$type<string[]>(),
  techStack: json("tech_stack").$type<string[]>(),
  notes: text("notes"),
  projectGoals: text("project_goals"),
  githubRepo: text("github_repo"),
  additionalNotes: text("additional_notes"),
  sourceIdeaId: uuid("source_idea_id"),
  detailedContent: text("detailed_content"),
  tasksContent: text("tasks_content"),
  notesContent: text("notes_content"),
  timelineContent: text("timeline_content"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const project2Files = pgTable("project2_files", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  size: integer("size").notNull(),
  url: text("url").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const project2Links = pgTable("project2_links", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  description: text("description"),
  category: text("category"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const notes = pgTable("notes", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  content: text("content"),
  category: text("category"),
  tags: json("tags").$type<string[]>(),
  pinned: boolean("pinned").default(false),
  archived: boolean("archived").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const calendarEvents = pgTable("calendar_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  start: timestamp("start_date", { withTimezone: true, mode: 'string' }).notNull(),
  end: timestamp("end_date", { withTimezone: true, mode: 'string' }).notNull(),
  color: text("color"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const ideas = pgTable("ideas", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  problem: text("problem"),
  solution: text("solution"),
  category: text("category"),
  status: text("status").notNull().default("EXPLORING"),
  priority: text("priority").notNull().default("MEDIUM"),
  tags: json("tags").$type<string[]>(),
  notes: text("notes"),
  techStack: json("tech_stack").$type<string[]>(),
  // Idea Definition
  targetAudience: text("target_audience"),
  uniqueValue: text("unique_value"),
  // Project Execution
  projectGoals: text("project_goals"),
  keyFeatures: text("key_features"),
  milestones: text("milestones"),
  tasksNextSteps: text("tasks_next_steps"),
  deadline: timestamp("deadline"),
  // Resources & References
  githubRepo: text("github_repo"),
  referenceLinks: json("reference_links").$type<string[]>(),
  designLink: text("design_link"),
  additionalNotes: text("additional_notes"),
  // Timestamps
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const applications = pgTable("applications", {
  id: uuid("id").defaultRandom().primaryKey(),
  company: text("company").notNull(),
  role: text("role").notNull(),
  jobType: text("job_type"),
  location: text("location"),
  status: text("status").notNull().default("WISHLIST"),
  salary: text("salary"),
  applicationDate: timestamp("application_date"),
  jobUrl: text("job_url"),
  companyWebsite: text("company_website"),
  jobSource: text("job_source"),
  recruiterName: text("recruiter_name"),
  recruiterEmail: text("recruiter_email"),
  resumeUsed: text("resume_used"),
  interviewDate: timestamp("interview_date"),
  interviewRound: text("interview_round"),
  followUpDate: timestamp("follow_up_date"),
  deadline: timestamp("deadline"),
  feedback: text("feedback"),
  notes: text("notes"),
  requirements: text("requirements"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const learningItems = pgTable("learning_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  type: text("type").notNull(),
  parentId: uuid("parent_id"),
  progress: integer("progress").default(0),
  status: text("status").notNull().default("NOT_STARTED"),
  difficulty: text("difficulty").notNull().default("MEDIUM"),
  studyTime: integer("study_time").default(0),
  notes: text("notes"),
  resources: json("resources").$type<any[]>(),
  startDate: timestamp("start_date"),
  targetDate: timestamp("target_date"),
  lastStudied: timestamp("last_studied"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const worksheets = pgTable("worksheets", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  columns: json("columns").$type<any[]>(),
  rows: json("rows").$type<any[]>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const goals = pgTable("goals", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  progress: integer("progress").default(0),
  status: text("status").notNull().default("ACTIVE"),
  category: text("category"),
  whyGoal: text("why_goal"),
  successCriteria: text("success_criteria"),
  milestones: json("milestones").$type<any[]>(),
  autoProgress: boolean("auto_progress").default(false),
  nextAction: text("next_action"),
  notes: text("notes"),
  linkedProjects: json("linked_projects").$type<string[]>(),
  linkedTasks: json("linked_tasks").$type<string[]>(),
  startDate: timestamp("start_date"),
  targetDate: timestamp("target_date"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const activityLogs = pgTable("activity_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  type: text("type").notNull(),
  message: text("message").notNull(),
  entityId: text("entity_id"),
  entityType: text("entity_type"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  id: text("id").primaryKey(), // We'll just have one row with id='global'
  accentColor: text("accent_color").default("#00d4aa"),
  theme: text("theme").default("dark"),
  density: text("density").default("normal"),
  animations: boolean("animations").default(true),
  gridBackground: boolean("grid_background").default(true),
  sidebarCollapsed: boolean("sidebar_collapsed").default(false),
  dashboardLayout: json("dashboard_layout").$type<any>(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const whiteboards = pgTable("whiteboards", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  data: json("data").$type<any>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const whiteboards2 = pgTable("whiteboards2", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  data: json("data").$type<any>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: text("type").notNull(),
  read: boolean("read").default(false).notNull(),
  entityId: text("entity_id"),
  entityType: text("entity_type"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const workingItems = pgTable(
  "working_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull().default("global"),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("working_items_user_entity_unique_idx").on(
      table.userId,
      table.entityType,
      table.entityId
    ),
    index("working_items_user_created_idx").on(table.userId, table.createdAt),
  ]
);

export interface NoticeAttachmentRecord {
  id: string;
  kind: "file" | "url";
  name: string;
  url: string;
  mimeType?: string;
  size?: number;
  createdAt?: string;
}

export const noticeCategories = pgTable("notice_categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#00d4aa"),
  isDefault: boolean("is_default").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const notices = pgTable(
  "notices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    content: text("content"),
    contentFormat: text("content_format").notNull().default("RICHTEXT"),
    categoryId: uuid("category_id"),
    category: text("category").notNull().default("General"),
    priority: text("priority").notNull().default("MEDIUM"),
    important: boolean("important").notNull().default(false),
    color: text("color").notNull().default("default"),
    tags: json("tags").$type<string[]>().default([]),
    attachments: json("attachments").$type<NoticeAttachmentRecord[]>().default([]),
    pinned: boolean("pinned").notNull().default(false),
    pinOrder: integer("pin_order").notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
    reminderAt: timestamp("reminder_at"),
    reminderStatus: text("reminder_status").notNull().default("NONE"),
    reminderNotifiedAt: timestamp("reminder_notified_at"),
    expiresAt: timestamp("expires_at"),
    archived: boolean("archived").notNull().default(false),
    lastViewedAt: timestamp("last_viewed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    deletedAt: timestamp("deleted_at"),
  },
  (table) => [
    index("notices_pinned_order_idx").on(table.pinned, table.pinOrder, table.sortOrder),
    index("notices_reminder_idx").on(table.reminderAt, table.reminderStatus),
  ]
);
