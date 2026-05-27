import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth-helpers'
import { validateRequestBody, createErrorResponse, toSnakeCase } from '@/lib/api-helpers'
import {
  updateStudySessionSchema,
  StudySessionSingleResponseSchema,
  DeleteResponseSchema,
} from '@/modules/study-pal/lib/validation'
import { registry } from '@/lib/openapi/registry'
import { DEFAULT_SECURITY, ErrorResponseSchema, InternalServerErrorResponse } from '@/lib/openapi/common'
import { studyPalStudySessions } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'

registry.registerPath({
  method: 'put',
  path: '/api/modules/study-pal/study-sessions/{id}',
  operationId: 'updateStudyPalStudySession',
  summary: 'Update a study session',
  tags: ['study-pal'],
  security: DEFAULT_SECURITY,
  request: { body: { content: { 'application/json': { schema: updateStudySessionSchema } } } },
  responses: {
    200: { description: 'Updated study session', content: { 'application/json': { schema: StudySessionSingleResponseSchema } } },
    400: { description: 'Validation error', content: { 'application/json': { schema: ErrorResponseSchema } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    404: { description: 'Session not found', content: { 'application/json': { schema: ErrorResponseSchema } } },
    500: InternalServerErrorResponse,
  },
})

registry.registerPath({
  method: 'delete',
  path: '/api/modules/study-pal/study-sessions/{id}',
  operationId: 'deleteStudyPalStudySession',
  summary: 'Delete a study session',
  tags: ['study-pal'],
  security: DEFAULT_SECURITY,
  responses: {
    200: { description: 'Session deleted', content: { 'application/json': { schema: DeleteResponseSchema } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    404: { description: 'Session not found', content: { 'application/json': { schema: ErrorResponseSchema } } },
    500: InternalServerErrorResponse,
  },
})

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const validation = await validateRequestBody(request, updateStudySessionSchema)
    if (!validation.success) return validation.response

    const { user, withRLS } = await getAuthenticatedUser()
    if (!user || !withRLS) return createErrorResponse('Unauthorized', 401)

    const { subject, session_date, duration_minutes, notes } = validation.data

    const rows = await withRLS((db) =>
      db.update(studyPalStudySessions)
        .set({
          subject,
          sessionDate: session_date,
          durationMinutes: duration_minutes,
          notes: notes ?? null,
          updatedAt: new Date().toISOString(),
        })
        .where(and(eq(studyPalStudySessions.id, id), eq(studyPalStudySessions.userId, user.id)))
        .returning()
    )

    if (rows.length === 0) return createErrorResponse('Session not found', 404)

    return NextResponse.json({ session: toSnakeCase(rows[0]) })
  } catch (error) {
    console.error('PUT /api/modules/study-pal/study-sessions/[id] error:', error instanceof Error ? error.message : error)
    return createErrorResponse('Internal server error', 500)
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const { user, withRLS } = await getAuthenticatedUser()
    if (!user || !withRLS) return createErrorResponse('Unauthorized', 401)

    const rows = await withRLS((db) =>
      db.delete(studyPalStudySessions)
        .where(and(eq(studyPalStudySessions.id, id), eq(studyPalStudySessions.userId, user.id)))
        .returning({ id: studyPalStudySessions.id })
    )

    if (rows.length === 0) return createErrorResponse('Session not found', 404)

    return NextResponse.json({ success: true, message: 'Session deleted successfully' })
  } catch (error) {
    console.error('DELETE /api/modules/study-pal/study-sessions/[id] error:', error instanceof Error ? error.message : error)
    return createErrorResponse('Internal server error', 500)
  }
}
