import { pgTable, index, pgPolicy, uuid, text, varchar, date, integer, timestamp, numeric, check } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

export const studyPalAssignments = pgTable('study_pal_assignments', {
  id: uuid().defaultRandom().primaryKey().notNull(),
  userId: text('user_id').notNull(),
  title: varchar({ length: 200 }).notNull(),
  subject: varchar({ length: 100 }).notNull(),
  type: text().notNull().default('assignment'),
  dueDate: date('due_date').notNull(),
  gradeWeight: numeric('grade_weight', { precision: 5, scale: 2 }).notNull().default('0'),
  estimatedHours: numeric('estimated_hours', { precision: 5, scale: 1 }).notNull().default('1'),
  status: text().notNull().default('not_started'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
}, (table) => [
  index('idx_study_pal_assignments_user_id').using('btree', table.userId.asc()),
  index('idx_study_pal_assignments_user_due').using('btree', table.userId.asc(), table.dueDate.asc()),
  index('idx_study_pal_assignments_user_status').using('btree', table.userId.asc(), table.status.asc()),
  index('idx_study_pal_assignments_user_subject').using('btree', table.userId.asc(), table.subject.asc()),
  check('study_pal_assignments_type_check', sql`type IN ('assignment', 'test')`),
  check('study_pal_assignments_status_check', sql`status IN ('not_started', 'in_progress', 'completed')`),
  check('study_pal_assignments_grade_weight_check', sql`grade_weight >= 0 AND grade_weight <= 100`),
  check('study_pal_assignments_estimated_hours_check', sql`estimated_hours >= 0`),
  pgPolicy('study_pal_assignments_rls_select', { as: 'permissive', for: 'select', to: ['public'], using: sql`(user_id = (select current_setting('app.current_user_id')))` }),
  pgPolicy('study_pal_assignments_rls_insert', { as: 'permissive', for: 'insert', to: ['public'], withCheck: sql`(user_id = (select current_setting('app.current_user_id')))` }),
  pgPolicy('study_pal_assignments_rls_update', { as: 'permissive', for: 'update', to: ['public'], using: sql`(user_id = (select current_setting('app.current_user_id')))` }),
  pgPolicy('study_pal_assignments_rls_delete', { as: 'permissive', for: 'delete', to: ['public'], using: sql`(user_id = (select current_setting('app.current_user_id')))` }),
])

export const studyPalStudySessions = pgTable('study_pal_study_sessions', {
  id: uuid().defaultRandom().primaryKey().notNull(),
  userId: text('user_id').notNull(),
  subject: varchar({ length: 100 }).notNull(),
  sessionDate: date('session_date').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  notes: text(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
}, (table) => [
  index('idx_study_pal_sessions_user_id').using('btree', table.userId.asc()),
  index('idx_study_pal_sessions_user_date').using('btree', table.userId.asc(), table.sessionDate.desc()),
  index('idx_study_pal_sessions_user_subject').using('btree', table.userId.asc(), table.subject.asc()),
  check('study_pal_sessions_duration_check', sql`duration_minutes > 0`),
  pgPolicy('study_pal_sessions_rls_select', { as: 'permissive', for: 'select', to: ['public'], using: sql`(user_id = (select current_setting('app.current_user_id')))` }),
  pgPolicy('study_pal_sessions_rls_insert', { as: 'permissive', for: 'insert', to: ['public'], withCheck: sql`(user_id = (select current_setting('app.current_user_id')))` }),
  pgPolicy('study_pal_sessions_rls_update', { as: 'permissive', for: 'update', to: ['public'], using: sql`(user_id = (select current_setting('app.current_user_id')))` }),
  pgPolicy('study_pal_sessions_rls_delete', { as: 'permissive', for: 'delete', to: ['public'], using: sql`(user_id = (select current_setting('app.current_user_id')))` }),
])

export const studyPalChatMessages = pgTable('study_pal_chat_messages', {
  id: uuid().defaultRandom().primaryKey().notNull(),
  userId: text('user_id').notNull(),
  role: text().notNull(),
  content: text().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
}, (table) => [
  index('idx_study_pal_chat_user_id').using('btree', table.userId.asc()),
  index('idx_study_pal_chat_user_created').using('btree', table.userId.asc(), table.createdAt.asc()),
  check('study_pal_chat_role_check', sql`role IN ('user', 'assistant')`),
  pgPolicy('study_pal_chat_rls_select', { as: 'permissive', for: 'select', to: ['public'], using: sql`(user_id = (select current_setting('app.current_user_id')))` }),
  pgPolicy('study_pal_chat_rls_insert', { as: 'permissive', for: 'insert', to: ['public'], withCheck: sql`(user_id = (select current_setting('app.current_user_id')))` }),
  pgPolicy('study_pal_chat_rls_delete', { as: 'permissive', for: 'delete', to: ['public'], using: sql`(user_id = (select current_setting('app.current_user_id')))` }),
])
