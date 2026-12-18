import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const ts = (name: string) =>
  integer(name, { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date());

export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  nickname: text("nickname").notNull().default(""),
  focus: text("focus").notNull().default(""),
  onboarded: integer("onboarded").notNull().default(0),
});

export const transcripts = sqliteTable("transcripts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  source: text("source").notNull().default(""),
  raw: text("raw").notNull().default(""),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: ts("created_at"),
});

export const scenes = sqliteTable("scenes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  transcriptId: integer("transcript_id").notNull(),
  idx: integer("idx").notNull().default(0),
  heading: text("heading").notNull().default(""),
  timeLabel: text("time_label").notNull().default(""),
  body: text("body").notNull().default(""),
  feeling: text("feeling").notNull().default(""),
  question: text("question").notNull().default(""),
  note: text("note").notNull().default(""),
  starred: integer("starred").notNull().default(0),
});

export const familyMembers = sqliteTable("family_members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  relation: text("relation").notNull().default(""),
  birthYear: integer("birth_year"),
  parentId: integer("parent_id"),
  partnerName: text("partner_name").notNull().default(""),
  note: text("note").notNull().default(""),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: ts("created_at"),
});

export const personas = sqliteTable("personas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  style: text("style").notNull().default("考据派"),
  stance: text("stance").notNull().default(""),
  catchphrase: text("catchphrase").notNull().default(""),
  color: text("color").notNull().default("#1e3a5f"),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: ts("created_at"),
});

export const threads = sqliteTable("threads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  topic: text("topic").notNull().default(""),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: ts("created_at"),
});

export const posts = sqliteTable("posts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  threadId: integer("thread_id").notNull(),
  personaId: integer("persona_id"),
  authorName: text("author_name").notNull(),
  body: text("body").notNull(),
  kind: text("kind").notNull().default("reply"),
  createdAt: ts("created_at"),
});

export const dlogSaves = sqliteTable("dlog_saves", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  p: integer("p").notNull(),
  g: integer("g").notNull(),
  label: text("label").notNull().default(""),
  createdAt: ts("created_at"),
});
