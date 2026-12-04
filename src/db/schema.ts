import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer | Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (v) => (Buffer.isBuffer(v) ? v : Buffer.from(v)),
});

const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const ts = (name: string) => timestamp(name, { withTimezone: true });

// ---------- people ----------
export const students = pgTable(
  "students",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    regNo: text("reg_no").notNull(),
    fullName: text("full_name").notNull(),
    course: text("course").notNull(),
    program: text("program").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    passwordHash: text("password_hash").notNull(),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    /** bcrypt hash of the student's one-time recovery code (shown to them once); null when none */
    recoveryCodeHash: text("recovery_code_hash"),
    recoveryCodeCreatedAt: ts("recovery_code_created_at"),
    /** how many times the student has reset their own password with a recovery code (limit: 3) */
    selfResets: integer("self_resets").notNull().default(0),
    /** bcrypt hash of the 6-digit reset code most recently emailed to the student; null when none */
    emailResetCodeHash: text("email_reset_code_hash"),
    emailResetExpiresAt: ts("email_reset_expires_at"),
    emailResetSentAt: ts("email_reset_sent_at"),
    active: boolean("active").notNull().default(true),
    lastLoginAt: ts("last_login_at"),
    lastSeenAt: ts("last_seen_at"),
    createdAt: created(),
  },
  (s) => [uniqueIndex("students_reg_no_uq").on(s.regNo)],
);

export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull().default("Administrator"),
  passwordHash: text("password_hash").notNull(),
  mustChangePassword: boolean("must_change_password").notNull().default(true),
  createdAt: created(),
});

export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userType: text("user_type", { enum: ["student", "admin"] }).notNull(),
    userId: text("user_id").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: created(),
  },
  (s) => [index("sessions_user_idx").on(s.userType, s.userId)],
);

export const loginAttempts = pgTable("login_attempts", {
  key: text("key").primaryKey(),
  failures: integer("failures").notNull().default(0),
  lockedUntil: ts("locked_until"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const passwordResetRequests = pgTable("password_reset_requests", {
  id: serial("id").primaryKey(),
  studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }),
  regNo: text("reg_no").notNull(),
  contact: text("contact").notNull(),
  note: text("note"),
  status: text("status", { enum: ["pending", "resolved", "rejected"] }).notNull().default("pending"),
  createdAt: created(),
  resolvedAt: ts("resolved_at"),
});

// ---------- courses ----------
export const courses = pgTable("courses", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  deletedAt: ts("deleted_at"),
  createdAt: created(),
});

export const chapters = pgTable(
  "chapters",
  {
    id: serial("id").primaryKey(),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    title: text("title").notNull(),
    summary: text("summary"),
    /** suggested page range in the course's full notes PDF (used by the split-upload tool) */
    notesFromPage: integer("notes_from_page"),
    notesToPage: integer("notes_to_page"),
    deletedAt: ts("deleted_at"),
    createdAt: created(),
  },
  (c) => [uniqueIndex("chapters_course_number_uq").on(c.courseId, c.number)],
);

// ---------- videos ----------
export const videos = pgTable(
  "videos",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    youtubeId: text("youtube_id").notNull(),
    category: text("category").notNull().default("General"),
    courseId: integer("course_id").references(() => courses.id, { onDelete: "set null" }),
    chapterId: integer("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    downloadUrl: text("download_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    deletedAt: ts("deleted_at"),
    createdAt: created(),
  },
  (v) => [index("videos_chapter_idx").on(v.chapterId)],
);

export const videoViews = pgTable(
  "video_views",
  {
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    videoId: integer("video_id")
      .notNull()
      .references(() => videos.id, { onDelete: "cascade" }),
    views: integer("views").notNull().default(1),
    firstWatchedAt: created(),
    lastWatchedAt: ts("last_watched_at").notNull().defaultNow(),
  },
  (v) => [primaryKey({ columns: [v.studentId, v.videoId] })],
);

// ---------- documents (chapter notes + library books) ----------
export const documents = pgTable(
  "documents",
  {
    id: serial("id").primaryKey(),
    kind: text("kind", { enum: ["notes", "book"] }).notNull(),
    title: text("title").notNull(),
    author: text("author"),
    description: text("description"),
    category: text("category"),
    courseId: integer("course_id").references(() => courses.id, { onDelete: "set null" }),
    chapterId: integer("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    pageCount: integer("page_count").notNull().default(0),
    /** false while pages are still uploading */
    ready: boolean("ready").notNull().default(false),
    deletedAt: ts("deleted_at"),
    createdAt: created(),
  },
  (d) => [index("documents_chapter_idx").on(d.chapterId)],
);

export const documentPages = pgTable(
  "document_pages",
  {
    documentId: integer("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    pageNo: integer("page_no").notNull(),
    mime: text("mime").notNull().default("image/jpeg"),
    width: integer("width"),
    height: integer("height"),
    image: bytea("image").notNull(),
  },
  (p) => [primaryKey({ columns: [p.documentId, p.pageNo] })],
);

export const readingProgress = pgTable(
  "reading_progress",
  {
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    documentId: integer("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    lastPage: integer("last_page").notNull().default(1),
    maxPage: integer("max_page").notNull().default(1),
    secondsSpent: integer("seconds_spent").notNull().default(0),
    openCount: integer("open_count").notNull().default(1),
    firstOpenedAt: created(),
    lastReadAt: ts("last_read_at").notNull().defaultNow(),
  },
  (r) => [primaryKey({ columns: [r.studentId, r.documentId] }), index("reading_doc_idx").on(r.documentId)],
);

// ---------- quizzes ----------
export const questions = pgTable(
  "questions",
  {
    id: serial("id").primaryKey(),
    chapterId: integer("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    options: jsonb("options").$type<string[]>().notNull(),
    answerIndex: integer("answer_index").notNull(),
    explanation: text("explanation"),
    createdAt: created(),
  },
  (q) => [index("questions_chapter_idx").on(q.chapterId)],
);

export type AttemptItem = { q: number; order: number[]; chosen: number | null };

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    chapterId: integer("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    items: jsonb("items").$type<AttemptItem[]>().notNull(),
    score: integer("score"),
    total: integer("total").notNull(),
    startedAt: ts("started_at").notNull().defaultNow(),
    submittedAt: ts("submitted_at"),
  },
  (a) => [index("attempts_student_idx").on(a.studentId), index("attempts_chapter_idx").on(a.chapterId)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: ts("updated_at").notNull().default(sql`now()`),
});

/** Admin-managed option lists (video categories, book categories, programs). */
export const listItems = pgTable(
  "list_items",
  {
    id: serial("id").primaryKey(),
    kind: text("kind").notNull(),
    label: text("label").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: created(),
  },
  (l) => [uniqueIndex("list_items_kind_label_idx").on(l.kind, l.label)],
);

// ---------- communication ----------
/** One conversation per student, between that student and the administrator. */
export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    fromAdmin: boolean("from_admin").notNull(),
    body: text("body").notNull(),
    /** when the recipient opened it */
    readAt: ts("read_at"),
    createdAt: created(),
  },
  (m) => [index("messages_student_idx").on(m.studentId, m.createdAt)],
);

export const announcements = pgTable("announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  pinned: boolean("pinned").notNull().default(false),
  createdAt: created(),
});

/** Per-student notifications: announcements, replies from the lecturer, new content. */
export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["announcement", "message", "content", "account"] }).notNull(),
    title: text("title").notNull(),
    body: text("body"),
    href: text("href"),
    readAt: ts("read_at"),
    createdAt: created(),
  },
  (n) => [index("notifications_student_idx").on(n.studentId, n.createdAt)],
);
