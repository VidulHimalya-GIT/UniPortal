/**
 * UniPortal data model.
 *
 * Shapes follow the team's review of the current intranet Sheets (see the project map,
 * "Data shapes for the Sheets import"). Every record that can come from a Sheet has an
 * `externalId`: the stable ID used to match rows during sync. Row numbers are never used.
 *
 * Tables listed in AUDITED_TABLES get a Postgres trigger that writes every insert,
 * update and delete to `audit_log` (see drizzle/*_audit_triggers.sql).
 */
import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

// ---------- enums ----------

/** Roles from FR2 / UC-013. */
export const roleEnum = pgEnum("role", [
  "student",
  "lecturer",
  "batch_rep",
  "content_manager",
  "admin_staff",
  "system_admin",
]);
export const ROLES = roleEnum.enumValues;
export type Role = (typeof ROLES)[number];

export const awardingBodyEnum = pgEnum("awarding_body", ["iit", "westminster", "rgu"]);
export const weekdayEnum = pgEnum("weekday", ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);
export const sessionStatusEnum = pgEnum("session_status", ["scheduled", "cancelled", "online"]);
export const calendarKindEnum = pgEnum("calendar_kind", ["term", "exam", "holiday", "deadline", "event"]);
export const announcementCategoryEnum = pgEnum("announcement_category", ["academic", "sru"]);
export const documentCategoryEnum = pgEnum("document_category", ["iit", "westminster"]);
export const documentKindEnum = pgEnum("document_kind", ["policy", "handbook", "form", "guide"]);
export const auditActionEnum = pgEnum("audit_action", ["insert", "update", "delete"]);

// ---------- shared columns ----------

const id = () => uuid("id").primaryKey().defaultRandom();
const externalId = () => text("external_id");
const timestamps = () => ({
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

// ---------- organisation and people ----------

/** Departments and units such as SRU, Registry, School of Computing. Editing is scoped by department (A6). */
export const departments = pgTable("departments", {
  id: id(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  parentId: uuid("parent_id").references((): AnyPgColumn => departments.id),
  ...timestamps(),
});

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name"),
  image: text("image"),
  role: roleEnum("role").notNull().default("student"),
  departmentId: uuid("department_id").references(() => departments.id),
  /** Students only: which batch and group they belong to, for timetable and announcements. */
  batchId: uuid("batch_id").references((): AnyPgColumn => batches.id),
  groupId: uuid("group_id").references((): AnyPgColumn => groups.id),
  lastSignInAt: timestamp("last_sign_in_at", { withTimezone: true }),
  ...timestamps(),
});

/** FR14: every role change is logged with who made it and why. */
export const roleChanges = pgTable(
  "role_changes",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id),
    fromRole: roleEnum("from_role").notNull(),
    toRole: roleEnum("to_role").notNull(),
    changedBy: uuid("changed_by").references(() => users.id),
    reason: text("reason"),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("role_changes_user_idx").on(t.userId)],
);

/** Staff contact directory (UC-004). Linked to a user once that person signs in. */
export const staff = pgTable(
  "staff",
  {
    id: id(),
    externalId: externalId(),
    name: text("name").notNull(),
    title: text("title"),
    email: text("email").notNull(),
    phone: text("phone"),
    departmentId: uuid("department_id").references(() => departments.id),
    userId: uuid("user_id").references(() => users.id),
    ...timestamps(),
  },
  (t) => [uniqueIndex("staff_external_id_uq").on(t.externalId), uniqueIndex("staff_email_uq").on(t.email)],
);

// ---------- programmes, batches, groups, modules ----------

export const programmes = pgTable(
  "programmes",
  {
    id: id(),
    externalId: externalId(),
    name: text("name").notNull(),
    level: text("level").notNull(), // e.g. "Foundation", "BSc", "MSc"
    awardingBody: awardingBodyEnum("awarding_body").notNull(),
    departmentId: uuid("department_id").references(() => departments.id),
    studentCount: integer("student_count"),
    ...timestamps(),
  },
  (t) => [uniqueIndex("programmes_external_id_uq").on(t.externalId)],
);

