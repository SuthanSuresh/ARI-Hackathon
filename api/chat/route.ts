import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth-helpers'
import { validateRequestBody, createErrorResponse, toSnakeCase } from '@/lib/api-helpers'
import {
  sendMessageSchema,
  ChatListResponseSchema,
  ChatSendResponseSchema,
} from '@/modules/study-pal/lib/validation'
import { registry } from '@/lib/openapi/registry'
import { DEFAULT_SECURITY, ErrorResponseSchema, InternalServerErrorResponse } from '@/lib/openapi/common'
import { studyPalChatMessages, studyPalAssignments, studyPalStudySessions, moduleSettings } from '@/lib/db/schema'
import { eq, asc, desc } from 'drizzle-orm'

registry.registerPath({
  method: 'get',
  path: '/api/modules/study-pal/chat',
  operationId: 'listStudyPalChatMessages',
  summary: "List the user's chat history",
  tags: ['study-pal'],
  security: DEFAULT_SECURITY,
  responses: {
    200: { description: 'Chat history', content: { 'application/json': { schema: ChatListResponseSchema } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    500: InternalServerErrorResponse,
  },
})

registry.registerPath({
  method: 'post',
  path: '/api/modules/study-pal/chat',
  operationId: 'sendStudyPalChatMessage',
  summary: 'Send a message and get an AI response',
  tags: ['study-pal'],
  security: DEFAULT_SECURITY,
  request: { body: { content: { 'application/json': { schema: sendMessageSchema } } } },
  responses: {
    200: { description: 'User and assistant messages', content: { 'application/json': { schema: ChatSendResponseSchema } } },
    400: { description: 'Validation error', content: { 'application/json': { schema: ErrorResponseSchema } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    500: InternalServerErrorResponse,
  },
})

registry.registerPath({
  method: 'delete',
  path: '/api/modules/study-pal/chat',
  operationId: 'clearStudyPalChat',
  summary: 'Clear all chat history',
  tags: ['study-pal'],
  security: DEFAULT_SECURITY,
  responses: {
    200: { description: 'Chat cleared', content: { 'application/json': { schema: ChatListResponseSchema } } },
    401: { description: 'Unauthorized', content: { 'application/json': { schema: ErrorResponseSchema } } },
    500: InternalServerErrorResponse,
  },
})

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

export async function GET(request: NextRequest) {
  try {
    const { user, withRLS } = await getAuthenticatedUser()
    if (!user || !withRLS) return createErrorResponse('Unauthorized', 401)

    const messages = await withRLS((db) =>
      db.select()
        .from(studyPalChatMessages)
        .where(eq(studyPalChatMessages.userId, user.id))
        .orderBy(asc(studyPalChatMessages.createdAt))
    )

    return NextResponse.json({ messages: toSnakeCase(messages) })
  } catch (error) {
    console.error('GET /api/modules/study-pal/chat error:', error instanceof Error ? error.message : error)
    return createErrorResponse('Internal server error', 500)
  }
}

export async function POST(request: NextRequest) {
  try {
    const validation = await validateRequestBody(request, sendMessageSchema)
    if (!validation.success) return validation.response

    const { user, withRLS } = await getAuthenticatedUser()
    if (!user || !withRLS) return createErrorResponse('Unauthorized', 401)

    const { content } = validation.data

    // Save user message
    const userMsgRows = await withRLS((db) =>
      db.insert(studyPalChatMessages)
        .values({ userId: user.id, role: 'user', content })
        .returning()
    )
    const userMessage = userMsgRows[0]

    // Fetch recent chat history (last 20 messages)
    const history = await withRLS((db) =>
      db.select()
        .from(studyPalChatMessages)
        .where(eq(studyPalChatMessages.userId, user.id))
        .orderBy(asc(studyPalChatMessages.createdAt))
        .limit(20)
    )

    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      const fallbackRows = await withRLS((db) =>
        db.insert(studyPalChatMessages)
          .values({
            userId: user.id,
            role: 'assistant',
            content: 'AI Assistant is not configured. Please add your OPENAI_API_KEY to .env.local to enable AI-powered study advice.',
          })
          .returning()
      )
      return NextResponse.json({
        user_message: toSnakeCase(userMessage),
        assistant_message: toSnakeCase(fallbackRows[0]),
      })
    }

    // Gather context for the system prompt
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayStr = today.toISOString().split('T')[0]

    const [assignments, sessions, settingsRows] = await Promise.all([
      withRLS((db) =>
        db.select().from(studyPalAssignments)
          .where(eq(studyPalAssignments.userId, user.id))
          .orderBy(studyPalAssignments.dueDate)
      ),
      withRLS((db) =>
        db.select().from(studyPalStudySessions)
          .where(eq(studyPalStudySessions.userId, user.id))
          .orderBy(desc(studyPalStudySessions.sessionDate))
      ),
      withRLS((db) =>
        db.select({ settings: moduleSettings.settings }).from(moduleSettings)
          .where(eq(moduleSettings.moduleId, 'study-pal')).limit(1)
      ),
    ])

    const storedSettings = (settingsRows[0]?.settings ?? {}) as Record<string, unknown>
    const degree = (storedSettings.degree as string) || 'unknown program'
    const semester = (storedSettings.semester as string) || 'current semester'

    // Hours studied per subject
    const subjectMinutes: Record<string, number> = {}
    for (const s of sessions) {
      subjectMinutes[s.subject] = (subjectMinutes[s.subject] ?? 0) + s.durationMinutes
    }

    const incomplete = assignments.filter((a) => a.status !== 'completed')
    const overdue = incomplete.filter((a) => a.dueDate < todayStr)

    const assignmentLines = incomplete.map((a) => {
      const gradeWeight = Number(a.gradeWeight)
      const estimatedHours = Number(a.estimatedHours)
      const hoursStudied = (subjectMinutes[a.subject] ?? 0) / 60
      const daysLeft = Math.floor((new Date(a.dueDate).getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
      const flag = daysLeft < 0 ? ` [OVERDUE by ${Math.abs(daysLeft)} day(s)]` : ` [${daysLeft} day(s) left]`
      return `  - "${a.title}" (${a.type}, ${a.subject}) — ${gradeWeight}% weight, due ${formatDate(a.dueDate)}${flag}, status: ${a.status}, estimated ${estimatedHours}h, ${hoursStudied.toFixed(1)}h studied on ${a.subject}`
    }).join('\n')

    const sessionLines = sessions.slice(0, 10).map((s) =>
      `  - ${formatDate(s.sessionDate)}: ${s.subject} for ${s.durationMinutes}min${s.notes ? ` (${s.notes})` : ''}`
    ).join('\n')

    const subjectSummary = Object.entries(subjectMinutes)
      .map(([subj, mins]) => `  - ${subj}: ${(mins / 60).toFixed(1)}h total`)
      .join('\n')

    const systemPrompt = `You are StudyPal, an AI study assistant. You help students plan their study time, prioritize assignments, and stay on top of their workload.

Student Profile:
- Program: ${degree}
- Semester: ${semester}
- Today: ${formatDate(todayStr)}

Current Assignments & Tests (${incomplete.length} incomplete, ${overdue.length} overdue):
${assignmentLines || '  None'}

Recent Study Sessions (last 10):
${sessionLines || '  None logged'}

Time Studied by Subject:
${subjectSummary || '  No sessions logged yet'}

Instructions:
- Give specific, actionable advice based on the student's data above.
- Reference assignments by name, due dates, and hours studied when recommending.
- Flag overdue items prominently.
- Keep responses concise and encouraging. Use bullet points when helpful.`

    const chatMessages = history.slice(0, -1).map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }))
    chatMessages.push({ role: 'user' as const, content })

    const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'system', content: systemPrompt }, ...chatMessages],
        max_tokens: 600,
        temperature: 0.7,
      }),
    })

    let assistantContent = 'Sorry, I could not generate a response right now. Please try again.'
    if (openaiRes.ok) {
      const data = await openaiRes.json() as { choices?: Array<{ message?: { content?: string } }> }
      assistantContent = data.choices?.[0]?.message?.content ?? assistantContent
    } else {
      console.error('OpenAI error:', openaiRes.status)
    }

    const assistantRows = await withRLS((db) =>
      db.insert(studyPalChatMessages)
        .values({ userId: user.id, role: 'assistant', content: assistantContent })
        .returning()
    )

    return NextResponse.json({
      user_message: toSnakeCase(userMessage),
      assistant_message: toSnakeCase(assistantRows[0]),
    })
  } catch (error) {
    console.error('POST /api/modules/study-pal/chat error:', error instanceof Error ? error.message : error)
    return createErrorResponse('Internal server error', 500)
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { user, withRLS } = await getAuthenticatedUser()
    if (!user || !withRLS) return createErrorResponse('Unauthorized', 401)

    await withRLS((db) =>
      db.delete(studyPalChatMessages).where(eq(studyPalChatMessages.userId, user.id))
    )

    return NextResponse.json({ messages: [] })
  } catch (error) {
    console.error('DELETE /api/modules/study-pal/chat error:', error instanceof Error ? error.message : error)
    return createErrorResponse('Internal server error', 500)
  }
}
