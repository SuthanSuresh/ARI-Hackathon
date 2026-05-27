-- StudyPal Module Schema
-- Idempotent: safe to run on every module enable.
-- Mirrors modules-custom/study-pal/database/schema.ts

CREATE TABLE IF NOT EXISTS study_pal_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(100) NOT NULL,
  type TEXT NOT NULL DEFAULT 'assignment',
  due_date DATE NOT NULL,
  grade_weight NUMERIC(5,2) NOT NULL DEFAULT 0,
  estimated_hours NUMERIC(5,1) NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'not_started',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT study_pal_assignments_type_check CHECK (type IN ('assignment', 'test')),
  CONSTRAINT study_pal_assignments_status_check CHECK (status IN ('not_started', 'in_progress', 'completed')),
  CONSTRAINT study_pal_assignments_grade_weight_check CHECK (grade_weight >= 0 AND grade_weight <= 100),
  CONSTRAINT study_pal_assignments_estimated_hours_check CHECK (estimated_hours >= 0)
);

CREATE INDEX IF NOT EXISTS idx_study_pal_assignments_user_id ON study_pal_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_study_pal_assignments_user_due ON study_pal_assignments(user_id, due_date);
CREATE INDEX IF NOT EXISTS idx_study_pal_assignments_user_status ON study_pal_assignments(user_id, status);
CREATE INDEX IF NOT EXISTS idx_study_pal_assignments_user_subject ON study_pal_assignments(user_id, subject);

ALTER TABLE study_pal_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS study_pal_assignments_rls_select ON study_pal_assignments;
CREATE POLICY study_pal_assignments_rls_select ON study_pal_assignments FOR SELECT
  USING (user_id = (SELECT current_setting('app.current_user_id')));

DROP POLICY IF EXISTS study_pal_assignments_rls_insert ON study_pal_assignments;
CREATE POLICY study_pal_assignments_rls_insert ON study_pal_assignments FOR INSERT
  WITH CHECK (user_id = (SELECT current_setting('app.current_user_id')));

DROP POLICY IF EXISTS study_pal_assignments_rls_update ON study_pal_assignments;
CREATE POLICY study_pal_assignments_rls_update ON study_pal_assignments FOR UPDATE
  USING (user_id = (SELECT current_setting('app.current_user_id')));

DROP POLICY IF EXISTS study_pal_assignments_rls_delete ON study_pal_assignments;
CREATE POLICY study_pal_assignments_rls_delete ON study_pal_assignments FOR DELETE
  USING (user_id = (SELECT current_setting('app.current_user_id')));

-- Study Sessions table
CREATE TABLE IF NOT EXISTS study_pal_study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  subject VARCHAR(100) NOT NULL,
  session_date DATE NOT NULL,
  duration_minutes INTEGER NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT study_pal_sessions_duration_check CHECK (duration_minutes > 0)
);

CREATE INDEX IF NOT EXISTS idx_study_pal_sessions_user_id ON study_pal_study_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_study_pal_sessions_user_date ON study_pal_study_sessions(user_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_study_pal_sessions_user_subject ON study_pal_study_sessions(user_id, subject);

ALTER TABLE study_pal_study_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS study_pal_sessions_rls_select ON study_pal_study_sessions;
CREATE POLICY study_pal_sessions_rls_select ON study_pal_study_sessions FOR SELECT
  USING (user_id = (SELECT current_setting('app.current_user_id')));

DROP POLICY IF EXISTS study_pal_sessions_rls_insert ON study_pal_study_sessions;
CREATE POLICY study_pal_sessions_rls_insert ON study_pal_study_sessions FOR INSERT
  WITH CHECK (user_id = (SELECT current_setting('app.current_user_id')));

DROP POLICY IF EXISTS study_pal_sessions_rls_update ON study_pal_study_sessions;
CREATE POLICY study_pal_sessions_rls_update ON study_pal_study_sessions FOR UPDATE
  USING (user_id = (SELECT current_setting('app.current_user_id')));

DROP POLICY IF EXISTS study_pal_sessions_rls_delete ON study_pal_study_sessions;
CREATE POLICY study_pal_sessions_rls_delete ON study_pal_study_sessions FOR DELETE
  USING (user_id = (SELECT current_setting('app.current_user_id')));

-- Chat Messages table
CREATE TABLE IF NOT EXISTS study_pal_chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT study_pal_chat_role_check CHECK (role IN ('user', 'assistant'))
);

CREATE INDEX IF NOT EXISTS idx_study_pal_chat_user_id ON study_pal_chat_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_study_pal_chat_user_created ON study_pal_chat_messages(user_id, created_at);

ALTER TABLE study_pal_chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS study_pal_chat_rls_select ON study_pal_chat_messages;
CREATE POLICY study_pal_chat_rls_select ON study_pal_chat_messages FOR SELECT
  USING (user_id = (SELECT current_setting('app.current_user_id')));

DROP POLICY IF EXISTS study_pal_chat_rls_insert ON study_pal_chat_messages;
CREATE POLICY study_pal_chat_rls_insert ON study_pal_chat_messages FOR INSERT
  WITH CHECK (user_id = (SELECT current_setting('app.current_user_id')));

DROP POLICY IF EXISTS study_pal_chat_rls_delete ON study_pal_chat_messages;
CREATE POLICY study_pal_chat_rls_delete ON study_pal_chat_messages FOR DELETE
  USING (user_id = (SELECT current_setting('app.current_user_id')));
