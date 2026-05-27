'use client'

import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useModuleEnabled } from '@/lib/modules/module-hooks'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Loader2, Plus, Pencil, Trash2, BookOpen, AlertTriangle } from 'lucide-react'
import {
  useStudyPalAssignments, useCreateAssignment, useUpdateAssignment,
  useDeleteAssignment, useStudyPalSettings,
} from '../../hooks/use-study-pal'
import type { Assignment, AssignmentStatus, AssignmentType, CreateAssignmentRequest } from '../../types'

type FieldErrors = Partial<Record<'title' | 'subject' | 'type' | 'due_date' | 'grade_weight' | 'estimated_hours', string>>

const EMPTY_FORM: Omit<CreateAssignmentRequest, 'status'> & { status: AssignmentStatus } = {
  title: '', subject: '', type: 'assignment', due_date: '', grade_weight: 0, estimated_hours: 1, status: 'not_started',
}

function validateForm(form: typeof EMPTY_FORM): FieldErrors {
  const errors: FieldErrors = {}
  if (!form.title.trim()) errors.title = 'Title is required'
  if (!form.subject.trim()) errors.subject = 'Subject is required'
  if (!form.due_date) errors.due_date = 'Due date is required'
  if (form.grade_weight < 0 || form.grade_weight > 100) errors.grade_weight = 'Must be 0–100'
  if (form.estimated_hours < 0) errors.estimated_hours = 'Must be 0 or greater'
  return errors
}

