import { z } from 'zod'
import '@/lib/openapi/registry'

const uuidSchema = z.string().uuid('Invalid ID format')

export const createAssignmentSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title must be 200 characters or fewer'),
  subject: z.string().min(1, 'Subject is required').max(100, 'Subject must be 100 characters or fewer'),
  type: z.enum(['assignment', 'test'], { errorMap: () => ({ message: 'Type must be assignment or test' }) }),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be in YYYY-MM-DD format'),
  grade_weight: z.number().min(0, 'Grade weight must be between 0 and 100').max(100, 'Grade weight must be between 0 and 100'),
  estimated_hours: z.number().min(0, 'Estimated hours must be 0 or greater').max(999, 'Estimated hours must be 999 or fewer'),
  status: z.enum(['not_started', 'in_progress', 'completed'], { errorMap: () => ({ message: 'Status must be not_started, in_progress, or completed' }) }).optional().default('not_started'),
}).openapi('StudyPalCreateAssignmentBody')

export const updateAssignmentSchema = createAssignmentSchema.extend({
  id: uuidSchema,
}).openapi('StudyPalUpdateAssignmentBody')

export const deleteAssignmentSchema = z.object({
  id: uuidSchema,
})

export const AssignmentSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string(),
  title: z.string(),
  subject: z.string(),
  type: z.enum(['assignment', 'test']),
  due_date: z.string(),
  grade_weight: z.number(),
  estimated_hours: z.number(),
  status: z.enum(['not_started', 'in_progress', 'completed']),
  priority_score: z.number().optional(),
  hours_studied: z.number().optional(),
  created_at: z.string(),
  updated_at: z.string(),
}).openapi('StudyPalAssignment')

export const AssignmentListResponseSchema = z.object({
  assignments: z.array(AssignmentSchema),
  count: z.number().int().nonnegative(),
}).openapi('StudyPalAssignmentListResponse')

export const AssignmentSingleResponseSchema = z.object({
  assignment: AssignmentSchema,
}).openapi('StudyPalAssignmentSingleResponse')

export const createStudySessionSchema = z.object({
  subject: z.string().min(1, 'Subject is required').max(100, 'Subject must be 100 characters or fewer'),
  session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Session date must be in YYYY-MM-DD format'),
  duration_minutes: z.number().int().min(1, 'Duration must be at least 1 minute').max(1440, 'Duration must be 1440 minutes (24 hours) or fewer'),
  notes: z.string().max(1000, 'Notes must be 1000 characters or fewer').optional(),
}).openapi('StudyPalCreateStudySessionBody')

export const updateStudySessionSchema = createStudySessionSchema.extend({
  id: uuidSchema,
}).openapi('StudyPalUpdateStudySessionBody')

export const deleteStudySessionSchema = z.object({
  id: uuidSchema,
})

export const StudySessionSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string(),
  subject: z.string(),
  session_date: z.string(),
  duration_minutes: z.number().int(),
  notes: z.string().optional().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
}).openapi('StudyPalStudySession')

export const StudySessionListResponseSchema = z.object({
  sessions: z.array(StudySessionSchema),
  count: z.number().int().nonnegative(),
}).openapi('StudyPalStudySessionListResponse')

export const StudySessionSingleResponseSchema = z.object({
  session: StudySessionSchema,
}).openapi('StudyPalStudySessionSingleResponse')

export const sendMessageSchema = z.object({
  content: z.string().min(1, 'Message is required').max(2000, 'Message must be 2000 characters or fewer'),
}).openapi('StudyPalSendMessageBody')

export const ChatMessageSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  created_at: z.string(),
}).openapi('StudyPalChatMessage')

export const ChatListResponseSchema = z.object({
  messages: z.array(ChatMessageSchema),
}).openapi('StudyPalChatListResponse')

export const ChatSendResponseSchema = z.object({
  user_message: ChatMessageSchema,
  assistant_message: ChatMessageSchema,
}).openapi('StudyPalChatSendResponse')

export const StudyPalSettingsSchema = z.object({
  onboardingCompleted: z.boolean().optional(),
  subjects: z.array(z.string().min(1, 'Subject name is required').max(100, 'Subject name must be 100 characters or fewer')).max(30, 'Maximum 30 subjects allowed').optional(),
  degree: z.string().max(200, 'Degree must be 200 characters or fewer').optional(),
  semester: z.string().max(100, 'Semester must be 100 characters or fewer').optional(),
}).strict().openapi('StudyPalSettings')

export const SettingsSavedSchema = z.object({
  success: z.literal(true),
}).openapi('StudyPalSettingsSaved')

export const DeleteResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
}).openapi('StudyPalDeleteResponse')

export const quickAddAssignmentSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title must be 200 characters or fewer'),
  subject: z.string().min(1, 'Subject is required').max(100, 'Subject must be 100 characters or fewer'),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be in YYYY-MM-DD format'),
  grade_weight: z.number().min(0, 'Grade weight must be between 0 and 100').max(100, 'Grade weight must be between 0 and 100'),
}).openapi('StudyPalQuickAddAssignmentBody')
