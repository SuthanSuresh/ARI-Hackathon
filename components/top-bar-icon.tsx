'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { GraduationCap, X, Plus, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useToast } from '@/hooks/use-toast'
import { useCreateAssignment, useStudyPalSettings } from '../hooks/use-study-pal'
import { cn } from '@/lib/utils'

interface QuickAddForm {
  title: string
  subject: string
  due_date: string
  grade_weight: string
}

const EMPTY_FORM: QuickAddForm = { title: '', subject: '', due_date: '', grade_weight: '' }

type FieldErrors = Partial<Record<keyof QuickAddForm, string>>

function validateQuickAdd(form: QuickAddForm): FieldErrors {
  const errors: FieldErrors = {}
  if (!form.title.trim()) errors.title = 'Title is required'
  if (!form.subject.trim()) errors.subject = 'Subject is required'
  if (!form.due_date) errors.due_date = 'Due date is required'
  const w = parseFloat(form.grade_weight)
  if (!form.grade_weight || isNaN(w) || w < 0 || w > 100) {
    errors.grade_weight = 'Must be 0–100'
  }
  return errors
}

export default function StudyPalTopBarIcon({ isDragMode = false }: { isDragMode?: boolean }) {
  const [isOpen, setIsOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [form, setForm] = useState<QuickAddForm>(EMPTY_FORM)
  const [errors, setErrors] = useState<FieldErrors>({})
  const { toast } = useToast()
  const createAssignment = useCreateAssignment()
  const { data: settings } = useStudyPalSettings()

  useEffect(() => { setMounted(true) }, [])

  const subjects = settings?.subjects ?? []

  const open = () => {
    setForm(EMPTY_FORM)
    setErrors({})
    setIsOpen(true)
  }

  const close = () => setIsOpen(false)

  const updateField = (field: keyof QuickAddForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => { const next = { ...prev }; delete next[field]; return next })
  }

  const handleSubmit = () => {
    const fieldErrors = validateQuickAdd(form)
    setErrors(fieldErrors)
    if (Object.keys(fieldErrors).length > 0) return

    createAssignment.mutate(
      {
        title: form.title.trim(),
        subject: form.subject.trim(),
        type: 'assignment',
        due_date: form.due_date,
        grade_weight: parseFloat(form.grade_weight),
        estimated_hours: 1,
        status: 'not_started',
      },
      {
        onSuccess: () => {
          toast({ title: 'Assignment added', description: `"${form.title}" has been added.` })
          close()
        },
        onError: (err) => {
          toast({ variant: 'destructive', title: 'Failed to add assignment', description: err.message })
        },
      }
    )
  }

  const dragItemClass = isDragMode
    ? 'ring-1 ring-white/40 shadow-[0_0_8px_rgba(255,255,255,0.15)] rounded-lg'
    : ''

  const inputClass = (field: keyof QuickAddForm) =>
    errors[field] ? 'border-red-500 focus-visible:ring-red-500' : ''

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={`h-8 w-8 text-topbar-foreground hover:bg-white/10 hover:text-topbar-foreground ${dragItemClass}`}
            onClick={isDragMode ? undefined : open}
          >
            <GraduationCap className="h-5 w-5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent><p>Quick Add Assignment</p></TooltipContent>
      </Tooltip>

      {mounted && isOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4">
          <div className="fixed inset-0 bg-black/40" onClick={close} />
          <div className="relative bg-background border rounded-xl shadow-2xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-primary" />
                <h2 className="font-semibold text-base">Quick Add Assignment</h2>
              </div>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={close}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="qa-title" className="text-xs">Title *</Label>
                <Input
                  id="qa-title"
                  value={form.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="e.g. Essay on Chapter 5"
                  maxLength={200}
                  className={cn('h-8 text-sm', inputClass('title'))}
                  onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                />
                {errors.title && <p className="text-xs text-red-500">{errors.title}</p>}
              </div>

              <div className="space-y-1">
                <Label htmlFor="qa-subject" className="text-xs">Subject *</Label>
                {subjects.length > 0 ? (
                  <>
                    <Select
                      value={form.subject}
                      onValueChange={(v) => updateField('subject', v)}
                    >
                      <SelectTrigger className={cn('h-8 text-sm', errors.subject ? 'border-red-500' : '')}>
                        <SelectValue placeholder="Select subject" />
                      </SelectTrigger>
                      <SelectContent>
                        {subjects.map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </>
                ) : (
                  <Input
                    id="qa-subject"
                    value={form.subject}
                    onChange={(e) => updateField('subject', e.target.value)}
                    placeholder="e.g. Mathematics"
                    maxLength={100}
                    className={cn('h-8 text-sm', inputClass('subject'))}
                  />
                )}
                {errors.subject && <p className="text-xs text-red-500">{errors.subject}</p>}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="qa-due" className="text-xs">Due Date *</Label>
                  <Input
                    id="qa-due"
                    type="date"
                    value={form.due_date}
                    onChange={(e) => updateField('due_date', e.target.value)}
                    className={cn('h-8 text-sm', inputClass('due_date'))}
                  />
                  {errors.due_date && <p className="text-xs text-red-500">{errors.due_date}</p>}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="qa-weight" className="text-xs">Grade Weight % *</Label>
                  <Input
                    id="qa-weight"
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={form.grade_weight}
                    onChange={(e) => updateField('grade_weight', e.target.value)}
                    placeholder="e.g. 20"
                    className={cn('h-8 text-sm', inputClass('grade_weight'))}
                  />
                  {errors.grade_weight && <p className="text-xs text-red-500">{errors.grade_weight}</p>}
                </div>
              </div>
            </div>

            <Button
              className="w-full h-8 text-sm"
              onClick={handleSubmit}
              disabled={createAssignment.isPending}
            >
              {createAssignment.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Plus className="w-4 h-4 mr-2" />
              )}
              Add Assignment
            </Button>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