function daysUntil(dateStr: string): number {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const due = new Date(dateStr); due.setHours(0, 0, 0, 0)
  return Math.floor((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

function priorityColor(score: number) {
  if (score >= 75) return 'text-red-600'
  if (score >= 50) return 'text-orange-500'
  return 'text-green-600'
}

export default function AssignmentsPage() {
  const router = useRouter()
  const { toast } = useToast()
  const { enabled: quotesEnabled, loading: quotesLoading } = useModuleEnabled('quotes')
  const [randomQuote, setRandomQuote] = useState<{ quote: string } | null>(null)

  const { data: settings, isLoading: settingsLoading } = useStudyPalSettings()
  const { data: assignments = [], isLoading } = useStudyPalAssignments()
  const createAssignment = useCreateAssignment()
  const updateAssignment = useUpdateAssignment()
  const deleteAssignment = useDeleteAssignment()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Assignment | null>(null)
  const [form, setForm] = useState<typeof EMPTY_FORM>({ ...EMPTY_FORM })
  const [errors, setErrors] = useState<FieldErrors>({})

  // Filters
  const [filterSubject, setFilterSubject] = useState('all')
  const [filterStatus, setFilterStatus] = useState('active')
  const [filterType, setFilterType] = useState('all')
  const [sortBy, setSortBy] = useState<'due_date' | 'priority' | 'grade_weight'>('priority')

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
    const fromAssignments = [...new Set(assignments.map((a) => a.subject))]
    return [...new Set([...s, ...fromAssignments])].sort()
  }, [settings, assignments])

  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString().split('T')[0] }, [])

  const filtered = useMemo(() => {
    let list = [...assignments]
    if (filterSubject !== 'all') list = list.filter((a) => a.subject === filterSubject)
    if (filterStatus === 'active') list = list.filter((a) => a.status !== 'completed')
    else if (filterStatus !== 'all') list = list.filter((a) => a.status === filterStatus)
    if (filterType !== 'all') list = list.filter((a) => a.type === filterType)

    // Overdue incomplete always first
    const overdue = list.filter((a) => a.due_date < today && a.status !== 'completed')
    const rest = list.filter((a) => !(a.due_date < today && a.status !== 'completed'))

    if (sortBy === 'due_date') rest.sort((a, b) => a.due_date.localeCompare(b.due_date))
    else if (sortBy === 'priority') rest.sort((a, b) => (b.priority_score ?? 0) - (a.priority_score ?? 0))
    else if (sortBy === 'grade_weight') rest.sort((a, b) => b.grade_weight - a.grade_weight)

    return [...overdue, ...rest]
  }, [assignments, filterSubject, filterStatus, filterType, sortBy, today])

  const updateField = (field: keyof typeof EMPTY_FORM, value: unknown) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field as keyof FieldErrors]) setErrors((prev) => { const next = { ...prev }; delete next[field as keyof FieldErrors]; return next })
  }

  const openCreate = () => {
    setEditing(null)
    setForm({ ...EMPTY_FORM, subject: subjects[0] ?? '' })
    setErrors({})
    setDialogOpen(true)
  }

  const openEdit = (a: Assignment) => {
    setEditing(a)
    setForm({
      title: a.title, subject: a.subject, type: a.type, due_date: a.due_date,
      grade_weight: a.grade_weight, estimated_hours: a.estimated_hours, status: a.status,
    })
    setErrors({})
    setDialogOpen(true)
  }

  const handleSave = () => {
    const fieldErrors = validateForm(form)
    setErrors(fieldErrors)
    if (Object.keys(fieldErrors).length > 0) return

    if (editing) {
      updateAssignment.mutate(
        { id: editing.id, ...form },
        {
          onSuccess: () => { setDialogOpen(false); toast({ title: 'Assignment updated' }) },
          onError: (err) => toast({ variant: 'destructive', title: 'Failed to update', description: err.message }),
        }
      )
    } else {
      createAssignment.mutate(form, {
        onSuccess: () => { setDialogOpen(false); toast({ title: 'Assignment created' }) },
        onError: (err) => toast({ variant: 'destructive', title: 'Failed to create', description: err.message }),
      })
    }
  }

  const handleDelete = (a: Assignment) => {
    deleteAssignment.mutate(a.id, {
      onError: (err) => toast({ variant: 'destructive', title: 'Failed to delete', description: err.message }),
    })
  }

  const inputClass = (field: keyof FieldErrors) =>
    errors[field] ? 'border-red-500 focus-visible:ring-red-500' : ''

  const isSaving = createAssignment.isPending || updateAssignment.isPending

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-4xl font-medium">Assignments</h1>
          {quotesEnabled && randomQuote && (
            <p className="text-sm text-[#aa2020] mt-1">{randomQuote.quote}</p>
          )}
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4 mr-2" />
          New Assignment
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-36 h-8 text-sm">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="not_started">Not Started</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-36 h-8 text-sm">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="assignment">Assignments</SelectItem>
            <SelectItem value="test">Tests</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filterSubject} onValueChange={setFilterSubject}>
          <SelectTrigger className="w-40 h-8 text-sm">
            <SelectValue placeholder="Subject" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subjects</SelectItem>
            {subjects.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
          <SelectTrigger className="w-36 h-8 text-sm">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="priority">By Priority</SelectItem>
            <SelectItem value="due_date">By Due Date</SelectItem>
            <SelectItem value="grade_weight">By Grade Weight</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Assignments list */}
      {isLoading ? (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <BookOpen className="w-12 h-12 mb-3 opacity-40" />
            <p className="font-medium">No assignments found</p>
            <p className="text-sm mt-1">Add one to get started</p>
            <Button variant="outline" className="mt-4" onClick={openCreate}>
              <Plus className="w-4 h-4 mr-2" />Add Assignment
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((a) => {
            const days = daysUntil(a.due_date)
            const isOverdue = days < 0 && a.status !== 'completed'
            return (
              <Card key={a.id} className={cn(isOverdue && 'border-red-300 bg-red-50/40 dark:bg-red-950/20 dark:border-red-900')}>
                <CardContent className="p-4 flex items-center gap-3">
                  {isOverdue && <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium">{a.title}</span>
                      <Badge
                        variant="outline"
                        className={a.type === 'test'
                          ? 'border-orange-400 text-orange-600 text-xs'
                          : 'text-xs'}
                      >
                        {a.type === 'test' ? '📝 Test' : 'Assignment'}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">{a.status.replace('_', ' ')}</Badge>
                    </div>
                    <div className="flex gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
                      <span>{a.subject}</span>
                      <span>{a.grade_weight}% weight</span>
                      <span>~{a.estimated_hours}h est.</span>
                      <span className={isOverdue ? 'text-red-500 font-medium' : days <= 2 ? 'text-orange-500' : ''}>
                        {isOverdue
                          ? `${Math.abs(days)}d overdue`
                          : days === 0 ? 'Due today'
                            : `Due ${new Date(a.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}
                      </span>
                      {a.hours_studied !== undefined && a.hours_studied > 0 && (
                        <span>{a.hours_studied}h studied</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {a.status !== 'completed' && (
                      <span className={`text-sm font-semibold ${priorityColor(a.priority_score ?? 0)}`}>
                        {a.priority_score ?? 0}
                      </span>
                    )}
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(a)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-red-500 hover:text-red-600"
                      onClick={() => handleDelete(a)}
                      disabled={deleteAssignment.isPending}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => !isSaving && setDialogOpen(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Assignment' : 'New Assignment'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label htmlFor="a-title">Title *</Label>
              <Input id="a-title" value={form.title} onChange={(e) => updateField('title', e.target.value)} maxLength={200} className={inputClass('title')} placeholder="e.g. Essay on Chapter 5" />
              {errors.title && <p className="text-xs text-red-500">{errors.title}</p>}
            </div>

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
                <Label>Type *</Label>
                <Select value={form.type} onValueChange={(v) => updateField('type', v as AssignmentType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="assignment">Assignment</SelectItem>
                    <SelectItem value="test">📝 Test</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="a-due">Due Date *</Label>
                <Input id="a-due" type="date" value={form.due_date} onChange={(e) => updateField('due_date', e.target.value)} className={inputClass('due_date')} />
                {errors.due_date && <p className="text-xs text-red-500">{errors.due_date}</p>}
              </div>
              <div className="space-y-1">
                <Label htmlFor="a-weight">Grade Weight % *</Label>
                <Input id="a-weight" type="number" min={0} max={100} step={0.5} value={form.grade_weight} onChange={(e) => updateField('grade_weight', parseFloat(e.target.value) || 0)} className={inputClass('grade_weight')} />
                {errors.grade_weight && <p className="text-xs text-red-500">{errors.grade_weight}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="a-hours">Est. Hours</Label>
                <Input id="a-hours" type="number" min={0} max={999} step={0.5} value={form.estimated_hours} onChange={(e) => updateField('estimated_hours', parseFloat(e.target.value) || 0)} className={inputClass('estimated_hours')} />
                {errors.estimated_hours && <p className="text-xs text-red-500">{errors.estimated_hours}</p>}
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => updateField('status', v as AssignmentStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="not_started">Not Started</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {editing ? 'Save Changes' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
