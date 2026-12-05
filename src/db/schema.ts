import { char, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import type { SkillLabel } from '@/lib/analyze';

/** One label: what the rules found in one selection of one repository at one commit. Never updated. */
export const labels = pgTable('labels', {
  id: serial('id').primaryKey(),
  /** Lowercased, as GitHub treats owner and repository names without regard to case. */
  owner: text('owner').notNull(),
  repo: text('repo').notNull(),
  commit: char('commit', { length: 40 }).notNull(),
  /** Folder or file that was labelled; '' for the whole repository. */
  path: text('path').notNull(),
  /** Version of the rules that produced this label. */
  engine: text('engine').notNull(),
  skills: jsonb('skills').$type<SkillLabel[]>().notNull(),
  /** Files left out for being too large or not text. */
  skipped: integer('skipped').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex('labels_identity').on(t.owner, t.repo, t.commit, t.path, t.engine)]);

/** Which commit a branch or tag pointed at when last read, so pasting the same link twice does not download twice. */
export const resolutions = pgTable('resolutions', {
  owner: text('owner').notNull(),
  repo: text('repo').notNull(),
  /** '' for the default branch. */
  ref: text('ref').notNull(),
  commit: char('commit', { length: 40 }).notNull(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }).notNull(),
}, (t) => [primaryKey({ columns: [t.owner, t.repo, t.ref] })]);

/** One row per download from GitHub, for the hourly limit. Holds a hash of the visitor's address, never the address. */
export const reads = pgTable('reads', {
  id: serial('id').primaryKey(),
  visitor: char('visitor', { length: 64 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [index('reads_visitor_time').on(t.visitor, t.createdAt)]);
