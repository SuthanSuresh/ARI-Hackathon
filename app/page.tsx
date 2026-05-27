'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useModuleEnabled } from '@/lib/modules/module-hooks'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { GraduationCap, Plus, X, Loader2, CheckCircle2 } from 'lucide-react'
import { useStudyPalSettings, useUpdateStudyPalSettings } from '../hooks/use-study-pal'

type FieldErrors = {
  subjects?: string
  degree?: string
  semester?: string
}

export default function StudyPalPage() {
  const router = useRouter()
  const { toast } = useToast()
  const { enabled: quotesEnabled, loading: quotesLoading } = useModuleEnabled('quotes')
  const [randomQuote, setRandomQuote] = useState<{ quote: string; author?: string } | null>(null)

  const { data: settings, isLoading: settingsLoading } = useStudyPalSettings()
  const updateSettings = useUpdateStudyPalSettings()

  const [degree, setDegree] = useState('')
  const [semester, setSemester] = useState('')
  const [subjects, setSubjects] = useState<string[]>([])
  const [subjectInput, setSubjectInput] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [justSaved, setJustSaved] = useState(false)
  const hydrated = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  useEffect(() => {
    if (!quotesEnabled || quotesLoading) return
    let cancelled = false
    fetch('/api/modules/quotes/quotes')
      .then((r) => r.ok ? r.json() : [])
      .then((quotes) => {
        if (!cancelled && quotes.length > 0) setRandomQuote(quotes[Math.floor(Math.random() * quotes.length)])
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [quotesEnabled, quotesLoading])

  // Once onboarding is done, redirect to dashboard
  useEffect(() => {
    if (!settingsLoading && settings?.onboardingCompleted) {
      router.replace('/study-pal/dashboard')
    }
  }, [settings, settingsLoading, router])

  useEffect(() => {
    if (settings && !hydrated.current) {
      setDegree(settings.degree ?? '')
      setSemester(settings.semester ?? '')
      setSubjects(settings.subjects ?? [])
      hydrated.current = true
    }
  }, [settings])

  const addSubject = () => {
    const trimmed = subjectInput.trim()
    if (!trimmed || subjects.includes(trimmed)) return
    setSubjects((prev) => [...prev, trimmed])
    setSubjectInput('')
    if (errors.subjects) setErrors((prev) => { const next = { ...prev }; delete next.subjects; return next })
  }

  const removeSubject = (s: string) => setSubjects((prev) => prev.filter((x) => x !== s))

  const validate = (): FieldErrors => {
    const errs: FieldErrors = {}
    if (subjects.length === 0) errs.subjects = 'Add at least one subject'
    if (!degree.trim()) errs.degree = 'Degree or program is required'
    if (!semester.trim()) errs.semester = 'Semester or term is required'
    return errs
  }

  const handleGetStarted = () => {
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    updateSettings.mutate(
      { onboardingCompleted: true, subjects, degree: degree.trim(), semester: semester.trim() },
      {
        onSuccess: () => {
          setJustSaved(true)
          toast({ title: 'Welcome to StudyPal!', description: 'Your profile has been saved.' })
          timer.current = setTimeout(() => router.push('/study-pal/dashboard'), 800)
        },
        onError: (err) => {
          toast({ variant: 'destructive', title: 'Failed to save settings', description: err.message })
        },
      }
    )
  }

  if (settingsLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-lg mx-auto">
      <div className="mb-6">
        <h1 className="text-4xl font-medium">StudyPal</h1>
        {quotesEnabled && randomQuote && (
          <p className="text-sm text-[#aa2020] mt-1">{randomQuote.quote}</p>
        )}
      </div>

      <Card>
        <CardHeader className="text-center">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <GraduationCap className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="text-2xl">Welcome to StudyPal</CardTitle>
          <CardDescription>
            Track assignments, log study sessions, and get AI-powered study advice — all in one place.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Subjects */}
          <div className="space-y-2">
            <Label>Subjects / Courses *</Label>
            <div className="flex gap-2">
              <Input
                value={subjectInput}
                onChange={(e) => setSubjectInput(e.target.value)}
                placeholder="e.g. Mathematics"
                maxLength={100}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSubject())}
                className={cn(errors.subjects && subjects.length === 0 && 'border-red-500 focus-visible:ring-red-500')}
              />
              <Button type="button" variant="outline" size="icon" onClick={addSubject}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            {subjects.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {subjects.map((s) => (
                  <Badge key={s} variant="secondary" className="gap-1 pr-1">
                    {s}
                    <button onClick={() => removeSubject(s)} className="hover:text-destructive ml-0.5">
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            {errors.subjects && <p className="text-xs text-red-500">{errors.subjects}</p>}
          </div>

          {/* Degree */}
          <div className="space-y-2">
            <Label htmlFor="degree">Degree / Program *</Label>
            <Input
              id="degree"
              value={degree}
              onChange={(e) => { setDegree(e.target.value); if (errors.degree) setErrors((p) => { const n = { ...p }; delete n.degree; return n }) }}
              placeholder="e.g. BSc Computer Science"
              maxLength={200}
              className={cn(errors.degree && 'border-red-500 focus-visible:ring-red-500')}
            />
            {errors.degree && <p className="text-xs text-red-500">{errors.degree}</p>}
          </div>

          {/* Semester */}
          <div className="space-y-2">
            <Label htmlFor="semester">Semester / Term *</Label>
            <Input
              id="semester"
              value={semester}
              onChange={(e) => { setSemester(e.target.value); if (errors.semester) setErrors((p) => { const n = { ...p }; delete n.semester; return n }) }}
              placeholder="e.g. Semester 1, 2026"
              maxLength={100}
              className={cn(errors.semester && 'border-red-500 focus-visible:ring-red-500')}
            />
            {errors.semester && <p className="text-xs text-red-500">{errors.semester}</p>}
          </div>

          <Button
            className="w-full"
            onClick={handleGetStarted}
            disabled={updateSettings.isPending || justSaved}
          >
            {updateSettings.isPending ? (
              <><Loader2 className="w-4 h-4 animate-spin mr-2" />Saving...</>
            ) : justSaved ? (
              <><CheckCircle2 className="w-4 h-4 mr-2 text-green-600" />Saved!</>
            ) : (
              'Get Started'
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