/** A cohort within a programme, e.g. "2024 intake, Year 2". */
export const batches = pgTable(
  "batches",
  {
    id: id(),
    externalId: externalId(),
    programmeId: uuid("programme_id").notNull().references(() => programmes.id),
    name: text("name").notNull(),
    yearOfStudy: integer("year_of_study").notNull(),
    academicYear: text("academic_year").notNull(), // e.g. "2026/27"
    studentCount: integer("student_count"),
    ...timestamps(),
  },
  (t) => [uniqueIndex("batches_external_id_uq").on(t.externalId), index("batches_programme_idx").on(t.programmeId)],
);

export const groups = pgTable(
  "groups",
  {
    id: id(),
    externalId: externalId(),
    batchId: uuid("batch_id").notNull().references(() => batches.id),
    code: text("code").notNull(), // e.g. "G1"
    level: text("level"),
    studentCount: integer("student_count"),
    ...timestamps(),
  },
  (t) => [uniqueIndex("groups_external_id_uq").on(t.externalId), index("groups_batch_idx").on(t.batchId)],
);

/** UC-003 module cards. */
export const modules = pgTable(
  "modules",
  {
    id: id(),
    externalId: externalId(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    credits: integer("credits"),
    length: text("length"), // e.g. "Semester 1", "Full year"
    type: text("type"), // e.g. "Core", "Optional"
    leaderStaffId: uuid("leader_staff_id").references(() => staff.id),
    /** e.g. [{ "component": "Coursework", "weight": 50 }, { "component": "Exam", "weight": 50 }] */
    assessmentWeighting: jsonb("assessment_weighting").$type<{ component: string; weight: number }[]>(),
    deliveryPlanUrl: text("delivery_plan_url"),
    handbookUrl: text("handbook_url"),
    ...timestamps(),
  },
  (t) => [uniqueIndex("modules_external_id_uq").on(t.externalId), uniqueIndex("modules_code_uq").on(t.code)],
);

/** Which batches take which modules. */
export const batchModules = pgTable(
  "batch_modules",
  {
    batchId: uuid("batch_id").notNull().references(() => batches.id, { onDelete: "cascade" }),
    moduleId: uuid("module_id").notNull().references(() => modules.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.batchId, t.moduleId] })],
);

/** Lecturers edit only their assigned modules and sessions (A6). */
export const moduleLecturers = pgTable(
  "module_lecturers",
  {
    moduleId: uuid("module_id").notNull().references(() => modules.id, { onDelete: "cascade" }),
    staffId: uuid("staff_id").notNull().references(() => staff.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.moduleId, t.staffId] })],
);

// ---------- timetable and calendar ----------

/** FR7 timetable cards. A weekly recurring session for one group. */
export const timetableEntries = pgTable(
  "timetable_entries",
  {
    id: id(),
    externalId: externalId(),
    moduleId: uuid("module_id").notNull().references(() => modules.id),
    groupId: uuid("group_id").notNull().references(() => groups.id),
    lecturerStaffId: uuid("lecturer_staff_id").references(() => staff.id),
    day: weekdayEnum("day").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    room: text("room"),
    sessionType: text("session_type"), // Lecture, Tutorial, Lab
    status: sessionStatusEnum("status").notNull().default("scheduled"),
    statusNote: text("status_note"),
    validFrom: date("valid_from"),
    validTo: date("valid_to"),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex("timetable_external_id_uq").on(t.externalId),
    index("timetable_group_day_idx").on(t.groupId, t.day),
  ],
);

/** FR8 academic calendar. programmeId null means it applies to everyone. */
export const calendarEvents = pgTable(
  "calendar_events",
  {
    id: id(),
    externalId: externalId(),
    title: text("title").notNull(),
    kind: calendarKindEnum("kind").notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on"),
    academicYear: text("academic_year").notNull(),
    programmeId: uuid("programme_id").references(() => programmes.id),
    moduleId: uuid("module_id").references(() => modules.id),
    ...timestamps(),
  },
  (t) => [uniqueIndex("calendar_external_id_uq").on(t.externalId), index("calendar_starts_idx").on(t.startsOn)],
);

