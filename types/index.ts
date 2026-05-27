export type AssignmentType = 'assignment' | 'test'
export type AssignmentStatus = 'not_started' | 'in_progress' | 'completed'

export interface Assignment {
  id: string
  user_id: string
  title: string
  subject: string
  type: AssignmentType
  due_date: string
  grade_weight: number
  estimated_hours: number
  status: AssignmentStatus
  created_at: string
  updated_at: string
  priority_score?: number
  hours_studied?: number
}

export interface CreateAssignmentRequest {
  title: string
  subject: string
  type: AssignmentType
  due_date: string
  grade_weight: number
  estimated_hours: number
  status?: AssignmentStatus
}

export interface UpdateAssignmentRequest extends CreateAssignmentRequest {
  id: string
}

export interface StudySession {
  id: string
  user_id: string
  subject: string
  session_date: string
  duration_minutes: number
  notes?: string
  created_at: string
  updated_at: string
}

export interface CreateStudySessionRequest {
  subject: string
  session_date: string
  duration_minutes: number
  notes?: string
}

export interface UpdateStudySessionRequest extends CreateStudySessionRequest {
  id: string
}

export interface ChatMessage {
  id: string
  user_id: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

export interface SendMessageRequest {
  content: string
}

export interface StudyPalSettings {
  onboardingCompleted: boolean
  subjects: string[]
  degree: string
  semester: string
}

export interface SubjectHours {
  subject: string
  total_minutes: number
  total_hours: number
}

export interface DashboardData {
  overdue: Assignment[]
  upcoming: Assignment[]
  prioritized: Assignment[]
  subject_hours: SubjectHours[]
}
