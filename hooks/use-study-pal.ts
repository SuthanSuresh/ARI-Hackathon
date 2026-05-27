import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type {
  Assignment,
  StudySession,
  ChatMessage,
  StudyPalSettings,
  CreateAssignmentRequest,
  UpdateAssignmentRequest,
  CreateStudySessionRequest,
  UpdateStudySessionRequest,
} from '../types'

const ASSIGNMENTS_KEY = ['study-pal-assignments']
const SESSIONS_KEY = ['study-pal-sessions']
const CHAT_KEY = ['study-pal-chat']
const SETTINGS_KEY = ['study-pal-settings']

// ─── Assignments ─────────────────────────────────────────────────────────────

export function useStudyPalAssignments() {
  return useQuery({
    queryKey: ASSIGNMENTS_KEY,
    queryFn: async (): Promise<Assignment[]> => {
      const res = await fetch('/api/modules/study-pal/assignments')
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to fetch assignments')
      }
      const data = await res.json()
      return data.assignments || []
    },
  })
}

export function useCreateAssignment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreateAssignmentRequest): Promise<Assignment> => {
      const res = await fetch('/api/modules/study-pal/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        const details = (err.details as Array<{ message: string }> | undefined)?.map((d) => d.message).join(', ')
        throw new Error(details || err.error || 'Failed to create assignment')
      }
      return (await res.json()).assignment
    },
    onMutate: async (newItem) => {
      await queryClient.cancelQueries({ queryKey: ASSIGNMENTS_KEY })
      const previous = queryClient.getQueryData<Assignment[]>(ASSIGNMENTS_KEY)
      queryClient.setQueryData<Assignment[]>(ASSIGNMENTS_KEY, (old = []) => [
        {
          id: 'temp-' + Date.now(),
          user_id: '',
          ...newItem,
          grade_weight: newItem.grade_weight,
          estimated_hours: newItem.estimated_hours,
          status: newItem.status ?? 'not_started',
          priority_score: 0,
          hours_studied: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        } as Assignment,
        ...old,
      ])
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(ASSIGNMENTS_KEY, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ASSIGNMENTS_KEY }),
  })
}

export function useUpdateAssignment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: UpdateAssignmentRequest): Promise<Assignment> => {
      const res = await fetch(`/api/modules/study-pal/assignments/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...body }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        const details = (err.details as Array<{ message: string }> | undefined)?.map((d) => d.message).join(', ')
        throw new Error(details || err.error || 'Failed to update assignment')
      }
      return (await res.json()).assignment
    },
    onMutate: async (updated) => {
      await queryClient.cancelQueries({ queryKey: ASSIGNMENTS_KEY })
      const previous = queryClient.getQueryData<Assignment[]>(ASSIGNMENTS_KEY)
      queryClient.setQueryData<Assignment[]>(ASSIGNMENTS_KEY, (old = []) =>
        old.map((a) => a.id === updated.id ? { ...a, ...updated } : a)
      )
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(ASSIGNMENTS_KEY, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ASSIGNMENTS_KEY }),
  })
}

export function useDeleteAssignment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const res = await fetch(`/api/modules/study-pal/assignments/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to delete assignment')
      }
    },
    onMutate: async (deletedId) => {
      await queryClient.cancelQueries({ queryKey: ASSIGNMENTS_KEY })
      const previous = queryClient.getQueryData<Assignment[]>(ASSIGNMENTS_KEY)
      queryClient.setQueryData<Assignment[]>(ASSIGNMENTS_KEY, (old = []) =>
        old.filter((a) => a.id !== deletedId)
      )
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(ASSIGNMENTS_KEY, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ASSIGNMENTS_KEY }),
  })
}

// ─── Study Sessions ───────────────────────────────────────────────────────────

export function useStudySessions() {
  return useQuery({
    queryKey: SESSIONS_KEY,
    queryFn: async (): Promise<StudySession[]> => {
      const res = await fetch('/api/modules/study-pal/study-sessions')
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to fetch study sessions')
      }
      return (await res.json()).sessions || []
    },
  })
}