// ---------- contacts, clubs, documents, announcements, links ----------

export const batchReps = pgTable(
  "batch_reps",
  {
    id: id(),
    externalId: externalId(),
    batchId: uuid("batch_id").notNull().references(() => batches.id),
    name: text("name").notNull(),
    phone: text("phone"),
    email: text("email"),
    userId: uuid("user_id").references(() => users.id),
    ...timestamps(),
  },
  (t) => [uniqueIndex("batch_reps_external_id_uq").on(t.externalId)],
);

/** FR10: clubs link out to their existing sign-up forms; no membership management. */
export const clubs = pgTable(
  "clubs",
  {
    id: id(),
    externalId: externalId(),
    name: text("name").notNull(),
    overview: text("overview"),
    committeeContacts: jsonb("committee_contacts").$type<{ name: string; role?: string; email?: string }[]>(),
    memberCount: integer("member_count"),
    signupUrl: text("signup_url"),
    ...timestamps(),
  },
  (t) => [uniqueIndex("clubs_external_id_uq").on(t.externalId)],
);

/** FR12 / FR13: policies, handbooks and forms. Files stay where they are; we store the link. */
export const documents = pgTable(
  "documents",
  {
    id: id(),
    externalId: externalId(),
    title: text("title").notNull(),
    category: documentCategoryEnum("category").notNull(),
    kind: documentKindEnum("kind").notNull(),
    fileUrl: text("file_url").notNull(),
    version: text("version"),
    departmentId: uuid("department_id").references(() => departments.id),
    ...timestamps(),
  },
  (t) => [uniqueIndex("documents_external_id_uq").on(t.externalId)],
);

export type Audience = { roles?: Role[]; programmeIds?: string[]; batchIds?: string[] };

/** FR14 announcements. Academic and SRU are kept separate (student interview). */
export const announcements = pgTable(
  "announcements",
  {
    id: id(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    category: announcementCategoryEnum("category").notNull(),
    /** Empty audience means everyone. */
    audience: jsonb("audience").$type<Audience>().notNull().default({}),
    pinned: boolean("pinned").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    authorId: uuid("author_id").references(() => users.id),
    ...timestamps(),
  },
  (t) => [index("announcements_published_idx").on(t.publishedAt)],
);

/** UC-001 outbound buttons (SOC, Blackboard, Moodle). Empty roles means everyone. */
export const quickLinks = pgTable("quick_links", {
  id: id(),
  label: text("label").notNull(),
  url: text("url").notNull(),
  roles: roleEnum("roles").array().notNull().default(sql`'{}'::role[]`),
  sortOrder: integer("sort_order").notNull().default(0),
  ...timestamps(),
});

// ---------- audit ----------

/**
 * Written only by the database trigger `audit_row()`. The actor comes from the
 * transaction settings `app.actor_user_id` and `app.actor_label` (see src/db/actor.ts),
 * so edits from the app, the Sheets sync and manual SQL are all attributable.
 */
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    tableName: text("table_name").notNull(),
    recordId: text("record_id").notNull(),
    action: auditActionEnum("action").notNull(),
    actorUserId: uuid("actor_user_id"),
    actorLabel: text("actor_label"),
    before: jsonb("before"),
    after: jsonb("after"),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_record_idx").on(t.tableName, t.recordId), index("audit_at_idx").on(t.at)],
);

/** Tables whose changes are recorded in audit_log. */
export const AUDITED_TABLES = [
  "departments",
  "users",
  "staff",
  "programmes",
  "batches",
  "groups",
  "modules",
  "timetable_entries",
  "calendar_events",
  "batch_reps",
  "clubs",
  "documents",
  "announcements",
  "quick_links",
  "sync_sources",
] as const;

export type User = typeof users.$inferSelect;

// ---------- Google Sheets sync (phase 1: Sheets stay the source of truth) ----------

export const DATASETS = [
  "programmes",
  "batches",
  "groups",
  "staff",
  "modules",
  "timetable",
  "calendar",
  "batch_reps",
  "clubs",
  "documents",
] as const;
export type Dataset = (typeof DATASETS)[number];
export const datasetEnum = pgEnum("dataset", DATASETS);
export const syncTriggerEnum = pgEnum("sync_trigger", ["scheduled", "manual", "upload"]);
export const syncStatusEnum = pgEnum("sync_status", ["running", "succeeded", "partial", "failed"]);

