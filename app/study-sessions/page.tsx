'use client'

import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useModuleEnabled } from '@/lib/modules/module-hooks'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Loader2, Plus, Pencil, Trash2, Clock } from 'lucide-react'
import {
  useStudySessions, useCreateStudySession, useUpdateStudySession,
  useDeleteStudySession, useStudyPalSettings,
} from '../../hooks/use-study-pal'
import type { StudySession, CreateStudySessionRequest } from '../../types'

type FieldErrors = Partial<Record<'subject' | 'session_date' | 'duration_minutes' | 'notes', string>>

const EMPTY_FORM: CreateStudySessionRequest = {
  subject: '', session_date: new Date().toISOString().split('T')[0], duration_minutes: 60, notes: '',
}

function validateForm(form: CreateStudySessionRequest): FieldErrors {
  const errors: FieldErrors = {}
  if (!form.subject.trim()) errors.subject = 'Subject is required'
  if (!form.session_date) errors.session_date = 'Date is required'
  if (!form.duration_minutes || form.duration_minutes < 1) errors.duration_minutes = 'Duration must be at least 1 minute'
  if (form.duration_minutes > 1440) errors.duration_minutes = 'Duration cannot exceed 1440 minutes (24 hours)'
  if (form.notes && form.notes.length > 1000) errors.notes = 'Notes must be 1000 characters or fewer'
  return errors
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

export default function StudySessionsPage() {
  const router = useRouter()
  const { toast } = useToast()
  const { enabled: quotesEnabled, loading: quotesLoading } = useModuleEnabled('quotes')
  const [randomQuote, setRandomQuote] = useState<{ quote: string } | null>(null)

  const { data: settings, isLoading: settingsLoading } = useStudyPalSettings()
  const { data: sessions = [], isLoading } = useStudySessions()
  const createSession = useCreateStudySession()
  const updateSession = useUpdateStudySession()
  const deleteSession = useDeleteStudySession()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<StudySession | null>(null)
  const [form, setForm] = useState<CreateStudySessionRequest>({ ...EMPTY_FORM })
  const [errors, setErrors] = useState<FieldErrors>({})

  useEffect(() => {
    if (!settingsLoading && settings && !settings.onboardingCompleted) router.replace('/study-pal')
  }, [settings, settingsLoading, router])

  useEffect(() => {
    if (!quotesEnabled || quotesLoading) return
    let cancelled = false
    fetch('/api/modules/quotes/quotes')
      .then((r) => r.ok ? r.json() : [])
      .then((quotes) => { if (!cancelled && quotes.length > 0) setRandomQuote(quotes[Math.floor(Math.random() * quotes.length)]) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [quotesEnabled, quotesLoading])

  const subjects = useMemo(() => {
    const s = settings?.subjects ?? []
    const fromSessions = [...new Set(sessions.map((s) => s.subject))]
    return [...new Set([...s, ...fromSessions])].sort()
  }, [settings, sessions])

  const totalMinutes = useMemo(() => sessions.reduce((sum, s) => sum + s.duration_minutes, 0), [sessions])

  const updateField = (field: keyof CreateStudySessionRequest, value: unknown) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field as keyof FieldErrors]) setErrors((prev) => { const next = { ...prev }; delete next[field as keyof FieldErrors]; return next })
  }

  const openCreate = () => {
    setEditing(null)
    setForm({ ...EMPTY_FORM, subject: subjects[0] ?? '', session_date: new Date().toISOString().split('T')[0] })
    setErrors({})
    setDialogOpen(true)
  }

  const openEdit = (s: StudySession) => {
    setEditing(s)
    setForm({ subject: s.subject, session_date: s.session_date, duration_minutes: s.duration_minutes, notes: s.notes ?? '' })
    setErrors({})
    setDialogOpen(true)
  }

  const handleSave = () => {
    const fieldErrors = validateForm(form)
    setErrors(fieldErrors)
    if (Object.keys(fieldErrors).length > 0) return

    const payload = { ...form, notes: form.notes?.trim() || undefined }

    if (editing) {
      updateSession.mutate({ id: editing.id, ...payload }, {
        onSuccess: () => { setDialogOpen(false); toast({ title: 'Session updated' }) },
        onError: (err) => toast({ variant: 'destructive', title: 'Failed to update', description: err.message }),
      })
    } else {
      createSession.mutate(payload, {
        onSuccess: () => { setDialogOpen(false); toast({ title: 'Session logged' }) },
        onError: (err) => toast({ variant: 'destructive', title: 'Failed to log session', description: err.message }),
      })
    }
  }

  const handleDelete = (s: StudySession) => {
    deleteSession.mutate(s.id, {
      onError: (err) => toast({ variant: 'destructive', title: 'Failed to delete', description: err.message }),
    })
  }

  const inputClass = (field: keyof FieldErrors) =>
    errors[field] ? 'border-red-500 focus-visible:ring-red-500' : ''

  const isSaving = createSession.isPending || updateSession.isPending

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-4xl font-medium">Study Sessions</h1>
          {quotesEnabled && randomQuote && (
            <p className="text-sm text-[#aa2020] mt-1">{randomQuote.quote}</p>
          )}
          {totalMinutes > 0 && (
            <p className="text-sm text-muted-foreground mt-1">
              {formatDuration(totalMinutes)} studied across {sessions.length} session{sessions.length !== 1 ? 's' : ''}
            </p>
          )}
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4 mr-2" />
          Log Session
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      ) : sessions.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Clock className="w-12 h-12 mb-3 opacity-40" />
            <p className="font-medium">No study sessions logged yet</p>
            <p className="text-sm mt-1">Track your study time to see personalised insights</p>
            <Button variant="outline" className="mt-4" onClick={openCreate}>
              <Plus className="w-4 h-4 mr-2" />Log Your First Session
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {sessions.map((s) => (
            <Card key={s.id}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{s.subject}</span>
                    <span className="text-sm text-muted-foreground">·</span>
                    <span className="text-sm font-medium text-primary">{formatDuration(s.duration_minutes)}</span>
                  </div>
                  <div className="flex gap-3 text-xs text-muted-foreground mt-0.5">
                    <span>{new Date(s.session_date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                    {s.notes && <span className="truncate max-w-xs">{s.notes}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(s)}>
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-red-500 hover:text-red-600"
                    onClick={() => handleDelete(s)}
                    disabled={deleteSession.isPending}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => !isSaving && setDialogOpen(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Session' : 'Log Study Session'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Subject *</Label>
                {subjects.length > 0 ? (
                  <Select value={form.subject} onValueChange={(v) => updateField('subject', v)}>
                    <SelectTrigger className={errors.subject ? 'border-red-500' : ''}>
                      <SelectValue placeholder="Select subject" />
                    </SelectTrigger>
                    <SelectContent>
                      {subjects.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input value={form.subject} onChange={(e) => updateField('subject', e.target.value)} maxLength={100} className={inputClass('subject')} placeholder="e.g. Mathematics" />
                )}
                {errors.subject && <p className="text-xs text-red-500">{errors.subject}</p>}
              </div>

              <div className="space-y-1">
                <Label htmlFor="s-date">Date *</Label>
                <Input id="s-date" type="date" value={form.session_date} onChange={(e) => updateField('session_date', e.target.value)} className={inputClass('session_date')} />
                {errors.session_date && <p className="text-xs text-red-500">{errors.session_date}</p>}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="s-dur">Duration (minutes) *</Label>
              <Input id="s-dur" type="number" min={1} max={1440} value={form.duration_minutes} onChange={(e) => updateField('duration_minutes', parseInt(e.target.value) || 1)} className={inputClass('duration_minutes')} />
              {errors.duration_minutes && <p className="text-xs text-red-500">{errors.duration_minutes}</p>}
              {form.duration_minutes > 0 && (
                <p className="text-xs text-muted-foreground">{formatDuration(form.duration_minutes)}</p>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="s-notes">Notes (optional)</Label>
              <Textarea
                id="s-notes"
                value={form.notes ?? ''}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="What did you cover? Any challenges?"
                maxLength={1000}
                rows={3}
                className={inputClass('notes')}
              />
              {errors.notes && <p className="text-xs text-red-500">{errors.notes}</p>}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isSaving}>Cancel</Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {editing ? 'Save Changes' : 'Log Session'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