export function useCreateStudySession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreateStudySessionRequest): Promise<StudySession> => {
      const res = await fetch('/api/modules/study-pal/study-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        const details = (err.details as Array<{ message: string }> | undefined)?.map((d) => d.message).join(', ')
        throw new Error(details || err.error || 'Failed to log study session')
      }
      return (await res.json()).session
    },
    onMutate: async (newSession) => {
      await queryClient.cancelQueries({ queryKey: SESSIONS_KEY })
      const previous = queryClient.getQueryData<StudySession[]>(SESSIONS_KEY)
      queryClient.setQueryData<StudySession[]>(SESSIONS_KEY, (old = []) => [
        {
          id: 'temp-' + Date.now(),
          user_id: '',
          ...newSession,
          notes: newSession.notes ?? undefined,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        } as StudySession,
        ...old,
      ])
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(SESSIONS_KEY, context.previous)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_KEY })
      queryClient.invalidateQueries({ queryKey: ASSIGNMENTS_KEY })
    },
  })
}

export function useUpdateStudySession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: UpdateStudySessionRequest): Promise<StudySession> => {
      const res = await fetch(`/api/modules/study-pal/study-sessions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...body }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        const details = (err.details as Array<{ message: string }> | undefined)?.map((d) => d.message).join(', ')
        throw new Error(details || err.error || 'Failed to update session')
      }
      return (await res.json()).session
    },
    onMutate: async (updated) => {
      await queryClient.cancelQueries({ queryKey: SESSIONS_KEY })
      const previous = queryClient.getQueryData<StudySession[]>(SESSIONS_KEY)
      queryClient.setQueryData<StudySession[]>(SESSIONS_KEY, (old = []) =>
        old.map((s) => s.id === updated.id ? { ...s, ...updated } : s)
      )
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(SESSIONS_KEY, context.previous)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_KEY })
      queryClient.invalidateQueries({ queryKey: ASSIGNMENTS_KEY })
    },
  })
}

export function useDeleteStudySession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const res = await fetch(`/api/modules/study-pal/study-sessions/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to delete session')
      }
    },
    onMutate: async (deletedId) => {
      await queryClient.cancelQueries({ queryKey: SESSIONS_KEY })
      const previous = queryClient.getQueryData<StudySession[]>(SESSIONS_KEY)
      queryClient.setQueryData<StudySession[]>(SESSIONS_KEY, (old = []) =>
        old.filter((s) => s.id !== deletedId)
      )
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(SESSIONS_KEY, context.previous)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_KEY })
      queryClient.invalidateQueries({ queryKey: ASSIGNMENTS_KEY })
    },
  })
}

// ─── Chat ─────────────────────────────────────────────────────────────────────

export function useChatMessages() {
  return useQuery({
    queryKey: CHAT_KEY,
    queryFn: async (): Promise<ChatMessage[]> => {
      const res = await fetch('/api/modules/study-pal/chat')
      if (!res.ok) return []
      return (await res.json()).messages || []
    },
  })
}

export function useSendChatMessage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (content: string): Promise<{ user_message: ChatMessage; assistant_message: ChatMessage }> => {
      const res = await fetch('/api/modules/study-pal/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to send message')
      }
      return res.json()
    },
    onMutate: async (content) => {
      await queryClient.cancelQueries({ queryKey: CHAT_KEY })
      const previous = queryClient.getQueryData<ChatMessage[]>(CHAT_KEY)
      queryClient.setQueryData<ChatMessage[]>(CHAT_KEY, (old = []) => [
        ...old,
        {
          id: 'temp-user-' + Date.now(),
          user_id: '',
          role: 'user',
          content,
          created_at: new Date().toISOString(),
        } as ChatMessage,
      ])
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(CHAT_KEY, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: CHAT_KEY }),
  })
}

export function useClearChat() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<void> => {
      const res = await fetch('/api/modules/study-pal/chat', { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to clear chat')
    },
    onSuccess: () => queryClient.setQueryData(CHAT_KEY, []),
  })
}

// ─── Settings ─────────────────────────────────────────────────────────────────

export function useStudyPalSettings() {
  return useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async (): Promise<Partial<StudyPalSettings>> => {
      const res = await fetch('/api/modules/study-pal/settings')
      if (!res.ok) return {}
      return res.json()
    },
  })
}

export function useUpdateStudyPalSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (settings: Partial<StudyPalSettings>): Promise<void> => {
      const res = await fetch('/api/modules/study-pal/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to save settings')
      }
    },
    onMutate: async (newSettings) => {
      await queryClient.cancelQueries({ queryKey: SETTINGS_KEY })
      const previous = queryClient.getQueryData<Partial<StudyPalSettings>>(SETTINGS_KEY)
      queryClient.setQueryData<Partial<StudyPalSettings>>(SETTINGS_KEY, (old = {}) => ({ ...old, ...newSettings }))
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(SETTINGS_KEY, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: SETTINGS_KEY }),
  })
}
