import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth-helpers'
import { validateRequestBody, createErrorResponse, toSnakeCase } from '@/lib/api-helpers'
import {
  createStudySessionSchema,
  StudySessionListResponseSchema,
  StudySessionSingleResponseSchema,
} from '@/modules/study-pal/lib/validation'
import { registry } from '@/lib/openapi/registry'
import { DEFAULT_SECURITY, ErrorResponseSchema, InternalServerErrorResponse } from '@/lib/openapi/common'
import { studyPalStudySessions } from '@/lib/db/schema'
import { eq, desc } from 'drizzle-orm'

registry.registerPath({
  method: 'get',
  path: '/api/modules/study-pal/study-sessions',
  operationId: 'listStudyPalStudySessions',
  summary: "List the user's study sessions",
  tags: ['study-pal'],
  security: DEFAULT_SECURITY,
  responses: {
    200: { description: 'List of study sessions', content: { 'application/json': { schema: StudySessionListResponseSchema } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    500: InternalServerErrorResponse,
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/modules/study-pal/study-sessions',
  operationId: 'createStudyPalStudySession',
  summary: 'Log a new study session',
  tags: ['study-pal'],
  security: DEFAULT_SECURITY,
  request: { body: { content: { 'application/json': { schema: createStudySessionSchema } } } },
  responses: {
    201: { description: 'Created study session', content: { 'application/json': { schema: StudySessionSingleResponseSchema } } },
    400: { description: 'Validation error', content: { 'application/json': { schema: ErrorResponseSchema } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    500: InternalServerErrorResponse,
  },
})

export async function GET(request: NextRequest) {
  try {
    const { user, withRLS } = await getAuthenticatedUser()
    if (!user || !withRLS) return createErrorResponse('Unauthorized', 401)

    const sessions = await withRLS((db) =>
      db.select()
        .from(studyPalStudySessions)
        .where(eq(studyPalStudySessions.userId, user.id))
        .orderBy(desc(studyPalStudySessions.sessionDate))
    )

    return NextResponse.json({ sessions: toSnakeCase(sessions), count: sessions.length })
  } catch (error) {
    console.error('GET /api/modules/study-pal/study-sessions error:', error instanceof Error ? error.message : error)
    return createErrorResponse('Internal server error', 500)
  }
}

export async function POST(request: NextRequest) {
  try {
    const validation = await validateRequestBody(request, createStudySessionSchema)
    if (!validation.success) return validation.response

    const { user, withRLS } = await getAuthenticatedUser()
    if (!user || !withRLS) return createErrorResponse('Unauthorized', 401)

    const { subject, session_date, duration_minutes, notes } = validation.data

    const rows = await withRLS((db) =>
      db.insert(studyPalStudySessions)
        .values({
          userId: user.id,
          subject,
          sessionDate: session_date,
          durationMinutes: duration_minutes,
          notes: notes ?? null,
        })
        .returning()
    )

    return NextResponse.json({ session: toSnakeCase(rows[0]) }, { status: 201 })
  } catch (error) {
    console.error('POST /api/modules/study-pal/study-sessions error:', error instanceof Error ? error.message : error)
    return createErrorResponse('Internal server error', 500)
  }
}
