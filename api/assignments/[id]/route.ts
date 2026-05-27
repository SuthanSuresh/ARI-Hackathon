import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth-helpers'
import { validateRequestBody, createErrorResponse, toSnakeCase } from '@/lib/api-helpers'
import {
  updateAssignmentSchema,
  AssignmentSingleResponseSchema,
  DeleteResponseSchema,
} from '@/modules/study-pal/lib/validation'
import { registry } from '@/lib/openapi/registry'
import { DEFAULT_SECURITY, ErrorResponseSchema, InternalServerErrorResponse } from '@/lib/openapi/common'
import { studyPalAssignments } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'

registry.registerPath({
  method: 'put',
  path: '/api/modules/study-pal/assignments/{id}',
  operationId: 'updateStudyPalAssignment',
  summary: 'Update an assignment or test',
  tags: ['study-pal'],
  security: DEFAULT_SECURITY,
  request: { body: { content: { 'application/json': { schema: updateAssignmentSchema } } } },
  responses: {
    200: { description: 'Updated assignment', content: { 'application/json': { schema: AssignmentSingleResponseSchema } } },
    400: { description: 'Validation error', content: { 'application/json': { schema: ErrorResponseSchema } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    404: { description: 'Assignment not found', content: { 'application/json': { schema: ErrorResponseSchema } } },
    500: InternalServerErrorResponse,
  },
})

registry.registerPath({
  method: 'delete',
  path: '/api/modules/study-pal/assignments/{id}',
  operationId: 'deleteStudyPalAssignment',
  summary: 'Delete an assignment or test',
  tags: ['study-pal'],
  security: DEFAULT_SECURITY,
  responses: {
    200: { description: 'Assignment deleted', content: { 'application/json': { schema: DeleteResponseSchema } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    404: { description: 'Assignment not found', content: { 'application/json': { schema: ErrorResponseSchema } } },
    500: InternalServerErrorResponse,
  },
})

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const validation = await validateRequestBody(request, updateAssignmentSchema)
    if (!validation.success) return validation.response

    const { user, withRLS } = await getAuthenticatedUser()
    if (!user || !withRLS) return createErrorResponse('Unauthorized', 401)

    const { title, subject, type, due_date, grade_weight, estimated_hours, status } = validation.data

    const rows = await withRLS((db) =>
      db.update(studyPalAssignments)
        .set({
          title,
          subject,
          type,
          dueDate: due_date,
          gradeWeight: grade_weight.toString(),
          estimatedHours: estimated_hours.toString(),
          status: status ?? 'not_started',
          updatedAt: new Date().toISOString(),
        })
        .where(and(eq(studyPalAssignments.id, id), eq(studyPalAssignments.userId, user.id)))
        .returning()
    )

    if (rows.length === 0) return createErrorResponse('Assignment not found', 404)

    const a = rows[0]
    const result = {
      ...a,
      grade_weight: Number(a.gradeWeight),
      estimated_hours: Number(a.estimatedHours),
    }

    return NextResponse.json({ assignment: toSnakeCase(result) })
  } catch (error) {
    console.error('PUT /api/modules/study-pal/assignments/[id] error:', error instanceof Error ? error.message : error)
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
      db.delete(studyPalAssignments)
        .where(and(eq(studyPalAssignments.id, id), eq(studyPalAssignments.userId, user.id)))
        .returning({ id: studyPalAssignments.id })
    )

    if (rows.length === 0) return createErrorResponse('Assignment not found', 404)

    return NextResponse.json({ success: true, message: 'Assignment deleted successfully' })
  } catch (error) {
    console.error('DELETE /api/modules/study-pal/assignments/[id] error:', error instanceof Error ? error.message : error)
    return createErrorResponse('Internal server error', 500)
  }
}
