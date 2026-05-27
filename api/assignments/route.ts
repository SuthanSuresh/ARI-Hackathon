import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth-helpers'
import { validateRequestBody, createErrorResponse, toSnakeCase } from '@/lib/api-helpers'
import {
  createAssignmentSchema,
  AssignmentListResponseSchema,
  AssignmentSingleResponseSchema,
} from '@/modules/study-pal/lib/validation'
import { registry } from '@/lib/openapi/registry'
import { DEFAULT_SECURITY, ErrorResponseSchema, InternalServerErrorResponse } from '@/lib/openapi/common'
import { studyPalAssignments, studyPalStudySessions } from '@/lib/db/schema'
import { and, eq, desc, sql } from 'drizzle-orm'

function computePriorityScore(
  gradeWeight: number,
  dueDate: string,
  estimatedHours: number,
  hoursStudied: number,
  status: string,
): number {
  if (status === 'completed') return 0

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(dueDate)
  due.setHours(0, 0, 0, 0)
  const daysUntilDue = Math.floor((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

  const gradeWeightScore = gradeWeight
  const urgencyScore = daysUntilDue <= 0
    ? 100
    : Math.max(0, 100 * (1 - daysUntilDue / 30))
  const studyDeficitScore = Math.max(0, Math.min(100,
    (1 - hoursStudied / Math.max(estimatedHours, 0.1)) * 100
  ))

  return Math.round(gradeWeightScore * 0.4 + urgencyScore * 0.4 + studyDeficitScore * 0.2)
}

registry.registerPath({
  method: 'get',
  path: '/api/modules/study-pal/assignments',
  operationId: 'listStudyPalAssignments',
  summary: "List the user's assignments with priority scores",
  tags: ['study-pal'],
  security: DEFAULT_SECURITY,
  responses: {
    200: { description: 'List of assignments', content: { 'application/json': { schema: AssignmentListResponseSchema } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    500: InternalServerErrorResponse,
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/modules/study-pal/assignments',
  operationId: 'createStudyPalAssignment',
  summary: 'Create a new assignment or test',
  tags: ['study-pal'],
  security: DEFAULT_SECURITY,
  request: { body: { content: { 'application/json': { schema: createAssignmentSchema } } } },
  responses: {
    201: { description: 'Created assignment', content: { 'application/json': { schema: AssignmentSingleResponseSchema } } },
    400: { description: 'Validation error', content: { 'application/json': { schema: ErrorResponseSchema } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    500: InternalServerErrorResponse,
  },
})

export async function GET(request: NextRequest) {
  try {
    const { user, withRLS } = await getAuthenticatedUser()
    if (!user || !withRLS) return createErrorResponse('Unauthorized', 401)

    const assignments = await withRLS((db) =>
      db.select()
        .from(studyPalAssignments)
        .where(eq(studyPalAssignments.userId, user.id))
        .orderBy(studyPalAssignments.dueDate)
    )

    // Aggregate hours studied per subject
    const sessionHours = await withRLS((db) =>
      db.select({
        subject: studyPalStudySessions.subject,
        totalMinutes: sql<number>`SUM(${studyPalStudySessions.durationMinutes})`.as('total_minutes'),
      })
        .from(studyPalStudySessions)
        .where(eq(studyPalStudySessions.userId, user.id))
        .groupBy(studyPalStudySessions.subject)
    )

    const hoursMap: Record<string, number> = {}
    for (const row of sessionHours) {
      hoursMap[row.subject] = (row.totalMinutes ?? 0) / 60
    }

    const normalized = assignments.map((a) => {
      const hoursStudied = hoursMap[a.subject] ?? 0
      const gradeWeight = Number(a.gradeWeight)
      const estimatedHours = Number(a.estimatedHours)
      const priorityScore = computePriorityScore(gradeWeight, a.dueDate, estimatedHours, hoursStudied, a.status)
      return {
        ...a,
        grade_weight: gradeWeight,
        estimated_hours: estimatedHours,
        priority_score: priorityScore,
        hours_studied: Math.round(hoursStudied * 10) / 10,
      }
    })

    return NextResponse.json({ assignments: toSnakeCase(normalized), count: normalized.length })
  } catch (error) {
    console.error('GET /api/modules/study-pal/assignments error:', error instanceof Error ? error.message : error)
    return createErrorResponse('Internal server error', 500)
  }
}

export async function POST(request: NextRequest) {
  try {
    const validation = await validateRequestBody(request, createAssignmentSchema)
    if (!validation.success) return validation.response

    const { user, withRLS } = await getAuthenticatedUser()
    if (!user || !withRLS) return createErrorResponse('Unauthorized', 401)

    const { title, subject, type, due_date, grade_weight, estimated_hours, status } = validation.data

    const rows = await withRLS((db) =>
      db.insert(studyPalAssignments)
        .values({
          userId: user.id,
          title,
          subject,
          type,
          dueDate: due_date,
          gradeWeight: grade_weight.toString(),
          estimatedHours: estimated_hours.toString(),
          status: status ?? 'not_started',
        })
        .returning()
    )

    const a = rows[0]
    const result = {
      ...a,
      grade_weight: Number(a.gradeWeight),
      estimated_hours: Number(a.estimatedHours),
      priority_score: computePriorityScore(Number(a.gradeWeight), a.dueDate, Number(a.estimatedHours), 0, a.status),
      hours_studied: 0,
    }

    return NextResponse.json({ assignment: toSnakeCase(result) }, { status: 201 })
  } catch (error) {
    console.error('POST /api/modules/study-pal/assignments error:', error instanceof Error ? error.message : error)
    return createErrorResponse('Internal server error', 500)
  }
}