/** One Google Sheet tab that feeds one dataset. */
export const syncSources = pgTable("sync_sources", {
  id: id(),
  name: text("name").notNull(),
  dataset: datasetEnum("dataset").notNull(),
  spreadsheetId: text("spreadsheet_id").notNull(),
  /** A1 range or tab name, e.g. "Timetable" or "Timetable!A1:K". */
  range: text("range").notNull(),
  /** Who fixes the sheet when rows fail; the issues list goes to them. */
  ownerEmail: text("owner_email"),
  enabled: boolean("enabled").notNull().default(true),
  ...timestamps(),
});

export type SyncIssue = { row: number | null; column: string | null; value?: string; message: string };

/** Every run is logged with start, end, counts and errors (agreed import rule). */
export const syncRuns = pgTable(
  "sync_runs",
  {
    id: id(),
    sourceId: uuid("source_id").references(() => syncSources.id, { onDelete: "set null" }),
    dataset: datasetEnum("dataset").notNull(),
    trigger: syncTriggerEnum("trigger").notNull(),
    triggeredBy: uuid("triggered_by").references(() => users.id),
    fileName: text("file_name"),
    status: syncStatusEnum("status").notNull().default("running"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    rowsRead: integer("rows_read").notNull().default(0),
    inserted: integer("inserted").notNull().default(0),
    updated: integer("updated").notNull().default(0),
    unchanged: integer("unchanged").notNull().default(0),
    skipped: integer("skipped").notNull().default(0),
    /** Records in the database that no longer appear in the sheet. Reported, never deleted automatically. */
    missingFromSource: jsonb("missing_from_source").$type<string[]>().notNull().default([]),
    issues: jsonb("issues").$type<SyncIssue[]>().notNull().default([]),
  },
  (t) => [index("sync_runs_started_idx").on(t.startedAt)],
);

// ---------- smart day planner and notice digest ----------

/** A student's own one-off plans (work shift, club practice, study group), checked against classes for clashes. */
export const plannerItems = pgTable(
  "planner_items",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    onDate: date("on_date").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    ...timestamps(),
  },
  (t) => [index("planner_items_user_date_idx").on(t.userId, t.onDate)],
);

export const DIGEST_LANGUAGES = ["en", "si", "ta"] as const;
export type DigestLanguage = (typeof DIGEST_LANGUAGES)[number];
export const digestLanguageEnum = pgEnum("digest_language", DIGEST_LANGUAGES);
export const DIGEST_CHANNELS = ["email", "whatsapp"] as const;
export type DigestChannel = (typeof DIGEST_CHANNELS)[number];
export const digestChannelEnum = pgEnum("digest_channel", DIGEST_CHANNELS);
export const digestStatusEnum = pgEnum("digest_status", ["sent", "failed", "skipped"]);

/** Who gets the daily notice digest, how and in which language. */
export const digestSubscriptions = pgTable("digest_subscriptions", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(true),
  channel: digestChannelEnum("channel").notNull().default("email"),
  language: digestLanguageEnum("language").notNull().default("en"),
  /** WhatsApp number in international format, e.g. +94771234567. */
  phone: text("phone"),
  ...timestamps(),
});

/** One row per digest sent (or tried). */
export const digestDeliveries = pgTable(
  "digest_deliveries",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    channel: digestChannelEnum("channel").notNull(),
    language: digestLanguageEnum("language").notNull(),
    status: digestStatusEnum("status").notNull(),
    noticeCount: integer("notice_count").notNull().default(0),
    summary: text("summary"),
    error: text("error"),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("digest_deliveries_user_idx").on(t.userId, t.sentAt)],
);

/** AI summaries are cached by notice set and language, so a cohort shares one summary. */
export const digestCache = pgTable("digest_cache", {
  key: text("key").primaryKey(),
  language: digestLanguageEnum("language").notNull(),
  summary: text("summary").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
